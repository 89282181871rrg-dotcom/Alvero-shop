import { imageSizes } from './image-sizes.js';

export const categories = [
  { id: 'outerwear', label: 'Верхняя одежда' },
  { id: 'tops', label: 'Поло и футболки' },
  { id: 'jeans', label: 'Джинсы' },
  { id: 'shoes', label: 'Обувь' },
];

// Размеры одежды и джинсов — временная сетка, уточнить по наличию.
const CLOTHING_SIZES = ['S', 'M', 'L', 'XL'];
const JEANS_SIZES = ['30', '32', '34', '36'];
// Обувь: размерный ряд 39–44 указан на фото магазина.
const SHOE_SIZES = ['39', '40', '41', '42', '43', '44'];

// Ассортимент собран по фото магазина. price: null — цена ещё не подтверждена,
// на витрине показывается «Цена по запросу». Составы тканей не указаны намеренно.
export const products = [
  { id: 'jacket-navy-puffer', category: 'outerwear', name: 'Стёганый бомбер тёмно-синий', price: null, image: 'jacket-navy-puffer.webp', color: 'Тёмно-синий', sizes: CLOTHING_SIZES, description: 'Стёганый бомбер на пуговицах с трикотажным воротником-стойкой, манжетами и двумя карманами с клапанами.' },
  { id: 'jacket-brown-puffer', category: 'outerwear', name: 'Стёганая куртка шоколадная', price: null, image: 'jacket-brown-puffer.webp', color: 'Шоколадный', sizes: CLOTHING_SIZES, description: 'Стёганая куртка с высоким воротником-стойкой, застёжкой на молнию и пуговицы и карманами с трикотажной отделкой.' },
  { id: 'jacket-taupe-bomber', category: 'outerwear', name: 'Бомбер меланжевый', price: null, image: 'jacket-taupe-bomber.webp', color: 'Серо-бежевый меланж', sizes: CLOTHING_SIZES, description: 'Бомбер с воротником-стойкой, двусторонней молнией и контрастными трикотажными манжетами и поясом.' },
  { id: 'jacket-grey-hooded', category: 'outerwear', name: 'Стёганая куртка с капюшоном', price: null, image: 'jacket-grey-hooded.webp', color: 'Серый', sizes: CLOTHING_SIZES, description: 'Стёганая куртка с капюшоном, застёжкой на молнию и карманами на молнии.' },
  { id: 'jacket-navy-cable', category: 'outerwear', name: 'Кардиган с косами на молнии', price: null, image: 'jacket-navy-cable.webp', color: 'Тёмно-синий', sizes: CLOTHING_SIZES, description: 'Вязаный кардиган с узором «косы», воротником-стойкой, молнией и планкой на пуговицах с коричневой отделкой.' },
  { id: 'polo-black-zip', category: 'tops', name: 'Поло на молнии чёрное', price: null, image: 'polo-black-zip.webp', color: 'Чёрный', sizes: CLOTHING_SIZES, description: 'Трикотажное поло с короткой молнией и белым кантом на воротнике и рукавах.' },
  { id: 'polo-navy-buttons', category: 'tops', name: 'Поло трикотажное тёмно-синее', price: null, image: 'polo-navy-buttons.webp', color: 'Тёмно-синий', sizes: CLOTHING_SIZES, description: 'Трикотажное поло на трёх пуговицах с манжетами и поясом в резинку.' },
  { id: 'tee-burgundy-notch', category: 'tops', name: 'Футболка бордовая с вырезом', price: null, image: 'tee-burgundy-notch.webp', color: 'Бордовый', sizes: CLOTHING_SIZES, description: 'Трикотажная футболка со светлым воротом с небольшим вырезом и кантом на рукавах.' },
  { id: 'tee-burgundy-white-collar', category: 'tops', name: 'Футболка бордовая с белым воротом', price: null, image: 'tee-burgundy-white-collar.webp', color: 'Бордовый', sizes: CLOTHING_SIZES, description: 'Трикотажная футболка с белым воротом и белой полосой на рукавах.' },
  { id: 'tee-navy-ribbed', category: 'tops', name: 'Джемпер в рубчик тёмно-синий', price: null, image: 'tee-navy-ribbed.webp', color: 'Тёмно-синий', sizes: CLOTHING_SIZES, description: 'Джемпер с коротким рукавом в рубчик, с воротником-стойкой и полосатыми манжетами.' },
  { id: 'tee-oxblood-ribbed', category: 'tops', name: 'Джемпер в рубчик винный', price: null, image: 'tee-oxblood-ribbed.webp', color: 'Винный', sizes: CLOTHING_SIZES, description: 'Джемпер с коротким рукавом в рубчик, с воротником-стойкой и полосатыми манжетами.' },
  { id: 'jeans-blue', category: 'jeans', name: 'Джинсы синие', price: null, image: 'jeans-blue.webp', color: 'Синий', sizes: JEANS_SIZES, description: 'Прямые синие джинсы с декоративной строчкой на задних карманах и светло-коричневой нашивкой на поясе.' },
  { id: 'jeans-grey-blue', category: 'jeans', name: 'Джинсы серо-синие', price: null, image: 'jeans-grey-blue.webp', color: 'Серо-синий', sizes: JEANS_SIZES, description: 'Прямые джинсы серо-синего оттенка с серой нашивкой на поясе.' },
  { id: 'jeans-indigo-pinstripe', category: 'jeans', name: 'Джинсы индиго в полоску', price: null, image: 'jeans-indigo-pinstripe.webp', color: 'Индиго', sizes: JEANS_SIZES, description: 'Прямые тёмные джинсы в тонкую полоску с контрастной строчкой.' },
  { id: 'jeans-dark-navy', category: 'jeans', name: 'Джинсы тёмно-синие', price: null, image: 'jeans-dark-navy.webp', color: 'Тёмно-синий', sizes: JEANS_SIZES, description: 'Прямые тёмно-синие джинсы с синей нашивкой на поясе.' },
  { id: 'shoe-taupe-penny', category: 'shoes', name: 'Лоферы бежевые', price: null, image: 'shoe-taupe-penny.webp', color: 'Серо-бежевый', sizes: SHOE_SIZES, description: 'Пенни-лоферы с контрастной строчкой на белой подошве.' },
  { id: 'shoe-navy-woven', category: 'shoes', name: 'Лоферы плетёные тёмно-синие', price: null, image: 'shoe-navy-woven.webp', color: 'Тёмно-синий', sizes: SHOE_SIZES, description: 'Лоферы с плетёной фактурой на бежевой подошве.' },
  { id: 'shoe-black-penny', category: 'shoes', name: 'Лоферы чёрные', price: null, image: 'shoe-black-penny.webp', color: 'Чёрный', sizes: SHOE_SIZES, description: 'Пенни-лоферы с фактурной поверхностью на чёрной подошве.' },
  { id: 'shoe-black-mule', category: 'shoes', name: 'Мюли чёрные', price: null, image: 'shoe-black-mule.webp', color: 'Чёрный', sizes: SHOE_SIZES, description: 'Мюли с открытой пяткой на светлой подошве.' },
  { id: 'shoe-grey-leather-sneaker', category: 'shoes', name: 'Кеды серые', price: null, image: 'shoe-grey-leather-sneaker.webp', color: 'Серый', sizes: SHOE_SIZES, description: 'Кеды на шнуровке с коричневой подошвой и бежевым задником.' },
  { id: 'shoe-slate-suede-sneaker', category: 'shoes', name: 'Кеды графитовые', price: null, image: 'shoe-slate-suede-sneaker.webp', color: 'Графитовый', sizes: SHOE_SIZES, description: 'Кеды на шнуровке с коричневой подошвой и белым задником.' },
  { id: 'shoe-navy-knit-sneaker', category: 'shoes', name: 'Кроссовки вязаные тёмно-синие', price: null, image: 'shoe-navy-knit-sneaker.webp', color: 'Тёмно-синий', sizes: SHOE_SIZES, description: 'Лёгкие кроссовки с вязаным верхом на серой подошве.' },
  { id: 'shoe-beige-knit-sneaker', category: 'shoes', name: 'Кроссовки вязаные бежевые', price: null, image: 'shoe-beige-knit-sneaker.webp', color: 'Бежевый', sizes: SHOE_SIZES, description: 'Лёгкие кроссовки с вязаным верхом на белой подошве.' },
  { id: 'shoe-black-knit-sneaker', category: 'shoes', name: 'Кроссовки вязаные чёрные', price: null, image: 'shoe-black-knit-sneaker.webp', color: 'Чёрный', sizes: SHOE_SIZES, description: 'Лёгкие кроссовки с вязаным верхом на белой подошве.' },
];

export const productById = (id) => products.find((product) => product.id === id);

// Вещи на рейле главной — в порядке развески.
export const railProducts = ['jacket-brown-puffer', 'tee-burgundy-notch', 'jacket-navy-puffer', 'jeans-blue', 'polo-black-zip', 'shoe-taupe-penny', 'jacket-taupe-bomber', 'tee-navy-ribbed', 'jeans-indigo-pinstripe', 'shoe-navy-knit-sneaker'].map(productById);
export const featuredProducts = ['jacket-navy-cable', 'polo-navy-buttons', 'jeans-grey-blue', 'shoe-black-penny'].map(productById);

export const money = (value) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;
export const priceLabel = (product) => (product.price === null ? 'Цена по запросу' : money(product.price));
export const imageUrl = (product) => `./assets/images/${product.image}`;
export const imageSize = (product) => imageSizes[product.image] || [];
