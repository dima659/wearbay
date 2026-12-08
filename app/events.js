/* ============================================================
   События, роутинг, оплата, чаты, инициализация
   ============================================================ */

'use strict';

let appEl = null;

function render() {
  if (!appEl) appEl = document.getElementById('app');
  if (!appEl) return;
  const r = ui.route || { name: 'feed', id: null };
  let html = '';

  try {
    switch (r.name) {
      case 'feed': html = feedView(); break;
      case 'search': html = searchView(); break;
      case 'favorites': html = favoritesView(); break;
      case 'chats': html = chatsView(); break;
      case 'chat': html = chatView(r.id); break;
      case 'profile': html = profileView(); break;
      case 'seller': html = sellerView(r.id); break;
      case 'listing': html = listingView(r.id); break;
      case 'create': html = createView(r.id); break;
      case 'paywall': html = paywallView(); break;
      case 'checkout': html = checkoutView(); break;
      case 'success': html = successView(); break;
      case 'mylots': html = myLotsView(); break;
      case 'saved': html = savedView(); break;
      case 'settings': html = settingsView(); break;
      case 'payments': html = paymentsView(); break;
      default: html = notFoundView('Страница не найдена', 'Похоже, ссылка устарела. Вернитесь на ленту.');
    }
  } catch (err) {
    if (window.console && console.error) console.error('render failed', err && err.message);
    html = errorView();
  }

  const routeKey = r.name + '/' + (r.id || '');
  if (ui.lastRouteKey !== routeKey) {
    ui.lastRouteKey = routeKey;
    html = html.replace('<div class="view', '<div class="view enter');
  }

  appEl.innerHTML = html + renderSheet();
  document.title = titleFor(r);
  if (r.name === 'chat') requestAnimationFrame(scrollChatBottom);
  syncTelegramButtons();
}

/* ---------- нативные кнопки Telegram ---------- */
let tgBackBound = false;
let tgMainBound = false;

