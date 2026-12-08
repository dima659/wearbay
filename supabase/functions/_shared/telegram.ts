// Minimal Telegram Bot API client.

export async function tgApi(method: string, payload: Record<string, unknown>): Promise<unknown> {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) throw new Error('bot_token_missing');
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.ok !== true) {
    throw new Error(`telegram_api_failed:${method}`);
  }
  return data.result;
}
