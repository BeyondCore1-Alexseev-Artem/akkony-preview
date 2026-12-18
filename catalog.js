export const categories = [
  { id: 'electronics', name: 'Электроника', icon: 'headphones', color: 'purple' },
  { id: 'clothes', name: 'Одежда', icon: 'shirt', color: 'mauve' },
  { id: 'shoes', name: 'Обувь', icon: 'shoe', color: 'aqua' },
  { id: 'accessories', name: 'Аксессуары', icon: 'bag', color: 'blue' },
  { id: 'home', name: 'Дом', icon: 'lamp', color: 'orange' },
  { id: 'sport', name: 'Спорт', icon: 'activity', color: 'mint' }
];

const coverDetails = {
  sneakers: ['Flux Runner', 'Сетчатый верх', 'Чёрный / фиолетовый'],
  headphones: ['Pulse One', 'Bluetooth · USB‑C', 'Графит'],
  jacket: ['Tech Shell', 'Плотная ткань', 'Чёрный'],
  watch: ['Shift S2', 'Режимы тренировок', 'Чёрный'],
  backpack: ['Orbit 22', '22 л · отсек для ноутбука', 'Чёрный'],
  lamp: ['Halo Mini', 'Регулировка яркости', 'Графит'],
  bottle: ['Stride', '600 мл · сталь', 'Сиреневый'],
  runner: ['Coast Runner', 'Гибкая подошва', 'Бежевый'],
  mouse: ['Vector', 'Беспроводная', 'Чёрный']
};

export const stock = [
  [1, 'Кроссовки Flux Runner', 'AKKONY Studio', 'shoes', 'sneakers', 6490, 8990, 18, 'Лёгкие кроссовки с сетчатым верхом и упругой подошвой для ежедневных прогулок. Чёрный и фиолетовый с лаймовым акцентом.', '37,38,39,40,41,42,43,44'],
  [2, 'Наушники Pulse One', 'NOISE LAB', 'electronics', 'headphones', 4590, 5990, 24, 'Беспроводные полноразмерные наушники с мягкими амбушюрами, складной конструкцией и зарядкой USB‑C.', ''],
  [3, 'Куртка Tech Shell', 'FORM DISTRICT', 'clothes', 'jacket', 5890, 7990, 13, 'Городская куртка из плотной ткани с капюшоном, регулируемой посадкой и карманами на молнии.', 'XS,S,M,L,XL'],
  [4, 'Смарт-часы Shift S2', 'NOISE LAB', 'electronics', 'watch', 3990, 4990, 20, 'Часы с сенсорным экраном, тренировочными режимами и уведомлениями со смартфона.', ''],
  [5, 'Городской рюкзак Orbit 22', 'FORM DISTRICT', 'accessories', 'backpack', 3490, 4490, 12, 'Рюкзак на 22 литра с отделением для ноутбука, скрытым карманом и регулируемыми лямками.', ''],
  [6, 'Лампа Halo Mini', 'FORM DISTRICT', 'home', 'lamp', 2790, 3290, 18, 'Компактная настольная лампа с рассеянным светом и регулировкой яркости.', ''],
  [7, 'Термобутылка Stride 600 мл', 'AKKONY Studio', 'sport', 'bottle', 1590, 1890, 31, 'Термобутылка из нержавеющей стали с герметичной крышкой. Объём 600 мл.', ''],
  [8, 'Кроссовки Coast Runner', 'AKKONY Studio', 'shoes', 'runner', 5390, 6490, 14, 'Бежевые кроссовки с текстильным верхом и цепкой гибкой подошвой.', '36,37,38,39,40,41,42'],
  [9, 'Мышь Vector Wireless', 'NOISE LAB', 'electronics', 'mouse', 2190, 2790, 26, 'Беспроводная мышь с регулируемой чувствительностью и компактным USB-приёмником.', '']
].map(([id,name,seller,category,asset,price,old,qty,description,sizes]) => ({
  id: String(id), name, seller, category, image: 'assets/' + asset + '.webp', price, old, qty, description,
  sizes: sizes ? sizes.split(',') : [], published: true,
  cover: { image: 'assets/' + asset + '-cover.webp', title: coverDetails[asset][0], feature: coverDetails[asset][1] },
  color: coverDetails[asset][2]
}));

stock.unshift({
  id: 'super-kofta',
  name: 'Супер кофта',
  seller: 'AKKONY',
  category: 'clothes',
  image: 'assets/seller-products/super-kofta.webp',
  price: 3467,
  qty: 0,
  description: 'Серое худи с рисунком скелета. Наличие и размеры уточняются.',
  sizes: [],
  published: true
});
