/* ============================================================
   Экраны: выставление лота, подписка, оплата, успех
   ============================================================ */

function draftTitle(d) {
  if (!d) return 'Новый лот';
  return d.title || [d.brand, d.model].filter(Boolean).join(' ') || 'Новый лот';
}

function createView(step) {
  if (!ui.draft) startDraft();
  const d = ui.draft;
  const s = Math.min(3, Math.max(1, Number(step) || 1));
  d.step = s;
  const err = ui.createError ? `<div class="form-error">${icon('alert', 15)}<span>${esc(ui.createError)}</span></div>` : '';

  const head = `<div class="topbar">
    <button class="iconbtn" type="button" data-action="close-create" aria-label="Закрыть">${icon('close', 22)}</button>
    <div class="topbar-title"><b>${d.editId ? 'Редактировать лот' : 'Выставить лот'}</b><span>${d.editId ? 'Изменения сохранятся сразу' : 'Бесплатно по подписке'}</span></div>
    <div class="topbar-right"><button class="iconbtn outline" type="button" data-action="open-help" aria-label="Помощь">${icon('info', 20)}</button></div>
  </div>
  <div class="steps">${[1, 2, 3].map(i => `<span class="step-bar ${i <= s ? 'on' : ''}"></span>`).join('')}</div>
  <div class="step-label">ШАГ ${s} ИЗ 3 · ${['ФОТО И НАЗВАНИЕ', 'ХАРАКТЕРИСТИКИ', 'ЦЕНА И ПУБЛИКАЦИЯ'][s - 1]}</div>`;

  let body = '';
  if (s === 1) body = createStepOne(d);
  else if (s === 2) body = createStepTwo(d);
  else body = createStepThree(d);

  return `<div class="view">
    ${head}
    <div class="scroll scroll-pad">
      ${err}
      ${body}
    </div>
    <div class="create-foot">
      ${s > 1
        ? `<div class="btn-row"><button class="btn light" type="button" data-action="create-back">${icon('back', 18)} Назад</button><button class="btn primary" type="button" data-action="create-next" data-main>${s === 3 ? (d.editId ? 'Сохранить' : 'Опубликовать') : 'Далее'} ${icon('arrowRight', 18)}</button></div>`
        : `<button class="btn primary block" type="button" data-action="create-next" data-main>Далее ${icon('arrowRight', 18)}</button>`}
    </div>
  </div>`;
}

function createStepOne(d) {
  const photos = d.images.map((src, i) => `<div class="photo-tile">
    <img src="${esc(src)}" alt="Фото ${i + 1}">
    ${i === 0 ? '<span class="cover">обложка</span>' : ''}
    <button class="remove" type="button" data-action="remove-photo" data-id="${i}" aria-label="Удалить фото">${icon('close', 14)}</button>
  </div>`);
  const demo = d.demoPhoto && !d.images.length ? `<div class="photo-tile" style="${toneStyle(d.tone)}">
    ${artSVG(d.art)}<span class="cover">демо</span>
    <button class="remove" type="button" data-action="remove-demo" aria-label="Убрать демо-фото">${icon('close', 14)}</button>
  </div>` : '';
  const canAdd = d.images.length < MAX_PHOTOS;

  return `<div class="form">
    <div class="field">
      <label>Фото · до ${MAX_PHOTOS}</label>
      <div class="photo-grid">
        ${photos.join('')}${demo}
        ${canAdd ? `<button class="photo-add" type="button" data-action="add-photo">${icon('camera', 22)}<span>Добавить<br>фото</span></button>` : ''}
      </div>
      <div class="upload-row">
        <button class="btn light sm" type="button" data-action="add-photo">${icon('image', 17)} Загрузить</button>
        <button class="btn ghost sm" type="button" data-action="add-demo">${icon('spark', 17)} Демо-фото</button>
      </div>
      <span class="hint">Первое фото станет обложкой. Хорошо, если вещь видно целиком и крупно.</span>
      <input id="photo-input" type="file" accept="image/*" multiple hidden>
    </div>

    <div class="field">
      <label for="draft-title">Название</label>
      <input id="draft-title" class="input" type="text" maxlength="90" data-draft="title" value="${esc(d.title)}" placeholder="Например, Nike Air Jordan 1 Retro High OG">
      <span class="hint">Бренд, модель и важная деталь — так лот быстрее найдут.</span>
    </div>

    <div class="field">
      <label>Категория</label>
      <div class="seg">
        ${CATS.filter(c => c.id !== 'all').map(c => `<button type="button" class="${d.category === c.id ? 'on' : ''}" data-action="draft-cat" data-id="${c.id}">${c.label}</button>`).join('')}
      </div>
    </div>

    <div class="field">
      <label>Бренд и модель</label>
      <div class="input-row">
        <input class="input" type="text" maxlength="40" data-draft="brand" value="${esc(d.brand)}" placeholder="Бренд">
        <input class="input" type="text" maxlength="50" data-draft="model" value="${esc(d.model)}" placeholder="Модель">
      </div>
    </div>
  </div>`;
}

