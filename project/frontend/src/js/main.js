import { categories, products, productById, railProducts, featuredProducts, money, priceLabel, imageUrl, imageSize } from '../data/products.js';
import { addToCart, cartCount, changeQuantity, readCart } from './cart.js';
import { bindHangers, motionAllowed, nudge } from './hanger.js';
import { LOOK_SLOTS, buildLook, describeHarmony, emptyLook, lookItems, lookSize, lookUrl, mannequinUrl, productsForSlot, turnMode, turnUrl } from './look.js';
import { bindTurntable } from './turntable.js';
import { flyToMannequin, wornFit } from './fly.js';
import { feetMask } from './feet.js';
import { turntable } from '../data/look-frames.js';

const app = document.querySelector('#app');
const icon = (name) => {
  const paths = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
    heart: '<path d="M20.5 8.5c0 4.2-8.5 10-8.5 10s-8.5-5.8-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z"/>',
    home: '<path d="m3 11 9-7 9 7v9h-7v-6h-4v6H3v-9Z"/>',
    grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    close: '<path d="M5 5 19 19M19 5 5 19"/>',
    person: '<circle cx="12" cy="7" r="3.2"/><path d="M5.5 20c1.4-3.4 3.8-5 6.5-5s5.1 1.6 6.5 5"/>',
    spark: '<path d="M12 3.5 13.2 9 18.5 10.2 13.2 11.4 12 16.5 10.8 11.4 5.5 10.2 10.8 9Z"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { page: parts[0] || 'home', detail: parts[1] || '' };
}

