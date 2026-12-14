// One-time upgrade: default business settings and chart of accounts, opening stock
// lots for existing stock, actual-cost backfill on old invoice lines, and links old
// payments to accounts. Safe to run more than once.
// Usage: node --env-file=.env scripts/setup-v2.mjs
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const SETTINGS = {
  companyName: "Mustawa Sdn Bhd",
  companyDetail: "1618, Simpang 1618, Tanjong Nangka, Bandar Seri Begawan, Brunei Darussalam · Tel: +673 872 2033 / 31 · Email: haroonrasheed.msb@gmail.com",
  companyRegNo: "",
  currencyCode: "BND",
  currencySymbol: "B$",
  defaultTermsDays: "30",
  maxSalesDiscount: "20",
  defaultLowStock: "5",
  invoiceFooter: "Thank you for your business.",
  defaultLanguage: "en",
};

const ACCOUNTS = [
  ["1000", "Cash in Hand", "ASSET", true],
  ["1010", "BIBD Current Account", "ASSET", true],
  ["1020", "Baiduri Bank Current Account", "ASSET", true],
  ["1100", "Accounts Receivable", "ASSET", false],
  ["1200", "Inventory", "ASSET", false],
  ["2000", "Accounts Payable", "LIABILITY", false],
  ["3000", "Owner's Equity", "EQUITY", false],
  ["4000", "Sales", "INCOME", false],
  ["4100", "Other Income", "INCOME", false],
  ["5000", "Cost of Goods Sold", "EXPENSE", false],
  ["5100", "Purchases", "EXPENSE", false],
  ["6000", "Rent", "EXPENSE", false],
  ["6100", "Salaries", "EXPENSE", false],
  ["6200", "Utilities", "EXPENSE", false],
  ["6300", "Transport", "EXPENSE", false],
  ["6400", "Marketing", "EXPENSE", false],
  ["6800", "Stock Write-off", "EXPENSE", false],
  ["6900", "General Expenses", "EXPENSE", false],
];

for (const [key, value] of Object.entries(SETTINGS))
  await db.setting.upsert({ where: { key }, create: { key, value }, update: {} });

for (const [code, name, type, isPayment] of ACCOUNTS)
  await db.account.upsert({ where: { code }, create: { code, name, type, isPayment }, update: {} });

// Opening lots: whatever stock is on hand but not yet in a lot, at the product's cost price.
let lots = 0;
for (const p of await db.product.findMany({ include: { batches: true } })) {
  const inLots = p.batches.reduce((a, b) => a + b.remaining, 0);
  const missing = p.stock - inLots;
  if (missing > 0) {
    await db.stockBatch.create({ data: { productId: p.id, qtyIn: missing, remaining: missing, unitCost: p.cost, reason: "Opening stock" } });
    lots++;
  }
}

const fixed = await db.$executeRaw`UPDATE "InvoiceLine" SET "costTotal" = "cost" * "factor" * "qty" WHERE "costTotal" = 0`;

// Link old free-text payment accounts to the chart of accounts.
let linked = 0;
const accounts = await db.account.findMany();
for (const pay of await db.payment.findMany({ where: { accountId: null, account: { not: null } } })) {
  let acc = accounts.find((a) => a.name.toLowerCase() === pay.account.toLowerCase());
  if (!acc) {
    const next = 1030 + accounts.filter((a) => a.code.startsWith("10")).length;
    acc = await db.account.create({ data: { code: String(next), name: pay.account, type: "ASSET", isPayment: true } });
    accounts.push(acc);
  }
  await db.payment.update({ where: { id: pay.id }, data: { accountId: acc.id } });
  linked++;
}
console.log(`Settings and accounts ready. Opening lots: ${lots}. Invoice lines costed: ${fixed}. Payments linked: ${linked}.`);
await db.$disconnect();
