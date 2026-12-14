"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireAdmin, isAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { nextNumber } from "@/lib/numbering";
import { lineCalc, totals } from "@/lib/money";
import { uomsFor } from "@/lib/uom";

const refresh = () => ["/orders", "/review", "/products", "/invoices", "/"].forEach((p) => revalidatePath(p));

// Build order lines from the client's {productId, qty, discount} using prices
// and tax rates from the database, never from the browser.
async function buildLines(tx, raw, user) {
  const clean = (raw || [])
    .map((l) => ({ productId: Number(l.productId), uom: String(l.uom || ""), qty: parseInt(l.qty, 10), discount: Number(l.discount) || 0 }))
    .filter((l) => l.productId && l.qty > 0);
  if (!clean.length) throw new Error("Add at least one product");
  const products = await tx.product.findMany({ where: { id: { in: clean.map((l) => l.productId) }, active: true }, include: { uoms: true } });
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  return clean.map((l) => {
    const p = byId[l.productId];
    if (!p) throw new Error("A product in this order is no longer available");
    // Salespeople may give up to 20% discount; admins any amount.
    const maxDisc = isAdmin(user) ? 100 : 20;
    if (l.discount < 0 || l.discount > maxDisc) throw new Error(`Discount must be between 0 and ${maxDisc}%`);
    const u = uomsFor(p).find((x) => x.name === l.uom) || uomsFor(p)[0];
    return { productId: p.id, uom: u.name, factor: u.factor, qty: l.qty, price: u.price, discount: l.discount, taxRate: 0, _p: p };
  });
}

function checkAvailable(lines) {
  const need = {};
  for (const l of lines) need[l.productId] = (need[l.productId] || 0) + l.qty * l.factor;
  const short = lines
    .filter((l, i, a) => a.findIndex((x) => x.productId === l.productId) === i)
    .filter((l) => need[l.productId] > l._p.stock - l._p.reserved)
    .map((l) => `${l._p.name} (want ${need[l.productId]} ${l._p.unit}, available ${Math.max(0, l._p.stock - l._p.reserved)} ${l._p.unit})`);
  if (short.length) throw new Error("Not enough stock: " + short.join("; "));
}

export async function saveOrder(payload) {
  const user = await requireUser();
  try {
    const id = await db.$transaction(async (tx) => {
      const customerId = Number(payload.customerId);
      if (!customerId) throw new Error("Choose a customer");
      const lines = await buildLines(tx, payload.lines, user);
      if (payload.submit) checkAvailable(lines);
      const t = totals(lines);
      const status = payload.submit ? "SUBMITTED" : "DRAFT";
      const data = { customerId, notes: payload.notes?.trim() || null, status, rejectReason: null, ...t };
      const lineData = lines.map(({ _p, ...l }) => l);

      if (payload.id) {
        const o = await tx.order.findUniqueOrThrow({ where: { id: Number(payload.id) } });
        if (o.salespersonId !== user.id && !isAdmin(user)) throw new Error("Not your order");
        const adminEdit = isAdmin(user) && o.status === "SUBMITTED";
        if (!["DRAFT", "REJECTED"].includes(o.status) && !adminEdit) throw new Error("Only draft or rejected orders can be edited");
        if (adminEdit) { checkAvailable(lines); data.status = "SUBMITTED"; }
        await tx.orderLine.deleteMany({ where: { orderId: o.id } });
        await tx.order.update({ where: { id: o.id }, data: { ...data, lines: { create: lineData } } });
        await log(user, adminEdit ? "admin_edit" : payload.submit ? "submit" : "update", "order", o.number, { ...t, lines: lineData }, tx);
        return o.id;
      }
      const number = await nextNumber(tx, "SO");
      const o = await tx.order.create({ data: { ...data, number, salespersonId: user.id, lines: { create: lineData } } });
      await log(user, payload.submit ? "create_submit" : "create", "order", number, t, tx);
      return o.id;
    });
    refresh();
    return { ok: true, id };
  } catch (e) {
    return { error: e.message };
  }
}

