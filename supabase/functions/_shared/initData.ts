// Telegram initData verification (HMAC-SHA256, no trust in the client).
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app

export type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
};

export type VerifiedInitData = {
  user: TelegramUser;
  authDate: number;
  params: URLSearchParams;
};

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmac(key: CryptoKey | Uint8Array, data: string): Promise<ArrayBuffer> {
  const cryptoKey = key instanceof Uint8Array
    ? await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    : key;
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data));
}

export async function verifyInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86400,
): Promise<VerifiedInitData> {
  if (!initData) throw new Error('init_data_missing');
  if (!botToken) throw new Error('bot_token_missing');

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) throw new Error('init_data_hash_missing');

  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = await hmac(encoder.encode('WebAppData'), botToken);
  const signature = await hmac(new Uint8Array(secretKey), dataCheckString);
  if (!constantTimeEqual(toHex(signature), hash.toLowerCase())) {
    throw new Error('init_data_invalid');
  }

  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate) throw new Error('init_data_auth_date_missing');
  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age < -60 || age > maxAgeSeconds) throw new Error('init_data_expired');

  let user: TelegramUser | null = null;
  try {
    user = JSON.parse(params.get('user') || 'null');
  } catch {
    throw new Error('init_data_user_invalid');
  }
  if (!user || !Number.isFinite(user.id)) throw new Error('init_data_user_invalid');

  return { user, authDate, params };
}
