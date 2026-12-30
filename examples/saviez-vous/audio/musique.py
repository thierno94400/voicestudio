"""Musique originale de chaque épisode : composée ici, note par note, et jouée par les instruments libres."""
import json, os, re
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.signal import butter, sosfilt, fftconvolve
from instruments import SR, VSCO, CACHE, construire, lire

PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11], 'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], '7sus': [0, 5, 7, 10], '9sus': [0, 5, 10, 14], '6': [0, 4, 7, 9]}


def midi(n):
    m = re.match(r'([A-G])([#b]?)(-?\d)$', n); return 12 * (int(m[3]) + 1) + PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]


def accord(s):
    m = re.match(r'([A-G][#b]?)(.*)$', s); r = (PC[m[1][0]] + {'#': 1, 'b': -1, '': 0}[m[1][1:]]) % 12; return r, QUAL[m[2]]


def grave(r, lo):
    return lo + (r - lo) % 12


def renverse(ch, centre, n, prec=None):
    """Voicing serré autour de « centre », au plus près de l'accord précédent."""
    r, q = accord(ch); pcs = [(r + i) % 12 for i in q]
    if len(pcs) > n: pcs = [p for p in pcs if p != r][:n] if n >= 3 else [pcs[1], pcs[3 if len(pcs) > 3 else 2]]
    best = None
    for b in range(int(centre) - 9, int(centre) + 6):
        if b % 12 not in pcs: continue
        v = [b]; i = pcs.index(b % 12); k = b
        for j in range(1, n):
            p = pcs[(i + j) % len(pcs)]; k += (p - k) % 12 or 12; v.append(k)
        c = abs(np.mean(v) - centre) + (0 if prec is None else .7 * sum(abs(x - y) for x, y in zip(v, prec)) / n)
        if best is None or c < best[0]: best = (c, v)
    return best[1]


