// Sets each product's on-hand stock to the "stock" column of data/products.csv,
// recording the difference as a stock movement. Usage: node --env-file=.env scripts/simulate-stock.mjs
import fs from "node:fs";
import Papa from "papaparse";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const { data } = Papa.parse(fs.readFileSync("data/products.csv", "utf8").replace(/^﻿/, ""), { header: true, skipEmptyLines: true });
let changed = 0;
for (const r of data) {
  const target = parseInt(r.stock, 10);
  if (!(target >= 0)) continue;
  const p = await db.product.findUnique({ where: { code: r.code } });
  if (!p) continue;
  const qty = Math.max(target, p.reserved) - p.stock;
  if (!qty) continue;
  await db.$transaction([
    db.product.update({ where: { id: p.id }, data: { stock: { increment: qty } } }),
    db.stockMove.create({ data: { productId: p.id, qty, reason: "Simulated stock" } }),
  ]);
  changed++;
}
await db.auditLog.create({ data: { action: "simulate_stock", entity: "product", detail: JSON.stringify({ changed }) } });
console.log(`Stock set for ${changed} products.`);
await db.$disconnect();
