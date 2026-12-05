import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toneOf } from './look.js';
import { productById } from '../data/products.js';
import { motionAllowed } from './hanger.js';

const MODEL_URL = './assets/models/mannequin.glb';

// Цвета ткани для 3D-одежды — ближе к витринному манекену, чем плоские вырезки.
const FABRIC = {
  navy: '#1a2f4a',
  black: '#1c1c1c',
  brown: '#4a2f22',
  taupe: '#8a7b6a',
  grey: '#6e7278',
  burgundy: '#6b2438',
  oxblood: '#5a1f28',
  denim: '#3b5f8a',
  slate: '#5a6a78',
  indigo: '#2a3a5c',
  beige: '#c4b39a',
};

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => {
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

function fabricTexture(tone) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = FABRIC[tone] || FABRIC.grey;
  ctx.fillRect(0, 0, 128, 128);
  // Лёгкое «зерно» ткани, чтобы объём не выглядел пластиковым шаром.
  for (let i = 0; i < 900; i += 1) {
    const shade = Math.random() * 28 - 14;
    ctx.fillStyle = `rgba(${128 + shade},${128 + shade},${128 + shade},${0.08 + Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);
  return map;
}

function fabricMaterial(tone, { open = false } = {}) {
  return new THREE.MeshStandardMaterial({
    map: fabricTexture(tone),
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.02,
    side: open ? THREE.DoubleSide : THREE.FrontSide,
  });
}

/**
 * Одежда — тонкая «скорлупа» поверх манекена: голова, кисти и линия шеи остаются открытыми,
 * чтобы фигура читалась как манекен, а не как набор капсул.
 */
function makeGarment(slot, product, bounds) {
  const tone = toneOf(product);
  const group = new THREE.Group();
  group.name = slot;
  const height = Math.max(0.1, bounds.max.y - bounds.min.y);
  const midX = (bounds.max.x + bounds.min.x) / 2;
  const midZ = (bounds.max.z + bounds.min.z) / 2;
  const halfW = Math.max(bounds.max.x - bounds.min.x, 0.3) * 0.5;
  const halfD = Math.max(bounds.max.z - bounds.min.z, 0.2) * 0.5;
  const material = fabricMaterial(tone, { open: slot === 'outerwear' });

  const mark = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  if (slot === 'tops') {
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), material);
    torso.scale.set(halfW * 0.98, height * 0.16, halfD * 1.05);
    torso.position.set(midX, bounds.min.y + height * 0.64, midZ);
    mark(torso);
    for (const side of [-1, 1]) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(halfW * 0.22, height * 0.08, 6, 10), material.clone());
      sleeve.rotation.z = side * 1.25;
      sleeve.position.set(midX + side * halfW * 0.95, bounds.min.y + height * 0.67, midZ);
      mark(sleeve);
    }
  } else if (slot === 'outerwear') {
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), fabricMaterial(tone, { open: true }));
      panel.scale.set(halfW * 0.62, height * 0.18, halfD * 1.05);
      panel.position.set(midX + side * halfW * 0.4, bounds.min.y + height * 0.65, midZ + halfD * 0.05);
      mark(panel);
    }
    const back = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), material.clone());
    back.scale.set(halfW * 1.05, height * 0.18, halfD * 0.55);
    back.position.set(midX, bounds.min.y + height * 0.65, midZ - halfD * 0.35);
    mark(back);
    for (const side of [-1, 1]) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(halfW * 0.26, height * 0.12, 6, 10), material.clone());
      sleeve.rotation.z = side * 1.2;
      sleeve.position.set(midX + side * halfW * 1.08, bounds.min.y + height * 0.66, midZ);
      mark(sleeve);
    }
  } else if (slot === 'jeans') {
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(halfW * 0.95, halfW * 0.9, height * 0.1, 20), material);
    hips.position.set(midX, bounds.min.y + height * 0.45, midZ);
    mark(hips);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(halfW * 0.36, halfW * 0.32, height * 0.34, 14), material.clone());
      leg.position.set(midX + side * halfW * 0.4, bounds.min.y + height * 0.24, midZ);
      mark(leg);
    }
  } else if (slot === 'shoes') {
    for (const side of [-1, 1]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.55, height * 0.035, halfD * 1.5), material.clone());
      shoe.position.set(midX + side * halfW * 0.42, bounds.min.y + height * 0.025, midZ + halfD * 0.25);
      mark(shoe);
    }
  }

  group.userData.productId = product.id;
  return group;
}

function tween(object, { duration = 560, delay = 0, from = {}, to = {}, ease = easeOutCubic, onUpdate, onDone }) {
  const start = performance.now() + delay;
  const state = { object, start, duration, from, to, ease, onUpdate, onDone, done: false };
  return state;
}

function stepTween(state, now) {
  if (state.done) return true;
  if (now < state.start) return false;
  const t = Math.min(1, (now - state.start) / state.duration);
  const e = state.ease(t);
  const { object, from, to } = state;
  if ('opacity' in to) {
    object.traverse((child) => {
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          mat.transparent = true;
          mat.opacity = (from.opacity ?? 1) + ((to.opacity ?? 1) - (from.opacity ?? 1)) * e;
        });
      }
    });
  }
  if ('y' in to) object.position.y = (from.y ?? 0) + ((to.y ?? 0) - (from.y ?? 0)) * e;
  if ('scale' in to) {
    const s = (from.scale ?? 1) + ((to.scale ?? 1) - (from.scale ?? 1)) * e;
    object.scale.setScalar(s);
  }
  state.onUpdate?.(e);
  if (t >= 1) {
    state.done = true;
    state.onDone?.();
    return true;
  }
  return false;
}

/**
 * 3D-примерочная: манекен без лица, вращение пальцем/мышью,
 * одежда появляется с анимацией надевания.
 */
export function createMannequinStage(host, { signal } = {}) {
  const width = () => Math.max(1, host.clientWidth);
  const height = () => Math.max(1, host.clientHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e8dfd1');

  const camera = new THREE.PerspectiveCamera(28, width() / height(), 0.05, 20);
  camera.position.set(0.15, 1.05, 2.9);
  camera.lookAt(0, 0.9, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width(), height(), false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.className = 'look-canvas';
  renderer.domElement.setAttribute('aria-label', 'Трёхмерный манекен. Крутите пальцем или мышью.');

  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x6b6358, 1.05);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff2dd, 1.35);
  key.position.set(2.2, 4.2, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 12;
  key.shadow.camera.left = -2;
  key.shadow.camera.right = 2;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -1;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdde7ff, 0.45);
  fill.position.set(-2.5, 2.2, -1.5);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 48),
    new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.95, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const root = new THREE.Group();
  scene.add(root);
  const clothes = new THREE.Group();
  root.add(clothes);

  // Крутим сам манекен (как на витрине), а не камеру вокруг него.
  let drag = null;
  let spin = 0;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, moved: false };
    try { canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
  }, { signal });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 2) drag.moved = true;
    spin += dx * 0.01;
    drag.x = event.clientX;
  }, { signal });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag, { signal });
  canvas.addEventListener('pointercancel', endDrag, { signal });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    camera.position.z = Math.min(4.2, Math.max(1.8, camera.position.z + event.deltaY * 0.002));
  }, { passive: false, signal });

  const slots = { jeans: null, shoes: null, tops: null, outerwear: null };
  const tweens = new Set();
  let bounds = new THREE.Box3(new THREE.Vector3(-0.25, 0, -0.2), new THREE.Vector3(0.25, 1.76, 0.2));
  let frame = 0;
  let disposed = false;
  let ready = null;
  let applyToken = 0;

  const loader = new GLTFLoader();
  ready = new Promise((resolve, reject) => {
    loader.load(MODEL_URL, (gltf) => {
      const model = gltf.scene;
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material = child.material.clone();
            child.material.color = new THREE.Color('#c8c2ba');
            child.material.roughness = 0.72;
            child.material.metalness = 0.08;
          }
        }
      });
      bounds = new THREE.Box3().setFromObject(model);
      // Центрируем по XZ, стопы на полу.
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= bounds.min.y;
      bounds.setFromObject(model);
      root.add(model);
      const tall = Math.max(size.y, 1.6);
      camera.position.set(0.12, tall * 0.55, tall * 1.55);
      camera.lookAt(0, tall * 0.48, 0);
      if (typeof window !== 'undefined') {
        window.__mannequinDebug = {
          size: size.toArray().map((n) => +n.toFixed(3)),
          meshes: 0,
        };
        model.traverse((child) => { if (child.isMesh) window.__mannequinDebug.meshes += 1; });
        window.__spinMannequin = (angle) => { spin = angle; };
      }
      resolve(model);
    }, undefined, reject);
  });

  const resize = () => {
    if (disposed) return;
    const w = width();
    const h = height();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  const tick = (now) => {
    if (disposed) return;
    for (const state of [...tweens]) {
      if (stepTween(state, now)) tweens.delete(state);
    }
    root.rotation.y += (spin - root.rotation.y) * 0.18;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const clearSlot = (slot, animate) => {
    const current = slots[slot];
    if (!current) return Promise.resolve();
    slots[slot] = null;
    if (!animate || !motionAllowed()) {
      clothes.remove(current);
      current.traverse((child) => {
        child.geometry?.dispose?.();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
      return Promise.resolve();
    }
    const restY = current.position.y;
    return new Promise((resolve) => {
      const state = tween(current, {
        duration: 320,
        from: { opacity: 1, y: restY, scale: 1 },
        to: { opacity: 0, y: restY + (slot === 'shoes' ? -0.08 : 0.12), scale: 0.92 },
        ease: easeOutCubic,
        onDone: () => {
          clothes.remove(current);
          resolve();
        },
      });
      tweens.add(state);
    });
  };

  const wearSlot = async (slot, productId, { animate = true, delay = 0 } = {}) => {
    await ready;
    const product = productById(productId);
    if (!product) return clearSlot(slot, animate);
    if (slots[slot]?.userData.productId === productId) return;

    await clearSlot(slot, animate);
    const garment = makeGarment(slot, product, bounds);
    clothes.add(garment);
    slots[slot] = garment;

    const restY = 0;
    garment.position.y = restY;
    if (!animate || !motionAllowed()) return;

    const fromY = slot === 'shoes' ? -0.15 : slot === 'jeans' ? -0.25 : 0.28;
    garment.position.y = fromY;
    garment.scale.setScalar(slot === 'outerwear' ? 1.08 : 0.9);
    garment.traverse((child) => {
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => { mat.transparent = true; mat.opacity = 0; });
      }
    });

    await new Promise((resolve) => {
      tweens.add(tween(garment, {
        duration: slot === 'outerwear' ? 700 : 580,
        delay,
        from: { opacity: 0, y: fromY, scale: slot === 'outerwear' ? 1.08 : 0.9 },
        to: { opacity: 1, y: restY, scale: 1 },
        ease: easeOutBack,
        onDone: resolve,
      }));
    });
  };

  const applyLook = async (look, { animate = true } = {}) => {
    await ready;
    const token = ++applyToken;
    const order = ['jeans', 'shoes', 'tops', 'outerwear'];
    // Снимаем то, чего больше нет.
    await Promise.all(order.map((slot) => (look[slot] ? Promise.resolve() : clearSlot(slot, animate))));
    if (token !== applyToken) return;
    // Надеваем по очереди — как будто образ собирают слой за слоем.
    let step = 0;
    for (const slot of order) {
      if (token !== applyToken) return;
      if (!look[slot]) continue;
      if (slots[slot]?.userData.productId === look[slot]) continue;
      await wearSlot(slot, look[slot], { animate, delay: animate ? step * 70 : 0 });
      step += 1;
    }
  };

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    renderer.dispose();
    renderer.domElement.remove();
    scene.traverse((child) => {
      child.geometry?.dispose?.();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          mat.map?.dispose?.();
          mat.dispose();
        });
      }
    });
  };

  signal?.addEventListener('abort', dispose);

  return { ready, applyLook, resize, dispose, canvas: renderer.domElement };
}