const categoryLabel = (product) => categories.find((category) => category.id === product.category).label;
const counter = (index, total) => `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

function header(page) {
  return `<header class="site-header"><div class="header-inner">
    <button class="icon-button menu-button" type="button" data-action="menu" aria-label="Открыть меню" aria-expanded="false">${icon('menu')}</button>
    <a class="wordmark" href="#/">ALVERO</a>
    <div class="header-actions"><a class="icon-button search-link" href="#/catalog" aria-label="Открыть каталог">${icon('search')}</a><a class="icon-button bag-link" href="#/cart" aria-label="Корзина">${icon('bag')}<span class="bag-count" ${cartCount() ? '' : 'hidden'}>${cartCount()}</span></a></div>
  </div><nav class="menu-panel" id="menu-panel" hidden aria-label="Главное меню"><a href="#/">Главная</a><a href="#/catalog">Весь каталог</a><a href="#/look">Примерить образ</a>${categories.map((category) => `<a href="#/catalog/${category.id}">${category.label}</a>`).join('')}</nav></header>`;
}

function bottomNav(page) {
  const links = [['home', '#/', 'Главная', 'home'], ['catalog', '#/catalog', 'Каталог', 'grid'], ['look', '#/look', 'Образ', 'person'], ['cart', '#/cart', 'Корзина', 'bag']];
  return `<nav class="bottom-nav" aria-label="Разделы магазина">${links.map(([id, href, label, glyph]) => `<a class="${page === id ? 'active' : ''}" href="${href}" ${page === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>`;
}

function shell(page, body) {
  return `${header(page)}<main id="content">${body}</main>${bottomNav(page)}<footer class="site-footer"><span>ALVERO MAN</span><span>Цены и наличие уточняются при заказе</span></footer>`;
}

// Вещь на вешалке. Крючок — верхняя точка картинки по центру, вокруг него она качается.
function hang(product, { grab = false, alt = '', eager = false } = {}) {
  const [width, height] = imageSize(product);
  return `<span class="hang hang--${product.category}"${grab ? ' data-grab' : ''}><img src="${imageUrl(product)}"${width ? ` width="${width}" height="${height}"` : ''} alt="${alt}" draggable="false"${eager ? '' : ' loading="lazy"'} /></span>`;
}

function card(product) {
  return `<a class="product-card" href="#/product/${product.id}" data-product="${product.id}" draggable="false"><span class="product-image">${hang(product, { grab: true, alt: `${product.name}, ${product.color}` })}</span><span class="product-kicker">${categoryLabel(product)}</span><strong>${product.name}</strong><b>${priceLabel(product)}</b></a>`;
}

function rack(list, label, eagerId = '') {
  return `<div class="rack-wrap"><div class="rack-line" aria-hidden="true"></div><div class="rack" tabindex="0" aria-label="${label}">${list.map((product) => `<a class="rack-item" href="#/product/${product.id}" data-product="${product.id}" draggable="false" aria-label="${product.name}, ${priceLabel(product)}">${hang(product, { eager: product.id === eagerId })}<span class="rack-item-name">${product.name}</span></a>`).join('')}</div></div>`;
}

const rackButtons = '<div class="rack-buttons"><button type="button" data-rack-dir="-1" aria-label="Предыдущий товар">←</button><button type="button" data-rack-dir="1" aria-label="Следующий товар">→</button></div>';

function home() {
  return shell('home', `<section class="home-hero" data-enter><div class="hero-copy container"><p class="eyebrow">НОВАЯ КОЛЛЕКЦИЯ / ALVERO MAN</p><h1>Гардероб, который<br />хочется рассмотреть</h1><p>Мужская одежда на каждый день. Выберите вещь на рейле.</p></div>
    ${rack(railProducts, 'Вешалка с товарами. Прокручивайте в стороны')}
    <div class="rack-controls container"><div class="rack-current"><span class="rack-index"></span><strong></strong><span></span></div>${rackButtons}</div>
    <a class="primary-button hero-action" href="#/catalog">Исследовать коллекцию ${icon('arrow')}</a>
    <a class="text-link hero-look-link container" href="#/look">Собрать образ на манекене ${icon('arrow')}</a></section>
    <section class="featured container"><div class="section-heading"><div><p class="eyebrow">АЛВЕРО / ВЫБОР СЕЗОНА</p><h2>Вещи в центре внимания</h2></div><a class="text-link" href="#/catalog">Смотреть всё ${icon('arrow')}</a></div><div class="product-grid">${featuredProducts.map(card).join('')}</div></section>`);
}

function catalog(categoryId = '') {
  const active = categories.some((category) => category.id === categoryId) ? categoryId : '';
  const list = active ? products.filter((product) => product.category === active) : products;
  return shell('catalog', `<section class="catalog-page container"><p class="eyebrow">ALVERO MAN / КОЛЛЕКЦИЯ</p><h1>Каталог</h1><p class="page-intro">Продуманный гардероб. Без лишнего.</p><div class="category-list" aria-label="Категории"><a class="chip ${active ? '' : 'selected'}" href="#/catalog">Все</a>${categories.map((category) => `<a class="chip ${active === category.id ? 'selected' : ''}" href="#/catalog/${category.id}">${category.label}</a>`).join('')}</div><div class="catalog-meta"><span>${list.length} моделей</span><span>Вещи можно качнуть курсором или пальцем</span></div><div class="product-grid">${list.map(card).join('')}</div></section>`);
}

function detailContent(product) {
  return `<p class="eyebrow">ALVERO MAN / ${categoryLabel(product)}</p><h1>${product.name}</h1><p class="detail-price">${priceLabel(product)}</p><p class="detail-description">${product.description}</p><p class="detail-label">Цвет: ${product.color}</p><fieldset class="size-options"><legend>Размер</legend>${product.sizes.map((size, index) => `<label><input type="radio" name="size" value="${size}" ${index === 0 ? 'checked' : ''} /><span>${size}</span></label>`).join('')}</fieldset><button type="button" class="primary-button add-button" data-add="${product.id}">Добавить в корзину ${icon('arrow')}</button><p class="detail-note">Изображение создано по фото магазина и может отличаться в деталях. Цену и наличие размера уточняйте при заказе.</p>`;
}

// Карточка товара — тот же рейл, что на главной: выбранная вещь висит по центру,
// соседние видны по бокам, рейл можно листать.
function productPage(id) {
  const product = productById(id);
  if (!product) return shell('', `<section class="container not-found"><h1>Товар не найден</h1><a class="primary-button" href="#/catalog">Вернуться в каталог ${icon('arrow')}</a></section>`);
  return shell('catalog', `<section class="detail-page"><a class="back-link container" href="#/catalog">← Назад в каталог</a><div class="detail-layout"><div class="stage">${rack(products, 'Вещи на рейле. Листайте в стороны, чтобы сменить вещь', product.id)}<div class="rack-controls"><div class="rack-current"><span class="rack-index"></span><span>Листайте рейл, чтобы сменить вещь</span></div>${rackButtons}</div></div><div class="detail-content" aria-live="polite">${detailContent(product)}</div></div></section>`);
}

let currentLook = emptyLook();
let lookSlot = 'tops';

function lookPanelHtml() {
  const items = lookItems(currentLook);
  const active = LOOK_SLOTS.find((slot) => slot.id === lookSlot) || LOOK_SLOTS[2];
  const options = productsForSlot(active.id);
  const selected = currentLook[active.id] ? productById(currentLook[active.id]) : null;
  return `<div class="look-slots" role="tablist" aria-label="Слои образа">${LOOK_SLOTS.map((slot) => `<button type="button" class="look-slot${slot.id === active.id ? ' is-active' : ''}" role="tab" aria-selected="${slot.id === active.id}" data-look-slot="${slot.id}">${slot.label}${currentLook[slot.id] || slot.required ? '' : ' · нет'}</button>`).join('')}</div>
    <div class="look-slot-meta"><strong>${selected ? selected.name : `Выберите: ${active.label.toLowerCase()}`}</strong>${currentLook[active.id] ? `<button type="button" class="look-clear" data-look-clear="${active.id}">Снять</button>` : '<span></span>'}</div>
    <div class="look-picker">${options.map((product) => `<button type="button" class="look-pick${currentLook[active.id] === product.id ? ' is-selected' : ''}" data-look-wear="${product.id}" data-look-on="${active.id}" aria-pressed="${currentLook[active.id] === product.id}"><span class="look-pick-image">${hang(product, { alt: product.name })}</span><span>${product.name}</span></button>`).join('')}</div>
    ${items.length ? `<div class="look-list">${items.map((product) => `<a href="#/product/${product.id}"><img src="${imageUrl(product)}" alt="" /><div><strong>${product.name}</strong><span>${categoryLabel(product)} · ${product.color}</span></div><b>${priceLabel(product)}</b></a>`).join('')}</div>` : ''}`;
}

function lookStageHtml() {
  const [width, height] = lookSize;
  return `<div class="look-turn-hint" data-turn-hint aria-hidden="true"><span>⟷</span> Проведите, чтобы повернуть</div>
    <div class="look-stage-frame" data-look-stage tabindex="0" role="img" aria-roledescription="поворотный манекен" aria-label="Манекен с образом. Стрелки влево и вправо поворачивают его"><img class="look-base" src="${mannequinUrl()}" width="${width}" height="${height}" alt="Манекен без лица" />${LOOK_SLOTS.map((slot) => {
    const id = currentLook[slot.id];
    return `<img class="look-layer${id ? ' is-on' : ''}" data-slot="${slot.id}" src="${id ? lookUrl(id) : mannequinUrl()}" width="${width}" height="${height}" alt="" ${id ? '' : 'hidden'} />`;
  }).join('')}</div>
    <div class="look-turn-buttons"><button type="button" data-turn="-1" aria-label="Повернуть влево">↺</button><span data-turn-note></span><button type="button" data-turn="1" aria-label="Повернуть вправо">↻</button></div>`;
}

function lookPage() {
  return shell('look', `<section class="look-page container"><p class="eyebrow">ALVERO MAN / ПРИМЕРКА</p><h1>Соберите образ</h1><p class="page-intro look-intro">Нажмите на вещь — она перелетит с вешалки на манекен. Или нажмите «Собрать образ»: сайт подберёт сочетание по цветам.</p>
    <div class="look-actions"><button type="button" class="primary-button" data-look="build">Собрать образ ${icon('spark')}</button><button type="button" class="ghost-button" data-look="reset">Снять всё</button></div>
    <div class="look-layout"><div class="look-stage">${lookStageHtml()}<p class="look-harmony"><strong>Цвета</strong><span data-look-harmony>${describeHarmony(currentLook)}</span></p></div>
    <div class="look-panel" data-look-panel>${lookPanelHtml()}</div></div></section>`);
}

// Рамки надетых вещей считаются заранее, пока пользователь выбирает, — перелёт стартует сразу.
function prefetchFits() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  idle(() => productsForSlot(lookSlot).forEach((product) => wornFit(lookUrl(product.id)).catch(() => {})));
}

