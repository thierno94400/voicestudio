"""Outils sonores communs : lecture des enregistrements, filtres, réverbération, assemblage."""
import os
from fractions import Fraction
from functools import lru_cache
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SONS = os.environ.get('SV_SONS') or os.path.join(ICI, 'sons')   # enregistrements libres, rangés là par audio/sons.py


def db(x): return 20 * np.log10(np.maximum(x, 1e-7))
def lin(d): return 10 ** (d / 20)
def T(d): return np.arange(int(d * SR)) / SR
def filtre(x, t, f, o=2): return sosfilt(butter(o, f, t, fs=SR, output='sos'), x, axis=0).astype('float32')


@lru_cache(None)
def _lit(chemin, debut, duree):
    with sf.SoundFile(chemin) as f:
        f.seek(min(int(debut * f.samplerate), max(0, f.frames - 1))); sr = f.samplerate; x = f.read(-1 if duree is None else int(duree * sr), dtype='float32', always_2d=True)
    x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
    if sr != SR: q = Fraction(SR, sr).limit_denominator(1000); x = resample_poly(x, q.numerator, q.denominator, axis=0).astype('float32')
    return x


def enregistrement(nom, debut=0., duree=None):
    """Lit « dossier/nom » dans SONS, quelle que soit son extension : stéréo, 44,1 kHz."""
    for ext in ('.ogg', '.mp3'):
        if os.path.exists(os.path.join(SONS, nom + ext)): return _lit(os.path.join(SONS, nom + ext), debut, duree)
    raise FileNotFoundError(f'{nom} absent de {SONS} : lancer « python audio/sons.py »')


def vitesse(x, r):
    """Lecture plus rapide (et plus aiguë) si r > 1, plus lente si r < 1."""
    if r == 1: return x
    n = max(2, int(len(x) / r) - 1); p = np.arange(n) * r; return np.stack([np.interp(p, np.arange(len(x)), x[:, i]) for i in (0, 1)], 1).astype('float32')


def fondu(x, a=.004, r=.02):
    n, m = min(len(x), int(a * SR)), min(len(x), int(r * SR)); x = x.copy()
    if n: x[:n] = (x[:n].T * np.linspace(0, 1, n)).T
    if m: x[-m:] = (x[-m:].T * np.linspace(1, 0, m)).T
    return x


def reverb(x, duree=1.5, coupe=5200, graine=1):
    rng = np.random.default_rng(graine); n = int(duree * SR); t = np.arange(n) / SR; ir = rng.standard_normal((n, 2)) * np.exp(-6.2 * t / duree)[:, None]; ir[: int(.012 * SR)] = 0; ir = filtre(filtre(ir, 'lowpass', coupe, 1), 'highpass', 220, 1); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, i], ir[:, i])[: len(x)] for i in (0, 1)], 1).astype('float32')


def st(x, pan=0.): a = (pan + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1).astype('float32') * 1.414
def souffle(r, d, ch=2): return r.standard_normal((int(d * SR), ch)).astype('float32')


def bande(x, f0, f1, q=.5, pas=256):
    """Bruit dont la bande passante glisse de f0 à f1 (f0 peut être une liste de fréquences)."""
    n = len(x); F = np.atleast_1d(f0) if np.ndim(f0) else np.array([f0, f1]); f = np.exp(np.interp(np.linspace(0, 1, n // pas + 1), np.linspace(0, 1, len(F)), np.log(F))); y = np.zeros_like(x); z = None
    for i, c in enumerate(f):
        a, b = i * pas, min(n, (i + 1) * pas)
        if a >= b: break
        s = butter(2, [max(25, c * 2 ** -q), min(SR * .47, c * 2 ** q)], 'bandpass', fs=SR, output='sos')
        if z is None: z = np.zeros((s.shape[0], 2, x.shape[1]))
        y[a:b], z = sosfilt(s, x[a:b], axis=0, zi=z)
    return y


def pose(L, d):
    """Place des sons (son, instant, gain) sur une piste de d secondes."""
    x = np.zeros((int(d * SR), 2), 'float32')
    for y, t, g in L:
        i = int(t * SR); n = min(len(y), len(x) - i)
        if n > 0: x[i:i + n] += y[:n] * g
    return x


def queue(x, d=1.2, g=.35): x = np.concatenate([x, np.zeros((int(d * .8 * SR), 2), 'float32')]); return x + g * reverb(x, d)
