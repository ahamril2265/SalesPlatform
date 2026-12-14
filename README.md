# Sales & Accounts Platform

One web app for **admins** and **salespeople**.

| Role | Can do |
|---|---|
| Salesperson | Search products and see live availability, add customers, create / submit orders, fix rejected orders |
| Admin | Everything above, plus review (approve / reject) orders, create invoices, record payments, cancel invoices (credit note), expenses, reports (P&L, SST, ageing, by product / salesperson), users, audit log |

Order flow: **Draft → Submitted → Approved** (stock reserved) **→ Invoiced** (stock deducted). Rejected orders go back to the salesperson with a reason.

Stack: Next.js 15, Prisma, PostgreSQL, Tailwind. Amounts are stored in sen.

## Run locally

```
npm install
cp .env.example .env   # fill in values
npm run db:push        # create tables
npm run db:seed        # create first admin + salesperson (+ sample data if empty)
npm run dev
```

## Deploy: Neon + Vercel

1. **Neon** – create a project at neon.tech (region: Singapore). Copy the *pooled* connection string.
2. Locally, put it in `.env` as `DATABASE_URL`, set `ADMIN_EMAIL` / `ADMIN_PASSWORD` (and `SALES_*` if wanted), then:
   ```
   npm run db:push
   npm run db:seed
   ```
3. Push this folder to a GitHub repository.
4. **Vercel** – *Add New → Project*, import the repo. Under *Environment Variables* add:
   - `DATABASE_URL` – the Neon pooled string
   - `AUTH_SECRET` – a long random string
   - `COMPANY_NAME`, `COMPANY_DETAIL` – optional, printed on invoices (defaults are in `lib/money.js`)
5. Deploy. Sign in with the admin account and add your salespeople under **Users**.

After schema changes, run `npm run db:push` against Neon before deploying.

## Product CSV import

Columns: `code,name,category,unit,price,cost,stock,outer_qty,outer_price,carton_qty,carton_price` (BND). See `data/products.csv`.
