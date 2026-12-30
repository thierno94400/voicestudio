"""Bruitages : tous fabriqués ici (synthèse) ou tirés d'instruments libres (VSCO 2 CE, CC0). Un nom → un son stéréo."""
import os, glob
import numpy as np
from scipy.signal import butter, sosfilt
from instruments import SR, VSCO, lire
from musique import Orchestre, filtre, reverb, midi, PC

PENTA = [0, 2, 4, 7, 9]
# force visée (dB, crête RMS sur 60 ms) ; absent = -23
FORCE = {'tampon': -17, 'boum': -14, 'impact': -18, 'tada': -20, 'jingle': -17, 'buzz': -23, 'glisse': -27, 'whoosh': -24, 'pop': -23, 'tic': -28, 'tictac': -27, 'bip': -30, 'bipplat': -28, 'bloc': -26, 'pas': -26, 'clic': -24, 'carte': -26, 'vent': -28, 'vague': -27, 'pluie': -30, 'espace': -32, 'cigales': -31, 'grillons': -33, 'feu': -28, 'ventilo': -33, 'fusee': -21, 'avion': -25, 'moteur': -29, 'foule': -28, 'clavier': -30, 'feuilles': -30, 'crayon': -29, 'rideau': -26, 'laser': -22, 'photo': -24, 'coeur': -20, 'pasgeant': -20, 'debris': -25, 'mystere': -26, 'alarme': -27, 'klaxon': -26, 'reveil': -25, 'electrique': -25, 'plume': -30, 'choeur': -24, 'ange': -25, 'rugir': -20, 'elephant': -23, 'gong': -21, 'cymbale': -25, 'eteint': -21, 'chute': -24, 'trombone': -22, 'scratch': -21, 'tonnerre': -20}
O = None


def T(d): return np.arange(int(d * SR)) / SR
def st(x, pan=0.): a = (pan + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1).astype('float32') * 1.414
def fondu(x, a=.004, r=.02):
    n, m = min(len(x), int(a * SR)), min(len(x), int(r * SR)); x = x.copy(); x[:n] = (x[:n].T * np.linspace(0, 1, n)).T; x[-m:] = (x[-m:].T * np.linspace(1, 0, m)).T; return x
def sinus(f, d=None):
    f = np.asarray(f, float); f = np.full(int(d * SR), f) if f.ndim == 0 else f; return np.sin(2 * np.pi * np.cumsum(f) / SR)
