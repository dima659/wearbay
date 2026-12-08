'use strict';

/* ============================================================
   wearbay — ресейл-маркетплейс · ядро приложения
   ============================================================ */

const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

/* ---------- тема: следует за Telegram / системной темой ---------- */
function applyTheme(forceDark) {
  const dark = typeof forceDark === 'boolean' ? forceDark : !!(tg && tg.colorScheme === 'dark');
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const bg = dark ? '#0C1A20' : '#FFF8EB';
  try {
    tg && tg.setHeaderColor && tg.setHeaderColor(bg);
    tg && tg.setBackgroundColor && tg.setBackgroundColor(bg);
  } catch (e) { /* старые клиенты */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', bg);
}

if (tg) {
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes && tg.disableVerticalSwipes();
    applyTheme();
    tg.onEvent && tg.onEvent('themeChanged', function () { applyTheme(); });
  } catch (e) { /* noop */ }
} else {
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  applyTheme(!!(mq && mq.matches));
  if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { applyTheme(e.matches); });
}

const LS_KEY = 'lot_miniapp_v1';

/* ---------- офлайн-режим ---------- */
function updateOnline() {
  const bar = document.getElementById('offline-bar');
  if (bar) bar.hidden = navigator.onLine !== false;
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();
}
const SUB_PRICE = 3000;
const SUB_DAYS = 30;
const SUB_ENDING_DAYS = 7;
const COUNT_VISIBLE_FROM = 20;
const DAY = 86400000;
const MAX_PHOTOS = 6;

/* ---------- приём платежей ---------- */
const PAY_CFG = window.WEARBAY_PAY_CONFIG || window.LOT_PAY_CONFIG || {};
const PAY = {
  apiUrl: String(window.WEARBAY_API_URL || '').trim().replace(/\/+$/, ''),
  starsInvoiceUrl: String(PAY_CFG.starsInvoiceUrl || '').trim(),
  starsPrice: Number(PAY_CFG.starsPrice) || 0,
  bankLink: String(PAY_CFG.bankLink || PAY_CFG.paymentLink || '').trim(),
  bankName: String(PAY_CFG.bankName || PAY_CFG.paymentProvider || '').trim(),
  cardNumber: String(PAY_CFG.cardNumber || '').trim(),
  cardHolder: String(PAY_CFG.cardHolder || '').trim()
};

function payApiOn() { return !!PAY.apiUrl; }

async function apiCall(action, payload) {
  if (!payApiOn()) throw new Error('api_not_configured');
  if (!tg || !tg.initData) throw new Error('telegram_required');
  const res = await fetch(PAY.apiUrl + '/payments', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telegram-init-data': tg.initData
    },
    body: JSON.stringify(Object.assign({ action }, payload || {}))
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data && data.error) || 'api_error');
  return data;
}

function applyServerState(data) {
  const sub = data && data.subscription;
  if (sub) {
    S.subscription = {
      active: !!sub.active,
      until: sub.until ? new Date(sub.until).getTime() : null,
      autoRenew: false,
      plan: sub.planId || 'seller',
      startedAt: sub.startedAt ? new Date(sub.startedAt).getTime() : null
    };
  }
  if (data && Array.isArray(data.payments)) {
    S.payments = data.payments.map(p => ({
      id: p.id,
      amount: p.amount_rub,
      stars: p.amount_stars,
      method: p.provider,
      status: p.status,
      ts: new Date(p.created_at).getTime()
    }));
  }
  saveState();
}

async function refreshServerState() {
  const data = await apiCall('state');
  applyServerState(data);
  return data;
}

function waitForServerPaid(attempts) {
  const left = typeof attempts === 'number' ? attempts : 6;
  return refreshServerState().then(data => {
    if (data && data.subscription && data.subscription.active) return data;
    if (left <= 1) return data;
    return new Promise(resolve => setTimeout(resolve, 1500))
      .then(() => waitForServerPaid(left - 1));
  });
}

function payStarsReady() { return payApiOn() || !!PAY.starsInvoiceUrl; }
function payStarsAmount() {
  const n = Number(PAY.starsPrice);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}
function starsLabel() {
  const n = payStarsAmount();
  return n ? n.toLocaleString('ru-RU').replace(/[\u00A0\u202F]/g, ' ') + ' ⭐' : '';
}
function payAmountLabel(p) {
  if (p && p.method === 'stars' && p.stars) {
    return Number(p.stars).toLocaleString('ru-RU').replace(/[\u00A0\u202F]/g, ' ') + ' ⭐';
  }
  return money(p ? p.amount : SUB_PRICE);
}
function payTransferReady() { return payApiOn() || !!PAY.bankLink || !!PAY.cardNumber; }
function bankDetailsView() {
  if (ui && ui.bankDetails) {
    return {
      card: ui.bankDetails.card || '',
      phone: ui.bankDetails.phone || '',
      bank: ui.bankDetails.bank || '',
      holder: ui.bankDetails.holder || '',
      link: ui.bankDetails.link || ''
    };
  }
  return { card: PAY.cardNumber, phone: '', bank: PAY.bankName, holder: PAY.cardHolder, link: PAY.bankLink };
}
function payTransferLabel() {
  const b = bankDetailsView();
  return b.bank || 'Перевод на карту';
}
function payCardLabel() {
  const b = bankDetailsView();
  const raw = b.card || b.phone;
  const d = raw.replace(/\D/g, '');
  if (!raw) return '';
  if (d.length >= 16 && d.length <= 19 && raw[0] !== '+') return d.replace(/(.{4})/g, '$1 ').trim();
  if (d.length === 11 && (d[0] === '7' || d[0] === '8')) {
    return '+7 ' + d.slice(1, 4) + ' ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11);
  }
  return raw;
}
function payInsideTelegram() { return !!(tg && typeof tg.openInvoice === 'function'); }

