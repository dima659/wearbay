/* ============================================================
   Нижние панели: фильтры, торг, покупка, подтверждения, помощь
   ============================================================ */

function sheetShell(title, body, foot, opts) {
  opts = opts || {};
  return `<div class="sheet-backdrop" data-action="sheet-backdrop">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-sheet-panel>
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h2>${esc(title)}</h2>
        <button class="iconbtn sm outline" type="button" data-action="close-sheet" aria-label="Закрыть">${icon('close', 18)}</button>
      </div>
      <div class="sheet-body">${body}</div>
      ${foot ? `<div class="sheet-foot">${foot}</div>` : ''}
      ${opts.note ? `<div class="legal">${opts.note}</div>` : ''}
    </div>
  </div>`;
}

function renderSheet() {
  if (!ui.sheet) return '';
  const s = ui.sheet;
  if (s.type === 'filters') return filtersSheet();
  if (s.type === 'offer') return offerSheet(s.id);
  if (s.type === 'buy') return buySheet(s.id);
  if (s.type === 'confirm') return confirmSheet(s);
  if (s.type === 'help') return helpSheet();
  if (s.type === 'chat-menu') return chatMenuSheet(s.id);
  if (s.type === 'listing-menu') return listingMenuSheet(s.id);
  if (s.type === 'published') return publishedSheet(s.id);
  if (s.type === 'welcome') return welcomeSheet();
  if (s.type === 'pay-confirm') return payConfirmSheet();
  if (s.type === 'bank-transfer') return bankTransferSheet();
  if (s.type === 'pay-setup') return paySetupSheet();
  return '';
}

