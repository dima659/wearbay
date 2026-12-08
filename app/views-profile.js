/* ============================================================
   Экраны: профиль, мои лоты, чаты, сохранённые поиски, настройки
   ============================================================ */

function profileView() {
  const myLots = S.listings.filter(l => l.sellerId === 'me');
  const activeLots = myLots.filter(l => l.status === 'active');
  const active = isSubActive();
  const days = subDaysLeft();
  const unread = unreadTotal();

  const subCard = active
    ? `<div class="active-sub-card mt12">
        <div>
          <div class="kicker">ПОДПИСКА АКТИВНА</div>
          <div class="title">Осталось ${days} ${plural(days, 'день', 'дня', 'дней')}</div>
          <div class="until">До ${esc(subUntilLabel())} · без комиссии с продаж</div>
        </div>
        <div class="row">
          <button class="btn accent" type="button" data-action="go-checkout">Продлить</button>
        </div>
      </div>`
    : `<div class="sub-banner mt12">
        <div class="sub-ico">${icon('spark', 20)}</div>
        <div class="sub-copy">
          <div class="sub-kicker">ПОДПИСКА ПРОДАВЦА</div>
          <div class="sub-title">3 000 ₽ / 30 дней — выставляйте лоты и <em>пишите покупателям</em></div>
        </div>
        <button class="btn accent" type="button" data-action="open-paywall">Оформить</button>
      </div>`;

  const payments = S.payments.slice(0, 3);
  const paymentHistory = payments.length ? `<div class="profile-section-title">ПОСЛЕДНИЕ ПЛАТЕЖИ</div>
    <div class="pay-history">
      ${payments.map(p => `<div class="pay-row">
        ${icon('check', 18)}
        <div class="pay-copy"><b>Подписка продавца</b><span>${new Date(p.ts).toLocaleDateString('ru-RU')} · ${esc(payMethodLabel(p.method))}</span></div>
        <span class="amount">${esc(payAmountLabel(p))}</span>
      </div>`).join('')}
    </div>` : '';

  return `<div class="view">
    ${topbar({
      title: 'Профиль',
      sub: 'Ресейлер · wearbay',
      right: `<button class="iconbtn outline" type="button" data-action="open-settings" aria-label="Настройки">${icon('settings', 20)}</button>`
    })}
    <div class="scroll scroll-pad">
      <div class="profile-hero">
        <div class="profile-card">
          <span class="avatar lg">${avatarInner(S.user)}</span>
          <div class="profile-info">
            <div class="profile-name">${esc(S.user.name)}</div>
            <div class="profile-handle">${esc(S.user.handle)}</div>
            <div class="profile-city">${icon('location', 12)} ${esc(S.user.city)} · <span class="verified">${icon('verified', 12)} проверен</span></div>
          </div>
        </div>
        <div class="profile-stats">
          <button class="pstat" type="button" data-action="open-mylots"><b>${activeLots.length}</b><span>${plural(activeLots.length, 'лот', 'лота', 'лотов')} в продаже</span></button>
          <div class="pstat"><b>${S.user.deals}</b><span>сделок</span></div>
          <div class="pstat"><b>${String(S.user.rating).replace('.', ',')}</b><span>рейтинг · 48 отзывов</span></div>
        </div>
        ${subCard}
      </div>

      <div class="menu">
        <button class="menu-item" type="button" data-action="open-mylots">
          ${icon('tag', 21)}<span class="menu-copy"><b>Мои лоты</b><span>${myLots.length ? `${myLots.length} всего · ${activeLots.length} активных` : 'Здесь появятся ваши публикации'}</span></span>
          <span class="badge soft">${myLots.length}</span>${icon('chevronRight', 18, 'chev')}
        </button>
        <button class="menu-item" type="button" data-action="open-saved">
          ${icon('clock', 21)}<span class="menu-copy"><b>Сохранённые поиски</b><span>Следите за новыми лотами</span></span>
          ${S.savedSearches.length ? `<span class="badge soft">${S.savedSearches.length}</span>` : ''}${icon('chevronRight', 18, 'chev')}
        </button>
        <button class="menu-item" type="button" data-action="tab" data-id="chats">
          ${icon('chat', 21)}<span class="menu-copy"><b>Чаты</b><span>${unread ? `${unread} ${plural(unread, 'новое сообщение', 'новых сообщения', 'новых сообщений')}` : 'Все сообщения прочитаны'}</span></span>
          ${unread ? `<span class="badge">${unread}</span>` : ''}${icon('chevronRight', 18, 'chev')}
        </button>
        <button class="menu-item" type="button" data-action="open-payments">
          ${icon('wallet', 21)}<span class="menu-copy"><b>Платежи и подписка</b><span>${active ? `Активна до ${esc(subUntilLabel())}` : 'Подписка не активна'}</span></span>
          ${icon('chevronRight', 18, 'chev')}
        </button>
        <button class="menu-item" type="button" data-action="open-settings">
          ${icon('settings', 21)}<span class="menu-copy"><b>Настройки</b><span>Уведомления, данные, помощь</span></span>
          ${icon('chevronRight', 18, 'chev')}
        </button>
      </div>

      ${paymentHistory}
      <div class="pad mt16">
        <div class="form-note center">wearbay · демо-версия · данные хранятся только на этом устройстве</div>
      </div>
    </div>
    ${nav('profile')}
  </div>`;
}

