// Вращение манекена пальцем или мышью.
//
// Три режима:
//  - frames: есть съёмка по кругу (src/data/look-frames.js) — палец листает кадры,
//    манекен и все надетые слои меняют кадр одновременно. Настоящие 360°.
//  - tilt:   съёмки нет — манекен поворачивается на небольшой угол и пружинит назад.
//    Это честная заглушка: фото снято только спереди.
//  - free:   3D-манекен — угол без ступенек уходит в onAngle, инерция как у frames.
//  - demo:   адрес с ?demo360 — плоский кадр «крутится» сжатием по ширине,
//    чтобы почувствовать жест до съёмки. Сзади это зеркало, а не спина.

export const DEG_PER_PX = 0.6;     // поворот на пиксель движения пальца
export const FRICTION = 3.2;       // затухание инерции, 1/с
export const MAX_SPIN = 900;       // °/с
export const TILT_LIMIT = 24;      // предел поворота в режиме tilt
const TILT_STIFFNESS = 90;
const TILT_DAMPING = 13;
const DRAG_THRESHOLD = 5;

export const wrap = (angle) => ((angle % 360) + 360) % 360;

/** Номер кадра для угла. Кадр 0 — вид спереди, кадры идут по часовой стрелке. */
export function frameAt(angle, count) {
  if (count < 2) return 0;
  return Math.round(wrap(angle) / (360 / count)) % count;
}

export function createSpin(mode = 'tilt') {
  return { mode, angle: 0, speed: 0, held: false };
}

/** Один шаг инерции. Возвращает true, пока манекен движется. */
export function stepSpin(spin, seconds) {
  if (spin.held) return true;
  if (spin.mode === 'tilt') {
    // Пружина к фасу: с одного ракурса дальше не повернуть.
    const steps = Math.max(1, Math.ceil(seconds * 240));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i += 1) {
      spin.speed += (-TILT_STIFFNESS * spin.angle - TILT_DAMPING * spin.speed) * dt;
      spin.angle += spin.speed * dt;
    }
    spin.angle = Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, spin.angle));
    const moving = Math.abs(spin.angle) > 0.05 || Math.abs(spin.speed) > 0.5;
    if (!moving) Object.assign(spin, { angle: 0, speed: 0 });
    return moving;
  }
  spin.angle += spin.speed * seconds;
  spin.speed *= Math.exp(-FRICTION * seconds);
  if (Math.abs(spin.speed) < 4) {
    spin.speed = 0;
    return false;
  }
  return true;
}

/** Поворот рукой: в режиме tilt чем дальше тянешь, тем туже идёт. */
export function dragSpin(spin, dx) {
  const delta = dx * DEG_PER_PX;
  if (spin.mode === 'tilt') {
    const room = 1 - Math.min(1, Math.abs(spin.angle) / TILT_LIMIT);
    spin.angle = Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, spin.angle + delta * (Math.sign(delta) === Math.sign(spin.angle) ? room : 1)));
  } else {
    spin.angle += delta;
  }
}

/**
 * Привязывает вращение к рамке манекена.
 * onFrame(index) вызывается, когда в режиме frames нужно сменить кадр.
 */
export function bindTurntable(frame, { mode, frames = 0, onFrame = () => {}, onAngle = () => {}, motion = true }, signal) {
  const spin = createSpin(mode);
  const hint = frame.parentElement.querySelector('[data-turn-hint]');
  let raf = 0;
  let last = 0;
  let shownFrame = 0;
  let pointer = null;

  const render = () => {
    if (mode === 'free') {
      onAngle(spin.angle);
    } else if (mode === 'frames') {
      const index = frameAt(spin.angle, frames);
      if (index !== shownFrame) {
        shownFrame = index;
        onFrame(index);
      }
      frame.style.removeProperty('--turn');
    } else if (mode === 'demo') {
      const cos = Math.cos(spin.angle * Math.PI / 180);
      frame.style.setProperty('--turn-scale', Math.max(Math.abs(cos), 0.04).toFixed(3));
      frame.style.setProperty('--turn-flip', cos < 0 ? '-1' : '1');
      frame.style.setProperty('--turn-light', (0.82 + 0.18 * Math.abs(cos)).toFixed(3));
    } else {
      frame.style.setProperty('--turn', `${spin.angle.toFixed(2)}deg`);
    }
  };

  const loop = (now) => {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    const moving = stepSpin(spin, seconds);
    render();
    raf = moving ? requestAnimationFrame(loop) : 0;
    if (!moving) frame.classList.remove('is-turning');
  };
  const wake = () => {
    frame.classList.add('is-turning');
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const dismissHint = () => hint?.classList.add('is-gone');

  frame.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, startX: event.clientX, startY: event.clientY, time: event.timeStamp, velocity: 0, moved: false };
  }, { signal });

  frame.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (!pointer.moved) {
      const dx = Math.abs(event.clientX - pointer.startX);
      // Вертикальный жест оставляем странице: это прокрутка, а не поворот.
      if (dx < DRAG_THRESHOLD || dx < Math.abs(event.clientY - pointer.startY)) return;
      pointer.moved = true;
      spin.held = true;
      spin.speed = 0;
      try { frame.setPointerCapture(event.pointerId); } catch { /* жест всё равно сработает */ }
      frame.classList.add('is-grabbed');
      dismissHint();
    }
    const dx = event.clientX - pointer.x;
    const elapsed = event.timeStamp - pointer.time;
    if (elapsed > 0) pointer.velocity = 0.7 * pointer.velocity + 0.3 * (dx * DEG_PER_PX * 1000 / elapsed);
    pointer.x = event.clientX;
    pointer.time = event.timeStamp;
    dragSpin(spin, dx);
    render();
    wake();
  }, { signal });

  const release = (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const { moved, velocity } = pointer;
    pointer = null;
    frame.classList.remove('is-grabbed');
    if (!moved) return;
    spin.held = false;
    // Инерция только там, где можно крутить по кругу.
    if (mode !== 'tilt' && motion) spin.speed = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, velocity));
    wake();
  };
  frame.addEventListener('pointerup', release, { signal });
  frame.addEventListener('pointercancel', release, { signal });

  // Повернуть кнопкой или стрелкой: на кадр (или на 45° в демо), в tilt — качнуть.
  // +1 — как будто манекен толкнули вправо, тем же знаком, что и жест вправо.
  const step = mode === 'frames' ? 360 / frames : 45;
  const turnBy = (direction) => {
    // Кнопки общие для фото и 3D — отвечает только видимый вид.
    if (!frame.offsetParent) return;
    dismissHint();
    if (mode === 'tilt') {
      spin.speed += direction * 160;
    } else {
      const target = Math.round(spin.angle / step) * step + direction * step;
      // Скорость, при которой трение остановит манекен ровно на целевом угле.
      spin.speed = motion ? (target - spin.angle) * FRICTION : 0;
      if (!motion) spin.angle = target;
    }
    render();
    wake();
  };
  frame.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turnBy(event.key === 'ArrowRight' ? 1 : -1);
  }, { signal });
  frame.parentElement.querySelectorAll('[data-turn]').forEach((button) => {
    button.addEventListener('click', () => turnBy(Number(button.dataset.turn)), { signal });
  });

  signal.addEventListener('abort', () => cancelAnimationFrame(raf));
  render();
  return { frame: () => (mode === 'frames' ? frameAt(spin.angle, frames) : 0) };
}