function syncTelegramButtons() {
  if (!tg) return;
  const r = ui.route || { name: 'feed' };
  const rootTabs = { feed: 1, favorites: 1, chats: 1, profile: 1 };
  try {
    if (tg.BackButton) {
      if (ui.sheet || rootTabs[r.name]) tg.BackButton.hide();
      else tg.BackButton.show();
      if (!tgBackBound) {
        tgBackBound = true;
        tg.BackButton.onClick(function () {
          if (ui.sheet) closeSheet();
          else back();
        });
      }
    }
    if (tg.MainButton) {
      const mainEl = ui.sheet ? null : document.querySelector('[data-main]');
      if (mainEl) {
        const label = (mainEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        tg.MainButton.setText(label || 'Продолжить');
        tg.MainButton.show();
        tg.MainButton.enable();
      } else {
        tg.MainButton.hide();
      }
      if (!tgMainBound) {
        tgMainBound = true;
        tg.MainButton.onClick(function () {
          const el = document.querySelector('[data-main]');
          if (el) el.click();
        });
      }
    }
  } catch (e) { /* старые клиенты */ }
}

function updatePromoDom() {
  const carousel = document.getElementById('promo-carousel');
  if (!carousel) return;
  const track = carousel.querySelector('.carousel-track');
  if (track) track.style.transform = 'translateX(-' + (ui.promo || 0) * 100 + '%)';
  carousel.querySelectorAll('.carousel-dots button').forEach((b, i) => b.classList.toggle('on', i === (ui.promo || 0)));
}

function rerenderKeepScroll() {
  const sc = document.querySelector('.scroll');
  const top = sc ? sc.scrollTop : 0;
  render();
  const next = document.querySelector('.scroll');
  if (next) next.scrollTop = top;
}

function closeSheet() {
  ui.sheet = null;
  rerenderKeepScroll();
}

function openSheet(type, extra) {
  ui.sheet = Object.assign({ type: type }, extra || {});
  rerenderKeepScroll();
}

function scrollChatBottom() {
  const sc = document.getElementById('chat-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
}

function copyText(text) {
  const done = () => toast('Ссылка скопирована');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    done();
  } catch (e) {
    toast('Не удалось скопировать ссылку');
  }
}

/* ---------- создание лота ---------- */

function failCreate(message) {
  ui.createError = message;
  render();
}

function nextCreate() {
  if (!ui.draft) startDraft();
  readDraft();
  const d = ui.draft;
  const step = Number(d.step) || 1;

  if (step === 1) {
    if (!String(d.title || '').trim() || String(d.title).trim().length < 6) {
      failCreate('Добавьте название — минимум 6 символов.');
      return;
    }
    if (!d.category) {
      failCreate('Выберите категорию.');
      return;
    }
    d.step = 2;
    ui.createError = '';
    go('create', '2', { push: false });
    return;
  }

  if (step === 2) {
    if ((d.category === 'sneakers' || d.category === 'clothing') && !String(d.size || '').trim()) {
      failCreate('Укажите размер — покупатели ищут именно по нему.');
      return;
    }
    if (!String(d.size || '').trim()) d.size = 'One size';
    if (d.isLot && Number(d.lotQty) < 2) {
      failCreate('В оптовом лоте должно быть хотя бы 2 вещи.');
      return;
    }
    d.step = 3;
    ui.createError = '';
    go('create', '3', { push: false });
    return;
  }

  finishCreate();
}

function finishCreate() {
  readDraft();
  const d = ui.draft;
  if (!d) return;
  const price = Number(String(d.price || '').replace(/\D/g, '')) || 0;
  const marketRaw = Number(String(d.market || '').replace(/\D/g, '')) || 0;
  if (!price) {
    failCreate('Укажите цену лота.');
    return;
  }
  if (!d.rules) {
    failCreate('Подтвердите, что вещь оригинальная и описание верное.');
    return;
  }

  const editing = d.editId ? getListing(d.editId) : null;
  if (!editing && !isSubActive()) {
    openPaywall('create');
    toast('Для публикации нужна подписка');
    return;
  }

  const now = Date.now();
  const market = marketRaw || price;
  const item = {
    title: String(d.title).trim(),
    brand: String(d.brand || '').trim(),
    model: String(d.model || '').trim(),
    category: d.category,
    price: price,
    market: market,
    size: String(d.size || 'One size').trim(),
    sizeShort: shortSize(d.size) || 'One size',
    condition: d.condition,
    conditionShort: conditionShort(d.condition),
    kit: String(d.kit || '').trim(),
    shipping: cityShort(d.city) + ' · по России',
    city: d.city,
    sellerId: 'me',
    isLot: !!d.isLot,
    lotQty: d.isLot ? Number(d.lotQty) || 2 : 0,
    art: d.art || artForCategory(d.category, d.title),
    tone: d.tone == null ? 0 : d.tone,
    images: (d.images || []).slice(),
    description: String(d.description || '').trim(),
    status: 'active',
    views: 0,
    createdAt: now
  };

  if (editing) {
    Object.assign(editing, item, {
      id: editing.id,
      createdAt: editing.createdAt,
      views: editing.views || 0,
      status: editing.status || 'active'
    });
    ui.draft = null;
    ui.createError = '';
    ui.sheet = null;
    saveState();
    toast('Лот обновлён');
    go('listing', editing.id, { tab: true });
    return;
  }

  item.id = 'l' + uid();
  S.listings.unshift(item);
  saveState();
  ui.draft = null;
  ui.createError = '';
  ui.stack = [];
  ui.route = { name: 'listing', id: item.id };
  ui.sheet = { type: 'published', id: item.id };
  const hash = routeHash(ui.route);
  if (location.hash !== hash) location.hash = hash;
  render();
}

/* ---------- фото ---------- */

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function compressImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const max = 800;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (Math.max(w, h) > max) {
          const k = max / Math.max(w, h);
          w = Math.round(w * k);
          h = Math.round(h * k);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch (e) {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

async function handlePhotos(files) {
  if (!ui.draft) return;
  readDraft();
  const free = MAX_PHOTOS - ui.draft.images.length;
  if (free <= 0) {
    toast('Можно добавить не больше ' + MAX_PHOTOS + ' фото');
    return;
  }
  const arr = Array.from(files || []).filter(f => /^image\//.test(f.type)).slice(0, free);
  if (!arr.length) {
    toast('Выберите изображение');
    return;
  }
  showProcessing('Загружаем фото', 'Сжимаем изображения, чтобы приложение работало быстро');
  try {
    for (const file of arr) {
      const raw = await readFileAsDataURL(file);
      const small = await compressImage(raw);
      ui.draft.images.push(small);
    }
    ui.draft.demoPhoto = false;
    ui.createError = '';
  } catch (e) {
    toast('Не удалось загрузить фото');
  }
  hideProcessing();
  render();
}

/* ---------- подписка и оплата ---------- */

function openPaymentSetup() {
  openSheet('pay-setup', {});
}

function openExternalUrl(url) {
  if (tg && typeof tg.openLink === 'function') {
    try {
      tg.openLink(url, { try_instant_view: false });
      return 'telegram';
    } catch (e) { /* пробуем обычный переход */ }
  }
  try {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    return win ? 'window' : 'blocked';
  } catch (e) {
    return 'blocked';
  }
}

function transferUrl() {
  const details = bankDetailsView();
  let url = String(details.link || '').trim();
  if (!url) return '';
  url = url.replace(/\{return\}/g, '');
  url = url.replace(/\{user\}/g, encodeURIComponent(String(S.user.id)));
  url = url.replace(/\{sum\}/g, String(SUB_PRICE));
  return url;
}

function openBankLink() {
  const url = transferUrl();
  if (!url) return;
  const opened = openExternalUrl(url);
  if (opened === 'blocked') {
    toast('Не удалось открыть банк. Скопируйте номер карты');
  }
}

async function startPayment() {
  if (ui.processing) return;
  const method = ui.payMethod === 'bank' ? 'bank' : 'stars';
  ui.payError = '';

  // Payment status is decided by the server only.
  if (!payApiOn()) {
    openPaymentSetup();
    return;
  }

  if (method === 'stars') {
    if (!payInsideTelegram()) {
      toast('Telegram Stars доступны только внутри Telegram');
      return;
    }
    ui.processing = true;
    showProcessing('Создаём счёт', 'Открываем безопасную оплату Telegram Stars');
    try {
      const data = await apiCall('create', { provider: 'stars' });
      hideProcessing();
      ui.processing = false;
      if (!data || !data.invoiceLink) throw new Error('invoice_link_missing');

      let settled = false;
      tg.openInvoice(String(data.invoiceLink), status => {
        if (settled) return;
        settled = true;
        if (status === 'paid') {
          showProcessing('Проверяем оплату', 'Подтверждаем платёж на сервере');
          waitForServerPaid(8).then(() => {
            hideProcessing();
            if (isSubActive()) {
              S.pendingPayment = null;
              ui.sheet = null;
              go('success');
            } else {
              ui.payError = 'Платёж обрабатывается. Обновите экран через минуту — подписка включится автоматически.';
              render();
            }
          }).catch(() => {
            hideProcessing();
            ui.payError = 'Не удалось проверить платёж. Обновите экран через минуту.';
            render();
          });
        } else if (status === 'failed') {
          ui.payError = 'Платёж не прошёл. Попробуйте ещё раз или переведите на карту.';
          render();
        } else {
          toast('Оплата отменена');
        }
      });
    } catch (e) {
      hideProcessing();
      ui.processing = false;
      ui.payError = e && e.message === 'telegram_required'
        ? 'Откройте приложение внутри Telegram, чтобы оплатить звёздами.'
        : 'Не удалось создать счёт. Попробуйте перевод на карту.';
      render();
    }
    return;
  }

  // bank transfer: the server creates a pending payment and returns the details
  ui.processing = true;
  showProcessing('Готовим реквизиты', 'Создаём счёт на оплату');
  try {
    const data = await apiCall('create', { provider: 'bank' });
    hideProcessing();
    ui.processing = false;
    ui.bankDetails = (data && data.bank) || null;
    ui.pendingPaymentId = data && data.payment ? data.payment.id : null;
    S.pendingPayment = { method: 'bank', ts: Date.now(), id: ui.pendingPaymentId };
    saveState();
    openSheet('bank-transfer', {});
  } catch (e) {
    hideProcessing();
    ui.processing = false;
    if (e && e.message === 'bank_not_configured') {
      openPaymentSetup();
      return;
    }
    ui.payError = 'Не удалось подготовить перевод. Попробуйте позже.';
    render();
  }
}

async function confirmBankPayment() {
  if (ui.processing) return;
  if (!payApiOn()) {
    openPaymentSetup();
    return;
  }
  ui.processing = true;
  showProcessing('Проверяем платёж', 'Смотрим подтверждение на сервере');
  try {
    await refreshServerState();
    hideProcessing();
    ui.processing = false;
    if (isSubActive()) {
      S.pendingPayment = null;
      ui.pendingPaymentId = null;
      ui.sheet = null;
      go('success');
      return;
    }
    ui.sheet = null;
    rerenderKeepScroll();
    toast('Перевод ожидает подтверждения. Подписка включится после проверки.');
  } catch (e) {
    hideProcessing();
    ui.processing = false;
    toast('Не удалось проверить платёж. Повторите попытку');
    rerenderKeepScroll();
  }
}

function checkPaymentReturn() {
  let paid = false;
  try {
    paid = new URLSearchParams(location.search).get('payment') === 'success';
  } catch (e) {
    paid = false;
  }
  if (!paid) {
    if (S.pendingPayment && !isSubActive() && Date.now() - S.pendingPayment.ts < 30 * 60 * 1000 && !ui.sheet) {
      ui.sheet = { type: 'pay-confirm' };
      render();
    }
    return;
  }

  // Never trust ?payment=success: ask the server.
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* noop */ }
  if (!payApiOn()) {
    ui.payError = 'Оплата не настроена. Обратитесь в поддержку.';
    go('checkout');
    return;
  }
  ui.processing = true;
  showProcessing('Проверяем оплату', 'Сверяем платёж на сервере');
  refreshServerState().then(() => {
    hideProcessing();
    ui.processing = false;
    if (isSubActive()) {
      S.pendingPayment = null;
      ui.sheet = null;
      go('success');
    } else {
      ui.payError = 'Перевод не подтверждён. Если деньги отправлены, напишите в поддержку.';
      go('checkout');
    }
  }).catch(() => {
    hideProcessing();
    ui.processing = false;
    ui.payError = 'Не удалось проверить платёж. Попробуйте позже.';
    go('checkout');
  });
}

/* ---------- чаты ---------- */

function showTyping() {
  const sc = document.getElementById('chat-scroll');
  if (!sc || document.getElementById('typing')) return;
  sc.insertAdjacentHTML('beforeend', '<div class="typing" id="typing"><i></i><i></i><i></i></div>');
  scrollChatBottom();
}

function replyText(chat, msg) {
  const l = chat.listingId ? getListing(chat.listingId) : null;
  if (msg.offer) {
    if (!l) return 'Спасибо за предложение! Давайте обсудим детали в чате.';
    if (msg.offer >= l.price * 0.85) {
      return `Согласен на ${money(msg.offer)}. Оформляйте заказ — отправлю сегодня.`;
    }
    const counter = Math.max(1, Math.round((l.price * 0.95) / 100) * 100);
    return `Спасибо! ${money(msg.offer)} — слишком низко. Могу отдать за ${money(counter)} при быстром выкупе.`;
  }
  const t = String(msg.text || '').toLowerCase();
  if (/актуал|ещё есть|есть ли/.test(t)) return 'Да, лот актуален. Готов отправить сегодня, если оформите заказ.';
  if (/торг|скидк|дешевл/.test(t)) return 'Небольшой торг возможен. Скину 500 ₽, если заберёте сегодня.';
  if (/достав|отправ|сдэк|почт/.test(t)) return 'Отправлю СДЭКом или Boxberry в день оплаты. Упакую в двойную коробку.';
  if (/размер|замер|стельк|длин/.test(t)) return 'Замеры: длина стельки 27 см, ширина 9,5 см. Могу прислать дополнительные фото.';
  if (/сегодня|забер|брон|самовывоз/.test(t)) return 'Отлично! Самовывоз в центре, после 18:00. Напишите, во сколько удобно.';
  if (/оригинал|подлин|чек/.test(t)) return 'Да, оригинал. Чек и полный комплект на месте, могу показать на видео.';
  return 'Спасибо за сообщение! Отвечу в течение 15 минут. Если готовы забрать сегодня — сделаю небольшую скидку.';
}

function scheduleReply(chat, msg) {
  if (!chat || chat.peerId === 'me') return;
  const prev = ui.replyTimers[chat.id];
  if (prev) clearTimeout(prev);
  if (isChatOpen(chat.id)) showTyping();
  const delay = 1200 + Math.random() * 1300;
  ui.replyTimers[chat.id] = setTimeout(() => {
    const current = getChat(chat.id);
    if (!current) return;
    const text = replyText(current, msg);
    current.messages.push({ id: 'm' + uid(), from: 'peer', text: text, ts: Date.now() });
    current.updatedAt = Date.now();
    if (!isChatOpen(current.id)) current.unread = (current.unread || 0) + 1;
    saveState(true);
    delete ui.replyTimers[current.id];
    if (isChatOpen(current.id)) {
      render();
      scrollChatBottom();
    }
  }, delay);
}

function sendChatMessage(chatId, text, offer) {
  const chat = getChat(chatId);
  if (!chat) return;
  const msg = { id: 'm' + uid(), from: 'me', text: text || '', ts: Date.now() };
  if (offer) msg.offer = offer;
  chat.messages.push(msg);
  chat.updatedAt = msg.ts;
  chat.unread = 0;
  saveState(true);
  if (isChatOpen(chat.id)) {
    render();
    scrollChatBottom();
    const ta = document.getElementById('chat-input');
    if (ta) ta.focus();
  } else {
    toast('Сообщение отправлено');
  }
  scheduleReply(chat, msg);
}

/* ---------- фильтры и поиск ---------- */

function syncFilterDraft() {
  const form = document.querySelector('[data-form="filters"]');
  if (!form) return;
  const fd = new FormData(form);
  const d = ui.filterDraft || Object.assign(defaultFilters(), ui.filters);
  d.min = fd.get('min') || '';
  d.max = fd.get('max') || '';
  d.size = fd.get('size') || '';
  d.city = fd.get('city') || '';
  ui.filterDraft = d;
}

function applyFilters() {
  syncFilterDraft();
  ui.filters = Object.assign(defaultFilters(), ui.filterDraft || {});
  ui.filterDraft = null;
  ui.sheet = null;
  if (ui.route.name !== 'search') go('search');
  else render();
}

function saveCurrentSearch() {
  const filters = Object.assign(defaultFilters(), ui.filters);
  const q = ui.query.trim();
  const key = JSON.stringify([q, ui.searchCat, filters]);
  const exists = S.savedSearches.some(s => JSON.stringify([s.query || '', s.cat || 'all', Object.assign(defaultFilters(), s.filters || {})]) === key);
  if (exists) {
    toast('Этот поиск уже сохранён');
    return;
  }
  S.savedSearches.unshift({
    id: 'ss' + uid(),
    query: q,
    cat: ui.searchCat,
    filters: filters,
    ts: Date.now()
  });
  saveState();
  toast('Сохранили поиск');
  rerenderKeepScroll();
}

/* ---------- сброс ---------- */

function resetAllData() {
  try { localStorage.removeItem(LS_KEY); } catch (e) { /* noop */ }
  S = seed();
  ui.route = { name: 'feed', id: null };
  ui.stack = [];
  ui.sheet = { type: 'welcome' };
  ui.draft = null;
  ui.createError = '';
  ui.filters = defaultFilters();
  ui.filterDraft = null;
  ui.query = '';
  ui.searchCat = 'all';
  ui.feedCat = 'all';
  ui.sort = 'new';
  ui.photo = 0;
  ui.payMethod = 'stars';
  ui.payError = '';
  ui.afterPay = null;
  ui.lastPayment = null;
  ui.processing = false;
  ui.seen = new Set();
  ui.replyTimers = {};
  ui.myLotsTab = 'active';
  ui.buyDelivery = 'cdek';
  saveState(true);
  if (location.hash === '#/feed') render();
  else location.hash = '#/feed';
}

function handleConfirmAction(action, target) {
  ui.sheet = null;
  if (action === 'delete-listing') {
    const l = getListing(target);
    S.listings = S.listings.filter(x => x.id !== target);
    S.favorites = S.favorites.filter(id => id !== target);
    saveState();
    toast(l ? 'Лот удалён' : 'Готово');
    go('mylots', null, { tab: true });
    return;
  }
  if (action === 'mark-sold') {
    const l = getListing(target);
    if (l) {
      l.status = l.status === 'sold' ? 'active' : 'sold';
      saveState();
      toast(l.status === 'sold' ? 'Лот отмечен как проданный' : 'Лот снова в продаже');
    }
    rerenderKeepScroll();
    return;
  }
  if (action === 'delete-chat') {
    S.chats = S.chats.filter(c => c.id !== target);
    saveState();
    toast('Чат удалён');
    go('chats', null, { tab: true });
    return;
  }
  if (action === 'clear-chat') {
    const c = getChat(target);
    if (c) {
      c.messages = [];
      c.unread = 0;
      c.updatedAt = Date.now();
      saveState();
      toast('Переписка очищена');
    }
    rerenderKeepScroll();
    return;
  }
  if (action === 'discard-draft') {
    ui.draft = null;
    ui.createError = '';
    go('feed', null, { tab: true });
    return;
  }
  if (action === 'reset-data') {
    resetAllData();
    return;
  }
  rerenderKeepScroll();
}

/* ---------- клики ---------- */

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.disabled) return;

  const action = el.dataset.action;
  const id = el.dataset.id;

  if (ui.sheet && ui.sheet.type === 'welcome' && action !== 'close-sheet' && action !== 'close-welcome') {
    S.seenIntro = true;
    saveState(true);
  }

  if (action === 'sheet-backdrop') {
    if (e.target.closest('[data-sheet-panel]')) return;
    closeSheet();
    return;
  }
  if (action === 'close-sheet') { closeSheet(); return; }
  if (action === 'close-welcome') {
    S.seenIntro = true;
    saveState(true);
    ui.sheet = null;
    rerenderKeepScroll();
    return;
  }

  switch (action) {
    case 'tab': go(id, null, { tab: true }); break;
    case 'reload-app':
      location.reload();
      break;

    case 'back':
      if (ui.sheet) { closeSheet(); break; }
      back();
      break;

    case 'open-listing': {
      const l = getListing(id);
      if (l && !ui.seen.has(l.id)) {
        l.views = (l.views || 0) + 1;
        ui.seen.add(l.id);
        saveState(true);
      }
      openListing(id);
      break;
    }
    case 'open-seller': openSeller(id); break;
    case 'open-chat': openChat(id); break;
    case 'open-search': go('search'); break;
    case 'open-lots':
      ui.query = '';
      ui.searchCat = 'all';
      ui.filters = defaultFilters();
      ui.filters.onlyLots = true;
      go('search');
      break;
    case 'open-filters':
      ui.filterDraft = Object.assign(defaultFilters(), ui.filters);
      openSheet('filters');
      break;
    case 'open-paywall': openPaywall(); break;
    case 'open-create': openCreate(); break;
    case 'open-mylots': go('mylots'); break;
    case 'open-saved': go('saved'); break;
    case 'open-settings': go('settings'); break;
    case 'open-payments': go('payments'); break;
    case 'open-help':
      if (ui.route.name === 'create') readDraft();
      openSheet('help');
      break;

    case 'toggle-fav': {
      const i = S.favorites.indexOf(id);
      if (i === -1) S.favorites.push(id);
      else S.favorites.splice(i, 1);
      saveState(true);
      haptic();
      toast(i === -1 ? 'Добавили в избранное' : 'Убрали из избранного');
      rerenderKeepScroll();
      break;
    }
    case 'set-feed-cat':
      ui.feedCat = id;
      haptic('light');
      rerenderKeepScroll();
      break;
    case 'promo-dot':
      ui.promo = Number(id) || 0;
      updatePromoDom();
      break;
    case 'collection':
      ui.query = '';
      ui.searchCat = 'all';
      ui.filters = defaultFilters();
      ui.sort = 'new';
      if (id === 'under10') ui.filters.max = '10000';
      if (id === 'ds') ui.filters.condition = 'DS';
      if (id === 'discount') ui.sort = 'discount';
      go('search');
      break;
    case 'set-search-cat':
      ui.searchCat = id;
      if (ui.route.name === 'search') rerenderKeepScroll();
      else go('search');
      break;
    case 'reset-filters':
      ui.query = '';
      ui.searchCat = 'all';
      ui.sort = 'new';
      ui.filters = defaultFilters();
      rerenderKeepScroll();
      break;
    case 'save-search': saveCurrentSearch(); break;
    case 'apply-saved': {
      const s = S.savedSearches.find(x => x.id === id);
      if (!s) break;
      ui.query = s.query || '';
      ui.searchCat = s.cat || 'all';
      ui.filters = Object.assign(defaultFilters(), s.filters || {});
      go('search');
      break;
    }
    case 'delete-saved':
      S.savedSearches = S.savedSearches.filter(s => s.id !== id);
      saveState();
      toast('Поиск удалён');
      rerenderKeepScroll();
      break;
    case 'mylots-tab':
      ui.myLotsTab = id;
      rerenderKeepScroll();
      break;

    case 'hero-prev':
    case 'hero-next':
    case 'hero-dot': {
      const l = getListing(ui.route.id);
      if (!l) break;
      const total = (l.images && l.images.length) || 1;
      if (total < 2) break;
      if (action === 'hero-dot') ui.photo = Number(id) || 0;
      else ui.photo = (ui.photo + (action === 'hero-next' ? 1 : -1) + total) % total;
      rerenderKeepScroll();
      break;
    }
    case 'share-listing': {
      const url = location.href.split('#')[0] + routeHash({ name: 'listing', id: id });
      copyText(url);
      break;
    }
    case 'share-seller': {
      const url = location.href.split('#')[0] + routeHash({ name: 'seller', id: id });
      copyText(url);
      break;
    }
    case 'open-listing-menu': openSheet('listing-menu', { id: id }); break;
    case 'write-seller': {
      const l = getListing(id);
      if (!l) { toast('Лот не найден'); break; }
      if (l.sellerId === 'me') { openEdit(l.id); break; }
      const chat = ensureChat(l);
      openChat(chat.id);
      break;
    }
    case 'open-buy': openSheet('buy', { id: id }); break;
    case 'edit-listing': openEdit(id); break;
    case 'mark-sold': {
      const l = getListing(id);
      if (!l) break;
      if (l.status === 'sold') {
        l.status = 'active';
        saveState();
        toast('Лот снова в продаже');
        rerenderKeepScroll();
      } else {
        openSheet('confirm', {
          title: 'Отметить проданным?',
          heading: 'Лот продан?',
          text: 'Лот исчезнет из ленты и переместится в архив. Вернуть его можно в любой момент.',
          action: 'mark-sold',
          target: l.id,
          confirmLabel: 'Да, продан',
          icon: 'check'
        });
      }
      break;
    }
    case 'delete-listing': {
      const l = getListing(id);
      openSheet('confirm', {
        title: 'Удалить лот?',
        heading: 'Удалить лот?',
        text: l ? `«${l.title}» исчезнет из ленты и избранного. Это действие нельзя отменить.` : 'Лот будет удалён без возможности восстановления.',
        action: 'delete-listing',
        target: id,
        confirmLabel: 'Удалить',
        danger: true,
        icon: 'trash'
      });
      break;
    }

    case 'add-photo': {
      const input = document.getElementById('photo-input');
      if (input) input.click();
      break;
    }
    case 'add-demo': {
      if (!ui.draft) startDraft();
      readDraft();
      ui.draft.demoPhoto = true;
      ui.draft.art = artForCategory(ui.draft.category, ui.draft.title || ui.draft.model);
      render();
      break;
    }
    case 'remove-demo':
      if (ui.draft) ui.draft.demoPhoto = false;
      render();
      break;
    case 'remove-photo':
      if (ui.draft) ui.draft.images.splice(Number(id), 1);
      render();
      break;
    case 'draft-cat':
      if (!ui.draft) break;
      readDraft();
      ui.draft.category = id;
      ui.draft.art = artForCategory(id, ui.draft.title || ui.draft.model);
      render();
      break;
    case 'draft-condition':
      if (!ui.draft) break;
      readDraft();
      ui.draft.condition = id;
      render();
      break;
    case 'toggle-draft-lot':
      if (!ui.draft) break;
      readDraft();
      ui.draft.isLot = !ui.draft.isLot;
      if (ui.draft.isLot && Number(ui.draft.lotQty) < 2) ui.draft.lotQty = 2;
      render();
      break;
    case 'create-next': nextCreate(); break;
    case 'create-back':
      if (!ui.draft) break;
      readDraft();
      ui.draft.step = Math.max(1, (Number(ui.draft.step) || 1) - 1);
      ui.createError = '';
      go('create', String(ui.draft.step), { push: false });
      break;
    case 'close-create': {
      const d = ui.draft;
      const dirty = !!(d && (d.editId || String(d.title || '').trim() || (d.images && d.images.length) || String(d.description || '').trim() || String(d.price || '').trim()));
      if (dirty) {
        openSheet('confirm', {
          title: 'Закрыть без сохранения?',
          heading: 'Закрыть без сохранения?',
          text: 'Черновик не сохранится. Вы сможете начать заново.',
          action: 'discard-draft',
          confirmLabel: 'Закрыть',
          danger: true,
          icon: 'alert'
        });
      } else {
        ui.draft = null;
        go('feed', null, { tab: true });
      }
      break;
    }

    case 'go-checkout':
      ui.payError = '';
      ui.payMethod = payInsideTelegram() && payStarsReady() ? 'stars' : (payTransferReady() ? 'bank' : 'stars');
      go('checkout');
      break;
    case 'pay-method':
      ui.payMethod = id === 'bank' ? 'bank' : 'stars';
      ui.payError = '';
      render();
      break;
    case 'pay-start': startPayment(); break;
    case 'pay-setup': openPaymentSetup(); break;
    case 'confirm-bank-payment': confirmBankPayment(); break;
    case 'open-bank-link': openBankLink(); break;
    case 'copy-card': copyText(payCardLabel()); break;
    case 'dismiss-bank-payment':
      S.pendingPayment = null;
      ui.sheet = null;
      saveState();
      toast('Хорошо, оплату не подтверждаем');
      rerenderKeepScroll();
      break;
    case 'copy-pay-config':
      copyText("<script>window.WEARBAY_API_URL = 'https://YOUR-PROJECT.supabase.co/functions/v1';</script>");
      break;
    case 'toggle-autorenew':
      if (!isSubActive()) { toast('Сначала оформите подписку'); break; }
      S.subscription.autoRenew = !S.subscription.autoRenew;
      saveState();
      toast(S.subscription.autoRenew ? 'Автопродление включено' : 'Автопродление выключено');
      rerenderKeepScroll();
      break;
    case 'success-create':
      ui.afterPay = null;
      if (!isSubActive()) { openPaywall('create'); break; }
      if (ui.draft && (String(ui.draft.title || '').trim() || (ui.draft.images && ui.draft.images.length))) {
        ui.draft.step = 3;
        go('create', '3', { tab: true });
      } else {
        startDraft();
        go('create', '1', { tab: true });
      }
      break;

    case 'open-chat-menu': openSheet('chat-menu', { id: id }); break;
    case 'open-offer': {
      const listingId = id || (getChat(ui.route.id) || {}).listingId;
      if (!listingId) { toast('Лот не найден'); break; }
      ui.sheet = null;
      openSheet('offer', { id: listingId });
      break;
    }
    case 'quick-reply':
      if (ui.route.name === 'chat') sendChatMessage(ui.route.id, el.dataset.text || '');
      break;
    case 'clear-chat':
      openSheet('confirm', {
        title: 'Очистить переписку?',
        heading: 'Очистить переписку?',
        text: 'Сообщения удалятся только у вас. У собеседника история останется.',
        action: 'clear-chat',
        target: id,
        confirmLabel: 'Очистить',
        icon: 'refresh'
      });
      break;
    case 'delete-chat':
      openSheet('confirm', {
        title: 'Удалить чат?',
        heading: 'Удалить чат?',
        text: 'Переписка исчезнет из списка. Если покупатель напишет снова, чат появится заново.',
        action: 'delete-chat',
        target: id,
        confirmLabel: 'Удалить',
        danger: true,
        icon: 'trash'
      });
      break;
    case 'confirm-action': handleConfirmAction(el.dataset.id, el.dataset.target); break;

    case 'filter-condition':
      syncFilterDraft();
      ui.filterDraft.condition = id;
      render();
      break;
    case 'filter-only-lots':
      syncFilterDraft();
      ui.filterDraft.onlyLots = !ui.filterDraft.onlyLots;
      render();
      break;
    case 'filters-reset':
      ui.filterDraft = defaultFilters();
      render();
      break;
    case 'offer-quick': {
      const l = getListing(ui.sheet && ui.sheet.id);
      if (!l) break;
      const pct = Number(id);
      const val = pct ? Math.max(1, Math.round((l.price * (1 - pct / 100)) / 100) * 100) : l.price;
      const input = document.getElementById('offer-amount');
      if (input) input.value = val;
      break;
    }
    case 'buy-delivery':
      ui.buyDelivery = id;
      render();
      break;
    case 'confirm-buy': {
      const l = getListing(id);
      if (!l) break;
      const chat = ensureChat(l);
      const delivery = ui.buyDelivery === 'pickup' ? 'самовывоз' : 'СДЭК';
      const text = `Здравствуйте! Хочу купить «${l.title}» за ${money(l.price)}. Доставка: ${delivery}. Подскажите, как удобнее оформить?`;
      ui.sheet = null;
      openChat(chat.id);
      sendChatMessage(chat.id, text);
      toast('Заявка отправлена продавцу');
      break;
    }
    case 'published-create':
      ui.sheet = null;
      startDraft();
      go('create', '1', { tab: true });
      break;

    case 'toggle-notifications':
      S.settings.notifications = !S.settings.notifications;
      saveState();
      toast(S.settings.notifications ? 'Уведомления включены' : 'Уведомления выключены');
      rerenderKeepScroll();
      break;
    case 'reset-data':
      openSheet('confirm', {
        title: 'Сбросить данные?',
        heading: 'Сбросить демо-данные?',
        text: 'Лоты, чаты, подписка и избранное вернутся к начальному состоянию. Это действие нельзя отменить.',
        action: 'reset-data',
        confirmLabel: 'Сбросить',
        danger: true,
        icon: 'refresh'
      });
      break;
    case 'contact-support':
      ui.sheet = null;
      rerenderKeepScroll();
      toast('Поддержка: @wearbay_support · support@wearbay.app');
      break;
    case 'report-listing':
      ui.sheet = null;
      rerenderKeepScroll();
      toast('Жалоба отправлена. Спасибо!');
      break;
    case 'toast':
      toast(el.dataset.message || 'Готово');
      break;
    default:
      break;
  }
}

/* ---------- формы ---------- */

function onSubmit(e) {
  const form = e.target;
  const name = form.dataset.form;
  if (!name) return;
  e.preventDefault();

  if (name === 'feed-search') {
    const input = form.querySelector('input[name="q"]');
    ui.query = input ? input.value.trim() : '';
    ui.searchCat = 'all';
    go('search');
    return;
  }
  if (name === 'search') {
    const input = form.querySelector('input[name="q"]');
    ui.query = input ? input.value.trim() : '';
    updateSearchResults();
    return;
  }
  if (name === 'chat') {
    const ta = form.querySelector('textarea');
    const text = ta ? ta.value.trim() : '';
    if (!text) return;
    sendChatMessage(form.dataset.id, text);
    if (ta) ta.value = '';
    return;
  }
  if (name === 'filters') {
    applyFilters();
    return;
  }
  if (name === 'offer') {
    const formData = new FormData(form);
    const amount = Number(String(formData.get('amount') || '').replace(/\D/g, ''));
    const l = getListing(form.dataset.id);
    if (!l) return;
    if (!amount || amount < 1) {
      toast('Укажите сумму предложения');
      return;
    }
    if (amount > l.price * 3) {
      toast('Слишком большая сумма для этого лота');
      return;
    }
    const chat = ensureChat(l);
    ui.sheet = null;
    openChat(chat.id);
    sendChatMessage(chat.id, 'Предложение цены', amount);
    return;
  }
}

/* ---------- ввод ---------- */

function onInput(e) {
  const t = e.target;

  if (t.id === 'search-input') {
    ui.query = t.value;
    updateSearchResults();
    return;
  }

  if (t.matches('[data-draft]')) {
    if (!ui.draft) return;
    const key = t.dataset.draft;
    if (key === 'price' || key === 'market') {
      const raw = digits(t.value).slice(0, 9);
      t.value = raw ? Number(raw).toLocaleString('ru-RU').replace(/[\u00A0\u202F]/g, ' ') : '';
      ui.draft[key] = t.value;
    } else {
      ui.draft[key] = t.value;
    }
    return;
  }

  if (t.id === 'chat-input') {
    t.style.height = 'auto';
    t.style.height = Math.min(110, t.scrollHeight) + 'px';
    const send = t.closest('.composer') ? t.closest('.composer').querySelector('.send') : null;
    if (send) send.disabled = !t.value.trim();
  }
}

function onChange(e) {
  const t = e.target;

  if (t.id === 'photo-input') {
    handlePhotos(t.files);
    t.value = '';
    return;
  }

  if (t.matches('[data-sort]')) {
    ui.sort = t.value;
    updateSearchResults();
    return;
  }

  if (t.matches('[data-draft-check]')) {
    if (ui.draft) ui.draft[t.dataset.draftCheck] = t.checked;
    return;
  }

  if (t.matches('[data-draft]')) {
    if (!ui.draft) return;
    const key = t.dataset.draft;
    ui.draft[key] = t.value;
    if (ui.route.name === 'create' && ui.draft.step === 3 && (key === 'price' || key === 'market')) {
      render();
    }
  }
}

function onKeydown(e) {
  if (e.key === 'Escape' && ui.sheet) {
    closeSheet();
    return;
  }
  if (e.target && e.target.id === 'chat-input' && e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const form = e.target.closest('form');
    if (!form) return;
    if (form.requestSubmit) form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }
}

/* ---------- старт ---------- */

function init() {
  appEl = document.getElementById('app');
  if (!appEl) return;

  appEl.addEventListener('click', onClick);
  appEl.addEventListener('submit', onSubmit);
  appEl.addEventListener('input', onInput);
  appEl.addEventListener('change', onChange);
  appEl.addEventListener('keydown', onKeydown);

  window.addEventListener('hashchange', () => {
    ui.route = parseHash();
    if (ui.sheet && ui.sheet.type !== 'published' && ui.sheet.type !== 'welcome') ui.sheet = null;
    render();
  });

  setInterval(() => {
    if (document.hidden) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!document.getElementById('promo-carousel')) return;
    const dots = document.querySelectorAll('#promo-carousel .carousel-dots button');
    if (!dots.length) return;
    ui.promo = ((ui.promo || 0) + 1) % dots.length;
    updatePromoDom();
  }, 5200);

  ui.route = parseHash();
  if (!S.seenIntro) ui.sheet = { type: 'welcome' };
  render();

  // The server is the source of truth for the subscription.
  if (payApiOn()) {
    const wasActive = isSubActive();
    refreshServerState().then(() => {
      if (isSubActive() !== wasActive) rerenderKeepScroll();
    }).catch(() => { /* offline or not opened inside Telegram */ });
  }

  setTimeout(checkPaymentReturn, 350);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    checkPaymentReturn();
  });
  window.addEventListener('focus', () => {
    if (S.pendingPayment && !isSubActive()) checkPaymentReturn();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
