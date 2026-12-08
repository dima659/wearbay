-- ============================================================
--  wearbay · rollback for 20261207000100_payments.sql
--  Run manually: supabase db execute --file supabase/rollbacks/...
-- ============================================================

drop function if exists public.apply_payment_refund(uuid);
drop function if exists public.apply_successful_payment(uuid, text, text, integer, text);

drop trigger if exists subscriptions_touch on public.subscriptions;
drop trigger if exists payments_touch on public.payments;
drop trigger if exists profiles_touch on public.profiles;
drop function if exists public.touch_updated_at();

drop table if exists public.audit_log;
drop table if exists public.payment_events;
drop table if exists public.payments;
drop table if exists public.subscriptions;
drop table if exists public.plans;
drop table if exists public.profiles;
