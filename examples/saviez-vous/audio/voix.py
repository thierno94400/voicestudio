"""Voix off : génère plusieurs prises par phrase, garde la meilleure, et cale chaque mot.

    python audio/voix.py nuage [--sid 5] [--prises 6]

Sorties dans $SV_BUILD/<episode>/ : voix.wav (44,1 kHz mono) et temps.json (phrases + mots).
Voix : Supertonic 3 (sherpa-onnx). Contrôle et calage : Parakeet TDT v3.
"""
import argparse, hashlib, json, os, re, unicodedata
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ICI = Path(__file__).resolve().parents[1]
BUILD = Path(os.environ.get("SV_BUILD", ICI / "build"))
MODELES = Path(os.environ.get("SV_MODELES", ICI / "modeles"))
SR = 44100
_tts = _asr = None


def _init():
    global _tts, _asr
    import sherpa_onnx as so

    d = str(next(MODELES.glob("**/duration_predictor.int8.onnx")).parent) + "/"
    _tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(
        supertonic=so.OfflineTtsSupertonicModelConfig(
            duration_predictor=d + "duration_predictor.int8.onnx", text_encoder=d + "text_encoder.int8.onnx",
            vector_estimator=d + "vector_estimator.int8.onnx", vocoder=d + "vocoder.int8.onnx",
            tts_json=d + "tts.json", unicode_indexer=d + "unicode_indexer.bin", voice_style=d + "voice.bin"),
        num_threads=1, provider="cpu")))
    a = str(next(MODELES.glob("**/encoder.int8.onnx")).parent) + "/"
    _asr = so.OfflineRecognizer.from_transducer(
        encoder=a + "encoder.int8.onnx", decoder=a + "decoder.int8.onnx", joiner=a + "joiner.int8.onnx",
        tokens=a + "tokens.txt", num_threads=1, model_type="nemo_transducer")


# ---------- texte ----------
def analyse(t):
    """Texte balisé -> (texte lu, [(affiché, lu, important)])."""
    mots, fort = [], False
    for m in re.finditer(r"\*|\[([^|\]]*)\|([^\]]*)\]([^\s*]*)|[^\s*\[]+", t):
        s = m.group(0)
        if s == "*":
            fort = not fort
            continue
        if m.group(1) is not None:
            dit, vu = m.group(1) + m.group(3), m.group(2) + m.group(3)
        else:
            dit = vu = s
        if re.fullmatch(r"[?!:;,.…]+", vu) and mots:            # la ponctuation colle au mot d'avant
            a = mots[-1]
            colle = "" if vu[0] in ",.…" else "\u00a0"
            mots[-1] = (a[0] + colle + vu, a[1] + (" " if colle else "") + vu, a[2])
        else:
            mots.append((vu, dit, fort))
    return " ".join(m[1] for m in mots), mots


def norme(s):
    from num2words import num2words

    s = s.lower().replace("23h30", "vingt trois heures trente").replace("nasa", "nasa")
    s = re.sub(r"(\d)[\s\u202f\u00a0](\d{3})", r"\1\2", s)
    s = re.sub(r"(\d+)[.,](\d+)", lambda m: num2words(int(m[1]), lang="fr") + " virgule " + num2words(int(m[2]), lang="fr"), s)
    s = re.sub(r"\d+", lambda m: num2words(int(m[0]), lang="fr"), s).replace("%", " pour cent").replace("km", "kilometre").replace("°", " degres ")
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if c.isalpha() and not unicodedata.combining(c))