const CATS = [
  { id: 'all', label: 'Все' },
  { id: 'sneakers', label: 'Кроссовки' },
  { id: 'clothing', label: 'Одежда' },
  { id: 'bags', label: 'Сумки' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'vintage', label: 'Винтаж' }
];

const CONDITIONS = ['DS · новые', '9/10', '8/10', '7/10', '6/10'];
const CITIES = ['Санкт-Петербург', 'Москва', 'Екатеринбург', 'Казань', 'Новосибирск'];

const TONES = [
  ['#DCE9EF', '#B9D0DC'],
  ['#D9E7E2', '#B4D0C6'],
  ['#E4E0EC', '#C7BBD9'],
  ['#E6ECEF', '#C5D3DA'],
  ['#DDEAE4', '#BCD6CC'],
  ['#E8E2EE', '#CBBFDD'],
  ['#DCE8EE', '#B8CEDB'],
  ['#E4E9EC', '#C3D0D8']
];

/* ---------- иконки ---------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  heartFill: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevronRight: '<path d="M9 5l7 7-7 7"/>',
  chevronDown: '<path d="M6 9.5l6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 6.9V12l3.3 2"/>',
  truck: '<path d="M2.5 7.5h11v9h-11zM13.5 10.5h4l3 3v3h-7"/><circle cx="6.5" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M6.5 14.5H11"/>',
  shield: '<path d="M12 3l7 3v6c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M13.5 6.5l4 4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  location: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.7 2.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-3.8v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.6 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3.2v-3.8h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.6 7l2.7-2.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h3.8v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v3.8H21a1.7 1.7 0 0 0-1.6 1z"/>',
  spark: '<path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
  send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor" stroke="none"/>',
  verified: '<path d="M12 2.5l2.3 2 3-.2 1.2 2.8 2.7 1.4-.6 3 1.6 2.5-2 2.3.1 3-2.9 1-1.6 2.5-2.8-1.1-2.8 1.1L8.6 19l-2.9-1 .1-3-2-2.3L5.4 10l-.6-3 2.7-1.4L8.7 2.8l3 .2z" fill="currentColor" stroke="none"/><path d="M8.5 12l2.3 2.3 4.7-5" stroke="#fff" stroke-width="1.8" fill="none"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 9h18M16 13.5h2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  telegram: '<path d="M21 4L3 11l5 2 2 6 3-4 4 3z"/><path d="M8 13l9-6-6 8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  alert: '<path d="M12 3l9 17H3z"/><path d="M12 9v5M12 17.5v.1"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>',
  box: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  gift: '<path d="M4 9.5h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M3 9.5h18M12 9.5v11M12 9.5S10.5 4 8 4a2.2 2.2 0 0 0 0 4.4M12 9.5S13.5 4 16 4a2.2 2.2 0 0 1 0 4.4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/><path d="M15 8l4 4-4 4M19 12H9"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'
};

function icon(name, size = 20, cls = '') {
  const body = ICONS[name] || '';
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* ---------- иллюстрации товаров ---------- */
const ART = {
  sneaker: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M26 129c9-5 15-16 19-30l5-20c2-8 10-11 16-6l17 14c8 7 19 10 31 11l36 3c13 1 21 9 21 20v8c0 6-5 11-11 11H38c-10 0-17-8-12-16z"/>
    <path d="M43 96l15 5M51 83l15 5M60 70l15 5" fill="none" stroke-width="2.5"/>
    <path d="M30 145h144" stroke-width="5"/><path d="M22 152h160" stroke-width="2" opacity=".45"/>
  </g><circle cx="154" cy="125" r="4" fill="#243B5A"/>`,
  hoodie: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M71 51c0-15 12-23 29-23s29 8 29 23l18 12 14 41-22 8-6-19v68H67v-68l-6 19-22-8 14-41z"/>
    <path d="M85 57c4 9 10 13 15 13s11-4 15-13" fill="none" stroke-width="2.5"/>
    <path d="M76 112h48l-4 42H80z" fill="rgba(14,14,16,.06)" stroke-width="2"/>
    <path d="M100 76v78" stroke-width="2" opacity=".5"/><path d="M91 90l-9 8M109 90l9 8" stroke-width="2"/>
  </g>`,
  jacket: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M65 49l35-11 35 11 18 34-18 8-7-13v83H72V78l-7 13-18-8z"/>
    <path d="M72 88h56M72 104h56M72 120h56M72 136h56" fill="none" stroke-width="2" opacity=".55"/>
    <path d="M100 38v96" fill="none" stroke-width="2.5"/><path d="M83 44l-8 12M117 44l8 12" fill="none" stroke-width="2"/>
  </g>`,
  bag: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <rect x="50" y="84" width="100" height="78" rx="10"/>
    <path d="M72 84V68c0-16 12-29 28-29s28 13 28 29v16" fill="none"/>
    <path d="M50 112h100" stroke-dasharray="4 6" stroke-width="2" opacity=".55"/>
    <circle cx="100" cy="124" r="9" fill="rgba(255,255,255,.7)"/><path d="M96 124h8" stroke-width="2"/>
  </g>`,
  watch: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <rect x="87" y="30" width="26" height="43" rx="7"/><rect x="87" y="127" width="26" height="43" rx="7"/>
    <circle cx="100" cy="100" r="36"/><circle cx="100" cy="100" r="26" fill="rgba(255,255,255,.65)" stroke-width="2"/>
    <path d="M100 84v17l11 7" fill="none"/><circle cx="100" cy="100" r="3" fill="#243B5A"/>
  </g>`,
  glasses: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M34 92h52c0 18-11 29-26 29S34 110 34 92zM114 92h52c0 18-11 29-26 29s-26-11-26-29z"/>
    <path d="M86 97c5-5 23-5 28 0" fill="none"/><path d="M34 88l-12-8M166 88l12-8" fill="none"/>
    <path d="M52 98c6-4 13-4 19 0M129 98c6-4 13-4 19 0" fill="none" stroke-width="2" opacity=".5"/>
  </g>`,
  jeans: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M69 43h62l6 47-5 79h-25l-7-63-7 63H68l-5-79z"/>
    <path d="M69 43h62" fill="none"/><path d="M84 43v18M116 43v18" fill="none" stroke-width="2"/>
    <path d="M76 92h17M107 92h17" fill="none" stroke-width="2" opacity=".5"/><circle cx="100" cy="55" r="3" fill="#243B5A"/>
  </g>`,
  cap: `<g stroke="#243B5A" stroke-width="3" stroke-linejoin="round" fill="rgba(255,255,255,.5)">
    <path d="M55 116c0-27 19-48 45-48s45 21 45 48"/><path d="M55 116h90c18 0 29 8 29 19H55z"/>
    <path d="M100 69v47" fill="none" stroke-width="2.5"/><path d="M84 116c0-12 7-21 16-21s16 9 16 21" fill="none" stroke-width="2" opacity=".5"/>
  </g>`
};

function toneStyle(tone) {
  const t = TONES[((tone % TONES.length) + TONES.length) % TONES.length];
  return `--c1:${t[0]};--c2:${t[1]}`;
}

function artSVG(kind) {
  return `<div class="thumb-art"><svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${ART[kind] || ART.hoodie}</svg></div>`;
}

/* ---------- продавцы ---------- */
const SELLERS = {
  s1: { id: 's1', name: 'Артём Лебедев', handle: '@artem_sneakers', city: 'Санкт-Петербург', rating: 4.9, deals: 212, since: 2021, verified: true, avatar: 'АЛ', bio: 'Кроссовки и стритвир. Проверяю каждую пару перед отправкой, работаю с 2021 года.' },
  s2: { id: 's2', name: 'Марина Волкова', handle: '@marina_wardrobe', city: 'Москва', rating: 4.8, deals: 86, since: 2022, verified: true, avatar: 'МВ', bio: 'Дизайнерские вещи из личного гардероба и небольшие партии. Отправляю по всей России.' },
  s3: { id: 's3', name: 'Даниил Ким', handle: '@dk_vintage', city: 'Санкт-Петербург', rating: 5.0, deals: 341, since: 2019, verified: true, avatar: 'ДК', bio: 'Винтаж, архив и Carhartt. Каждая вещь проходит отбор и химчистку.' },
  s4: { id: 's4', name: 'Олег Романов', handle: '@oleg_lots', city: 'Санкт-Петербург', rating: 4.7, deals: 154, since: 2020, verified: true, avatar: 'ОР', bio: 'Оптовые лоты кроссовок и аксессуаров. Работаю с ресейлерами и магазинами.' },
  s5: { id: 's5', name: 'София Орлова', handle: '@sofa_bags', city: 'Москва', rating: 4.9, deals: 63, since: 2023, verified: true, avatar: 'СО', bio: 'Сумки и аксессуары. Полные комплекты, проверка подлинности, бережная упаковка.' },
  s6: { id: 's6', name: 'Илья Гусев', handle: '@ilya_archive', city: 'Санкт-Петербург', rating: 4.8, deals: 97, since: 2022, verified: false, avatar: 'ИГ', bio: 'Архивный стритвир и верхняя одежда. Торг возможен при быстром выкупе.' }
};

/* ---------- сиды ---------- */
function seed() {
  const T = Date.now();
  const h = 3600000;
  const listings = [
    { id: 'l1', title: 'Nike Air Jordan 1 Retro High OG «Chicago Lost & Found»', brand: 'Nike', model: 'Air Jordan 1 Retro High OG', category: 'sneakers', price: 18900, market: 22000, size: 'US 9 · EU 42,5', sizeShort: 'US 9', condition: 'DS · новые', conditionShort: 'DS', kit: 'Коробка, чек', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's1', isLot: false, lotQty: 0, art: 'sneaker', tone: 0, images: [], createdAt: T - 2 * h, status: 'active', views: 342, description: 'Оригинал, куплен в официальном магазине. Полный комплект: коробка, второй комплект шнурков, чек. Отправлю СДЭКом или встречусь в центре Петербурга.' },
    { id: 'l2', title: 'Stone Island, худи Crewneck, оригинал', brand: 'Stone Island', model: 'Худи Crewneck', category: 'clothing', price: 24500, market: 26600, size: 'L', sizeShort: 'L', condition: '9/10', conditionShort: '9/10', kit: 'Бирка, чек', shipping: 'Москва · по России', city: 'Москва', sellerId: 's2', isLot: false, lotQty: 0, art: 'hoodie', tone: 1, images: [], createdAt: T - 4 * h, status: 'active', views: 187, description: 'Носилось аккуратно, без дефектов. Бирки на месте, чек сохранился. Отправка СДЭКом или Boxberry в день оплаты.' },
    { id: 'l3', title: 'New Balance 550, партия 6 пар', brand: 'New Balance', model: '550', category: 'sneakers', price: 38400, market: 43200, size: '40–45', sizeShort: '40–45', condition: 'DS · новые', conditionShort: 'DS', kit: '6 коробок', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's4', isLot: true, lotQty: 6, art: 'sneaker', tone: 2, images: [], createdAt: T - 6 * h, status: 'active', views: 521, description: 'Оптовый лот: 6 пар New Balance 550, размеры 40–45. Все новые, полный комплект. Идеально для перепродажи или магазина. Самовывоз в СПб или доставка.' },
    { id: 'l4', title: 'Carhartt WIP, куртка Detroit', brand: 'Carhartt WIP', model: 'Detroit Jacket', category: 'clothing', price: 12200, market: 13000, size: 'M', sizeShort: 'M', condition: '8/10', conditionShort: '8/10', kit: 'Без коробки', shipping: 'СПб · самовывоз', city: 'Санкт-Петербург', sellerId: 's3', isLot: false, lotQty: 0, art: 'jacket', tone: 3, images: [], createdAt: T - 9 * h, status: 'active', views: 96, description: 'Классический Detroit в оливковом цвете. Есть лёгкие следы носки на манжетах, всё видно на фото. Самовывоз в центре или отправка за счёт покупателя.' },
    { id: 'l5', title: 'Prada Re-Edition 2005, мини-сумка', brand: 'Prada', model: 'Re-Edition 2005', category: 'bags', price: 52000, market: 61000, size: 'One size', sizeShort: 'One size', condition: '9/10', conditionShort: '9/10', kit: 'Пыльник, карточка', shipping: 'Москва · по России', city: 'Москва', sellerId: 's5', isLot: false, lotQty: 0, art: 'bag', tone: 4, images: [], createdAt: T - 12 * h, status: 'active', views: 264, description: 'Оригинал, полный комплект: пыльник и карточка. Состояние отличное, носилась пару раз. Проверка перед отправкой, возможна встреча в Москве.' },
    { id: 'l6', title: 'Maison Margiela Replica GAT, 42', brand: 'Maison Margiela', model: 'Replica GAT', category: 'sneakers', price: 21000, market: 25000, size: 'EU 42', sizeShort: 'EU 42', condition: '8/10', conditionShort: '8/10', kit: 'Коробка', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's1', isLot: false, lotQty: 0, art: 'sneaker', tone: 5, images: [], createdAt: T - 26 * h, status: 'active', views: 143, description: 'Носились бережно, подошва в хорошем состоянии. Коробка есть. Отправлю СДЭКом, упакую в двойную коробку.' },
    { id: 'l7', title: 'Stüssy 8-Ball, худи, XL', brand: 'Stüssy', model: '8-Ball Hoodie', category: 'clothing', price: 9800, market: 11000, size: 'XL', sizeShort: 'XL', condition: '9/10', conditionShort: '9/10', kit: 'Без коробки', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's6', isLot: false, lotQty: 0, art: 'hoodie', tone: 6, images: [], createdAt: T - 30 * h, status: 'active', views: 78, description: 'Оригинальное худи из архива. Плотное, без катышков. Отправка в день оплаты, торг при быстром выкупе.' },
    { id: 'l8', title: 'Casio G-Shock DW-5600, новые', brand: 'Casio', model: 'G-Shock DW-5600', category: 'accessories', price: 6400, market: 7500, size: 'One size', sizeShort: 'One size', condition: 'DS · новые', conditionShort: 'DS', kit: 'Коробка, документы', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's4', isLot: false, lotQty: 0, art: 'watch', tone: 7, images: [], createdAt: T - 34 * h, status: 'active', views: 132, description: 'Новые часы, не носились. Полный комплект: коробка, инструкция, гарантийный талон. Отправка по России.' },
    { id: 'l9', title: "Vintage Levi's 501, W32 L32", brand: "Levi's", model: '501 Original', category: 'vintage', price: 4900, market: 6000, size: 'W32 L32', sizeShort: 'W32', condition: '7/10', conditionShort: '7/10', kit: 'Без коробки', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's3', isLot: false, lotQty: 0, art: 'jeans', tone: 1, images: [], createdAt: T - 2 * 24 * h, status: 'active', views: 61, description: 'Настоящий винтаж 90-х, потёртости органичные. Посадка классическая. Замеры по запросу в чате.' },
    { id: 'l10', title: 'Adidas Samba OG, 41', brand: 'Adidas', model: 'Samba OG', category: 'sneakers', price: 11500, market: 13500, size: 'EU 41', sizeShort: 'EU 41', condition: 'DS · новые', conditionShort: 'DS', kit: 'Коробка, чек', shipping: 'Москва · по России', city: 'Москва', sellerId: 's2', isLot: false, lotQty: 0, art: 'sneaker', tone: 2, images: [], createdAt: T - 2 * 24 * h - 3 * h, status: 'active', views: 205, description: 'Новые Samba OG, примерялись один раз. Полный комплект, чек из официального магазина. Отправка СДЭКом.' },
    { id: 'l11', title: 'Coach Tabby 26, кремовая', brand: 'Coach', model: 'Tabby 26', category: 'bags', price: 27000, market: 31000, size: 'One size', sizeShort: 'One size', condition: '9/10', conditionShort: '9/10', kit: 'Пыльник', shipping: 'Москва · по России', city: 'Москва', sellerId: 's5', isLot: false, lotQty: 0, art: 'bag', tone: 5, images: [], createdAt: T - 3 * 24 * h, status: 'active', views: 118, description: 'Сумка в отличном состоянии, следов носки нет. Пыльник в комплекте. Возможен небольшой торг.' },
    { id: 'l12', title: 'The North Face Nuptse 1996, L', brand: 'The North Face', model: 'Nuptse 1996', category: 'clothing', price: 19500, market: 24000, size: 'L', sizeShort: 'L', condition: '8/10', conditionShort: '8/10', kit: 'Без коробки', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's6', isLot: false, lotQty: 0, art: 'jacket', tone: 0, images: [], createdAt: T - 3 * 24 * h - 4 * h, status: 'active', views: 229, description: 'Легендарный пуховик, тёплый и лёгкий. Есть небольшой след на рукаве, на фото видно. Отправлю СДЭКом.' },
    { id: 'l13', title: 'Nike Dunk Low Panda, 43', brand: 'Nike', model: 'Dunk Low Panda', category: 'sneakers', price: 8900, market: 10500, size: 'EU 43', sizeShort: 'EU 43', condition: '8/10', conditionShort: '8/10', kit: 'Коробка', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's1', isLot: false, lotQty: 0, art: 'sneaker', tone: 3, images: [], createdAt: T - 4 * 24 * h, status: 'active', views: 97, description: 'Носились пару месяцев, подошва чистая. Коробка в комплекте. Готов отдать сегодня при самовывозе.' },
    { id: 'l14', title: 'Ray-Ban Wayfarer, классические', brand: 'Ray-Ban', model: 'Wayfarer', category: 'accessories', price: 7200, market: 8900, size: 'One size', sizeShort: 'One size', condition: '9/10', conditionShort: '9/10', kit: 'Кейс', shipping: 'Москва · по России', city: 'Москва', sellerId: 's5', isLot: false, lotQty: 0, art: 'glasses', tone: 4, images: [], createdAt: T - 5 * 24 * h, status: 'active', views: 74, description: 'Оригинальные Wayfarer, стёкла без царапин. Кейс в комплекте. Отправка по России.' },
    { id: 'l15', title: 'Nike Air Force 1, партия 4 пары', brand: 'Nike', model: 'Air Force 1', category: 'sneakers', price: 26800, market: 31200, size: '40–44', sizeShort: '40–44', condition: 'DS · новые', conditionShort: 'DS', kit: '4 коробки', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's4', isLot: true, lotQty: 4, art: 'sneaker', tone: 6, images: [], createdAt: T - 15 * h, status: 'active', views: 188, description: 'Четыре пары Air Force 1: 40, 41, 42 и 44. Все новые, полный комплект. Отдам одной партией, возможен самовывоз в Петербурге.' },
    { id: 'l16', title: 'Carhartt WIP, партия худи, 3 шт', brand: 'Carhartt WIP', model: 'Hoodie, 3 шт', category: 'clothing', price: 21900, market: 25800, size: 'M–L', sizeShort: 'M–L', condition: '9/10', conditionShort: '9/10', kit: '3 худи', shipping: 'СПб · по России', city: 'Санкт-Петербург', sellerId: 's3', isLot: true, lotQty: 3, art: 'hoodie', tone: 2, images: [], createdAt: T - 20 * h, status: 'active', views: 157, description: 'Три худи Carhartt WIP в размерах M, L и L. Состояние отличное, без дефектов. Цена за всю партию, отправка по России.' }
  ];

  const chats = [
    {
      id: 'c1', peerId: 's1', listingId: 'l1', unread: 2, updatedAt: T - 12 * 60000, messages: [
        { id: 'm1', from: 'me', text: 'Здравствуйте! Кроссовки ещё актуальны?', ts: T - 40 * 60000 },
        { id: 'm2', from: 'peer', text: 'Привет! Да, актуальны. Коробка и чек на месте.', ts: T - 38 * 60000 },
        { id: 'm3', from: 'peer', text: 'Могу отправить СДЭКом сегодня, если возьмёте.', ts: T - 12 * 60000 }
      ]
    },
    {
      id: 'c2', peerId: 's5', listingId: 'l5', unread: 1, updatedAt: T - 2 * h, messages: [
        { id: 'm4', from: 'me', text: 'Добрый день! Сумка оригинал?', ts: T - 3 * h },
        { id: 'm5', from: 'peer', text: 'Да, полный комплект: пыльник и карточка. Готова к отправке.', ts: T - 2.5 * h },
        { id: 'm6', from: 'peer', text: 'Сделаю −1 000 ₽, если заберёте сегодня.', ts: T - 2 * h }
      ]
    },
    {
      id: 'c3', peerId: 's2', listingId: 'l2', unread: 0, updatedAt: T - 26 * h, messages: [
        { id: 'm7', from: 'me', text: 'Спасибо, подумаю!', ts: T - 27 * h },
        { id: 'm8', from: 'peer', text: 'Хорошо, буду на связи. Лот пока не снимаю.', ts: T - 26 * h }
      ]
    }
  ];

  return {
    v: 1,
    user: { id: 'me', name: 'Кирилл Соколов', handle: '@kirill_resell', city: 'Санкт-Петербург', rating: 4.9, deals: 212, since: 2021, verified: true, avatar: 'КС', photo: null, tgApplied: false },
    subscription: { active: false, until: null, autoRenew: false, plan: 'seller', startedAt: null },
    listings,
    favorites: [],
    chats,
    savedSearches: [],
    payments: [],
    pendingPayment: null,
    settings: { notifications: true },
    seenIntro: false
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return seed();
    const s = JSON.parse(raw);
    if (!s || s.v !== 1) return seed();
    s.favorites = Array.isArray(s.favorites) ? s.favorites : [];
    s.chats = Array.isArray(s.chats) ? s.chats : [];
    s.listings = Array.isArray(s.listings) ? s.listings : [];
    s.savedSearches = Array.isArray(s.savedSearches) ? s.savedSearches : [];
    s.payments = Array.isArray(s.payments) ? s.payments : [];
    s.pendingPayment = s.pendingPayment || null;
    s.settings = s.settings || { notifications: true };
    s.user = s.user || seed().user;
    s.subscription = s.subscription || { active: false, until: null, autoRenew: false };
    return s;
  } catch (e) {
    return seed();
  }
}

let S = loadState();

/* ---------- UI-состояние ---------- */
const ui = {
  route: { name: 'feed', id: null },
  stack: [],
  routeKey: '',
  photo: 0,
  feedCat: 'all',
  query: '',
  searchCat: 'all',
  sort: 'new',
  filters: { min: '', max: '', size: '', condition: 'any', city: '', onlyLots: false },
  sheet: null,
  draft: null,
  createError: '',
  composer: {},
  replyTimers: {},
  seen: new Set(),
  payMethod: 'stars',
  payError: '',
  bankDetails: null,
  pendingPaymentId: null,
  afterPay: null,
  lastPayment: null,
  filterDraft: null,
  myLotsTab: 'active',
  buyDelivery: 'cdek',
  promo: 0,
  lastRouteKey: '',
  resetScroll: false,
  processing: false
};

/* ---------- утилиты ---------- */
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function money(n) {
  return new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)).replace(/[\u00A0\u202F]/g, ' ') + ' ₽';
}

function plural(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

let seq = 0;
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + (seq++).toString(36);
}

function getListing(id) { return S.listings.find(l => l.id === id) || null; }
function getChat(id) { return S.chats.find(c => c.id === id) || null; }

function getSeller(id) {
  if (id === 'me') return S.user;
  return SELLERS[id] || { id, name: 'Продавец', handle: '', city: '', rating: 0, deals: 0, since: 2024, verified: false, avatar: 'ПР', bio: '' };
}

function isSubActive() {
  return !!(S.subscription && S.subscription.until && S.subscription.until > Date.now());
}

function subDaysLeft() {
  if (!isSubActive()) return 0;
  return Math.max(1, Math.ceil((S.subscription.until - Date.now()) / DAY));
}

function subState() {
  if (!isSubActive()) return 'none';
  return subDaysLeft() <= SUB_ENDING_DAYS ? 'ending' : 'active';
}

function subUntilLabel() {
  if (!S.subscription.until) return '';
  return new Date(S.subscription.until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function cityShort(city) {
  if (city === 'Санкт-Петербург') return 'СПБ';
  if (city === 'Москва') return 'МСК';
  return (city || '').split(' ')[0] || 'РФ';
}

function catLabel(id) {
  const c = CATS.find(x => x.id === id);
  return c ? c.label : 'Другое';
}

function conditionShort(c) {
  if (!c) return '';
  return c.indexOf('DS') === 0 ? 'DS' : c.replace(/\s*·.*/, '');
}

function shortSize(size) {
  return String(size || '').split('·')[0].trim();
}

function artForCategory(cat, title) {
  const t = String(title || '').toLowerCase();
  if (cat === 'sneakers') return 'sneaker';
  if (cat === 'bags') return 'bag';
  if (cat === 'accessories') return /очк|ray|glasses|sunglass/i.test(t) ? 'glasses' : 'watch';
  if (cat === 'vintage') return /джинс|levi|jeans/i.test(t) ? 'jeans' : 'jacket';
  if (cat === 'clothing') return /куртк|пуховик|jacket|nups|north|bomber/i.test(t) ? 'jacket' : 'hoodie';
  return 'hoodie';
}

function discount(l) {
  if (!l || !l.market || l.market <= l.price) return 0;
  return Math.round((1 - l.price / l.market) * 100);
}

function initials(name) {
  return String(name || '').trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || 'ЛТ';
}

function avatarInner(person) {
  const ini = person.avatar || initials(person.name);
  return `<span>${esc(ini)}</span>${person.photo ? `<img src="${esc(person.photo)}" alt="" onerror="this.remove()">` : ''}`;
}

function unreadTotal() {
  return S.chats.reduce((sum, c) => sum + (c.unread || 0), 0);
}

function isChatOpen(id) {
  return ui.route.name === 'chat' && ui.route.id === id;
}

function defaultFilters() {
  return { min: '', max: '', size: '', condition: 'any', city: '', onlyLots: false };
}

function filtersActive() {
  const f = ui.filters;
  return !!(f.min || f.max || f.size || (f.condition && f.condition !== 'any') || f.city || f.onlyLots);
}

function saveState(silent) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(S));
    return true;
  } catch (e) {
    if (!silent) toast('Не хватает памяти для сохранения. Удалите лишние фото или лоты.');
    return false;
  }
}

function haptic(type) {
  try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(type || 'light'); } catch (e) { /* noop */ }
}

function toast(message) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function showProcessing(title, text) {
  hideProcessing();
  const app = document.getElementById('app');
  if (!app) return;
  const el = document.createElement('div');
  el.className = 'processing';
  el.id = 'processing';
  el.innerHTML = `<div class="spinner"></div><b>${esc(title)}</b><span>${esc(text || '')}</span>`;
  app.appendChild(el);
}

function hideProcessing() {
  const el = document.getElementById('processing');
  if (el) el.remove();
}

/* ---------- роутер ---------- */
function parseHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  if (!raw) return { name: 'feed', id: null };
  const parts = raw.split('/');
  return { name: parts[0] || 'feed', id: parts[1] ? decodeURIComponent(parts[1]) : null };
}

function routeHash(r) {
  return '#/' + r.name + (r.id != null && r.id !== '' ? '/' + encodeURIComponent(r.id) : '');
}

function go(name, id, opts) {
  opts = opts || {};
  const target = { name, id: id == null || id === '' ? null : String(id) };
  const same = ui.route.name === target.name && String(ui.route.id || '') === String(target.id || '');
  if (opts.tab) ui.stack = [];
  else if (!same && opts.push !== false) ui.stack.push({ name: ui.route.name, id: ui.route.id });
  ui.sheet = null;
  if (location.hash === routeHash(target)) {
    ui.route = target;
    render();
  } else {
    location.hash = routeHash(target);
  }
}

function back(fallback) {
  const prev = ui.stack.pop();
  if (prev) {
    go(prev.name, prev.id, { push: false });
  } else {
    go(fallback || 'feed', null, { tab: true, push: false });
  }
}

function openListing(id) {
  ui.photo = 0;
  go('listing', id);
}

function openSeller(id) {
  if (id === 'me') { go('profile', null, { tab: true }); return; }
  go('seller', id);
}

function openChat(id) {
  markRead(id);
  go('chat', id);
}

function openPaywall(after) {
  ui.afterPay = after || null;
  go('paywall');
}

function openCreate() {
  if (!isSubActive()) {
    toast('Публикация лотов доступна по подписке');
    openPaywall('create');
    return;
  }
  if (!ui.draft || ui.draft.editId) startDraft();
  go('create', '1');
}

function openEdit(id) {
  startDraft(id);
  go('create', '1');
}

function titleFor(r) {
  const map = {
    feed: 'wearbay — лента',
    search: 'Поиск — wearbay',
    favorites: 'Избранное — wearbay',
    chats: 'Чаты — wearbay',
    chat: 'Чат — wearbay',
    profile: 'Профиль — wearbay',
    seller: 'Продавец — wearbay',
    listing: 'Лот — wearbay',
    create: 'Выставить лот — wearbay',
    paywall: 'Подписка — wearbay',
    checkout: 'Оплата — wearbay',
    success: 'Готово — wearbay',
    mylots: 'Мои лоты — wearbay',
    payments: 'Платежи — wearbay',
    saved: 'Сохранённые поиски — wearbay',
    settings: 'Настройки — wearbay'
  };
  return map[r.name] || 'wearbay';
}

/* ---------- чаты / подписка ---------- */
function markRead(chatId) {
  const chat = getChat(chatId);
  if (chat && chat.unread) {
    chat.unread = 0;
    saveState(true);
  }
}

function ensureChat(listing) {
  let chat = S.chats.find(c => c.listingId === listing.id && c.peerId === listing.sellerId);
  if (!chat) {
    chat = { id: 'c' + uid(), peerId: listing.sellerId, listingId: listing.id, unread: 0, updatedAt: Date.now(), messages: [] };
    S.chats.unshift(chat);
  }
  return chat;
}

/* ---------- черновик ---------- */
function startDraft(editId) {
  if (editId) {
    const l = getListing(editId);
    if (!l) { ui.draft = null; return; }
    ui.draft = {
      editId: l.id, step: 1,
      images: Array.isArray(l.images) ? l.images.slice() : [],
      demoPhoto: !(l.images && l.images.length),
      title: l.title || '',
      category: l.category, brand: l.brand || '', model: l.model || '',
      size: l.size || '', condition: l.condition || 'DS · новые', kit: l.kit || '',
      description: l.description || '', price: String(l.price || ''), market: String(l.market || ''),
      isLot: !!l.isLot, lotQty: l.lotQty || 2, city: l.city || S.user.city,
      art: l.art || artForCategory(l.category, l.title), tone: l.tone == null ? 0 : l.tone
    };
  } else {
    ui.draft = {
      editId: null, step: 1, images: [], demoPhoto: false,
      title: '',
      category: 'sneakers', brand: '', model: '', size: '', condition: 'DS · новые',
      kit: '', description: '', price: '', market: '', isLot: false, lotQty: 2,
      city: S.user.city, art: 'sneaker', tone: Math.floor(Math.random() * TONES.length)
    };
  }
  ui.createError = '';
}

function readDraft() {
  if (!ui.draft) return;
  document.querySelectorAll('[data-draft]').forEach(el => {
    const key = el.dataset.draft;
    if (!key) return;
    if (el.type === 'checkbox') ui.draft[key] = el.checked;
    else ui.draft[key] = el.value;
  });
}

/* ---------- поиск ---------- */
function getSearchResults() {
  let arr = S.listings.filter(l => l.status === 'active');
  const q = ui.query.trim().toLowerCase();
  if (q) {
    arr = arr.filter(l => [l.title, l.brand, l.model, l.description, l.city, catLabel(l.category)].join(' ').toLowerCase().indexOf(q) !== -1);
  }
  if (ui.searchCat !== 'all') arr = arr.filter(l => l.category === ui.searchCat);
  const f = ui.filters;
  if (f.min !== '' && f.min != null) arr = arr.filter(l => l.price >= Number(f.min));
  if (f.max !== '' && f.max != null) arr = arr.filter(l => l.price <= Number(f.max));
  if (f.size && f.size.trim()) {
    const sz = f.size.trim().toLowerCase();
    arr = arr.filter(l => String(l.size).toLowerCase().indexOf(sz) !== -1 || String(l.sizeShort || '').toLowerCase().indexOf(sz) !== -1);
  }
  if (f.condition && f.condition !== 'any') {
    arr = arr.filter(l => l.conditionShort === f.condition || String(l.condition).indexOf(f.condition) === 0);
  }
  if (f.city) arr = arr.filter(l => l.city === f.city);
  if (f.onlyLots) arr = arr.filter(l => l.isLot);

  const sort = ui.sort;
  if (sort === 'price-asc') arr.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') arr.sort((a, b) => b.price - a.price);
  else if (sort === 'discount') arr.sort((a, b) => discount(b) - discount(a));
  else if (sort === 'popular') arr.sort((a, b) => (b.views || 0) - (a.views || 0));
  else arr.sort((a, b) => b.createdAt - a.createdAt);
  return arr;
}

function savedLabel(s) {
  const bits = [];
  if (s.query) bits.push('«' + s.query + '»');
  if (s.cat && s.cat !== 'all') bits.push(catLabel(s.cat));
  if (s.filters && s.filters.min) bits.push('от ' + money(s.filters.min));
  if (s.filters && s.filters.max) bits.push('до ' + money(s.filters.max));
  if (s.filters && s.filters.onlyLots) bits.push('только лоты');
  return bits.join(' · ') || 'Все лоты';
}

/* ---------- даты ---------- */
function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function sameDay(a, b) {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

function dayLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  if (sameDay(ts, now.getTime())) return 'Сегодня';
  const y = new Date(now.getTime() - DAY);
  if (sameDay(ts, y.getTime())) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function chatTime(ts) {
  if (sameDay(ts, Date.now())) return formatTime(ts);
  if (sameDay(ts, Date.now() - DAY)) return 'вчера';
  return new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

function timeAgo(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'только что';
  if (diff < 3600000) return Math.floor(diff / 60000) + ' мин назад';
  if (diff < DAY) return Math.floor(diff / 3600000) + ' ч назад';
  if (diff < 2 * DAY) return 'вчера';
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