class Orchestre:
    # niveau (dB) et position stéréo de chaque pupitre
    MIX = {'contrebasse': (-11, 0), 'celloP': (-9, -.15), 'altoP': (-7, .3), 'violonP': (-6, -.35), 'violonS': (-10, -.4), 'violon': (-10, -.3), 'alto': (-13, .3), 'cello': (-13, .1), 'tremolo': (-15, -.2), 'harpe': (-6, .35), 'clarinette': (-6, .2), 'flute': (-6, -.2), 'fluteT': (-7, -.15), 'basson': (-8, .15), 'cor': (-12, .25), 'marimba': (-8, -.25), 'xylo': (-8, .3), 'glock': (-14, .4), 'piano': (-6, -.05)}

    def __init__(self):
        d = json.load(open(CACHE)) if os.path.exists(CACHE) else construire(); self.fam = {}
        for nom, f in d.items():
            med = float(np.median([s['cents'] for s in f['sons']])); L = [(s['midi'] + s['cents'] / 100, s['p']) for s in f['sons'] if abs(s['cents'] - med) < 40]; self.fam[nom] = (f['sorte'], L)   # les prises douteuses sont écartées
        self.ech, self.notes, self.tour = {}, {}, {}

    def son(self, p):
        if p not in self.ech:
            x = lire(p)[:int(6 * SR)]; k = int(.1 * SR); m = (x[: int(1.6 * SR)] ** 2).mean(1); r = np.sqrt(max(m[j:j + k].mean() for j in range(0, max(1, len(m) - k), k // 2))) + 1e-9; self.ech[p] = x * (.1 / r)   # même force perçue pour chaque note
        return self.ech[p]

    def note(self, instr, m, dur, vel=1.0):
        sorte, L = self.fam[instr]; d = min(abs(m - a) for a, _ in L); proches = [x for x in L if abs(m - x[0]) < d + .35]; k = self.tour.get((instr, m), 0); self.tour[(instr, m)] = k + 1; a, p = proches[k % len(proches)]; cle = (p, m)
        if cle not in self.notes:
            x = self.son(p); ratio = 2 ** ((m - a) / 12); n = int(len(x) / ratio) - 2; pos = np.arange(n) * ratio; self.notes[cle] = np.stack([map_coordinates(x[:, i], [pos], order=3, mode='nearest') for i in (0, 1)], 1).astype('float32')
        x = self.notes[cle]; rel = {'pince': .18, 'lame': .5, 'court': .06, 'tenu': .32, 'piano': .28}[sorte]; n = min(len(x), int((dur + rel) * SR)); y = x[:n].copy(); r = min(n, int(rel * SR)); y[-r:] *= (np.cos(np.linspace(0, np.pi, r)) * .5 + .5)[:, None]
        if sorte == 'tenu': a_ = min(n, int(.09 * SR)); y[:a_] *= np.linspace(0, 1, a_)[:, None] ** 1.5
        return y * vel

    def pan(self, instr): return self.MIX[instr]


def filtre(x, t, f, o=2): return sosfilt(butter(o, f, t, fs=SR, output='sos'), x, axis=0).astype('float32')


class Percus:
    """Percussions : échantillons libres + grosse caisse et charleston de synthèse."""
    P = {'bois1': ('VSCO 1 Percussion/varWood/wood_click3.wav', -14, .15), 'bois2': ('VSCO 1 Percussion/varWood/wood_click_mp.wav', -16, -.15), 'clave': ('VSCO 1 Percussion/varWood/claves_mp.wav', -18, .35), 'shaker1': ("VSCO 1 Percussion/varWood/Camo's Shaker/shake1.wav", -18, .4), 'shaker2': ("VSCO 1 Percussion/varWood/Camo's Shaker/shake4.wav", -21, .4), 'tamb': ('VSCO 1 Percussion/varWood/tambourine_Down.wav', -21, -.4), 'triangle': ('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp.wav', -24, .5), 'trianglem': ('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp_muted1.wav', -24, .5), 'tumba': ('Percussion/Tumba-HitN_v2_rr1_Sum.wav', -18, .2), 'conga': ('Percussion/Conga-HitN_v2_rr1_Sum.wav', -18, .3), 'quinto': ('Percussion/Quinto-HitN_v2_rr1_Sum.wav', -19, .4), 'congat': ('Percussion/Conga-Tap1_v1_rr1_Sum.wav', -18, .3), 'agogo1': ('VSCO 1 Percussion/varMetal/various/agogoBell2_mp_1.wav', -21, -.45), 'agogo2': ('VSCO 1 Percussion/varMetal/various/agogoBell3_f_1.wav', -22, -.45), 'cabasa': ('VSCO 1 Percussion/varMetal/various/cabasa_1.wav', -20, -.35), 'caisse': ('Percussion/Snare2-HitSN_v1_rr1_Sum.wav', -20, .05), 'tapc': ('Percussion/Snare2-taps_v1_rr1_Sum.wav', -17, .05), 'timb': ('Percussion/Timpani/Timpani2_Hit_v3_rr1_Sum.wav', -19, 0), 'crash': ('Percussion/susCymb1-hit_mp_rr1.wav', -24, -.3), 'cresc': ('Percussion/susCymb1-cresc-Short_v1_Sum.wav', -26, -.2)}

    def __init__(self):
        self.c = {}; rng = np.random.default_rng(3); n = int(.22 * SR); t = np.arange(n) / SR; k = np.sin(2 * np.pi * (48 * t + 70 * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .075); k[:60] *= np.linspace(0, 1, 60); self.c['kick'] = (np.repeat((k * .9).astype('float32')[:, None], 2, 1), -19, 0)
        n = int(.05 * SR); h = rng.standard_normal((n, 2)).astype('float32'); h = filtre(h, 'highpass', 7000) * np.exp(-np.arange(n) / SR / .012)[:, None]; self.c['hat'] = ((h / np.abs(h).max()).astype('float32'), -23, .25)
        n = int(.16 * SR); q = rng.standard_normal((n, 2)).astype('float32'); q = filtre(q, 'bandpass', [900, 3800]); e = np.exp(-np.arange(n) / SR / .035); e[: int(.02 * SR)] *= .5 + .5 * np.abs(np.sin(np.arange(int(.02 * SR)) / SR * 2 * np.pi * 75)); self.c['clap'] = ((q * e[:, None] / np.abs(q).max()).astype('float32'), -21, -.1)

    def note(self, nom):
        if nom not in self.c:
            p, g, a = self.P[nom]; f = os.path.join(VSCO, p)
            if not os.path.exists(f):
                import glob; base = os.path.basename(p).split('_v')[0]; L = sorted(glob.glob(os.path.join(glob.escape(os.path.join(VSCO, os.path.dirname(p))), base + '*.wav'))); f = L[len(L) // 3]
            x = lire(f)[:int(2.2 * SR)]; x = x / (np.abs(x).max() + 1e-9); n = min(len(x), int(.2 * SR)); x[-n:] *= np.linspace(1, 0, n)[:, None]; self.c[nom] = (x, g, a)
        return self.c[nom]


def reverb(x, duree=1.5, coupe=5200, graine=1):
    rng = np.random.default_rng(graine); n = int(duree * SR); t = np.arange(n) / SR; ir = rng.standard_normal((n, 2)) * np.exp(-6.2 * t / duree)[:, None]; ir[: int(.012 * SR)] = 0; ir = filtre(filtre(ir, 'lowpass', coupe, 1), 'highpass', 220, 1); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, i], ir[:, i])[: len(x)] for i in (0, 1)], 1).astype('float32')


class Partition:
    def __init__(self, duree):
        self.n = int((duree + 3) * SR); self.sec = np.zeros((self.n, 2), 'float32'); self.env = np.zeros((self.n, 2), 'float32'); self.o = Orchestre(); self.p = Percus(); self.compte = 0

    def pose(self, x, t, db, pan, envoi):
        i = int(t * SR); d = max(0, -i); i = max(0, i); x = x[d:]; n = min(len(x), self.n - i)
        if n <= 0: return
        g = 10 ** (db / 20); a = (pan + 1) * np.pi / 4; y = x[:n] * np.array([np.cos(a), np.sin(a)], 'float32') * 1.414 * g; self.sec[i:i + n] += y; self.env[i:i + n] += y * envoi; self.compte += 1

    def joue(self, instr, m, t, dur, vel=.8, envoi=.22):
        db, pan = self.o.pan(instr); self.pose(self.o.note(instr, int(m), dur), t, db + 20 * np.log10(max(vel, .02)) + 14, pan, envoi)

    def tape(self, nom, t, vel=.8, envoi=.08):
        x, db, pan = self.p.note(nom); self.pose(x, t, db + 20 * np.log10(max(vel, .02)) + 14, pan, envoi)

    def rendu(self, n): x = filtre((self.sec + .9 * reverb(self.env))[:n], 'highpass', 55); return x + .35 * filtre(x, 'highpass', 3500, 1)   # un peu d'air : la musique doit s'entendre sur un téléphone


class Grille:
    """Mesures régulières entre deux instants : la musique retombe toujours pile à la fin du segment (boucle)."""
    def __init__(self, a, b, bpm, temps=4, entier=True):
        nb = (b - a) * bpm / 60; nb = max(1, round(nb / temps)) * temps if entier else max(2, round(nb)); self.a, self.nb, self.pas, self.dec = a, nb, (b - a) / nb, 0; self.bpm = 60 / self.pas

    def t(self, beat, swing=0):
        beat -= self.dec * 4; e = beat % 1; k = beat - e
        if swing and abs(e - .5) < .01: e = .5 + swing
        return self.a + (k + e) * self.pas


def melodie(P, g, instr, mesures, i, txt, vel=.7, unite=.5, oct=0, swing=0, long=.9, envoi=.25):
    """txt : une mesure par case « | », notes à la croche ; « . » silence, « - » tenue."""
    m = [x.split() for x in txt.split('|')][i % mesures]; k = 0
    while k < len(m):
        if m[k] in '.-': k += 1; continue
        d = 1
        while k + d < len(m) and m[k + d] == '-': d += 1
        P.joue(instr, midi(m[k]) + 12 * oct, g.t(i * 4 + k * unite, swing), d * unite * g.pas * long, vel * (1.08 if k % 4 == 0 else .94), envoi); k += d


# ---------------------------------------------------------------- styles
def malice(P, g, i, niv, mem, r):   # nuage : pizzicati joueurs, clarinette
    A = ['G', 'Em7', 'Am7', 'D7', 'G', 'C6', 'A7', 'D7'][i % 8]; suiv = ['G', 'Em7', 'Am7', 'D7', 'G', 'C6', 'A7', 'D7'][(i + 1) % 8]; b = i * 4; sw = .08; ro = grave(accord(A)[0], 31); nx = grave(accord(suiv)[0], 31)
    P.joue('contrebasse', ro, g.t(b), .5, .95); P.joue('contrebasse', ro + 7 if ro + 7 < 45 else ro - 5, g.t(b + 2), .4, .8)
    if niv >= 2: P.joue('contrebasse', nx + (1 if nx < ro else -1), g.t(b + 3.5, sw), .2, .6)
    v = mem['v'] = renverse(A, 64, 3, mem.get('v'))
    for q in ([1, 3] if niv < 2 else [1, 1.5, 3]):
        for z, m in enumerate(v): P.joue('altoP' if niv < 2 else 'marimba', m, g.t(b + q, sw) + .006 * z, .25, .6 if q != 1.5 else .42)
    T = 'D5 - B4 D5 . G5 . . | E5 - B4 E5 . G5 . . | C5 D5 E5 . A5 . G5 . | F#5 . D5 . A4 . . . | D5 - B4 D5 . G5 . . | E5 - C5 E5 . G5 . E5 | C#5 E5 A5 . G5 . E5 . | D5 . F#5 . A5 . . .'
    if niv >= 1: melodie(P, g, 'clarinette', 8, i, T, .62 if niv < 3 else .75, swing=sw)
    if niv >= 2: melodie(P, g, 'violonP', 8, i, T, .5, oct=0, swing=sw)
    if niv >= 3: melodie(P, g, 'glock', 8, i, T, .42, oct=1, swing=sw)
    for q in range(8):
        if niv >= 1: P.tape('shaker1' if q % 2 else 'shaker2', g.t(b + q * .5, sw), .8 if q % 2 else .6)
    for q in (1, 3):
        if niv >= 1: P.tape('bois1', g.t(b + q), .7)
        if niv >= 3: P.tape('tamb', g.t(b + q), .8)
    if niv >= 2: P.tape('kick', g.t(b), .8); P.tape('kick', g.t(b + 2), .65)
    if niv >= 3: P.tape('kick', g.t(b + 2.5, sw), .5)


def abysses(P, g, i, niv, mem, r):   # pieuvre : harpe, marimba, cordes sombres
    L = ['Dm9', 'Dm9', 'Bbmaj7', 'Bbmaj7', 'Gm9', 'Gm9', 'A7sus', 'A7']; A = L[i % 8]; b = i * 4; ro = grave(accord(A)[0], 33)
    F = {'Dm9': 'D3 A3 D4 F4 A4 E5 A4 F4', 'Bbmaj7': 'Bb2 F3 Bb3 D4 A4 D5 A4 F4', 'Gm9': 'G2 D3 G3 Bb3 F4 A4 F4 D4', 'A7sus': 'A2 E3 A3 D4 G4 D5 G4 E4', 'A7': 'A2 E3 A3 C#4 G4 C#5 G4 E4'}[A].split()
    for k, n in enumerate(F): P.joue('harpe', midi(n), g.t(b + k * .5), .9, (.75 if k == 0 else .55) + .04 * r.standard_normal(), .35)
    for q_, vv in ((0, .9), (1.5, .6), (3, .7)): P.joue('celloP', ro + 12 if ro < 38 else ro, g.t(b + q_), .5, vv); P.joue('contrebasse', ro, g.t(b + q_), .5, vv * .9) if q_ != 1.5 else None
    v = mem['v'] = renverse(A, 60, 3, mem.get('v'))
    if niv >= 1 and i % 2 == 0:
        d = 8 * g.pas if L[(i + 1) % 8] == A else 4 * g.pas
        for m, ins in zip(v, ('cello', 'alto', 'alto')): P.joue(ins, m, g.t(b), d * .98, .62, .4)
    elif niv >= 1 and A != L[(i - 1) % 8]:
        for m, ins in zip(v, ('cello', 'alto', 'alto')): P.joue(ins, m, g.t(b), 4 * g.pas * .98, .62, .4)
    if niv >= 2:
        w = mem['w'] = renverse(A, 71, 3, mem.get('w'))
        for k, z in ((0, 0), (.75, 1), (1.5, 2), (2.25, 1), (3, 0), (3.5, 2)): P.joue('marimba', w[z], g.t(b + k), .3, .55)
    if niv >= 3: melodie(P, g, 'fluteT', 8, i, 'A5 - - - G5 - F5 - | E5 - - - . . . . | D5 - - - F5 - A5 - | F5 - - - . . . . | Bb5 - - - A5 - G5 - | F5 - - - . . . . | G5 - - - E5 - D5 - | C#5 - - - . . . .', .6, envoi=.4)
    for k in range(8):
        if niv >= 1: P.tape('shaker2', g.t(b + k * .5), .75 if k % 2 else .5)
    if niv >= 1: P.tape('tumba', g.t(b + 1.5), .55); P.tape('conga', g.t(b + 3), .55); P.tape('congat', g.t(b + 3.5), .6)
    if niv >= 2: P.tape('kick', g.t(b), .85); P.tape('kick', g.t(b + 2), .7); P.tape('bois2', g.t(b + 1), .5); P.tape('bois2', g.t(b + 3), .5)


def horloge(P, g, i, niv, mem, r):   # temps : tic-tac, pizzicati, basson
    L = ['Am', 'F', 'Dm', 'E7', 'Am', 'C', 'Dm', 'Am']; A = L[i % 8]; b = i * 4; ro = grave(accord(A)[0], 33)
    for q in range(4): P.tape('bois1' if q % 2 == 0 else 'bois2', g.t(b + q), .95 if q % 2 == 0 else .85)
    H = [(A, 0, 4)] if i % 8 != 6 else [('Dm', 0, 2), ('E7', 2, 2)]
    for (a, d0, dd) in H:
        ro = grave(accord(a)[0], 33); P.joue('contrebasse', ro, g.t(b + d0), .5, .95)
        if dd == 4: P.joue('contrebasse', ro + 7 if ro + 7 < 46 else ro - 5, g.t(b + 2), .4, .75)
        v = mem['v'] = renverse(a, 67, 3, mem.get('v')); m = [0, 1, 2, 1, 0, 1, 2, 1]
        for k in range(dd * 2):
            ins = 'violonP' if niv < 3 else 'violonS'
            if niv >= 1 or k % 2 == 0: P.joue(ins, v[m[k]] + (12 if niv >= 3 else 0), g.t(b + d0 + k * .5), .2, .62 if k % 2 == 0 else .46)
            if niv >= 2 and k % 2: P.joue('altoP', v[m[k]] - 12, g.t(b + d0 + k * .5), .2, .5)
    if niv >= 1: melodie(P, g, 'basson', 8, i, 'A3 . C4 . E4 . . . | F4 . E4 . C4 . A3 . | D4 . F4 . A4 . . . | G#4 . E4 . D4 . B3 . | A3 . C4 . E4 . A4 . | G4 . E4 . C4 . . . | D4 . F4 . E4 . G#3 . | A3 . . . . . . .', .7)
    if niv >= 2:
        w = renverse(A, 88, 2)
        if i % 2 == 0: P.joue('glock', w[-1], g.t(b), 1.2, .6, .4)
        P.tape('kick', g.t(b), .8); P.tape('kick', g.t(b + 2), .6)
        for k in range(8): P.tape('shaker1' if k % 2 else 'shaker2', g.t(b + k * .5), .5)
    if niv >= 3:
        P.tape('tamb', g.t(b + 1), .7); P.tape('tamb', g.t(b + 3), .7)
        if i % 4 == 0: P.tape('timb', g.t(b), .7)


def bresil(P, g, i, niv, mem, r):   # france : samba légère
    L = ['Cmaj7', 'Cmaj7', 'Dm7', 'G7', 'Em7', 'A7', 'Dm7', 'G7']; A = L[i % 8]; b = i * 4; ro = grave(accord(A)[0], 33); s = lambda k: g.t(b + k * .25); q5 = ro + 7 if ro + 7 < 46 else ro - 5; nx = grave(accord(L[(i + 1) % 8])[0], 33)
    for k, m, vv in ((0, ro, .95), (3, q5, .5), (4, q5, .75), (7, ro, .5), (8, ro, .9), (11, q5, .5), (12, q5, .75), (15, nx, .5)): P.joue('contrebasse', m, s(k), .22, vv)
    v = mem['v'] = renverse(A, 65, 3, mem.get('v'))
    if niv >= 1:
        for k in ((0, 3, 6, 10, 13) if i % 2 == 0 else (2, 5, 8, 11, 14)):
            for z, m in enumerate(v): P.joue('marimba', m, s(k) + .004 * z, .2, .5)
    T = 'G5 - - E5 - - G5 - A5 - - - G5 - . . | E5 - - - - - C5 - D5 - - - E5 - . . | F5 - - D5 - - F5 - A5 - - - F5 - . . | D5 - - - - - B4 - D5 - - - . . . . | G5 - - E5 - - B5 - - - - - G5 - . . | A5 - - G5 - - E5 - C#5 - - - . . . . | D5 - - F5 - - A5 - C6 - - - A5 - . . | B5 - - - - - G5 - D5 - . . . . . .'
    if niv >= 2: melodie(P, g, 'flute' if niv < 3 else 'fluteT', 8, i, T, .62, unite=.25)
    if niv >= 3: melodie(P, g, 'violonP', 8, i, T, .45, unite=.25)
    for k in range(16): P.tape('shaker1' if k % 4 == 2 else 'shaker2', s(k), (.75 if k % 4 == 2 else .55 if k % 2 == 0 else .38) * (1 if niv else .6))
    if niv >= 1:
        for k, n, vv in ((4, 'tumba', .75), (6, 'congat', .5), (7, 'conga', .5), (12, 'tumba', .8), (14, 'conga', .55), (15, 'quinto', .45)): P.tape(n, s(k), vv)
        P.tape('kick', s(0), .7); P.tape('kick', s(8), .7)
    if niv >= 2:
        for k in ((0, 3, 6, 8, 11, 14) if i % 2 == 0 else (2, 4, 7, 10, 12, 14)): P.tape('clave', s(k), .42)
    if niv >= 3:
        for k, n in ((0, 'agogo1'), (3, 'agogo2'), (4, 'agogo2'), (6, 'agogo1'), (9, 'agogo1'), (11, 'agogo2'), (12, 'agogo2')): P.tape(n, s(k), .5)


def nocturne(P, g, i, niv, mem, r):   # lune : piano, cordes, étincelles
    L = ['Fmaj9', 'Dm9', 'Bbmaj7', '9sus', 'Fmaj9', 'Am7', 'Bbmaj7', 'Gm9']; A = L[i % 8]; A = 'C9sus' if A == '9sus' else A; b = i * 4; ro = grave(accord(A)[0], 36)
    P.joue('piano', ro, g.t(b), 3.6 * g.pas, .7, .3); P.joue('piano', ro + 7, g.t(b + .5), 3 * g.pas, .5, .3); v = mem['v'] = renverse(A, 66, 4 if len(accord(A)[1]) > 3 else 3, mem.get('v')); o = [0, 1, 2, len(v) - 1, 2, 1]
    for k in range(6): P.joue('piano', v[o[k]], g.t(b + 1 + k * .5), 1.2 * g.pas, .5 + .03 * r.standard_normal(), .35)
    if i % 8 == 7: P.joue('piano', 48, g.t(b + 2), 1.8 * g.pas, .6, .3)
    if niv >= 1:
        u = mem['u'] = renverse(A, 60, 3, mem.get('u'))
        for m, ins in zip([ro + 12] + u, ('cello', 'alto', 'alto', 'violon')): P.joue(ins, m if ins != 'violon' else m + 12, g.t(b), 4 * g.pas, .62, .45)
        pcs = [(accord(A)[0] + z) % 12 for z in accord(A)[1]]
        for k in range(4):
            if r.random() < .62: P.joue('glock', 84 + (pcs[r.integers(len(pcs))] - 84) % 12, g.t(b + k + .5 * r.integers(2)), 1.2, .3 + .2 * r.random(), .5)
    if niv >= 2:
        P.tape('kick', g.t(b), .7); P.tape('kick', g.t(b + 2.5), .5); P.tape('bois2', g.t(b + 1), .5); P.tape('bois2', g.t(b + 3), .5)
        for k in range(8): P.tape('shaker2', g.t(b + k * .5), .65 if k % 2 else .4)
        P.joue('contrebasse', ro - 12 if ro > 40 else ro, g.t(b), 1.2, .7); P.joue('contrebasse', ro - 12 if ro > 40 else ro, g.t(b + 2.5), .6, .5)
    if niv >= 3: melodie(P, g, 'violon', 8, i, 'A5 - - - G5 - F5 - | E5 - - - F5 - A5 - | D5 - - - - - F5 - | G5 - - - - - . . | A5 - - - C6 - G5 - | E5 - - - G5 - A5 - | F5 - - - D5 - F5 - | G5 - - - - - . .', .8, envoi=.45)


def fanfare(P, g, i, niv, mem, r):   # tardigrade : héros minuscule
    L = ['Em', 'C', 'Am', 'B7', 'Em', 'G', 'C', 'B7']; A = L[i % 8]; b = i * 4; ro = grave(accord(A)[0], 40)
    P.joue('basson', ro, g.t(b), .3, .95); P.joue('basson', ro + 7 if ro + 7 < 55 else ro - 5, g.t(b + 2), .3, .85); P.joue('contrebasse', ro - 12, g.t(b), .4, .8); P.joue('contrebasse', ro - 5 if ro - 5 < 45 else ro - 17, g.t(b + 2), .4, .65); v = mem['v'] = renverse(A, 66, 3, mem.get('v'))
    for q in (1, 3) if niv < 2 else (1, 1.5, 3, 3.5):
        for z, m in enumerate(v): P.joue('violonP' if z else 'altoP', m, g.t(b + q) + .004 * z, .2, .6 if q % 1 == 0 else .42)
    T = 'E5 . G5 . B5 . A5 G5 | E5 . C5 . G5 . . . | A5 . E5 . C5 . E5 A5 | F#5 . D#5 . B4 . . . | E5 . G5 . B5 . E6 . | D6 . B5 . G5 . . . | C6 . G5 . E5 . G5 . | F#5 . A5 . B5 . . .'
    if niv >= 1: melodie(P, g, 'xylo', 8, i, T, .62 if niv < 3 else .75)
    if niv >= 2: melodie(P, g, 'clarinette', 8, i, T, .5, oct=0)
    if niv >= 1: P.tape('kick', g.t(b), .8); P.tape('kick', g.t(b + 2), .7); P.tape('tapc', g.t(b + 1), .7); P.tape('tapc', g.t(b + 3), .7)
    if niv >= 2:
        for k in range(8): P.tape('hat', g.t(b + k * .5), .9 if k % 2 else .55)
        P.tape('tapc', g.t(b + 3.5), .45); P.tape('tapc', g.t(b + 3.75), .45)
    if niv >= 3:
        for m in (ro + 0, ro + 7): P.joue('cor', m, g.t(b), 1.4 * g.pas, .8, .35)
        P.joue('cor', ro + 12 if ro + 12 < 62 else ro, g.t(b + 1.5), 1.6 * g.pas, .7, .35)
        if i % 4 == 0: P.tape('timb', g.t(b), .8); P.tape('crash', g.t(b), .5)


STYLES = {'malice': malice, 'abysses': abysses, 'horloge': horloge, 'bresil': bresil, 'lune': nocturne, 'tardi': fanfare}
# intensité par passage (0 calme → 3 plein) : à partir de quelle réplique
PLAN = {
    'nuage': [('a1', 1), ('a3', 2), ('b1', 1), ('c1', 2), ('d1', 3), ('cta', 3)],
    'pieuvre': [('a1', 1), ('b1', 2), ('c1', 1), ('d1', 2), ('e1', 3), ('cta', 3)],
    'temps': [('a1', 1), ('b1', 2), ('c1', 1), ('d1', 2), ('e1', 3), ('cta', 2)],
    'france': [('a1', 2), ('b1', 1), ('b2', 2), ('b3', 3), ('c1', 2), ('d1', 3), ('cta', 3)],
    'lune': [('a1', 1), ('a3', 2), ('b1', 1), ('b3', 2), ('c1', 0), ('c2', 1), ('c3', 2), ('c4', 3), ('d1', 3), ('cta', 3)],
    'tardigrade': [('a1', 1), ('a3', 2), ('b1', 1), ('b3', 2), ('b6', 3), ('c1', 3), ('c3', 1), ('c4', 2), ('cta', 3)],
}


def compose(ep, temps, meta):
    """→ (musique stéréo, grille B). Segment A : accroche ; coupure sur la signature ; segment B : le reste, qui boucle."""
    D, par = temps['duree'], {l['id']: l for l in temps['lignes']}; f = STYLES[meta['style']]; P = Partition(D); r = np.random.default_rng(11); tsig, tb = par['sig']['debut'] - .1, par['a1']['debut'] - .12
    gA = Grille(0, tsig, meta['bpm'], 4, False); gB = Grille(tb, D, meta['bpm']); mem = {}; nA = int(np.ceil(gA.nb / 4))
    for i in range(nA): f(P, gA, i, 1, mem, r)
    lim = int(tsig * SR); P.sec[lim:] = 0; e = np.ones(lim, 'float32'); k = int(.05 * SR); e[-k:] = np.linspace(1, 0, k); P.sec[:lim] *= e[:, None]; q = int(.02 * SR); P.env[lim:] = 0; P.env[lim - q:lim] *= np.linspace(1, 0, q)[:, None]
    plan = [(par[i]['debut'] - .3, n) for i, n in PLAN[ep] if i in par]
    nB = gB.nb // 4; gB.dec = -nB % 8   # la grille d'accords est calée sur la FIN : la dernière mesure ramène au premier accord
    for i in range(gB.dec, gB.dec + nB):
        t = gB.t(i * 4 + .5); niv = [n for a, n in plan if a <= t + .6]; f(P, gB, i, niv[-1] if niv else 1, mem, r)
    x = P.rendu(int(round(D * SR)))
    for a, b in meta.get('coupes', []):   # silences comiques avant les révélations
        i, j = int(a * SR), int(b * SR); n1, n2 = int(.09 * SR), int(.03 * SR); e = np.ones(len(x), 'float32'); e[i:j] = 0; e[max(0, i - n1):i] = np.linspace(1, 0, min(i, n1)); m = min(len(x), j + n2) - j; e[j:j + m] = np.linspace(0, 1, m); x *= e[:, None]
    return x, gA, gB, P.compte


if __name__ == '__main__':
    import sys, soundfile as sf, pyloudnorm as pyln
    B = os.environ['SV_BUILD']
    for ep in sys.argv[1:]:
        T = json.load(open(f'{B}/{ep}/temps.json')); S = json.load(open(f'{B}/{ep}/sons.json')); x, gA, gB, n = compose(ep, T, S['musique']); l = pyln.Meter(SR).integrated_loudness(x); sf.write(f'{B}/{ep}/musique.wav', x * 10 ** ((-20 - l) / 20), SR, subtype='FLOAT'); print(f'{ep}: {n} notes, tempo {gA.bpm:.1f} puis {gB.bpm:.1f}, {gB.nb // 4} mesures, {l:.1f} LUFS bruts, crête {np.abs(x).max():.2f}')
