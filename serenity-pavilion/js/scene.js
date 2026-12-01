/**
 * scene.js — 1:70 ölçek sistemi, Serenity Pavilion örnek maketi ve GLB/GLTF yükleyici.
 *
 * DÖRT AYRI KAVRAM (README'de ayrıntılı):
 *  1) Gerçek bina ölçüsü (tasarım metresi)        örn. duvar 3.00 m
 *  2) Maket ölçüsü = gerçek / 70 ("model birimi")  örn. duvar 0.0429 m
 *  3) Tracking space (WebXR, daima gerçek metre)   baş/el pozları
 *  4) Görüntü ölçeği (viewScale): maket kökünü dünyaya yerleştiren çarpan
 *
 * İnsan perspektifi için maket kökü 70 kat büyütülür (viewScale = 70).
 * Kamera/baş pozuna HİÇBİR ölçek uygulanmaz; 1 m fiziksel baş hareketi
 * maket içinde 1/70 m = 1.43 cm'ye, yani gerçek binada 1 m'ye karşılık gelir.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SCENT_ZONES, SIGNATURE_SCENT } from './scent-profile.js';
import { BLEND } from './parameter-atlas.js';

export const SCALE = Object.freeze({
  /** Maket ölçeği paydası (1:70) */
  denominator: 70,
  /** Ölçek oranı (maket / gerçek) */
  ratio: 1 / 70,
  /** Referans insan boyu (m, gerçek) */
  humanHeight: 1.7,
  /** Referans göz yüksekliği (m, gerçek) — yalnızca masaüstü kamerası ve referans figür için */
  eyeHeight: 1.6,
  /** Ölçeklenmiş göz yüksekliği (maket birimi) = 1.60 / 70 ≈ 0.02286 */
  get scaledEyeHeight() { return this.eyeHeight / this.denominator; },
});

/** Gerçek metre → maket birimi */
export const toModel = (realMeters) => realMeters / SCALE.denominator;

export const VIEW_MODES = Object.freeze({
  human: {
    id: 'human',
    label: 'İnsan perspektifi',
    viewScale: SCALE.denominator, // maket ×70 → gerçek boyut algısı
  },
  maquette: {
    id: 'maquette',
    label: 'Maket görünümü',
    viewScale: 1, // maketi masadaki fiziksel boyutuyla gör
  },
});

/**
 * Maket kökünü (modelRoot) yönetir. Tüm mimari içerik bu kökün altında,
 * MAKET BİRİMİNDE durur. Ölçek değişimi yalnızca bu kökün scale değerini
 * değiştirir; rig/kamera/el verisine dokunmaz.
 */
export class ScaleSystem {
  constructor(scene) {
    this.modelRoot = new THREE.Group();
    this.modelRoot.name = 'modelRoot (maket birimi)';
    scene.add(this.modelRoot);
    this.mode = VIEW_MODES.human;
    this.apply();
  }

  get viewScale() { return this.mode.viewScale; }

  apply() {
    this.modelRoot.scale.setScalar(this.mode.viewScale);
    this.modelRoot.updateMatrixWorld(true);
  }

  /**
   * Görünüm modunu değiştirir ve rig'i maket içindeki AYNI noktada tutar.
   * Maket kökü dünya orijininde olduğundan: p_world = p_model × viewScale.
   */
  setMode(modeId, rig) {
    const next = VIEW_MODES[modeId];
    if (!next || next === this.mode) return;
    const k = next.viewScale / this.mode.viewScale;
    if (rig) {
      rig.position.x *= k;
      rig.position.z *= k; // y (zemin) 0'da kalır; baş yüksekliği tracking'den gelir
      rig.updateMatrixWorld();
    }
    this.mode = next;
    this.apply();
  }

  /** Dünya uzayındaki bir noktanın maket birimindeki karşılığı. */
  worldToModel(v, target = new THREE.Vector3()) {
    return target.copy(v).divideScalar(this.viewScale);
  }

  /** Dünya uzayındaki bir noktanın gerçek bina metresindeki karşılığı. */
  worldToReal(v, target = new THREE.Vector3()) {
    return this.worldToModel(v, target).multiplyScalar(SCALE.denominator);
  }

  get label() {
    return `1:${SCALE.denominator} · ${this.mode.label} (maket ×${this.mode.viewScale})`;
  }
}