function refreshLookPanel(signal) {
  prefetchFits();
  const panel = document.querySelector('[data-look-panel]');
  const harmony = document.querySelector('[data-look-harmony]');
  if (panel) {
    panel.innerHTML = lookPanelHtml();
    bindHangers(panel, signal);
  }
  if (harmony) harmony.textContent = describeHarmony(currentLook);
}

// Надевает/снимает слои на манекене. Новые вещи опускаются сверху, старые уходят мягко.
// ——— Вращение манекена ———
// Режим зависит от того, есть ли съёмка по кругу у всех надетых вещей,
// поэтому после каждой смены образа он перепроверяется.
const demo360 = new URLSearchParams(location.search).has('demo360');
let turn = null;   // { mode, controller, api }

const layerSrc = (id) => (turn?.mode === 'frames' ? turnUrl(id, turn.api.frame()) : lookUrl(id));

function showFrame(index) {
  const stage = document.querySelector('[data-look-stage]');
  if (!stage) return;
  stage.querySelector('.look-base').src = turnUrl('mannequin', index);
  stage.querySelectorAll('.look-layer').forEach((layer) => {
    const id = layer.dataset.want;
    // Снимаемую вещь не трогаем: у неё может не быть кадров по кругу.
    if (id && currentLook[layer.dataset.slot] === id) layer.src = turnUrl(id, index);
  });
}

function preloadFrames(ids, frames) {
  ids.forEach((id) => {
    for (let i = 0; i < frames; i += 1) new Image().src = turnUrl(id, i);
  });
}