def harmo(f, n=8, p=1.): f = np.asarray(f, float); ph = 2 * np.pi * np.cumsum(f) / SR; return sum(np.sin(ph * k) / k ** p for k in range(1, n + 1))
def souffle(r, d, ch=2): return r.standard_normal((int(d * SR), ch)).astype('float32')
def bande(x, f0, f1, q=.5, pas=256):
    """Bruit dont la bande passante glisse de f0 à f1 (listes de fréquences acceptées)."""
    n = len(x); f = np.exp(np.interp(np.linspace(0, 1, n // pas + 1), np.linspace(0, 1, len(np.atleast_1d(f0))) if np.ndim(f0) else [0, 1], np.log(np.atleast_1d(f0)) if np.ndim(f0) else [np.log(f0), np.log(f1)])); y = np.zeros_like(x); z = None
    for i, c in enumerate(f):
        a, b = i * pas, min(n, (i + 1) * pas)
        if a >= b: break
        s = butter(2, [max(25, c * 2 ** -q), min(SR * .47, c * 2 ** q)], 'bandpass', fs=SR, output='sos')
        if z is None: z = np.zeros((s.shape[0], 2, x.shape[1]))
        y[a:b], z = sosfilt(s, x[a:b], axis=0, zi=z)
    return y
def pose(L, d):
    x = np.zeros((int(d * SR), 2), 'float32')
    for y, t, g in L: _ajoute(x, y, t, g)
    return x
def _ajoute(x, y, t, g):
    i = int(t * SR); n = min(len(y), len(x) - i)
    if n > 0: x[i:i + n] += y[:n] * g
def ech(motif, k=0, d=None, ratio=1.):
    L = sorted(glob.glob(os.path.join(glob.escape(VSCO), motif)))
    if not L: raise FileNotFoundError(motif)
    x = lire(L[k % len(L)])
    if ratio != 1: n = int(len(x) / ratio) - 1; p = np.arange(n) * ratio; x = np.stack([np.interp(p, np.arange(len(x)), x[:, i]) for i in (0, 1)], 1).astype('float32')
    return fondu(x[:int(d * SR)] if d else x, .001, .08) / (np.abs(x).max() + 1e-9)
def n(i, m, d, v=1.): return O.note(i, int(m), d, v)
def deg(ton, k, base=60): return base + (PC[ton] - base) % 12 + 12 * (k // 5) + PENTA[k % 5]
def queue(x, d=1.2, g=.35): x = np.concatenate([x, np.zeros((int(d * .8 * SR), 2), 'float32')]); return x + g * reverb(x, d)
def goutte_(f0, f1, d=.09): t = T(d); return sinus(f0 * (f1 / f0) ** (t / d) ** .6) * np.exp(-t / (d * .34))


def pop(r, ton, k): m = deg(ton, [2, 4, 3, 5, 4, 6][k % 6], 72); f = 440 * 2 ** ((m - 69) / 12); t = T(.13); return st(sinus(f * (.55 + .45 * np.minimum(1, t / .035))) * np.exp(-t / .032)) + .25 * filtre(souffle(r, .13), 'highpass', 3000) * np.exp(-t / .004)[:, None]
def glisse(r, ton, k): d = .36; t = T(d); return bande(souffle(r, d), [500, 2600, 900], 0, .7) * (np.sin(np.pi * (t / d) ** .7) ** 2)[:, None]
def whoosh(r, ton, k): d = .55; t = T(d); p = np.linspace(-.7, .7, len(t)) * (1 if k % 2 else -1); x = bande(souffle(r, d), [180, 1700, 320], 0, .9).mean(1) * np.sin(np.pi * (t / d) ** .8) ** 2; a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def tic(r, ton, k): return ech('VSCO 1 Percussion/varWood/wood_click_pp_*.wav', k, .12, 1.25 if k % 2 else 1.05)
def tictac(r, ton, k): return pose([(ech('VSCO 1 Percussion/varWood/wood_click3.wav', 0, .12, 1.2), 0, 1), (ech('VSCO 1 Percussion/varWood/wood_click_mp.wav', 0, .12, .95), .24, .9)], .42)
def bloc(r, ton, k): return ech('Percussion/LogDrumHi_MedM_v2*.wav', k, .3, 2 ** (PENTA[k % 5] / 12))
def tada(r, ton, k):
    b = 60 + (PC[ton] - 60) % 12; L = []
    for m in (b + 7, b + 11, b + 14): L += [(n('violonS', m + 12, .1), 0, .5), (n('marimba', m, .1), 0, .5)]
    for m in (b, b + 4, b + 7, b + 12): L += [(n('violonS', m + 12, .35), .13, .7), (n('marimba', m + 12, .5), .13, .6), (n('cor', m - 12 if m - 12 >= 41 else m, .5), .13, .5)]
    return queue(pose(L + [(n('glock', b + 24 if b + 24 < 100 else b + 12, .8), .13, .5), (ech('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp.wav', 0, 1), .13, .1)], 1.1), .9, .25)
def tampon(r, ton, k): t = T(.32); return st(sinus(150 * np.exp(-t / .05) + 52) * np.exp(-t / .075)) * 1.1 + .55 * np.pad(ech('VSCO 1 Percussion/varWood/slapstick*.wav', k, .22, .8), ((0, max(0, len(t) - int(.22 * SR))), (0, 0)))[: len(t)] + .22 * filtre(souffle(r, .32), 'bandpass', [600, 2600]) * np.exp(-t / .03)[:, None]
def bip(r, ton, k): return st(fondu(sinus(1046.5 * (1.12 if k % 10 == 9 else 1), .09), .003, .02))
def bipplat(r, ton, k): return st(fondu(sinus(940., .8), .005, .1))
def _gamme(ton, ordre, pas, instr='harpe'): return queue(pose([(n(instr, deg(ton, j, 60), .5), i * pas, .6 + .4 * i / len(ordre)) for i, j in enumerate(ordre)], len(ordre) * pas + .8), 1.2, .3)
def montee(r, ton, k): return _gamme(ton, range(0, 13), .042)
def descente(r, ton, k): return _gamme(ton, range(12, -1, -1), .045)
def pas(r, ton, k): return pose([(ech('Percussion/LogDrumLo_MedM_v1*.wav', i, .16, .8 + .12 * (i % 2)), i * .17, 1 if i % 2 == 0 else .8) for i in range(4)], .75)
def pasgeant(r, ton, k):
    t = T(.7); x = st(sinus(78 * np.exp(-t / .09) + 34) * np.exp(-t / .16)) + .5 * filtre(souffle(r, .7), 'lowpass', 420) * np.exp(-t / .13)[:, None]; return pose([(x, 0, 1), (x, .55, .85)], 1.25)
def impact(r, ton, k): t = T(.9); return queue(st(sinus(95 * np.exp(-t / .06) + 41) * np.exp(-t / .2)) + .6 * ech('Percussion/BDrumNewhit_v5*.wav', k, .9)[: len(t)] + .18 * filtre(souffle(r, .9), 'bandpass', [300, 2400]) * np.exp(-t / .05)[:, None], 1.1, .22)
def clochette(r, ton, k): return queue(pose([(n('glock', deg(ton, 6 + k % 3, 72), .7), 0, 1), (ech('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp.wav', 0, .7), 0, .12)], .9), 1, .3)
def ding(r, ton, k): return queue(n('glock', deg(ton, 7, 72), .9), 1, .3)
def cloche(r, ton, k): return queue(pose([(n('glock', deg(ton, 7, 72), .5), 0, .9), (n('glock', deg(ton, 9, 72), .8), .13, 1)], 1), 1, .3)
def coeur(r, ton, k): t = T(.24); b = st(sinus(88 * np.exp(-t / .04) + 46) * np.exp(-t / .06)); return pose([(b, 0, 1), (b, .2, .75)], .5) + .25 * filtre(pose([(b, 0, 1), (b, .2, .75)], .5), 'highpass', 120)
def clic(r, ton, k): t = T(.05); c = filtre(souffle(r, .05), 'bandpass', [1600, 5200]) * np.exp(-t / .0035)[:, None]; return pose([(c, 0, 1), (c, .075, .6)], .16)
def etire(r, ton, k): t = T(.55); u = t / .55; return st(harmo(170 * (1 + 1.7 * u ** 1.6) * (1 + .02 * np.sin(2 * np.pi * 17 * t)), 5, 1.4) * np.sin(np.pi * u ** .8) ** .8 * (.75 + .25 * np.sin(2 * np.pi * 31 * t)))
def photo(r, ton, k): t = T(.06); c = filtre(souffle(r, .06), 'bandpass', [900, 6500]) * np.exp(-t / .008)[:, None]; m = filtre(souffle(r, .06), 'bandpass', [500, 1800]) * np.exp(-t / .012)[:, None]; return pose([(c, 0, 1), (m, .02, .6), (c, .11, .8), (m, .125, .5)], .25)
def goutte(r, ton, k): return queue(st(goutte_(760 + 90 * (k % 3), 1750 + 150 * (k % 3), .11)), .8, .35)
def ploc(r, ton, k): return queue(st(goutte_(330 + 60 * (k % 4), 760 + 80 * (k % 4), .13)), .7, .25)
def carte(r, ton, k): t = T(.12); return filtre(souffle(r, .12), 'bandpass', [1400, 6000]) * (np.exp(-t / .02) * (t > .012) + .8 * np.exp(-((t - .008) / .004) ** 2))[:, None]
def trombone(r, ton, k):
    L = []; b = midi('Bb3')
    for i, (d, dm) in enumerate(((.2, 0), (.2, -1), (.2, -2), (.62, -3))):
        t = T(d); f = 440 * 2 ** ((b + dm - 69) / 12) * (1 + (.018 * np.sin(2 * np.pi * 5.5 * t) if i == 3 else 0)) * (1 - (.05 * (t / d) ** 2 if i == 3 else 0)); w = .5 - .5 * np.cos(2 * np.pi * np.minimum(1, t / min(d, .3))); x = harmo(f, 14, 1.); y = filtre(x[:, None], 'lowpass', 520)[:, 0] * (1 - w) + filtre(x[:, None], 'lowpass', 1900)[:, 0] * w; L.append((fondu(st(y), .02, .05), sum((.2, .2, .2)[:i]), .8))
    return queue(pose(L, 1.3), .7, .15)
def plouf(r, ton, k): d = .7; t = T(d); x = bande(souffle(r, d), [2400, 900, 420], 0, 1.1) * (np.minimum(1, t / .015) * np.exp(-t / .16))[:, None]; return x + pose([(st(goutte_(300 + 500 * r.random(), 700 + 900 * r.random(), .09), r.uniform(-.6, .6)), .12 + .4 * r.random(), .25) for _ in range(9)], d)
def buzz(r, ton, k): x = np.sign(sinus(139., .36)) * .5 + np.sign(sinus(147., .36)) * .5; return fondu(st(filtre(x[:, None], 'lowpass', 1500)[:, 0]), .004, .04)
def chute(r, ton, k): d = .85; t = T(d); return st(sinus(1500 * (.2 ** (t / d)) * (1 + .015 * np.sin(2 * np.pi * 7 * t))) * np.minimum(1, t / .05) * (1 - (t / d) ** 6)) + .06 * filtre(souffle(r, d), 'bandpass', [1200, 5000])
def elephant(r, ton, k): d = .85; t = T(d); u = t / d; f = np.interp(u, [0, .12, .45, .8, 1], [390, 720, 840, 760, 430]) * (1 + .03 * np.sin(2 * np.pi * 27 * t) + .02 * np.sin(2 * np.pi * 6 * t)); x = harmo(f, 9, .7) * (.7 + .3 * np.sin(2 * np.pi * 31 * t)); x = np.tanh(1.6 * x) + .25 * filtre(souffle(r, d), 'bandpass', [900, 3500])[:, 0]; return queue(st(filtre(x[:, None], 'bandpass', [420, 4200])[:, 0] * np.minimum(1, t / .05) * np.minimum(1, (1 - u) / .2)), .7, .2)
def crayon(r, ton, k): d = .7; t = T(d); return filtre(souffle(r, d), 'bandpass', [2200, 6500]) * (np.abs(np.sin(2 * np.pi * 5.2 * t)) ** 1.5 * np.minimum(1, (d - t) / .1))[:, None]
def vent(r, ton, k): d = 1.8; t = T(d); return bande(souffle(r, d), [320, 760, 430, 880, 380], 0, .45) * (np.sin(np.pi * t / d) ** .8)[:, None]
def bulles(r, ton, k): return queue(pose([(st(goutte_(f, f * (1.7 + r.random()), .06 + .05 * r.random()), r.uniform(-.7, .7)), i * .055 + .02 * r.random(), .5 + .5 * r.random()) for i, f in enumerate(r.uniform(320, 900, 12))], .95), .7, .2)
def vague(r, ton, k): d = 1.7; t = T(d); u = t / d; return filtre(bande(souffle(r, d), [420, 1500, 700, 380], 0, 1.3), 'highpass', 160) * (np.interp(u, [0, .35, .55, 1], [0, 1, .7, 0]) ** 1.4)[:, None]
def youpi(r, ton, k): return pose([(_gamme(ton, range(5, 13), .035, 'glock'), 0, .5), (st(sinus(np.interp(T(.4), [0, .4], [520, 1250]) * (1 + .02 * np.sin(2 * np.pi * 9 * T(.4)))) * np.sin(np.pi * T(.4) / .4)), 0, .35), (ech('Percussion/Sleighbells_Hit*.wav', 0, .5), .28, .25)], 1.3)
def metal(r, ton, k): return ech('Percussion/BrakeDrum1_Hammer_v1*.wav', 0, .8, .8)
def alarme(r, ton, k): return pose([(st(fondu(filtre(np.tanh(2 * sinus(f, .13))[:, None], 'lowpass', 2600)[:, 0], .004, .015)), i * .15, 1) for i, f in enumerate((784., 988.) * 3)], .95)
def eteint(r, ton, k): d = .75; t = T(d); f = 620 * np.exp(-t / .22) + 36; return st(harmo(f, 7, 1.1) * np.exp(-t / .34)) + .12 * bande(souffle(r, d), 2500, 180, .8) * np.exp(-t / .2)[:, None]
def miam(r, ton, k): t = T(.15); return pose([(filtre(souffle(r, .15), 'bandpass', [700, 3600]) * (np.exp(-t / .03) * (.45 + .55 * (r.random(len(t)) > .6)))[:, None], i * .19, 1 - .15 * i) for i in range(3)], .65)
def ressort(r, ton, k): d = .7; t = T(d); return st(harmo(210 * (1 + .55 * np.exp(-t / .3) * np.sin(2 * np.pi * (15 - 8 * t / d) * t)) + 120 * t / d, 4, 1.3) * np.exp(-t / .24))
def grince(r, ton, k): d = .75; t = T(d); u = t / d; f = np.interp(u, [0, .3, .7, 1], [980, 760, 620, 380]) * (1 + .05 * r.standard_normal(len(t)).cumsum() / 900); return st(filtre((harmo(f, 6, .8) * (.6 + .4 * np.sin(2 * np.pi * 43 * t)))[:, None], 'highpass', 500)[:, 0] * np.sin(np.pi * u ** .6)) + .3 * bande(souffle(r, d), 2600, 1100, .5) * np.sin(np.pi * u)[:, None]
def mystere(r, ton, k): b = 60 + (PC[ton] - 60) % 12; return queue(pose([(n('tremolo', b + 3, 1.), 0, .6), (n('tremolo', b + 9, 1.), 0, .55), (n('harpe', b - 12, 1.2), 0, .8), (n('glock', b + 30 if b + 30 < 100 else b + 18, .8), .25, .4), (n('glock', b + 27 if b + 27 < 100 else b + 15, .8), .45, .35)], 1.5), 1.3, .4)
def laser(r, ton, k): d = .34; t = T(d); return queue(st(np.tanh(1.5 * harmo(2600 * np.exp(-t / .085) + 210, 4, 1.2)) * np.exp(-t / .12)), .5, .18)
def boum(r, ton, k): d = 1.6; t = T(d); return queue(st(sinus(120 * np.exp(-t / .07) + 33) * np.exp(-t / .33)) * 1.2 + bande(souffle(r, d), [1800, 420, 130], 0, 1.3) * 1.6 * np.exp(-t / .3)[:, None] + .5 * np.pad(ech('Percussion/BDrumNewhit_v7*.wav', 0, 1.2), ((0, len(t) - int(1.2 * SR)), (0, 0)))[: len(t)], 1.4, .25)
def debris(r, ton, k): return pose([(ech('Percussion/LogDrumHi_MedM_v1*.wav', i, .1, r.uniform(1.4, 3.2)), .75 * r.random() ** 1.4, .2 + .6 * r.random()) for i in range(16)] + [(filtre(souffle(r, .05), 'bandpass', [1500, 7000]) * np.exp(-T(.05) / .006)[:, None], .8 * r.random(), .4 * r.random()) for _ in range(18)], .95)
def coupe(r, ton, k): t = T(.2); return bande(souffle(r, .2), 2200, 8000, .6) * (np.sin(np.pi * t / .2) ** 2)[:, None] + .25 * pose([(ech('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp_muted1.wav', 0, .16, 1.5), .06, 1)], .2)
def ange(r, ton, k): b = 60 + (PC[ton] - 60) % 12; return queue(pose([(_gamme(ton, range(3, 15), .05), 0, .8)] + [(_voy(440 * 2 ** ((m - 69) / 12), 1.5, 'a', r), .15, .22) for m in (b, b + 4, b + 7, b + 12)], 1.9), 1.6, .4)
def _voy(f, d, v, r):
    """Voix chantée de synthèse (formants)."""
    t = T(d); x = harmo(f * (1 + .006 * np.sin(2 * np.pi * 5.2 * t + r.random() * 6) + .002 * r.standard_normal()), 24, .55); F = {'a': (780, 1150, 2700), 'o': (450, 800, 2600), 'i': (320, 2200, 2900)}[v]; y = sum(filtre(x[:, None], 'bandpass', [q * .86, q * 1.16])[:, 0] * g for q, g in zip(F, (1, .7, .3))); return st(y * np.minimum(1, t / .22) * np.minimum(1, (d - t) / .35), r.uniform(-.4, .4))
def choeur(r, ton, k): b = 48 + (PC[ton] - 48) % 12; return queue(pose([(_voy(440 * 2 ** ((m + e - 69) / 12), 1.9, 'a', r), .02 * j, .3) for j, (m, e) in enumerate([(m, e) for m in (b, b + 7, b + 12, b + 16, b + 19) for e in (-.06, .05)])], 2), 1.8, .5)
def foule(r, ton, k): return queue(pose([(_voy(f * (1 + .02 * r.standard_normal()), .9 + .3 * r.random(), 'o', r), .12 * r.random(), .16) for f in r.uniform(140, 420, 16)] + [(filtre(souffle(r, 1.1), 'bandpass', [500, 2400]) * (np.sin(np.pi * T(1.1) / 1.1) ** 2)[:, None], 0, .1)], 1.4), 1, .3)
def rugir(r, ton, k): d = 1.15; t = T(d); u = t / d; f = np.interp(u, [0, .15, .6, 1], [95, 150, 120, 62]) * (1 + .05 * np.sin(2 * np.pi * 23 * t)); x = np.tanh(2.2 * harmo(f, 16, .5)) + .9 * filtre(souffle(r, d), 'bandpass', [180, 1500])[:, 0]; x *= .6 + .4 * np.sin(2 * np.pi * np.interp(u, [0, 1], [38, 24]) * t); return queue(st(bande(np.stack([x, x], 1), [420, 900, 700, 330], 0, 1.4).mean(1) * np.interp(u, [0, .08, .6, 1], [0, 1, .85, 0])), .9, .2)
def fusee(r, ton, k): d = 2.; t = T(d); u = t / d; return filtre(souffle(r, d), 'lowpass', 900) * (np.interp(u, [0, .12, .5, 1], [0, 1, .8, 0]) * (.8 + .2 * np.sin(2 * np.pi * 19 * t)))[:, None] + .4 * bande(souffle(r, d), 900, 2600, .8) * np.interp(u, [0, .2, 1], [0, .6, 0])[:, None]
def magie(r, ton, k): return queue(pose([(ech('VSCO 1 Percussion/varMetal/various/windchimes_fastAsc1.wav', 0, 1.3), 0, .5), (_gamme(ton, range(7, 14), .06, 'glock'), .05, .35)], 1.5), 1.2, .3)
def rembobine(r, ton, k): d = .75; t = T(d); u = t / d; return st(np.tanh(harmo(np.interp(u, [0, 1], [300, 1500]) * (1 + .25 * np.sin(2 * np.pi * 21 * t)), 4, 1.)) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 21 * t))) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .05) * .6) + .3 * bande(souffle(r, d), 800, 4000, .8)
def gong(r, ton, k): return fondu(ech('Percussion/gongHit_mf*.wav', 0, 2.6), .001, 1.2)
def rideau(r, ton, k): d = .75; t = T(d); return bande(souffle(r, d), [600, 1500, 700], 0, .9) * (np.sin(np.pi * t / d) ** 1.2 * (.75 + .25 * np.sin(2 * np.pi * 14 * t)))[:, None]
def espace(r, ton, k): b = 36 + (PC[ton] - 36) % 12; d = 2.6; t = T(d); x = sum(sinus(440 * 2 ** ((b + m - 69) / 12) * (1 + .002 * np.sin(2 * np.pi * .4 * t + m)), None) * g for m, g in ((0, 1), (7, .6), (12, .5), (19, .25), (26, .14))); return queue(st(x * np.sin(np.pi * t / d) ** 1.2) + .1 * bande(souffle(r, d), 900, 2200, .6) * np.sin(np.pi * t / d)[:, None], 1.6, .4)
def cigales(r, ton, k): d = 1.9; t = T(d); return filtre(souffle(r, d), 'bandpass', [4300, 6400]) * ((.35 + .65 * np.abs(np.sin(2 * np.pi * 11.5 * t)) ** 3) * np.minimum(1, t / .25) * np.minimum(1, (d - t) / .4))[:, None]
def grillons(r, ton, k): d = 1.6; t = T(d); return st(sinus(4350., d) * (np.sin(2 * np.pi * 26 * t) > 0) * (np.sin(2 * np.pi * 2.1 * t) > .1) * np.minimum(1, t / .2) * np.minimum(1, (d - t) / .4), .4)
def plume(r, ton, k): d = .9; t = T(d); return bande(souffle(r, d), 1500, 3200, .5) * (np.sin(np.pi * t / d) ** 2)[:, None] * .5 + pose([(n('harpe', deg(ton, 9, 72), .8), .1, .5)], d)
def tonnerre(r, ton, k): d = 2.2; t = T(d); e = np.interp(t, [0, .03, .25, .5, .8, 1.3, d], [0, 1, .5, .8, .35, .2, 0]); return bande(souffle(r, d), [1200, 260, 160, 90], 0, 1.4) * (e * (.75 + .25 * np.interp(t, np.arange(0, d + .06, .06), r.random(int(d / .06) + 2)[: len(np.arange(0, d + .06, .06))])))[:, None]
def pluie(r, ton, k): d = 1.8; t = T(d); return filtre(souffle(r, d), 'bandpass', [2200, 9000]) * (np.sin(np.pi * t / d) ** .6)[:, None] * .5 + pose([(st(goutte_(r.uniform(900, 2200), r.uniform(1800, 4000), .03), r.uniform(-.9, .9)), 1.6 * r.random(), .35) for _ in range(40)], d)
def ovni(r, ton, k): d = 1.1; t = T(d); return queue(st(sinus(np.interp(t, [0, .3, .7, d], [480, 880, 700, 1040]) * (1 + .035 * np.sin(2 * np.pi * 6.2 * t))) * np.sin(np.pi * t / d) ** .7), 1.2, .35)
def electrique(r, ton, k): return ech('Percussion/temp/zap*_v1.wav', k, .7)
def beurk(r, ton, k): d = .5; t = T(d); u = t / d; x = harmo(190 * (1 - .45 * u) * (1 + .06 * np.sin(2 * np.pi * 19 * t)), 14, .8); return st(bande(np.stack([x, x], 1), [420, 900, 380], 0, .7).mean(1) * np.sin(np.pi * u ** .7))
def tuyau(r, ton, k): return queue(pose([(st(goutte_(f, f * 1.9, .13)), i * .1, 1) for i, f in enumerate((150, 190, 170, 220, 180, 260))], .9), .6, .4)
def piece(r, ton, k): return queue(pose([(n('glock', deg(ton, 8, 72), .3), 0, .8), (n('glock', deg(ton, 10, 72), .7), .075, 1)], .9), .8, .2)
def tambour(r, ton, k): return fondu(ech('Percussion/Snare2-rollSN*.wav', 0, 1.), .02, .15)
def cymbale(r, ton, k): return fondu(ech('Percussion/cymbal-crash1_mp*.wav', 0, 1.6), .001, .9)
def quiz(r, ton, k): return queue(pose([(n('marimba', deg(ton, j, 72), .3), i * .15, .9) for i, j in enumerate((0, 2, 1, 3))] + [(n('violonP', deg(ton, j, 72), .2), i * .15, .5) for i, j in enumerate((0, 2, 1, 3))], .9), .7, .2)
def moteur(r, ton, k): d = 1.7; t = T(d); u = t / d; x = np.tanh(1.5 * harmo(np.interp(u, [0, .5, 1], [62, 74, 58]) * (1 + .01 * np.sin(2 * np.pi * 9 * t)), 12, .8)); return st(filtre(x[:, None], 'bandpass', [90, 900])[:, 0] * np.sin(np.pi * u) ** .8)
def klaxon(r, ton, k): x = filtre(np.tanh(1.4 * (harmo(np.full(int(.13 * SR), 440.), 7, .8) + harmo(np.full(int(.13 * SR), 554.4), 7, .8)))[:, None], 'lowpass', 2600)[:, 0]; x = fondu(st(x), .006, .02); return pose([(x, 0, 1), (x, .19, 1)], .4)
def avion(r, ton, k): d = 1.9; t = T(d); u = t / d; e = np.interp(u, [0, .4, 1], [0, 1, 0]) ** 1.3; return filtre(souffle(r, d), 'bandpass', [140, 1500]) * e[:, None] + .1 * st(harmo(np.interp(u, [0, 1], [880, 620]), 3, 1.) * e)
def panneau(r, ton, k): return pose([(filtre(souffle(r, .03), 'bandpass', [1200, 5000]) * np.exp(-T(.03) / .004)[:, None], i * .031 + .008 * r.random(), .5 + .5 * r.random()) for i in range(22)], .8)
def dingdong(r, ton, k): return queue(pose([(st(sinus(f, .9) * np.exp(-T(.9) / .28)) + .3 * st(sinus(2.76 * f, .9) * np.exp(-T(.9) / .09)), i * .2, 1 - .1 * i) for i, f in enumerate((659.3, 523.3, 784.))], 1.4), 1, .35)
def badum(r, ton, k): return pose([(ech('Percussion/Snare2-HitSN_v5*.wav', 0, .2), 0, .6), (ech('Percussion/Tumba-HitN_v2*.wav', 0, .3), .13, 1), (ech('Percussion/BDrumNewhit_v4*.wav', 0, .4), .32, .8), (ech('Percussion/cymbal-crash1_mp*.wav', 0, .9), .32, .7)], 1.25)
def envoi(r, ton, k): d = .3; t = T(d); return bande(souffle(r, d), 700, 4200, .5) * (np.sin(np.pi * (t / d) ** 1.5) ** 2)[:, None] + .3 * st(sinus(np.interp(t, [0, d], [500, 1300])) * np.sin(np.pi * t / d))
def message(r, ton, k): return pose([(pop(r, ton, 2), 0, 1), (pop(r, ton, 3), .1, 1)], .3)
def tristounet(r, ton, k): b = 60 + (PC[ton] - 60) % 12; return queue(pose([(n('clarinette', b + 12, .3), .1, .8), (n('clarinette', b + 8, .3), .42, .75), (n('clarinette', b + 5, .5), .74, .8), (n('harpe', b - 7, 1.), .1, .6), (n('harpe', b, .9), .42, .5)], 1.5), 1.2, .3)
def lasso(r, ton, k): d = .75; t = T(d); return bande(souffle(r, d), [700, 1500, 800, 1800], 0, .5) * (np.abs(np.sin(2 * np.pi * 3.4 * t)) ** 2 * np.minimum(1, (d - t) / .1))[:, None]
def reveil(r, ton, k): d = 1.; t = T(d); b = sum(sinus(f, d) * g for f, g in ((1870., 1), (2630., .7), (4210., .4))); return st(b * (.25 + .75 * np.abs(np.sin(2 * np.pi * 14 * t)) ** .7) * np.minimum(1, (d - t) / .1))
def clavier(r, ton, k): return pose([(filtre(souffle(r, .03), 'bandpass', [1100, 4800]) * np.exp(-T(.03) / .004)[:, None], i * .085 + .03 * r.random(), .5 + .5 * r.random()) for i in range(14)], 1.3)
def caisse(r, ton, k): return queue(pose([(filtre(souffle(r, .05), 'bandpass', [900, 5000]) * np.exp(-T(.05) / .008)[:, None], 0, .8), (metal(r, ton, 0), .05, .35), (n('glock', 96, .8), .13, .9), (n('glock', 100, .8), .13, .6)], 1), .6, .15)
def violon(r, ton, k): b = 72 + (PC[ton] - 72) % 12; return queue(pose([(n('violon', b, .45), 0, .8), (n('violon', b - 2, .4), .45, .75), (n('violon', b - 4, 1.), .85, .8)], 2.1), 1.5, .45)
def feuilles(r, ton, k): d = .8; t = T(d); return filtre(souffle(r, d), 'highpass', 3200) * (np.interp(t, np.linspace(0, d, 17), r.random(17)) ** 2 * np.sin(np.pi * t / d))[:, None]
def glace(r, ton, k): return queue(pose([(st(sinus(f, .25) * np.exp(-T(.25) / .03), r.uniform(-.7, .7)), t0, g) for f, t0, g in zip(r.uniform(1800, 5200, 14), .5 * r.random(14) ** 1.5, r.uniform(.2, .7, 14))] + [(filtre(souffle(r, .06), 'highpass', 2500) * np.exp(-T(.06) / .006)[:, None], 0, 1), (filtre(souffle(r, .06), 'highpass', 2500) * np.exp(-T(.06) / .006)[:, None], .13, .7)], .85), .8, .25)
def feu(r, ton, k): d = 1.5; t = T(d); return filtre(souffle(r, d), 'bandpass', [180, 900]) * (np.sin(np.pi * t / d) ** .6 * .5)[:, None] + pose([(filtre(souffle(r, .02), 'highpass', 1500) * np.exp(-T(.02) / .002)[:, None], 1.35 * r.random(), .3 + .9 * r.random()) for _ in range(46)], d)
def heros(r, ton, k): b = 48 + (PC[ton] - 48) % 12; b = b if b <= 52 else b - 12; return queue(pose([(n('cor', b, .14), 0, .8), (n('cor', b + 7, .14), .16, .85)] + [(n('cor', m, .7), .32, .8) for m in (b, b + 7, b + 12)] + [(n('violonS', m, .5), .32, .5) for m in (b + 24, b + 28, b + 31)] + [(ech('Percussion/Timpani/Timpani2_Hit_v3*.wav', 0, .9), .32, .3)], 1.3), 1.2, .3)
def scratch(r, ton, k): d = .42; t = T(d); u = t / d; f = np.interp(u, [0, .25, .45, .7, 1], [300, 2600, 500, 1900, 160]); return bande(souffle(r, d), f[::400], 0, .5) * 1.3 * np.minimum(1, (d - t) / .03)[:, None] + st(np.tanh(harmo(f * .5, 6, .8)) * .4 * np.minimum(1, (d - t) / .03))
def rire(r, ton, k): return pose([(n('xylo', deg(ton, j, 72), .1), i * .1, 1 - .08 * i) for i, j in enumerate((7, 5, 7, 5, 6, 4, 5))] + [(n('clarinette', deg(ton, j, 60), .08), i * .1, .5) for i, j in enumerate((7, 5, 7, 5, 6, 4, 5))], 1.1)
def ventilo(r, ton, k): d = 2.; t = T(d); return filtre(souffle(r, d), 'bandpass', [200, 1400]) * ((.7 + .3 * np.sin(2 * np.pi * 21 * t)) * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .5))[:, None]
def jingle(r, ton, k):
    """Signature sonore : quatre notes qui montent, comme une question ; la dernière tombe avec la mascotte."""
    b = 72 + (PC[ton] - 72) % 12; b = b if b < 80 else b - 12; L = []
    for t0, m, v in ((0, 0, .8), (.1, 4, .85), (.26, 7, .95), (.44, 14, 1.)): L += [(n('marimba', b + m, .4), t0, v), (n('violonP', b + m if b + m < 88 else b + m - 12, .25), t0, .7 * v), (n('glock', b + m + 12 if b + m + 12 < 106 else b + m, .8), t0, .4 * v), (n('contrebasse', b - 36 + (0 if m != 7 else 7), .3), t0, .4 * v) if m in (0, 7) else (n('altoP', b - 5, .2), t0, .4)]
    return queue(pose(L + [(pop(r, ton, 1), .82, .5), (ech('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp.wav', 0, 1.), .82, .12)], 1.7), 1.3, .3)