def ecoute(x):
    """-> [(mot reconnu, début, fin)]"""
    y = resample_poly(np.concatenate([np.zeros(SR // 5, np.float32), x, np.zeros(SR // 3, np.float32)]), 160, 441).astype(np.float32)
    s = _asr.create_stream(); s.accept_waveform(16000, y); _asr.decode_stream(s)
    mots, fin = [], len(x) / SR
    ts = list(s.result.timestamps); du = list(s.result.durations) or [0.08] * len(ts)
    for tok, t, d in zip(s.result.tokens, ts, du):
        t = max(0.0, t - 0.2)
        if tok[:1] in (" ", "\u2581") or not mots:
            mots.append([tok.strip(" \u2581"), t, min(fin, t + d)])
        else:
            mots[-1][0] += tok; mots[-1][2] = min(fin, t + d)
    return [m for m in mots if m[0]]


def edition(a, b):
    """Distance d'édition + chemin des lettres appariées (indices a -> b)."""
    n, m = len(a), len(b)
    D = np.zeros((n + 1, m + 1), np.int32); D[:, 0] = np.arange(n + 1); D[0] = np.arange(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i, j] = min(D[i-1, j] + 1, D[i, j-1] + 1, D[i-1, j-1] + (a[i-1] != b[j-1]))
    i, j, p = n, m, {}
    while i and j:
        if D[i, j] == D[i-1, j-1] + (a[i-1] != b[j-1]):
            if a[i-1] == b[j-1]: p[i-1] = j-1
            i, j = i-1, j-1
        elif D[i, j] == D[i-1, j] + 1: i -= 1
        else: j -= 1
    return int(D[n, m]), p


def cale(mots, rec, duree):
    """Donne un début/fin à chaque mot affiché à partir des lettres reconnues."""
    A, qui = "", []
    for k, m in enumerate(mots):
        n = norme(m[1]); A += n; qui += [k] * len(n)
    B, tb = "", []
    for w, d, f in rec:
        n = norme(w); B += n
        tb += [d + (f - d) * i / max(1, len(n)) for i in range(len(n))]
    dist, p = edition(A, B)
    ta = np.interp(np.arange(len(A)), *zip(*[(i, tb[j]) for i, j in sorted(p.items())])) if len(p) > 1 else np.linspace(0, duree, max(1, len(A)))
    out = []
    for k in range(len(mots)):
        idx = [i for i, q in enumerate(qui) if q == k]
        deb = float(ta[idx[0]]) if idx else (out[-1][1] if out else 0.0)
        out.append([deb, deb])
    for k in range(len(out)):
        out[k][1] = out[k+1][0] if k + 1 < len(out) else duree
    return dist / max(1, len(A)), out


# ---------- prises ----------
def rogne(x, seuil=0.012):
    e = np.convolve(np.abs(x), np.ones(441) / 441, "same"); i = np.where(e > seuil * max(1e-6, e.max()) * 3)[0]
    if not len(i): return x
    a, b = max(0, i[0] - int(.03 * SR)), min(len(x), i[-1] + int(.07 * SR))
    y = x[a:b].copy(); n = int(.008 * SR); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
    return y


def melodie(x):
    import parselmouth

    f = parselmouth.Sound(x.astype(np.float64), SR).to_pitch(0.01, 70, 500).selected_array["frequency"]
    v = np.where(f > 0)[0]
    if len(v) < 8: return 0.0, 0.0
    s = 12 * np.log2(f[v] / np.median(f[v])); n = max(4, len(v) // 7)
    return float(np.clip(s, -12, 12).std()), float(s[-n:].mean() - s[-2*n:-n].mean())


def prise(job):
    import sherpa_onnx as so

    t, sid, vit, pas, k, cache = job
    dit, mots = analyse(t)
    f = Path(cache) / (hashlib.sha1(f"{dit}|{sid}|{vit}|{pas}|{k}".encode()).hexdigest()[:16] + ".npz")
    if f.exists():
        z = np.load(f, allow_pickle=True); x = z["x"]; rec = [tuple(r) for r in z["rec"].tolist()]
    else:
        g = so.GenerationConfig(); g.sid = sid; g.speed = vit; g.num_steps = pas; g.extra = {"lang": "fr"}
        x = rogne(np.array(_tts.generate(dit, g).samples, dtype=np.float32)); rec = ecoute(x)
        np.savez(f, x=x, rec=np.array(rec, dtype=object))
    err, cal = cale(mots, rec, len(x) / SR); st, fin = melodie(x)
    note = -12 * err + 0.35 * min(st, 5) + (0.10 * np.clip(fin, -3, 4) if dit.rstrip().endswith("?") else 0)
    return dict(note=note, err=err, st=st, x=x, mots=[(m[0], m[2], *c) for m, c in zip(mots, cal)], lu=" ".join(r[0] for r in rec))


def main():
    a = argparse.ArgumentParser(); a.add_argument("episodes", nargs="+"); a.add_argument("--sid", type=int, default=5)
    a.add_argument("--prises", type=int, default=6); a.add_argument("--vitesse", type=float, default=1.08); a.add_argument("--pas", type=int, default=12)
    a.add_argument("--suffixe", default=""); o = a.parse_args()
    eps = json.loads((ICI / "scripts/episodes.json").read_text())
    cache = BUILD / "cache_voix"; cache.mkdir(parents=True, exist_ok=True)
    noms = [k for k in eps if k[0] != "_"] if o.episodes == ["tous"] else o.episodes
    jobs = [(l["t"], o.sid, o.vitesse * l.get("v", 1), o.pas, k, str(cache)) for n in noms for l in eps[n]["lignes"] for k in range(o.prises)]
    with Pool(min(4, os.cpu_count()), _init) as p:
        res = p.map(prise, jobs, chunksize=1)
    i = 0
    for n in noms:
        t, morceaux, lignes, errs, sts = 0.12, [np.zeros(int(.12 * SR), np.float32)], [], [], []
        for l in eps[n]["lignes"]:
            r = max(res[i:i + o.prises], key=lambda r: r["note"]); i += o.prises
            x = r["x"] / max(1e-6, np.sqrt(np.mean(r["x"] ** 2))) * 0.09          # même niveau pour toutes les phrases
            d = len(x) / SR
            lignes.append(dict(id=l["id"], debut=round(t, 3), fin=round(t + d, 3),
                               mots=[dict(m=m, fort=bool(f), debut=round(t + s, 3), fin=round(t + e, 3)) for m, f, s, e in r["mots"]]))
            errs.append(r["err"]); sts.append(r["st"])
            if r["err"] > 0.08: print(f"   ? {n}/{l['id']} err {r['err']:.2f} : {r['lu']}")
            p = l.get("p", 0.15); morceaux += [x, np.zeros(int(p * SR), np.float32)]; t += d + int(p * SR) / SR
        v = np.concatenate(morceaux); dos = BUILD / n; dos.mkdir(parents=True, exist_ok=True)
        sf.write(dos / f"voix{o.suffixe}.wav", v, SR, subtype="FLOAT")
        (dos / f"temps{o.suffixe}.json").write_text(json.dumps(dict(titre=eps[n]["titre"], duree=round(len(v) / SR, 3), lignes=lignes), ensure_ascii=False, indent=1))
        print(f"{n}{o.suffixe}: {len(v)/SR:.1f} s | erreur moyenne {np.mean(errs)*100:.1f} % | expressivité {np.mean(sts):.2f} demi-tons")


if __name__ == "__main__":
    main()
