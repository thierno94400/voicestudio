"""Mixage : voix au premier plan, décor sonore continu dessous (jamais de silence, jamais de musique), bruitages calés sur l'image, niveau prêt à publier.

    python audio/mixage.py nuage pieuvre …      → $SV_BUILD/<episode>/mix.wav (48 kHz, −14 LUFS, −2 dBTP)
"""
import json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
from scipy.signal import resample_poly, lfilter
from ambiances import ambiance
from bruitages import fabrique
from outils import SR, db, filtre, fondu, lin, reverb

B = os.environ.get('SV_BUILD', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build'))
CIBLE, PLAFOND = -14.0, -2.0
DECOR, SOUS_VOIX = -25.0, -5.0   # niveau du décor sonore (LUFS) et retrait quand la voix parle (dB)
H = 44   # pas d'analyse : 1 ms


def cloche(x, f, g, q=1.):
    """Égaliseur paramétrique (filtre en cloche)."""
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q); b = np.array([1 + a * A, -2 * np.cos(w), 1 - a * A]); d = np.array([1 + a / A, -2 * np.cos(w), 1 - a / A]); return lfilter(b / d[0], d / d[0], x, axis=0).astype('float32')


def suiveur(niveau, attaque, relache):
    """Enveloppe (une valeur par ms) avec temps de montée et de descente séparés."""
    a, r = np.exp(-1 / attaque), np.exp(-1 / relache); y = np.empty_like(niveau); v = niveau[0]
    for i, n in enumerate(niveau): v = n + (a if n > v else r) * (v - n); y[i] = v
    return y