// ---------------------------------------------------------------------------
// Serenity Pavilion — rahatlatıcı örnek mekân (tek draw call, vertex color)
// ---------------------------------------------------------------------------
//
// Tasarım ilkeleri (README > "Mekân tasarımı"):
//  - Yavaşlama dizisi: bahçe → alçak tavanlı eşik → gökyüzüne açık su avlusu
//    → korunaklı dinlenme odaları (prospect–refuge: odalardan avlu görülür).
//  - Biyofilik öğeler: su yüzeyi, ağaçlar, lavanta tarhları, ahşap çıta.
//  - Düşük doygunluklu, sıcak palet; sert kontrast ve parlak renk yok.
//  - Tek imza koku; rota EEG eğrisini izler (js/scent-profile.js):
//    alışma galerisi → dinlenme odası (zirve) → nefes avlusu (kokusuz) → toparlanma odası.
//    Difüzörler yalnızca kokulu bölgelerdedir.

const COLORS = {
  ground: 0x8e9c7e,
  grass: 0x7f9466,
  floor: 0xe7e0d4,
  path: 0xcfc6b6,
  wall: 0xf3eee6,
  wallOuter: 0xe9e1d3,
  roof: 0xcbbfac,
  frame: 0x7a6a58,
  door: 0xa37b55,
  wood: 0xb08562,
  woodDark: 0x8a6446,
  linen: 0xefe9f2,
  stone: 0xd8d0c2,
  poolBed: 0x3f6f73,
  terracotta: 0xc0866a,
  leaf: 0x6f8f5a,
  leafDark: 0x52704a,
  blossom: 0xece6da,
  almondBlossom: 0xf3dfe3,
  lavender: 0x9d86c4,
  mint: 0x6fae8f,
  sage: 0x9aa98a,
  sageLeaf: 0x95a585,
  sage: 0x9aa98a,
  diffuser: 0xfafafa,
  refBox: 0x8d6fb8,
  human: 0x4a5160,
  arrow: 0x2b6cb0,
  arrowRight: 0xdd6b20,
  arrowLeft: 0x38a169,
  rulerA: 0x222222,
  rulerB: 0xfafafa,
};

/**
 * Geometrileri renk gruplarıyla toplar; sonunda tek BufferGeometry'e birleştirir.
 * Tüm ölçüler GERÇEK metre olarak verilir ve toModel() ile maket birimine çevrilir.
 */
class GeometryBatch {
  constructor() {
    this.parts = [];
    this._color = new THREE.Color();
  }

  _push(geo, color) {
    const g = geo; // tüm üretilen geometriler indekslidir (mergeGeometries için şart)
    const count = g.attributes.position.count;
    const c = this._color.setHex(color);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
  }

  /** Eksen hizalı kutu: merkez XZ ve taban yüksekliği y0, gerçek metre. */
  box(cx, cz, w, d, h, color, y0 = 0, rotY = 0) {
    const geo = new THREE.BoxGeometry(toModel(w), toModel(h), toModel(d));
    if (rotY) geo.rotateY(rotY);
    geo.translate(toModel(cx), toModel(y0 + h / 2), toModel(cz));
    this._push(geo, color);
  }

  /** Zemine yatık düz şekil (ok vb.) */
  flatShape(shape, cx, cz, rotY, color, y = 0.01) {
    const geo = new THREE.ShapeGeometry(shape);
    geo.scale(toModel(1), toModel(1), toModel(1));
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(rotY);
    geo.translate(toModel(cx), toModel(y), toModel(cz));
    this._push(geo, color);
  }

  cylinder(cx, cz, r, h, color, y0 = 0, seg = 10, rTop = r) {
    const geo = new THREE.CylinderGeometry(toModel(rTop), toModel(r), toModel(h), seg);
    geo.translate(toModel(cx), toModel(y0 + h / 2), toModel(cz));
    this._push(geo, color);
  }

  cone(cx, cz, r, h, color, y0 = 0, seg = 10) {
    const geo = new THREE.ConeGeometry(toModel(r), toModel(h), seg);
    geo.translate(toModel(cx), toModel(y0 + h / 2), toModel(cz));
    this._push(geo, color);
  }

  sphere(cx, cy, cz, r, color, wSeg = 10, hSeg = 8) {
    const geo = new THREE.SphereGeometry(toModel(r), wSeg, hSeg);
    geo.translate(toModel(cx), toModel(cy), toModel(cz));
    this._push(geo, color);
  }

  build(material) {
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    merged.computeBoundingSphere();
    return new THREE.Mesh(merged, material);
  }
}

