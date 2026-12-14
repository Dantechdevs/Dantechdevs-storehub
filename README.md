# Dantechdevs StoreHub — Frontend

"Your Business. Your Online Store. Your Growth."

Frontend of Dantechdevs StoreHub, a multi-tenant e-commerce SaaS platform (Kenya first, then Africa).
The backend is a **separate Laravel + MySQL REST API**; this repository contains the frontend only.

## Screenshots

![Homepage](docs/screenshots/home.jpg)

| Register | Log in |
| --- | --- |
| ![Register page](docs/screenshots/register.jpg) | ![Login page](docs/screenshots/login.jpg) |

<img src="docs/screenshots/home-phone.jpg" alt="Homepage on a phone" width="300">

Dashboard figures shown on the homepage are sample data.

## Status

| Area | State |
| --- | --- |
| Public website (Phase 1) | Built |
| Login and register | Connected to the Laravel API |
| API service layer | Products, categories, inventory, customers, orders, M-Pesa and subscriptions match the backend |
| Business dashboard | Basic: totals, products, stock, customers, sales, complete or cancel orders |
| Other dashboards, onboarding, storefront | Not built |

Backend: the `main` branch of this repository. This code lives on the `frontend` branch. **Never merge the two.**

Not available in the backend yet: contact form, password reset, email verification, businesses/admin, AI and reports.
The registration phone number is not saved by the backend yet.

The full specification is in [`docs/PROJECT_BRIEF.md`](docs/PROJECT_BRIEF.md).

## Tech stack

React 19, TypeScript (strict), TanStack Start / Router (file-based routes, SSR), Tailwind CSS v4,
shadcn/ui components, Lucide icons, Recharts, Vitest.

## Getting started

Requires Node.js 22 (or Bun).

1. Start the backend (`main` branch): `php artisan serve`
2. In this folder:

```sh
npm install --legacy-peer-deps   # plain install crashes in npm
cp .env.example .env   # VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
npm run dev            # http://localhost:8080
npm test
npm run build
```

The backend allows `http://localhost:8080` by default; add other origins to `FRONTEND_URLS` in its `.env`.
Leave `VITE_API_BASE_URL` empty to run as a design prototype: forms then say nothing was sent.

## Project structure

```
src/
  routes/            one file per page (/, /features, /pricing, /about, /contact, /login, /register, /terms, /privacy)
  components/
    brand/           logo
    site/            public-website layout, sections, previews, form notices
    ui/              reusable UI primitives (button, input, tabs, dialog, table, ...)
  data/              sample content (always shown with a "Sample" badge)
  hooks/             useApiSubmit and others
  lib/api/           API integration layer for Laravel
  styles.css         design system: colour, gradient, shadow and font tokens
docs/PROJECT_BRIEF.md
```

## Design system

Tokens live in `src/styles.css`: Deep Navy `#172554`, Indigo `#4F46E5`, Purple `#7C3AED`,
Background `#F8FAFC`, plus success (green), warning (amber) and destructive (red).
Components use the tokens (`bg-navy`, `text-primary`, `bg-brand-gradient`, `shadow-card`, ...),
never raw colour values. Headings use Plus Jakarta Sans, body text Inter.

## Laravel API integration

Everything goes through `src/lib/api`:

- `client.ts` — `apiRequest` / `api.get|post|put|patch|delete`, `createResource` for REST resources.
  Sends `Accept: application/json` and `Authorization: Bearer <token>`.
- `errors.ts` — `ApiError` (carries Laravel's 422 `errors` bag as `fieldErrors`),
  `ApiNetworkError`, `ApiNotConfiguredError`.
- `token.ts` — stores the Sanctum token issued by Laravel. Laravel is the only auth system.
- `types.ts` — proposed resource shapes; adjust to the real API.
- `services/` — `auth`, `businesses`, `products`, `categories`, `orders`, `customers`,
  `inventory`, `payments`, `subscriptions`, `ai`, `reports`, `contact`.

Contract: `docs/openapi.json` on the backend branch. Single records are `{ data }`; lists are Laravel's
default paginator, which `getList` turns into `{ data, meta }`. Money is a string. Tenant requests send
`X-Business-ID`, set at login from the first business.

## Content still to confirm

- Plan prices (KES 1,000 / 2,000 / 3,500) match the backend; the feature lists in `src/data/marketing.ts` are samples and not enforced.
- Testimonials are samples and labelled as such.
- Terms and Privacy pages are draft templates that need legal review.