function updateTurnNote() {
  const note = document.querySelector('[data-turn-note]');
  if (note) note.textContent = TURN_NOTES[turn?.mode || 'tilt'];
}

const TURN_NOTES = {
  frames: 'Поворот на 360°',
  tilt: 'Съёмки по кругу пока нет — только лёгкий поворот',
  demo: 'Демо жеста: сзади зеркальный кадр, не спина',
};

function syncTurntable(signal) {
  const stage = document.querySelector('[data-look-stage]');
  if (!stage) return;
  const mode = turnMode(currentLook, { demo: demo360 });
  if (turn?.mode === mode && turn.stage === stage) return;
  turn?.controller.abort();
  const controller = new AbortController();
  signal.addEventListener('abort', () => controller.abort(), { once: true });
  stage.dataset.turnMode = mode;
  stage.style.removeProperty('--turn');
  ['--turn-scale', '--turn-flip', '--turn-light'].forEach((name) => stage.style.removeProperty(name));
  const { frames } = turntable;
  const api = bindTurntable(stage, { mode, frames, onFrame: showFrame, motion: motionAllowed() }, controller.signal);
  turn = { mode, controller, api, stage };
  updateTurnNote();
  syncFeet();
  if (mode === 'frames') {
    preloadFrames(['mannequin', ...Object.values(currentLook).filter(Boolean)], frames);
    showFrame(api.frame());
  }
  else {
    // Вернуть фронтальные фото, иначе часть слоёв останется на кадре другого ракурса.
    stage.querySelector('.look-base').src = mannequinUrl();
    stage.querySelectorAll('.look-layer').forEach((layer) => {
      const id = layer.dataset.want;
      if (id && currentLook[layer.dataset.slot] === id) layer.src = lookUrl(id);
    });
  }
}

// Каждый слой помнит, какую вещь он должен показать (dataset.want), и свой таймер.
// Быстрые клики раньше гонялись между собой: отложенное «снять» прятало только что
// надетую вещь, а отложенное «надеть» показывало уже снятую.
const layerTimers = new WeakMap();

// Ступни манекена прячутся под обувью, как только обувь видна на манекене.
function syncFeet() {
  const stage = document.querySelector('[data-look-stage]');
  const base = stage?.querySelector('.look-base');
  if (!base) return;
  const layer = stage.querySelector('[data-slot="shoes"]');
  const id = layer?.classList.contains('is-on') ? layer.dataset.want : '';
  const clear = () => ['mask-image', '-webkit-mask-image'].forEach((name) => base.style.removeProperty(name));
  // В режиме съёмки по кругу у кадров свои ступни — маска по фронтальной обуви не подходит.
  if (!id || turn?.mode === 'frames') return clear();
  feetMask(lookUrl(id)).then((url) => {
    if (layer.dataset.want !== id || !layer.classList.contains('is-on')) return;
    base.style.setProperty('mask-image', `url(${url})`);
    base.style.setProperty('-webkit-mask-image', `url(${url})`);
  }, clear);
}

// Вещь, которая сейчас летит с вешалки на манекен: её слой покажется в момент посадки.
let pendingFlight = null;   // { slot, id, landing, claimed }

function startFlight(button) {
  const slot = button.dataset.lookOn;
  const id = button.dataset.lookWear;
  const image = button.querySelector('.hang img');
  const frame = document.querySelector('[data-look-stage]');
  const previous = pendingFlight;
  if (previous) previous.landing.then((ghost) => { if (!previous.claimed) ghost.cancel(); }, () => {});
  pendingFlight = null;
  if (!image || !frame || !motionAllowed() || turn?.mode === 'frames') return;
  const landing = flyToMannequin({ from: image.getBoundingClientRect(), fromSrc: image.currentSrc || image.src, frame, url: lookUrl(id) });
  pendingFlight = { slot, id, landing, claimed: false };
  landing.catch(() => {});
}

// Пока вещь в полёте, её вешалка в списке пустая.
function liftFromPicker(id, flight) {
  const image = document.querySelector(`[data-look-wear="${id}"] .hang img`);
  if (!image || !flight) return;
  image.classList.add('is-lifted');
  const back = () => image.classList.remove('is-lifted');
  flight.landing.then(back, back);
}

