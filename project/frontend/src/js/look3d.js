// 3D-примерочная: настоящий манекен (assets/models/mannequin.glb), видный со всех сторон.
//
// Одежда строится из поверхности самого манекена: нужный участок тела копируется
// и отодвигается наружу на толщину ткани. Поэтому вещь сидит по фигуре, а участки
// тела под ней не рисуются вовсе — манекен не может «проткнуть» одежду.
//
// Низкополигональная модель сглаживается (PN-подразбиение), ткань — процедурные
// текстуры с рельефом: трикотаж, деним, стёжка пуховика. Это не фото-точность:
// для неё нужны 3D-модели самих вещей (см. README).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { productById } from '../data/products.js';
import { toneOf } from './look.js';

const MODEL_URL = './assets/models/mannequin.glb';
const BACKGROUND = '#e8dfd1';

// Цвет ткани по тону вещи — снят с фото магазина.
const FABRIC = {
  navy: '#1d2b44', black: '#1b1b1d', brown: '#4b3022', taupe: '#8b7b68', grey: '#74777b',
  burgundy: '#6a2236', oxblood: '#55202a', denim: '#41618a', slate: '#55606d', indigo: '#2b3858', beige: '#c2b298',
};

// ——— Геометрия ———

/** Плоская копия атрибута: в модели координаты квантованы в int16. */
function floatAttribute(attribute) {
  const out = new Float32Array(attribute.count * 3);
  for (let i = 0; i < attribute.count; i += 1) {
    out[i * 3] = attribute.getX(i);
    out[i * 3 + 1] = attribute.getY(i);
    out[i * 3 + 2] = attribute.getZ(i);
  }
  return new THREE.BufferAttribute(out, 3);
}

/**
 * Одна ступень PN-подразбиения: каждый треугольник делится на четыре, середины рёбер
 * выгибаются по нормалям вершин. Грани становятся плавной поверхностью без «граней».
 */
export function subdivide(positions, normals, index) {
  const pos = Array.from(positions);
  const nor = Array.from(normals);
  const edges = new Map();
  const midpoint = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    let id = edges.get(key);
    if (id !== undefined) return id;
    const p1 = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]];
    const p2 = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
    const n1 = [nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2]];
    const n2 = [nor[b * 3], nor[b * 3 + 1], nor[b * 3 + 2]];
    const d = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]];
    const w12 = d[0] * n1[0] + d[1] * n1[1] + d[2] * n1[2];
    const w21 = -(d[0] * n2[0] + d[1] * n2[1] + d[2] * n2[2]);
    const mid = [0, 1, 2].map((k) => {
      const b210 = (2 * p1[k] + p2[k] - w12 * n1[k]) / 3;
      const b120 = (2 * p2[k] + p1[k] - w21 * n2[k]) / 3;
      return (p1[k] + 3 * b210 + 3 * b120 + p2[k]) / 8;
    });
    let n = [n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2]];
    const length = Math.hypot(...n) || 1;
    n = n.map((v) => v / length);
    id = pos.length / 3;
    pos.push(...mid);
    nor.push(...n);
    edges.set(key, id);
    return id;
  };
  const next = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor), index: next };
}

function smoothBody(mesh) {
  mesh.updateWorldMatrix(true, false);
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', floatAttribute(mesh.geometry.attributes.position));
  geometry.setIndex(mesh.geometry.index ? Array.from(mesh.geometry.index.array) : null);
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry = mergeVertices(geometry, 1e-4);
  geometry.computeVertexNormals();
  let data = { positions: geometry.attributes.position.array, normals: geometry.attributes.normal.array, index: Array.from(geometry.index.array) };
  for (let level = 0; level < 2; level += 1) data = subdivide(data.positions, data.normals, data.index);
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  smooth.setIndex(data.index);
  smooth.computeVertexNormals();
  return smooth;
}

// ——— Где какая вещь сидит ———
// Высота t: 0 — подошва, 1 — макушка. Манекен собран из отдельных кусков,
// поэтому рука — это кусок, центр которого далеко от оси (см. markArms);
// по одной ширине бёдра путались бы с руками.

export function bodyPart(x, t, arm = false) {
  const ax = Math.abs(x);
  if (arm) return t < 0.505 ? 'hand' : 'arm';
  if (t > 0.865 || (t > 0.83 && ax < 0.075)) return 'head';
  if (t < 0.06) return 'foot';
  return 'trunk';
}

