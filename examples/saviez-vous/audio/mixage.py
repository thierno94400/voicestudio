"""Mixage : voix au premier plan, musique qui s'efface dessous, bruitages calés sur l'image, niveau prêt à publier.

    python audio/mixage.py nuage pieuvre …      → $SV_BUILD/<episode>/mix.wav (48 kHz, −14 LUFS, −1,5 dBTP)
"""
import json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d
from scipy.signal import resample_poly, lfilter
from instruments import SR
from musique import Orchestre, compose, filtre, reverb
from bruitages import fabrique

B = os.environ.get('SV_BUILD', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build'))
CIBLE, PLAFOND = -14.0, -1.5
RELATIF = {'abysses': 'F', 'horloge': 'C', 'tardi': 'G'}   # tons mineurs → bruitages dans le majeur relatif
H = 44   # pas d'analyse : 1 ms


def db(x): return 20 * np.log10(np.maximum(x, 1e-7))
def lin(d): return 10 ** (d / 20)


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


def mixe(ep):
    T = json.load(open(f'{B}/{ep}/temps.json')); S = json.load(open(f'{B}/{ep}/sons.json')); v, sr = sf.read(f'{B}/{ep}/voix.wav', dtype='float32'); assert sr == SR; n = int(round(T['duree'] * SR)); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    mus = S['musique']; jauge = pyln.Meter(SR); voix = traite_voix(v); voix *= lin(-15.2 - jauge.integrated_loudness(voix)); m, gA, gB, _ = compose(ep, T, mus); m = m * lin(-20.5 - jauge.integrated_loudness(m))
    # la musique s'efface sous la voix, respire dans les silences et sur la signature
    act = suiveur((par_ms(voix) > lin(-38)).astype(float), 45., 260.); m = m * etale(lin(-8. * act), n)[:, None]
    o = Orchestre(); ton = RELATIF.get(mus['style'], mus['ton']); br = np.zeros((n + 4 * SR, 2), 'float32'); compte = {}
    for s in sorted(S['sons'], key=lambda s: s['t']):
        k = compte.get(s['s'], 0); compte[s['s']] = k + 1; x = fabrique(s['s'], ton, k, o) * s['g']; i = int(round(s['t'] * SR))
        if i < 0: x = x[-i:]; i = 0
        j = min(len(x), len(br) - i)
        if j > 0: br[i:i + j] += x[:j]
    br = br[:n]; niv = db(suiveur(par_ms(br), 3., 90.)); br = br * etale(lin(-np.clip(niv + 14, 0, None) * .6), n)[:, None]; br = br * etale(lin(-4. * act), n)[:, None]
    x = voix + m + br; x = filtre(x, 'highpass', 30); q = int(.012 * SR); x[-q:] *= np.linspace(1, 0, q)[:, None]
    g = CIBLE - jauge.integrated_loudness(x)
    for _ in range(4):
        y, red = limiteur(x * lin(g), PLAFOND); l = jauge.integrated_loudness(y); g += CIBLE - l
        if abs(CIBLE - l) < .1: break
    z = np.stack([resample_poly(y[:, c], 160, 147) for c in (0, 1)], 1); z = z[: int(round(T['duree'] * 48000))]; sf.write(f'{B}/{ep}/mix.wav', z, 48000, subtype='PCM_24')
    # contrôle : voix face au reste, là où l'on parle (pondération K approchée)
    K = lambda a: filtre(cloche(a, 3000, 4., .7), 'highpass', 90); W = int(.2 * SR); e = lambda a: np.sqrt((K(a)[: n // W * W] ** 2).mean(1).reshape(-1, W).mean(1)); ev, er, em = e(voix), e(m + br), e(m); ok = db(ev) > -30; rap = db(ev[ok]) - db(er[ok]); tt = np.where(ok)[0] * .2
    crete = max(db(np.abs(resample_poly(z[:, c], 4, 1)).max()) for c in (0, 1)); lim = db(red).min()
    print(f"{ep}: {len(z) / 48000:.2f} s | {jauge.integrated_loudness(y):.1f} LUFS | crête vraie {crete:.1f} dB | limiteur {lim:.1f} dB au plus, actif {100 * (db(red) < -1).mean():.0f} % | voix/musique {np.median(db(ev[ok]) - db(em[ok])):.0f} dB | voix/reste médian {np.median(rap):.0f} dB, 5e centile {np.percentile(rap, 5):.0f} dB | couvert à {[round(float(a), 1) for a, b in zip(tt, rap) if b < 1.5]}", flush=True)


if __name__ == '__main__':
    for ep in sys.argv[1:]: mixe(ep)