function createStepTwo(d) {
  return `<div class="form">
    <div class="field">
      <label for="draft-size">Размер</label>
      <input id="draft-size" class="input" type="text" maxlength="30" data-draft="size" value="${esc(d.size)}" placeholder="US 9 · EU 42,5 или L">
      <span class="hint">Для обуви укажите US/EU, для одежды — буквенный размер.</span>
    </div>

    <div class="field">
      <label>Состояние</label>
      <div class="seg">
        ${CONDITIONS.map(c => `<button type="button" class="${d.condition === c ? 'on' : ''}" data-action="draft-condition" data-id="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
    </div>

    <div class="field">
      <label for="draft-kit">Комплект</label>
      <input id="draft-kit" class="input" type="text" maxlength="50" data-draft="kit" value="${esc(d.kit)}" placeholder="Коробка, чек, пыльник">
    </div>

    <div class="field">
      <label for="draft-desc">Описание</label>
      <textarea id="draft-desc" class="input" rows="5" maxlength="600" data-draft="description" placeholder="Расскажите о вещи: как носилась, есть ли дефекты, как отправите.">${esc(d.description)}</textarea>
      <span class="hint">Честное описание повышает доверие и уменьшает число возвратов.</span>
    </div>

    <div class="field">
      <label for="draft-city">Город</label>
      <select id="draft-city" class="input" data-draft="city">
        ${CITIES.map(c => `<option value="${esc(c)}" ${d.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
    </div>

    <div class="field">
      <label>Оптовый лот</label>
      <div class="toggle-row mb8">
        <div class="toggle-copy"><b>Продать партией</b><span>Покупатель увидит пометку «ПАРТИЯ» и количество вещей.</span></div>
        <button class="toggle ${d.isLot ? 'on' : ''}" type="button" role="switch" aria-checked="${d.isLot}" data-action="toggle-draft-lot" aria-label="Оптовый лот"></button>
      </div>
      ${d.isLot ? `<div class="input-row">
        <div class="input-suffix grow"><input class="input" type="number" min="2" max="99" data-draft="lotQty" value="${esc(d.lotQty)}" aria-label="Количество вещей"><span class="suffix">шт.</span></div>
      </div>` : ''}
    </div>
  </div>`;
}

function createStepThree(d) {
  const price = Number(String(d.price).replace(/\D/g, '')) || 0;
  const market = Number(String(d.market).replace(/\D/g, '')) || 0;
  const dsc = market > price && price > 0 ? Math.round((1 - price / market) * 100) : 0;
  const previewArt = d.images[0]
    ? `<img src="${esc(d.images[0])}" alt="">`
    : artSVG(d.art);

  return `<div class="form">
    <div class="field">
      <label for="draft-price">Цена</label>
      <div class="input-suffix">
        <input id="draft-price" class="input" type="text" inputmode="numeric" data-draft="price" value="${esc(d.price)}" placeholder="18 900">
        <span class="suffix">₽</span>
      </div>
      <span class="hint">Комиссия wearbay — 0 ₽. Цена, которую видит покупатель.</span>
    </div>

    <div class="field">
      <label for="draft-market">Рыночная цена</label>
      <div class="input-suffix">
        <input id="draft-market" class="input" type="text" inputmode="numeric" data-draft="market" value="${esc(d.market)}" placeholder="22 000">
        <span class="suffix">₽</span>
      </div>
      <span class="hint">Поможем показать выгоду. Если не знаете — оставьте пустым.</span>
    </div>
    ${dsc ? `<div class="price-preview">${icon('spark', 14)} Выгоднее рынка на ${dsc}% — покупатели увидят зелёную метку.</div>` : ''}

    <div class="preview-card" style="${toneStyle(d.tone)}">
      <div class="row-thumb">${previewArt}</div>
      <div class="row-body">
        <div class="row-price">${price ? money(price) : 'Цена не указана'}</div>
        <div class="row-title">${esc(draftTitle(d))}</div>
        <div class="row-meta">
          ${d.size ? `<span class="cond">${esc(shortSize(d.size))}</span>` : ''}
          <span class="cond">${esc(conditionShort(d.condition))}</span>
          ${d.isLot ? `<span class="lot-badge static">ПАРТИЯ ×${esc(d.lotQty)}</span>` : ''}
        </div>
        <div class="row-seller">${icon('location', 11)} ${esc(d.city)}</div>
      </div>
    </div>

    <div class="paywall-section mt0">
      <h3>Что будет дальше</h3>
      <div class="benefit-grid">
        <div class="benefit">${icon('eye', 18)}<b>Лот в ленте</b><span>Сразу после публикации</span></div>
        <div class="benefit">${icon('chat', 18)}<b>Сообщения</b><span>Покупатели напишут в чат</span></div>
        <div class="benefit">${icon('shield', 18)}<b>Безопасная сделка</b><span>Оплата через wearbay</span></div>
        <div class="benefit">${icon('chart', 18)}<b>Статистика</b><span>Просмотры и отклики</span></div>
      </div>
    </div>

    <label class="checkbox mt12">
      <input type="checkbox" data-draft-check="rules" ${d.rules ? 'checked' : ''}>
      <span>Подтверждаю, что вещь оригинальная и описание соответствует действительности.</span>
    </label>
  </div>`;
}

/* ---------- подписка ---------- */

function paywallView() {
  const active = isSubActive();
  const until = subUntilLabel();
  const days = subDaysLeft();

  const activeCard = active ? `<div class="active-sub-card">
    <div>
      <div class="kicker">ПОДПИСКА АКТИВНА</div>
      <div class="title">Осталось ${days} ${plural(days, 'день', 'дня', 'дней')}</div>
      <div class="until">Действует до ${esc(until)}</div>
    </div>
    <div class="row">
      <button class="btn accent" type="button" data-action="go-checkout">Продлить</button>
      <button class="btn light" type="button" data-action="toggle-autorenew">${S.subscription.autoRenew ? 'Автопродление вкл.' : 'Автопродление выкл.'}</button>
    </div>
  </div>` : '';

  return `<div class="view">
    ${topbar({ title: 'Подписка продавца', sub: '3 000 ₽ · 30 дней', back: true, right: `<button class="iconbtn outline" type="button" data-action="open-help" aria-label="Помощь">${icon('info', 20)}</button>` })}
    <div class="scroll scroll-pad">
      <div class="paywall">
        ${activeCard}
        <div class="plan-card">
          <div class="plan-kicker">wearbay · ПРОДАВЕЦ</div>
          <div class="plan-name">Продавайте<br>без ограничений</div>
          <div class="plan-price"><b>3 000 ₽</b><span>/ 30 дней</span></div>
          <div class="plan-note">Одна подписка — все лоты, чаты и сделки. Без комиссии с продаж.</div>
          <ul class="plan-features">
            <li>${icon('check', 17)} <span>Публикуйте любое количество лотов</span></li>
            <li>${icon('check', 17)} <span>Пишите покупателям и отвечайте в чатах</span></li>
            <li>${icon('check', 17)} <span>Безопасные сделки и защита оплаты</span></li>
            <li>${icon('check', 17)} <span>Статистика просмотров и сохранений</span></li>
          </ul>
        </div>

        <div class="paywall-section">
          <h3>Что входит</h3>
          <div class="benefit-grid">
            <div class="benefit">${icon('tag', 19)}<b>Лоты без лимита</b><span>Одежда, обувь, сумки, винтаж</span></div>
            <div class="benefit">${icon('chat', 19)}<b>Чаты с покупателями</b><span>Обсуждение деталей и торг</span></div>
            <div class="benefit">${icon('shield', 19)}<b>Безопасная сделка</b><span>Деньги после получения</span></div>
            <div class="benefit">${icon('chart', 19)}<b>Аналитика</b><span>Что смотрят и сохраняют</span></div>
          </div>
        </div>

        <div class="paywall-section">
          <h3>Частые вопросы</h3>
          <div class="faq">
            <details><summary>Когда списываются деньги?</summary><p>3 000 ₽ за 30 дней. Подписка не продлевается автоматически, если вы не включили автопродление.</p></details>
            <details><summary>Можно ли вернуть деньги?</summary><p>Если вы не опубликовали ни одного лота, напишите в поддержку в течение 24 часов — вернём оплату.</p></details>
            <details><summary>Что будет, когда подписка закончится?</summary><p>Лоты останутся в профиле, но новые публикации и сообщения будут недоступны до продления.</p></details>
            <details><summary>Как можно оплатить?</summary><p>Звёздами Telegram внутри приложения или переводом на карту — по номеру карты либо по ссылке из приложения банка. После перевода нажмите «Я перевёл(а)»: сервер проверит платёж и включит подписку.</p></details>
          </div>
        </div>

        <div class="paywall-foot">
          <button class="btn accent block" type="button" data-action="go-checkout" data-main>${active ? 'Продлить за 3 000 ₽' : 'Оформить за 3 000 ₽'}</button>
          <div class="legal">Нажимая кнопку, вы соглашаетесь с условиями подписки и правилами сервиса. Оплата проходит через Telegram Stars или переводом на карту.</div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- оплата ---------- */

function digits(v) { return String(v || '').replace(/\D/g, ''); }

function payMethodLabel(id) {
  if (id === 'stars') return 'Telegram Stars';
  if (id === 'bank' || id === 'link') return payTransferLabel();
  return 'Оплата';
}

function checkoutView() {
  const active = isSubActive();
  const method = ui.payMethod === 'bank' ? 'bank' : 'stars';
  const starsReady = payStarsReady();
  const starsAmount = payStarsAmount();
  const starsText = starsLabel();
  const bankReady = payTransferReady();
  const err = ui.payError ? `<div class="form-error">${icon('alert', 15)}<span>${esc(ui.payError)}</span></div>` : '';

  let hint = '';
  if (method === 'stars') {
    if (!payInsideTelegram()) {
      hint = `<div class="pay-hint">${icon('info', 16)}<span><b>Звёзды работают в Telegram.</b> Откройте приложение через бота или выберите перевод на карту.</span></div>`;
    } else if (!starsReady) {
      hint = `<div class="pay-hint">${icon('info', 16)}<span><b>Счёт Stars пока не подключён.</b> Укажите адрес API, чтобы сервер создавал счёт.</span><button class="link" type="button" data-action="pay-setup">Настроить</button></div>`;
    } else {
      hint = `<div class="pay-hint">${icon('shield', 16)}<span>Окно оплаты откроется поверх приложения. Подписка включится, когда сервер получит подтверждение от Telegram.</span></div>`;
    }
  } else if (!bankReady) {
    hint = `<div class="pay-hint">${icon('info', 16)}<span><b>Реквизиты для перевода не заданы.</b> Добавьте номер карты или ссылку банка в настройки оплаты.</span><button class="link" type="button" data-action="pay-setup">Настроить</button></div>`;
  } else {
    hint = `<div class="pay-hint">${icon('wallet', 16)}<span>Покажем номер карты и ссылку на банк. После перевода нажмите «Я перевёл(а)» — платёж проверит сервер, и подписка включится.</span></div>`;
  }

  return `<div class="view">
    ${topbar({ title: 'Оплата подписки', sub: 'Безопасная оплата', back: true })}
    <div class="scroll scroll-pad">
      <div class="form">
        <div class="checkout-summary">
          <div class="checkout-row"><span>Подписка продавца</span><b>30 дней</b></div>
          <div class="checkout-row"><span>Начало</span><b>${active ? 'продление' : 'сразу после оплаты'}</b></div>
          <div class="checkout-row"><span>Комиссия сервиса</span><b>0 ₽</b></div>
          ${starsAmount ? `<div class="checkout-row"><span>К оплате звёздами</span><b>${esc(starsText)}</b></div>` : ''}
          <div class="checkout-row total"><span>Итого</span><b>${money(SUB_PRICE)}</b></div>
        </div>

        <div class="pay-options" role="radiogroup" aria-label="Способ оплаты">
          <button class="pay-option ${method === 'stars' ? 'on' : ''}" type="button" role="radio" aria-checked="${method === 'stars'}" data-action="pay-method" data-id="stars">
            <span class="pay-option-ico">${icon('star', 20)}</span>
            <span class="pay-option-copy"><b>Telegram Stars</b><small>Оплата звёздами внутри Telegram${starsAmount ? ' · ' + esc(starsText) : ' · рекомендуем'}</small></span>
            <span class="radio"></span>
          </button>
          <button class="pay-option ${method === 'bank' ? 'on' : ''}" type="button" role="radio" aria-checked="${method === 'bank'}" data-action="pay-method" data-id="bank">
            <span class="pay-option-ico">${icon('wallet', 20)}</span>
            <span class="pay-option-copy"><b>${esc(payTransferLabel())}</b><small>Перевод по номеру карты или ссылке банка</small></span>
            <span class="radio"></span>
          </button>
        </div>

        ${hint}
        ${err}

        <button class="btn accent block mt12" type="button" data-action="pay-start" data-main>
          ${icon('lock', 18)} ${method === 'stars' ? (starsAmount ? `Оплатить ${esc(starsText)}` : 'Оплатить звёздами') : (bankReady ? 'Показать реквизиты' : 'Настроить оплату')}
        </button>

        <div class="secure-note">${icon('shield', 16)}<span>Перевод идёт напрямую на карту получателя. Приложение не просит и не хранит данные вашей карты.</span></div>
        <div class="legal">Подписка на 30 дней. Не продлевается автоматически. Продлить можно в профиле.</div>
      </div>
    </div>
  </div>`;
}

function successView() {
  const p = ui.lastPayment || S.payments[0] || null;
  const until = subUntilLabel();
  return `<div class="view">
    <div class="scroll">
      <div class="success">
        <div class="confetti">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7 + 4) % 96}%;background:${i % 3 === 0 ? 'var(--accent)' : i % 3 === 1 ? 'var(--ink)' : 'var(--green-ink)'};animation-delay:${(i % 5) * .12}s"></i>`).join('')}</div>
        <div class="success-icon">${icon('check', 34)}</div>
        <h1>Подписка активна</h1>
        <p>Теперь вы можете выставлять лоты и писать покупателям. Подписка действует до ${esc(until)}</p>
        <div class="receipt">
          <div class="receipt-row"><span>Платёж</span><b>${esc(payAmountLabel(p))}</b></div>
          <div class="receipt-row"><span>Способ</span><b>${esc(p ? payMethodLabel(p.method) : 'Оплата')}</b></div>
          <div class="receipt-row"><span>Дата</span><b>${p ? new Date(p.ts).toLocaleDateString('ru-RU') : new Date().toLocaleDateString('ru-RU')}</b></div>
          <div class="receipt-row"><span>Номер</span><b>${esc(p ? p.id : '—')}</b></div>
          <div class="receipt-row"><span>Действует до</span><b>${esc(until)}</b></div>
        </div>
        <button class="btn accent" type="button" data-action="success-create">${icon('plus', 18)} Выставить первый лот</button>
        <button class="btn light" type="button" data-action="tab" data-id="profile">В профиль</button>
        <button class="btn ghost" type="button" data-action="tab" data-id="feed">На ленту</button>
        <div class="legal">Сохраните чек об оплате — он может понадобиться для поддержки.</div>
      </div>
    </div>
  </div>`;
}
