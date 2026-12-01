/**
 * parameter-atlas.js — Briefin "iki dallı parametre atlası" ve eşleme kuralları.
 *
 * Her parametre bir KANIT DURUMU taşır ve durumlar asla birleştirilmez:
 *   measured    ölçülmüş (cihaz kaydı)
 *   reported    ekip / katılımcı tarafından bildirilmiş
 *   documented  üretici / parti belgesiyle doğrulanmış
 *   literature  genel literatür bilgisi (bu partiye özgü değil)
 *   speculative varsayım / tasarım yorumu
 *   missing     henüz toplanmadı
 *
 * Bağımlılıksızdır; Node testlerinde ve tarayıcıda çalışır.
 */

export const EVIDENCE = Object.freeze({
  measured: { label: 'Ölçülmüş', en: 'measured', color: '#2f855a' },
  reported: { label: 'Bildirilmiş', en: 'reported', color: '#2b6cb0' },
  documented: { label: 'Belgelenmiş', en: 'documented', color: '#4a5568' },
  literature: { label: 'Literatür', en: 'literature-derived', color: '#805ad5' },
  speculative: { label: 'Spekülatif', en: 'speculative', color: '#c05621' },
  missing: { label: 'Eksik', en: 'missing', color: '#9b2c2c' },
});

/** Ekibin karışımı — not defterindeki haliyle. */
export const BLEND = Object.freeze({
  asWritten: '1 badem · 2 mint · 3 adaçayı · 4 lavanta',
  /** Rakamlar göreli pay (damla) olarak okunmuştur — ekipçe doğrulanmalı. */
  components: Object.freeze([
    { id: 'almond', name: 'Badem', en: 'Almond', part: 1, color: 0xefe2cc },
    { id: 'mint', name: 'Mint', en: 'Mint', part: 2, color: 0x9fd6c8 },
    { id: 'sage', name: 'Adaçayı', en: 'Sage', part: 3, color: 0xa9b893 },
    { id: 'lavender', name: 'Lavanta', en: 'Lavender', part: 4, color: 0xb7a3d1 },
  ]),
});

/** Göreli paylar → oranlar (toplam 1). Damla sayısından KONSANTRASYON hesaplanamaz. */
export function blendShares(components = BLEND.components) {
  const total = components.reduce((s, c) => s + c.part, 0);
  return components.map((c) => ({ id: c.id, name: c.name, share: total ? c.part / total : 0 }));
}

