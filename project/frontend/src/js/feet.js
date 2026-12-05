// Ступни манекена шире и длиннее части обуви: из-под подошвы торчат серые пальцы.
// Когда обувь надета, манекен под подошвой и сбоку от обуви прячется маской.
// Щиколотка над обувью и нога в вырезе слипона видны как раньше.

const masks = new Map();
const FEET_FROM = 0.8;   // ниже этой доли высоты начинается зона стоп
const REACH = 14;        // на сколько пикселей в сторону от обуви ещё ищем её край

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

/**
 * Профиль обуви по столбцам: верх и низ (подошва). Для столбцов без обуви рядом
 * с ней — верх ближайшей обуви: там из-под неё торчат пальцы сбоку.
 */
export function shoeProfile(alpha, width, height, from) {
  const top = new Float64Array(width).fill(Infinity);
  const bottom = new Float64Array(width).fill(-1);
  for (let x = 0; x < width; x += 1) {
    for (let y = from; y < height; y += 1) {
      if (alpha[y * width + x] > 96) {
        if (top[x] === Infinity) top[x] = y;
        bottom[x] = y;
      }
    }
  }
  const side = new Float64Array(width).fill(Infinity);
  for (let x = 0; x < width; x += 1) {
    if (bottom[x] >= 0) continue;
    for (let dx = -REACH; dx <= REACH; dx += 1) {
      if (top[x + dx] < side[x]) side[x] = top[x + dx];
    }
  }
  return { top, bottom, side };
}

/** Прятать ли пиксель манекена в точке (x, y) при надетой обуви. */
export function hidesMannequin({ bottom, side }, x, y, from) {
  if (y < from) return false;
  // Под подошвой — пальцы манекена; внутри силуэта обуви ничего не трогаем
  // (в вырезе слипона нога должна быть видна).
  if (bottom[x] >= 0) return y > bottom[x] + 1;
  return y > side[x];
}

/** Маска для слоя манекена при надетой обуви (blob-адрес PNG того же размера). */
export function feetMask(shoeUrl) {
  if (!masks.has(shoeUrl)) {
    masks.set(shoeUrl, loadImage(shoeUrl).then((shoe) => {
      const { naturalWidth: width, naturalHeight: height } = shoe;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(shoe, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const alpha = new Uint8ClampedArray(width * height);
      for (let i = 0; i < alpha.length; i += 1) alpha[i] = pixels[i * 4 + 3];
      const from = Math.floor(height * FEET_FROM);
      const profile = shoeProfile(alpha, width, height, from);

      const mask = ctx.createImageData(width, height);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const i = y * width + x;
          mask.data[i * 4 + 3] = hidesMannequin(profile, x, y, from) ? 0 : 255;
        }
      }
      ctx.putImageData(mask, 0, 0);
      return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('нет маски')))));
    }));
    masks.get(shoeUrl).catch(() => masks.delete(shoeUrl));
  }
  return masks.get(shoeUrl);
}
