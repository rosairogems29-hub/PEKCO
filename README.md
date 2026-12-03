# PEKOOC — AI-powered multi-vendor shopping & gifting marketplace

Domain: **pekooc.com** · Stack: React 18 + TypeScript (Vite) · Node.js 20 + Express + TypeScript · PostgreSQL + Prisma

> **Status: production-oriented foundation, not a finished product.** The code was written to be inspected, extended and
> deployed by you. It was **not compiled or run** in the environment that generated it (no network / no `npm install`),
> so expect to fix small type or dependency issues on first run. Nothing here has been security-audited or load-tested.

## 1. Architecture

```
pekooc/
├─ client/            React + Vite SPA (glassmorphism UI, emerald/peacock/teal/gold theme)
│  ├─ public/         pekooc-logo.png (your original logo, cropped), favicon.png
│  └─ src/            pages/, components/, context/ (auth, cart, wishlist), lib/api.ts, styles.css
├─ server/            Express API (TypeScript)
│  ├─ prisma/         schema.prisma, seed.ts
│  └─ src/            routes/, middleware/, lib/, jobs/, config/env.ts
├─ .env.example       all environment variables
├─ render.yaml        Render blueprint (web service + Postgres)
└─ railway.json       Railway config
```

**Single-service deployment:** `npm run build` builds the client, and the Express server serves `client/dist` plus the
`/api/*` routes from one Node process on one domain (simplest, cookie auth works without CORS tricks).
Split hosting (frontend on Vercel, API elsewhere) is possible — see §6.

**Security model**
- Passwords hashed with bcrypt (cost 12); JWT stored in an **httpOnly, Secure (prod), SameSite** cookie — never in localStorage.
- Roles `CUSTOMER`, `SELLER`, `ADMIN` enforced **server-side** on every route (`requireRole`); the DB user is re-checked each request so disabling a user or changing a role takes effect immediately. Frontend guards are UX only.
- Admin accounts can **only** be created via the seed script (`ADMIN_EMAIL`/`ADMIN_PASSWORD`); public registration can never produce an admin.
- Seller accounts start `PENDING` and need admin approval before they can create products or fulfil orders.
- Zod validation on all inputs, Helmet headers/CSP, rate limits on auth and AI endpoints, origin check on state-changing requests, JSON body size limit.
- Prices are always read from the database at checkout; stock is decremented atomically in a transaction.
- All secrets (JWT secret, DB URL, AI key) live only in server environment variables. The client only ever sees `VITE_*` variables (just an optional API URL).

## 2. Feature status (be honest about what is real)

| # | Feature | Status |
|---|---------|--------|
| 1 | Homepage, banners, product sections | ✅ Implemented. Banner **text is generic placeholder** (`client/src/content/banners.ts`) — no real promotions claimed |
| 2 | Shopping & Gifts categories only | ✅ Category `kind` is `SHOPPING` or `GIFTS`; names seeded as placeholders, editable in Admin → Catalog |
| 3 | Search, filters, sorting, product page, wishlist | ✅ Implemented (Postgres `ILIKE` search; no full-text engine) |
| 4 | AI gift assistant | ⚙️ **Needs your `ANTHROPIC_API_KEY`.** Calls the Anthropic API server-side, only recommends products that exist in your catalog (IDs validated). Without a key it falls back to simple keyword matching and says so in the UI |
| 5 | Gift Box Builder | ✅ Multi-product box, wrapping, ribbon colour, personalised card with live preview. Wrapping options are **placeholders priced 0** until you set real ones in Admin |
| 6 | Cart & checkout | ✅ Client cart (localStorage, non-sensitive) + server-validated checkout. Payment: **cash on delivery only** |
| 7 | Customer registration/login/account | ✅ Register, login, profile, password change |
| 8 | Seller registration & dashboard | ✅ Registration, approval flow, product CRUD (image by https URL), orders, stats. **No image upload** (add S3/Cloudinary yourself) |
| 9 | Admin dashboard | ✅ Overview, sellers, products/inventory, orders, users, catalog |
| 10 | Product, inventory, order, payment management | ✅ Stock edits, status changes, mark payment PAID/REFUNDED manually |
| 11 | Order tracking & notifications | ✅ Event timeline + **in-app** notifications. ❌ No email/SMS/push (add a provider in `server/src/lib/notify.ts`) |
| 12 | Gift reminders | ✅ Yearly birthdays/anniversaries → in-app notification (background job every 6 h). ❌ No email/SMS |
| 13 | Analytics | ✅ Top searches, zero-result searches, most-viewed, best sellers, daily sales (30 days) |
| — | **Online payments** | ❌ **Not integrated.** `ONLINE` method returns HTTP 501. See `server/src/lib/payments.ts` for where to add Stripe/PayHere/etc. + a signed webhook |
| — | Seller payouts, commissions, refunds, tax/shipping rules, multi-currency, returns | ❌ Not implemented |
| — | Products, prices, inventory | ❌ **None are invented.** Optional `SEED_DEMO=true` creates 8 items titled `[DEMO]` with fake prices (blocked in production) |