def par_ms(x, f=lambda b: np.sqrt((b ** 2).mean(1))):
    m = x if x.ndim == 1 else np.sqrt((x ** 2).mean(1)); n = -(-len(m) // H); return f(np.pad(m, (0, n * H - len(m))).reshape(n, H))


def etale(g, n): return np.interp(np.arange(n), np.arange(len(g)) * H + H / 2, g).astype('float32')


def traite_voix(v):
    v = filtre(v[:, None], 'highpass', 80, 3)[:, 0]; v = cloche(v, 260, -1.8, .9); v = cloche(v, 3300, 2.4, .8); v = cloche(v, 11000, 2., .7); v *= lin(-20) / np.sqrt((v[np.abs(v) > 1e-3] ** 2).mean())
    s = filtre(v[:, None], 'bandpass', [5200, 10500])[:, 0]; ex = db(suiveur(par_ms(s), 2., 40.)) - db(suiveur(par_ms(v), 4., 80.)); v = v - s * (1 - etale(lin(-np.clip((ex + 7) * .8, 0, 7)), len(v)))   # adoucit les « s »
    n = db(suiveur(par_ms(v), 4., 110.)); red = np.clip(n + 25, 0, None) * (1 - 1 / 3.2); v = v * etale(lin(-red), len(v)); v *= lin(-18) / np.sqrt((v[np.abs(v) > 1e-3] ** 2).mean())
    x = np.repeat(v[:, None], 2, 1); return (x + lin(-19) * reverb(x, .32, 6500, 5)).astype('float32')


def limiteur(x, plafond):
    """Limiteur à anticipation, crêtes vraies (suréchantillonnage ×4)."""
    n = len(x); p = np.zeros(n)
    for c in (0, 1): p = np.maximum(p, np.abs(resample_poly(x[:, c], 4, 1))[: 4 * n].reshape(n, 4).max(1))
    k = int(.004 * SR) | 1; g = np.minimum(1, lin(plafond) / np.maximum(p, 1e-9)); m = -(-n // H); q = np.pad(g, (0, m * H - n), constant_values=1).reshape(m, H).min(1); r = np.exp(-1 / 70.); y = np.empty(m); v = 0.
    for i, z in enumerate(db(q)): v = min(z, z + r * (v - z)); y[i] = v
    g = np.minimum(g, lin(np.repeat(y, H)[:n])); g = minimum_filter1d(g, 2 * k + 1); w = np.hanning(2 * k + 3)[1:-1]; g = np.convolve(np.pad(g, k, 'edge'), w / w.sum(), 'valid'); return (x * g[:, None]).astype('float32'), g


def decor(lieux, n, f=.2):
    """Un décor par lieu, enchaînés en fondu. Quand la vidéo finit là où elle commence, la fin et le début forment un seul son continu : la boucle ne s'entend pas."""
    L = []; x = np.zeros((n, 2), 'float32'); vu = {}; q = int(2 * f * SR); r = np.sin(np.linspace(0, np.pi / 2, q))[:, None]
    for l in sorted(lieux, key=lambda l: l['t']):
        if not L or L[-1][1] != l['s']: L.append((l['t'], l['s']))
    D = [max(0, int((t - f) * SR)) if i else 0 for i, (t, _) in enumerate(L)]; F = [min(n, int((t + f) * SR)) for t, _ in L[1:]] + [n]; N = [b - a for a, b in zip(D, F)]
    boucle = ambiance(L[0][1], (N[0] + N[-1] + 1) / SR) if len(L) > 1 and L[0][1] == L[-1][1] else None
    for i, (_, nom) in enumerate(L):
        if boucle is not None and i in (0, len(L) - 1): vu.setdefault(nom, 1); y = (boucle[N[-1]:] if i == 0 else boucle)[: N[i]].copy()
        else: k = vu.get(nom, 0); vu[nom] = k + 1; y = ambiance(nom, (N[i] + 1) / SR, k)[: N[i]]
        if i: y[:q] *= r[: len(y)]
        if i < len(L) - 1: y[-q:] *= r[::-1][-len(y):]
        x[D[i]:D[i] + len(y)] += y
    return x


def mixe(ep):
    T = json.load(open(f'{B}/{ep}/temps.json')); S = json.load(open(f'{B}/{ep}/sons.json')); v, sr = sf.read(f'{B}/{ep}/voix.wav', dtype='float32'); assert sr == SR; n = int(round(T['duree'] * SR)); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    jauge = pyln.Meter(SR); voix = traite_voix(v); voix *= lin(-15.2 - jauge.integrated_loudness(voix)); act = (par_ms(voix) > lin(-38)).astype(float)
    # le décor laisse la place à la voix (creux léger là où sont les consonnes) et remonte dans chaque silence
    m = cloche(decor(S['ambiances'], n), 2300, -3., .7); m = m * lin(DECOR - jauge.integrated_loudness(m)); m = m * etale(lin(SOUS_VOIX * suiveur(act, 80., 380.)), n)[:, None]
    br = np.zeros((n + 4 * SR, 2), 'float32'); compte = {}
    for s in sorted(S['sons'], key=lambda s: s['t']):
        k = compte.get(s['s'], 0); compte[s['s']] = k + 1; x = fabrique(s['s'], k) * s['g']; i = int(round(s['t'] * SR))
        if i < 0: x = x[-i:]; i = 0
        j = min(len(x), len(br) - i)
        if j > 0: br[i:i + j] += x[:j]
    br = fondu(br[:n], .001, .012); niv = db(suiveur(par_ms(br), 3., 90.)); br = br * etale(lin(-np.clip(niv + 14, 0, None) * .6), n)[:, None]; br = br * etale(lin(-4. * suiveur(act, 45., 260.)), n)[:, None]
    x = filtre(voix + m + br, 'highpass', 30)
    g = CIBLE - jauge.integrated_loudness(x)
    for _ in range(4):
        y, red = limiteur(x * lin(g), PLAFOND); l = jauge.integrated_loudness(y); g += CIBLE - l
        if abs(CIBLE - l) < .1: break
    z = np.stack([resample_poly(y[:, c], 160, 147) for c in (0, 1)], 1); z = z[: int(round(T['duree'] * 48000))]; sf.write(f'{B}/{ep}/mix.wav', z, 48000, subtype='PCM_24')
    sf.write(f'{B}/{ep}/fond.wav', (m + br) * lin(g), SR, subtype='PCM_16')   # tout sauf la voix, pour contrôle
    # contrôle : voix face au reste, là où l'on parle (pondération K approchée)
    K = lambda a: filtre(cloche(a, 3000, 4., .7), 'highpass', 90); W = int(.2 * SR); e = lambda a: np.sqrt((K(a)[: n // W * W] ** 2).mean(1).reshape(-1, W).mean(1)); ev, er, em = e(voix), e(m + br), e(m); ok = db(ev) > -30; rap = db(ev[ok]) - db(er[ok]); tt = np.where(ok)[0] * .2
    crete = max(db(np.abs(resample_poly(z[:, c], 4, 1)).max()) for c in (0, 1)); lim = db(red).min(); tel = db(par_ms(filtre(filtre(y, 'highpass', 300, 3), 'lowpass', 8000)).reshape(-1)[: n // H // 100 * 100].reshape(-1, 100).max(1))
    print(f"{ep}: {len(z) / 48000:.2f} s | {jauge.integrated_loudness(y):.1f} LUFS | crête vraie {crete:.1f} dB | limiteur {lim:.1f} dB au plus, actif {100 * (db(red) < -1).mean():.0f} % | voix/décor {np.median(db(ev[ok]) - db(em[ok])):.0f} dB | voix/reste médian {np.median(rap):.0f} dB, 5e centile {np.percentile(rap, 5):.0f} dB | moment le plus calme {tel.min():.0f} dB | couvert à {[round(float(a), 1) for a, b in zip(tt, rap) if b < 1.5]}", flush=True)


if __name__ == '__main__':
    for ep in sys.argv[1:]: mixe(ep)
