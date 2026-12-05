import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { categories, products, productById, railProducts, featuredProducts, priceLabel, imageSize } from '../src/data/products.js';
import { SWING_LIMIT, atRest, createSwing, pushSwing, stepSwing } from '../src/js/hanger.js';
import { TILT_LIMIT, createSpin, dragSpin, frameAt, stepSpin, wrap } from '../src/js/turntable.js';
import { turnMode, turnUrl, turntable } from '../src/js/look.js';
import { LOOK_SLOTS, buildLook, emptyLook, harmony, lookComplete, lookItems, lookSize, lookUrl, mannequinUrl, pairScore, productsForSlot, toneOf } from '../src/js/look.js';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};
globalThis.window = { dispatchEvent() {} };
globalThis.Event = class {};
const { addToCart, changeQuantity, readCart, cartCount } = await import('../src/js/cart.js');

// Каталог: уникальные id, непустые категории, у каждой вещи есть картинка и её размеры.
assert.equal(new Set(products.map((product) => product.id)).size, products.length);
for (const category of categories) {
  const count = products.filter((product) => product.category === category.id).length;
  assert.ok(count >= 2, `${category.label}: ${count} products`);
}
for (const product of products) {
  assert.equal(productById(product.id), product);
  assert.ok(categories.some((category) => category.id === product.category), `${product.id}: category`);
  assert.ok(product.sizes.length > 0, `${product.id}: sizes`);
  assert.equal(imageSize(product).length, 2, `${product.id}: image size`);
  await access(new URL(`../assets/images/${product.image}`, import.meta.url));
}
assert.ok(railProducts.length >= 4 && railProducts.every(Boolean));
assert.ok(featuredProducts.length === 4 && featuredProducts.every(Boolean));
assert.equal(priceLabel({ price: null }), 'Цена по запросу');
assert.match(priceLabel({ price: 4500 }), /^4\s500 ₽$/);

// Корзина.
addToCart(products[0], products[0].sizes[0]);
addToCart(products[0], products[0].sizes[0]);
assert.equal(cartCount(), 2);
changeQuantity(products[0].id, products[0].sizes[0], -1);
assert.equal(readCart()[0].quantity, 1);
changeQuantity(products[0].id, products[0].sizes[0], -1);
assert.equal(readCart().length, 0);

// Вешалка: после толчка вещь качается в обе стороны и сама успокаивается.
const run = (swing, seconds, visit = () => {}) => {
  for (let time = 0; time < seconds; time += 1 / 60) visit(stepSwing(swing, 1 / 60));
};
const pushed = pushSwing(createSwing(), 80, 120);
let left = 0;
let right = 0;
run(pushed, 3, ({ angle }) => {
  left = Math.min(left, angle);
  right = Math.max(right, angle);
});
assert.ok(right > 5 && left < -2, `swing range ${left.toFixed(1)}..${right.toFixed(1)}`);
assert.ok(right < SWING_LIMIT);
run(pushed, 20);
assert.ok(atRest(pushed), 'pushed hanger comes to rest');

// Пока вещь держат, она идёт за рукой и не уходит за упор; отпустили — возвращается.
const held = createSwing();
held.target = 20;
run(held, 1);
assert.ok(Math.abs(held.angle - 20) < 0.5, `held at ${held.angle.toFixed(2)}`);
assert.ok(!atRest(held));
held.target = 90;
run(held, 1, ({ angle }) => assert.ok(Math.abs(angle) <= SWING_LIMIT));
held.target = null;
run(held, 20);
assert.ok(atRest(held), 'released hanger comes to rest');

// Длинная вещь качается медленнее короткой.
const firstReturn = (frequency) => {
  const swing = pushSwing(createSwing(frequency), 60);
  let time = 0;
  do { stepSwing(swing, 1 / 240); time += 1 / 240; } while (swing.angle > 0);
  return time;
};
assert.ok(firstReturn(0.65) > firstReturn(1.2));

// Примерочная: у каждой вещи есть слой, цвета дружат, авто-сборка заполняет образ.
assert.equal(lookSize.length, 2);
await access(new URL(`../assets/look/mannequin.webp`, import.meta.url));
for (const product of products) {
  assert.ok(toneOf(product), `${product.id}: tone`);
  await access(new URL(`../${lookUrl(product.id).replace(/^\.\//, '')}`, import.meta.url));
}
assert.ok(pairScore('navy', 'denim') > pairScore('burgundy', 'oxblood'));
assert.equal(LOOK_SLOTS.length, 4);
assert.ok(productsForSlot('tops').length >= 2);
const auto = buildLook(() => 0.2);
assert.ok(lookComplete(auto));
assert.equal(lookItems(auto).length >= 3, true);
assert.ok(harmony(auto) >= 0.65, `auto harmony ${harmony(auto)}`);
assert.equal(lookComplete(emptyLook()), false);
assert.ok(mannequinUrl().includes('mannequin'));
await access(new URL('../assets/models/mannequin.glb', import.meta.url));
await access(new URL('../vendor/three/three.module.js', import.meta.url));

// Поворотный манекен: углы → кадры, инерция гаснет, без съёмки — только наклон с возвратом.
assert.equal(wrap(-30), 330);
assert.equal(frameAt(0, 24), 0);
assert.equal(frameAt(15, 24), 1);
assert.equal(frameAt(-15, 24), 23);
assert.equal(frameAt(359, 24), 0);
assert.equal(frameAt(200, 1), 0);
const thrown = createSpin('frames');
thrown.speed = 600;
let spinTime = 0;
while (stepSpin(thrown, 1 / 60)) spinTime += 1 / 60;
assert.ok(spinTime < 3 && thrown.angle > 100, `spin settles: ${thrown.angle.toFixed(1)}° in ${spinTime.toFixed(2)}s`);
const tilt = createSpin('tilt');
tilt.held = true;
for (let i = 0; i < 50; i += 1) dragSpin(tilt, 40);
assert.ok(tilt.angle <= TILT_LIMIT, 'tilt stays within limit');
tilt.held = false;
for (let i = 0; i < 600 && stepSpin(tilt, 1 / 60); i += 1);
assert.equal(tilt.angle, 0, 'tilt springs back to front');
assert.equal(turnUrl('jeans-blue', 3), './assets/look/360/jeans-blue/03.webp');
if (turntable.frames > 1) {
  for (const id of turntable.items) {
    for (let i = 0; i < turntable.frames; i += 1) await access(new URL(`../${turnUrl(id, i).replace(/^\.\//, '')}`, import.meta.url));
  }
} else {
  assert.equal(turnMode(emptyLook()), 'tilt');
  assert.equal(turnMode(emptyLook(), { demo: true }), 'demo');
}

console.log('Catalog assets, cart, hanger physics and look builder: OK');
