/**
 * atlas-ui.js — "Atlas" düğmesiyle açılan parametre atlası penceresi.
 * İçerik tamamen parameter-atlas.js ve scent-profile.js verisinden üretilir.
 */
import {
  ATLAS, EVIDENCE, BLEND, MAPPING_RULES, blendShares, evidenceCounts,
} from './parameter-atlas.js';
import { SIGNATURE_SCENT, SCENT_ZONES, MEDITATION_RANGE } from './scent-profile.js';

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') Object.assign(node.style, v);
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

function evidenceBadge(key) {
  const e = EVIDENCE[key];
  return el('span', { class: 'ev', style: { background: e.color }, title: e.en }, e.label);
}

function table(headers, rows) {
  return el('table', {},
    el('thead', {}, el('tr', {}, headers.map((h) => el('th', {}, h)))),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c))))));
}

function build() {
  const shares = blendShares();
  const counts = evidenceCounts();
  const p = SIGNATURE_SCENT.phases;

  return [
    el('button', { class: 'close', type: 'button', 'data-close': '' }, 'Kapat'),
    el('h2', { id: 'atlas-title' }, 'Parametre atlası'),
    el('p', { class: 'sub' }, `${SIGNATURE_SCENT.name}: ${BLEND.asWritten} · ${SIGNATURE_SCENT.session}`),

    el('div', { class: 'blend', title: 'Karışım payları (yorum: rakamlar pay/damla)' },
      BLEND.components.map((c, i) => el('span', {
        style: { width: `${shares[i].share * 100}%`, background: hex(c.color) },
        title: `${c.name} ${Math.round(shares[i].share * 100)}%`,
      }))),
    el('p', { class: 'note' }, shares.map((s) => `${s.name} %${Math.round(s.share * 100)}`).join(' · '),
      ' — damla sayısından havadaki konsantrasyon hesaplanamaz.'),

    el('div', { class: 'legend' },
      Object.keys(EVIDENCE).map((k) => el('span', {}, evidenceBadge(k), ` ${counts[k]}`))),

    el('h3', {}, 'A / Malzeme ve fizikokimya'),
    table(['', 'Parametre', 'Değer', 'Kanıt', 'Not'],
      ATLAS.A.map((r) => [r.group, r.name, r.value, evidenceBadge(r.evidence), r.note])),

    el('h3', {}, 'B / Algı, psikoloji ve kayıtlı EEG'),
    table(['', 'Parametre', 'Değer', 'Kanıt', 'Not'],
      ATLAS.B.map((r) => [r.group, r.name, r.value, evidenceBadge(r.evidence), r.note])),

    el('h3', {}, 'EEG fazları (geçerli örnek ortalamaları)'),
    table(['Faz', 'Süre', 'Meditasyon', 'Dikkat'],
      p.map((x) => [x.name, `${x.from}–${Number.isFinite(x.to) ? x.to : '285'} sn`, x.meditation, x.attention])),

    el('h3', {}, 'Eşleme kuralları: girdi → işleme → parametre → mekân'),
    table(['Girdi', 'İşleme', 'Parametre', 'Mekânsal davranış', 'Kanıt'],
      MAPPING_RULES.map((r) => [r.input, r.process, r.parameter, r.output, evidenceBadge(r.evidence)])),
    el('p', { class: 'note' },
      `Normalizasyon penceresi: meditasyon ${MEDITATION_RANGE.min}–${MEDITATION_RANGE.max} (10 sn ortalamaları). `,
      'Eşleme kuralları tasarım kararıdır; EEG verisinden doğrudan çıkan nedensel sonuçlar değildir.'),

    el('h3', {}, 'Bölgeler ve dozlar'),
    table(['Bölge', 'Doz', 'Gerekçe'],
      SCENT_ZONES.map((z) => [z.name, z.dose.toFixed(2), z.note])),

    el('p', { class: 'note' },
      'Sınırlar: tek katılımcı, tek oturum, kokusuz kontrol kaydı yok. EEG kafa derisi potansiyelini ölçer; ',
      'koku kimyasını, anı içeriğini veya kesin bir duygu durumunu ölçmez. Ham veri yayımlanmaz.'),
  ];
}

export function mountAtlas(button, dialog) {
  if (!button || !dialog) return;
  let built = false;
  button.addEventListener('click', () => {
    if (!built) { dialog.replaceChildren(...build()); built = true; }
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close?.();
  });
}
