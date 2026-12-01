#!/usr/bin/env python3
"""
EEG koku kaydından js/scent-profile.js için özet üretir (yalnızca standart kütüphane).

Kullanım:
    python3 tools/analyze_eeg.py kayit.csv [kayit2.csv ...] [--phases 0,60,90,130,210]

Beklenen sütunlar: elapsed_s, valid, attention, meditation, calm, arousal
Yalnızca valid == 1 satırlar kullanılır. Birden çok dosya verilirse aynı saniye
dilimleri katılımcılar arasında ortalanır.

Çıktı: SIGNATURE_SCENT içine yapıştırılacak overall, phases ve curve değerleri.
Ham veri bu araç tarafından hiçbir yere kopyalanmaz.
"""
import csv
import json
import sys
from collections import defaultdict

METRICS = ("attention", "meditation", "calm", "arousal")
PHASE_NAMES = ["Alışma", "Yükseliş", "Zirve", "Doygunluk", "Toparlanma", "Faz 6", "Faz 7"]
PHASE_IDS = ["adapt", "rise", "peak", "saturation", "recovery", "p6", "p7"]


def mean(xs):
    return round(sum(xs) / len(xs), 1) if xs else None


def read(path):
    rows = []
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if str(r.get("valid", "1")).strip() != "1":
                continue
            try:
                rows.append({"t": float(r["elapsed_s"]), **{m: float(r[m]) for m in METRICS}})
            except (KeyError, ValueError):
                continue
    return rows


def main(argv):
    files = [a for a in argv if not a.startswith("--")]
    bounds = [0, 60, 90, 130, 210]
    if "--phases" in argv:
        bounds = [float(x) for x in argv[argv.index("--phases") + 1].split(",")]
        files = [f for f in files if f != argv[argv.index("--phases") + 1]]
    if not files:
        print(__doc__)
        return 1

    rows = [r for f in files for r in read(f)]
    if not rows:
        print("Geçerli satır bulunamadı.")
        return 1

    overall = {m: mean([r[m] for r in rows]) for m in METRICS}

    edges = bounds + [float("inf")]
    phases = []
    for i in range(len(bounds)):
        sel = [r for r in rows if edges[i] <= r["t"] < edges[i + 1]]
        phases.append({
            "id": PHASE_IDS[i], "name": PHASE_NAMES[i],
            "from": bounds[i], "to": None if edges[i + 1] == float("inf") else edges[i + 1],
            "attention": mean([r["attention"] for r in sel]),
            "meditation": mean([r["meditation"] for r in sel]),
            "n": len(sel),
        })

    bins = defaultdict(list)
    for r in rows:
        bins[int(r["t"] // 10 * 10)].append(r)
    ts = sorted(bins)
    curve = {
        "t": ts,
        "meditation": [mean([r["meditation"] for r in bins[t]]) for t in ts],
        "attention": [mean([r["attention"] for r in bins[t]]) for t in ts],
    }

    print(json.dumps({"files": len(files), "valid_samples": len(rows), "overall": overall,
                      "phases": phases, "curve": curve}, ensure_ascii=False, indent=2))
    print("\nNot: 'to': null → JS'te Infinity yazın.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
