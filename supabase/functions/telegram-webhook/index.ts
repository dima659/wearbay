// wearbay · Telegram Bot webhook
// Only this function may mark a Stars payment as paid.
// Set the webhook with:
//   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<FUNCTION_URL>&secret_token=<TELEGRAM_WEBHOOK_SECRET>

import { adminClient } from '../_shared/supabase.ts';
import { tgApi } from '../_shared/telegram.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

type TgUpdate = {
  update_id?: number;
  pre_checkout_query?: {
    id: string;
    invoice_payload?: string;
    currency?: string;
    total_amount?: number;
  };
  message?: {
    successful_payment?: {
      currency?: string;
      total_amount?: number;
      invoice_payload?: string;
      telegram_payment_charge_id?: string;
      provider_payment_charge_id?: string;
    };
  };
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);

  const secret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || '';
  const header = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!secret || !safeEqual(header, secret)) return json({ ok: false }, 401);

  let update: TgUpdate;
  try {
    update = await req.json();
  } catch {
    return json({ ok: false }, 400);
  }

  const supabase = adminClient();

  // ---------- pre-checkout: validate before Telegram charges ----------
  if (update.pre_checkout_query) {
    const query = update.pre_checkout_query;
    const payload = String(query.invoice_payload || '');
    if (!UUID_RE.test(payload)) {
      await tgApi('answerPreCheckoutQuery', { pre_checkout_query_id: query.id, ok: false, error_message: 'Счёт не найден' }).catch(() => {});
      return json({ ok: true });
    }
    const { data: payment } = await supabase
      .from('payments')
      .select('id, status, amount_stars, currency')
      .eq('id', payload)
      .maybeSingle();

    const valid = !!payment &&
      payment.status === 'pending' &&
      payment.currency === query.currency &&
      typeof query.total_amount === 'number' &&
      query.total_amount === payment.amount_stars;

    await tgApi('answerPreCheckoutQuery', {
      pre_checkout_query_id: query.id,
      ok: valid,
      ...(valid ? {} : { error_message: 'Платёж устарел. Создайте новый счёт.' }),
    }).catch(() => {});
    return json({ ok: true });
  }

  // ---------- successful payment ----------
  const sp = update.message?.successful_payment;
  if (!sp) return json({ ok: true, ignored: true });

  const paymentId = String(sp.invoice_payload || '');
  if (!UUID_RE.test(paymentId)) {
    console.error('webhook_bad_payload');
    return json({ ok: true, ignored: true });
  }

  // idempotent journal: repeated update_id is recorded once
  await supabase.from('payment_events').insert({
    payment_id: paymentId,
    source: 'telegram',
    event_type: 'successful_payment',
    external_id: update.update_id != null ? String(update.update_id) : sp.telegram_payment_charge_id,
    payload: {
      currency: sp.currency,
      total_amount: sp.total_amount,
      telegram_payment_charge_id: sp.telegram_payment_charge_id,
    },
  }).then(() => null, () => null);

  const { error } = await supabase.rpc('apply_successful_payment', {
    p_payment_id: paymentId,
    p_telegram_charge: sp.telegram_payment_charge_id ?? null,
    p_provider_charge: sp.provider_payment_charge_id ?? null,
    p_amount: sp.total_amount ?? null,
    p_currency: sp.currency ?? null,
  });

  if (error) {
    const message = String(error.message || '');
    console.error('webhook_apply_failed', message);
    // permanent problems should not be retried forever
    if (/mismatch|not_found|invalid_payment_status|duplicate_charge/.test(message)) {
      await supabase.from('audit_log').insert({
        action: 'payment.webhook_rejected',
        entity: 'payment',
        entity_id: paymentId,
        details: { reason: message.slice(0, 120) },
      });
      return json({ ok: true, ignored: true });
    }
    return json({ ok: false }, 500);
  }

  return json({ ok: true });
});
