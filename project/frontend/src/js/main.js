import { categories, products, productById, money, imageUrl } from '../data/products.js';
import { addToCart, cartCount, changeQuantity, readCart } from './cart.js';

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
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { page: parts[0] || 'home', detail: parts[1] || '' };
}

function header(page) {
  return `<header class="site-header"><div class="header-inner">
    <button class="icon-button menu-button" type="button" data-action="menu" aria-label="Открыть меню" aria-expanded="false">${icon('menu')}</button>
    <a class="wordmark" href="#/">ALVERO</a>
    <div class="header-actions"><a class="icon-button search-link" href="#/catalog" aria-label="Открыть каталог">${icon('search')}</a><a class="icon-button bag-link" href="#/cart" aria-label="Корзина">${icon('bag')}<span class="bag-count" ${cartCount() ? '' : 'hidden'}>${cartCount()}</span></a></div>
  </div><nav class="menu-panel" id="menu-panel" hidden aria-label="Главное меню"><a href="#/">Главная</a><a href="#/catalog">Весь каталог</a>${categories.map((category) => `<a href="#/catalog/${category.id}">${category.label}</a>`).join('')}</nav></header>`;
}

function bottomNav(page) {
  const links = [['home', '#/', 'Главная', 'home'], ['catalog', '#/catalog', 'Каталог', 'grid'], ['cart', '#/cart', 'Корзина', 'bag']];
  return `<nav class="bottom-nav" aria-label="Разделы магазина">${links.map(([id, href, label, glyph]) => `<a class="${page === id ? 'active' : ''}" href="${href}" ${page === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>`;
}

function shell(page, body) {
  return `${header(page)}<main id="content">${body}</main>${bottomNav(page)}<footer class="site-footer"><span>ALVERO MAN</span><span>Демонстрационный каталог — данные уточняются</span></footer>`;
}

function card(product) {
  return `<a class="product-card" href="#/product/${product.id}"><span class="product-image"><img src="${imageUrl(product)}" alt="${product.name}, ${product.color}" loading="lazy" /></span><span class="product-kicker">${categories.find((category) => category.id === product.category).label}</span><strong>${product.name}</strong><b>${money(product.price)}</b></a>`;
}

function home() {
  const rackProducts = products.filter((product) => product.rail);
  return shell('home', `<section class="home-hero" data-enter><div class="hero-copy container"><p class="eyebrow">НОВАЯ КОЛЛЕКЦИЯ / ALVERO MAN</p><h1>Гардероб, который<br />хочется рассмотреть</h1><p>Мужская одежда на каждый день. Выберите вещь на рейле.</p></div>
    <div class="rack-wrap"><div class="rack-line" aria-hidden="true"></div><div class="rack" tabindex="0" aria-label="Вешалка с товарами. Прокручивайте в стороны">${rackProducts.map((product) => `<a class="rack-item" href="#/product/${product.id}" data-product="${product.id}" aria-label="${product.name}, ${money(product.price)}"><img src="${imageUrl(product)}" alt="" draggable="false" /><span class="rack-item-name">${product.name}</span></a>`).join('')}</div></div>
    <div class="rack-controls container"><div class="rack-current"><span class="rack-index">01 / ${String(rackProducts.length).padStart(2, '0')}</span><strong>${rackProducts[0].name}</strong><span>${money(rackProducts[0].price)}</span></div><div class="rack-buttons"><button type="button" data-rack-dir="-1" aria-label="Предыдущий товар">←</button><button type="button" data-rack-dir="1" aria-label="Следующий товар">→</button></div></div>
    <a class="primary-button hero-action" href="#/catalog">Исследовать коллекцию ${icon('arrow')}</a></section>
    <section class="featured container"><div class="section-heading"><div><p class="eyebrow">АЛВЕРО / ВЫБОР СЕЗОНА</p><h2>Вещи в центре внимания</h2></div><a class="text-link" href="#/catalog">Смотреть всё ${icon('arrow')}</a></div><div class="product-grid">${[products[5], products[6], products[0], products[3]].map(card).join('')}</div></section>`);
}

function catalog(categoryId = '') {
  const active = categories.some((category) => category.id === categoryId) ? categoryId : '';
  const list = active ? products.filter((product) => product.category === active) : products;
  return shell('catalog', `<section class="catalog-page container"><p class="eyebrow">ALVERO MAN / КОЛЛЕКЦИЯ</p><h1>Каталог</h1><p class="page-intro">Продуманный гардероб. Без лишнего.</p><div class="category-list" aria-label="Категории"><a class="chip ${active ? '' : 'selected'}" href="#/catalog">Все</a>${categories.map((category) => `<a class="chip ${active === category.id ? 'selected' : ''}" href="#/catalog/${category.id}">${category.label}</a>`).join('')}</div><div class="catalog-meta"><span>${list.length} моделей</span><span>Демонстрационная коллекция</span></div><div class="product-grid">${list.map(card).join('')}</div></section>`);
}

function productPage(id) {
  const product = productById(id);
  if (!product) return shell('', `<section class="container not-found"><h1>Товар не найден</h1><a class="primary-button" href="#/catalog">Вернуться в каталог ${icon('arrow')}</a></section>`);
  return shell('catalog', `<section class="detail-page"><a class="back-link container" href="#/catalog">← Назад в каталог</a><div class="detail-layout"><div class="detail-image"><img src="${imageUrl(product)}" alt="${product.name}, цвет ${product.color}" /></div><div class="detail-content"><p class="eyebrow">ALVERO MAN / ${categories.find((category) => category.id === product.category).label}</p><h1>${product.name}</h1><p class="detail-price">${money(product.price)}</p><p class="detail-description">${product.description}</p><p class="detail-label">Цвет: ${product.color}</p><fieldset class="size-options"><legend>Размер</legend>${product.sizes.map((size, index) => `<label><input type="radio" name="size" value="${size}" ${index === 0 ? 'checked' : ''} /><span>${size}</span></label>`).join('')}</fieldset><button type="button" class="primary-button add-button" data-add="${product.id}">Добавить в корзину ${icon('arrow')}</button><p class="detail-note">Товар и цена указаны для демонстрации.</p></div></div></section>`);
}

function cartPage() {
  const items = readCart().map((entry) => ({ ...entry, product: productById(entry.id) })).filter((entry) => entry.product);
  const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  return shell('cart', `<section class="cart-page container"><p class="eyebrow">ALVERO MAN / ЗАКАЗ</p><h1>Корзина</h1><p class="page-intro">${items.length ? `${cartCount()} вещей в вашем заказе` : 'Пока здесь пусто'}</p>${items.length ? `<div class="cart-layout"><div class="cart-items">${items.map(({ product, size, quantity }) => `<article class="cart-item"><a href="#/product/${product.id}"><img src="${imageUrl(product)}" alt="${product.name}" /></a><div class="cart-item-info"><a href="#/product/${product.id}"><strong>${product.name}</strong></a><span>${product.color} · ${size}</span><div class="quantity"><button type="button" data-quantity="-1" data-id="${product.id}" data-size="${size}" aria-label="Уменьшить количество ${product.name}">−</button><span>${quantity}</span><button type="button" data-quantity="1" data-id="${product.id}" data-size="${size}" aria-label="Увеличить количество ${product.name}">+</button></div></div><b>${money(product.price * quantity)}</b></article>`).join('')}</div><div class="cart-summary"><div><span>Доставка</span><span>Уточняется при заказе</span></div><div class="total"><strong>Итого</strong><strong>${money(total)}</strong></div><button class="primary-button checkout-button" type="button" disabled title="Оформление появится после подключения backend">Оформление скоро появится ${icon('arrow')}</button><p>Приём заказов через сайт будет доступен после подключения backend.</p></div></div>` : `<a class="primary-button empty-action" href="#/catalog">Перейти в каталог ${icon('arrow')}</a>`}</section>`);
}

function syncBadge() {
  document.querySelectorAll('.bag-count').forEach((badge) => {
    badge.textContent = cartCount();
    badge.hidden = cartCount() === 0;
  });
}

function setupRack() {
  const rack = document.querySelector('.rack');
  if (!rack) return;
  const items = [...rack.querySelectorAll('.rack-item')];
  const update = () => {
    const center = rack.getBoundingClientRect().left + rack.clientWidth / 2;
    const index = items.reduce((best, item, i) => Math.abs(item.getBoundingClientRect().left + item.clientWidth / 2 - center) < Math.abs(items[best].getBoundingClientRect().left + items[best].clientWidth / 2 - center) ? i : best, 0);
    items.forEach((item, i) => item.classList.toggle('is-current', i === index));
    const product = productById(items[index].dataset.product);
    document.querySelector('.rack-index').textContent = `${String(index + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
    document.querySelector('.rack-current strong').textContent = product.name;
    document.querySelector('.rack-current > span:last-child').textContent = money(product.price);
  };
  rack.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  rack.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    rack.scrollLeft += event.deltaY;
  }, { passive: false });
  rack.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      rack.scrollBy({ left: event.key === 'ArrowRight' ? 200 : -200, behavior: 'smooth' });
    }
  });
  document.querySelectorAll('[data-rack-dir]').forEach((button) => button.addEventListener('click', () => rack.scrollBy({ left: Number(button.dataset.rackDir) * 200, behavior: 'smooth' })));
  update();
}

