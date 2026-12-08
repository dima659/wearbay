// wearbay · payments API
// All calls are authenticated with Telegram initData; the database key never
// reaches the client. Payment status changes only here or in the webhook.

import { adminClient, botToken } from '../_shared/supabase.ts';
import { verifyInitData, type VerifiedInitData } from '../_shared/initData.ts';
import { tgApi } from '../_shared/telegram.ts';
import { clientError, json, preflight, readJson } from '../_shared/http.ts';

const PLAN_ID = 'seller';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Body = Record<string, unknown>;

function bankDetails() {
  const details = {
    card: Deno.env.get('BANK_CARD') || '',
    phone: Deno.env.get('BANK_PHONE') || '',
    bank: Deno.env.get('BANK_NAME') || '',
    holder: Deno.env.get('BANK_HOLDER') || '',
    link: Deno.env.get('BANK_LINK') || '',
  };
  return details.card || details.phone || details.link ? details : null;
}

async function auth(req: Request): Promise<VerifiedInitData> {
  const initData = req.headers.get('x-telegram-init-data') || '';
  return verifyInitData(initData, botToken(), 86400);
}

async function profileFor(tgUser: VerifiedInitData['user']) {
  const supabase = adminClient();
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        telegram_id: tgUser.id,
        username: tgUser.username ?? null,
        first_name: tgUser.first_name ?? null,
        last_name: tgUser.last_name ?? null,
        photo_url: tgUser.photo_url ?? null,
      },
      { onConflict: 'telegram_id' },
    )
    .select('id, telegram_id, username, first_name, is_admin')
    .single();
  if (error || !data) throw new Error('profile_upsert_failed');
  return data;
}