function myLotsView() {
  const tab = ui.myLotsTab || 'active';
  const all = S.listings.filter(l => l.sellerId === 'me').sort((a, b) => b.createdAt - a.createdAt);
  const list = all.filter(l => tab === 'all' ? true : tab === 'sold' ? l.status === 'sold' : l.status === 'active');

  return `<div class="view">
    ${topbar({
      title: 'Мои лоты',
      sub: `${all.length} ${plural(all.length, 'лот', 'лота', 'лотов')}`,
      back: true,
      right: `<button class="iconbtn accent" type="button" data-action="open-create" aria-label="Выставить лот">${icon('plus', 21)}</button>`
    })}
    <div class="scroll scroll-pad">
      <div class="seg-tabs pt4">
        <button class="${tab === 'active' ? 'on' : ''}" type="button" data-action="mylots-tab" data-id="active">В продаже</button>
        <button class="${tab === 'sold' ? 'on' : ''}" type="button" data-action="mylots-tab" data-id="sold">Проданы</button>
        <button class="${tab === 'all' ? 'on' : ''}" type="button" data-action="mylots-tab" data-id="all">Все</button>
      </div>
      ${!isSubActive() ? `<div class="pad pb12"><div class="sub-banner">
        <div class="sub-ico">${icon('spark', 18)}</div>
        <div class="sub-copy"><div class="sub-kicker">НУЖНА ПОДПИСКА</div><div class="sub-title">Чтобы выставить лот, оформите подписку на 30 дней</div></div>
        <button class="btn accent" type="button" data-action="open-paywall">Открыть</button>
      </div></div>` : ''}
      ${list.length
        ? `<div class="my-list">${list.map(myLotCard).join('')}</div>`
        : emptyState('tag', tab === 'sold' ? 'Проданных лотов пока нет' : 'Здесь пока нет лотов', tab === 'sold' ? 'Когда продадите вещь, отметьте её как проданную — она останется в архиве.' : 'Выставьте первый лот: добавьте фото, опишите вещь и назначьте цену.', `<button class="btn primary sm" type="button" data-action="open-create">${icon('plus', 16)} Выставить лот</button>`)}
    </div>
  </div>`;
}