const DOOR_H = 2.1;

/** X ekseni boyunca duvar; doors: [[x0,x1], …] kapı boşlukları */
function wallAlongX(batch, z, x0, x1, doors, H, T, color, frames) {
  const segs = [];
  let cur = x0;
  for (const [a, b] of [...doors].sort((p, q) => p[0] - q[0])) {
    if (a > cur) segs.push([cur, a]);
    cur = b;
    frames.push({ axis: 'x', c: (a + b) / 2, fixed: z, w: b - a, T });
  }
  if (cur < x1) segs.push([cur, x1]);
  for (const [a, b] of segs) batch.box((a + b) / 2, z, b - a, T, H, color);
  for (const [a, b] of doors) batch.box((a + b) / 2, z, b - a, T, H - DOOR_H, color, DOOR_H); // lento
}

/** Z ekseni boyunca duvar */
function wallAlongZ(batch, x, z0, z1, doors, H, T, color, frames) {
  const segs = [];
  let cur = z0;
  for (const [a, b] of [...doors].sort((p, q) => p[0] - q[0])) {
    if (a > cur) segs.push([cur, a]);
    cur = b;
    frames.push({ axis: 'z', c: (a + b) / 2, fixed: x, w: b - a, T });
  }
  if (cur < z1) segs.push([cur, z1]);
  for (const [a, b] of segs) batch.box(x, (a + b) / 2, T, b - a, H, color);
  for (const [a, b] of doors) batch.box(x, (a + b) / 2, T, b - a, H - DOOR_H, color, DOOR_H);
}

/**
 * Kapı kasası. Dar boşluklarda (≤ 1.4 m) 90° açık kapı kanadı eklenir;
 * geniş geçişler (avlu açıklıkları) kanatsız, yalnızca kasalıdır.
 */
function addDoorFrame(batch, f, openSide = 1) {
  const fw = 0.06;
  const depth = f.T + 0.04;
  const half = f.w / 2;
  const leafW = f.w - 2 * fw;
  const withLeaf = f.w <= 1.4;
  if (f.axis === 'x') {
    batch.box(f.c - half + fw / 2, f.fixed, fw, depth, DOOR_H, COLORS.frame);
    batch.box(f.c + half - fw / 2, f.fixed, fw, depth, DOOR_H, COLORS.frame);
    batch.box(f.c, f.fixed, f.w, depth, fw, COLORS.frame, DOOR_H - fw);
    if (withLeaf) batch.box(f.c - half + fw, f.fixed + openSide * leafW / 2, 0.04, leafW, DOOR_H - fw, COLORS.door);
  } else {
    batch.box(f.fixed, f.c - half + fw / 2, depth, fw, DOOR_H, COLORS.frame);
    batch.box(f.fixed, f.c + half - fw / 2, depth, fw, DOOR_H, COLORS.frame);
    batch.box(f.fixed, f.c, depth, f.w, fw, COLORS.frame, DOOR_H - fw);
    if (withLeaf) batch.box(f.fixed + openSide * leafW / 2, f.c - half + fw, leafW, 0.04, DOOR_H - fw, COLORS.door);
  }
}

function addHuman(batch, x, z) {
  // 1.70 m referans figür: bacak+gövde silindiri ve baş küresi
  batch.cylinder(x, z, 0.18, 1.48, COLORS.human, 0, 8);
  batch.sphere(x, 1.59, z, 0.11, COLORS.human);
}

/** Saksı + yuvarlak bitki */
function addPottedPlant(batch, x, z, leaf = COLORS.leaf, r = 0.3) {
  batch.cylinder(x, z, r * 0.7, 0.4, COLORS.terracotta, 0, 10, r * 0.85);
  batch.sphere(x, 0.4 + r * 0.8, z, r, leaf);
}

/** Zeytin benzeri yayvan ağaç */
function addTree(batch, x, z, h = 2.4, canopy = 1.2) {
  batch.cylinder(x, z, 0.14, h, COLORS.woodDark, 0, 8, 0.1);
  batch.sphere(x, h + canopy * 0.4, z, canopy, COLORS.leaf, 12, 8);
  batch.sphere(x + canopy * 0.55, h + canopy * 0.1, z + canopy * 0.3, canopy * 0.65, COLORS.leafDark);
  batch.sphere(x - canopy * 0.5, h + canopy * 0.2, z - canopy * 0.35, canopy * 0.6, COLORS.leafDark);
}