function syncLookStage({ animate = true } = {}) {
  const stage = document.querySelector('[data-look-stage]');
  if (!stage) return;
  if (pageListeners) syncTurntable(pageListeners.signal);
  const motion = animate && motionAllowed();
  const order = ['jeans', 'shoes', 'tops', 'outerwear'];
  let delay = 0;
  order.forEach((slot) => {
    const layer = stage.querySelector(`[data-slot="${slot}"]`);
    if (!layer) return;
    const id = currentLook[slot] || '';
    const shownId = layer.classList.contains('is-on') ? layer.dataset.want || '' : '';
    if (layer.dataset.want === id && (id ? shownId === id : !layer.classList.contains('is-on'))) return;
    layer.dataset.want = id;
    clearTimeout(layerTimers.get(layer));
    layer.style.removeProperty('--dress-delay');

    if (!id) {
      layer.classList.remove('is-on', 'is-dressing');
      const finish = () => {
        if (layer.dataset.want) return;
        layer.hidden = true;
        layer.classList.remove('is-removing');
        syncFeet();
      };
      if (!motion || layer.hidden) return finish();
      layer.classList.add('is-removing');
      layerTimers.set(layer, setTimeout(finish, 300));
      return;
    }

    const next = layerSrc(id);
    const show = () => {
      if (layer.dataset.want !== id) return;
      layer.classList.remove('is-removing', 'is-dressing', 'is-on');
      layer.hidden = false;
      // Показываем слой только после загрузки картинки — иначе на миг виден пустой кадр.
      // decode() в части браузеров не завершается для невидимых картинок, поэтому ждём load.
      let revealed = false;
      const reveal = () => {
        if (revealed || layer.dataset.want !== id) return;
        revealed = true;
        const flight = pendingFlight?.slot === slot && pendingFlight.id === id ? pendingFlight : null;
        if (flight && motion) {
          flight.claimed = true;
          pendingFlight = null;
          flight.landing.then((ghost) => {
            if (layer.dataset.want !== id) return ghost.cancel();
            // Слой встаёт ровно под летящую копию, затем копия исчезает — подмены не видно.
            layer.classList.add('is-on', 'is-landed');
            syncFeet();
            ghost.done();
            setTimeout(() => layer.classList.remove('is-landed'), 600);
          }, () => {
            if (layer.dataset.want !== id) return;
            layer.classList.add('is-dressing', 'is-on');
            syncFeet();
          });
          return;
        }
        if (motion) {
          void layer.offsetWidth;
          layer.style.setProperty('--dress-delay', `${delay}ms`);
          layer.classList.add('is-dressing', 'is-on');
          delay += 110;
        } else layer.classList.add('is-on');
        syncFeet();
      };
      layer.src = next;
      if (layer.complete && layer.naturalWidth) reveal();
      else {
        layer.addEventListener('load', reveal, { once: true });
        layer.addEventListener('error', reveal, { once: true });
        setTimeout(reveal, 1500);
      }
    };
    if (shownId && motion) {
      layer.classList.remove('is-dressing');
      layer.classList.add('is-removing');
      layerTimers.set(layer, setTimeout(show, 180));
      delay += 40;
    } else show();
  });
}

function cartPage() {
  const items = readCart().map((entry) => ({ ...entry, product: productById(entry.id) })).filter((entry) => entry.product);
  const priced = items.filter((item) => item.product.price !== null);
  const sum = priced.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const total = priced.length === items.length ? money(sum) : priced.length ? `${money(sum)} + по запросу` : 'По запросу';
  return shell('cart', `<section class="cart-page container"><p class="eyebrow">ALVERO MAN / ЗАКАЗ</p><h1>Корзина</h1><p class="page-intro">${items.length ? `${cartCount()} вещей в вашем заказе` : 'Пока здесь пусто'}</p>${items.length ? `<div class="cart-layout"><div class="cart-items">${items.map(({ product, size, quantity }) => `<article class="cart-item"><a href="#/product/${product.id}"><img src="${imageUrl(product)}" alt="${product.name}" /></a><div class="cart-item-info"><a href="#/product/${product.id}"><strong>${product.name}</strong></a><span>${product.color} · ${size}</span><div class="quantity"><button type="button" data-quantity="-1" data-id="${product.id}" data-size="${size}" aria-label="Уменьшить количество ${product.name}">−</button><span>${quantity}</span><button type="button" data-quantity="1" data-id="${product.id}" data-size="${size}" aria-label="Увеличить количество ${product.name}">+</button></div></div><b>${product.price === null ? 'По запросу' : money(product.price * quantity)}</b></article>`).join('')}</div><div class="cart-summary"><div><span>Доставка</span><span>Уточняется при заказе</span></div><div class="total"><strong>Итого</strong><strong>${total}</strong></div><button class="primary-button checkout-button" type="button" disabled title="Оформление появится после подключения backend">Оформление скоро появится ${icon('arrow')}</button><p>Приём заказов через сайт будет доступен после подключения backend.</p></div></div>` : `<a class="primary-button empty-action" href="#/catalog">Перейти в каталог ${icon('arrow')}</a>`}</section>`);
}

function syncBadge() {
  document.querySelectorAll('.bag-count').forEach((badge) => {
    badge.textContent = cartCount();
    badge.hidden = cartCount() === 0;
  });
}