async function loadState(userId: string) {
  const supabase = adminClient();
  const [sub, plan, payments] = await Promise.all([
    supabase.from('subscriptions').select('status, started_at, until, plan_id').eq('user_id', userId).maybeSingle(),
    supabase.from('plans').select('id, title, price_rub, price_stars, days').eq('id', PLAN_ID).maybeSingle(),
    supabase
      .from('payments')
      .select('id, provider, status, amount_rub, amount_stars, currency, created_at, paid_at, external_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);
  if (plan.error) throw new Error('plan_load_failed');

  const row = sub.data;
  const active = !!row && row.status === 'active' && !!row.until && new Date(row.until).getTime() > Date.now();
  return {
    plan: plan.data,
    subscription: row
      ? { status: row.status, active, startedAt: row.started_at, until: row.until, planId: row.plan_id }
      : { status: 'none', active: false, startedAt: null, until: null, planId: null },
    payments: payments.data ?? [],
  };
}

async function createPayment(userId: string, provider: string) {
  const supabase = adminClient();
  const { data: plan, error: planError } = await supabase
    .from('plans')
    .select('id, price_rub, price_stars, days, active')
    .eq('id', PLAN_ID)
    .single();
  if (planError || !plan || !plan.active) throw new Error('plan_unavailable');

  if (provider === 'stars' && !plan.price_stars) throw new Error('stars_price_missing');
  if (provider === 'bank' && !bankDetails()) throw new Error('bank_not_configured');

  const { data: existing } = await supabase
    .from('payments')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', provider)
    .in('status', ['created', 'pending'])
    .maybeSingle();
  if (existing) return existing;

  const id = crypto.randomUUID();
  const { data: created, error } = await supabase
    .from('payments')
    .insert({
      id,
      user_id: userId,
      plan_id: plan.id,
      provider,
      status: 'pending',
      amount_rub: plan.price_rub,
      amount_stars: provider === 'stars' ? plan.price_stars : null,
      currency: provider === 'stars' ? 'XTR' : 'RUB',
      invoice_payload: id,
    })
    .select('*')
    .single();

  if (error || !created) {
    // unique open-payment index won the race: return the existing row
    if ((error as { code?: string })?.code === '23505') {
      const { data } = await supabase
        .from('payments')
        .select('*')
        .eq('user_id', userId)
        .eq('provider', provider)
        .in('status', ['created', 'pending'])
        .maybeSingle();
      if (data) return data;
    }
    throw new Error('payment_create_failed');
  }
  return created;
}

async function starsLink(paymentId: string, stars: number): Promise<string> {
  const link = await tgApi('createInvoiceLink', {
    title: 'Подписка wearbay',
    description: '30 дней: лоты и чаты без ограничений',
    payload: paymentId,
    provider_token: '',
    currency: 'XTR',
    prices: [{ label: 'Подписка на 30 дней', amount: stars }],
  });
  if (typeof link !== 'string' || !link) throw new Error('invoice_link_failed');
  return link;
}

async function handle(body: Body, req: Request): Promise<Response> {
  const action = String(body.action || 'state');
  const tg = await auth(req);
  const profile = await profileFor(tg.user);
  const supabase = adminClient();

  if (action === 'state') {
    return json({ ok: true, ...(await loadState(profile.id)) });
  }

  if (action === 'create') {
    const provider = String(body.provider || '');
    if (provider !== 'stars' && provider !== 'bank') return clientError('invalid_provider');

    const payment = await createPayment(profile.id, provider);

    if (provider === 'bank') {
      return json({
        ok: true,
        payment: { id: payment.id, status: payment.status, amountRub: payment.amount_rub },
        bank: bankDetails(),
        note: 'Переведите сумму и дождитесь подтверждения. Подписка включится только после проверки платежа.',
      });
    }

    let link = payment.external_id;
    if (!link) {
      try {
        link = await starsLink(payment.id, payment.amount_stars);
      } catch (err) {
        await supabase.from('payments').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', payment.id);
        throw err;
      }
      await supabase.from('payments').update({ external_id: link }).eq('id', payment.id);
    }
    return json({
      ok: true,
      payment: { id: payment.id, status: payment.status, amountStars: payment.amount_stars, currency: 'XTR' },
      invoiceLink: link,
    });
  }

  if (action === 'cancel') {
    const paymentId = String(body.paymentId || '');
    if (!UUID_RE.test(paymentId)) return clientError('invalid_payment_id');
    const { data, error } = await supabase
      .from('payments')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('id', paymentId)
      .eq('user_id', profile.id)
      .in('status', ['created', 'pending'])
      .select('id, status')
      .maybeSingle();
    if (error) throw new Error('payment_cancel_failed');
    return json({ ok: true, payment: data });
  }

  // ---------- admin ----------
  if (action.startsWith('admin_')) {
    if (!profile.is_admin) return clientError('forbidden', 403);

    if (action === 'admin_pending') {
      const { data, error } = await supabase
        .from('payments')
        .select('id, user_id, provider, status, amount_rub, created_at, metadata')
        .eq('provider', 'bank')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) throw new Error('admin_pending_failed');
      return json({ ok: true, payments: data ?? [] });
    }

    const paymentId = String(body.paymentId || '');
    if (!UUID_RE.test(paymentId)) return clientError('invalid_payment_id');

    if (action === 'admin_confirm_bank') {
      const { data: payment, error } = await supabase
        .from('payments')
        .select('id, provider, status, currency')
        .eq('id', paymentId)
        .single();
      if (error || !payment) return clientError('payment_not_found', 404);
      if (payment.provider !== 'bank' || payment.status !== 'pending') return clientError('payment_not_pending');

      const { error: rpcError } = await supabase.rpc('apply_successful_payment', {
        p_payment_id: paymentId,
        p_telegram_charge: null,
        p_provider_charge: null,
        p_amount: null,
        p_currency: payment.currency,
      });
      if (rpcError) throw new Error('bank_confirm_failed');

      await supabase.from('audit_log').insert({
        actor_id: profile.id,
        action: 'payment.manual_confirm',
        entity: 'payment',
        entity_id: paymentId,
        details: { provider: 'bank' },
      });
      return json({ ok: true, ...(await loadState(profile.id)) });
    }

    if (action === 'admin_refund') {
      const { error } = await supabase.rpc('apply_payment_refund', { p_payment_id: paymentId });
      if (error) throw new Error('refund_failed');
      await supabase.from('audit_log').insert({
        actor_id: profile.id,
        action: 'payment.refund',
        entity: 'payment',
        entity_id: paymentId,
        details: {},
      });
      return json({ ok: true, ...(await loadState(profile.id)) });
    }

    return clientError('unknown_action');
  }

  return clientError('unknown_action');
}

Deno.serve(async (req) => {
  const opt = preflight(req);
  if (opt) return opt;
  if (req.method !== 'POST') return clientError('method_not_allowed', 405);

  try {
    const body = await readJson(req);
    return await handle(body, req);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown_error';
    if (message.startsWith('init_data_')) return clientError('unauthorized', 401);
    if (message === 'payload_too_large' || message === 'invalid_json') return clientError(message, 413);
    console.error('payments_error', message);
    return clientError('server_error', 500);
  }
});
