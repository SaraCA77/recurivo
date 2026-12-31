<div align="center">

<img src="apps/web/public/recurivo-mark.svg" alt="Recurivo" width="84">

# Recurivo

**Smart subscription tracking**

*Every payment, under control.*

[🇨🇴 Español](README.md) · **🇬🇧 English**

[Beta application](https://recurivo.vercel.app) · [Legal documents (Spanish)](https://recurivo.vercel.app/legal.html) · [Roadmap (Spanish)](docs/ROADMAP.md) · [Security policy (Spanish)](SECURITY.md)

**Mi Engineering Lab — developed by [Sara Camacho](https://github.com/SaraCA77)**

</div>

## About Recurivo

Recurivo centralizes subscriptions and recurring payments so you can understand what you pay, when, in which currency, and how much actually comes out of your budget. It is a bilingual (Spanish and English) beta portfolio project with light and dark themes and a responsive mobile interface.

### Available features

- Email/password and Google sign-in and registration; account profile, password changes and account deletion.
- Password recovery via a temporary code and beta welcome emails for new accounts through Brevo.
- Manual subscription tracking: service name, plan, category, provider, amount, currency, frequency, next renewal date and status.
- Payment references with labels, types, digital wallets and optional last four digits; full card numbers, CVVs and expiration dates are never requested.
- Per-currency overview, calendar, charge history, in-app alerts and dashboard pagination.
- Shared subscriptions: owner or participant, number of people, individual contribution and estimated personal cost.
- Optional Gmail import, searching for receipts and invoices, recognizing providers and proposing editable subscription entries.
- Image and camera import with browser-based OCR; inferred dates and currencies must be reviewed before saving.
- Rule-based savings suggestions using subscription categories and user records.
- Account-free demo with fictional data; changes are not persisted.

Recurivo has no bank connection, does not process payments and does not cancel external subscriptions. Amounts and alerts are estimates; recording an invoice does not establish that a bank has confirmed payment.

**Recurivo Insights:** rule-based recommendations, comparison of invoiced or confirmed charges, monthly usage reviews, savings simulator, user-recorded actual savings, and shared contributions per billing date. Currencies remain separate; transfers are not verified and services are not canceled automatically.
- Shared contributions: select a subscription with search and a billing cycle. Confirmations are independent per cycle; undo and save a contribution or delete only an incorrect period. History and participants are paginated.

- Charge history: projects expected charges from the configured billing date (90 days ahead and up to 12 months overdue); edit amount, date and status. Expected amounts are not actual payments until invoiced or confirmed. Insights Price changes compares invoiced/confirmed records only. Shared contributions are accessible from their subscription.

## Architecture

```mermaid
flowchart LR
    U[Web / mobile user] --> W[React + Vite · Vercel]
    W --> A[NestJS REST API · Railway]
    A --> P[(PostgreSQL · Neon)]
    A --> B[Brevo · Transactional email]
    W --> G[Google Identity Services]
    W --> M[Gmail API · optional permission]
    W --> O[Tesseract OCR · in browser]
```

| Component | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Lucide, CSS |
| Backend | NestJS 11, TypeScript, JWT, Zod, Helmet, throttling |
| Persistence | PostgreSQL, Prisma ORM, SQL migrations |
| Identity | Google Identity Services and local passwords hashed using scrypt |
| Email | Brevo Transactional Email API |
| OCR | Tesseract.js, Spanish and English models served by the app |
| Infrastructure | Vercel (web), Railway (API), Neon (database) |
| Quality | Automated API and client utility tests, GitHub Actions |

### Monorepo structure

```text
recurivo/
├── apps/
│   ├── api/        # NestJS, authentication, REST API, Prisma, email
│   └── web/        # React, dashboard, OCR, Gmail, profile, settings
├── docs/           # Documentation and roadmap
├── scripts/        # Basic secret scanning
├── .github/        # CI
├── .env.example    # Example variables, no real credentials
└── docker-compose.yml
```

## Local development

Requirements: Node.js 22+, npm, Docker and Docker Compose, Git.

```bash
git clone https://github.com/SaraCA77/recurivo.git
cd recurivo
npm ci
docker compose up -d
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# Generate a unique local JWT_SECRET and store it only in apps/api/.env:
openssl rand -hex 32
npm run db:generate
npm run db:migrate
npm run dev:api
# In another terminal:
npm run dev:web
```

- Web: http://localhost:5173
- API: http://localhost:3000/api
- Swagger: http://localhost:3000/docs (development only)
- Health check: http://localhost:3000/api/health

Demo mode and email/password authentication work without Google. Password recovery requires a valid Brevo API key and sender. OAuth requires your own web application client.

## Environment variables

Production values are managed in Railway and Vercel. **Never** commit .env files, passwords, private connection strings, keys or tokens. The values in .env.example files are development examples.

### Backend (Railway)

| Variable | Purpose | Classification |
|---|---|---|
| DATABASE_URL | PostgreSQL pooled connection | Secret |
| DIRECT_URL | Direct PostgreSQL connection for migrations | Secret |
| JWT_SECRET | JWT signing secret, random, at least 32 characters | Secret |
| GOOGLE_CLIENT_ID | Web OAuth client identifier | Public |
| WEB_ORIGIN | Authorized web origins for CORS | Configuration |
| PORT | HTTP port (Railway may assign it) | Configuration |
| NODE_ENV | Runtime environment | Configuration |
| BREVO_API_KEY | Restricted transactional email key | Secret |
| BREVO_FROM_EMAIL | Verified sender | Contact configuration |

### Frontend (Vercel)

| Variable | Purpose |
|---|---|
| VITE_API_URL | Public API URL, including /api |
| VITE_GOOGLE_CLIENT_ID | Same public OAuth client identifier as the backend |

VITE_ variables are intended for browser-exposed configuration. Never use them to store secrets.

## Authentication and integrations

### Google

1. Create a web application client in Google Auth Platform and configure branding, audience and consent.
2. Authorize the relevant local development or production web origin.
3. For production, authorize exactly `https://recurivo.vercel.app/api/auth/google/callback` as the redirect URI. The iOS redirect uses a temporary HttpOnly/Secure cookie and CSRF validation; Vercel forwards the relevant endpoints to Railway.
4. Configure the same public client identifier in both services.
5. Gmail import requires enabling the Gmail API and separately requesting the restricted `gmail.readonly` scope. During testing, enroll test users. A public release of this feature must meet applicable Google verification requirements.

Google sign-in and Gmail access are independent. Local and Google accounts sharing the same email are not linked automatically. Google-only accounts manage their passwords through Google.

### Imports and data

Gmail searches up to 200 matching messages from the past 365 days, with specific searches for invoices, Apple, GoDaddy, Hostinger and other providers. Extraction takes place in the browser; only fields reviewed and confirmed by the user are sent to the API. Gmail tokens and email content are not persisted in the database.

OCR runs locally in the browser; images are not uploaded to the backend for recognition. Results may be incomplete or inaccurate and require confirmation. Camera capture depends on browser permissions and compatibility.

### Brevo

Verify a sender and preferably authenticate the sending domain. Use an API key restricted to transactional email; campaign and SMS permissions are not required. Configure allowed IP addresses according to the actual infrastructure and review provider delivery requirements. A successful deployment does not guarantee email delivery.

- New accounts receive a beta welcome email in Spanish or English; delivery is best effort and failures do not prevent signup.
- Password recovery returns a generic response without revealing whether an email address is registered; only accounts with a password are eligible.
- Recovery codes contain 16 hexadecimal characters, are stored as SHA-256 digests, expire after 20 minutes, have a persistent two-minute request cooldown, and are single-use. Password changes invalidate previous sessions and codes.
- Recovery codes are not included in email links. Codes and keys are not recorded in application logs.
- Verify real delivery using a test account and Brevo transactional logs.

## Main API

| Method and route (prefix /api) | Purpose |
|---|---|
| GET /health | Service health |
| POST /auth/register · /auth/login · /auth/google | Authentication |
| POST /auth/google/callback · /auth/google/complete | Google mobile redirect |
| GET /auth/me · POST /auth/password | Profile and password |
| GET /auth/recovery-status | Presence of Brevo configuration (not a delivery test) |
| POST /auth/forgot-password · /auth/reset-password | Password recovery |
| POST /auth/delete-challenge · DELETE /auth/me | Account deletion with verification |
| POST /auth/consent | Versioned consent |
| GET/POST /subscriptions · PUT/DELETE /subscriptions/:id | Subscriptions |
| POST /subscriptions/:id/charges | Record a charge |
| GET/POST /payment-methods · DELETE /payment-methods/:id | Payment references |

Private routes require a valid Bearer token. All subscription and payment-reference queries are scoped to the authenticated user. The API validates inputs and uses PostgreSQL Decimal for monetary values; amounts in different currencies are not added together.

| GET /insights | Account reviews, savings and shared periods |
| PUT /insights/reviews/:id · PUT /insights/shared/:id | Save monthly review and date-specific contributions |
| DELETE /insights/shared/:id/:period | Delete an owned contribution period |
| POST /insights/savings · DELETE /insights/savings/:id | Create or delete user-confirmed savings |
| PUT /subscriptions/:id/charges/scheduled/:day · PUT /subscriptions/:id/charges/:chargeId | Edit or confirm a scheduled or recorded charge |

## Deployment

- **Vercel:** root directory `apps/web`, Vite framework, VITE_ variables. vercel.json defines rewrites limited to Google sign-in return endpoints. Public domain: [recurivo.vercel.app](https://recurivo.vercel.app).
- **Railway:** monorepo root. Build: `npm run build -w apps/api`. Pre-deploy: `npm run db:migrate`. Start: `npm run start -w apps/api`. Health check: `/api/health`.
- **Neon:** pooled URL for queries and direct URL for migrations. Review migrations and the target database before applying changes.
- **CI:** reproducible installation, tests and build; basic pattern-based secret scanning of available history.

## Testing and security

```bash
npm test
npm run build
node scripts/check-secrets.mjs --history
```

Tests cover input validation, passwords, recovery, Google authorization, Gmail and image extraction, shared costs and pagination. Secret scanning is an additional pattern-based defense, not a guarantee of the absence of sensitive data. Review binary files, documentation, hosting configuration, permissions, branches and external repositories before publishing. See [SECURITY.md (Spanish)](SECURITY.md).

## Status and next steps

Recurivo is in beta. Pending work includes initial email verification for local accounts, scheduled reminders, automatic renewal-date advancement, PDF import, Outlook integration, background synchronization, advanced deduplication and greater integration test coverage. Suggestions and imported data must be reviewed by the user. See [docs/ROADMAP.md (Spanish)](docs/ROADMAP.md).

Recurivo does not provide financial advice or guarantee third-party service availability.

## Author

**Sara Camacho Albarracín** · Mi Engineering Lab

- [GitHub — SaraCA77](https://github.com/SaraCA77)
- [LinkedIn — Sara Camacho Albarracín](https://www.linkedin.com/in/sara-camacho-albarracin-b267b915a/)

© 2026 Recurivo · Copyright by Sara Camacho. This attribution does not grant a license to use the source code.

### Private Gmail beta requests

Recurivo stores the requested email, last successful submission date and approval in PostgreSQL. Requests are limited to one per account every rolling 24 hours. The administrator signs in with her verified Google account and confirms testers in **Manage Gmail requests** after adding them to Google Cloud. Recurivo approval does not grant Google permissions.
