import { downloadProductBackup, readProductBackup } from './product-transfer.js';
import { categories, stock } from './catalog.js?v=restored-1';
import { assortment } from './assortment.js';
import { renderSellerVerification, submitSellerVerification } from './seller-verification.js';
import { icon } from './icons.js';
import { compressPhoto, localPhotos, restoreGalleries, saveGallery, deleteGallery } from './media.js?v=transfer-1';
import { safe as escape, ratingMarkup, reviewScore, refreshReviewSummaries, loadReviewBoard, attachReviewActions } from './reviews.js';

const key = 'akkony-market-v1';
const initial = {
  profile: { name: '', email: '', phone: '', city: '', address: '', theme: 'akkony', deliveryMethod: 'pickup', addresses: [], defaultAddressId: '', notices: true, promos: false },
  store: { name: 'Мой магазин', markup: 25, rounding: 1 },
  balance: 0, ledger: [], orders: [], cart: [], favorites: [], products: [], stockRemaining: {}
};
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key)) || {};
    const profile = { ...initial.profile, ...saved.profile };
    if (profile.theme === 'cyberpunk') profile.theme = 'akkony';
    return { ...structuredClone(initial), ...saved, profile, store: { ...initial.store, ...saved.store } };
  } catch {
    return structuredClone(initial);
  }
}
let data = load();
const root = document.querySelector('#content');
const dialog = document.querySelector('#dialog');
const mediaTheme = matchMedia('(prefers-color-scheme: light)');
const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const money = value => rubles.format(value);
const date = value => new Date(value).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const label = id => categories.find(c => c.id === id)?.name || 'Другие товары';
const themes = [
  ['light','Светлая','sun','#ffffff'],
  ['dark','Тёмная','moon','#131529'],
  ['akkony','AKKONY','bolt','#7e36e3'],
  ['system','Как на устройстве','sliders','']
];
let homeTab = 'all';
let catalogLimit = 24;
let orderBy = 'default';
let heroSlide = 0;
let toastTimer;
let dialogFocus;
let checkoutShipping = data.profile.deliveryMethod;
let checkoutSelection = null;
let resumeCheckout = null;
let renderedRoute = { view:'home', value:'' };
let productReturn = { view:'catalog', value:'', scroll:0 };
const views = new Set(['home','catalog','favorites','cart','profile','wallet','orders','seller','product']);
const orderLabels = { new: 'Оформлен', shipping: 'В пути', complete: 'Получен', cancelled: 'Отменён' };
const routes = {
  home:['Главная','home'], catalog:['Каталог','grid'], favorites:['Избранное','heart'], cart:['Корзина','cart'],
  profile:['Профиль','user'], wallet:['Кошелёк','wallet'], orders:['Заказы','box'], seller:['Продавцам','store']
};
function current() {
  const [id, ...rest] = (location.hash.slice(1) || 'home').split('/');
  let value = '';
  try { value = decodeURIComponent(rest.join('/')); } catch {}
  return { view: views.has(id) ? id : 'home', value };
}
function go(view, value = '') {
  const target = '#' + view + (value ? '/' + encodeURIComponent(value) : '');
  if (location.hash === target) render();
  else location.hash = target;
}
function persist(change) {
  const next = load();
  const result = change(next);
  if (typeof result === 'string') {
    throw new Error(result);
  }
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    throw new Error('В браузере закончилось место. Уменьшите размер или количество загруженных фотографий.');
  }
  data = next;
}
function commit(change) {
  try { persist(change); return true; }
  catch (error) { notify(error.message); return false; }
}
function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}
function applyTheme() {
  const theme = data.profile.theme === 'system' ? (mediaTheme.matches ? 'light' : 'dark') : data.profile.theme;
  const palette = themes.find(([id]) => id === theme && id !== 'system') ?? themes[2];
  document.documentElement.dataset.theme = palette[0];
  document.querySelector('meta[name=theme-color]').content = palette[3];
}
function priceFor(product, state = data) {
  if (!product.custom) return product.price;
  if (product.retail != null) return product.retail;
  const step = state.store.rounding;
  return Math.ceil((product.cost * (100 + (product.markup ?? state.store.markup))) / (100 * step)) * step;
}
function products(state = data) {
  return [
    ...state.products.map(product => {
      const [image,...photos] = localPhotos(product);
      return { ...product, image, photos, custom:true, seller:state.store.name, price:priceFor({...product,custom:true},state) };
    }),
    ...stock.concat(assortment).map(product => ({ ...product, qty: state.stockRemaining[product.id] ?? product.qty }))
  ];
}
const getProduct = (id, state = data) => products(state).find(item => item.id === id);
const cartCount = () => data.cart.reduce((sum, item) => sum + item.qty, 0);
const logo = '<a class="logo" href="#home" aria-label="AKKONY, главная"><img src="assets/akkony.svg" alt="" width="31" height="31">AKKONY</a>';
const catHref = id => '#catalog/' + encodeURIComponent(id);
const button = (text, action, theme = 'ghost', args = '') => `<button type="button" class="btn ${theme}" data-action="${action}" ${args}>${text}</button>`;
function nav(id, view) {
  const [name, glyph] = routes[id];
  const count = id === 'cart' ? cartCount() : 0;
  return `<a class="nav-action ${view === id ? 'active' : ''}" href="#${id}" ${view === id ? 'aria-current="page"' : ''}><span class="nav-icon">${icon(glyph,21)}${count ? `<span class="counter">${count > 99 ? '99+' : count}</span>` : ''}</span>${name}</a>`;
}
function themeButton() {
  const [,name,glyph] = themes.find(([id]) => id === data.profile.theme) ?? themes[2];
  return `<button type="button" class="top-action" data-action="theme" aria-haspopup="dialog" aria-label="Сменить тему" title="Тема: ${name}">${icon(glyph,18)}</button>`;
}
function themeChoices() {
  return `<div class="row theme-choices" role="group" aria-label="Тема оформления">
    ${themes.map(([id,name,glyph]) => `<button type="button" class="chip" data-action="set-theme" data-id="${id}" aria-pressed="${data.profile.theme === id}">${icon(glyph,17)} ${name}</button>`).join('')}
  </div>`;
}
function header(view, value) {
  const query = view === 'catalog' && value.startsWith('q:') ? value.slice(2) : '';
  document.querySelector('#header').innerHTML = `<div class="wrap">
    <div class="topline">
      <div><button type="button" data-action="location" class="top-action city" aria-label="${escape(data.profile.city ? 'Город: ' + data.profile.city : 'Выбрать город')}">${icon('pin',15)}<span>${escape(data.profile.city || 'Город')}</span>${icon('chevron',13)}</button></div>
      <div><a class="top-action top-secondary" href="#seller">${icon('store',15)} Продавцам</a><a class="top-action top-secondary" href="#wallet">${icon('wallet',15)} ${money(data.balance)}</a>${themeButton()}</div>
    </div>
    <div class="toolbar">${logo}<a class="btn primary catalog-toggle" href="#catalog">${icon('grid',19)} Каталог</a>
      <form class="search" data-form="search" role="search">${icon('search',20)}<input type="search" name="query" aria-label="Поиск товаров" placeholder="Искать на AKKONY" value="${escape(query)}" maxlength="100"><button class="btn primary small" type="submit">Найти</button></form>
      <nav class="desk-actions" aria-label="Личный кабинет">${['profile','orders','favorites','cart'].map(id => nav(id, view)).join('')}</nav>
    </div>
    <nav class="quick-nav" aria-label="Категории"><a class="flash" href="#catalog/sale">${icon('bolt',15)} Скидки</a>${categories.map(c => `<a href="${catHref(c.id)}">${c.name}</a>`).join('')}</nav>
  </div>`;
  document.querySelector('#mobile').innerHTML = ['home','catalog','wallet','favorites','cart','profile'].map(id => nav(id, view)).join('');
}
function footer() {
  document.querySelector('#footer').innerHTML = `<div class="wrap footbar">${logo}<div class="foot-links"><a href="#catalog">Каталог</a><a href="#orders">Заказы</a><a href="#profile">Настройки</a><a href="#seller">Кабинет продавца</a></div><span class="dim">Демо-версия AKKONY</span></div>`;
}
const slides = [
  { kicker:'AKKONY ДРОП', headline:'НОВЫЙ', accent:'ИМПУЛЬС', body:'Кроссовки, техника и вещи для города.', action:'Смотреть подборку', target:'drop', asset:'hero.webp', mobile:'hero-mobile.webp' },
  { kicker:'ПОДБОРКА', headline:'ПОЛНЫЙ', accent:'ЗВУК', body:'Наушники, аксессуары и гаджеты на каждый день.', action:'Смотреть электронику', target:'electronics', asset:'headphones.webp' },
  { kicker:'ВЫГОДНЫЕ ПОКУПКИ', headline:'ЛУЧШИЕ', accent:'ЦЕНЫ', body:'Товары со скидками в одной подборке.', action:'Открыть скидки', target:'sale', asset:'backpack.webp' }
];
function hero() {
  const s = slides[heroSlide];
  return `<section class="hero ${heroSlide ? 'hero-alt' : ''}" aria-label="Подборки AKKONY">
    <picture class="hero-image">${s.mobile ? `<source srcset="assets/${s.mobile}" media="(max-width:620px)">` : ''}<img src="assets/${s.asset}" alt="" fetchpriority="high"></picture>
    <div class="hero-copy"><span class="hero-label">${s.kicker}</span><h1>${s.headline}<span>${s.accent}</span></h1><p>${s.body}</p><a class="btn accent-button" href="${catHref(s.target)}">${s.action}</a></div>
    <div class="hero-dots" role="group" aria-label="Выбрать подборку">${slides.map((slide,i) => `<button type="button" data-action="slide" data-id="${i}" aria-label="${slide.kicker}" aria-pressed="${heroSlide === i}"></button>`).join('')}</div>
  </section>`;
}
function categoryTiles(active) {
  const tiles = [{ id:'', name:'Все товары', cover:'assets/akkony.svg' }, ...categories.map(c => ({
    ...c, cover:assortment.find(p => p.category === c.id).image
  }))];
  return `<nav class="categories" aria-label="Категории товаров">${tiles.map(c => `<a class="category ${c.id === active ? 'current' : ''}" href="${c.id ? catHref(c.id) : '#catalog'}" ${c.id === active ? 'aria-current="page"' : ''}>
    <span class="category-art ${c.id ? '' : 'category-brand'}"><img src="${c.cover}" alt="" loading="lazy"></span><span>${c.name}</span>
  </a>`).join('')}</nav>`;
}
function image(product, lazy = true, alt = product.name) {
  return product.image ? `<img src="${escape(product.image)}" alt="${escape(alt)}" ${lazy ? 'loading="lazy"' : ''}>` : `<span class="image-fallback">${icon('image',38)}</span>`;
}
const isFav = id => data.favorites.includes(id);
const productHref = id => '#product/' + encodeURIComponent(id);
const discountFor = product => product.old > product.price ? Math.round((1 - product.price / product.old) * 100) : 0;
function favoriteButton(product, className = 'favorite') {
  const active = isFav(product.id);
  return `<button type="button" class="${className}" data-action="favorite" data-id="${product.id}" aria-pressed="${active}" aria-label="${active ? 'Убрать из избранного' : 'В избранное'}">${icon('heart',20)}</button>`;
}
function galleryFrames(product) {
  return [
    ...(product.cover ? [product.cover] : []),
    { image:product.image },
    ...(product.photos ?? []).map(image => ({image}))
  ].filter(frame => frame.image);
}
function gallery(product, detailed = false) {
  const frames = galleryFrames(product);
  const items = frames.length ? frames : [{}];
  return `<div class="merch-gallery ${detailed ? 'gallery-detail' : ''} ${!frames.length ? 'no-photo' : ''}" data-gallery>
    <div class="gallery-track" data-gallery-track>
      ${items.map((frame,index) => {
        const alt = index === 0 ? product.name : `${product.name}, фото ${index + 1}`;
        const controls = detailed ? `type="button" data-action="zoom" data-id="${product.id}" data-index="${index}" aria-label="Увеличить фото ${index + 1}"` : `href="${productHref(product.id)}" aria-label="${escape(alt)}"`;
        const tag = detailed ? 'button' : 'a';
        const copy = frame.title ? `<span class="poster-copy" aria-hidden="true"><span class="poster-category">${label(product.category)}</span><strong>${escape(frame.title)}</strong></span><span class="poster-feature" aria-hidden="true">${escape(frame.feature)}</span>` : '';
        return `<${tag} class="gallery-frame ${frame.title ? 'poster' : ''}" ${controls} ${detailed && !frame.image ? 'disabled' : ''}>
          ${image({image:frame.image,name:product.name}, !detailed || index > 0, alt)}${copy}
          ${detailed && frame.image ? `<span class="zoom-mark">${icon('expand',18)}</span>` : ''}
        </${tag}>`;
      }).join('')}
    </div>
    ${items.length > 1 ? `<div class="${detailed ? 'gallery-thumbs' : 'gallery-dots'}" role="group" aria-label="Листать фото">
      ${items.map((frame,index) => `<button type="button" data-action="gallery-photo" data-index="${index}" aria-label="Фото ${index + 1} из ${items.length}" aria-pressed="${index === 0}">${detailed ? image({image:frame.image},true,'') : ''}</button>`).join('')}
    </div>` : ''}
    ${!detailed ? favoriteButton(product) : ''}
  </div>`;
}
function cards(items) {
  return `<div class="grid">${items.map(p => {
    const discount = discountFor(p);
    return `<article class="card">
      ${gallery(p)}
      <div class="card-copy">
        <div class="price-line"><strong class="price">${money(p.price)}</strong>${discount ? `<s class="old">${money(p.old)}</s><span class="price-discount">−${discount}%</span>` : ''}</div>
        <a class="card-name" href="${productHref(p.id)}">${escape(p.name)}</a>
        <div class="card-meta" data-rating-id="${p.id}">${ratingMarkup(p.id)}</div>
        <button type="button" class="btn card-cta" data-action="${p.sizes.length ? 'open-product' : 'add'}" data-id="${p.id}" ${p.qty < 1 ? 'disabled' : ''}>${p.qty < 1 ? 'Нет в наличии' : icon('cart',16) + (p.sizes.length ? 'Выбрать размер' : 'В корзину')}</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}
