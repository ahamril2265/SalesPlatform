"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { nextNumber } from "@/lib/numbering";
import { toSen } from "@/lib/money";

const refresh = (id) => ["/invoices", `/invoices/${id}`, "/payments", "/products", "/", "/reports"].forEach((p) => revalidatePath(p));

export async function recordPayment(_prev, f) {
  try {
    const admin = await requireAdmin();
    const invoiceId = Number(f.get("invoiceId"));
    const amount = toSen(f.get("amount"));
    const method = String(f.get("method") || "Bank transfer");
    const reference = String(f.get("reference") || "").trim() || null;
    const account = String(f.get("account") || "").trim();
    if (!account) throw new Error("Enter the account the money was received into");
    const date = f.get("date") ? new Date(f.get("date")) : new Date();
    if (amount <= 0) throw new Error("Enter an amount");
    await db.$transaction(async (tx) => {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
      if (inv.status !== "ISSUED") throw new Error("This invoice is not open");
      if (amount > inv.total - inv.paid) throw new Error(`Amount is more than the balance of ${((inv.total - inv.paid) / 100).toFixed(2)}`);
      await tx.payment.create({ data: { invoiceId, amount, method, account, reference, date } });
      const paid = inv.paid + amount;
      await tx.invoice.update({ where: { id: invoiceId }, data: { paid, status: paid >= inv.total ? "PAID" : "ISSUED" } });
      await log(admin, "payment", "invoice", inv.number, { amount, method, account, reference }, tx);
    });
    refresh(invoiceId);
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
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
        await tx.product.update({ where: { id: l.productId }, data: { stock: { increment: l.qty * l.factor } } });
        await tx.stockMove.create({ data: { productId: l.productId, qty: l.qty * l.factor, reason: "Invoice cancelled", ref: number } });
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
