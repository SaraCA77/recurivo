# Recurivo
**Mi Engineering Lab** · Subscription control, payment references and charge reconciliation.

Recurivo helps people track recurring expenses, renewal dates and unexpectedly high charges. The first MVP supports manual subscriptions and payment references, a calendar, a multi-currency dashboard, charge history and in-app alerts. The app has Spanish and English UI and light/dark themes. A temporary demo is available without an account.

## Run locally
Requirements: Node.js 22+, npm, Docker (local PostgreSQL).
```sh
npm ci
docker compose up -d
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# Set JWT_SECRET to a unique random string (e.g. openssl rand -hex 32).
npm run db:migrate
npm run dev:api
# In a second terminal:
npm run dev:web
```
Web: http://localhost:5173. API: http://localhost:3000/api. Swagger: http://localhost:3000/docs (development only).

## Architecture
- React + Vite frontend; NestJS API; Prisma + PostgreSQL 17.
- Every subscription and payment method query is scoped to the authenticated user.
- Passwords are salted with scrypt; short-lived signed sessions are kept in tab-scoped sessionStorage to survive reloads; they are cleared at sign-out; no passwords, complete card numbers or CVVs are stored in plaintext.
- PostgreSQL Decimal for monetary data; currencies are never added together. Dashboard values are estimates, not confirmed payments.
- Optional Google Identity Services: configure matching GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID, including authorized JavaScript origins.
- API credentials remain on Railway, not in Vercel/frontend.

## Deployment
Vercel: root `apps/web`, Vite, `VITE_API_URL` pointing to the Railway API's /api prefix.
Railway: root repository, build `npm run build -w apps/api`, pre-deploy `npm run db:migrate`, start `npm run start -w apps/api`. Set DATABASE_URL, DIRECT_URL, JWT_SECRET, WEB_ORIGIN, PORT. Health: /api/health.
Neon: pooled database URI for requests and direct URI for migrations. Do not run migrations on a shared database without reviewing the migration.

## Status
First MVP, not a production-ready financial or banking platform. Email verification, recovery, Brevo delivery, recurring date advancement, PDF import, background email synchronization, advanced duplicate detection and automated background jobs are planned. No bank-account access. Gmail beta requests separate read-only consent and scans up to 200 matching messages from the last 365 days, with dedicated Apple, GoDaddy and Hostinger queries and product-level extraction in the browser. Invoices without clear recurrence are flagged for review. Only user-reviewed subscription fields are sent to the API; neither Gmail access tokens nor email contents are persisted. Gmail API must be enabled, the JavaScript origin authorized, and test users enrolled in Google Auth Platform. Public rollout requires Google restricted-scope verification as applicable. Google sign-in requires credentials; accounts created with a password do not automatically link to Google. A charge reported or invoiced is not equivalent to bank confirmation.

## Quality
```sh
npm test
npm run build
```