/** Paylarla ağırlıklı karışım rengi (yalnızca görsel kimlik; algı iddiası değil). */
export function blendColor(components = BLEND.components) {
  const total = components.reduce((s, c) => s + c.part, 0) || 1;
  let r = 0; let g = 0; let b = 0;
  for (const c of components) {
    const w = c.part / total;
    r += ((c.color >> 16) & 255) * w;
    g += ((c.color >> 8) & 255) * w;
    b += (c.color & 255) * w;
  }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/**
 * A / Malzeme & fizikokimya — B / Algı & psikoloji.
 * Her satır: parametre, değer, kanıt durumu, not.
 */
export const ATLAS = Object.freeze({
  A: Object.freeze([
    { group: 'A1', name: 'Karışım bileşenleri', value: 'Badem, mint, adaçayı, lavanta', evidence: 'reported', note: 'Ekip notu (23.11.2026).' },
    { group: 'A1', name: 'Karışım oranı', value: '1 : 2 : 3 : 4 (≈ %10 · %20 · %30 · %40)', evidence: 'speculative', note: 'Rakamlar pay/damla olarak yorumlandı; ekipçe doğrulanmalı.' },
    { group: 'A1', name: 'Badem', value: 'Muhtemelen tatlı badem (Prunus dulcis) yağı', evidence: 'speculative', note: 'Genellikle taşıyıcı yağdır ve kokusu zayıftır; uçucu yağ mı taşıyıcı mı belirtilmeli.' },
    { group: 'A1', name: 'Mint türü', value: 'Belirtilmedi (nane / pepermint?)', evidence: 'missing', note: 'Pepermint ve nane farklı ana bileşenlere sahiptir.' },
    { group: 'A1', name: 'Adaçayı türü', value: 'Belirtilmedi (S. officinalis / S. fruticosa?)', evidence: 'missing', note: 'Anadolu adaçayı çoğunlukla S. fruticosa\'dır.' },
    { group: 'A1', name: 'Lavanta türü', value: 'Belirtilmedi (L. angustifolia?)', evidence: 'missing', note: '' },
    { group: 'A1', name: 'Köken, hasat, damıtma, parti', value: 'Yok', evidence: 'missing', note: 'Sage Botanics\'ten parti bazlı köken bilgisi istenmeli.' },
    { group: 'A2', name: 'Bileşik aileleri', value: 'Lavanta: linalool, linalil asetat · Mint: mentol/menton veya karvon · Adaçayı: 1,8-sineol, kafur', evidence: 'literature', note: 'Türe ve partiye göre değişir; bu partinin GC–MS verisi yok.' },
    { group: 'A2', name: 'Havadaki konsantrasyon', value: 'Hesaplanamaz', evidence: 'missing', note: 'Damla sayısından konsantrasyon türetilemez (brief).' },
    { group: 'A2', name: 'Maruziyet süresi', value: '~285 sn sürekli', evidence: 'measured', note: 'EEG zaman damgalarından. Veriliş mesafesi/yöntemi bilinmiyor.' },
  ]),
  B: Object.freeze([
    { group: 'B0', name: 'EEG endeksleri', value: 'attention, meditation, calm, arousal (0–100, 1 Hz)', evidence: 'measured', note: 'Cihazın kendi algoritmalarıyla üretilmiş endeksler; duygu ölçümü değildir. 231/286 geçerli örnek.' },
    { group: 'B0', name: 'Meditasyon zirvesi', value: '90–130 sn, ort. 55.3 (kayıt ort. 38.2)', evidence: 'measured', note: 'Tek katılımcı, tek oturum; kokusuz kontrol yok.' },
    { group: 'B0', name: 'Meditasyon düşüşü', value: '130–210 sn, ort. 28.3', evidence: 'measured', note: '"Doygunluk" yorumu spekülatiftir; dikkat dağılması, hareket veya artefakt da olabilir.' },
    { group: 'B1', name: 'Algılanan yoğunluk', value: '—', evidence: 'missing', note: 'Katılımcıdan derecelendirme alınmalı.' },
    { group: 'B1', name: 'Hoşluk (hedonik değer)', value: '—', evidence: 'missing', note: '' },
    { group: 'B1', name: 'Tanıdıklık / tanıma', value: '—', evidence: 'missing', note: '' },
    { group: 'B2', name: 'Otobiyografik anı', value: '—', evidence: 'missing', note: 'Varsa yer/kişi/mevsim çağrışımı not edilmeli.' },
  ]),
});

/**
 * Eşleme kuralları: girdi → işleme → parametre → mekânsal davranış.
 * Her kural yeniden üretilebilir; kaynak sütun ve normalizasyon açıkça yazılır.
 */
export const MAPPING_RULES = Object.freeze([
  {
    id: 'sequence',
    input: 'meditation (ölçülmüş)',
    process: 'Faz sınırları: 0 / 60 / 90 / 130 / 210 sn (geçerli örnek ortalamaları)',
    parameter: 'Bölge sırası ve doz (1.0 / 0.5 / 0.35 / 0)',
    output: 'Rota: alışma galerisi → dinlenme odası → kokusuz nefes avlusu → toparlanma odası',
    evidence: 'speculative',
  },
  {
    id: 'exposure',
    input: 'Ziyaretçinin bölgedeki süresi (canlı)',
    process: 'exposure += dt × doz; kokusuz bölgede −1.5 × dt',
    parameter: 'Veri fazı (phaseAt)',
    output: 'HUD önerisi, debug durumu',
    evidence: 'speculative',
  },
  {
    id: 'light',
    input: 'meditation, 10 sn ortalamaları (ölçülmüş)',
    process: 'Maruziyet anındaki değer doğrusal ara değerlenir; n = (m − 17.9) / (66.6 − 17.9), [0,1]',
    parameter: 'n (0.8 sn yumuşatma)',
    output: 'Ortam ışığı 1.9 + 0.7n · güneş 1.15 + 0.35n · su opaklığı 0.70 + 0.22n',
    evidence: 'speculative',
  },
  {
    id: 'palette',
    input: 'Karışım payları (bildirilmiş)',
    process: 'Bileşen renklerinin paylarla ağırlıklı ortalaması',
    parameter: 'Karışım rengi',
    output: 'Kokulu bölgelerin ışık tonu; bahçede dört bitki',
    evidence: 'speculative',
  },
]);

export function evidenceCounts() {
  const counts = Object.fromEntries(Object.keys(EVIDENCE).map((k) => [k, 0]));
  for (const row of [...ATLAS.A, ...ATLAS.B]) counts[row.evidence]++;
  return counts;
}
