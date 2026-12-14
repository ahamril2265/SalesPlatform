import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import OrderEditor from "../editor";

export default async function NewOrder() {
  const t = await getT();
  await requireUser();
  const [products, customers] = await Promise.all([
    db.product.findMany({ where: { active: true }, include: { uoms: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ orderBy: { name: "asc" } }),
  ]);
  return <div><h1>{t("New order")}</h1><OrderEditor products={products} customers={customers} /></div>;
}