function empty(glyph, title, detail, action = true) {
  return `<div class="panel empty">${icon(glyph,32)}<strong>${title}</strong><p class="muted">${detail}</p>${action ? '<a href="#catalog" class="btn primary small">В каталог</a>' : ''}</div>`;
}
function sorts() {
  return `<label class="sort"><select class="field" id="sort" aria-label="Сортировка"><option value="default">По популярности</option><option value="cheap">Сначала дешевле</option><option value="expensive">Сначала дороже</option><option value="rating">По рейтингу</option></select></label>`;
}
function selectItems(items) {
  if (orderBy === 'cheap') return items.toSorted((a,b) => a.price - b.price);
  if (orderBy === 'expensive') return items.toSorted((a,b) => b.price - a.price);
  if (orderBy === 'rating') return items.toSorted((a,b) => reviewScore(b.id) - reviewScore(a.id));
  return items;
}
function catalogCards(items) {
  return cards(items.slice(0,catalogLimit)) + (items.length > catalogLimit
    ? `<div class="catalog-more"><span class="dim">Показано ${catalogLimit} из ${items.length}</span>${button('Показать ещё товары','catalog-more')}</div>` : '');
}
function home() {
  const items = products().filter(p => p.published && (homeTab === 'all' || (homeTab === 'new' ? p.custom || Number(p.id) >= 92 || ['6','7','9'].includes(p.id) : p.old > p.price)));
  return `${hero()}${categoryTiles()}<section aria-labelledby="feed-title">
    <div class="section-head"><h2 id="feed-title">Популярное</h2><a class="chip" href="#catalog">Весь каталог</a></div>
    <div class="filters">${[['all','Для вас'],['new','Новинки'],['sale','Со скидкой']].map(([id,name]) => `<button type="button" class="chip" data-action="home-tab" data-id="${id}" aria-pressed="${homeTab === id}">${name}</button>`).join('')}</div>
    ${items.length ? catalogCards(items) : empty('box','Подборка пока пуста','Товары появятся здесь после публикации.')}
    </section><div class="sale-banner"><div><strong>Продавайте на AKKONY</strong><p>Публикуйте товары и управляйте ценами из своего кабинета.</p></div><a class="btn accent-button small" href="#seller">Кабинет продавца</a></div>`;
}
function catalog(value) {
  const search = value.startsWith('q:') ? value.slice(2).trim() : '';
  const merchant = value.startsWith('shop:') ? value.slice(5) : '';
  let items = products().filter(p => p.published);
  if (search) {
    const words = search.toLocaleLowerCase('ru').split(/\s+/);
    items = items.filter(p => words.every(word => (p.name + ' ' + p.seller + ' ' + label(p.category) + ' ' + p.description).toLocaleLowerCase('ru').includes(word)));
  } else if (merchant) items = items.filter(p => p.seller === merchant);
  else if (value === 'sale') items = items.filter(p => p.old > p.price);
  else if (value === 'drop') items = items.filter(p => ['shoes','electronics','accessories'].includes(p.category));
  else if (categories.some(c => c.id === value)) items = items.filter(p => p.category === value);
  const title = search ? 'Результаты поиска' : merchant || (value === 'sale' ? 'Скидки' : value === 'drop' ? 'Новый импульс' : categories.find(c => c.id === value)?.name || 'Каталог');
  return `<h1 class="view-title">${escape(title)}</h1>
    ${search || merchant ? '' : categoryTiles(value)}
    <div class="filters catalog-filters"><a class="chip ${value === 'sale' ? 'active' : ''}" href="#catalog/sale">${icon('bolt',15)} Скидки</a>${sorts()}</div>
    ${search ? `<p class="dim" style="margin-bottom:13px">«${escape(search)}» · найдено ${items.length}</p>` : ''}
    ${items.length ? catalogCards(selectItems(items)) : empty('search','Товары не найдены','Попробуйте другой запрос или категорию.')}`;
}
function favorites() {
  const items = products().filter(p => p.published && isFav(p.id));
  return '<h1 class="view-title">Избранное</h1>' + (items.length ? cards(items) : empty('heart','Здесь будут понравившиеся товары','Нажмите на сердечко в карточке, чтобы сохранить товар.'));
}
function lineProduct(line, state) {
  return getProduct(line.id, state);
}
function available(line, state = data) {
  const product = lineProduct(line, state);
  if (!product?.published || (product.sizes.length ? !product.sizes.includes(line.size) : line.size)) return false;
  return product.qty > 0;
}
function cartTotals(state = data, lines = state.cart) {
  return lines.reduce((result, line) => {
    const product = lineProduct(line, state);
    if (!available(line, state)) return result;
    return { count: result.count + line.qty, subtotal: result.subtotal + product.price * line.qty };
  }, { count: 0, subtotal: 0 });
}
const shipCost = (subtotal, type) => type === 'courier' && subtotal < 5000 ? 399 : 0;
function cart() {
  const title = '<h1 class="view-title">Корзина</h1>';
  if (!data.cart.length) return title + empty('cart','Корзина пуста','Добавьте товары из каталога, чтобы оформить заказ.');
  const { count, subtotal } = cartTotals();
  return title + `<div class="split"><section class="panel" aria-label="Товары в корзине">${data.cart.map(line => {
    const p = getProduct(line.id);
    const valid = available(line);
    const total = data.cart.filter(item => item.id === line.id && available(item)).reduce((sum,item) => sum + item.qty,0);
    return `<div class="item-row">
      ${p?.published ? `<a class="item-image" href="#product/${p.id}">${image(p)}</a>` : `<span class="item-image">${image({})}</span>`}
      <div class="stack" style="gap:5px"><span class="item-name">${escape(p?.name || line.name)}</span><span class="dim">${line.size ? 'Размер ' + escape(line.size) + ' · ' : ''}${valid ? escape(p.seller) : 'Товар недоступен'}</span>
        ${valid ? `<div class="row"><div class="qty-control"><button type="button" data-action="quantity" data-id="${line.key}" data-delta="-1" aria-label="Уменьшить количество" ${line.qty <= 1 ? 'disabled' : ''}>${icon('minus',15)}</button><span>${line.qty}</span><button type="button" data-action="quantity" data-id="${line.key}" data-delta="1" aria-label="Увеличить количество" ${total >= p.qty ? 'disabled' : ''}>${icon('plus',15)}</button></div>${total > p.qty ? `<small class="error">В наличии ${p.qty} шт.</small>` : ''}</div>` : ''}
      </div>
      <div class="stack" style="justify-items:end">${valid ? `<strong>${money(p.price * line.qty)}</strong>` : ''}<button type="button" data-action="remove" data-id="${line.key}" class="icon-btn" aria-label="Удалить из корзины">${icon('close',17)}</button></div>
    </div>`;
  }).join('')}</section><aside class="panel summary"><h2>Ваш заказ</h2><dl><div><dt class="muted">Товары · ${count} шт.</dt><dd>${money(subtotal)}</dd></div><div class="total"><dt>Итого за товары</dt><dd>${money(subtotal)}</dd></div></dl>
    ${button('К оформлению','checkout','primary full',count ? '' : 'disabled')}<p class="dim">Стоимость доставки появится при оформлении.</p></aside></div>`;
}
function accountNav(view) {
  return `<nav class="panel account-nav" aria-label="Личный кабинет">${['profile','orders','wallet','favorites','seller'].map(id => {
    const [name,glyph] = routes[id];
    return `<a href="#${id}" class="${id === view ? 'active' : ''}" ${id === view ? 'aria-current="page"' : ''}>${icon(glyph,18)}${id === 'profile' ? 'Настройки' : id === 'seller' ? 'Кабинет продавца' : name}</a>`;
  }).join('')}</nav>`;
}
function account(view, title, body) {
  return `<h1 class="view-title">${title}</h1><div class="account-layout">${accountNav(view)}<div class="stack-lg">${body}</div></div>`;
}
function modalField(label, name, value = '', extra = '') {
  return `<label>${label}<input class="field" name="${name}" value="${escape(value)}" ${extra}></label>`;
}
function profile(value) {
  const p = data.profile;
  if (value === 'addresses') return account('profile','Адресная книга',addressBook());
  return account('profile','Личный кабинет',`<section class="panel stack"><h2 class="panel-title">${icon('user',21)} Настройки профиля</h2>
    <form class="stack" data-form="profile">
      <div class="form-grid">
        ${modalField('Имя','name',p.name,'autocomplete="name" maxlength="70"')}
        ${modalField('Эл. почта','email',p.email,'type="email" autocomplete="email" maxlength="100"')}
        ${modalField('Телефон','phone',p.phone,'type="tel" autocomplete="tel" maxlength="25"')}
        ${modalField('Город','city',p.city,'autocomplete="address-level2" maxlength="60"')}
        <div class="wide">${modalField('Адрес доставки','address',p.address,'autocomplete="street-address" maxlength="150"')}</div>
      </div><div><button class="btn primary" type="submit">Сохранить профиль</button></div>
    </form></section>
    <section class="panel stack"><h2 class="panel-title">${icon('pin',21)} Доставка</h2>
      <p class="dim">Сохраните несколько адресов и выберите основной для заказов курьером.</p>
      <div><a class="btn ghost small" href="#profile/addresses">Адресная книга</a></div>
      <form class="stack" data-form="delivery-preference">
        <label>Способ получения по умолчанию<select name="method"><option value="pickup" ${p.deliveryMethod === 'pickup' ? 'selected' : ''}>Пункт выдачи</option><option value="courier" ${p.deliveryMethod === 'courier' ? 'selected' : ''}>Курьер</option></select></label>
        <div><button class="btn primary small" type="submit">Сохранить доставку</button></div>
      </form>
    </section>
    <section class="panel stack"><h2 class="panel-title">${icon('store',21)} Для продавцов</h2><p class="dim">Подайте заявку на проверку магазина и следите за её статусом.</p><div><a class="btn ghost small" href="#seller/verification">Верификация продавца</a></div></section>
    <section class="panel stack"><h2 class="panel-title">${icon('sun',21)} Оформление</h2><p class="dim">Тема применяется на всех экранах.</p>${themeChoices()}</section>
    <section class="panel stack"><h2 class="panel-title">Уведомления</h2><div class="design-note">Настройки для будущих уведомлений. В демо они сохраняются в браузере.</div>
      <label class="pick setting-row"><input data-setting="notices" type="checkbox" ${p.notices ? 'checked' : ''}>Статусы заказов</label>
      <label class="pick"><input data-setting="promos" type="checkbox" ${p.promos ? 'checked' : ''}>Новости и предложения</label>
    </section>`);
}
function addressBook() {
  const p = data.profile;
  return `<section class="panel stack"><div class="row spread"><a class="btn ghost small" href="#profile">Настройки профиля</a>${button('Добавить адрес','address-edit','primary small')}</div>
    ${p.addresses.length ? p.addresses.map(address => `<article class="review-entry stack">
      <div class="row"><strong>${escape(address.name)}</strong>${p.defaultAddressId === address.id ? '<span class="status good">Основной</span>' : ''}</div>
      <p>${escape(address.city)}, ${escape(address.address)}</p>
      <div class="row">
        ${p.defaultAddressId === address.id ? '' : button('Сделать основным','address-default','ghost small',`data-id="${address.id}"`)}
        ${button('Изменить','address-edit','ghost small',`data-id="${address.id}"`)}
        ${button('Убрать','address-remove','subtle small',`data-id="${address.id}"`)}
      </div>
    </article>`).join('') : '<p class="dim">Сохранённых адресов пока нет.</p>'}
  </section>`;
}
function addressEditor(id) {
  const saved = data.profile.addresses.find(address => address.id === id);
  modal(saved ? 'Изменить адрес' : 'Добавить адрес', `<form class="stack" data-form="address-book" data-id="${saved?.id || ''}">
    ${modalField('Название', 'name', saved?.name, 'required maxlength="40" placeholder="Например, Дом"')}
    ${modalField('Город', 'city', saved?.city || data.profile.city, 'required maxlength="60"')}
    ${modalField('Улица, дом, квартира', 'address', saved?.address, 'required maxlength="150"')}
    <label class="pick"><input type="checkbox" name="main" ${!data.profile.addresses.length || saved?.id === data.profile.defaultAddressId ? 'checked' : ''}>Основной адрес</label>
    ${errorBox}<button class="btn primary" type="submit">Сохранить адрес</button>
  </form>`);
}
function wallet() {
  return account('wallet','Кошелёк AKKONY',`<section class="panel balance stack"><div class="row">${icon('wallet',22)}<b>Демо-баланс</b></div><strong>${money(data.balance)}</strong><p class="muted">Тестовые средства для оформления заказов на витрине.</p><div>${button(icon('plus',18) + ' Пополнить','topup','accent-button')}</div></section>
    <section class="panel stack"><h2 class="panel-title">${icon('history',20)} История операций</h2>
      ${data.ledger.length ? data.ledger.map(item => `<div class="row spread setting-row"><div><strong>${escape(item.label)}</strong><p class="dim">${date(item.at)}</p></div><b style="color:${item.amount > 0 ? 'var(--accent-ink)' : 'var(--text)'}">${item.amount > 0 ? '+' : ''}${money(item.amount)}</b></div>`).join('') : '<p class="dim">Операций пока нет.</p>'}
    </section>`);
}
function orderRow(order, seller = false) {
  const items = seller ? order.items.filter(item => item.custom) : order.items;
  const amount = seller ? items.reduce((sum, item) => sum + item.price * item.qty,0) : order.total;
  return `<article class="order stack"><div class="row spread"><strong>Заказ №${escape(order.number)}</strong><span class="status ${order.status === 'complete' ? 'good' : ''}">${orderLabels[order.status]}</span></div>
    <p class="dim">${date(order.at)} · ${order.shipping === 'pickup' ? 'Самовывоз' : 'Курьер'}${order.city ? ' · ' + escape(order.city) : ''}</p>
    <ul>${items.map(item => `<li>${escape(item.name)}${item.size ? ', ' + escape(item.size) : ''} × ${item.qty}</li>`).join('')}</ul>
    <div class="row spread"><b>${money(amount)}</b><div class="row">
      ${seller && order.status === 'new' ? button('Отметить отправленным','send-order','ghost small',`data-id="${order.id}"`) : ''}
      ${!seller && order.status === 'new' ? button('Отменить заказ','cancel-confirm','subtle small',`data-id="${order.id}"`) : ''}
      ${!seller && order.status === 'shipping' ? button('Подтвердить получение','receive-order','ghost small',`data-id="${order.id}"`) : ''}
      ${!seller ? button('Повторить товары','reorder','ghost small',`data-id="${order.id}"`) : ''}
    </div></div></article>`;
}
function orders() {
  return account('orders','Мои заказы', data.orders.length ? `<section class="panel stack">${data.orders.map(order => orderRow(order)).join('')}</section>` : empty('box','Заказов пока нет','После оформления заказ появится в этом разделе.'));
}
const sectionTab = (name,id,active) => `<a class="chip ${id === active ? 'active' : ''}" href="#seller${id ? '/' + id : ''}">${name}</a>`;
async function importSellerBackup(file) {
  const {store,items} = await readProductBackup(file);
  const known = new Set(load().products.map(product => product.id));
  const candidates = items.filter(({product}) => !known.has(product.id));
  const saved = [];
  let accepted;
  try {
    for (const {product,photos} of candidates) {
      const photoGroup = photos.length ? uid() : undefined;
      if (photoGroup) await saveGallery(photoGroup,photos);
      saved.push({...product,photoGroup,image:'',photos:[]});
    }
    persist(state => {
      const currentIds = new Set(state.products.map(product => product.id));
      accepted = saved.filter(product => !currentIds.has(product.id));
      if (state.products.length === 0 && accepted.length) state.store = store;
      state.products = [...accepted,...state.products];
    });
  } catch (error) {
    await Promise.allSettled(saved.map(product => deleteGallery(product.photoGroup)));
    throw error;
  }
  const acceptedIds = new Set(accepted.map(product => product.id));
  await Promise.allSettled(saved.filter(product => !acceptedIds.has(product.id)).map(product => deleteGallery(product.photoGroup)));
  if (!dialog.open) render();
  notify('Загружено: ' + accepted.length + '. Уже было: ' + (items.length - accepted.length) + '.');
}

