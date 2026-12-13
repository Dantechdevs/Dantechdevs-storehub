# Dantechdevs StoreHub — Backend Architecture (proposal for approval)

Dantechdevs Developers · 13 December 2026 · No application code yet

## 0. Decisions to approve

| # | Recommendation | Why |
|---|---|---|
| D1 | Laravel 13, PHP 8.3+, MySQL 8 | Current major release |
| D2 | **Two repositories**: `storehub-backend`, `storehub-frontend` | Lovable cannot import an existing repo. It creates its own, one per project |
| D3 | Each merchant connects **their own** Daraja shortcode. The platform shortcode collects subscriptions only | Holding merchants’ money brings settlement duties and possible CBK licensing (get legal advice) |
| D4 | Sanctum **bearer tokens** | The Lovable preview and custom store domains are cross-domain |
| D5 | cPanel for development and staging only; **VPS for production** | Production needs persistent queue workers, Redis and wildcard subdomains |
| D6 | Billing in arrears with caps (section 7) | Limits unpaid usage, especially AI cost |
| D7 | Add tables: `locations`, `stock_transfers`, `stock_transfer_items`, `stock_reservations`, `plan_features`, `idempotency_keys`, `import_jobs` | The spec’s transfers, overselling protection, plan limits and imports need them |

## 1. Backend architecture

Modular monolith: one deployable app, one database, clear module boundaries.

```mermaid
flowchart TD
  FE[Lovable React app] -->|HTTPS /api/v1| MW[Middleware: auth, tenant, permission, subscription, rate limit]
  MW --> C[Controllers + Form Requests]
  C --> S[Module services]
  S --> DB[(MySQL)]
  S --> Q[Queues + Scheduler]
  S --> ST[S3 storage]
  Q --> EXT[Daraja / OpenAI / Mail / SMS]
  SAF[Safaricom callbacks] --> CB[Callback controller] --> Q
```

Rules:

- Controllers handle HTTP only. Business logic lives in services.
- A module calls another module through its service or an event, not by writing to its tables.
- External providers sit behind interfaces (`PaymentProvider`, `AiProvider`, `SmsProvider`), so other countries can be added.
- Queue, cache and storage drivers come from `.env`, so moving from cPanel to a VPS is configuration only.

## 2. Database ERD

Every tenant-owned table carries `business_id`. Money is `DECIMAL(14,2)` with a `currency_code`. Timestamps are stored in UTC.

### Identity and tenancy

```mermaid
erDiagram
  users ||--o{ business_users : joins
  businesses ||--o{ business_users : has
  roles ||--o{ business_users : assigned
  roles }o--o{ permissions : grants
  businesses ||--|| business_settings : has
  businesses ||--o{ business_domains : owns
  businesses ||--o{ store_themes : uses
  businesses ||--o{ store_pages : publishes
  countries ||--o{ businesses : locates
  currencies ||--o{ countries : default
  countries ||--o{ tax_configurations : defines
```

### Catalogue and inventory

```mermaid
erDiagram
  categories ||--o{ products : groups
  brands ||--o{ products : labels
  products ||--o{ product_images : has
  products ||--o{ product_variations : has
  product_variations ||--o{ inventories : stocked
  locations ||--o{ inventories : holds
  inventories ||--o{ stock_movements : records
  inventories ||--o{ stock_reservations : reserves
  suppliers ||--o{ purchase_orders : receives
  purchase_orders ||--o{ purchase_order_items : contains
  locations ||--o{ stock_transfers : sends
  stock_transfers ||--o{ stock_transfer_items : contains
```

Every product has at least one variation (a default one), so stock and order lines always point to one thing.

### Customers, orders and payments

```mermaid
erDiagram
  customers ||--o{ customer_addresses : has
  customers ||--o{ carts : owns
  carts ||--o{ cart_items : contains
  customers ||--o{ orders : places
  orders ||--o{ order_items : contains
  orders ||--o{ order_status_histories : tracks
  payment_gateways ||--o{ payment_transactions : processes
  orders ||--o{ payment_transactions : paid_by
  payment_transactions ||--o{ payment_callbacks : receives
  payment_transactions ||--o{ refunds : reversed_by
  products ||--o{ product_reviews : reviewed
  coupons ||--o{ orders : applied
```

`discounts` and `campaigns` belong to a business.

### Subscriptions, AI and system

```mermaid
erDiagram
  subscription_plans ||--o{ plan_features : limits
  subscription_plans ||--o{ subscriptions : selected
  businesses ||--o{ subscriptions : has
  subscriptions ||--o{ subscription_invoices : billed
  subscription_invoices ||--o{ subscription_payments : paid_by
  subscriptions ||--o{ subscription_usage : meters
  businesses ||--o{ billing_ledgers : balance
  businesses ||--o{ ai_conversations : has
  ai_conversations ||--o{ ai_messages : contains
  businesses ||--o{ ai_usage_logs : consumes
  businesses ||--|| ai_settings : configures
  users ||--o{ audit_logs : performs
```

`notifications`, `system_settings`, `idempotency_keys` and `import_jobs` are supporting tables.

Key constraints:

- Unique per tenant: `(business_id, sku)`, `(business_id, slug)`, `(business_id, order_number)`.
- Composite foreign keys such as `(business_id, product_id)` stop a row pointing at another tenant’s record.
- Unique `checkout_request_id` and M-Pesa receipt number.
- `stock_movements`, `billing_ledgers` and `audit_logs` are append-only.

## 3. Laravel directory structure