function myLotCard(l) {
  const favs = S.favorites.indexOf(l.id) !== -1;
  return `<article class="my-card">
    <div class="my-top" data-action="open-listing" data-id="${l.id}">
      <div class="my-thumb" style="${toneStyle(l.tone)}">${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="">` : artSVG(l.art)}</div>
      <div class="my-info">
        <span class="status-chip ${l.status === 'sold' ? 'sold' : ''}">${l.status === 'sold' ? 'ПРОДАНО' : 'В ПРОДАЖЕ'}</span>
        <div class="my-title">${esc(l.title)}</div>
        <div class="my-price">${money(l.price)}</div>
        <div class="my-stats">
          <span class="my-stat">${icon('eye', 12)} ${l.views || 0}</span>
          <span class="my-stat">${icon('heart', 12)} ${favs ? 1 : 0}</span>
          <span class="my-stat">${icon('clock', 12)} ${timeAgo(l.createdAt)}</span>
        </div>
      </div>
    </div>
    <div class="my-actions">
      <button class="btn light" type="button" data-action="edit-listing" data-id="${l.id}">${icon('edit', 14)} Изменить</button>
      <button class="btn light" type="button" data-action="mark-sold" data-id="${l.id}">${l.status === 'sold' ? 'Вернуть' : 'Продано'}</button>
      <button class="btn danger" type="button" data-action="delete-listing" data-id="${l.id}">${icon('trash', 14)}</button>
    </div>
  </article>`;
}

function chatsView() {
  const chats = S.chats.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  const unread = unreadTotal();
  return `<div class="view">
    ${topbar({
      title: 'Чаты',
      sub: unread ? `${unread} ${plural(unread, 'непрочитанное', 'непрочитанных', 'непрочитанных')}` : 'Все прочитаны',
      right: `<button class="iconbtn outline" type="button" data-action="tab" data-id="feed" aria-label="На ленту">${icon('home', 20)}</button>`
    })}
    <div class="scroll scroll-pad">
      ${chats.length ? `<div class="chat-list">${chats.map(chatRow).join('')}</div>` : emptyState('chat', 'Пока нет чатов', 'Напишите продавцу из карточки лота — переписка появится здесь.', `<button class="btn primary sm" type="button" data-action="tab" data-id="feed">Смотреть ленту</button>`)}
    </div>
    ${nav('chats')}
  </div>`;
}

function miniArt(l) {
  return `<span class="mini-art"><svg viewBox="0 0 200 200" fill="none" aria-hidden="true">${ART[l.art] || ART.hoodie}</svg></span>`;
}

function chatRow(c) {
  const seller = getSeller(c.peerId);
  const l = c.listingId ? getListing(c.listingId) : null;
  const last = c.messages[c.messages.length - 1];
  let preview = 'Начните переписку';
  if (last) {
    if (last.offer) preview = `${last.from === 'me' ? 'Ваше предложение' : 'Предложение'}: ${money(last.offer)}`;
    else preview = (last.from === 'me' ? 'Вы: ' : '') + last.text;
  }
  return `<button class="chat-row ${c.unread ? 'unread' : ''}" type="button" data-action="open-chat" data-id="${c.id}">
    <span class="chat-ava"><span class="avatar">${avatarInner(seller)}</span>${c.unread ? '<i class="dot"></i>' : ''}</span>
    <span class="chat-main">
      <span class="chat-name-row"><span class="chat-name">${esc(seller.name)}</span><span class="chat-time">${chatTime(c.updatedAt)}</span></span>
      ${l ? `<span class="chat-lot"><span class="mini">${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="" class="thumb-fill">` : icon('tag', 11)}</span> ${esc(l.title)}</span>` : ''}
      <span class="chat-preview">${esc(preview)}</span>
    </span>
    ${c.unread ? `<span class="chat-unread">${c.unread}</span>` : ''}
  </button>`;
}