const SCROLL_SWAY = 0.26;  // °/с качания на каждый пиксель прокрутки рейла
const FLING = 220;         // на сколько мс вперёд «докатывается» рейл после броска мышью

// Рейл: прокрутка пальцем, колесом, стрелками, кнопками и перетаскиванием мышью.
// Вещи отстают от движения рейла и раскачиваются. onChange получает вещь в центре.
function setupRack({ start, select = false, wheel = false, onChange }, signal) {
  const rack = document.querySelector('.rack');
  const items = [...rack.querySelectorAll('.rack-item')];
  const hangs = items.map((item) => item.querySelector('.hang'));
  const centreOf = (item) => item.offsetLeft + item.offsetWidth / 2;
  const nearest = (left) => items.reduce((best, item, i) => (Math.abs(centreOf(item) - left - rack.clientWidth / 2) < Math.abs(centreOf(items[best]) - left - rack.clientWidth / 2) ? i : best), 0);
  const goTo = (index) => rack.scrollTo({ left: centreOf(items[Math.max(0, Math.min(items.length - 1, index))]) - rack.clientWidth / 2, behavior: motionAllowed() ? 'smooth' : 'instant' });
  let current = -1;
  let lastLeft = 0;

  const update = () => {
    const index = nearest(rack.scrollLeft);
    if (index === current) return;
    current = index;
    items.forEach((item, i) => {
      item.classList.toggle('is-current', i === index);
      item.toggleAttribute('aria-current', i === index);
    });
    onChange(index, items[index].dataset.product);
  };

  rack.addEventListener('scroll', () => {
    const shift = rack.scrollLeft - lastLeft;
    lastLeft = rack.scrollLeft;
    items.forEach((item, i) => {
      const visible = item.offsetLeft + item.offsetWidth > lastLeft - 80 && item.offsetLeft < lastLeft + rack.clientWidth + 80;
      // Разный отклик у соседних вещей, чтобы они не качались строем.
      if (visible) nudge(hangs[i], -shift * SCROLL_SWAY * (0.8 + (i % 3) * 0.15), -shift * 0.6);
    });
    requestAnimationFrame(update);
  }, { passive: true, signal });

  if (wheel) {
    rack.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      rack.scrollLeft += event.deltaY;
    }, { passive: false, signal });
  }
  rack.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  }, { signal });
  document.querySelectorAll('[data-rack-dir]').forEach((button) => button.addEventListener('click', () => goTo(current + Number(button.dataset.rackDir)), { signal }));

  // Перетаскивание мышью. На время жеста привязка к вещам отключается,
  // после отпускания рейл докатывается до ближайшей вещи.
  let drag = null;
  let dragged = false;
  rack.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button === 0) drag = { startX: event.clientX, left: rack.scrollLeft, lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, moved: false };
  }, { signal });
  window.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const shift = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(shift) < 6) return;
    drag.moved = true;
    rack.classList.add('is-dragging');
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = 0.6 * drag.velocity + 0.4 * (event.clientX - drag.lastX) / elapsed;
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    rack.scrollLeft = drag.left - shift;
  }, { signal });
  const endDrag = () => {
    if (!drag) return;
    const { moved, velocity } = drag;
    drag = null;
    if (!moved) return;
    dragged = true;
    setTimeout(() => { dragged = false; }, 80);
    goTo(nearest(rack.scrollLeft - velocity * FLING));
    const settle = () => rack.classList.remove('is-dragging');
    rack.addEventListener('scrollend', settle, { once: true, signal });
    setTimeout(settle, 700);
  };
  window.addEventListener('pointerup', endDrag, { signal });
  window.addEventListener('pointercancel', endDrag, { signal });

  rack.addEventListener('click', (event) => {
    const item = event.target.closest('.rack-item');
    if (!item || (!dragged && !select)) return;
    event.preventDefault();
    if (dragged) return;
    // На карточке товара клик по соседней вещи подводит её к центру, по выбранной — качает.
    if (item === items[current]) nudge(hangs[current], Math.random() < 0.5 ? -70 : 70, 110);
    else goTo(items.indexOf(item));
  }, { signal });

  // Если стартовая вещь не задана, берём первую, слева от которой рейл уже заполнен:
  // на телефоне это вторая вещь, на широком экране — четвёртая-пятая.
  const pitch = items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : 1;
  const first = start ?? Math.min(items.length - 1, Math.ceil((rack.clientWidth - items[0].offsetWidth) / 2 / pitch));
  rack.scrollLeft = centreOf(items[first]) - rack.clientWidth / 2;
  lastLeft = rack.scrollLeft;
  update();
}