## 3. Local development

Requirements: Node 20+, PostgreSQL 14+.

```bash
cp .env.example .env            # edit DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install                     # installs both workspaces
npm run db:generate -w server   # generate Prisma client
npm run db:migrate              # first time: creates + applies the initial migration (name it "init")
npm run db:seed                 # categories, placeholder wrappings, admin user (+ demo data if SEED_DEMO=true)
npm run dev:server              # API on :4000
npm run dev:client              # app on :5173 (proxies /api to :4000)
```

Log in at `/login` with your `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then open `/admin`.
To try seller flow: register at `/sell`, approve the store in Admin → Sellers.

### Database & migrations
`server/prisma/schema.prisma` is the source of truth (users, sellers, categories, products, wishlist, orders, order items, order events, payments, gift boxes, wrappings, reminders, notifications, search logs, product views).
Because this project was generated without a database, **migration SQL files are not included**. Run `npm run db:migrate` once locally to generate `server/prisma/migrations/…`, **commit that folder**, and production will apply it with `prisma migrate deploy` (already in the start commands). For a throwaway environment you may use `npm run db:push` instead.

## 4. Environment variables
See `.env.example` (documented inline). Required: `DATABASE_URL`, `JWT_SECRET` (32+ chars), `CLIENT_ORIGIN`.
Optional: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `CURRENCY`, `COOKIE_SAMESITE`, `VITE_API_URL`.
**Never commit `.env`.** Set variables in your host's dashboard.

## 5. Deployment (single service, recommended)

**Render:** push to GitHub → New → Blueprint → select the repo (uses `render.yaml`: web service + Postgres). Set `CLIENT_ORIGIN=https://pekooc.com`, `ANTHROPIC_API_KEY` (optional), then run the seed once from the Render shell with `ADMIN_EMAIL`/`ADMIN_PASSWORD` set: `npm run db:seed`.

**Railway:** New project → Deploy from GitHub → add the PostgreSQL plugin (it provides `DATABASE_URL`) → set the variables from `.env.example` → deploy (uses `railway.json`). Run `npm run db:seed` once via the Railway shell.

Generic Node host: `npm ci && npm run build`, then `npm run db:deploy && npm run start` with the environment set. Put it behind HTTPS and point `pekooc.com` at it. Rotate any password you typed into a chat or shared in plain text.

## 6. Vercel (frontend only)
Vercel suits the `client/` folder only (Express API cannot run as-is). Deploy `client/` as a Vite project, set `VITE_API_URL=https://<your-api-host>`, and on the API set `CLIENT_ORIGIN=https://pekooc.com` and `COOKIE_SAMESITE=none` (requires HTTPS on both). Cross-site cookies are blocked by some browsers — a same-domain setup (e.g. `pekooc.com` + `api.pekooc.com`) with `lax` is more reliable.

## 7. Before you go live (checklist)
- [ ] Run `npm install`, fix any compile errors (`npm run build`), add automated tests.
- [ ] Commit generated Prisma migrations.
- [ ] Integrate a real payment provider + webhook; decide refund/payout flow.
- [ ] Add email/SMS delivery for notifications and reminders; password-reset flow & email verification (not included).
- [ ] Image upload/storage, product moderation, terms/privacy pages (reminders store other people's birthdays — personal data), cookie/GDPR compliance.
- [ ] Remove `[DEMO]` products; replace placeholder wrapping options and banners.
- [ ] Review security headers/CSP, backups, logging/monitoring, and have the code audited.
- [ ] Verify your use of the AI provider's terms and pricing; the key is only ever used server-side.
