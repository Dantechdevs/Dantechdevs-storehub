# Connect the StoreHub frontend to the Laravel API

Paste this into Lovable together with `openapi.json`.

Build the frontend against the existing Laravel REST API. Do not use Supabase, do not create another backend,
and do not repeat business rules in the frontend. Use only the endpoints in the OpenAPI file; if a screen needs
one that is missing, show it as "coming soon" instead of faking data.

## Requests
- Base URL from `VITE_API_URL` (ends in `/api/v1`).
- Always send `Accept: application/json` and, with a body, `Content-Type: application/json`.
- After login or register: `Authorization: Bearer <token>`. Tokens last 7 days.
- Tenant endpoints: `X-Business-ID: <business id>`.
- `POST /orders`: a new UUID in `Idempotency-Key` for each checkout; reuse it on retries.
- If the base URL is an ngrok address, also send `ngrok-skip-browser-warning: 1`.

## Responses
- Register: `{"data":{"token":"...","business":{...}}}`
- Login: `{"data":{"token":"...","businesses":[{"id":1,"name":"...","pivot":{"role":"owner"}}]}}`
- Single record: `{"data":{...}}`
- Lists: `{"data":[...],"current_page":1,"last_page":3,"per_page":20,"total":55}`; use `?page=2`.
- Validation error (422): `{"message":"...","errors":{"sku":["..."]}}`
- Money fields are strings such as `"180.00"`; show them with the business `currency_code`.

## Status codes
401 sign in again. 402 subscription overdue (read-only; show billing). 403 role not allowed.
404 not found. 409 cannot delete. 422 show field errors. 429 wait and retry.

## M-Pesa
`POST /orders/{id}/pay` returns 202 with a payment `id`. Poll `GET /orders/{id}` for `payment_status: "paid"`.
If it is still unpaid after about 30 seconds, offer a button that calls `POST /payments/{id}/verify`.
