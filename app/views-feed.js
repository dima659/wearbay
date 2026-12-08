/* ============================================================
   Экраны: лента, поиск, избранное
   ============================================================ */

function topbar(opts) {
  opts = opts || {};
  const left = opts.back
    ? `<button class="iconbtn" type="button" data-action="${opts.backAction || 'back'}" aria-label="Назад">${icon('back', 22)}</button>`
    : '<span></span>';
  const right = opts.right || '';
  return `<header class="topbar">
    ${left}
    <div class="topbar-title"><b>${esc(opts.title || '')}</b>${opts.sub ? `<span>${esc(opts.sub)}</span>` : ''}</div>
    <div class="topbar-right">${right}</div>
  </header>`;
}

function nav(active) {
  const unread = unreadTotal();
  return `<nav class="nav" aria-label="Навигация">
    <button class="nav-item ${active === 'feed' ? 'on' : ''}" type="button" data-action="tab" data-id="feed">
      ${icon('home', 22)}<span>Лента</span>
    </button>
    <button class="nav-item ${active === 'favorites' ? 'on' : ''}" type="button" data-action="tab" data-id="favorites">
      ${icon('heart', 22)}<span>Избранное</span>
    </button>
    <button class="nav-item" type="button" data-action="open-create">
      <span class="nav-plus">${icon('plus', 20)}</span><span>Выставить</span>
    </button>
    <button class="nav-item ${active === 'chats' ? 'on' : ''}" type="button" data-action="tab" data-id="chats">
      ${icon('chat', 22)}${unread ? `<i class="nav-badge">${unread}</i>` : ''}<span>Чаты</span>
    </button>
    <button class="nav-item ${active === 'profile' ? 'on' : ''}" type="button" data-action="tab" data-id="profile">
      ${icon('user', 22)}<span>Профиль</span>
    </button>
  </nav>`;
}

function emptyState(iconName, title, text, actionHtml) {
  return `<div class="empty">
    <div class="empty-icon">${icon(iconName, 28)}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actionHtml || ''}
  </div>`;
}

function errorView() {
  return `<div class="view">
    <div class="error-state">
      <div class="empty-icon">${icon('alert', 28)}</div>
      <h2>Что-то пошло не так</h2>
      <p>Не удалось показать экран. Проверьте соединение и попробуйте ещё раз.</p>
      <button class="btn primary sm" type="button" data-action="reload-app">${icon('refresh', 16)} Обновить</button>
    </div>
  </div>`;
}

function card(l) {
  const fav = S.favorites.indexOf(l.id) !== -1;
  const d = discount(l);
  return `<article class="card" data-action="open-listing" data-id="${l.id}">
    <div class="card-hit">
      <div class="thumb" style="${toneStyle(l.tone)}">
        ${l.images && l.images[0] ? `<img class="thumb-img" src="${esc(l.images[0])}" alt="">` : artSVG(l.art)}
        <span class="perf"></span>
        <span class="size-badge">${esc(l.sizeShort || l.size)}</span>
        ${l.isLot ? `<span class="lot-badge">ПАРТИЯ ×${l.lotQty}</span>` : ''}
      </div>
      <div class="card-body">
        <div class="price">${money(l.price)}</div>
        <div class="card-title">${esc(l.title)}</div>
        <div class="card-meta">
          ${d ? `<span class="delta">−${d}%</span>` : ''}
          <span class="cond">${esc(l.conditionShort || conditionShort(l.condition))}</span>
        </div>
      </div>
    </div>
    <button class="fav ${fav ? 'on' : ''}" type="button" data-action="toggle-fav" data-id="${l.id}" aria-label="${fav ? 'Убрать из избранного' : 'В избранное'}">
      ${icon(fav ? 'heartFill' : 'heart', 17)}
    </button>
  </article>`;
}

