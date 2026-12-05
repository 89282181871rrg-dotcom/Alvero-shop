import { products, productById } from '../data/products.js';
import { lookSize } from '../data/look-size.js';
import { turntable } from '../data/look-frames.js';

// Слоты образа снизу вверх: джинсы и обувь под верхом, куртка сверху.
export const LOOK_SLOTS = [
  { id: 'jeans', label: 'Джинсы', category: 'jeans', required: true },
  { id: 'shoes', label: 'Обувь', category: 'shoes', required: true },
  { id: 'tops', label: 'Верх', category: 'tops', required: true },
  { id: 'outerwear', label: 'Куртка', category: 'outerwear', required: false },
];

export const lookUrl = (id) => `./assets/look/${id}.webp`;
export const mannequinUrl = () => lookUrl('mannequin');
export { lookSize, turntable };

// Кадр съёмки по кругу: assets/look/360/<id>/00.webp, 01.webp…
export const turnUrl = (id, index) => `./assets/look/360/${id}/${String(index).padStart(2, '0')}.webp`;

/** Режим вращения для набора вещей: настоящие кадры есть, только если они есть у всех слоёв. */
export function turnMode(look, { demo = false } = {}) {
  const ready = new Set(turntable.items);
  const ids = ['mannequin', ...Object.values(look).filter(Boolean)];
  if (turntable.frames > 1 && ids.every((id) => ready.has(id))) return 'frames';
  return demo ? 'demo' : 'tilt';
}

// Основной цвет вещи для подбора сочетаний. Оттенки собраны по фото магазина.
const TONE = {
  'jacket-navy-puffer': 'navy',
  'jacket-brown-puffer': 'brown',
  'jacket-taupe-bomber': 'taupe',
  'jacket-grey-hooded': 'grey',
  'jacket-navy-cable': 'navy',
  'polo-black-zip': 'black',
  'polo-navy-buttons': 'navy',
  'tee-burgundy-notch': 'burgundy',
  'tee-burgundy-white-collar': 'burgundy',
  'tee-navy-ribbed': 'navy',
  'tee-oxblood-ribbed': 'oxblood',
  'jeans-blue': 'denim',
  'jeans-grey-blue': 'slate',
  'jeans-indigo-pinstripe': 'indigo',
  'jeans-dark-navy': 'navy',
  'shoe-taupe-penny': 'taupe',
  'shoe-navy-woven': 'navy',
  'shoe-black-penny': 'black',
  'shoe-black-mule': 'black',
  'shoe-grey-leather-sneaker': 'grey',
  'shoe-slate-suede-sneaker': 'slate',
  'shoe-navy-knit-sneaker': 'navy',
  'shoe-beige-knit-sneaker': 'beige',
  'shoe-black-knit-sneaker': 'black',
};

// Насколько два цвета дружат. 1 — хорошо, 0.5 — нормально, 0 — лучше не вместе.
const PAIR = {
  navy: { navy: 0.85, black: 1, brown: 0.75, taupe: 0.9, grey: 0.95, burgundy: 0.85, oxblood: 0.8, denim: 1, slate: 0.95, indigo: 0.9, beige: 0.95 },
  black: { navy: 1, black: 0.9, brown: 0.7, taupe: 0.85, grey: 1, burgundy: 0.9, oxblood: 0.85, denim: 1, slate: 1, indigo: 0.95, beige: 0.9 },
  brown: { navy: 0.75, black: 0.7, brown: 0.7, taupe: 0.95, grey: 0.8, burgundy: 0.85, oxblood: 0.9, denim: 0.95, slate: 0.85, indigo: 0.8, beige: 1 },
  taupe: { navy: 0.9, black: 0.85, brown: 0.95, taupe: 0.8, grey: 0.95, burgundy: 0.75, oxblood: 0.8, denim: 1, slate: 0.95, indigo: 0.85, beige: 1 },
  grey: { navy: 0.95, black: 1, brown: 0.8, taupe: 0.95, grey: 0.85, burgundy: 0.85, oxblood: 0.8, denim: 1, slate: 1, indigo: 0.9, beige: 0.95 },
  burgundy: { navy: 0.85, black: 0.9, brown: 0.85, taupe: 0.75, grey: 0.85, burgundy: 0.55, oxblood: 0.5, denim: 1, slate: 0.85, indigo: 0.9, beige: 0.9 },
  oxblood: { navy: 0.8, black: 0.85, brown: 0.9, taupe: 0.8, grey: 0.8, burgundy: 0.5, oxblood: 0.55, denim: 0.95, slate: 0.85, indigo: 0.85, beige: 0.9 },
  denim: { navy: 1, black: 1, brown: 0.95, taupe: 1, grey: 1, burgundy: 1, oxblood: 0.95, denim: 0.4, slate: 0.55, indigo: 0.5, beige: 1 },
  slate: { navy: 0.95, black: 1, brown: 0.85, taupe: 0.95, grey: 1, burgundy: 0.85, oxblood: 0.85, denim: 0.55, slate: 0.45, indigo: 0.55, beige: 0.95 },
  indigo: { navy: 0.9, black: 0.95, brown: 0.8, taupe: 0.85, grey: 0.9, burgundy: 0.9, oxblood: 0.85, denim: 0.5, slate: 0.55, indigo: 0.4, beige: 0.95 },
  beige: { navy: 0.95, black: 0.9, brown: 1, taupe: 1, grey: 0.95, burgundy: 0.9, oxblood: 0.9, denim: 1, slate: 0.95, indigo: 0.95, beige: 0.7 },
};

