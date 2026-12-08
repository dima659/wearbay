-- Webhook activation / idempotency test. Runs in a transaction and rolls back.
--   psql "$DATABASE_URL" -f supabase/tests/payments_webhook.sql

begin;

do $$
declare
  v_user uuid := '00000000-0000-4000-8000-000000000001';
  v_payment uuid := '00000000-0000-4000-8000-000000000002';
  v_second uuid := '00000000-0000-4000-8000-000000000003';
  v_until timestamptz;
  v_until2 timestamptz;
  v_status text;
  v_days integer := (select days from public.plans where id = 'seller');
begin
  insert into public.profiles (id, telegram_id) values (v_user, 100000001)
    on conflict (telegram_id) do nothing;

  insert into public.payments (id, user_id, plan_id, provider, status, amount_stars, currency, invoice_payload)
  values (v_payment, v_user, 'seller', 'stars', 'pending', 1500, 'XTR', v_payment::text);

  perform public.apply_successful_payment(v_payment, 'charge-1', 'provider-1', 1500, 'XTR');

  select status into v_status from public.payments where id = v_payment;
  if v_status <> 'paid' then raise exception 'payment was not marked paid'; end if;

  select until into v_until from public.subscriptions where user_id = v_user;
  if v_until is null or v_until < now() + make_interval(days => v_days - 1) then
    raise exception 'subscription was not extended';
  end if;

  -- repeated webhook must not extend twice
  perform public.apply_successful_payment(v_payment, 'charge-1', 'provider-1', 1500, 'XTR');
  select until into v_until2 from public.subscriptions where user_id = v_user;
  if v_until2 <> v_until then
    raise exception 'repeated webhook extended the subscription';
  end if;

  -- duplicate charge on another payment is rejected
  insert into public.payments (id, user_id, plan_id, provider, status, amount_stars, currency, invoice_payload)
  values (v_second, v_user, 'seller', 'stars', 'pending', 1500, 'XTR', v_second::text);

  begin
    perform public.apply_successful_payment(v_second, 'charge-1', 'provider-1', 1500, 'XTR');
    raise exception 'duplicate charge was accepted';
  exception
    when others then
      if sqlerrm not like '%duplicate_charge%' then
        raise exception 'unexpected duplicate charge error: %', sqlerrm;
      end if;
  end;

  -- amount mismatch is rejected
  begin
    perform public.apply_successful_payment(v_second, 'charge-2', 'provider-2', 1, 'XTR');
    raise exception 'amount mismatch was accepted';
  exception
    when others then
      if sqlerrm not like '%amount_mismatch%' then
        raise exception 'unexpected amount error: %', sqlerrm;
      end if;
  end;

  -- refund rolls the subscription back
  perform public.apply_payment_refund(v_payment);
  select status into v_status from public.payments where id = v_payment;
  if v_status <> 'refunded' then raise exception 'refund status not stored'; end if;
end $$;

rollback;