function seller(value) {
  const sellerOrders = data.orders.filter(order => order.items.some(item => item.custom));
  const revenue = sellerOrders.filter(order => order.status !== 'cancelled').reduce((total, order) => total + order.items.filter(item => item.custom).reduce((sum,item) => sum + item.qty * item.price, 0), 0);
  let body = '';
  if (value === 'verification' || value === 'review-queue') {
    body = `<section class="panel stack" data-verification-panel="${value}"><h2>Проверка продавца</h2><p class="dim">Загружаем заявки…</p></section>`;
  } else if (value === 'pricing') {
    body = `<section class="panel stack"><h2>Настройки магазина и наценки</h2><p class="dim">Цена на витрине равна закупочной цене с наценкой, округлённой вверх до выбранного шага. Если у товара задана своя наценка, используется она.</p>
      <form class="stack" data-form="seller-settings">
      <div class="form-grid">${modalField('Название магазина','name',data.store.name,'required maxlength="60"')}${modalField('Наценка по умолчанию, %','markup',data.store.markup,'type="number" min="0" max="500" step="1" required')}
      <label>Шаг округления<select name="rounding">${[[1,'До рубля'],[10,'До 10 ₽'],[100,'До 100 ₽']].map(([value,label]) => `<option value="${value}" ${data.store.rounding === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
      <div><button type="submit" class="btn primary">Сохранить правила</button></div></form></section>`;
  } else if (value === 'sales') {
    body = sellerOrders.length ? `<section class="panel stack">${sellerOrders.map(order => orderRow(order,true)).join('')}</section>` : empty('box','У вас пока нет заказов','Здесь появятся заказы с товарами вашего магазина.',false);
  } else {
    body = `<section class="panel stack"><div class="row spread"><h2>Мои товары</h2>${button(icon('plus',17) + ' Добавить товар','new-product','primary small')}</div>
      <div class="row">${button('Выгрузить товары','export-products','ghost small',data.products.length ? '' : 'disabled')}${button('Загрузить товары','import-products','ghost small')}</div>
      <input type="file" accept=".json,application/json" id="product-backup-file" hidden>
      <p class="dim">Файл переносит карточки и фото между браузерами. Карточки с тем же идентификатором сохраняются без изменений.</p>
      ${data.products.length ? data.products.map(product => {
        const p = getProduct(product.id);
        return `<div class="item-row"><span class="item-image">${image(p)}</span><div class="stack" style="gap:4px"><span class="item-name">${escape(p.name)}</span><div class="row"><span class="status ${p.published ? 'good' : ''}">${p.published ? 'На витрине' : 'Черновик'}</span><span class="dim">${p.qty} шт.</span></div><span class="dim">Закупка ${money(p.cost)} · ${p.retail != null ? 'ручная цена' : 'наценка ' + (p.markup ?? data.store.markup) + '%'}</span><strong>Розница ${money(p.price)}</strong></div><div class="stack">${button('Изменить','edit-product','ghost small',`data-id="${p.id}"`)}${button(p.published ? 'Скрыть' : 'Опубликовать','toggle-product','subtle small',`data-id="${p.id}"`)}</div></div>`;
      }).join('') : '<p class="dim">Добавьте первый товар. При публикации он сразу появится в демо-каталоге.</p>'}</section>`;
  }
  return `<h1 class="view-title">Кабинет продавца</h1><div class="stack-lg">
    <div class="metrics"><div class="panel metric"><span class="dim">На витрине</span><strong>${data.products.filter(p => p.published).length}</strong></div><div class="panel metric"><span class="dim">Заказы</span><strong>${sellerOrders.length}</strong></div><div class="panel metric"><span class="dim">Демо-выручка</span><strong>${money(revenue)}</strong></div></div>
    <nav class="seller-tabs" aria-label="Кабинет продавца">${sectionTab('Товары','',value)}${sectionTab('Заказы','sales',value)}${sectionTab('Автонаценка','pricing',value)}${sectionTab('Верификация','verification',value)}</nav>${body}</div>`;
}
const infoTabs = [
  ['description', 'Описание'],
  ['specs', 'Характеристики'],
  ['delivery', 'Доставка и возврат'],
  ['ratings', 'Отзывы']
];
function productInformation(p) {
  const values = [
    ['Категория', label(p.category)],
    ['Продавец', p.seller],
    ...(p.color ? [['Цвет', p.color]] : []),
    ...(p.cover?.feature ? [['Особенности', p.cover.feature]] : []),
    ...(p.sizes.length ? [['Размеры', p.sizes.join(', ')]] : []),
    ['Артикул', p.custom ? p.id.slice(0,8).toUpperCase() : 'AK-' + p.id.padStart(4,'0')]
  ];
  const panels = {
    description: `<p>${escape(p.description || 'Продавец пока не добавил описание.')}</p>`,
    specs: `<dl class="spec-list">${values.map(([k,v]) => `<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>`,
    delivery: `<div class="stack"><div><strong>Самовывоз</strong><p class="muted">Бесплатно в демонстрационном пункте выдачи.</p></div><div><strong>Курьер</strong><p class="muted">399 ₽, а при заказе от 5 000 ₽ — бесплатно. Итог появится при оформлении.</p></div><div><strong>Отмена и возврат средств</strong><p class="muted">Демо-заказ можно отменить до отправки в разделе «Мои заказы». Средства вернутся на демо-кошелёк.</p></div></div>`,
    ratings: `<div class="stack" data-review-board="${p.id}"><p class="dim">Загружаем отзывы…</p></div>`
  };
  return `<section class="panel product-info" id="product-info" aria-label="Информация о товаре">
    <div class="info-tabs" role="tablist" aria-label="О товаре">${infoTabs.map(([id,name],i) => `<button type="button" class="chip" role="tab" id="tab-${id}" data-action="info-tab" data-id="${id}" ${id === 'ratings' ? `data-review-tab="${p.id}"` : ''} aria-controls="info-${id}" aria-selected="${i === 0}" tabindex="${i ? '-1' : '0'}">${name}</button>`).join('')}</div>
    ${infoTabs.map(([id],i) => `<div class="info-content" role="tabpanel" id="info-${id}" aria-labelledby="tab-${id}" tabindex="0" ${i ? 'hidden' : ''}>${panels[id]}</div>`).join('')}
  </section>`;
}
function productDetail(id) {
  const p = getProduct(id);
  if (!p?.published) return `<h1 class="view-title">Карточка товара</h1>${empty('box','Товар недоступен','В каталоге есть другие товары.')}`;
  const discount = discountFor(p);
  const related = products().filter(item => item.published && item.id !== p.id);
  const alternatives = [...related.filter(item => item.category === p.category), ...related.filter(item => item.category !== p.category && item.seller === p.seller)].slice(0,5);
  return `<div class="product-toolbar">
      ${button(icon('back',20) + '<span>Назад</span>','product-back','ghost small','aria-label="Назад к списку товаров"')}
      <a class="detail-taxonomy" href="${catHref(p.category)}">${label(p.category)}</a>
      <span class="product-toolbar-title">${escape(p.name)}</span>
      <div class="product-tools">
        ${button(icon('share',19),'share-product','ghost small',`data-id="${p.id}" aria-label="Поделиться товаром"`)}
        ${favoriteButton(p,'btn ghost small product-heart')}
      </div>
    </div>
    <article class="product-screen">
      <div class="product-visual">${gallery(p,true)}${alternatives.length ? button('Похожие','related','subtle small','data-jump="product-related"') : ''}</div>
      <div class="product-summary">
        <section class="panel product-price-panel">
          <div class="price-line"><strong class="price">${money(p.price)}</strong>${discount ? `<s class="old">${money(p.old)}</s><span class="price-discount">−${discount}%</span>` : ''}</div>
          <div><h1>${escape(p.name)}</h1><p class="dim product-merchant">${escape(p.seller)}</p></div>
          <button type="button" class="card-meta product-rating-link" data-action="info-tab" data-id="ratings" data-jump="product-info" data-rating-id="${p.id}">${ratingMarkup(p.id)}</button>
        </section>
        <form class="product-order-form" data-form="add" data-id="${p.id}" novalidate>
          ${p.color || p.sizes.length ? `<section class="panel product-options" id="product-options">
            ${p.color ? `<div class="product-color"><span class="muted">Цвет</span> <strong>${escape(p.color)}</strong></div>` : ''}
            ${p.sizes.length ? `<fieldset class="size-fieldset"><legend>Выберите размер</legend><div class="size-choices">
              ${p.sizes.map(size => `<label class="size-option"><input type="radio" name="size" value="${escape(size)}" aria-describedby="size-error"><span>${escape(size)}</span></label>`).join('')}
            </div><p class="error" id="size-error" role="status"></p></fieldset>` : ''}
          </section>` : ''}
          <div class="panel product-delivery">
            <div class="row spread"><span class="row">${icon('truck',20)} Самовывоз или курьер</span><strong class="dim">${escape(data.profile.city || 'Выбрать город')}</strong></div>
            <p class="dim">${p.qty ? 'В наличии · ' + p.qty + ' шт.' : 'Нет в наличии'}</p>
          </div>
          <div class="product-buybar">
            <button type="submit" class="btn primary buy-main" ${p.qty ? '' : 'disabled'}>${icon('cart',20)} ${p.qty ? 'В корзину' : 'Нет в наличии'}</button>
            ${p.qty ? '<button type="submit" class="btn ghost buy-now" name="mode" value="instant">Купить сейчас</button>' : ''}
          </div>
          <a class="chip product-cart-link" href="#cart" hidden>Товар добавлен · перейти в корзину</a>
        </form>
      </div>
      <div class="product-more stack-lg">
        ${productInformation(p)}
        <a class="panel merchant-card" href="${catHref('shop:' + p.seller)}"><span class="panel-icon">${icon('store',22)}</span><span><strong>${escape(p.seller)}</strong><small>Товары продавца</small></span></a>
      </div>
    </article>
    ${alternatives.length ? `<section id="product-related" class="product-related"><div class="section-head"><h2>Похожие товары</h2></div>${cards(alternatives)}</section>` : ''}`;
}
function modal(title, body, wide = false) {
  if (!dialog.open) dialogFocus = document.activeElement;
  dialog.classList.toggle('wide',wide);
  dialog.innerHTML = `<div class="modal-head"><h2 id="dialog-title">${title}</h2>${button(icon('close',20),'close','ghost small','aria-label="Закрыть"')}</div>${body}`;
  if (!dialog.open) dialog.showModal();
}
const errorBox = '<p class="error" role="alert" data-error></p>';
function checkForm(form, fn) {
  try {
    fn();
  } catch (error) {
    const target = form.querySelector('[data-error]');
    if (target) target.textContent = error.message;
    else notify(error.message);
  }
}
function modalLocation() {
  modal('Город доставки',`<form class="stack" data-form="location">${modalField('Город','city',data.profile.city,'required maxlength="60" autocomplete="address-level2" list="cities"')}
  <datalist id="cities"><option value="Москва"></option><option value="Санкт-Петербург"></option><option value="Казань"></option><option value="Краснодар"></option><option value="Алушта"></option><option value="Симферополь"></option></datalist>
  ${errorBox}<button type="submit" class="btn primary">Сохранить</button></form>`);
}
function topup() {
  modal('Пополнить кошелёк',`<form class="stack" data-form="topup"><p class="dim">Добавьте тестовые рубли. Банковская карта для этого не нужна.</p>
    <div class="row">${[1000,5000,10000].map(amount => button(money(amount),'topup-amount','ghost small',`data-id="${amount}"`)).join('')}</div>
    ${modalField('Сумма, ₽','amount',5000,'type="number" min="1" max="1000000" step="1" required')}${errorBox}<button type="submit" class="btn primary">Пополнить демо-баланс</button></form>`);
}
function quantitiesValid(state, lines = state.cart) {
  const sums = {};
  for (const line of lines) {
    if (!available(line, state)) return lines === state.cart ? 'Уберите недоступный товар из корзины и попробуйте снова.' : 'Выбранный вариант товара недоступен.';
    sums[line.id] = (sums[line.id] ?? 0) + line.qty;
    if (sums[line.id] > getProduct(line.id,state).qty) return 'Уменьшите количество товара до остатка на складе.';
  }
  return lines.length ? '' : 'Корзина пуста.';
}
function checkout(selection = null, addressForm = null) {
  const saved = data.profile.addresses.find(address => address.id === data.profile.defaultAddressId);
  addressForm ??= saved || data.profile;
  const lines = selection ?? data.cart;
  const failure = quantitiesValid(data,lines);
  if (failure) { notify(failure); return; }
  checkoutSelection = selection;
  const { subtotal } = cartTotals(data,lines);
  modal('Оформление заказа', `<form data-form="checkout" class="stack">
    ${selection ? `<p class="dim">${escape(getProduct(lines[0].id).name)}${lines[0].size ? ' · ' + escape(lines[0].size) : ''}</p>` : ''}
    <label>Способ получения<select name="shipping"><option value="pickup" ${checkoutShipping === 'pickup' ? 'selected' : ''}>Демо-пункт выдачи · бесплатно</option><option value="courier" ${checkoutShipping === 'courier' ? 'selected' : ''}>Демо-доставка курьером</option></select></label>
    ${modalField('Город','city',addressForm.city,'required maxlength="60" autocomplete="address-level2"')}
    <div data-address class="stack">
      ${data.profile.addresses.length ? `<label>Сохранённый адрес<select name="savedAddress"><option value="">Ввести вручную</option>${data.profile.addresses.map(address => `<option value="${address.id}" ${address.id === addressForm.id ? 'selected' : ''}>${escape(address.name)} · ${escape(address.city)}</option>`).join('')}</select></label>` : ''}
      ${modalField('Адрес доставки','address',addressForm.address,'maxlength="150" autocomplete="street-address"')}</div>
    <div class="row spread"><span class="muted">Доставка</span><strong data-shipping></strong></div>
    <div class="row spread"><span class="muted">Демо-кошелёк</span><strong>${money(data.balance)}</strong></div>
    <div class="row spread total"><strong>К оплате</strong><strong data-total>${money(subtotal)}</strong></div>
    ${errorBox}
    <button type="submit" class="btn primary" data-pay>Оплатить демо-кошельком</button>
    ${button('Перейти к пополнению','topup','ghost full','data-fund hidden')}
  </form>`);
  refreshCheckout();
}
function refreshCheckout() {
  const form = dialog.querySelector('[data-form="checkout"]');
  if (!form) return;
  checkoutShipping = form.elements.shipping.value;
  form.querySelector('[data-address]').hidden = checkoutShipping !== 'courier';
  form.elements.address.required = checkoutShipping === 'courier';
  const { subtotal } = cartTotals(data,checkoutSelection ?? data.cart);
  const ship = shipCost(subtotal, checkoutShipping);
  form.querySelector('[data-shipping]').textContent = ship ? money(ship) : 'Бесплатно';
  form.querySelector('[data-total]').textContent = money(subtotal + ship);
  form.querySelector('[data-pay]').disabled = data.balance < subtotal + ship;
  form.querySelector('[data-fund]').hidden = data.balance >= subtotal + ship;
}
function adjustStock(state, productId, variation) {
  const product = getProduct(productId,state);
  if (!product) return;
  if (product.custom) state.products.find(p => p.id === productId).qty += variation;
  else state.stockRemaining[productId] = product.qty + variation;
}
function createOrder(fields) {
  const city = String(fields.get('city')).trim();
  const shipping = fields.get('shipping');
  const address = shipping === 'courier' ? String(fields.get('address')).trim() : '';
  if (!city || (shipping === 'courier' && !address)) throw new Error('Заполните город и адрес доставки.');
  persist(state => {
    const lines = checkoutSelection ?? state.cart;
    const error = quantitiesValid(state,lines);
    if (error) return error;
    const { subtotal } = cartTotals(state,lines);
    const total = subtotal + shipCost(subtotal, shipping);
    if (state.balance < total) return 'Пополните демо-кошелёк, чтобы оплатить заказ.';
    const id = uid();
    const number = String(state.orders.length + 1).padStart(4,'0');
    const at = Date.now();
    const items = lines.map(line => {
      const p = getProduct(line.id,state);
      return { id:p.id, name:p.name, qty:line.qty, size:line.size, price:p.price, custom:!!p.custom };
    });
    for (const item of items) adjustStock(state, item.id, -item.qty);
    state.orders.unshift({id, number, at, status:'new', total, items, shipping, city, address});
    state.ledger.unshift({at, amount:-total, label:'Заказ №' + number});
    state.balance -= total;
    if (!checkoutSelection) state.cart = [];
  });
  checkoutSelection = null;
  dialog.close();
  go('orders');
  notify('Демо-заказ оформлен');
}
function changeOrder(id, status) {
  const from = status === 'complete' ? 'shipping' : 'new';
  if (!commit(state => {
    const order = state.orders.find(item => item.id === id);
    if (order?.status !== from) return 'Статус заказа уже изменился.';
    order.status = status;
    if (status === 'cancelled') {
      state.balance += order.total;
      state.ledger.unshift({at:Date.now(), amount:order.total, label:'Возврат по заказу №' + order.number});
      for (const item of order.items) adjustStock(state, item.id, item.qty);
    }
  })) return;
  if (dialog.open) dialog.close();
  render();
  notify(status === 'cancelled' ? 'Заказ отменён. Баланс восстановлен.' : 'Статус заказа обновлён');
}
function appendToCart(state, id, size, qty) {
  const p = getProduct(id,state);
  if (!p?.published || !p.qty) return 0;
  if (p.sizes.length ? !p.sizes.includes(size) : size) return 0;
  const already = state.cart.filter(line => line.id === id && available(line,state)).reduce((sum,line) => sum + line.qty,0);
  const added = Math.min(qty, Math.max(p.qty - already, 0));
  if (!added) return 0;
  const existing = state.cart.find(line => line.id === id && line.size === size);
  if (existing) existing.qty += added;
  else state.cart.push({ key: uid(), id, qty: added, size, name: p.name });
  return added;
}
function addToCart(id, size = '') {
  if (!commit(state => {
    if (!appendToCart(state,id,size,1)) return 'Этот вариант недоступен или все остатки уже в корзине.';
  })) return;
  updateNav();
  notify('Товар добавлен в корзину');
  return true;
}
function modifyCart(key, delta) {
  if (!commit(state => {
    const line = state.cart.find(line => line.key === key);
    if (!line) return 'Товар уже убран из корзины.';
    if (!delta) { state.cart = state.cart.filter(item => item.key !== key); return; }
    if (!available(line,state)) return 'Товар недоступен.';
    if (delta > 0) {
      if (!appendToCart(state,line.id,line.size,1)) return 'Больше товаров нет в наличии.';
    } else line.qty = Math.max(1,line.qty - 1);
  })) return;
  render();
  document.querySelector(`[data-id="${key}"][data-delta="${delta}"]:not(:disabled)`)?.focus();
}
function reorder(id) {
  let added = 0;
  let amount = 0;
  if (!commit(state => {
    const order = state.orders.find(item => item.id === id);
    if (!order) return 'Заказ не найден.';
    for (const item of order.items) {
      amount += item.qty;
      added += appendToCart(state,item.id,item.size,item.qty);
    }
    if (!added) return 'Товары недоступны или уже в корзине.';
  })) return;
  go('cart');
  notify(added < amount ? 'В корзину добавили доступные товары' : 'Товары добавлены в корзину');
}
const maxProductPhotos = 10;
let photoDraft = null;
function drawProductPhotos(form) {
  const box = form.querySelector('[data-product-photos]');
  const gallery = photoDraft?.items ?? [];
  box.innerHTML = gallery.map((entry,index) => `<div class="gallery-edit-item">
    <img src="${escape(entry.url)}" alt="Фото товара ${index+1}">
    <div class="gallery-edit-tools">
      ${index ? `<button class="btn ghost small" type="button" data-action="make-cover" data-index="${index}" aria-label="Сделать фото ${index+1} обложкой">На обложку</button>` : '<span class="status good">Обложка</span>'}
      <button class="icon-btn" type="button" data-action="remove-gallery-photo" data-index="${index}" aria-label="Убрать фото ${index+1}">${icon('close',17)}</button>
    </div>
  </div>`).join('');
  form.querySelector('[data-photo-count]').textContent = gallery.length + ' из ' + maxProductPhotos;
  form.elements.photo.disabled = gallery.length >= maxProductPhotos;
}
function closePhotoDraft() {
  for (const entry of photoDraft?.items ?? []) if (entry.file) URL.revokeObjectURL(entry.url);
  photoDraft = null;
}
function productEditor(id) {
  const p = id ? data.products.find(item => item.id === id) : null;
  closePhotoDraft();
  photoDraft = {items:p ? localPhotos(p).map(url => ({url})) : [], changed:false};
  modal(p ? 'Изменить товар' : 'Новый товар',`<form class="stack" data-form="product-editor" data-id="${p?.id || ''}">
    <div class="form-grid">
      ${modalField('Название товара','name',p?.name,'required maxlength="80"')}
      <label>Категория<select name="category">${categories.map(c => `<option value="${c.id}" ${p?.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
      ${modalField('Закупочная цена, ₽','cost',p?.cost,'type="number" min="1" max="10000000" step="1" required')}
      <label>Режим розничной цены<select name="priceMode"><option value="auto" ${p?.retail == null ? 'selected' : ''}>Автонаценка</option><option value="manual" ${p?.retail != null ? 'selected' : ''}>Ручная цена</option></select></label>
      ${modalField('Розничная цена, ₽','retail',p?.retail,'type="number" min="1" max="60000000" step="1" placeholder="Из закупочной цены и наценки"')}
      ${modalField('Наценка товара, %','markup',p?.markup ?? '',`type="number" min="0" max="500" step="1" placeholder="Из настроек: ${data.store.markup}%"`)}
      ${modalField('Остаток, шт.','qty',p?.qty ?? 1,'type="number" min="0" max="1000000" step="1" required')}
      ${modalField('Размеры через запятую','sizes',p?.sizes.join(', '),'maxlength="160" placeholder="Например, S, M, L"')}
      <label class="wide">Описание<textarea class="field" name="description" maxlength="1600">${escape(p?.description)}</textarea></label>
    </div>
    <div class="stack">
      <div class="row spread"><strong>Галерея товара</strong><span class="status" data-photo-count></span></div>
      <div class="gallery-edit-grid" data-product-photos></div>
      <label>Добавить фотографии<input class="field" type="file" name="photo" multiple accept="image/*"></label>
      <p class="dim">До 10 фото. Первое появится на обложке. Фотографии можно добавлять по частям.</p>
    </div>
    <div class="row spread total"><span>Цена на витрине</span><strong class="price" data-price>—</strong></div>
    ${errorBox}
    <div class="row"><button name="mode" value="publish" type="submit" class="btn primary">${p?.published ? 'Сохранить на витрине' : 'Опубликовать'}</button><button name="mode" value="draft" type="submit" class="btn ghost">Сохранить черновик</button></div>
  </form>`,true);
  drawProductPhotos(dialog.querySelector('[data-form="product-editor"]'));
  previewPrice();
}
function previewPrice() {
  const form = dialog.querySelector('[data-form="product-editor"]');
  if (!form) return;
  const {cost, markup, retail, priceMode} = form.elements;
  const manual = priceMode.value === 'manual';
  retail.disabled = !manual;
  retail.required = manual;
  markup.disabled = manual;
  const valid = manual ? retail.validity.valid && +retail.value > 0 : cost.validity.valid && +cost.value > 0 && markup.validity.valid;
  form.querySelector('[data-price]').textContent = valid ? money(priceFor({
    custom:true, cost:+cost.value, markup:markup.value === '' ? null : +markup.value, retail:manual ? +retail.value : null
  })) : '—';
}
async function saveProduct(form, fields, publish) {
  const errorBox = form.querySelector('[data-error]');
  const buttons = [...form.querySelectorAll('button[type=submit]')];
  for (const button of buttons) button.disabled = true;
  errorBox.textContent = '';
  let newGroup;
  let previousGroup;
  const draft = photoDraft;
  try {
    const name = String(fields.get('name')).trim();
    if (!name) throw new Error('Введите название товара.');
    if (draft?.changed && draft.items.length) {
      const photos = [];
      for (const item of draft.items) {
        photos.push(item.file ? await compressPhoto(item.file) : await (await fetch(item.url)).blob());
      }
      if (!form.isConnected) return;
      newGroup = uid();
      await saveGallery(newGroup,photos);
    }
    if (!form.isConnected) {
      await deleteGallery(newGroup);
      return;
    }
    persist(state => {
      const id = form.dataset.id || uid();
      const existing = state.products.find(p => p.id === id);
      previousGroup = existing?.photoGroup;
      const sizes = [...new Set(String(fields.get('sizes')).split(',').map(s => s.trim()).filter(Boolean))];
      const manual = fields.get('priceMode') === 'manual';
      const markup = form.elements.markup.value;
      const p = {id, name, category:fields.get('category'), cost:Number(fields.get('cost')),
        retail:manual ? Number(fields.get('retail')) : null,
        markup:markup === '' ? null : Number(markup), qty:Number(fields.get('qty')),
        photoGroup:draft?.changed ? newGroup : previousGroup,
        image:draft?.changed ? '' : existing?.image || '',
        photos:draft?.changed ? [] : existing?.photos ?? [], sizes,
        description:String(fields.get('description')).trim(), published:publish};
      state.products = [p, ...state.products.filter(product => product.id !== id)];
    });
  } catch (error) {
    await deleteGallery(newGroup).catch(console.error);
    errorBox.textContent = error.message;
    return;
  } finally {
    for (const button of buttons) button.disabled = false;
  }
  if (draft?.changed && previousGroup) deleteGallery(previousGroup).catch(console.error);
  dialog.close();
  go('seller');
  notify(publish ? 'Товар опубликован на витрине' : 'Черновик сохранён');
}
function updateNav() {
  const view = current().view;
  document.querySelector('.desk-actions').innerHTML = ['profile','orders','favorites','cart'].map(id => nav(id,view)).join('');
  document.querySelector('#mobile').innerHTML = ['home','catalog','wallet','favorites','cart','profile'].map(id => nav(id,view)).join('');
}
function setTheme(theme) {
  if (!themes.some(([id]) => id === theme)) return;
  if (!commit(state => { state.profile.theme = theme; })) return;
  syncThemeControls();
  return true;
}
function syncThemeControls() {
  applyTheme();
  const control = document.querySelector('[data-action="theme"]');
  if (control) {
    const focused = document.activeElement === control;
    const restoreFocus = dialogFocus === control;
    control.outerHTML = themeButton();
    const replacement = document.querySelector('[data-action="theme"]');
    if (restoreFocus) dialogFocus = replacement;
    if (focused) replacement.focus({preventScroll:true});
  }
  for (const button of document.querySelectorAll('[data-action="set-theme"]')) {
    button.setAttribute('aria-pressed',String(button.dataset.id === data.profile.theme));
  }
}
function setInfoTab(id, jump = false) {
  const section = root.querySelector('#product-info');
  if (!section) return;
  for (const tab of section.querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.id === id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    if (selected) {
      tab.focus({ preventScroll:true });
      if (jump) section.scrollIntoView({ block:'start' });
      const strip = tab.parentElement;
      const offset = tab.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
      if (offset < strip.scrollLeft || offset + tab.offsetWidth > strip.scrollLeft + strip.clientWidth) {
        strip.scrollTo({ left: Math.max(0,offset - 8) });
      }
    }
  }
}
function selectPhoto(control) {
  const track = control.closest('[data-gallery]').querySelector('[data-gallery-track]');
  track.scrollTo({
    left: Number(control.dataset.index) * track.clientWidth,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}
root.addEventListener('scroll', event => {
  const track = event.target;
  if (!track.matches?.('[data-gallery-track]') || !track.clientWidth) return;
  const index = Math.round(track.scrollLeft / track.clientWidth);
  for (const dot of track.parentElement.querySelectorAll('[data-action="gallery-photo"]')) {
    dot.setAttribute('aria-pressed',String(Number(dot.dataset.index) === index));
  }
}, true);
root.addEventListener('keydown', event => {
  const tab = event.target.closest('[role="tab"][data-action="info-tab"]');
  if (!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  const siblings = [...tab.parentElement.querySelectorAll('[role="tab"]')];
  let index = siblings.indexOf(tab);
  if (event.key === 'Home') index = 0;
  else if (event.key === 'End') index = siblings.length - 1;
  else index = (index + (event.key === 'ArrowRight' ? 1 : -1) + siblings.length) % siblings.length;
  event.preventDefault();
  setInfoTab(siblings[index].dataset.id);
});
async function shareProduct(id) {
  const url = new URL(productHref(id),location.href).href;
  try {
    if (navigator.share) await navigator.share({ title:getProduct(id)?.name || 'AKKONY', url });
    else {
      await navigator.clipboard.writeText(url);
      notify('Ссылка скопирована');
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    modal('Ссылка на товар', `<label class="stack">Скопируйте ссылку<input class="field" readonly value="${escape(url)}"></label>`);
    dialog.querySelector('input').select();
  }
}
function render() {
  applyTheme();
  const {view,value} = current();
  renderedRoute = {view,value};
  document.body.dataset.view = view;
  header(view,value);
  const screens = {home,catalog,favorites,cart,profile,wallet,orders,seller,product:productDetail};
  root.innerHTML = screens[view](value);
  if (view === 'catalog') root.querySelector('#sort').value = orderBy;
  if (view === 'product') loadReviewBoard(root,value);
  if (view === 'seller') renderSellerVerification(root,data.store.name);
  document.title = view === 'home' ? 'AKKONY — маркетплейс' : `AKKONY — ${view === 'product' ? getProduct(value)?.name || 'Товар' : routes[view][0]}`;
}
document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action,id,delta } = control.dataset;
  switch (action) {
    case 'theme': modal('Тема оформления', themeChoices()); break;
    case 'set-theme':
      if (setTheme(id) && dialog.contains(control)) dialog.close();
      break;
    case 'close': dialog.close(); break;
    case 'location': modalLocation(); break;
    case 'reload-verification': renderSellerVerification(root,data.store.name); break;
    case 'export-products':
      control.disabled = true;
      downloadProductBackup(load()).catch(error => notify(error.message)).finally(() => { control.disabled = false; });
      break;
    case 'import-products': root.querySelector('#product-backup-file')?.click(); break;
    case 'address-edit': addressEditor(id); break;
    case 'address-default':
    case 'address-remove':
      if (commit(state => {
        if (action === 'address-default') state.profile.defaultAddressId = id;
        else {
          state.profile.addresses = state.profile.addresses.filter(address => address.id !== id);
          if (state.profile.defaultAddressId === id) state.profile.defaultAddressId = state.profile.addresses[0]?.id || '';
        }
      })) render();
      break;
    case 'topup': {
      const form = dialog.querySelector('[data-form="checkout"]');
      resumeCheckout = form ? { selection:checkoutSelection, city:form.elements.city.value, address:form.elements.address.value } : null;
      topup();
      break;
    }
    case 'topup-amount': dialog.querySelector('[name=amount]').value = id; break;
    case 'checkout': checkout(); break;
    case 'slide':
      heroSlide = Number(id);
      root.querySelector('.hero').outerHTML = hero();
      root.querySelector(`[data-action="slide"][data-id="${id}"]`).focus({preventScroll:true});
      break;
    case 'catalog-more': {
      const start = catalogLimit;
      catalogLimit += 24;
      const route = current();
      root.innerHTML = route.view === 'home' ? home() : catalog(route.value);
      if (route.view === 'catalog') root.querySelector('#sort').value = orderBy;
      root.querySelectorAll('.card')[start]?.querySelector('.gallery-frame')?.focus({preventScroll:true});
      break;
    }
    case 'home-tab':
      catalogLimit = 24;
      homeTab = id;
      root.innerHTML = home();
      root.querySelector(`[data-action="home-tab"][data-id="${id}"]`).focus({preventScroll:true});
      break;
    case 'open-product': go('product',id); break;
    case 'product-back': go(productReturn.view, productReturn.value); break;
    case 'gallery-photo': selectPhoto(control); break;
    case 'info-tab': setInfoTab(id,Boolean(control.dataset.jump)); break;
    case 'related': root.querySelector('#product-related')?.scrollIntoView({ block:'start' }); break;
    case 'share-product': shareProduct(id); break;
    case 'zoom': {
      const product = getProduct(id);
      const frame = product && galleryFrames(product)[Number(control.dataset.index)];
      if (frame) modal(escape(product.name), `<div class="zoom-photo">${image({image:frame.image,name:product.name},false)}</div>`,true);
      break;
    }
    case 'favorite': {
      if (!commit(state => {
        if (state.favorites.includes(id)) state.favorites = state.favorites.filter(item => item !== id);
        else state.favorites.push(id);
      })) break;
      const active = isFav(id);
      if (current().view === 'favorites' && !active) root.innerHTML = favorites();
      else for (const button of root.querySelectorAll(`[data-action="favorite"][data-id="${id}"]`)) {
        button.setAttribute('aria-pressed',String(active));
        button.setAttribute('aria-label',active ? 'Убрать из избранного' : 'В избранное');
      }
      notify(active ? 'Добавлено в избранное' : 'Убрано из избранного');
      break;
    }
    case 'add': addToCart(id); break;
    case 'quantity': modifyCart(id,Number(delta)); break;
    case 'remove': modifyCart(id,0); break;
    case 'new-product': productEditor(); break;
    case 'edit-product': productEditor(id); break;
    case 'remove-gallery-photo':
    case 'make-cover': {
      const index = Number(control.dataset.index);
      const [entry] = photoDraft.items.splice(index,1);
      if (action === 'make-cover') photoDraft.items.unshift(entry);
      else if (entry.file) URL.revokeObjectURL(entry.url);
      photoDraft.changed = true;
      drawProductPhotos(control.closest('form'));
      break;
    }
    case 'toggle-product':
      if (commit(state => {
        const product = state.products.find(item => item.id === id);
        if (!product) return 'Товар не найден.';
        product.published = !product.published;
      })) {
        render();
        notify(getProduct(id).published ? 'Товар опубликован на витрине' : 'Товар скрыт с витрины');
      }
      break;
    case 'cancel-confirm':
      modal('Отменить заказ?',`<div class="stack"><p>Средства вернутся на демо-кошелёк.</p><div class="row">${button('Отменить заказ','cancel-order','primary',`data-id="${id}"`)}${button('Оставить заказ','close','ghost')}</div></div>`);
      break;
    case 'cancel-order': changeOrder(id,'cancelled'); break;
    case 'send-order': changeOrder(id,'shipping'); break;
    case 'receive-order': changeOrder(id,'complete'); break;
    case 'reorder': reorder(id); break;
  }
});
document.addEventListener('submit', event => {
  const form = event.target;
  if (form.dataset.sellerVerification) {
    event.preventDefault();
    submitSellerVerification(form,event.submitter,root,data.store.name);
    return;
  }
  const type = form.dataset.form;
  if (!type) return;
  event.preventDefault();
  const fields = new FormData(form);
  if (type === 'product-editor') {
    saveProduct(form,fields,event.submitter?.value !== 'draft');
    return;
  }
  checkForm(form, () => {
    switch (type) {
      case 'search': {
        const query = fields.get('query').trim();
        orderBy = 'default';
        go('catalog',query ? 'q:' + query : '');
        break;
      }
      case 'add': {
        const product = getProduct(form.dataset.id);
        const size = String(fields.get('size') || '');
        if (product?.sizes.length && !size) {
          form.querySelector('#size-error').textContent = 'Выберите размер перед покупкой.';
          form.querySelector('#product-options').scrollIntoView({ block:'center' });
          form.querySelector('[name="size"]').focus({ preventScroll:true });
          break;
        }
        if (event.submitter?.value === 'instant') checkout([{ id:form.dataset.id, size, qty:1 }]);
        else if (addToCart(form.dataset.id,size)) form.querySelector('.product-cart-link').hidden = false;
        break;
      }
      case 'address-book': {
        const name = fields.get('name').trim();
        const city = fields.get('city').trim();
        const address = fields.get('address').trim();
        if (!name || !city || !address) throw new Error('Заполните все поля адреса.');
        persist(state => {
          const id = form.dataset.id || uid();
          const book = state.profile.addresses;
          if (!form.dataset.id && book.length >= 20) return 'Можно сохранить до 20 адресов.';
          state.profile.addresses = book.some(entry => entry.id === id)
            ? book.map(entry => entry.id === id ? {id,name,city,address} : entry)
            : [...book,{id,name,city,address}];
          if (fields.has('main') || !state.profile.defaultAddressId) state.profile.defaultAddressId = id;
        });
        dialog.close();
        render();
        notify('Адрес сохранён');
        break;
      }
      case 'delivery-preference': {
        const method = fields.get('method');
        if (commit(state => { state.profile.deliveryMethod = method; })) {
          checkoutShipping = method;
          notify('Способ доставки сохранён');
        }
        break;
      }
      case 'profile':
        persist(state => {
          for (const name of ['name','email','phone','city','address']) state.profile[name] = fields.get(name).trim();
        });
        header('profile','');
        notify('Профиль сохранён');
        break;
      case 'location': {
        const city = fields.get('city').trim();
        if (!city) throw new Error('Введите город.');
        persist(state => { state.profile.city = city; });
        dialog.close();
        header(current().view,current().value);
        notify('Город сохранён');
        break;
      }
      case 'topup': {
        const amount = Number(fields.get('amount'));
        if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) throw new Error('Введите сумму от 1 до 1 000 000 ₽.');
        persist(state => {
          state.balance += amount;
          state.ledger.unshift({at:Date.now(), amount, label:'Пополнение демо-баланса'});
        });
        if (resumeCheckout) {
          const previous = resumeCheckout;
          resumeCheckout = null;
          header(current().view,current().value);
          checkout(previous.selection,previous);
        } else {
          dialog.close();
          render();
        }
        notify('Демо-кошелёк пополнен');
        break;
      }
      case 'checkout': createOrder(fields); break;
      case 'seller-settings': {
        const name = fields.get('name').trim();
        if (!name) throw new Error('Введите название магазина.');
        persist(state => { state.store = { name, markup:Number(fields.get('markup')), rounding:Number(fields.get('rounding')) }; });
        render();
        notify('Правила наценки сохранены. Цены обновлены.');
        break;
      }
    }
  });
});
root.addEventListener('change', event => {
  const element = event.target;
  if (element.id === 'product-backup-file') {
    const file = element.files[0];
    element.value = '';
    if (file) importSellerBackup(file).catch(error => notify(error.message));
    return;
  }
  if (element.name === 'size') root.querySelector('#size-error').textContent = '';
  if (element.id === 'sort') {
    orderBy = element.value;
    catalogLimit = 24;
    root.innerHTML = catalog(current().value);
    const select = root.querySelector('#sort');
    select.value = orderBy;
    select.focus({preventScroll:true});
  }
  const setting = element.dataset.setting;
  if (['notices','promos'].includes(setting)) {
    if (commit(state => { state.profile[setting] = element.checked; })) notify('Настройка сохранена');
    else element.checked = !element.checked;
  }
});
dialog.addEventListener('input', event => {
  if (event.target.name === 'shipping') refreshCheckout();
  if (event.target.name === 'savedAddress') {
    const address = data.profile.addresses.find(item => item.id === event.target.value);
    if (address) {
      event.target.form.elements.city.value = address.city;
      event.target.form.elements.address.value = address.address;
    }
  }
  if (['cost','markup','retail','priceMode'].includes(event.target.name)) previewPrice();
});
dialog.addEventListener('change', event => {
  const input = event.target;
  const form = input.closest('[data-form="product-editor"]');
  if (!form || input.name !== 'photo' || !photoDraft) return;
  const files = [...input.files];
  input.value = '';
  if (!files.length) return;
  const error = form.querySelector('[data-error]');
  if (files.length + photoDraft.items.length > maxProductPhotos) {
    error.textContent = 'Галерея вмещает до 10 фото. Уберите лишние или выберите меньше файлов.';
    return;
  }
  if (files.some(file => file.size > 12_000_000)) {
    error.textContent = 'Размер одного фото должен быть до 12 МБ.';
    return;
  }
  error.textContent = '';
  photoDraft.items.push(...files.map(file => ({file,url:URL.createObjectURL(file)})));
  photoDraft.changed = true;
  drawProductPhotos(form);
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  closePhotoDraft();
  if (dialogFocus?.isConnected) dialogFocus.focus({preventScroll:true});
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#content') { root.focus({preventScroll:true}); return; }
  if (dialog.open) dialog.close();
  const next = current();
  const from = renderedRoute;
  if (next.view === 'product' && ['home','catalog','favorites'].includes(from.view)) {
    productReturn = { ...from, scroll:window.scrollY };
  }
  const returning = from.view === 'product' && next.view === productReturn.view && next.value === productReturn.value;
  if (!returning && ['home','catalog'].includes(next.view)) catalogLimit = 24;
  render();
  window.scrollTo(0,returning ? productReturn.scroll : 0);
  root.focus({preventScroll:true});
});
window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  data = load();
  restoreGalleries(data.products).then(changed => { if (changed && !dialog.open) render(); }).catch(console.error);
  if (!dialog.open && !root.contains(document.activeElement)) render();
  else {
    syncThemeControls();
    updateNav();
  }
});
mediaTheme.addEventListener('change', () => { if (data.profile.theme === 'system') syncThemeControls(); });
attachReviewActions({root,dialog,modal,notify});
footer();
render();
refreshReviewSummaries();
restoreGalleries(data.products).then(changed => { if (changed && !dialog.open) render(); }).catch(error => notify(error.message));
document.querySelector('#splash').addEventListener('animationend', event => { if (event.target.id === 'splash') event.target.remove(); });
