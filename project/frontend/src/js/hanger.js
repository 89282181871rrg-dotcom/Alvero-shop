// Вещь на вешалке — маятник с затуханием: качается вокруг крючка (--swing)
// и слегка проворачивается на нём (--twist). Углы в градусах, скорости в °/с.
// Положительный угол — по часовой стрелке, то есть низ вещи уходит влево.

export const SWING_LIMIT = 34;
const TWIST_LIMIT = 48;
const MAX_SPEED = 170;
const MAX_TWIST_SPEED = 320;

const SWING_DAMPING = 0.14;      // доля критического затухания свободных качаний
const HOLD_STIFFNESS = 190;      // пока вещь держат, она тянется за указателем
const HOLD_DAMPING = 24;
const TWIST_STIFFNESS = 100;
const TWIST_DAMPING = 6;
const STEP = 1 / 120;

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function createSwing(frequency = 0.9) {
  return { angle: 0, speed: 0, twist: 0, twistSpeed: 0, target: null, frequency };
}

export function stepSwing(swing, seconds) {
  const steps = Math.max(1, Math.ceil(seconds / STEP));
  const dt = seconds / steps;
  const pull = (2 * Math.PI * swing.frequency) ** 2;
  const drag = 2 * SWING_DAMPING * Math.sqrt(pull);
  for (let i = 0; i < steps; i += 1) {
    const force = swing.target === null
      ? -pull * swing.angle - drag * swing.speed
      : -HOLD_STIFFNESS * (swing.angle - swing.target) - HOLD_DAMPING * swing.speed;
    swing.speed += force * dt;
    swing.angle += swing.speed * dt;
    swing.twistSpeed += (-TWIST_STIFFNESS * swing.twist - TWIST_DAMPING * swing.twistSpeed) * dt;
    swing.twist += swing.twistSpeed * dt;
  }
  // Упор: дальше предела вещь не уходит и мягко отскакивает.
  if (Math.abs(swing.angle) > SWING_LIMIT) {
    swing.angle = clamp(swing.angle, SWING_LIMIT);
    swing.speed *= -0.3;
  }
  if (Math.abs(swing.twist) > TWIST_LIMIT) {
    swing.twist = clamp(swing.twist, TWIST_LIMIT);
    swing.twistSpeed *= -0.3;
  }
  return swing;
}

export function pushSwing(swing, speed, twistSpeed = 0) {
  swing.speed = clamp(swing.speed + speed, MAX_SPEED);
  swing.twistSpeed = clamp(swing.twistSpeed + twistSpeed, MAX_TWIST_SPEED);
  return swing;
}

export const atRest = (swing) => swing.target === null
  && Math.abs(swing.angle) < 0.05 && Math.abs(swing.speed) < 0.5
  && Math.abs(swing.twist) < 0.05 && Math.abs(swing.twistSpeed) < 0.5;

// ——— Привязка к странице ———

const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const motionAllowed = () => !reducedMotion?.matches;

const swings = new WeakMap();
const moving = new Set();
let frame = 0;
let lastTime = 0;

function swingOf(element) {
  let swing = swings.get(element);
  if (!swing) {
    // Длинная вещь качается медленнее короткой, как настоящий маятник.
    const length = element.firstElementChild?.offsetHeight || element.offsetHeight || 320;
    swing = createSwing(Math.max(0.62, Math.min(1.25, 0.95 * Math.sqrt(320 / length))));
    swings.set(element, swing);
  }
  return swing;
}

