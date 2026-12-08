-- Run against a Supabase database:
--   psql "$DATABASE_URL" -f supabase/tests/payments_rls.sql
-- Fails loudly if a client role can read or write payment tables.

do $$
begin
  if has_table_privilege('anon', 'public.payments', 'SELECT') then
    raise exception 'anon can select payments';
  end if;
  if has_table_privilege('authenticated', 'public.payments', 'SELECT') then
    raise exception 'authenticated can select payments';
  end if;
  if has_table_privilege('anon', 'public.subscriptions', 'SELECT') then
    raise exception 'anon can select subscriptions';
  end if;
  if has_table_privilege('authenticated', 'public.profiles', 'SELECT') then
    raise exception 'authenticated can select profiles';
  end if;
  if has_table_privilege('authenticated', 'public.payment_events', 'INSERT') then
    raise exception 'authenticated can write payment_events';
  end if;
  if has_function_privilege('anon', 'public.apply_successful_payment(uuid,text,text,integer,text)', 'EXECUTE') then
    raise exception 'anon can execute apply_successful_payment';
  end if;
  if has_function_privilege('authenticated', 'public.apply_successful_payment(uuid,text,text,integer,text)', 'EXECUTE') then
    raise exception 'authenticated can execute apply_successful_payment';
  end if;
  if has_function_privilege('authenticated', 'public.apply_payment_refund(uuid)', 'EXECUTE') then
    raise exception 'authenticated can execute apply_payment_refund';
  end if;
end $$;
