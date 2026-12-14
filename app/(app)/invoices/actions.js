"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, requireAdmin, isAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { nextNumber } from "@/lib/numbering";
import { toSen } from "@/lib/money";
import { receiveStock } from "@/lib/stock";

const refresh = (id) => ["/invoices", `/invoices/${id}`, "/payments", "/products", "/", "/reports"].forEach((p) => revalidatePath(p));

// Admins' payments count straight away. A salesperson's payment waits for an admin to verify it.
export async function recordPayment(_prev, f) {
  try {
    const user = await requireUser();
    const admin = isAdmin(user);
    const invoiceId = Number(f.get("invoiceId"));
    const amount = toSen(f.get("amount"));
    const method = String(f.get("method") || "Bank transfer");
    const reference = String(f.get("reference") || "").trim() || null;
    const accountId = Number(f.get("accountId") || 0);
    const date = f.get("date") ? new Date(f.get("date")) : new Date();
    if (amount <= 0) throw new Error("Enter an amount");
    const acc = accountId && (await db.account.findFirst({ where: { id: accountId, isPayment: true, active: true } }));
    if (!acc) throw new Error("Choose the account the money was received into");
    await db.$transaction(async (tx) => {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, include: { order: true } });
      if (!admin && inv.order?.salespersonId !== user.id) throw new Error("Not your invoice");
      if (inv.status !== "ISSUED") throw new Error("This invoice is not open");
      const pending = await tx.payment.aggregate({ where: { invoiceId, status: "PENDING" }, _sum: { amount: true } });
      const open = inv.total - inv.paid - (pending._sum.amount || 0);
      if (amount > open) throw new Error(`Amount is more than the open balance of ${(open / 100).toFixed(2)} (including payments waiting for verification)`);
      const status = admin ? "VERIFIED" : "PENDING";
      await tx.payment.create({
        data: { invoiceId, amount, method, accountId: acc.id, account: acc.name, reference, date, status, raisedById: user.id,
          ...(admin ? { verifiedById: user.id, verifiedAt: new Date() } : {}) },
      });
      if (admin) await applyToInvoice(tx, inv, amount);
      await log(user, admin ? "payment" : "payment_raised", "invoice", inv.number, { amount, method, account: acc.name, reference }, tx);
    });
    refresh(invoiceId);
    return { ok: true, message: admin ? "Payment recorded." : "Payment sent to admin for verification." };
  } catch (e) {
    return { error: e.message };
  }
}

async function applyToInvoice(tx, inv, amount) {
  const paid = inv.paid + amount;
  await tx.invoice.update({ where: { id: inv.id }, data: { paid, status: paid >= inv.total ? "PAID" : "ISSUED" } });
}

export async function verifyPayment(id) {
  const admin = await requireAdmin();
  try {
    let invoiceId;
    await db.$transaction(async (tx) => {
      const p = await tx.payment.findUniqueOrThrow({ where: { id }, include: { invoice: true } });
      if (p.status !== "PENDING") throw new Error("This payment was already handled");
      if (p.invoice.status !== "ISSUED") throw new Error("The invoice is no longer open");
      if (p.amount > p.invoice.total - p.invoice.paid) throw new Error("Amount is more than the invoice balance");
      await tx.payment.update({ where: { id }, data: { status: "VERIFIED", verifiedById: admin.id, verifiedAt: new Date() } });
      await applyToInvoice(tx, p.invoice, p.amount);
      await log(admin, "payment_verified", "invoice", p.invoice.number, { amount: p.amount, account: p.account }, tx);
      invoiceId = p.invoiceId;
    });
    refresh(invoiceId);
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

export async function rejectPayment(id, reason) {
  const admin = await requireAdmin();
  if (!reason?.trim()) return { error: "Give a reason" };
  const p = await db.payment.findUnique({ where: { id }, include: { invoice: true } });
  if (!p || p.status !== "PENDING") return { error: "This payment was already handled" };
  await db.payment.update({ where: { id }, data: { status: "REJECTED", rejectReason: reason.trim(), verifiedById: admin.id, verifiedAt: new Date() } });
  await log(admin, "payment_rejected", "invoice", p.invoice.number, { amount: p.amount, reason });
  refresh(p.invoiceId);
  return { ok: true };
}

// Cancelling keeps the invoice number, issues a credit note and returns the stock.
export async function cancelInvoice(id, reason) {
  const admin = await requireAdmin();
  if (!reason?.trim()) return { error: "A reason is required" };
  try {
    await db.$transaction(async (tx) => {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id }, include: { lines: true } });
      if (inv.status !== "ISSUED") throw new Error("Only unpaid open invoices can be cancelled");
      if (inv.paid > 0) throw new Error("This invoice has payments; reverse those first");
      const number = await nextNumber(tx, "CN");
      await tx.creditNote.create({ data: { number, invoiceId: id, reason: reason.trim(), amount: inv.total } });
      for (const l of inv.lines) {
        const base = l.qty * l.factor;
        await receiveStock(tx, { productId: l.productId, qty: base, unitCost: Math.round((l.costTotal || l.cost * base) / base), reason: "Invoice cancelled", ref: number, keepLatestCost: true });
      }
      await tx.invoice.update({ where: { id }, data: { status: "CANCELLED" } });
      await log(admin, "cancel", "invoice", inv.number, { creditNote: number, reason }, tx);
    });
    refresh(id);
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}