function rowCard(l) {
  const fav = S.favorites.indexOf(l.id) !== -1;
  const d = discount(l);
  const seller = getSeller(l.sellerId);
  return `<article class="row-card" data-action="open-listing" data-id="${l.id}">
    <div class="row-thumb" style="${toneStyle(l.tone)}">
      ${l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="">` : artSVG(l.art)}
    </div>
    <div class="row-body">
      <div class="row-price">${money(l.price)}</div>
      <div class="row-title">${esc(l.title)}</div>
      <div class="row-meta">
        ${d ? `<span class="delta">−${d}%</span>` : ''}
        <span class="cond">${esc(l.sizeShort || l.size)}</span>
        <span class="cond">${esc(l.conditionShort || conditionShort(l.condition))}</span>
        ${l.isLot ? `<span class="lot-badge static">ПАРТИЯ ×${l.lotQty}</span>` : ''}
      </div>
      <div class="row-seller">${icon('user', 11)} ${esc(seller.name)} · ${seller.rating}</div>
    </div>
    <button class="row-fav ${fav ? 'on' : ''}" type="button" data-action="toggle-fav" data-id="${l.id}" aria-label="${fav ? 'Убрать из избранного' : 'В избранное'}">
      ${icon(fav ? 'heartFill' : 'heart', 16)}
    </button>
  </article>`;
}

function feedTop() {
  const active = S.listings.filter(l => l.status === 'active').length;
  const count = active >= COUNT_VISIBLE_FROM ? ` · ${active} ${plural(active, 'лот', 'лота', 'лотов')}` : '';
  return `<header class="feed-top">
    <div class="brand-row">
      <div>
        <div class="brand"><span class="brand-mark">${icon('spark', 18)}</span>wearbay <span class="live-pill"><i></i>LIVE</span></div>
        <div class="brand-sub">РЕСЕЙЛ · ${esc(cityShort(S.user.city))}${count}</div>
      </div>
      <div class="spacer"></div>
      <button class="avatar" type="button" data-action="tab" data-id="profile" aria-label="Профиль">${avatarInner(S.user)}</button>
    </div>
    <form class="search-row" data-form="feed-search">
      <div class="searchbox">
        ${icon('search', 20)}
        <input name="q" type="search" placeholder="Бренд, модель или артикул" autocomplete="off" aria-label="Поиск лотов">
      </div>
      <button class="iconbtn solid" type="submit" aria-label="Найти">${icon('sliders', 22)}</button>
    </form>
  </header>`;
}

function sectionHead(title, sub, actionHtml) {
  return `<div class="section-head">
    <div class="section-head-copy"><h2>${esc(title)}</h2>${sub ? `<span class="section-sub">${esc(sub)}</span>` : ''}</div>
    <div class="row">${actionHtml || ''}</div>
  </div>`;
}

function promoCarousel() {
  const slides = [
    {
      tone: 'accent',
      kicker: 'ОПТОВЫЕ ЛОТЫ',
      title: 'Партии от 2 вещей',
      note: 'Забирайте по цене лота и перепродавайте',
      action: 'open-lots',
      btn: 'Смотреть',
      ic: 'box'
    },
    {
      tone: 'green',
      kicker: 'БЕЗОПАСНАЯ СДЕЛКА',
      title: 'Деньги после проверки',
      note: 'Защита покупателя и продавца',
      action: 'open-help',
      btn: 'Как это работает',
      ic: 'shield'
    }
  ];

  return `<div class="promo-carousel" id="promo-carousel">
    <div class="carousel-track" style="transform:translateX(-${(ui.promo || 0) * 100}%)">
      ${slides.map(s => `<div class="promo-slide ${s.tone}">
        <span class="promo-deco">${icon(s.ic, 92)}</span>
        <div class="promo-slide-copy">
          <span class="promo-slide-kicker">${esc(s.kicker)}</span>
          <b>${esc(s.title)}</b>
          <span>${esc(s.note)}</span>
        </div>
        <button class="promo-cta" type="button" data-action="${s.action}">${esc(s.btn)} ${icon('arrowRight', 15)}</button>
      </div>`).join('')}
    </div>
    <div class="carousel-dots">
      ${slides.map((_, i) => `<button class="${i === (ui.promo || 0) ? 'on' : ''}" type="button" data-action="promo-dot" data-id="${i}" aria-label="Слайд ${i + 1}"></button>`).join('')}
    </div>
  </div>`;
}

function liveStrip() {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const freshAfter = Date.now() - DAY_MS;
  const events = [];
  S.listings
    .filter(l => l.status === 'active' && l.createdAt >= freshAfter)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5)
    .forEach(l => {
      const seller = getSeller(l.sellerId);
      events.push(`${(seller.name || '').split(' ')[0]} выставил ${l.brand || l.title} · ${timeAgo(l.createdAt)}`);
    });
  S.chats
    .filter(c => c.updatedAt >= freshAfter)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3)
    .forEach(c => {
      const seller = getSeller(c.peerId);
      events.push(`${(seller.name || '').split(' ')[0]} ответил в чате · ${chatTime(c.updatedAt)}`);
    });
  if (!events.length) return '';
  const group = `<div class="marquee-group">${events.map(e => `<span>${esc(e)}</span>`).join('<i>•</i>')}</div>`;
  return `<div class="live-strip">
    <span class="live-dot"></span>
    <div class="marquee"><div class="marquee-track">${group}${group}</div></div>
  </div>`;
}

function catChips() {
  const activeList = S.listings.filter(l => l.status === 'active');
  const showCounts = activeList.length >= COUNT_VISIBLE_FROM;
  return `<div class="chips chips-sections">
    ${CATS.map(c => {
      const n = c.id === 'all' ? activeList.length : activeList.filter(l => l.category === c.id).length;
      return `<button class="chip ${ui.feedCat === c.id ? 'on' : ''}" type="button" data-action="set-feed-cat" data-id="${c.id}">
        ${c.id === 'all' ? `<span class="chip-ico">${icon('spark', 14)}</span>` : ''}${esc(c.label)}${showCounts ? `<span class="chip-count">${n}</span>` : ''}
      </button>`;
    }).join('')}
  </div>`;
}

function subBanner(state) {
  if (state === 'active') {
    return `<button class="sub-chip" type="button" data-action="open-mylots">
      ${icon('spark', 13)}
      <span>Подписка · ещё ${subDaysLeft()} ${plural(subDaysLeft(), 'день', 'дня', 'дней')}</span>
      ${icon('chevronRight', 13)}
    </button>`;
  }
  const ending = state === 'ending';
  const days = subDaysLeft();
  return `<div class="sub-banner ${ending ? 'ending' : ''}">
    <div class="sub-ico">${icon('spark', 20)}</div>
    <div class="sub-copy">
      <div class="sub-kicker">${ending ? 'ПОДПИСКА ЗАКАНЧИВАЕТСЯ' : 'ПОДПИСКА ПРОДАВЦА'}</div>
      <div class="sub-title">${ending
        ? `Осталось ${days} ${plural(days, 'день', 'дня', 'дней')} — продлите, чтобы не потерять лоты`
        : '3 000 ₽ / 30 дней — выставляйте лоты и <em>пишите покупателям</em>'}</div>
    </div>
    <button class="btn accent" type="button" data-action="open-paywall">${ending ? 'Продлить' : 'Открыть'}</button>
  </div>`;
}

function railSection(title, sub, items, action, actionId, label) {
  if (!items.length) return '';
  return `${sectionHead(title, sub, action ? `<button class="link" type="button" data-action="${action}"${actionId ? ` data-id="${actionId}"` : ''}>${esc(label || 'Все')} ${icon('chevronRight', 14)}</button>` : '')}
  <div class="rail">${items.map(card).join('')}</div>`;
}

function sellerRail() {
  const sellers = Object.values(SELLERS).sort((a, b) => b.rating - a.rating);
  return `${sectionHead('Продавцы', 'Проверенные ресейлеры', `<button class="link" type="button" data-action="open-search">Найти ${icon('chevronRight', 14)}</button>`)}
  <div class="rail seller-rail">
    ${sellers.map(s => {
      const count = S.listings.filter(l => l.sellerId === s.id && l.status === 'active').length;
      return `<button class="seller-mini" type="button" data-action="open-seller" data-id="${s.id}">
        <span class="avatar">${avatarInner(s)}</span>
        <b>${esc(s.name.split(' ')[0])} ${esc((s.name.split(' ')[1] || '').charAt(0))}.</b>
        <span class="seller-mini-rating">${icon('star', 10)} ${String(s.rating).replace('.', ',')}</span>
        <span class="seller-mini-count">${count} ${plural(count, 'лот', 'лота', 'лотов')}</span>
        ${s.verified ? `<span class="seller-mini-verified">${icon('verified', 11)} проверен</span>` : ''}
      </button>`;
    }).join('')}
  </div>`;
}

function collectionSection() {
  const active = S.listings.filter(l => l.status === 'active');
  const collections = [
    { id: 'under10', title: 'До 10 000 ₽', sub: `${active.filter(l => l.price <= 10000).length} лотов`, ic: 'tag' },
    { id: 'ds', title: 'Только DS', sub: `${active.filter(l => l.conditionShort === 'DS').length} новых`, ic: 'spark' },
    { id: 'discount', title: 'Выгодные', sub: `${active.filter(l => discount(l) > 0).length} со скидкой`, ic: 'chart' },
    { id: 'new', title: 'Новое сегодня', sub: `${active.filter(l => Date.now() - l.createdAt < DAY).length} за сутки`, ic: 'clock' }
  ];
  return `${sectionHead('Подборки', 'Готовые фильтры')}
  <div class="coll-rail">
    ${collections.map(c => `<button class="coll-tile" type="button" data-action="collection" data-id="${c.id}">
      <span class="coll-ico">${icon(c.ic, 20)}</span>
      <b>${esc(c.title)}</b>
      <span>${esc(c.sub)}</span>
      <span class="coll-arrow">${icon('arrowRight', 17)}</span>
    </button>`).join('')}
  </div>`;
}

function feedView() {
  const all = S.listings.filter(l => l.status === 'active');
  const list = all
    .filter(l => ui.feedCat === 'all' || l.category === ui.feedCat)
    .sort((a, b) => b.createdAt - a.createdAt);
  const hot = all.slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 8);
  const lots = all.filter(l => l.isLot).slice(0, 8);
  const sub = subState();

  return `<div class="view">
    ${feedTop()}
    <div class="scroll scroll-pad">
      ${subBanner(sub)}
      ${promoCarousel()}
      ${liveStrip()}

      ${sectionHead('Разделы', 'Выберите категорию')}
      ${catChips()}

      ${ui.feedCat === 'all' ? railSection('Горячее сейчас', 'Больше всего просмотров', hot, 'open-search') : ''}
      ${sectionHead(
        ui.feedCat === 'all' ? 'Свежие лоты' : catLabel(ui.feedCat),
        list.length >= COUNT_VISIBLE_FROM ? `${list.length} ${plural(list.length, 'лот', 'лота', 'лотов')}` : '',
        `${ui.feedCat !== 'all' ? `<button class="link" type="button" data-action="set-feed-cat" data-id="all">Сбросить</button>` : ''}<button class="link" type="button" data-action="open-search">Все ${icon('chevronRight', 14)}</button>`
      )}
      ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : emptyState('box', 'Здесь пока пусто', 'В этой категории ещё нет лотов. Загляните в другие разделы или выставьте свой.', `<button class="btn primary sm" type="button" data-action="set-feed-cat" data-id="all">Показать все</button>`)}

      ${railSection('Оптовые лоты', 'Партии для перепродажи', lots, 'open-lots', null, 'Все лоты')}
      ${sellerRail()}
      ${collectionSection()}

      <div class="pad pt8">
        <div class="form-note center">wearbay · мини-приложение для ресейлеров · Санкт-Петербург</div>
      </div>
    </div>
    ${nav('feed')}
  </div>`;
}

function savedStrip() {
  if (!S.savedSearches.length) return '';
  return `<div class="saved-strip">
    ${S.savedSearches.slice(0, 4).map(s => `<button class="saved-chip" type="button" data-action="apply-saved" data-id="${s.id}">${icon('clock', 13)} ${esc(savedLabel(s))}</button>`).join('')}
  </div>`;
}

function emptySearch() {
  return `<div class="empty">
    <div class="empty-icon">${icon('search', 28)}</div>
    <h3>Ничего не нашлось</h3>
    <p>Попробуйте изменить запрос, выбрать другую категорию или сбросить фильтры.</p>
    <button class="btn light sm" type="button" data-action="reset-filters">Сбросить фильтры</button>
  </div>`;
}

function searchView() {
  const results = getSearchResults();
  const count = `${results.length} ${plural(results.length, 'лот', 'лота', 'лотов')}`;
  const sortOptions = [
    ['new', 'Сначала новые'],
    ['price-asc', 'Сначала дешевле'],
    ['price-desc', 'Сначала дороже'],
    ['discount', 'Выгодные'],
    ['popular', 'Популярные']
  ];
  return `<div class="view">
    <header class="search-top">
      <div class="search-head">
        <button class="iconbtn" type="button" data-action="back" aria-label="Назад">${icon('back', 22)}</button>
        <div class="title">Поиск</div>
        <button class="iconbtn ${filtersActive() ? 'accent' : 'outline'}" type="button" data-action="open-filters" aria-label="Фильтры">${icon('sliders', 21)}</button>
      </div>
      <form class="search-row" data-form="search">
        <div class="searchbox">
          ${icon('search', 20)}
          <input id="search-input" name="q" type="search" value="${esc(ui.query)}" placeholder="Что ищем?" autocomplete="off" aria-label="Поисковый запрос">
        </div>
        <button class="iconbtn solid" type="submit" aria-label="Искать">${icon('search', 21)}</button>
      </form>
      <div class="chips">
        ${CATS.map(c => `<button class="chip ${ui.searchCat === c.id ? 'on' : ''}" type="button" data-action="set-search-cat" data-id="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div class="search-tools">
        <span class="search-count" id="search-count">${count}</span>
        <select class="sort-select" data-sort aria-label="Сортировка">
          ${sortOptions.map(o => `<option value="${o[0]}" ${ui.sort === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}
        </select>
      </div>
    </header>
    <div class="scroll scroll-pad">
      ${savedStrip()}
      <div class="result-list" id="search-results">${results.length ? results.map(rowCard).join('') : emptySearch()}</div>
      <div class="pad">
        <button class="btn light block" type="button" data-action="save-search">${icon('bell', 18)} Следить за поиском</button>
        <div class="form-note center mt8">Сохраним запрос и фильтры, чтобы вы могли вернуться к подборке.</div>
      </div>
    </div>
  </div>`;
}

function updateSearchResults() {
  const box = document.getElementById('search-results');
  if (!box) return;
  const results = getSearchResults();
  box.innerHTML = results.length ? results.map(rowCard).join('') : emptySearch();
  const count = document.getElementById('search-count');
  if (count) count.textContent = `${results.length} ${plural(results.length, 'лот', 'лота', 'лотов')}`;
}

function favoritesView() {
  const list = S.listings.filter(l => S.favorites.indexOf(l.id) !== -1 && l.status === 'active');
  return `<div class="view">
    ${topbar({
      title: 'Избранное',
      sub: list.length ? `${list.length} ${plural(list.length, 'лот', 'лота', 'лотов')}` : 'Сохраняйте интересное',
      right: `<button class="iconbtn outline" type="button" data-action="open-search" aria-label="Поиск">${icon('search', 21)}</button>`
    })}
    <div class="scroll scroll-pad">
      ${list.length
        ? `<div class="grid pt8">${list.map(card).join('')}</div>`
        : emptyState('heart', 'Пока пусто', 'Нажимайте на сердечко в карточке лота — он появится здесь. Так удобно сравнивать варианты.', `<button class="btn primary sm" type="button" data-action="tab" data-id="feed">Смотреть ленту</button>`)}
    </div>
    ${nav('favorites')}
  </div>`;
}