function filtersSheet() {
  const f = ui.filterDraft || ui.filters;
  return sheetShell('Фильтры', `
    <form data-form="filters">
      <div class="filter-section">
        <h4>ЦЕНА, ₽</h4>
        <div class="range">
          <input class="input" type="number" inputmode="numeric" min="0" name="min" value="${esc(f.min)}" placeholder="от">
          <span class="dash">—</span>
          <input class="input" type="number" inputmode="numeric" min="0" name="max" value="${esc(f.max)}" placeholder="до">
        </div>
      </div>
      <div class="filter-section">
        <h4>РАЗМЕР</h4>
        <input class="input" type="text" name="size" value="${esc(f.size)}" placeholder="Например, 42 или L">
      </div>
      <div class="filter-section">
        <h4>СОСТОЯНИЕ</h4>
        <div class="seg">
          ${[['any', 'Любое'], ['DS', 'DS · новые'], ['9/10', '9/10'], ['8/10', '8/10'], ['7/10', '7/10']].map(([v, label]) => `<button type="button" class="${f.condition === v ? 'on' : ''}" data-action="filter-condition" data-id="${v}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="filter-section">
        <h4>ГОРОД</h4>
        <select class="input" name="city">
          <option value="">Все города</option>
          ${CITIES.map(c => `<option value="${esc(c)}" ${f.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </div>
      <div class="toggle-row mb6">
        <div class="toggle-copy"><b>Только оптовые лоты</b><span>Партии от 2 вещей</span></div>
        <button class="toggle ${f.onlyLots ? 'on' : ''}" type="button" role="switch" aria-checked="${!!f.onlyLots}" data-action="filter-only-lots" aria-label="Только оптовые лоты"></button>
      </div>
      <div class="sheet-foot">
        <button class="btn light" type="button" data-action="filters-reset">Сбросить</button>
        <button class="btn primary" type="submit">Показать</button>
      </div>
    </form>
  `);
}

function offerSheet(listingId) {
  const l = getListing(listingId);
  if (!l) return '';
  const suggested = Math.max(1, Math.round(l.price * 0.9 / 100) * 100);
  return sheetShell('Предложить цену', `
    <div class="offer-summary">
      <div class="row-thumb" style="${toneStyle(l.tone)}">${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="">` : artSVG(l.art)}</div>
      <div class="offer-summary-copy">
        <b>${esc(l.title)}</b>
        <span>Цена продавца: ${money(l.price)}</span>
      </div>
    </div>
    <form data-form="offer" data-id="${l.id}">
      <div class="field">
        <label for="offer-amount">Ваша цена</label>
        <div class="input-suffix">
          <input id="offer-amount" class="input" type="number" inputmode="numeric" min="1" name="amount" value="${suggested}" placeholder="0">
          <span class="suffix">₽</span>
        </div>
        <span class="hint">Продавец получит предложение в чате и сможет согласиться.</span>
      </div>
      <div class="offer-quick">
        <button class="chip" type="button" data-action="offer-quick" data-id="5">−5%</button>
        <button class="chip" type="button" data-action="offer-quick" data-id="10">−10%</button>
        <button class="chip" type="button" data-action="offer-quick" data-id="15">−15%</button>
        <button class="chip" type="button" data-action="offer-quick" data-id="0">Полная цена</button>
      </div>
      <div class="sheet-foot">
        <button class="btn light" type="button" data-action="close-sheet">Отмена</button>
        <button class="btn accent" type="submit">Отправить</button>
      </div>
      <div class="legal">Предложение не является оплатой. Сделку подтвердит продавец.</div>
    </form>
  `);
}

function buySheet(listingId) {
  const l = getListing(listingId);
  if (!l) return '';
  const delivery = ui.buyDelivery || 'cdek';
  return sheetShell('Оформить покупку', `
    <div class="offer-summary">
      <div class="row-thumb" style="${toneStyle(l.tone)}">${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="">` : artSVG(l.art)}</div>
      <div class="offer-summary-copy">
        <b>${esc(l.title)}</b>
        <span>${esc(l.sizeShort || l.size)} · ${esc(l.conditionShort || conditionShort(l.condition))} · ${esc(l.city)}</span>
        <strong>${money(l.price)}</strong>
      </div>
    </div>
    <div class="filter-section">
      <h4>ДОСТАВКА</h4>
      <button class="delivery-option ${delivery === 'cdek' ? 'on' : ''}" type="button" data-action="buy-delivery" data-id="cdek">
        <span>${icon('truck', 20)}</span>
        <span><b>СДЭК до двери</b><small>2–4 дня · бесплатно</small></span>
        <span class="radio"></span>
      </button>
      <button class="delivery-option ${delivery === 'pickup' ? 'on' : ''}" type="button" data-action="buy-delivery" data-id="pickup">
        <span>${icon('location', 20)}</span>
        <span><b>Самовывоз</b><small>${esc(l.city)} · сегодня</small></span>
        <span class="radio"></span>
      </button>
    </div>
    <div class="checkout-summary mb10">
      <div class="checkout-row"><span>Лот</span><b>${money(l.price)}</b></div>
      <div class="checkout-row"><span>Доставка</span><b>${delivery === 'cdek' ? 'бесплатно' : '0 ₽'}</b></div>
      <div class="checkout-row"><span>Защита сделки</span><b>включена</b></div>
      <div class="checkout-row total"><span>Итого</span><b>${money(l.price)}</b></div>
    </div>
    <div class="secure-note">${icon('shield', 16)}<span>Деньги зарезервируются на счёте wearbay и уйдут продавцу после того, как вы подтвердите получение. Это демо-заказ — оплата не спишется.</span></div>
    <div class="sheet-foot">
      <button class="btn light" type="button" data-action="close-sheet">Отмена</button>
      <button class="btn accent" type="button" data-action="confirm-buy" data-id="${l.id}">Заказать</button>
    </div>
    <div class="legal">Нажимая «Заказать», вы отправите продавцу заявку и откроете чат для согласования деталей.</div>
  `);
}

function confirmSheet(s) {
  return sheetShell(s.title || 'Подтвердить', `
    <div class="confirm-ico">${icon(s.icon || 'alert', 24)}</div>
    <p class="confirm-title">${esc(s.heading || s.title || '')}</p>
    <p class="confirm-text">${esc(s.text || '')}</p>
    <div class="sheet-foot">
      <button class="btn light" type="button" data-action="close-sheet">Отмена</button>
      <button class="btn ${s.danger ? 'danger' : 'primary'}" type="button" data-action="confirm-action" data-id="${esc(s.action)}" data-target="${esc(s.target || '')}">${esc(s.confirmLabel || 'Подтвердить')}</button>
    </div>
  `);
}

function helpSheet() {
  return sheetShell('Помощь', `
    <div class="faq">
      <details open><summary>Как выставить лот?</summary><p>Оформите подписку продавца за 3 000 ₽ на 30 дней, затем нажмите «Выставить» в нижнем меню. Добавьте фото, название, характеристики и цену.</p></details>
      <details><summary>Как работает безопасная сделка?</summary><p>Покупатель оплачивает лот внутри wearbay. Деньги резервируются и уходят продавцу после подтверждения получения. Если вещь не соответствует описанию — откройте спор в чате.</p></details>
      <details><summary>Сколько стоит подписка?</summary><p>3 000 ₽ за 30 дней. Комиссии с продаж нет. Подписка не продлевается автоматически, если не включить автопродление.</p></details>
      <details><summary>Как связаться с поддержкой?</summary><p>Напишите на support@wearbay.app или в Telegram @wearbay_support. Отвечаем с 10:00 до 22:00 по Москве.</p></details>
      <details><summary>Как оплатить подписку?</summary><p>Двумя способами: звёздами Telegram внутри приложения или переводом на карту. После перевода нажмите «Я перевёл(а)» — платёж проверит сервер, и подписка включится.</p></details>
      <details><summary>Где хранятся данные?</summary><p>Профиль, подписка и платежи хранятся на сервере wearbay. Данные карты приложение не запрашивает и не хранит: перевод идёт напрямую получателю.</p></details>
    </div>
    <div class="sheet-foot">
      <button class="btn primary" type="button" data-action="contact-support">${icon('telegram', 18)} Написать в поддержку</button>
    </div>
  `);
}

function chatMenuSheet(chatId) {
  const c = getChat(chatId);
  if (!c) return '';
  const l = c.listingId ? getListing(c.listingId) : null;
  return sheetShell('Действия', `
    <div class="menu menu-flush">
      ${l ? `<button class="menu-item" type="button" data-action="open-offer" data-id="${l.id}">${icon('tag', 21)}<span class="menu-copy"><b>Предложить цену</b><span>Отправить продавцу предложение</span></span>${icon('chevronRight', 18, 'chev')}</button>
      <button class="menu-item" type="button" data-action="open-listing" data-id="${l.id}">${icon('eye', 21)}<span class="menu-copy"><b>Открыть лот</b><span>${esc(l.title)}</span></span>${icon('chevronRight', 18, 'chev')}</button>` : ''}
      <button class="menu-item" type="button" data-action="open-seller" data-id="${c.peerId}">${icon('user', 21)}<span class="menu-copy"><b>Профиль продавца</b><span>Рейтинг и другие лоты</span></span>${icon('chevronRight', 18, 'chev')}</button>
      <button class="menu-item" type="button" data-action="clear-chat" data-id="${c.id}">${icon('refresh', 21)}<span class="menu-copy"><b>Очистить переписку</b><span>Сообщения удалятся только у вас</span></span></button>
      <button class="menu-item" type="button" data-action="delete-chat" data-id="${c.id}">${icon('trash', 21)}<span class="menu-copy"><b class="text-danger">Удалить чат</b><span>Убрать переписку из списка</span></span></button>
    </div>
  `);
}

function listingMenuSheet(listingId) {
  const l = getListing(listingId);
  if (!l) return '';
  const own = l.sellerId === 'me';
  return sheetShell('Лот', `
    <div class="menu menu-flush">
      <button class="menu-item" type="button" data-action="share-listing" data-id="${l.id}">${icon('share', 21)}<span class="menu-copy"><b>Поделиться</b><span>Скопировать ссылку на лот</span></span></button>
      <button class="menu-item" type="button" data-action="open-seller" data-id="${l.sellerId}">${icon('user', 21)}<span class="menu-copy"><b>Профиль продавца</b><span>${esc(getSeller(l.sellerId).name)}</span></span>${icon('chevronRight', 18, 'chev')}</button>
      ${own ? `<button class="menu-item" type="button" data-action="edit-listing" data-id="${l.id}">${icon('edit', 21)}<span class="menu-copy"><b>Редактировать</b><span>Изменить цену и описание</span></span></button>
      <button class="menu-item" type="button" data-action="delete-listing" data-id="${l.id}">${icon('trash', 21)}<span class="menu-copy"><b class="text-danger">Удалить лот</b><span>Действие нельзя отменить</span></span></button>` : `<button class="menu-item" type="button" data-action="report-listing" data-id="${l.id}">${icon('alert', 21)}<span class="menu-copy"><b>Пожаловаться</b><span>Нарушение правил или подделка</span></span></button>`}
    </div>
  `);
}

function publishedSheet(listingId) {
  return sheetShell('Лот опубликован', `
    <div class="success-mini">
      <div class="success-icon">${icon('check', 30)}</div>
      <h2>Готово!</h2>
      <p>Лот уже в ленте. Покупатели смогут написать вам в чат — отвечайте быстро, это повышает шанс сделки.</p>
      <div class="btn-row">
        <button class="btn light" type="button" data-action="open-listing" data-id="${listingId}">Открыть лот</button>
        <button class="btn accent" type="button" data-action="published-create">Ещё лот</button>
      </div>
      <button class="btn ghost block mt8" type="button" data-action="open-mylots">Мои лоты</button>
    </div>
  `);
}

function welcomeSheet() {
  return sheetShell('Добро пожаловать в wearbay', `
    <div class="welcome">
      <div class="welcome-mark"><span class="brand-mark">${icon('spark', 18)}</span>wearbay</div>
      <p>Ресейл-маркетплейс для тех, кто покупает и продаёт вещи с историей.</p>
      <div class="welcome-list">
        <div>${icon('search', 20)}<span><b>Находите лоты</b>Фильтры по размеру, состоянию и городу</span></div>
        <div>${icon('chat', 20)}<span><b>Договаривайтесь в чате</b>Торг, замеры и доставка</span></div>
        <div>${icon('spark', 20)}<span><b>Продавайте по подписке</b>3 000 ₽ за 30 дней, без комиссии</span></div>
      </div>
      <div class="legal">Профиль и подписка хранятся на сервере wearbay. Оплата проходит через Telegram Stars или переводом на карту.</div>
      <button class="btn accent block" type="button" data-action="close-welcome">Смотреть ленту</button>
    </div>
  `);
}

/* ---------- оплата ---------- */

function payConfirmSheet() {
  return sheetShell('Проверка оплаты', `
    <div class="confirm-ico">${icon('wallet', 24)}</div>
    <p class="confirm-title">Перевод отправлен?</p>
    <p class="confirm-text">Если вы перевели ${money(SUB_PRICE)} по реквизитам, подписка включится после того, как платёж подтвердит сервер. Пока проверка не пройдена, доступ к публикациям остаётся закрытым.</p>
    <div class="sheet-foot">
      <button class="btn light" type="button" data-action="dismiss-bank-payment">Нет, не переводил</button>
      <button class="btn accent" type="button" data-action="confirm-bank-payment">Да, перевёл(а)</button>
    </div>
  `, '', {
    note: 'Статус платежа определяет сервер. Приложение никогда не включает подписку самостоятельно.'
  });
}

function bankTransferSheet() {
  const details = bankDetailsView();
  const card = payCardLabel();
  const bank = String(details.bank || '').trim();
  const holder = String(details.holder || '').trim();
  const link = transferUrl();
  const rows = [];
  if (card) {
    rows.push(`<div class="transfer-row"><span>${details.phone && !details.card ? 'Телефон (СБП)' : 'Карта'}</span><b class="mono">${esc(card)}</b><button class="copy-mini" type="button" data-action="copy-card">${icon('copy', 15)} Копировать</button></div>`);
  }
  if (holder) rows.push(`<div class="transfer-row"><span>Получатель</span><b>${esc(holder)}</b></div>`);
  if (bank) rows.push(`<div class="transfer-row"><span>Банк</span><b>${esc(bank)}</b></div>`);

  return sheetShell('Перевод на карту', `
    <div class="transfer-box">
      <div class="transfer-sum"><span>Сумма перевода</span><b>${money(SUB_PRICE)}</b></div>
      ${rows.length ? rows.join('') : `<p class="setup-lead">Реквизиты не заполнены. Добавьте номер карты или ссылку банка в настройки оплаты.</p>`}
    </div>
    ${link ? `<button class="btn primary block mt12" type="button" data-action="open-bank-link">${icon('external', 18)} Открыть ${esc(bank || 'приложение банка')}</button>` : ''}
    <ol class="transfer-steps">
      <li>Переведите ${money(SUB_PRICE)} по реквизитам выше или через приложение банка.</li>
      <li>Вернитесь в wearbay и нажмите «Я перевёл(а)».</li>
      <li>Подписка включится только после того, как сервер подтвердит платёж.</li>
    </ol>
    <div class="sheet-foot">
      <button class="btn light" type="button" data-action="close-sheet">Позже</button>
      <button class="btn accent" type="button" data-action="confirm-bank-payment">Я перевёл(а)</button>
    </div>
  `, '', { note: 'Перевод идёт напрямую на карту получателя. Приложение не запрашивает и не хранит данные вашей карты.' });
}

function paySetupSheet() {
  const apiOk = payApiOn();
  return sheetShell('Настройка оплаты', `
    <p class="setup-lead">Платежи обрабатывает бэкенд Supabase. Укажите адрес Edge Function в <b>WEARBAY_API_URL</b> перед загрузкой скриптов в HTML-файле.</p>
    <div class="setup-block">
      <h4>1 · Адрес API</h4>
      <p>Публичный адрес проекта Supabase. Клиент обращается к функциям <code>payments</code> и <code>telegram-webhook</code>; ключ <code>service_role</code> остаётся на сервере.</p>
      <div class="code-box">&lt;script&gt;window.WEARBAY_API_URL = 'https://YOUR-PROJECT.supabase.co/functions/v1';&lt;/script&gt;</div>
      <p class="setup-status">${apiOk ? 'Адрес задан — можно создавать счёт.' : 'Адрес не задан: оплата недоступна.'}</p>
    </div>
    <div class="setup-block">
      <h4>2 · Telegram Stars</h4>
      <p>Счёт в Stars (currency XTR) создаёт Edge Function через Bot API. Цена в звёздах хранится в таблице <code>plans.price_stars</code>, а не в клиенте.</p>
      <div class="code-box">update plans set price_stars = 1500 where id = 'seller';</div>
    </div>
    <div class="setup-block">
      <h4>3 · Перевод на карту</h4>
      <p>Реквизиты приходят с сервера из переменных <code>BANK_*</code>. Платёж создаётся как <code>pending</code> и включается вручную администратором после проверки перевода.</p>
      <div class="code-box">BANK_CARD="2200 0000 0000 0000"
BANK_HOLDER="Иван И."
BANK_NAME="Т-Банк"
BANK_LINK=""</div>
    </div>
    <div class="setup-block">
      <h4>Проверка оплаты</h4>
      <p>Статус меняет только вебхук Telegram или администратор. Клиент опрашивает состояние через <code>payments</code> и не может активировать подписку сам.</p>
    </div>
    <div class="sheet-foot">
      <button class="btn light" type="button" data-action="close-sheet">Понятно</button>
      <button class="btn primary" type="button" data-action="copy-pay-config">${icon('copy', 18)} Скопировать пример</button>
    </div>
  `, '', { note: 'Пока адрес API не задан, платёжные экраны показывают эту инструкцию.' });
}