function setupHomeRack(signal) {
  setupRack({
    wheel: true,
    onChange: (index, id) => {
      const product = productById(id);
      document.querySelector('.rack-index').textContent = counter(index, railProducts.length);
      document.querySelector('.rack-current strong').textContent = product.name;
      document.querySelector('.rack-current > span:last-child').textContent = priceLabel(product);
    },
  }, signal);
}

// Пока рейл листают, описание не дёргается: оно меняется, когда вещь остановилась.
function setupStage(id, signal) {
  const content = document.querySelector('.detail-content');
  let visibleId = id;
  let timer = 0;
  signal.addEventListener('abort', () => clearTimeout(timer));
  setupRack({
    start: products.findIndex((product) => product.id === id),
    select: true,
    onChange: (index, productId) => {
      document.querySelector('.rack-index').textContent = counter(index, products.length);
      clearTimeout(timer);
      if (productId === visibleId) return;
      timer = setTimeout(() => {
        const product = productById(productId);
        visibleId = productId;
        shown = { page: 'product', detail: productId };
        content.innerHTML = detailContent(product);
        content.classList.remove('is-fresh');
        void content.offsetWidth;
        content.classList.add('is-fresh');
        history.replaceState(null, '', `#/product/${productId}`);
        document.title = `${product.name} — ALVERO MAN`;
      }, 160);
    },
  }, signal);
}

// Вещи в сетке слегка качаются, когда впервые попадают на экран.
function greetCards(signal) {
  const hangs = document.querySelectorAll('.product-card .hang');
  if (!hangs.length || !motionAllowed()) return;
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry, order) => {
      observer.unobserve(entry.target);
      const side = Math.random() < 0.5 ? -1 : 1;
      setTimeout(() => nudge(entry.target, side * (28 + Math.random() * 26), side * 40), order * 70);
    });
  }, { threshold: 0.4 });
  hangs.forEach((element) => observer.observe(element));
  signal.addEventListener('abort', () => observer.disconnect());
}

let shown = { page: '', detail: '' };   // что сейчас на экране
let pageListeners = null;               // обработчики текущей страницы, снимаются при смене
let clickedHang = null;                 // вещь, по которой только что кликнули
const scrollMemory = new Map();
const scrollKey = ({ page, detail }) => (page === 'product' ? page : `${page}/${detail}`);

function render(target = route()) {
  pageListeners?.abort();
  pageListeners = new AbortController();
  const { signal } = pageListeners;
  const { page, detail } = target;
  app.innerHTML = page === 'catalog' ? catalog(detail) : page === 'product' ? productPage(detail) : page === 'cart' ? cartPage() : page === 'look' ? lookPage() : home();
  document.title = `${page === 'catalog' ? 'Каталог' : page === 'product' ? productById(detail)?.name || 'Товар' : page === 'cart' ? 'Корзина' : page === 'look' ? 'Образ' : 'Главная'} — ALVERO MAN`;
  shown = target;
  // На телефоне категории не помещаются в строку — выбранная должна быть видна.
  const chip = document.querySelector('.chip.selected');
  if (chip) chip.parentElement.scrollLeft += chip.getBoundingClientRect().right - chip.parentElement.getBoundingClientRect().right + 20;
  bindHangers(app, signal);
  if (page === 'product' && productById(detail)) setupStage(detail, signal);
  else if (document.querySelector('.rack')) setupHomeRack(signal);
  if (page === 'look') prefetchFits();
  if (page === 'look') syncLookStage({ animate: Boolean(lookItems(currentLook).length) });
  greetCards(signal);
}

// Появление страницы: блоки поднимаются по очереди. На карточке товара двигается
// только описание — вешалку в это время ведёт перелёт View Transitions.
function enterPage(page) {
  const main = document.querySelector('#content');
  if (!main || !motionAllowed()) return;
  main.classList.remove('is-entering');
  main.dataset.enter = page === 'product' ? 'detail' : 'page';
  void main.offsetWidth;
  main.classList.add('is-entering');
  setTimeout(() => main.classList.remove('is-entering'), 1200);
}

