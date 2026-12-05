import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { categories, products, productById } from '../src/data/products.js';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};
globalThis.window = { dispatchEvent() {} };
globalThis.Event = class {};
const { addToCart, changeQuantity, readCart, cartCount } = await import('../src/js/cart.js');

assert.equal(new Set(products.map((product) => product.id)).size, products.length);
for (const category of categories) {
  const count = products.filter((product) => product.category === category.id).length;
  assert.ok(count >= 2 && count <= 3, `${category.label}: ${count} products`);
}
assert.ok(products.filter((product) => product.rail).length >= 4);
for (const product of products) {
  assert.equal(productById(product.id), product);
  await access(new URL(`../assets/images/${product.image}`, import.meta.url));
}
addToCart(products[0], products[0].sizes[0]);
addToCart(products[0], products[0].sizes[0]);
assert.equal(cartCount(), 2);
changeQuantity(products[0].id, products[0].sizes[0], -1);
assert.equal(readCart()[0].quantity, 1);
changeQuantity(products[0].id, products[0].sizes[0], -1);
assert.equal(readCart().length, 0);
console.log('Catalog assets and cart: OK');