export async function deleteDraft(id) {
  const user = await requireUser();
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  if (o.salespersonId !== user.id && !isAdmin(user)) throw new Error("Not your order");
  if (!["DRAFT", "REJECTED"].includes(o.status)) throw new Error("Only drafts can be deleted");
  await db.order.delete({ where: { id } });
  await log(user, "delete", "order", o.number);
  refresh();
  redirect("/orders");
}

// Admin: approve holds the stock for this order.
export async function approveOrder(id) {
  const admin = await requireAdmin();
  try {
    await db.$transaction(async (tx) => {
      const o = await tx.order.findUniqueOrThrow({ where: { id }, include: { lines: { include: { product: true } } } });
      if (o.status !== "SUBMITTED") throw new Error("Only submitted orders can be approved");
      checkAvailable(o.lines.map((l) => ({ ...l, _p: l.product })));
      for (const l of o.lines) await tx.product.update({ where: { id: l.productId }, data: { reserved: { increment: l.qty * l.factor } } });
      await tx.order.update({ where: { id }, data: { status: "APPROVED" } });
      await log(admin, "approve", "order", o.number, null, tx);
    });
    refresh();
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

export async function rejectOrder(id, reason) {
  const admin = await requireAdmin();
  if (!reason?.trim()) return { error: "Give a reason so the salesperson can fix the order" };
  try {
    await db.$transaction(async (tx) => {
      const o = await tx.order.findUniqueOrThrow({ where: { id }, include: { lines: true } });
      if (!["SUBMITTED", "APPROVED"].includes(o.status)) throw new Error("This order cannot be rejected now");
      if (o.status === "APPROVED")
        for (const l of o.lines) await tx.product.update({ where: { id: l.productId }, data: { reserved: { decrement: l.qty * l.factor } } });
      await tx.order.update({ where: { id }, data: { status: "REJECTED", rejectReason: reason.trim() } });
      await log(admin, "reject", "order", o.number, reason, tx);
    });
    refresh();
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

// Admin: turn an approved order into an invoice and take the stock out.
export async function invoiceOrder(id) {
  const admin = await requireAdmin();
  let invId;
  try {
    invId = await db.$transaction(async (tx) => {
      const o = await tx.order.findUniqueOrThrow({ where: { id }, include: { customer: true, lines: { include: { product: true } } } });
      if (o.status !== "APPROVED") throw new Error("Approve the order first");
      const number = await nextNumber(tx, "INV");
      const lines = o.lines.map((l) => {
        const c = lineCalc(l);
        return { productId: l.productId, description: `${l.product.code} ${l.product.name}`, uom: l.uom, factor: l.factor, qty: l.qty, price: l.price,
          discount: l.discount, taxRate: 0, amount: c.amount, tax: 0, cost: l.product.cost };
      });
      const t = totals(o.lines);
      const due = new Date();
      due.setDate(due.getDate() + o.customer.termsDays);
      const inv = await tx.invoice.create({
        data: { number, orderId: o.id, customerId: o.customerId, dueDate: due, ...t, lines: { create: lines } },
      });
      for (const l of o.lines) {
        await tx.product.update({ where: { id: l.productId }, data: { stock: { decrement: l.qty * l.factor }, reserved: { decrement: l.qty * l.factor } } });
        await tx.stockMove.create({ data: { productId: l.productId, qty: -l.qty * l.factor, reason: "Sale", ref: number } });
      }
      await tx.order.update({ where: { id }, data: { status: "INVOICED" } });
      await log(admin, "create", "invoice", number, { order: o.number, total: t.total }, tx);
      return inv.id;
    });
  } catch (e) {
    return { error: e.message };
  }
  refresh();
  redirect(`/invoices/${invId}`);
}