// Переход между страницами. Вещь, по которой кликнули, перелетает на вешалку
// карточки товара (и обратно в сетку), а повиснув — качается.
function navigate() {
  const from = shown;
  const to = route();
  scrollMemory.set(scrollKey(from), window.scrollY);
  const productId = to.page === 'product' ? to.detail : from.page === 'product' ? from.detail : '';
  const source = to.page === 'product' ? clickedHang : from.page === 'product' ? document.querySelector('.rack-item.is-current .hang') : null;
  clickedHang = null;

  const swap = () => {
    render(to);
    enterPage(to.page);
    const back = from.page === 'product' && to.page !== 'product';
    window.scrollTo({ top: back ? scrollMemory.get(scrollKey(to)) || 0 : 0, behavior: 'instant' });
    if (!productId) return null;
    return document.querySelector(to.page === 'product' ? '.rack-item.is-current .hang' : `.product-card[data-product="${productId}"] .hang, .rack-item[data-product="${productId}"] .hang`);
  };

  if (!source?.isConnected || !document.startViewTransition || !motionAllowed()) {
    swap();
    // Без перелёта вещь на карточке товара опускается на рейл сверху.
    const item = to.page === 'product' && document.querySelector('.rack-item.is-current');
    if (item) {
      item.classList.add('is-arriving');
      setTimeout(() => nudge(item.querySelector('.hang'), -80, 100), 260);
    }
    return;
  }

  let landing = null;
  source.firstElementChild.style.viewTransitionName = 'garment';
  const transition = document.startViewTransition(() => {
    landing = swap();
    if (landing) landing.firstElementChild.style.viewTransitionName = 'garment';
  });
  transition.finished.catch(() => {}).then(() => {
    if (!landing) return;
    landing.firstElementChild.style.removeProperty('view-transition-name');
    nudge(landing, -80, 100);
  });
}

document.addEventListener('click', (event) => {
  clickedHang = event.target.closest?.('a[data-product]')?.querySelector('.hang') || null;
}, true);

app.addEventListener('click', (event) => {
  const menu = event.target.closest('[data-action="menu"]');
  const add = event.target.closest('[data-add]');
  const quantity = event.target.closest('[data-quantity]');
  const lookAction = event.target.closest('[data-look]');
  const lookWear = event.target.closest('[data-look-wear]');
  const lookClear = event.target.closest('[data-look-clear]');
  const lookTab = event.target.closest('[data-look-slot]');
  if (menu) {
    const panel = document.querySelector('#menu-panel');
    panel.hidden = !panel.hidden;
    menu.setAttribute('aria-expanded', String(!panel.hidden));
    menu.setAttribute('aria-label', panel.hidden ? 'Открыть меню' : 'Закрыть меню');
  } else if (add) {
    const product = productById(add.dataset.add);
    const size = document.querySelector('input[name="size"]:checked')?.value;
    if (!product || !size) return;
    addToCart(product, size);
    add.innerHTML = `Добавлено в корзину ${icon('bag')}`;
    add.classList.remove('is-added');
    void add.offsetWidth;
    add.classList.add('is-added');
    clearTimeout(add.resetTimer);
    add.resetTimer = setTimeout(() => {
      if (add.isConnected) add.innerHTML = `Добавить в корзину ${icon('arrow')}`;
    }, 1800);
    syncBadge();
    document.querySelectorAll('.bag-count').forEach((badge) => {
      badge.classList.remove('is-bumped');
      void badge.offsetWidth;
      badge.classList.add('is-bumped');
    });
  } else if (quantity) {
    changeQuantity(quantity.dataset.id, quantity.dataset.size, Number(quantity.dataset.quantity));
    const y = window.scrollY;
    render();
    window.scrollTo({ top: y, behavior: 'instant' });
  } else if (lookAction) {
    if (lookAction.dataset.look === 'build') {
      currentLook = buildLook();
      lookSlot = 'tops';
    } else {
      currentLook = emptyLook();
    }
    refreshLookPanel(pageListeners?.signal);
    syncLookStage({ animate: true });
  } else if (lookWear) {
    if (currentLook[lookWear.dataset.lookOn] === lookWear.dataset.lookWear) return;
    startFlight(lookWear);
    currentLook = { ...currentLook, [lookWear.dataset.lookOn]: lookWear.dataset.lookWear };
    refreshLookPanel(pageListeners?.signal);
    liftFromPicker(lookWear.dataset.lookWear, pendingFlight);
    syncLookStage({ animate: true });
  } else if (lookClear) {
    currentLook = { ...currentLook, [lookClear.dataset.lookClear]: null };
    refreshLookPanel(pageListeners?.signal);
    syncLookStage({ animate: true });
  } else if (lookTab) {
    lookSlot = lookTab.dataset.lookSlot;
    refreshLookPanel(pageListeners?.signal);
  }
});

// Меню закрывается по ссылке (даже если это текущая страница), Escape и клику мимо.
function closeMenu({ focus = false } = {}) {
  const panel = document.querySelector('#menu-panel');
  const button = document.querySelector('[data-action="menu"]');
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  button?.setAttribute('aria-expanded', 'false');
  button?.setAttribute('aria-label', 'Открыть меню');
  if (focus) button?.focus();
}
document.addEventListener('click', (event) => {
  if (event.target.closest?.('#menu-panel a') || !event.target.closest?.('.site-header')) closeMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu({ focus: true });
});

window.addEventListener('hashchange', navigate);
window.addEventListener('cartchange', syncBadge);
navigate();
