import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENT_ZONES, SIGNATURE_SCENT, zoneAt, zoneCenter, describeZone,
  phaseAt, stepExposure, exposureAdvice, formatSeconds, RECOVERY_RATE,
} from '../js/scent-profile.js';

const byId = Object.fromEntries(SCENT_ZONES.map((z) => [z.id, z]));

test('başlangıç noktası (0,0) kokusuz yaklaşım bahçesinde', () => {
  assert.equal(zoneAt(0, 0)?.id, 'garden');
  assert.equal(zoneAt(0, 0).dose, 0);
});

test('her bölgenin merkezi kendi bölgesine düşer', () => {
  for (const z of SCENT_ZONES) {
    const c = zoneCenter(z);
    assert.equal(zoneAt(c.x, c.z)?.id, z.id, z.id);
  }
});

test('rota: galeri → dinlenme → nefes → toparlanma', () => {
  assert.equal(zoneAt(0, -6)?.id, 'threshold');
  assert.equal(zoneAt(-7, -14)?.id, 'rest');
  assert.equal(zoneAt(0, -14)?.id, 'breath');
  assert.equal(zoneAt(7, -14)?.id, 'recovery');
  assert.ok(byId.rest.dose > byId.recovery.dose && byId.recovery.dose > byId.threshold.dose);
  assert.equal(byId.breath.dose, 0);
});

test('bina dışı ve geçersiz girdi', () => {
  assert.equal(zoneAt(30, -14), null);
  assert.equal(zoneAt(NaN, 0), null);
  assert.match(describeZone(null, 0), /Açık alan/);
});

test('fazlar EEG verisiyle tutarlı: zirvede meditasyon en yüksek, doygunlukta en düşük', () => {
  const ph = SIGNATURE_SCENT.phases;
  const peak = ph.find((p) => p.id === 'peak');
  const sat = ph.find((p) => p.id === 'saturation');
  for (const p of ph) {
    assert.ok(peak.meditation >= p.meditation);
    assert.ok(sat.meditation <= p.meditation);
  }
  for (let i = 1; i < ph.length; i++) assert.equal(ph[i].from, ph[i - 1].to);
  assert.equal(SIGNATURE_SCENT.curve.t.length, SIGNATURE_SCENT.curve.meditation.length);
  assert.equal(SIGNATURE_SCENT.curve.t.length, SIGNATURE_SCENT.curve.attention.length);
});

test('phaseAt sınırları', () => {
  assert.equal(phaseAt(0).id, 'adapt');
  assert.equal(phaseAt(59.9).id, 'adapt');
  assert.equal(phaseAt(60).id, 'rise');
  assert.equal(phaseAt(100).id, 'peak');
  assert.equal(phaseAt(150).id, 'saturation');
  assert.equal(phaseAt(1000).id, 'recovery');
  assert.equal(phaseAt(-5).id, 'adapt');
  assert.equal(phaseAt(NaN).id, 'adapt');
});

test('maruziyet: doz oranında artar, kokusuz bölgede azalır, sıfırın altına inmez', () => {
  let e = 0;
  for (let i = 0; i < 100; i++) e = stepExposure(e, byId.rest, 0.1);
  assert.ok(Math.abs(e - 10) < 1e-9);
  e = stepExposure(e, byId.threshold, 0.1);
  assert.ok(Math.abs(e - 10.035) < 1e-9);
  e = stepExposure(e, byId.breath, 0.1);
  assert.ok(Math.abs(e - (10.035 - 0.1 * RECOVERY_RATE)) < 1e-9);
  assert.equal(stepExposure(0.05, null, 0.1), 0);
  assert.equal(stepExposure(5, byId.rest, -1), 5);
  assert.equal(stepExposure(0, byId.rest, 10), 0.5); // dt sınırlandırılır
});

test('öneriler', () => {
  assert.equal(exposureAdvice(150, byId.rest), 'Doygunluk → Nefes Avlusu');
  assert.equal(exposureAdvice(100, byId.rest), 'Zirve aralığı');
  assert.equal(exposureAdvice(150, byId.breath), 'Burun dinleniyor');
  assert.equal(exposureAdvice(10, byId.threshold), 'Alışma');
  assert.equal(formatSeconds(95.7), '1:35');
});

import { meditationAt, normalizeMeditation, MEDITATION_RANGE } from '../js/scent-profile.js';
import {
  ATLAS, EVIDENCE, BLEND, MAPPING_RULES, blendShares, blendColor, evidenceCounts,
} from '../js/parameter-atlas.js';

test('meditationAt: dilim ortalarında kayıt değeri, arada doğrusal, uçlarda sabit', () => {
  const { t, meditation } = SIGNATURE_SCENT.curve;
  assert.equal(meditationAt(105), meditation[t.indexOf(100)]);
  assert.equal(meditationAt(0), meditation[0]);
  assert.equal(meditationAt(1e6), meditation[meditation.length - 1]);
  const mid = meditationAt(110);
  assert.ok(Math.abs(mid - (meditation[10] + meditation[11]) / 2) < 1e-9);
  assert.equal(meditationAt(NaN), meditation[0]);
});

test('normalizasyon [0,1] ve kayıt aralığıyla tutarlı', () => {
  assert.equal(normalizeMeditation(MEDITATION_RANGE.min), 0);
  assert.equal(normalizeMeditation(MEDITATION_RANGE.max), 1);
  assert.equal(normalizeMeditation(-50), 0);
  assert.equal(normalizeMeditation(500), 1);
  assert.ok(normalizeMeditation(meditationAt(105)) > 0.9); // zirve
});

test('karışım payları 1:2:3:4 → %10/20/30/40', () => {
  const s = blendShares();
  assert.deepEqual(s.map((x) => Math.round(x.share * 100)), [10, 20, 30, 40]);
  assert.equal(BLEND.components.length, 4);
  assert.ok(blendColor() >= 0 && blendColor() <= 0xffffff);
});

test('atlas: her satırın geçerli kanıt durumu var, iki dal da dolu', () => {
  assert.ok(ATLAS.A.length > 0 && ATLAS.B.length > 0);
  for (const row of [...ATLAS.A, ...ATLAS.B, ...MAPPING_RULES]) {
    assert.ok(EVIDENCE[row.evidence], JSON.stringify(row));
  }
  const c = evidenceCounts();
  assert.equal(Object.values(c).reduce((a, b) => a + b, 0), ATLAS.A.length + ATLAS.B.length);
  assert.ok(c.measured > 0 && c.missing > 0);
});