export const toneOf = (product) => TONE[product?.id] || 'grey';

export const pairScore = (a, b) => {
  if (!a || !b) return 1;
  return PAIR[a]?.[b] ?? 0.55;
};

export const productsForSlot = (slotId) => {
  const slot = LOOK_SLOTS.find((entry) => entry.id === slotId);
  return products.filter((product) => product.category === slot.category);
};

/** Насколько вещи в наборе сочетаются по цвету. 0..1 */
export function harmony(look) {
  const ids = LOOK_SLOTS.map((slot) => look[slot.id]).filter(Boolean);
  if (ids.length < 2) return 1;
  let total = 0;
  let count = 0;
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      total += pairScore(toneOf(productById(ids[i])), toneOf(productById(ids[j])));
      count += 1;
    }
  }
  return count ? total / count : 1;
}

export function emptyLook() {
  return { tops: null, jeans: null, shoes: null, outerwear: null };
}

export function lookItems(look) {
  return LOOK_SLOTS.map((slot) => productById(look[slot.id])).filter(Boolean);
}

export function lookComplete(look) {
  return LOOK_SLOTS.every((slot) => !slot.required || look[slot.id]);
}

function pickBest(candidates, against, random = Math.random) {
  let best = -1;
  let chosen = candidates[0];
  for (const product of candidates) {
    const tone = toneOf(product);
    const score = against.reduce((sum, id) => sum + pairScore(tone, toneOf(productById(id))), 0) / Math.max(against.length, 1);
    // Небольшой разброс, чтобы «Собрать образ» не выдавал одно и то же.
    const jitter = 0.04 * random();
    if (score + jitter > best) {
      best = score + jitter;
      chosen = product;
    }
  }
  return chosen;
}

/**
 * Собирает образ: сначала верх, затем к нему джинсы и обувь по цветам,
 * куртку добавляет, если она хорошо ложится на уже выбранное.
 */
export function buildLook(seed = Math.random) {
  const tops = productsForSlot('tops');
  const jeans = productsForSlot('jeans');
  const shoes = productsForSlot('shoes');
  const jackets = productsForSlot('outerwear');

  const top = tops[Math.floor(seed() * tops.length)];
  const jean = pickBest(jeans, [top.id], seed);
  const shoe = pickBest(shoes, [top.id, jean.id], seed);

  const look = { tops: top.id, jeans: jean.id, shoes: shoe.id, outerwear: null };
  // Куртку берём только если она не ломает сочетание.
  if (seed() < 0.72) {
    const jacket = pickBest(jackets, [top.id, jean.id, shoe.id], seed);
    const withJacket = { ...look, outerwear: jacket.id };
    if (harmony(withJacket) >= 0.78) look.outerwear = jacket.id;
  }
  return look;
}

export function describeHarmony(look) {
  const score = harmony(look);
  if (!lookComplete(look)) return 'Выберите верх, джинсы и обувь — куртка по желанию.';
  if (score >= 0.9) return 'Цвета хорошо дружат друг с другом.';
  if (score >= 0.78) return 'Спокойное сочетание, можно носить.';
  if (score >= 0.65) return 'Сочетание рабочее, но цвета спорят.';
  return 'Цвета слабо сочетаются — попробуйте другую пару.';
}
