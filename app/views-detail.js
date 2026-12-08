/* ============================================================
   Экраны: карточка лота и профиль продавца
   ============================================================ */

function heroMedia(l) {
  const imgs = Array.isArray(l.images) ? l.images.filter(Boolean) : [];
  const total = imgs.length || 1;
  const idx = Math.min(ui.photo || 0, total - 1);
  const media = imgs.length
    ? `<img class="hero-img" src="${esc(imgs[idx])}" alt="${esc(l.title)}">`
    : artSVG(l.art);
  const dots = total > 1
    ? `<div class="hero-dots">${imgs.map((_, i) => `<button type="button" class="${i === idx ? 'on' : ''}" data-action="hero-dot" data-id="${i}" aria-label="Фото ${i + 1}"></button>`).join('')}</div>`
    : '';
  const arrows = total > 1
    ? `<button class="hero-nav prev" type="button" data-action="hero-prev" aria-label="Предыдущее фото">${icon('back', 20)}</button>
       <button class="hero-nav next" type="button" data-action="hero-next" aria-label="Следующее фото">${icon('chevronRight', 20)}</button>`
    : '';
  return `<div class="hero" style="${toneStyle(l.tone)}">
    ${media}
    <span class="perf"></span>
    <span class="hero-count">фото ${idx + 1} / ${total}</span>
    ${dots}${arrows}
  </div>`;
}

function floatingTop(l) {
  const fav = S.favorites.indexOf(l.id) !== -1;
  return `<div class="floating-top">
    <button class="hero-btn" type="button" data-action="back" aria-label="Назад">${icon('back', 22)}</button>
    <div class="group">
      <button class="hero-btn" type="button" data-action="share-listing" data-id="${l.id}" aria-label="Поделиться">${icon('share', 19)}</button>
      <button class="hero-btn ${fav ? 'on' : ''}" type="button" data-action="toggle-fav" data-id="${l.id}" aria-label="В избранное">${icon(fav ? 'heartFill' : 'heart', 19)}</button>
      <button class="hero-btn" type="button" data-action="open-listing-menu" data-id="${l.id}" aria-label="Ещё">${icon('more', 19)}</button>
    </div>
  </div>`;
}

function marketBar(l) {
  if (!l.market || l.market <= l.price) return '';
  const pct = Math.max(6, Math.min(100, Math.round((l.price / l.market) * 100)));
  return `<div class="market-line">
    <span class="market-meta">${esc(l.conditionShort || conditionShort(l.condition))} · ${esc(l.city)}</span>
    <i class="market-track"><i style="width:${pct}%"></i><b style="left:${pct}%"></b></i>
  </div>`;
}

function listingView(id) {
  const l = getListing(id);
  if (!l) return notFoundView('Лот не найден', 'Возможно, продавец уже снял его с продажи.');
  const seller = getSeller(l.sellerId);
  const own = l.sellerId === 'me';
  const fav = S.favorites.indexOf(l.id) !== -1;
  const d = discount(l);
  const similar = S.listings
    .filter(x => x.id !== l.id && x.status === 'active' && x.category === l.category)
    .slice(0, 4);

  const actionbar = own
    ? `<div class="actionbar">
        <button class="btn light" type="button" data-action="toggle-fav" data-id="${l.id}" aria-label="В избранное">${icon(fav ? 'heartFill' : 'heart', 21)}</button>
        <button class="btn light grow" type="button" data-action="edit-listing" data-id="${l.id}">${icon('edit', 18)} Редактировать</button>
        <button class="btn ${l.status === 'sold' ? 'light' : 'primary'} grow" type="button" data-action="mark-sold" data-id="${l.id}">${l.status === 'sold' ? 'Вернуть в продажу' : 'Продано'}</button>
      </div>`
    : `<div class="actionbar">
        <button class="btn light" type="button" data-action="toggle-fav" data-id="${l.id}" aria-label="В избранное">${icon(fav ? 'heartFill' : 'heart', 21)}</button>
        <button class="btn light grow" type="button" data-action="write-seller" data-id="${l.id}">${icon('chat', 18)} Написать</button>
        <button class="btn accent grow" type="button" data-action="open-buy" data-id="${l.id}">Купить за ${money(l.price)}</button>
      </div>`;

  return `<div class="view detail-view">
    <div class="scroll">
      <div class="rel">
        ${heroMedia(l)}
        ${floatingTop(l)}
      </div>
      <div class="detail">
        <div class="detail-price-row">
          <div>
            <div class="detail-price">${money(l.price)}</div>
            <div class="detail-market">рынок <b>~${money(l.market || l.price)}</b>${d ? ` · выгода ${d}%` : ''}</div>
          </div>
          ${d ? `<span class="delta delta-lg">−${d}%</span>` : ''}
        </div>
        ${marketBar(l)}
        <h1 class="detail-title">${esc(l.title)}</h1>

        <div class="verify">
          ${icon('shield', 22)}
          <div><b>Проверка wearbay</b>Продавец подтверждён, сделка защищена. Деньги уходят продавцу после получения вещи.</div>
        </div>

        <div class="spec-grid">
          <div class="spec"><span>РАЗМЕР</span><b>${esc(l.size || '—')}</b></div>
          <div class="spec"><span>СОСТОЯНИЕ</span><b>${esc(l.condition || '—')}</b></div>
          <div class="spec"><span>КОМПЛЕКТ</span><b>${esc(l.kit || 'Без коробки')}</b></div>
          <div class="spec"><span>ДОСТАВКА</span><b>${esc(l.shipping || l.city)}</b></div>
        </div>

        ${l.isLot ? `<div class="lot-note">${icon('box', 18)} <div><b>Оптовый лот · ${l.lotQty} ${plural(l.lotQty, 'пара', 'пары', 'пар')}</b><span>Цена указана за весь лот. Размеры можно уточнить в чате.</span></div></div>` : ''}

        ${own ? '' : `<button class="offer-link" type="button" data-action="open-offer" data-id="${l.id}">${icon('tag', 16)} Предложить свою цену</button>`}

        <button class="seller-card" type="button" data-action="open-seller" data-id="${seller.id}">
          <span class="avatar">${avatarInner(seller)}</span>
          <span class="seller-info">
            <span class="seller-name">${esc(seller.name)}${seller.verified ? `<span class="verified">${icon('verified', 14)}</span>` : ''}</span>
            <span class="seller-meta">${seller.rating ? `${icon('star', 11)} ${String(seller.rating).replace('.', ',')} · ${seller.deals} сделок` : 'Новый продавец'} · ${esc(seller.city || '')}</span>
            <span class="seller-meta">${seller.since ? `в wearbay с ${seller.since}` : ''}</span>
          </span>
          <span class="seller-arrow">${icon('chevronRight', 18)}</span>
        </button>

        <div class="detail-block">
          <h3>ОПИСАНИЕ</h3>
          <p class="detail-desc">${esc(l.description || 'Продавец не добавил описание. Все детали можно уточнить в чате.')}</p>
        </div>

        <div class="detail-block">
          <h3>ГАРАНТИИ</h3>
          <div class="guarantee-list">
            <div class="guarantee">${icon('shield', 18)}<span><b>Безопасная сделка</b>Оплата на защищённом счёте wearbay</span></div>
            <div class="guarantee">${icon('truck', 18)}<span><b>Доставка по России</b>СДЭК, Boxberry или Почта</span></div>
            <div class="guarantee">${icon('refresh', 18)}<span><b>Проверка при получении</b>14 дней на возврат, если вещь не соответствует</span></div>
          </div>
        </div>

        ${similar.length ? `<div class="detail-block">
          <h3>ПОХОЖИЕ ЛОТЫ</h3>
          <div class="grid grid-inline">${similar.map(card).join('')}</div>
        </div>` : ''}
      </div>
    </div>
    ${actionbar}
  </div>`;
}

