# CRM MAYUR — Pawn-Broking & Jewellery Management System

A bilingual (English / हिन्दी) full-stack platform for a jewellery business. It runs the
shop's daily work in one place: **mortgage loans against gold & silver (girvi)**, **gold
& silver inventory**, **credit sales (udhari)**, **dealer ledgers (vyapari)** and
**re-pledging collateral with financiers**.

Built with the shop owner over many rounds of feedback, to replace handwritten registers.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 15** (App Router, Server Actions) + **React 19** |
| Language | **TypeScript** |
| Database | **PostgreSQL 16** + **Prisma ORM** |
| Auth | **JWT** session cookies (`jose`) + **bcrypt** password hashing |
| Styling | **Tailwind CSS v4** |
| Dev infra | **Docker Compose** (local Postgres) |

---

## Features

### Mortgage (Girvi) — Admin CRM
- **Money Out:** create a loan against itemised gold/silver pieces (necklace, chain,
  payal…) with per-metal weights. A customer typeahead finds existing customers or
  adds new ones. Each loan gets an identifier automatically (a, b, c…).
- **Money In:** record **interest** or **muddal (principal)** payments against a specific
  collateral. Payments are stored in an append-only log, so the original principal is
  never changed.
- **Add Extra Money:** lend more on an existing collateral.
- **Settlement:** releasing a collateral takes two confirmation steps and captures the
  customer's **e-signature** (mouse/touchpad), plus a **camera photo** as proof.
- **Collection alerts:** the dashboard lists customers with overdue interest (orange at
  4–6 months, red at 7+), with a "remind in 5 days" snooze.

### Vyapari (Dealer) Module
- Loans to dealers, with interest collected **monthly, half-monthly or one-third
  monthly**. Periods split each loan month evenly by days, so different choices can be
  mixed on the same collateral.
- A diary for each dealer that records stock purchases and payments.

### Financier (Re-pledging)
- Send collaterals held in the vault to a financier to borrow against them.
- Each item is a separate loan with **daily interest** at the financier's yearly rate
  (365-day year). Items are paid off and settled one at a time, then go back to the vault.

### Gold Inventory
- Items by category, with **HUID** (hallmark ID) tracking for each piece, purity
  (75 / 84 / 91.6 / 99.5 % or custom) and per-piece weights for sets.
- Sets can be **sold piece by piece** (for example, 1 bangle out of a pair).
- A **daily stock tally** per ornament: opening stock, in, out, closing stock, and fine
  (pure) gold grams.
- **Old gold / Bhangar:** gold bought back from customers requires the seller's ID photo,
  a photo of the seller and their signature.

### Stock & Udhari
- Gold and silver stock dashboard, stock entry and sales.
- **Udhari (credit sales):** the customer pays part now, and later repayments are tracked
  separately from mortgages.
- **Ushina:** interest-free short-term loans to trusted partners, with reminders to
  recover them.

### Roles & Employee Access
- **Owner (admin):** full access to everything.
- **Employee (`staff`):** read-only. They can search a customer and show that customer's
  **hisaab** (account statement), and capture a **purchase proof** (customer signature +
  live photo) when someone buys. Every other page and action is owner-only. The owner
  reviews proofs on the **Purchase proofs** page.
- Create the employee login by setting `STAFF_PASSWORD` in `.env` and running `npm run db:seed`
  (there is no default password).

### Platform
- **Role-based access:** separate logins for Admin, Stock, Vyapari and Gold managers.
  Each role has its own session cookie, so different browser tabs can stay signed in to
  different sections at the same time. Middleware enforces which routes each role can open.
- **Cash / e-money split:** every money-in is recorded as hard cash + UPI/bank, so the
  physical cash total always balances.
- **Automated backups:** a scheduler starts with the server and writes a restorable
  **JSON dump** and a readable **HTML report** at a configurable interval, keeping the
  most recent N. Restore with one command.
- **Bilingual UI:** English ⇄ Hindi toggle in the navbar, remembered in a cookie.

---

## Data Model (overview)

24 Prisma models. The core relationships:

```
Customer ──< Collateral ──< CollateralItem
                 │
                 ├──< Transaction          (INTEREST | MUDDAL, append-only)
                 ├──< CollateralProof      (signature / photo)
                 └──< FinancierCollateralMapping >── FinancierGirviTicket ──< FinancierPayment

Dealer ──< VyapariEntry
InventoryItem ──< InventorySale            (piece-wise sales of sets)
OldGoldPurchase ──< OldGoldLine
UdhariSale ──< UdhariRepayment
```

---

## Getting Started

**Requirements:** Node.js 20+, Docker Desktop

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env

# 3. Start local PostgreSQL (port 5433)
docker compose up -d

# 4. Create the tables (use db push: the migration history does not build a fresh database)
npx prisma db push

# 5. Seed the admin account (uses ADMIN_* from .env)
npm run db:seed

# 6. Run the app
npm run dev        # http://localhost:3000
```

Default login: `admin / admin123`. **Change it in `.env` before deploying.**

---

## Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | 32+ character secret that signs session JWTs |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Seeded admin account |
| `STAFF_USERNAME` / `STAFF_PASSWORD` / `STAFF_NAME` | Optional read-only employee account (created only when `STAFF_PASSWORD` is set) |
| `BACKUP_DIR` | Backup folder (default `./backups`; a synced cloud folder is recommended) |
| `BACKUP_INTERVAL_HOURS` | How often to back up (default `24`) |
| `BACKUP_KEEP` | Number of backups to keep (default `30`) |

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:migrate` | Create & apply a migration |
| `npm run db:seed` | Seed the admin user |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:restore -- <file> --force` | Restore the database from a backup JSON |

---

## Project Structure

```
src/
├── app/            # App Router pages: (app) CRM, /gold, /stock, /vyapari, /api routes
├── components/     # UI by feature (collateral, customers, gold, stock, vyapari, financier…)
├── server/         # Server actions & queries, backup scheduler and report builder
├── lib/            # Auth, interest math, tally logic, formatting, Prisma client
├── i18n/           # English / Hindi dictionaries + provider
└── middleware.ts   # Role-based route protection
prisma/             # schema.prisma, migrations, seed
scripts/            # Demo data, backup restore
```

---

## Deployment

1. Point `DATABASE_URL` at a managed PostgreSQL (Neon, Supabase, Render, RDS…).
2. Set a strong `AUTH_SECRET`.
3. Run:
   ```bash
   npx prisma migrate deploy
   npm run build && npm start
   ```

---

## Glossary

| Term | Meaning |
|---|---|
| Girvi | Mortgage / pledge of jewellery against a loan |
| Muddal | Principal amount of a loan |
| Udhari | Sale on credit |
| Vyapari | Dealer / trader |
| Ushina | Interest-free temporary loan to a partner |
| Bhangar | Old / scrap gold bought back |
| HUID | Hallmark Unique ID on hallmarked gold |

| `npm run db:seed` | seed the admin user |
| `npm run db:studio` | Prisma Studio (browse the DB) |

## Putting it live for the shop

See [deploy/GO-LIVE.md](deploy/GO-LIVE.md): setting up the shop computer, auto-start, the secure
address for phones, backups and restoring, and changing passwords.
