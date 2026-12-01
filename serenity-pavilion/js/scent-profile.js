/**
 * scent-profile.js — Serenity Pavilion: tek imza koku, EEG verisiyle kurgulanmış mekân.
 *
 * VERİ KAYNAĞI
 *   Ekibin geliştirdiği koku, bir katılımcıya (Student_A) 16.11.2026 12:47'de
 *   ~285 sn koklatılırken alınan EEG kaydı (1 Hz; attention, meditation, calm,
 *   arousal; 0–100). 286 örneğin 231'i geçerli (valid = 1); aşağıdaki tüm
 *   ortalamalar yalnızca geçerli örneklerden hesaplanmıştır.
 *   Ham veri repoya KONMAZ (kişisel veri); yalnızca özet değerler buradadır.
 *   Yeniden hesaplamak için: python3 tools/analyze_eeg.py <kayıt.csv>
 *
 * BULGU (meditasyonun zaman eğrisi)
 *   0–60 sn   Alışma       meditasyon 38.8
 *   60–90 sn  Yükseliş     dikkat artıyor (44.8), meditasyon 37.4
 *   90–130 sn ZİRVE        meditasyon 55.3, dikkat 48.5 → sakin ama odaklı
 *   130–210   Doygunluk    meditasyon 28.3 (en düşük; 30 sn ort. dip ≈ 148. sn)
 *   210–285   Toparlanma   meditasyon 40.8
 *
 * MEKÂNSAL ÇEVİRİ
 *   Rota bu eğriyi takip eder: alışma galerisi (düşük doz) → dinlenme odası
 *   (tam doz, zirve) → nefes avlusu (KOKUSUZ, doygunluğu sıfırlar) →
 *   toparlanma odası (orta doz, ikinci yükseliş).
 *
 * SINIRLAR: Tek katılımcı, tek oturum, kokusuz kontrol (baseline) kaydı yok.
 *   Eğrideki değişimin kokudan mı, zamandan/alışmadan mı kaynaklandığı bu
 *   veriyle ayrılamaz. Faz sınırları yeni kayıtlarla güncellenmelidir.
 *
 * Bu dosya Three.js'e bağımlı değildir (Node testlerinde çalışır).
 * Koordinatlar GERÇEK BİNA METRESİ (kuzey = −Z). rect = [xMin, zMin, xMax, zMax]
 */

import { BLEND, blendColor } from './parameter-atlas.js';

export const SCENT_PROFILE_META = Object.freeze({
  name: 'Serenity Pavilion',
  status: 'analysis', // 'placeholder' | 'analysis'
  statusLabel: 'EEG verisi: 1 katılımcı, 1 oturum',
  version: 2,
});

/** Ekibin kokusu ve EEG özeti. */
export const SIGNATURE_SCENT = Object.freeze({
  name: 'Bizim Koku',
  blend: BLEND.asWritten,
  session: 'Student_A · 16.11.2026 12:47 · 285 sn',
  samples: { total: 286, valid: 231 },
  overall: { attention: 39.3, meditation: 38.2, calm: 41.8, arousal: 54.9 },
  /** Faz sınırları: kümülatif maruziyet saniyesi. */
  phases: Object.freeze([
    { id: 'adapt', name: 'Alışma', from: 0, to: 60, attention: 36.0, meditation: 38.8 },
    { id: 'rise', name: 'Yükseliş', from: 60, to: 90, attention: 44.8, meditation: 37.4 },
    { id: 'peak', name: 'Zirve', from: 90, to: 130, attention: 48.5, meditation: 55.3 },
    { id: 'saturation', name: 'Doygunluk', from: 130, to: 210, attention: 40.1, meditation: 28.3 },
    { id: 'recovery', name: 'Toparlanma', from: 210, to: Infinity, attention: 34.5, meditation: 40.8 },
  ]),
  /** 10 sn'lik ortalamalar (veri duvarı için). t = dilim başlangıcı (sn). */
  curve: Object.freeze({
    t: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280],
    meditation: [39.7, 33.8, 27.0, 51.6, 49.5, 29.4, 29.6, 39.8, 43.4, 40.4, 66.6, 63.9, 51.1, 17.9, 35.8, 31.8, 22.3, 35.4, 23.0, 28.8, 33.4, 26.1, 49.1, 39.2, 35.8, 45.2, 51.1, 45.8, 36.3],
    attention: [23.8, 30.1, 42.3, 29.3, 36.5, 53.5, 42.2, 40.2, 52.7, 52.6, 48.9, 53.0, 42.0, 53.1, 51.5, 40.3, 46.7, 24.8, 24.1, 39.1, 37.5, 47.2, 41.3, 33.0, 36.9, 18.2, 26.8, 34.7, 36.1],
  }),
  /** Karışım payları ağırlıklı renk (görsel kimlik; algı iddiası değil). */
  color: blendColor(),
});

/**
 * Mekân bölgeleri. `dose` 0..1: difüzör yoğunluğu (0 = kokusuz).
 * Sıra önemlidir: sınırdaki nokta listede önce gelen bölgeye atanır.
 */
