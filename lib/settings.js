import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";

export const DEFAULTS = {
  companyName: "Mustawa Sdn Bhd",
  companyDetail: "",
  companyRegNo: "",
  currencyCode: "BND",
  currencySymbol: "B$",
  defaultTermsDays: "30",
  maxSalesDiscount: "20",
  defaultLowStock: "5",
  invoiceFooter: "",
  defaultLanguage: "en",
};

// Cached across requests; saving settings calls revalidateTag("settings").
export const getSettings = unstable_cache(
  async () => {
    const rows = await db.setting.findMany();
    return { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
  },
  ["settings"],
  { tags: ["settings"], revalidate: 300 }
);

export const getPaymentAccounts = unstable_cache(
  () => db.account.findMany({ where: { isPayment: true, active: true }, orderBy: { code: "asc" } }),
  ["payment-accounts"],
  { tags: ["accounts"], revalidate: 300 }
);
