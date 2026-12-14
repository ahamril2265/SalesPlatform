import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import OrderEditor from "../../editor";

export default async function EditOrder({ params }) {
  const t = await getT();
  const user = await requireUser();
  const order = await db.order.findUnique({ where: { id: Number((await params).id) }, include: { lines: true } });
  if (!order || (order.salespersonId !== user.id && !isAdmin(user)) || !(["DRAFT", "REJECTED"].includes(order.status) || (isAdmin(user) && order.status === "SUBMITTED"))) notFound();
  const [products, customers] = await Promise.all([
    db.product.findMany({ where: { active: true }, include: { uoms: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ orderBy: { name: "asc" } }),
  ]);
  return <div><h1>Edit {order.number}</h1><OrderEditor products={products} customers={customers} order={order} /></div>;
}