export const SCENT_ZONES = Object.freeze([
  {
    id: 'rest',
    name: 'Dinlenme Odası',
    short: 'Dinlenme',
    dose: 1.0,
    phase: 'peak',
    note: 'Tam doz · zirve 90–130 sn',
    mood: 'Meditasyonun zirve yaptığı aşama için tasarlandı',
    color: 0xcdbbe0, // lavanta ağırlıklı karışım tonu
    rect: [-10, -20, -4, -8],
  },
  {
    id: 'recovery',
    name: 'Toparlanma Odası',
    short: 'Toparlanma',
    dose: 0.5,
    phase: 'recovery',
    note: 'Orta doz · ikinci yükseliş',
    mood: 'Nefes molasından sonra kokuya yumuşak dönüş',
    color: 0xbfcda8, // adaçayı tonu
    rect: [4, -20, 10, -8],
  },
  {
    id: 'breath',
    name: 'Nefes Avlusu',
    short: 'Nefes',
    dose: 0,
    phase: 'saturation',
    note: 'Kokusuz · doygunluğu sıfırlar',
    mood: 'Açık hava; koku alışmasını kırmak için',
    color: 0xa9d9cf, // mint / açık hava tonu
    rect: [-4, -20, 4, -8],
  },
  {
    id: 'threshold',
    name: 'Alışma Galerisi',
    short: 'Alışma',
    dose: 0.35,
    phase: 'adapt',
    note: 'Düşük doz · ilk 60 sn',
    mood: 'Kokuyla tanışma',
    color: 0xefe2cc, // badem tonu
    rect: [-10, -8, 10, -4],
  },
  {
    id: 'garden',
    name: 'Yaklaşım Bahçesi',
    short: 'Bahçe',
    dose: 0,
    phase: null,
    note: 'Kokusuz · nötr başlangıç',
    mood: 'Burnu dinlendirerek yaklaşma',
    color: 0xcfe0c4,
    rect: [-10, -4, 10, 4],
  },
]);

export function zoneAt(x, z, zones = SCENT_ZONES) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const zone of zones) {
    const [x0, z0, x1, z1] = zone.rect;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return zone;
  }
  return null;
}

export function zoneCenter(zone) {
  const [x0, z0, x1, z1] = zone.rect;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}

/** Kümülatif maruziyet saniyesine karşılık gelen veri fazı. */
export function phaseAt(exposureS, phases = SIGNATURE_SCENT.phases) {
  const e = Math.max(0, Number.isFinite(exposureS) ? exposureS : 0);
  return phases.find((p) => e >= p.from && e < p.to) ?? phases[phases.length - 1];
}

/**
 * Maruziyet sayacı. Kokulu bölgede doz oranında artar; kokusuz bölgede
 * (burun dinlenirken) RECOVERY_RATE ile azalır. Ölçüm "tam doz eşdeğeri sn".
 */
export const RECOVERY_RATE = 1.5;

export function stepExposure(exposureS, zone, dt) {
  const step = Math.min(Math.max(dt, 0), 0.5);
  const dose = zone?.dose ?? 0;
  if (dose > 0) return exposureS + step * dose;
  return Math.max(0, exposureS - step * RECOVERY_RATE);
}

/** Maruziyete göre kısa öneri (VR HUD ve debug için). */
export function exposureAdvice(exposureS, zone) {
  const p = phaseAt(exposureS);
  if (p.id === 'saturation' && (zone?.dose ?? 0) > 0) return 'Doygunluk → Nefes Avlusu';
  if (p.id === 'peak') return 'Zirve aralığı';
  if ((zone?.dose ?? 0) === 0 && exposureS > 0) return 'Burun dinleniyor';
  return p.name;
}

export function formatSeconds(s) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

export function describeZone(zone, exposureS = 0) {
  const exp = `maruziyet ${formatSeconds(exposureS)} · ${phaseAt(exposureS).name}`;
  if (!zone) return `Açık alan · ${exp}`;
  return `${zone.name} — ${zone.note} · ${exp}`;
}

// ---------------------------------------------------------------------------
// Canlı eşleme: maruziyet süresi → kayıttaki meditasyon değeri → n ∈ [0, 1]
// ---------------------------------------------------------------------------

const MED = SIGNATURE_SCENT.curve.meditation;
/** Normalizasyon penceresi: 10 sn ortalamalarının kayıt içi min/max'ı. */
export const MEDITATION_RANGE = Object.freeze({ min: Math.min(...MED), max: Math.max(...MED) });

/**
 * Kümülatif maruziyet (sn) anındaki meditasyon değeri. 10 sn dilim ortaları
 * arasında doğrusal ara değerleme; kayıt dışına taşan süre uçlara sabitlenir.
 */
export function meditationAt(exposureS, curve = SIGNATURE_SCENT.curve) {
  const { t, meditation } = curve;
  const x = Number.isFinite(exposureS) ? exposureS : 0;
  const mid = (i) => t[i] + 5;
  if (x <= mid(0)) return meditation[0];
  const last = t.length - 1;
  if (x >= mid(last)) return meditation[last];
  for (let i = 0; i < last; i++) {
    if (x <= mid(i + 1)) {
      const k = (x - mid(i)) / (mid(i + 1) - mid(i));
      return meditation[i] + (meditation[i + 1] - meditation[i]) * k;
    }
  }
  return meditation[last];
}

/** Min–max normalizasyon, [0, 1] aralığına sınırlı. */
export function normalizeMeditation(value, range = MEDITATION_RANGE) {
  const span = range.max - range.min || 1;
  return Math.min(1, Math.max(0, (value - range.min) / span));
}
