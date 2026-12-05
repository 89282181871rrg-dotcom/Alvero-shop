export const categories = [
  { id: 'outerwear', label: 'Верхняя одежда' },
  { id: 'shirts', label: 'Рубашки' },
  { id: 'trousers', label: 'Брюки' },
];

// Демонстрационные позиции. Заменить подтверждённым ассортиментом перед запуском продаж.
export const products = [
  { id: 'brown-coat', category: 'outerwear', name: 'Пальто прямого кроя', price: 12900, image: 'brown-coat-cutout.png', rail: true, color: 'Коричневый', sizes: ['M', 'L', 'XL'], description: 'Прямой силуэт и спокойный коричневый оттенок для прохладных дней.' },
  { id: 'navy-jacket', category: 'outerwear', name: 'Куртка тёмно-синяя', price: 8900, image: 'navy-jacket-cutout.png', rail: true, color: 'Тёмно-синий', sizes: ['S', 'M', 'L', 'XL'], description: 'Лаконичная куртка для повседневных сочетаний.' },
  { id: 'ivory-trench', category: 'outerwear', name: 'Тренч молочный', price: 14900, image: 'ivory-trench.png', rail: false, color: 'Молочный', sizes: ['M', 'L', 'XL'], description: 'Лёгкий верхний слой в светлом оттенке.' },
  { id: 'ivory-shirt', category: 'shirts', name: 'Рубашка из хлопка', price: 4500, image: 'ivory-shirt-cutout.png', rail: true, color: 'Молочный', sizes: ['S', 'M', 'L', 'XL'], description: 'Свободная рубашка в тёплом светлом цвете.' },
  { id: 'sage-shirt', category: 'shirts', name: 'Рубашка шалфейная', price: 4700, image: 'sage-shirt-cutout.png', rail: true, color: 'Шалфейный', sizes: ['S', 'M', 'L'], description: 'Спокойный цвет и мягкий повседневный силуэт.' },
  { id: 'navy-overshirt', category: 'shirts', name: 'Структурная рубашка', price: 4900, image: 'navy-overshirt.png', rail: false, color: 'Тёмно-синий', sizes: ['S', 'M', 'L', 'XL'], description: 'Плотная рубашка, которую можно носить как верхний слой.' },
  { id: 'brown-trousers', category: 'trousers', name: 'Брюки прямого кроя', price: 5600, image: 'brown-trousers.png', rail: false, color: 'Какао', sizes: ['30', '32', '34', '36'], description: 'Прямые брюки с мягкой посадкой.' },
  { id: 'dark-trousers', category: 'trousers', name: 'Брюки тёмные', price: 5900, image: 'ivory-overshirt-look.png', rail: false, color: 'Графит', sizes: ['30', '32', '34', '36'], description: 'Универсальная тёмная пара на каждый день.' },
];

export const productById = (id) => products.find((product) => product.id === id);
export const money = (value) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;
export const imageUrl = (product) => `./assets/images/${product.image}`;