function sellerView(id) {
  const seller = getSeller(id);
  const listings = S.listings
    .filter(l => l.sellerId === id && l.status === 'active')
    .sort((a, b) => b.createdAt - a.createdAt);
  const reviews = Math.max(4, Math.round((seller.deals || 0) / 9));
  const first = listings[0];

  return `<div class="view">
    ${topbar({
      title: seller.name,
      sub: seller.handle || '',
      back: true,
      right: `<button class="iconbtn outline" type="button" data-action="share-seller" data-id="${seller.id}" aria-label="Поделиться">${icon('share', 19)}</button>`
    })}
    <div class="scroll scroll-pad">
      <div class="profile-hero">
        <div class="profile-card">
          <span class="avatar lg">${avatarInner(seller)}</span>
          <div class="profile-info">
            <div class="profile-name">${esc(seller.name)}</div>
            <div class="profile-handle">${esc(seller.handle || '')}</div>
            <div class="profile-city">${icon('location', 12)} ${esc(seller.city || 'Россия')}${seller.verified ? ` · <span class="verified">${icon('verified', 12)} проверен</span>` : ''}</div>
          </div>
        </div>
        <div class="profile-stats">
          <div class="pstat"><b>${seller.rating ? String(seller.rating).replace('.', ',') : '—'}</b><span>рейтинг · ${reviews} ${plural(reviews, 'отзыв', 'отзыва', 'отзывов')}</span></div>
          <div class="pstat"><b>${seller.deals || 0}</b><span>сделок</span></div>
          <div class="pstat"><b>${listings.length}</b><span>${plural(listings.length, 'лот', 'лота', 'лотов')} в продаже</span></div>
        </div>
        <p class="detail-sub">${esc(seller.bio || 'Продавец пока не заполнил описание.')}</p>
        <div class="stats-line">
          <span class="stat-pill">${icon('calendar', 12)} с ${seller.since || 2024} года</span>
          <span class="stat-pill">${icon('clock', 12)} отвечает за ~15 минут</span>
        </div>
        <div class="btn-row mt12">
          <button class="btn primary" type="button" data-action="${first ? 'write-seller' : 'toast'}" data-id="${first ? first.id : ''}" ${first ? '' : 'data-message="У продавца пока нет активных лотов"'}>${icon('chat', 18)} Написать</button>
          ${first ? `<button class="btn light" type="button" data-action="open-listing" data-id="${first.id}">${icon('tag', 18)} Первый лот</button>` : ''}
        </div>
      </div>

      <div class="section-head"><h2>Лоты продавца</h2><span class="count">${listings.length}</span></div>
      ${listings.length
        ? `<div class="grid">${listings.map(card).join('')}</div>`
        : emptyState('box', 'Нет активных лотов', 'Продавец сейчас ничего не продаёт. Загляните позже или напишите ему в чат.')}
    </div>
  </div>`;
}

function notFoundView(title, text) {
  return `<div class="view">
    ${topbar({ title: 'wearbay', back: true })}
    <div class="scroll">
      ${emptyState('alert', title || 'Ничего не найдено', text || 'Попробуйте вернуться назад.', `<button class="btn primary sm" type="button" data-action="tab" data-id="feed">На ленту</button>`)}
    </div>
  </div>`;
}