function chatView(id) {
  const c = getChat(id);
  if (!c) return notFoundView('Чат не найден', 'Возможно, переписка была удалена.', `<button class="btn primary sm" type="button" data-action="tab" data-id="chats">К чатам</button>`);
  markRead(c.id);
  const seller = getSeller(c.peerId);
  const l = c.listingId ? getListing(c.listingId) : null;
  const msgs = c.messages.slice();

  let body = '';
  let lastDay = '';
  if (!msgs.length) {
    body = `<div class="chat-empty">${icon('chat', 26)}<b>Начните диалог</b><span>Спросите про размер, состояние или доставку. Продавец обычно отвечает в течение 15 минут.</span></div>`;
  } else {
    body = msgs.map(m => {
      const dl = dayLabel(m.ts);
      let sep = '';
      if (dl !== lastDay) { sep = `<div class="date-sep">${esc(dl)}</div>`; lastDay = dl; }
      return sep + messageHtml(m);
    }).join('');
  }

  return `<div class="view chat-view">
    ${topbar({
      title: seller.name,
      sub: seller.verified ? 'проверенный продавец' : 'продавец',
      back: true,
      right: `<button class="iconbtn outline" type="button" data-action="open-chat-menu" data-id="${c.id}" aria-label="Действия">${icon('more', 20)}</button>`
    })}
    ${l ? `<button class="chat-context" type="button" data-action="open-listing" data-id="${l.id}">
      <span class="mini" style="${toneStyle(l.tone)}">${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="" class="thumb-fill">` : miniArt(l)}</span>
      <span class="ctx-copy"><b>${esc(l.title)}</b><span>${esc(l.sizeShort || l.size)} · ${esc(l.conditionShort || conditionShort(l.condition))}</span></span>
      <span class="price">${money(l.price)}</span>
      ${icon('chevronRight', 16)}
    </button>` : ''}
    <div class="chat-scroll" id="chat-scroll">${body}</div>
    <div class="quick-row">
      <button class="quick" type="button" data-action="quick-reply" data-text="Здравствуйте! Лот ещё актуален?">Ещё актуален?</button>
      <button class="quick" type="button" data-action="quick-reply" data-text="Возможен небольшой торг?">Торг?</button>
      <button class="quick" type="button" data-action="quick-reply" data-text="Готов забрать сегодня. Где удобно встретиться?">Заберу сегодня</button>
      <button class="quick" type="button" data-action="quick-reply" data-text="Подскажите, пожалуйста, замеры и состояние.">Замеры</button>
    </div>
    <form class="composer" data-form="chat" data-id="${c.id}">
      <textarea id="chat-input" rows="1" maxlength="1000" placeholder="Сообщение продавцу…" aria-label="Сообщение"></textarea>
      <button class="send" type="submit" aria-label="Отправить">${icon('send', 20)}</button>
    </form>
  </div>`;
}

function messageHtml(m) {
  if (m.offer) {
    return `<div class="msg offer ${m.from}">
      <div class="offer-top"><div class="offer-kicker">${m.from === 'me' ? 'ВАШЕ ПРЕДЛОЖЕНИЕ' : 'ПРЕДЛОЖЕНИЕ ПОКУПАТЕЛЯ'}</div><div class="offer-amount">${money(m.offer)}</div></div>
      <div class="offer-bottom"><span>${esc(m.text || 'Предложение цены')}</span><span>${formatTime(m.ts)}</span></div>
    </div>`;
  }
  return `<div class="msg ${m.from}">${esc(m.text).replace(/\n/g, '<br>')}<span class="time">${formatTime(m.ts)}</span></div>`;
}

function savedView() {
  return `<div class="view">
    ${topbar({ title: 'Сохранённые поиски', sub: `${S.savedSearches.length} ${plural(S.savedSearches.length, 'подборка', 'подборки', 'подборок')}`, back: true, right: `<button class="iconbtn outline" type="button" data-action="open-search" aria-label="Новый поиск">${icon('search', 20)}</button>` })}
    <div class="scroll scroll-pad">
      ${S.savedSearches.length ? `<div class="saved-list">
        ${S.savedSearches.map(s => `<div class="saved-item">
          <button class="saved-item-main" type="button" data-action="apply-saved" data-id="${s.id}">
            ${icon('search', 18)}
            <span><b>${esc(savedLabel(s))}</b><span>${s.filters && s.filters.city ? esc(s.filters.city) : 'Все города'} · ${new Date(s.ts).toLocaleDateString('ru-RU')}</span></span>
            ${icon('chevronRight', 18)}
          </button>
          <button class="iconbtn sm" type="button" data-action="delete-saved" data-id="${s.id}" aria-label="Удалить">${icon('trash', 17)}</button>
        </div>`).join('')}
      </div>` : emptyState('clock', 'Нет сохранённых поисков', 'Настройте фильтры в поиске и нажмите «Следить за поиском» — мы сохраним подборку здесь.', `<button class="btn primary sm" type="button" data-action="open-search">Открыть поиск</button>`)}
      <div class="pad mt12"><div class="form-note center">В рабочей версии здесь появятся уведомления о новых лотах по сохранённым фильтрам.</div></div>
    </div>
  </div>`;
}

function paymentsView() {
  const list = S.payments.slice().sort((a, b) => b.ts - a.ts);
  return `<div class="view">
    ${topbar({ title: 'Платежи и подписка', sub: 'История операций', back: true })}
    <div class="scroll scroll-pad">
      <div class="pad pt4">
        ${isSubActive()
          ? `<div class="active-sub-card"><div><div class="kicker">ПОДПИСКА АКТИВНА</div><div class="title">Осталось ${subDaysLeft()} ${plural(subDaysLeft(), 'день', 'дня', 'дней')}</div><div class="until">До ${esc(subUntilLabel())}</div></div><div class="row"><button class="btn accent" type="button" data-action="go-checkout">Продлить</button></div></div>`
          : `<div class="sub-banner"><div class="sub-ico">${icon('spark', 20)}</div><div class="sub-copy"><div class="sub-kicker">ПОДПИСКА ПРОДАВЦА</div><div class="sub-title">3 000 ₽ / 30 дней · лоты и чаты без ограничений</div></div><button class="btn accent" type="button" data-action="open-paywall">Оформить</button></div>`}
      </div>
      <div class="profile-section-title">ИСТОРИЯ ПЛАТЕЖЕЙ</div>
      ${list.length ? `<div class="pay-history">${list.map(p => `<div class="pay-row">
        ${icon('check', 18)}
        <div class="pay-copy"><b>Подписка продавца · 30 дней</b><span>${new Date(p.ts).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · ${esc(payMethodLabel(p.method))}</span><span>Чек ${esc(p.id)}</span></div>
        <span class="amount">${esc(payAmountLabel(p))}</span>
      </div>`).join('')}</div>` : emptyState('wallet', 'Платежей пока нет', 'После оформления подписки здесь появится чек и дата окончания.', `<button class="btn primary sm" type="button" data-action="open-paywall">Оформить подписку</button>`)}
      <div class="pad mt12"><div class="form-note center">Оплата проходит через Telegram Stars или переводом на карту. Данные карты в приложении не хранятся.</div></div>
    </div>
  </div>`;
}

function settingsView() {
  return `<div class="view">
    ${topbar({ title: 'Настройки', sub: 'wearbay · демо-версия', back: true })}
    <div class="scroll scroll-pad">
      <div class="menu mt4">
        <button class="menu-item" type="button" data-action="toggle-notifications">
          ${icon('bell', 21)}<span class="menu-copy"><b>Уведомления</b><span>Новые сообщения и статусы лотов</span></span>
          <span class="toggle block ${S.settings.notifications ? 'on' : ''}" role="switch" aria-checked="${!!S.settings.notifications}" aria-label="Уведомления"></span>
        </button>
        <button class="menu-item" type="button" data-action="open-payments">
          ${icon('wallet', 21)}<span class="menu-copy"><b>Подписка и платежи</b><span>${isSubActive() ? `Активна до ${esc(subUntilLabel())}` : 'Не активна'}</span></span>${icon('chevronRight', 18, 'chev')}
        </button>
        <button class="menu-item" type="button" data-action="open-help">
          ${icon('info', 21)}<span class="menu-copy"><b>Помощь и правила</b><span>Как работает wearbay и безопасная сделка</span></span>${icon('chevronRight', 18, 'chev')}
        </button>
      </div>

      <div class="profile-section-title">ДАННЫЕ</div>
      <div class="menu mt0">
        <button class="menu-item" type="button" data-action="reset-data">
          ${icon('refresh', 21)}<span class="menu-copy"><b>Сбросить демо-данные</b><span>Вернуть лоты, чаты и подписку к началу</span></span>${icon('chevronRight', 18, 'chev')}
        </button>
      </div>

      <div class="pad mt16">
        <div class="form-note center">wearbay Mini App · версия 1.0 · данные хранятся в localStorage вашего браузера. Ничего не отправляется на сервер.</div>
      </div>
    </div>
  </div>`;
}