```text
app/
├── Modules/
│   ├── Auth/            ├── Orders/
│   ├── Business/        ├── Customers/
│   ├── Tenancy/         ├── Payments/
│   ├── Users/           ├── Subscriptions/
│   ├── Products/        ├── Invoices/
│   ├── Categories/      ├── AI/
│   ├── Inventory/       ├── Marketing/
│   ├── Reports/         ├── Countries/
│   ├── Notifications/   ├── Currencies/
│   └── Administration/
│        each: Controllers/ Requests/ Resources/ Models/
│              Services/ Policies/ Jobs/ Events/ routes.php
└── Support/             (money, phone numbers, API responses)
database/{migrations,seeders,factories}
tests/{Feature,Unit,Tenancy,Security}
docs/{architecture.md,api.md,env.md,openapi.json}
```

## 4. Multi-tenancy

| Request | How the tenant is found |
|---|---|
| Dashboard | `X-Business-ID` header, **checked against the user’s membership** |
| Storefront | `/storefront/{slug}` or a verified domain |
| Queue job | `business_id` in the payload; context set, then cleared |
| M-Pesa callback | From our stored transaction, never from the request body |

- A `BelongsToBusiness` trait adds a global scope and sets `business_id` on create.
- **Fail closed:** a tenant query with no tenant context throws an error.
- `business_id` is never mass-assignable.
- Spatie Permission runs with teams enabled, using `business_id` as the team key.
- Super Admin is a platform-level flag. Cross-tenant access uses separate `/admin` routes and is audited with a reason.
- Files live under `businesses/{id}/…`; private files use signed URLs.
- Cache keys include `business_id`.
- Raw queries bypass the global scope, so they need review and an isolation test.

Customers belong to one business. The same phone number at two stores is two records.

## 5. API architecture

| Group (under `/api/v1`) | Audience |
|---|---|
| `/auth` | Everyone |
| `/businesses`, `/products`, `/categories`, `/inventory`, `/orders`, `/customers`, `/payments`, `/subscriptions`, `/invoices`, `/ai`, `/reports` | Business staff |
| `/storefront/{slug}` (catalogue, cart, checkout, customer account) | Shoppers |
| `/admin` | Super Admin |
| `/webhooks/mpesa/{secret}` | Safaricom |

Success:

```json
{ "data": [], "meta": { "current_page": 1, "per_page": 20, "total": 0 }, "links": { "next": null } }
```

Error:

```json
{ "message": "The given data was invalid.", "code": "validation_failed", "errors": { "sku": ["The sku has already been taken."] } }
```

- Status codes: 200, 201, 204, 401, 402 (subscription restricted), 403, 404, 409, 422, 429.
- Another tenant’s record returns 404, so its existence is not revealed.
- Checkout and payment requests require an `Idempotency-Key` header.
- Money is sent as a string with its currency: `{"amount":"1000.00","currency":"KES"}`.
- OpenAPI is generated from the code, and checked in CI for breaking changes.
- CORS allows only listed frontend origins.

### Payments

1. Create the order, reserve stock and send the STK Push.
2. Store the raw callback, answer Safaricom quickly, and process it in a queued job.
3. Daraja callbacks are not signed. Use a secret URL, match the request ID and amount, and confirm with STK Query before marking an order paid.
4. Lock the transaction row, so a repeated callback changes nothing.
5. A scheduled job reconciles pending payments and releases expired reservations.

### AI

The model gets a fixed set of tools (for example `sales_summary`, `low_stock`). The server supplies `business_id`; the model cannot choose it. No free-form SQL. The customer shopping assistant sees only public catalogue data. Plan limits are checked before each call, and tokens and cost are logged after it.

## 6. Development roadmap

| Phase | Work | Done when |
|---|---|---|
| 1 | Laravel setup, CI, response format | Health endpoint and tests pass |
| 2 | Database design | Fresh migrate and seed succeed |
| 3 | Multi-tenancy | Isolation tests pass |
| 4 | Auth, roles, first OpenAPI spec | Lovable can log in |
| 5–7 | Business, Super Admin, Owner APIs | Register, approve, suspend work |
| 8–9 | Products, inventory | Concurrent sales cannot oversell |
| 10–11 | Orders, customers, M-Pesa | Sandbox checkout works, duplicates ignored |
| 12 | Subscriptions | Trial-to-overdue cycle passes with simulated dates |
| 13–14 | AI, reports | Limits enforced, totals reconcile |
| 15–16 | Security review, deployment | Backup restore tested |

Security tests are written in every phase; phase 15 is the final review.

## 7. Billing in arrears

Proposed defaults, all configurable:

`14-day trial → 1 month of use → invoice → 7 days to pay → 7 days grace → restricted`

- A merchant could use about **two months** before restriction without having paid.
- Require a verified phone number, one trial per business, and hard AI caps during the trial and first cycle.
- Restricted means dashboard is read-only and checkout is off. Login, payment and data export stay open. Nothing is deleted.
- Collect by STK Push prompt or manual paybill payment; do not assume automatic debit.
- Upgrades apply at once and are prorated on the next invoice. Downgrades apply next cycle.

## 8. Security strategy

| Risk | Control |
|---|---|
| Cross-tenant access | Scopes, policies, composite keys, two-tenant tests on every endpoint |
| Account takeover | Email verification, login throttling, expiring revocable tokens, 2FA for Super Admin |
| Token theft through XSS | Escape output, sanitise store page HTML, strict CSP on the frontend |
| Injection and bad input | Eloquent and bound parameters, Form Requests |
| Uploads | Type and size checks, random names, re-encode images |
| Credential leaks | Encrypted casts, secrets in `.env`, never returned by the API or logged |
| Fake payments | Checks in section 5 |
| Data loss | Daily encrypted off-site backups, monthly restore test |
| Personal data | Plan for Kenya’s Data Protection Act: registration, consent, export and deletion |

## Approval

Reply **“Approved”**, or list the decisions (D1–D7) or billing defaults you want changed. Phase 1 starts after that.
