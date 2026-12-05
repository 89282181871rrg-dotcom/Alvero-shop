// Перелёт вещи с вешалки на манекен.
//
// В полёте фото на вешалке перетекает в фото «надетой» вещи — того самого слоя,
// который потом остаётся на манекене. В конце полёта летящая картинка совпадает
// со слоем пиксель в пиксель (то же изображение, тот же масштаб и место),
// поэтому подмена незаметна и вещь «ложится» точно по фигуре, швами по манекену.

const fits = new Map();

/** Рамка вещи внутри слоя (без прозрачных полей) и вырезка по ней. */
export function wornFit(url) {
  if (!fits.has(url)) {
    fits.set(url, new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const { naturalWidth: width, naturalHeight: height } = image;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, width, height);
        let [left, top, right, bottom] = [width, height, -1, -1];
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] > 16) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
        if (right < 0) return reject(new Error('пустой слой'));
        const box = [left, top, right - left + 1, bottom - top + 1];
        const crop = document.createElement('canvas');
        [crop.width, crop.height] = [box[2], box[3]];
        crop.getContext('2d').drawImage(image, left, top, box[2], box[3], 0, 0, box[2], box[3]);
        crop.toBlob((blob) => (blob ? resolve({ box, size: [width, height], crop: URL.createObjectURL(blob) }) : reject(new Error('нет вырезки'))));
      };
      image.onerror = reject;
      image.src = url;
    }));
    fits.get(url).catch(() => fits.delete(url));
  }
  return fits.get(url);
}

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('долго')), ms));

/** Где на экране окажется вещь, когда слой будет показан в рамке манекена. */
function landingRect(frame, fit) {
  const rect = frame.getBoundingClientRect();
  // Рамка и слой одной пропорции (aspect-ratio в CSS), так что масштаб один.
  const scale = rect.width / fit.size[0];
  const [x, y, width, height] = fit.box;
  return { left: rect.left + x * scale, top: rect.top + y * scale, width: width * scale, height: height * scale };
}

// Лететь есть смысл, если на экране видна хотя бы треть места посадки.
const visible = (rect) => {
  const shown = Math.min(rect.top + rect.height, innerHeight) - Math.max(rect.top, 0);
  return shown >= Math.min(rect.height, innerHeight) / 3;
};

/**
 * Летит от картинки на вешалке (from) к манекену (frame).
 * Возвращает промис, который выполняется в момент посадки — тогда слой надо показать.
 * Отклоняется, если лететь некуда (манекен вне экрана) или слой не загрузился.
 */
export async function flyToMannequin({ from, fromSrc, frame, url }) {
  const fit = await Promise.race([wornFit(url), timeout(700)]);
  const to = landingRect(frame, fit);
  if (!visible(to) || !from.width) throw new Error('манекен не виден');

  const ghost = document.createElement('div');
  ghost.className = 'fly-ghost';
  ghost.innerHTML = `<img class="fly-hanger" src="${fromSrc}" alt="" /><img class="fly-worn" src="${fit.crop}" alt="" />`;
  document.body.append(ghost);

  const px = (rect) => ({ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  // Дуга: вещь сначала приподнимается, будто её сняли с крючка, и опускается на плечи.
  const lift = Math.min(90, Math.hypot(to.left - from.left, to.top - from.top) * 0.22);
  const side = to.left + to.width / 2 < from.left + from.width / 2 ? 1 : -1;
  const mid = {
    left: from.left + (to.left - from.left) * 0.55,
    top: Math.min(from.top, to.top) - lift,
    width: from.width + (to.width - from.width) * 0.55,
    height: from.height + (to.height - from.height) * 0.55,
  };
  const duration = 760;
  const easing = 'cubic-bezier(0.33, 0.8, 0.25, 1)';
  const flight = ghost.animate([
    { ...px(from), transform: 'rotate(0deg)', offset: 0 },
    { ...px(from), transform: `rotate(${side * -3}deg) translateY(-6px)`, offset: 0.12 },
    { ...px(mid), transform: `rotate(${side * 5}deg)`, offset: 0.5 },
    { ...px(to), transform: 'rotate(0deg)', offset: 1 },
  ], { duration, easing, fill: 'forwards' });
  ghost.querySelector('.fly-hanger').animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.42 }, { opacity: 0, offset: 0.78 }, { opacity: 0 }],
    { duration, easing: 'linear', fill: 'forwards' },
  );
  // Надетая версия проявляется сверху вниз — как будто вещь натягивают через голову.
  ghost.querySelector('.fly-worn').animate([
    { opacity: 0, clipPath: 'inset(0 0 100% 0)' },
    { opacity: 0, clipPath: 'inset(0 0 100% 0)', offset: 0.38 },
    { opacity: 1, clipPath: 'inset(0 0 45% 0)', offset: 0.72 },
    { opacity: 1, clipPath: 'inset(0 0 0 0)' },
  ], { duration, easing: 'linear', fill: 'forwards' });

  await flight.finished;
  return {
    /** Убрать летящую копию, когда настоящий слой уже нарисован. */
    done() {
      requestAnimationFrame(() => requestAnimationFrame(() => ghost.remove()));
    },
    cancel() {
      ghost.remove();
    },
  };
}
