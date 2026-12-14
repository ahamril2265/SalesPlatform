// Creates (or resets the password of) the first admin and salesperson,
// plus a few sample products and customers when the database is empty.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function account(email, password, name, role) {
  if (!email || !password) return;
  const hash = await bcrypt.hash(password, 10);
  await db.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), name, password: hash, role },
    update: { password: hash, role, active: true },
  });
  console.log(`${role} account ready: ${email}`);
}

await account(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, "Administrator", "ADMIN");
await account(process.env.SALES_EMAIL, process.env.SALES_PASSWORD, "Salesperson", "SALES");

if ((await db.product.count()) === 0) {
  await db.product.createMany({
    data: [
      { code: "P-1001", name: "Cooking Oil 5kg", unit: "btl", price: 3290, cost: 2650, taxRate: 0, stock: 120 },
      { code: "P-1002", name: "Basmati Rice 10kg", unit: "bag", price: 5990, cost: 4800, taxRate: 0, stock: 40 },
      { code: "P-2001", name: "Detergent 3kg", unit: "pck", price: 2450, cost: 1800, taxRate: 10, stock: 8 },
      { code: "P-2002", name: "Dishwash Liquid 900ml", unit: "btl", price: 690, cost: 450, taxRate: 10, stock: 0 },
      { code: "P-3001", name: "Mineral Water 1.5L x12", unit: "ctn", price: 1450, cost: 1050, taxRate: 5, stock: 300 },
    ],
  });
  await db.customer.createMany({
    data: [
      { name: "Kedai Runcit Ah Seng", phone: "012-3456789", termsDays: 30, creditLimit: 500000 },
      { name: "Restoran Selera Kampung", phone: "013-9876543", termsDays: 14, creditLimit: 200000 },
    ],
  });
  console.log("Sample products and customers added.");
}
await db.$disconnect();