/** Для каждой вершины: принадлежит ли она руке (отдельному куску сбоку от корпуса). */
export function markArms(positions, index) {
  const count = positions.length / 3;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = find(index[i]);
    [index[i + 1], index[i + 2]].forEach((v) => {
      const b = find(v);
      if (a !== b) parent[b] = a;
    });
  }
  const sum = new Map();
  for (let i = 0; i < count; i += 1) {
    const root = find(i);
    const entry = sum.get(root) || { x: 0, n: 0 };
    entry.x += positions[i * 3];
    entry.n += 1;
    sum.set(root, entry);
  }
  const arm = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const { x, n } = sum.get(find(i));
    arm[i] = Math.abs(x / n) > 0.12 ? 1 : 0;
  }
  return arm;
}

// Покрытие и толщина по слотам. sleeve — до какой высоты руки закрыт рукав.
const CUT = {
  jeans: { from: 0.055, to: 0.6, thickness: 0.007, sleeve: null },
  tops: { from: 0.5, to: 0.86, thickness: 0.012, sleeve: 0.7 },
  outerwear: { from: 0.465, to: 0.87, thickness: 0.03, sleeve: 0.49 },
  shoes: { from: -1, to: 0.1, thickness: 0.016, sleeve: null },
};

function sleeveFor(product) {
  // Футболки и поло — короткий рукав, джемперы — длинный.
  if (product.category !== 'tops') return CUT[product.category]?.sleeve ?? null;
  return /джемпер|рубчик/i.test(product.name) || /ribbed/.test(product.id) ? 0.5 : 0.7;
}

export function covers(slot, product, x, t, arm = false) {
  const cut = CUT[slot];
  const part = bodyPart(x, t, arm);
  if (slot === 'shoes') return t < cut.to && part !== 'hand' && part !== 'arm';
  if (part === 'head') return false;
  if (part === 'arm' || part === 'hand') {
    const sleeve = sleeveFor(product);
    return sleeve !== null && t > sleeve && t < cut.to;
  }
  if (slot === 'jeans' && part === 'foot') return false;
  return t >= cut.from && t <= cut.to;
}

// ——— Ткань ———

function noise(ctx, size, amount, alpha) {
  for (let i = 0; i < amount; i += 1) {
    const shade = Math.random() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${Math.random() * alpha})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1);
  }
}

/** Рельеф ткани (bumpMap) и узор цвета. Узор бесшовный по кругу и по высоте. */
function fabricMaps(kind) {
  const size = 256;
  const bump = document.createElement('canvas');
  bump.width = bump.height = size;
  const ctx = bump.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  if (kind === 'knit') {
    for (let x = 0; x < size; x += 8) {
      const g = ctx.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, '#5a5a5a'); g.addColorStop(0.5, '#b0b0b0'); g.addColorStop(1, '#5a5a5a');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 8, size);
    }
    noise(ctx, size, 2500, 0.12);
  } else if (kind === 'denim') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = -size; i < size * 2; i += 5) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
    }
    noise(ctx, size, 5000, 0.25);
  } else if (kind === 'puffer') {
    for (let y = 0; y < size; y += 64) {
      const g = ctx.createLinearGradient(0, y, 0, y + 64);
      g.addColorStop(0, '#202020'); g.addColorStop(0.12, '#9a9a9a'); g.addColorStop(0.5, '#e0e0e0');
      g.addColorStop(0.88, '#9a9a9a'); g.addColorStop(1, '#202020');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, size, 64);
    }
    noise(ctx, size, 1500, 0.08);
  } else if (kind === 'leather') {
    noise(ctx, size, 9000, 0.18);
  } else {
    noise(ctx, size, 6000, 0.16);
  }
  const map = new THREE.CanvasTexture(bump);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function fabricKind(slot, product) {
  if (slot === 'jeans') return 'denim';
  if (slot === 'shoes') return /knit|woven/.test(product.id) ? 'knit' : 'leather';
  if (slot === 'outerwear') return /puffer|bomber/.test(product.id) ? 'puffer' : /cable/.test(product.id) ? 'knit' : 'plain';
  return /ribbed/.test(product.id) ? 'knit' : 'plain';
}

const REPEAT = { knit: [10, 18], denim: [8, 14], puffer: [1, 7], leather: [6, 6], plain: [8, 12] };

function fabricMaterial(slot, product) {
  const kind = fabricKind(slot, product);
  const bump = fabricMaps(kind);
  bump.repeat.set(...REPEAT[kind]);
  return new THREE.MeshStandardMaterial({
    color: FABRIC[toneOf(product)] || FABRIC.grey,
    roughness: kind === 'leather' ? 0.45 : kind === 'puffer' ? 0.55 : 0.92,
    metalness: 0,
    bumpMap: bump,
    bumpScale: kind === 'puffer' ? 4 : 1.4,
    side: THREE.DoubleSide,
    clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 10)],
  });
}

// ——— Сцена ———

