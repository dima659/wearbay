# Supabase backend (wearbay)

Postgres + RLS + Edge Functions. The browser never talks to Postgres directly:
every request goes through an Edge Function, which verifies Telegram `initData`
and uses `service_role` on the server only.

## Layout

```
migrations/20261207000100_payments.sql    forward migration (tables, functions, RLS)
rollbacks/20261207000100_payments.sql     matching rollback
functions/_shared/                        HMAC initData, HTTP, Telegram, admin client
functions/payments/                       payment API (create/cancel/state/admin)
functions/telegram-webhook/               successful_payment webhook (Stars)
tests/initData.test.ts                    HMAC / expiry unit tests (deno test)
tests/payments_rls.sql                    "deny by default" privilege test
tests/payments_webhook.sql                idempotency / amount / refund test
```

## 1. Create the project

1. <https://supabase.com> → New project (free plan).
2. Project Settings → API: copy **Project URL** and **anon key** for the frontend.
   **Never put `service_role` in the frontend or in this chat.**
3. Database → Extensions: `pgcrypto` is created by the migration.

## 2. Apply the migration

```bash
supabase link --project-ref <ref>
supabase db push
```

Or run the SQL manually in the SQL editor:

```sql
\i supabase/migrations/20261207000100_payments.sql
```

Rollback (reversible pair):

```bash
psql "$DATABASE_URL" -f supabase/rollbacks/20261207000100_payments.sql
```

## 3. Edge Function secrets

```bash
supabase secrets set \
  TELEGRAM_BOT_TOKEN=123456:bot-token \
  TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 32) \
  ALLOWED_ORIGIN=https://your-frontend.example \
  BANK_CARD="0000 0000 0000 0000" \
  BANK_HOLDER="Имя Фамилия" \
  BANK_NAME="Т-Банк" \
  BANK_LINK=""
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by the platform.

## 4. Generate a Stars invoice

The `payments` function calls `createInvoiceLink` with `currency: "XTR"` and
`provider_token: ""` (required for Telegram Stars). The invoice payload is the
payment UUID, so the webhook can match the payment.

## 5. Deploy and set the webhook

```bash
supabase functions deploy payments
supabase functions deploy telegram-webhook --no-verify-jwt
```

`--no-verify-jwt` is required for the Telegram webhook: it authenticates with
the `X-Telegram-Bot-Api-Secret-Token` header instead of a Supabase JWT.

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://<ref>.functions.supabase.co/telegram-webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

## 6. Make yourself admin

```sql
update public.profiles set is_admin = true where telegram_id = <your-telegram-id>;
```

Admin actions are exposed by the same `payments` function:
`admin_pending`, `admin_confirm_bank`, `admin_refund`.

## 7. Tests

```bash
deno test supabase/tests/initData.test.ts
psql "$DATABASE_URL" -f supabase/tests/payments_rls.sql
psql "$DATABASE_URL" -f supabase/tests/payments_webhook.sql
```

## Security invariants

- `payments.status = 'paid'` is written only by `apply_successful_payment`,
  which is executable by `service_role` only.
- Repeated webhooks are idempotent: the payment row is locked, `paid` returns
  early, and `telegram_charge_id` is unique.
- Amount and currency are re-checked against the stored payment.
- RLS is enabled on every table and no client policies exist; table privileges
  are revoked from `anon` and `authenticated`.
- The Telegram webhook requires the secret header; invalid requests get 401.
- Card data is never accepted or stored. Bank transfers are confirmed manually
  by an admin and leave an audit-log entry.
- `payment_events` stores the raw provider event (no card data) for disputes.