/** Badem ağacı (çiçekli) — karışımın 1. bileşeni */
function addAlmondTree(batch, x, z) {
  batch.cylinder(x, z, 0.08, 1.1, COLORS.woodDark, 0, 6);
  batch.sphere(x, 1.65, z, 0.72, COLORS.almondBlossom, 10, 8);
  batch.sphere(x + 0.35, 1.45, z + 0.2, 0.42, COLORS.blossom, 8, 6);
}

/** Alçak ot kümesi (mint / adaçayı / lavanta tarhı) */
function addHerbBed(batch, cx, cz, w, d, color) {
  batch.box(cx, cz, w, d, 0.12, COLORS.woodDark, 0);
  const n = Math.max(1, Math.round(w / 0.45));
  const m = Math.max(1, Math.round(d / 0.45));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const x = cx - w / 2 + (i + 0.5) * (w / n);
      const z = cz - d / 2 + (j + 0.5) * (d / m);
      batch.sphere(x, 0.3, z, 0.22, color, 7, 5);
    }
  }
}

/** Selvi (6 m ölçek referansı) */
function addCypress(batch, x, z, h = 6) {
  batch.cylinder(x, z, 0.12, 0.6, COLORS.woodDark, 0, 6);
  batch.cone(x, z, 0.65, h - 0.4, COLORS.leafDark, 0.4, 10);
}

/** Koku difüzörü (oda içinde küçük beyaz seramik) */
function addDiffuser(batch, x, z, y0) {
  batch.cylinder(x, z, 0.07, 0.18, COLORS.diffuser, y0, 10, 0.05);
}

function arrowShape(len = 1.6, width = 0.5) {
  const s = new THREE.Shape();
  const hw = width / 2;
  const head = width * 0.9;
  // ShapeGeometry XY düzleminde; rotateX(-90°) sonrası +Y → −Z (ileri) olur.
  s.moveTo(-hw * 0.5, -len / 2);
  s.lineTo(hw * 0.5, -len / 2);
  s.lineTo(hw * 0.5, len / 2 - head);
  s.lineTo(hw * 1.2, len / 2 - head);
  s.lineTo(0, len / 2);
  s.lineTo(-hw * 1.2, len / 2 - head);
  s.lineTo(-hw * 0.5, len / 2 - head);
  s.closePath();
  return s;
}

function makeLabel(text, {
  width = 2, height = 0.5, color = '#3d3a35', bg = 'rgba(250,247,240,0.88)', sub = '',
} = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round(512 * (height / width));
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sub) {
    ctx.font = `600 ${Math.round(c.height * 0.36)}px system-ui, sans-serif`;
    ctx.fillText(text, c.width / 2, c.height * 0.36, c.width - 16);
    ctx.globalAlpha = 0.75;
    ctx.font = `400 ${Math.round(c.height * 0.24)}px system-ui, sans-serif`;
    ctx.fillText(sub, c.width / 2, c.height * 0.74, c.width - 16);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = `600 ${Math.round(c.height * 0.5)}px system-ui, sans-serif`;
    ctx.fillText(text, c.width / 2, c.height / 2, c.width - 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(toModel(width), toModel(height)), mat);
  mesh.name = `label:${text}`;
  return mesh;
}

/**
 * Serenity Pavilion maketi. Plan (gerçek metre, kuzey = −Z):
 *
 *   z = −20 ┌──────────┬────────── ▢ ──────────┬────────────┐  (kuzey açıklığı → selvi manzarası)
 *           │ DİNLENME │    NEFES AVLUSU      │ TOPARLANMA │
 *           │  ODASI   ▢  (kokusuz, açık hava,▢   ODASI    │  pergola çatılı odalar
 *           │ tam doz  │   yansıtma havuzu)   │  orta doz  │
 *   z =  −8 ├────▢─────┴────── ▢▢▢▢ ─────────┴──────▢─────┤
 *           │     ALIŞMA GALERİSİ (düşük doz) · veri duvarı  │
 *   z =  −4 └──────────────────── ▢ ─────────────────────────┘  giriş
 *           x=−10      x=−4                x=4           x=10
 *                 YAKLAŞIM BAHÇESİ (kokusuz) · başlangıç (0,0)
 *
 *   Duvar 3.2 m, dış 0.25 m / iç 0.15 m. Kullanıcı (0, 0, 0)'da kuzeye bakar.
 */
