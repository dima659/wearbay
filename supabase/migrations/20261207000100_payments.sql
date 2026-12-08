-- ============================================================
--  wearbay · payments, subscriptions, audit
--  Forward migration. Rollback: supabase/rollbacks/20261207000100_payments.sql
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- profiles (server-owned, Telegram identity) ----------
create table if not exists public.profiles (
  id            uuid primary key default gen_random_uuid(),
  telegram_id   bigint not null unique,
  username      text,
  first_name    text,
  last_name     text,
  photo_url     text,
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

-- ---------- plans ----------
create table if not exists public.plans (
  id            text primary key,
  title         text not null,
  price_rub     integer not null check (price_rub >= 0),
  price_stars   integer not null check (price_stars >= 0),
  days          integer not null check (days > 0),
  active        boolean not null default true
);

insert into public.plans (id, title, price_rub, price_stars, days)
values ('seller', 'Подписка продавца', 3000, 1500, 30)
on conflict (id) do nothing;

-- ---------- subscriptions ----------
create table if not exists public.subscriptions (
  user_id       uuid primary key references public.profiles(id) on delete cascade,
  plan_id       text references public.plans(id),
  status        text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  started_at    timestamptz,
  until         timestamptz,
  updated_at    timestamptz not null default now()
);

-- ---------- payments ----------
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  plan_id             text not null references public.plans(id),
  provider            text not null check (provider in ('stars', 'bank')),
  status              text not null default 'created'
                        check (status in ('created', 'pending', 'paid', 'cancelled', 'refunded')),
  amount_rub          integer check (amount_rub is null or amount_rub >= 0),
  amount_stars        integer check (amount_stars is null or amount_stars >= 0),
  currency            text not null default 'RUB',
  invoice_payload     text unique,
  external_id         text,
  telegram_charge_id  text unique,
  provider_charge_id  text,
  bank_reference      text,
  metadata            jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  paid_at             timestamptz,
  cancelled_at        timestamptz,
  refunded_at         timestamptz
);

-- one open payment per provider per user (anti-spam / anti double-charge)
create unique index if not exists payments_one_open_per_provider
  on public.payments (user_id, provider)
  where status in ('created', 'pending');

create index if not exists payments_user_created_idx
  on public.payments (user_id, created_at desc);

create index if not exists payments_status_idx
  on public.payments (status, created_at desc);

-- ---------- webhook / provider journal ----------
create table if not exists public.payment_events (
  id            bigserial primary key,
  payment_id    uuid references public.payments(id) on delete set null,
  source        text not null,
  event_type    text not null,
  external_id   text,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create unique index if not exists payment_events_source_external_uidx
  on public.payment_events (source, external_id)
  where external_id is not null;

-- ---------- audit log (no PII in details) ----------
create table if not exists public.audit_log (
  id          bigserial primary key,
  actor_id    uuid references public.profiles(id) on delete set null,
  action      text not null,
  entity      text,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

-- ---------- updated_at trigger ----------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists payments_touch on public.payments;
create trigger payments_touch before update on public.payments
  for each row execute function public.touch_updated_at();

drop trigger if exists subscriptions_touch on public.subscriptions;
create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

-- ---------- idempotent activation (called by the webhook only) ----------
create or replace function public.apply_successful_payment(
  p_payment_id        uuid,
  p_telegram_charge   text,
  p_provider_charge   text,
  p_amount            integer,
  p_currency          text
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
  v_days    integer;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'payment_not_found';
  end if;

  -- idempotency: repeated webhook does not extend the subscription twice
  if v_payment.status = 'paid' then
    return v_payment;
  end if;

  if v_payment.status not in ('created', 'pending') then
    raise exception 'invalid_payment_status:%', v_payment.status;
  end if;

  if p_currency is distinct from v_payment.currency then
    raise exception 'currency_mismatch';
  end if;

  if p_amount is not null and v_payment.amount_stars is not null and p_amount <> v_payment.amount_stars then
    raise exception 'amount_mismatch';
  end if;

  if p_telegram_charge is not null and exists (
    select 1 from public.payments
    where telegram_charge_id = p_telegram_charge and id <> p_payment_id
  ) then
    raise exception 'duplicate_charge';
  end if;

  select days into v_days from public.plans where id = v_payment.plan_id;
  if v_days is null then
    raise exception 'plan_not_found';
  end if;

  update public.payments
     set status = 'paid',
         paid_at = now(),
         telegram_charge_id = coalesce(p_telegram_charge, telegram_charge_id),
         provider_charge_id = coalesce(p_provider_charge, provider_charge_id)
   where id = p_payment_id
   returning * into v_payment;

  insert into public.subscriptions (user_id, plan_id, status, started_at, until)
  values (v_payment.user_id, v_payment.plan_id, 'active', now(), now() + make_interval(days => v_days))
  on conflict (user_id) do update
     set status = 'active',
         plan_id = excluded.plan_id,
         started_at = case
           when public.subscriptions.until is not null and public.subscriptions.until > now()
             then public.subscriptions.started_at
           else now()
         end,
         until = greatest(coalesce(public.subscriptions.until, now()), now())
                 + make_interval(days => v_days);

  insert into public.audit_log (actor_id, action, entity, entity_id, details)
  values (
    v_payment.user_id,
    'payment.paid',
    'payment',
    v_payment.id::text,
    jsonb_build_object('provider', v_payment.provider)
  );

  return v_payment;
end;
$$;

-- ---------- refund (admin / service role only) ----------
create or replace function public.apply_payment_refund(p_payment_id uuid)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
  v_days    integer;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'payment_not_found';
  end if;
  if v_payment.status = 'refunded' then
    return v_payment;
  end if;
  if v_payment.status <> 'paid' then
    raise exception 'invalid_payment_status:%', v_payment.status;
  end if;

  select days into v_days from public.plans where id = v_payment.plan_id;

  update public.payments
     set status = 'refunded',
         refunded_at = now()
   where id = p_payment_id
   returning * into v_payment;

  update public.subscriptions
     set until = greatest(now(), until - make_interval(days => v_days)),
         status = case
           when until - make_interval(days => v_days) > now() then 'active'
           else 'expired'
         end
   where user_id = v_payment.user_id;

  insert into public.audit_log (actor_id, action, entity, entity_id, details)
  values (
    v_payment.user_id,
    'payment.refunded',
    'payment',
    v_payment.id::text,
    jsonb_build_object('provider', v_payment.provider)
  );

  return v_payment;
end;
$$;

-- ---------- deny by default: no client access, service_role only ----------
alter table public.profiles        enable row level security;
alter table public.plans           enable row level security;
alter table public.subscriptions   enable row level security;
alter table public.payments        enable row level security;
alter table public.payment_events  enable row level security;
alter table public.audit_log       enable row level security;

revoke all on public.profiles       from anon, authenticated;
revoke all on public.plans          from anon, authenticated;
revoke all on public.subscriptions  from anon, authenticated;
revoke all on public.payments       from anon, authenticated;
revoke all on public.payment_events from anon, authenticated;
revoke all on public.audit_log      from anon, authenticated;

revoke all on function public.apply_successful_payment(uuid, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.apply_payment_refund(uuid) from public, anon, authenticated;