export function createLook3d(host, { signal, onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.domElement.className = 'look-canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);

  scene.add(new THREE.HemisphereLight(0xfff7ec, 0x8a7f70, 1.1));
  const key = new THREE.DirectionalLight(0xfff1de, 2.1);
  key.position.set(1.6, 3.2, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 2, bottom: -0.2, near: 0.5, far: 8 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.2);
  rim.position.set(-2, 2.4, -2.4);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const root = new THREE.Group();   // вращается вместе с манекеном
  scene.add(root);

  let body = null;      // { mesh, index, parts, t }
  let feetY = 0;
  let height = 1;
  const worn = {};      // slot -> { id, mesh, triangles, anim }
  let disposed = false;
  let raf = 0;
  let needsRender = true;
  let spin = 0;

  // Камера подбирается так, чтобы манекен целиком помещался в кадр при любом повороте.
  const fit = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (body) {
      const radius = body.radius + 0.04;
      const top = feetY + height + 0.04;
      const bottom = Math.min(0, feetY) - 0.02;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
      const distance = Math.max((top - bottom) / 2 / Math.tan(vFov / 2), radius / Math.tan(hFov / 2)) + radius;
      const centreY = (top + bottom) / 2;
      camera.position.set(0, centreY + 0.05, distance);
      camera.lookAt(0, centreY, 0);
    }
    camera.updateProjectionMatrix();
    needsRender = true;
  };

  const loader = new GLTFLoader();
  const ready = new Promise((resolve, reject) => {
    loader.load(MODEL_URL, (gltf) => {
      if (disposed) return;
      gltf.scene.updateMatrixWorld(true);
      const meshes = [];
      gltf.scene.traverse((child) => { if (child.isMesh) meshes.push(child); });
      // Подставка — меньший меш, корпус — больший.
      meshes.sort((a, b) => a.geometry.attributes.position.count - b.geometry.attributes.position.count);
      const [stand, shell] = meshes;

      const geometry = smoothBody(shell);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      feetY = box.min.y;
      height = box.max.y - box.min.y;
      const centre = box.getCenter(new THREE.Vector3());
      geometry.translate(-centre.x, 0, -centre.z);

      const position = geometry.attributes.position;
      const t = new Float32Array(position.count);
      let radius = 0;
      for (let i = 0; i < position.count; i += 1) {
        t[i] = (position.getY(i) - feetY) / height;
        radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)));
      }
      const index = Array.from(geometry.index.array);
      const material = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.5, metalness: 0.02 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);

      const base = stand.clone();
      base.material = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.4, metalness: 0.3 });
      base.applyMatrix4(new THREE.Matrix4().makeTranslation(-centre.x, 0, -centre.z));
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const arm = markArms(position.array, index);
      body = { mesh, index, t, arm, radius, geometry };
      fit();
      resolve();
      onReady?.();
    }, undefined, reject);
  });

  /** Оболочка вещи: покрытые треугольники тела, отодвинутые по нормали. */
  function buildGarment(slot, product) {
    const { geometry, t } = body;
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const covered = new Uint8Array(position.count);
    for (let i = 0; i < position.count; i += 1) covered[i] = covers(slot, product, position.getX(i), t[i], body.arm[i] === 1) ? 1 : 0;
    const triangles = [];
    for (let i = 0; i < body.index.length; i += 3) {
      const [a, b, c] = [body.index[i], body.index[i + 1], body.index[i + 2]];
      if (covered[a] && covered[b] && covered[c]) triangles.push(i / 3);
    }
    const map = new Map();
    const pos = [];
    const nor = [];
    const uv = [];
    const tri = [];
    const thickness = CUT[slot].thickness;
    const vertex = (i) => {
      if (map.has(i)) return map.get(i);
      const nx = normal.getX(i); const ny = normal.getY(i); const nz = normal.getZ(i);
      let x = position.getX(i) + nx * thickness;
      let y = position.getY(i) + ny * thickness;
      let z = position.getZ(i) + nz * thickness;
      if (slot === 'shoes') {
        // Носок вытянут вперёд, подошва чуть ниже стопы.
        if (z > 0) z += 0.03 * Math.max(0, 1 - t[i] / CUT.shoes.to);
        y = Math.max(y, feetY - 0.004);
      }
      // Развёртка по цилиндру: узор ткани идёт по кругу без шва и по высоте.
      uv.push(Math.atan2(x, z) / (2 * Math.PI) + 0.5, t[i]);
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
      const id = pos.length / 3 - 1;
      map.set(i, id);
      return id;
    };
    for (const triangle of triangles) {
      tri.push(vertex(body.index[triangle * 3]), vertex(body.index[triangle * 3 + 1]), vertex(body.index[triangle * 3 + 2]));
    }
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shell.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    shell.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    shell.setIndex(tri);
    const mesh = new THREE.Mesh(shell, fabricMaterial(slot, product));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, triangles: new Set(triangles) };
  }

  /** Тело рисуется только там, где его не закрывает надетая и уже севшая вещь. */
  function updateBody() {
    const hidden = new Set();
    for (const entry of Object.values(worn)) {
      if (entry.settled) entry.triangles.forEach((triangle) => hidden.add(triangle));
    }
    const visible = [];
    for (let i = 0; i < body.index.length; i += 3) {
      if (!hidden.has(i / 3)) visible.push(body.index[i], body.index[i + 1], body.index[i + 2]);
    }
    body.geometry.setIndex(visible);
    needsRender = true;
  }

  // Надевание: маска (плоскость отсечения) идёт сверху вниз для верха и куртки,
  // снизу вверх для джинсов и обуви; вещь при этом «садится» — сжимается к телу.
  const DRESS = {
    tops: { duration: 720, fromTop: true, lift: 0.05, puff: 1.08 },
    outerwear: { duration: 820, fromTop: true, lift: 0.07, puff: 1.1 },
    jeans: { duration: 720, fromTop: false, lift: -0.05, puff: 1.04 },
    shoes: { duration: 480, fromTop: false, lift: 0.03, puff: 1.05 },
  };
  const ease = (x) => 1 - (1 - x) ** 3;

  function clipRange(slot) {
    const cut = CUT[slot];
    return [feetY + Math.max(cut.from, 0) * height - 0.05, feetY + cut.to * height + 0.05];
  }

  function animateEntry(entry, now) {
    const { anim, mesh, slot } = entry;
    const spec = DRESS[slot];
    const p = Math.min(1, Math.max(0, (now - anim.start) / spec.duration));
    const e = ease(p);
    const [low, high] = clipRange(slot);
    const plane = mesh.material.clippingPlanes[0];
    const progress = anim.out ? 1 - e : e;
    if (spec.fromTop) {
      plane.normal.set(0, 1, 0);
      plane.constant = -(high - (high - low) * progress);
    } else {
      plane.normal.set(0, -1, 0);
      plane.constant = low + (high - low) * progress;
    }
    const settle = anim.out ? e : 1 - e;
    mesh.position.y = spec.lift * settle;
    const s = 1 + (spec.puff - 1) * settle;
    mesh.scale.set(s, 1, s);
    if (p >= 1) {
      entry.anim = null;
      if (anim.out) {
        root.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.bumpMap?.dispose();
        mesh.material.dispose();
      } else {
        entry.settled = true;
        plane.constant = 10;
        plane.normal.set(0, 1, 0);
      }
      return true;
    }
    return false;
  }

  const leaving = new Set();

  async function applyLook(look, { animate = true } = {}) {
    await ready;
    if (disposed) return;
    const now = performance.now();
    let delay = 0;
    let changed = false;
    for (const slot of ['jeans', 'shoes', 'tops', 'outerwear']) {
      const id = look[slot] || null;
      const current = worn[slot];
      if (current?.id === id) continue;
      changed = true;
      if (current) {
        delete worn[slot];
        current.settled = false;
        if (animate) {
          current.anim = { start: now, out: true };
          leaving.add(current);
        } else {
          root.remove(current.mesh);
        }
      }
      if (!id) continue;
      const product = productById(id);
      const { mesh, triangles } = buildGarment(slot, product);
      const entry = { id, slot, mesh, triangles, settled: !animate, anim: animate ? { start: now + delay + (current ? 200 : 0), out: false } : null };
      if (animate) {
        animateEntry(entry, now);
        delay += 140;
      }
      root.add(mesh);
      worn[slot] = entry;
    }
    if (changed) updateBody();
    needsRender = true;
  }

  const tick = (now) => {
    if (disposed) return;
    let settledNow = false;
    for (const entry of Object.values(worn)) {
      if (entry.anim && now >= entry.anim.start - 1) {
        if (animateEntry(entry, now)) settledNow = true;
        needsRender = true;
      }
    }
    for (const entry of leaving) {
      if (animateEntry(entry, now)) leaving.delete(entry);
      needsRender = true;
    }
    if (settledNow) updateBody();
    const target = THREE.MathUtils.degToRad(spin);
    if (Math.abs(root.rotation.y - target) > 1e-4) {
      root.rotation.y += (target - root.rotation.y) * 0.35;
      needsRender = true;
    }
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const observer = new ResizeObserver(fit);
  observer.observe(host);
  fit();

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    scene.traverse((child) => {
      child.geometry?.dispose();
      if (child.material) {
        child.material.bumpMap?.dispose();
        child.material.dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
  signal?.addEventListener('abort', dispose, { once: true });

  return {
    ready,
    applyLook,
    /** Угол поворота в градусах; положительный — как жест вправо. */
    setAngle(angle) { spin = angle; },
    dispose,
  };
}