export function buildSampleModel() {
  const group = new THREE.Group();
  group.name = 'sampleModel (1:70 maket · Serenity Pavilion)';
  const batch = new GeometryBatch();
  const H = 3.2;
  const T = 0.25;
  const Ti = 0.15;
  const frames = [];

  // --- Zemin ---------------------------------------------------------------
  batch.box(0, -12, 80, 80, 0.02, COLORS.ground, -0.02);
  batch.box(0, -12, 20.4, 16.4, 0.04, COLORS.floor, 0);             // pavyon döşemesi
  batch.box(-7, -14, 4.2, 7, 0.01, 0xd9cbb6, 0.04);                   // dinlenme odası halısı
  batch.box(7, -14, 4.2, 7, 0.01, 0xc4a17c, 0.04);                    // toparlanma: ahşap döşeme

  // Giriş yolu basamak taşları (başlangıç noktasından girişe)
  for (const z of [0.8, -0.2, -1.2, -2.2, -3.2]) batch.box(0, z, 1.6, 0.7, 0.04, COLORS.path, 0);

  // --- Duvarlar ------------------------------------------------------------
  wallAlongX(batch, -4, -10, 10, [[-0.8, 0.8]], H, T, COLORS.wallOuter, frames);    // güney (giriş)
  wallAlongX(batch, -20, -10, 10, [[-1.0, 1.0]], H, T, COLORS.wallOuter, frames);   // kuzey (manzara açıklığı)
  wallAlongZ(batch, -10, -20, -4, [], H, T, COLORS.wallOuter, frames);              // batı
  wallAlongZ(batch, 10, -20, -4, [], H, T, COLORS.wallOuter, frames);               // doğu
  // İç duvarlar: galeri / avlu ve odalar
  wallAlongX(batch, -8, -9.875, 9.875, [[-7.6, -6.4], [-2, 2], [6.4, 7.6]], H, Ti, COLORS.wall, frames);
  wallAlongZ(batch, -4, -19.875, -8, [[-15, -13]], H, Ti, COLORS.wall, frames);
  wallAlongZ(batch, 4, -19.875, -8, [[-15, -13]], H, Ti, COLORS.wall, frames);
  for (const f of frames) addDoorFrame(batch, f, f.axis === 'x' ? -1 : 1);

  // --- Çatılar -------------------------------------------------------------
  // Galeri: alçak, kapalı çatı (sıkıştırma → avluda açılma hissi)
  batch.box(0, -6, 20.8, 4.8, 0.2, COLORS.roof, H);
  // Odalar: ahşap pergola çıtaları (gölge/ışık süzgeci, maket görünümünde içi görünür)
  for (const cx of [-7, 7]) {
    batch.box(cx, -8.1, 6.6, 0.2, 0.25, COLORS.woodDark, H);         // kiriş
    batch.box(cx, -19.9, 6.6, 0.2, 0.25, COLORS.woodDark, H);
    for (let z = -8.6; z > -19.6; z -= 0.55) batch.box(cx, z, 6.6, 0.12, 0.18, COLORS.wood, H + 0.05);
  }

  // --- Alışma Galerisi (düşük doz; z ∈ [−8, −4]) ----------------------------
  batch.box(-5, -4.5, 2.4, 0.5, 0.45, COLORS.wood);                  // bank 45 cm
  batch.box(5, -4.5, 2.4, 0.5, 0.45, COLORS.wood);
  batch.box(-8.6, -6, 1.2, 0.7, 0.75, COLORS.woodDark);               // çay masası 75 cm
  addDiffuser(batch, -8.6, -6, 0.75);
  batch.box(8.8, -6, 0.8, 0.8, 1.70, COLORS.refBox);                  // 1.70 m referans kutu
  addPottedPlant(batch, -9.3, -7.3);
  addPottedPlant(batch, -9.3, -4.7);
  addPottedPlant(batch, 9.3, -4.7);
  addHuman(batch, 2.0, -6.0);

  // --- Nefes Avlusu (kokusuz; x ∈ [−4, 4], z ∈ [−20, −8]) -------------------
  // Yansıtma havuzu: taş çerçeve + koyu taban (su yüzeyi ayrı mesh)
  const px0 = -2.2, px1 = 2.2, pz0 = -17.2, pz1 = -10.8, rim = 0.2, rimH = 0.3;
  batch.box(0, pz1 - rim / 2, px1 - px0, rim, rimH, COLORS.stone);
  batch.box(0, pz0 + rim / 2, px1 - px0, rim, rimH, COLORS.stone);
  batch.box(px0 + rim / 2, (pz0 + pz1) / 2, rim, pz1 - pz0 - 2 * rim, rimH, COLORS.stone);
  batch.box(px1 - rim / 2, (pz0 + pz1) / 2, rim, pz1 - pz0 - 2 * rim, rimH, COLORS.stone);
  batch.box(0, (pz0 + pz1) / 2, px1 - px0 - 2 * rim, pz1 - pz0 - 2 * rim, 0.05, COLORS.poolBed, 0.04);
  // Çim yatakları + ağaç + çalılar
  batch.box(-3.0, -10.3, 1.4, 2.4, 0.08, COLORS.grass, 0.04);
  batch.box(3.0, -10.3, 1.4, 2.4, 0.08, COLORS.grass, 0.04);
  addTree(batch, -3.0, -10.3, 2.4, 1.2);
  batch.sphere(3.0, 0.45, -9.8, 0.45, COLORS.leaf);
  batch.sphere(2.9, 0.4, -10.8, 0.38, COLORS.leafDark);
  // Havuza bakan banklar
  batch.box(-3.2, -17.5, 0.5, 2.0, 0.45, COLORS.wood);
  batch.box(3.2, -17.5, 0.5, 2.0, 0.45, COLORS.wood);
  addPottedPlant(batch, -3.4, -19.3, COLORS.leafDark, 0.35);
  addPottedPlant(batch, 3.4, -19.3, COLORS.leafDark, 0.35);
  addHuman(batch, 1.6, -18.6);

  // --- Dinlenme Odası (tam doz; x ∈ [−10, −4]) ------------------------------
  for (const z of [-11.5, -16.5]) {
    batch.box(-8.6, z, 0.95, 2.05, 0.35, COLORS.wood);                // divan 45 cm
    batch.box(-8.6, z, 0.9, 2.0, 0.12, COLORS.linen, 0.35);
    batch.box(-8.6, z - 0.75, 0.75, 0.4, 0.12, 0xe6dccb, 0.47);       // yastık
  }
  batch.box(-8.6, -14, 0.5, 0.5, 0.5, COLORS.woodDark);               // yan sehpa 50 cm
  addDiffuser(batch, -8.6, -14, 0.5);
  batch.box(-9.65, -18.6, 0.4, 1.6, 2.0, COLORS.wood);                // kitaplık 200 cm
  for (const [x, z] of [[-4.6, -9.0], [-4.6, -19.2], [-9.3, -8.7]]) addPottedPlant(batch, x, z, COLORS.blossom, 0.28);

  // --- Toparlanma Odası (orta doz; x ∈ [4, 10]) -----------------------------
  for (let z = -19.5; z <= -8.5; z += 0.25) batch.box(9.79, z, 0.06, 0.1, 2.8, COLORS.wood); // ahşap çıta duvar
  batch.box(7.1, -14, 1.0, 1.0, 0.3, COLORS.woodDark);                // alçak masa 30 cm
  addDiffuser(batch, 7.1, -14, 0.3);
  for (const [x, z] of [[7.1, -12.9], [7.1, -15.1], [6.0, -14], [8.2, -14]]) {
    batch.cylinder(x, z, 0.35, 0.15, COLORS.sage, 0.05, 12);          // minder
  }
  batch.box(4.5, -11, 0.5, 2.4, 0.45, COLORS.wood);                   // duvar bankı
  addPottedPlant(batch, 9.2, -19.2, COLORS.leafDark, 0.35);
  addPottedPlant(batch, 9.2, -8.8, COLORS.leaf, 0.3);

  // --- Dış mekân ------------------------------------------------------------
  // Yaklaşım bahçesi (kokusuz) + alçak çit
  // Bahçe = karışımın botanik kaynakları (yalnızca temsil; kokusuz bölge)
  for (const [x, z] of [[-4.5, -2], [4.5, -2]]) addAlmondTree(batch, x, z);   // badem
  addHerbBed(batch, -2.2, 1.6, 1.8, 0.9, COLORS.mint);                        // mint
  addHerbBed(batch, 2.2, 1.6, 1.8, 0.9, COLORS.sageLeaf);                     // adaçayı
  addHerbBed(batch, -4.5, 1.0, 1.4, 1.4, COLORS.lavender);                    // lavanta
  addHerbBed(batch, 4.5, 1.0, 1.4, 1.4, COLORS.lavender);
  batch.box(-5.5, -3.45, 8.6, 0.6, 0.6, COLORS.leafDark);
  batch.box(5.5, -3.45, 8.6, 0.6, 0.6, COLORS.leafDark);
  // Batı cephesi boyunca lavanta tarhı (karışımın ana bileşeni)
  for (let z = -19; z <= -5; z += 1) {
    batch.box(-11.0, z, 0.7, 0.7, 0.12, COLORS.leafDark, 0);
    batch.sphere(-11.0, 0.35, z, 0.32, COLORS.lavender, 8, 6);
  }
  // Selviler: kuzey açıklığından görülen manzara + 6 m ölçek referansı
  addCypress(batch, 0, -26, 7);
  addCypress(batch, -6, -24, 5.5);
  addCypress(batch, 6, -24, 5.5);
  addCypress(batch, -13.5, -12, 6);

  // Ölçek: insan figürü + 10 m cetvel (1 m siyah/beyaz)
  addHuman(batch, 1.6, -1.0);
  for (let i = 0; i < 10; i++) {
    batch.box(-4.5 + i, 2.6, 1.0, 0.3, 0.03, i % 2 ? COLORS.rulerB : COLORS.rulerA, 0);
  }

  // Yön işaretleri
  const fwd = arrowShape(1.6, 0.5);
  batch.flatShape(fwd, 0, -1.6, 0, COLORS.arrow, 0.05);
  batch.flatShape(fwd, 0, -6.0, 0, COLORS.arrow, 0.05);
  batch.flatShape(fwd, 2.5, -1.0, -Math.PI / 2, COLORS.arrowRight);
  batch.flatShape(fwd, -2.5, -1.0, Math.PI / 2, COLORS.arrowLeft);

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = batch.build(material);
  mesh.name = 'architecture (merged)';
  group.add(mesh);

  // Su yüzeyi (ayrı malzeme: hafif parlak ve yarı saydam)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(toModel(px1 - px0 - 2 * rim), toModel(pz1 - pz0 - 2 * rim)),
    new THREE.MeshPhongMaterial({
      color: 0x7fb6bb, specular: 0xbfdede, shininess: 90, transparent: true, opacity: 0.82,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, toModel(0.24), toModel((pz0 + pz1) / 2));
  water.name = 'water';
  group.add(water);

  // Grid: 1 m gerçek = 1/70 m maket hücre (yumuşak, düşük opaklık)
  const grid = new THREE.GridHelper(toModel(60), 60, 0x5f6b55, 0x7d8a70);
  grid.position.set(0, toModel(0.005), toModel(-12));
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  grid.material.depthWrite = false;
  group.add(grid);

  // Etiketler (gerçek metre). Oda adları ve notaları scent-profile.js'ten gelir.
  const byId = Object.fromEntries(SCENT_ZONES.map((z) => [z.id, z]));
  const zoneLabel = (id) => ({ t: byId[id]?.name ?? id, sub: byId[id]?.note ?? '' });
  const labels = [
    { t: 'Serenity Pavilion', sub: 'Ölçek 1:70 — maket içinde insan gözü', p: [0, 2.65, -3.86], w: 3.6, h: 0.7, r: 0 },
    { ...zoneLabel('threshold'), p: [0, 2.65, -7.91], w: 3.0, h: 0.6, r: 0 },
    { ...zoneLabel('rest'), p: [-7, 2.65, -8.09], w: 2.4, h: 0.6, r: Math.PI },
    { ...zoneLabel('recovery'), p: [7, 2.65, -8.09], w: 2.4, h: 0.6, r: Math.PI },
    { ...zoneLabel('breath'), p: [0, 2.65, -19.86], w: 2.6, h: 0.6, r: 0 },
    { ...zoneLabel('garden'), p: [-5.2, 0.05, -0.9], w: 2.6, h: 0.6, r: 0, flat: true },
    { t: '1.70 m', p: [1.6, 1.95, -1.0], w: 0.9, h: 0.3, r: 0 },
    { t: 'Karışım', sub: BLEND.asWritten, p: [0, 0.05, 1.75], w: 2.6, h: 0.6, r: 0, flat: true },
    { t: '10 m (maket: 14.3 cm)', p: [0, 0.03, 3.15], w: 3.2, h: 0.4, r: 0, flat: true },
    { t: 'KUZEY ↑ İLERİ', p: [0, 0.06, -0.45], w: 1.6, h: 0.35, r: 0, flat: true },
    { t: '6 m', p: [-13.5, 6.4, -11.3], w: 0.8, h: 0.35, r: 0 },
  ];
  for (const l of labels) {
    const m = makeLabel(l.t, { width: l.w, height: l.h, sub: l.sub });
    if (l.flat) m.rotation.x = -Math.PI / 2;
    else m.rotation.y = l.r;
    m.position.set(toModel(l.p[0]), toModel(l.p[1]), toModel(l.p[2]));
    group.add(m);
  }

  // Veri duvarı: Alışma Galerisi'nde, iç duvarın güney yüzünde (x ∈ [−6.4, −2])
  const wall = makeDataWall(3.8, 1.3);
  wall.position.set(toModel(-4.2), toModel(1.55), toModel(-7.915));
  group.add(wall);

  return group;
}

/**
 * EEG meditasyon eğrisini ve fazları gösteren duvar paneli (tek draw call).
 * Veri: SIGNATURE_SCENT.curve (10 sn ortalamaları).
 */
function makeDataWall(width, height) {
  const W = 1024;
  const H = Math.round(W * (height / width));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const s = SIGNATURE_SCENT;
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(0, 0, W, H);

  const pad = { l: 70, r: 30, t: 92, b: 58 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const tMax = 290;
  const X = (t) => pad.l + (t / tMax) * pw;
  const Y = (v) => pad.t + ph - (v / 80) * ph;

  // Faz bantları
  const tint = { adapt: '#efe6d6', rise: '#ece2cf', peak: '#e7d3ad', saturation: '#dfe8ea', recovery: '#ece6d8' };
  ctx.textAlign = 'center';
  ctx.font = '600 20px system-ui, sans-serif';
  for (const p of s.phases) {
    const x0 = X(p.from);
    const x1 = X(Math.min(p.to, tMax));
    ctx.fillStyle = tint[p.id] ?? '#eee';
    ctx.fillRect(x0, pad.t, x1 - x0, ph);
    ctx.fillStyle = '#6b6457';
    ctx.fillText(p.name, (x0 + x1) / 2, pad.t + 26);
  }

  // Ortalama çizgisi
  ctx.strokeStyle = 'rgba(80,70,60,0.35)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad.l, Y(s.overall.meditation));
  ctx.lineTo(pad.l + pw, Y(s.overall.meditation));
  ctx.stroke();
  ctx.setLineDash([]);

  // Eğriler (dilim ortası)
  const line = (vals, color, lw) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = X(s.curve.t[i] + 5);
      if (i === 0) ctx.moveTo(x, Y(v)); else ctx.lineTo(x, Y(v));
    });
    ctx.stroke();
  };
  line(s.curve.attention, 'rgba(120,140,160,0.75)', 3);
  line(s.curve.meditation, '#7a5a3a', 6);

  // Eksen
  ctx.fillStyle = '#6b6457';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.textAlign = 'right';
  for (const v of [0, 40, 80]) ctx.fillText(String(v), pad.l - 10, Y(v) + 6);
  ctx.textAlign = 'center';
  for (const t of [0, 60, 120, 180, 240]) ctx.fillText(`${t} sn`, X(t), H - pad.b + 30);

  // Başlık
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3d3a35';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(`${s.name} — EEG yanıtı`, pad.l, 40);
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillStyle = '#6b6457';
  ctx.fillText(`${s.session} · meditasyon (kalın) ve dikkat · zirve 90–130 sn`, pad.l, 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(toModel(width), toModel(height)),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  mesh.name = 'dataWall';
  return mesh;
}

/**
 * Harici mimari modeli (.glb / .gltf) yükler.
 * @param {string} url  Sayfaya göre göreli veya mutlak URL
 * @param {{units?: 'maquette'|'real'}} opts
 *   - 'maquette': dosya zaten 1:70 maket boyutunda (1 birim = maket metresi)
 *   - 'real'    : dosya gerçek bina ölçüsünde (1 birim = gerçek metre) → ×1/70 uygulanır
 */
export async function loadArchitecturalModel(url, { units = 'real' } = {}) {
  const resolved = new URL(url, document.baseURI).href;
  const gltf = await new GLTFLoader().loadAsync(resolved);
  const root = gltf.scene;
  root.name = `gltf:${url}`;
  if (units === 'real') root.scale.setScalar(SCALE.ratio);
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = true;
    }
  });
  return root;
}

/** Bir nesneyi ve alt öğelerinin GPU kaynaklarını serbest bırakır. */
export function disposeObject(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}
