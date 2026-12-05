const key = 'alvero-cart-v1';

export function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? stored.filter((item) => typeof item.id === 'string' && typeof item.size === 'string' && Number.isInteger(item.quantity) && item.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function writeCart(items) {
  localStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new Event('cartchange'));
}

export function addToCart(product, size) {
  const items = readCart();
  const found = items.find((item) => item.id === product.id && item.size === size);
  if (found) found.quantity += 1;
  else items.push({ id: product.id, size, quantity: 1 });
  writeCart(items);
}

export function changeQuantity(id, size, change) {
  const items = readCart();
  const found = items.find((item) => item.id === id && item.size === size);
  if (!found) return;
  found.quantity += change;
  writeCart(items.filter((item) => item.quantity > 0));
}

export const cartCount = () => readCart().reduce((sum, item) => sum + item.quantity, 0);