function wake(element) {
  moving.add(element);
  element.classList.add('is-swinging');
  if (!frame) {
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function tick(now) {
  const seconds = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  for (const element of moving) {
    const swing = swings.get(element);
    if (element.isConnected) stepSwing(swing, seconds);
    if (!element.isConnected || atRest(swing)) {
      Object.assign(swing, { angle: 0, speed: 0, twist: 0, twistSpeed: 0, target: null });
      moving.delete(element);
      element.classList.remove('is-swinging');
      element.style.removeProperty('--swing');
      element.style.removeProperty('--twist');
    } else {
      element.style.setProperty('--swing', `${swing.angle.toFixed(2)}deg`);
      element.style.setProperty('--twist', `${swing.twist.toFixed(2)}deg`);
    }
  }
  frame = moving.size ? requestAnimationFrame(tick) : 0;
}

/** Толкнуть вещь: speed — качание, twistSpeed — проворот на крючке. */
export function nudge(element, speed, twistSpeed = 0) {
  if (!element || !motionAllowed()) return;
  pushSwing(swingOf(element), speed, twistSpeed);
  wake(element);
}

const BRUSH = 0.55;        // °/с на пиксель движения курсора над вещью
const BRUSH_TWIST = 1.1;
const GRAB_TWIST = 2.2;
const DRAG_THRESHOLD = 6;  // после такого сдвига отпускание не считается кликом

// Курсор, проведённый над вещью, задевает её; чем ниже, тем сильнее рычаг.
function bindBrush(element, signal) {
  let lastX = null;
  element.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons) {
      lastX = null;
      return;
    }
    if (lastX !== null) {
      const box = element.getBoundingClientRect();
      const lever = 0.35 + 0.65 * Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
      const shift = event.clientX - lastX;
      nudge(element, -shift * BRUSH * lever, shift * BRUSH_TWIST);
    }
    lastX = event.clientX;
  }, { signal });
  element.addEventListener('pointerleave', () => { lastX = null; }, { signal });
}

// Вещь можно взять пальцем или мышью, отвести в сторону и отпустить.
function bindGrab(element, signal) {
  let grab = null;
  let dragged = false;
  const angleTo = (event) => -Math.atan2(event.clientX - grab.pivotX, Math.max(event.clientY - grab.pivotY, 24)) * 180 / Math.PI;

  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !motionAllowed()) return;
    // Без захвата указателя отпускание за пределами вещи потерялось бы
    // и она осталась бы «в руке», поэтому без него жест не начинаем.
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    const frameBox = element.parentElement.getBoundingClientRect();
    const swing = swingOf(element);
    grab = { id: event.pointerId, pivotX: frameBox.left + frameBox.width / 2, pivotY: frameBox.top, startX: event.clientX, startY: event.clientY, lastX: event.clientX, moved: false };
    grab.offset = swing.angle - angleTo(event);
    swing.target = swing.angle;
    wake(element);
  }, { signal });

  element.addEventListener('pointermove', (event) => {
    if (!grab || event.pointerId !== grab.id) return;
    if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) > DRAG_THRESHOLD) grab.moved = true;
    const swing = swingOf(element);
    swing.target = clamp(angleTo(event) + grab.offset, SWING_LIMIT);
    pushSwing(swing, 0, (event.clientX - grab.lastX) * GRAB_TWIST);
    grab.lastX = event.clientX;
    wake(element);
  }, { signal });

  const release = (event) => {
    if (!grab || event.pointerId !== grab.id) return;
    swingOf(element).target = null;
    if (grab.moved) {
      dragged = true;
      setTimeout(() => { dragged = false; }, 80);
    }
    grab = null;
    wake(element);
  };
  element.addEventListener('pointerup', release, { signal });
  element.addEventListener('pointercancel', release, { signal });
  element.addEventListener('lostpointercapture', release, { signal });
  // На телефоне долгое удержание ссылки открывает меню браузера. Пока вещь в руке, оно мешает.
  element.addEventListener('contextmenu', (event) => {
    if (grab) event.preventDefault();
  }, { signal });

  // Если вещь качнули, ссылка под ней не должна сработать как клик.
  (element.closest('a') || element).addEventListener('click', (event) => {
    if (!dragged) return;
    dragged = false;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, signal });
}

/** Оживляет все .hang внутри root; [data-grab] можно ещё и брать рукой. */
export function bindHangers(root, signal) {
  root.querySelectorAll('.hang').forEach((element) => {
    bindBrush(element, signal);
    if ('grab' in element.dataset) bindGrab(element, signal);
  });
}