function render() {
  const { page, detail } = route();
  app.innerHTML = page === 'catalog' ? catalog(detail) : page === 'product' ? productPage(detail) : page === 'cart' ? cartPage() : home();
  document.title = `${page === 'catalog' ? 'Каталог' : page === 'product' ? productById(detail)?.name || 'Товар' : page === 'cart' ? 'Корзина' : 'Главная'} — ALVERO MAN`;
  const menu = document.querySelector('.menu-button');
  menu.addEventListener('click', () => {
    const panel = document.querySelector('#menu-panel');
    panel.hidden = !panel.hidden;
    menu.setAttribute('aria-expanded', String(!panel.hidden));
    menu.setAttribute('aria-label', panel.hidden ? 'Открыть меню' : 'Закрыть меню');
  });
  document.querySelectorAll('[data-add]').forEach((button) => button.addEventListener('click', () => {
    const product = productById(button.dataset.add);
    const size = document.querySelector('input[name="size"]:checked')?.value;
    if (!product || !size) return;
    addToCart(product, size);
    button.innerHTML = `Добавлено в корзину ${icon('bag')}`;
    syncBadge();
  }));
  document.querySelectorAll('[data-quantity]').forEach((button) => button.addEventListener('click', () => {
    changeQuantity(button.dataset.id, button.dataset.size, Number(button.dataset.quantity));
    render();
  }));
  setupRack();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
window.addEventListener('cartchange', syncBadge);
render();
