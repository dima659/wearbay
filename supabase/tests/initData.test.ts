// Run: deno test supabase/tests/initData.test.ts
import { verifyInitData } from '../functions/_shared/initData.ts';

const BOT_TOKEN = '123456:TEST-TOKEN';
const enc = new TextEncoder();

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sign(botToken: string, dataCheckString: string): Promise<string> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const secret = await crypto.subtle.sign('HMAC', baseKey, enc.encode(botToken));
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(dataCheckString)));
}

async function makeInitData(overrides: Record<string, string> = {}): Promise<string> {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: 'AAH-test',
    user: JSON.stringify({ id: 42, first_name: 'Тест', username: 'wearbay_test' }),
    ...overrides,
  });
  const dataCheckString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  params.set('hash', await sign(BOT_TOKEN, dataCheckString));
  return params.toString();
}

Deno.test('valid initData passes and returns the Telegram user', async () => {
  const result = await verifyInitData(await makeInitData(), BOT_TOKEN);
  if (result.user.id !== 42) throw new Error('wrong user id');
});

Deno.test('tampered initData is rejected', async () => {
  const initData = (await makeInitData()).replace('wearbay_test', 'attacker');
  let failed = false;
  try {
    await verifyInitData(initData, BOT_TOKEN);
  } catch (err) {
    failed = (err as Error).message === 'init_data_invalid';
  }
  if (!failed) throw new Error('tampered initData was accepted');
});

Deno.test('expired initData is rejected', async () => {
  const old = String(Math.floor(Date.now() / 1000) - 3 * 86400);
  const initData = await makeInitData({ auth_date: old });
  let failed = false;
  try {
    await verifyInitData(initData, BOT_TOKEN);
  } catch (err) {
    failed = (err as Error).message === 'init_data_expired';
  }
  if (!failed) throw new Error('expired initData was accepted');
});

Deno.test('missing hash is rejected', async () => {
  const initData = await makeInitData();
  const broken = initData.replace(/&hash=[0-9a-f]+/, '');
  let failed = false;
  try {
    await verifyInitData(broken, BOT_TOKEN);
  } catch (err) {
    failed = (err as Error).message === 'init_data_hash_missing';
  }
  if (!failed) throw new Error('initData without hash was accepted');
});

Deno.test('wrong bot token is rejected', async () => {
  const initData = await makeInitData();
  let failed = false;
  try {
    await verifyInitData(initData, '999:OTHER');
  } catch (err) {
    failed = (err as Error).message === 'init_data_invalid';
  }
  if (!failed) throw new Error('initData signed by another bot was accepted');
});