def force(x):
    k = int(.06 * SR); m = np.convolve((x ** 2).mean(1), np.ones(k) / k, 'same'); return 10 * np.log10(m.max() + 1e-12)


def fabrique(nom, ton, k, orchestre, graine=0):
    global O; O = orchestre; r = np.random.default_rng(abs(hash_(nom)) + 17 * k + graine); x = np.nan_to_num(np.asarray(globals()[nom](r, ton, k), 'float32')); x = filtre(x, 'highpass', 32); return fondu(x, .001, .03) * 10 ** ((FORCE.get(nom, -23) - force(x)) / 20)


def hash_(s): h = 7; [h := (h * 31 + ord(c)) % 1000003 for c in s]; return h


if __name__ == '__main__':
    import json; B = os.environ['SV_BUILD']; noms = {}
    for e in 'nuage pieuvre temps france lune tardigrade'.split():
        for s in json.load(open(f'{B}/{e}/sons.json'))['sons']: noms[s['s']] = 1
    o = Orchestre(); mal = []
    for nom in sorted(noms):
        if nom not in globals(): mal.append(nom + ' ABSENT'); continue
        try: x = fabrique(nom, 'G', 0, o)
        except Exception as ex: mal.append(f'{nom} {type(ex).__name__} {ex}'); continue
        F = np.abs(np.fft.rfft(x.mean(1))) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); c = (F * f).sum() / F.sum(); print(f'{nom:11s} {len(x) / SR:4.2f}s crête {20 * np.log10(np.abs(x).max() + 1e-9):6.1f} dB  centre {c:6.0f} Hz')
    print('manquants :', mal)
