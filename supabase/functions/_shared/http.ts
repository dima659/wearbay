// Shared HTTP helpers for wearbay Edge Functions.

const configuredOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? '';
export const corsHeaders: Record<string, string> = {
  'access-control-allow-origin': configuredOrigin || 'https://wearbay.app',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, x-telegram-init-data',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-max-age': '600',
  'vary': 'Origin',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  return null;
}

export async function readJson(req: Request, maxBytes = 8192): Promise<Record<string, unknown>> {
  const length = Number(req.headers.get('content-length') || '0');
  if (length > maxBytes) throw new Error('payload_too_large');
  const text = await req.text();
  if (text.length > maxBytes) throw new Error('payload_too_large');
  if (!text) return {};
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid_json');
  return parsed as Record<string, unknown>;
}

export function clientError(message: string, status = 400): Response {
  return json({ error: message }, status);
}
