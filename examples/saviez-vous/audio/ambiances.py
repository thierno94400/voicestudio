"""Ambiances : un décor sonore par scène (vent, mer, jungle, orage, foule…), à partir de vrais enregistrements libres.

Aucune musique ici : ni note, ni instrument. Un nom → un fond stéréo continu, toujours au même niveau perçu sur un téléphone.
"""
import sys
from functools import lru_cache
import numpy as np
from scipy.ndimage import median_filter
from scipy.signal import fftconvolve, welch
from outils import SR, T, bande, db, enregistrement, filtre, fondu, lin, pose, reverb, souffle, st, vitesse

# nom : (enregistrement, début utile, fin utile en secondes)
SOURCES = {
    'vent': ('mangarr/weather/winter-wind-01c-117513', 1, 72), 'blizzard': ('mangarr/weather/wind-artic-cold-117136', 3, 54),
    'mer': ('longquiet/ocean', 10, 110), 'vagues': ('mangarr/nature/big-waves-hit-land-412308', 1, 72), 'sous_eau': ('mangarr/nature/underwater-179927', .5, 25),
    'bresil': ('longquiet/night', 10, 120), 'grillons': ('blanket/summer-night', 1, 48), 'aube': ('longquiet/dawn', 10, 120),
    'foret': ('longquiet/forest', 10, 120), 'prairie': ('longquiet/meadow', 10, 120), 'ruisseau': ('longquiet/stream', 10, 100), 'cascade': ('longquiet/waterfall', 10, 100),
    'averse': ('longquiet/tent', 10, 110), 'oiseaux_pluie': ('longquiet/birdsong-rain', 10, 120), 'orage': ('mangarr/weather/rain-and-thunder-4-237729', .5, 30),
    'cafe': ('mangarr/city/people-talking-at-cafe-ambience-482990', 1, 72), 'rue': ('mangarr/city/paris-traffic-512142', 1, 46),
    'piece': ('mangarr/objects/room-tone-ambience-medium-control-low-hu-144046', 2, 72), 'feu': ('blanket/fireplace', .5, 25),
    'frigo': ('jeu/freesound/fridge-2', .3, 14.5), 'reacteurs': ('jeu/freesound/fridge-1', .3, 14.6), 'tuyau': ('jeu/opengameart/water_flow-3', .2, 6.9), 'clavier': ('jeu/opengameart/typing-1', .05, 4.85), 'poele': ('jeu/freesound/frying_sizzle-1', .3, 14.5), 'bouillon': ('jeu/opengameart/cooking-2', .2, 9.8), 'applaudir': ('jeu/opengameart/applause-1', .5, 12),
}
MACHINES = {'frigo', 'reacteurs', 'tuyau', 'piece'}   # prises dont on retire le ronflement et les sifflements électriques
NIVEAU = -24.   # niveau commun des couches (dB, bande d'un haut-parleur de téléphone)


def niveau(x): y = filtre(filtre(x, 'highpass', 320, 3), 'lowpass', 8000, 2); return float(db(np.sqrt((y ** 2).mean())))
def regle(x, v=NIVEAU): return x * lin(v - niveau(x))
def adoucit(x, p=lin(NIVEAU + 15)): e = np.maximum(np.abs(x) - p, 0); return (np.sign(x) * (np.minimum(np.abs(x), p) + e / (1 + e / (.6 * p)))).astype('float32')   # arrondit les claquements isolés


@lru_cache(None)
def _places(src, d):
    """Départs classés du meilleur au moins bon : son bien présent du début à la fin, sans trou ; deux choix ne se chevauchent pas trop."""
    f, a, b = SOURCES[src]; x = filtre(enregistrement(f, a, b - a), 'bandpass', [320, 8000]); h = int(.1 * SR); e = db(np.sqrt((x[: len(x) // h * h] ** 2).mean(1).reshape(-1, h).mean(1))); n = max(1, int(d * 10)); c = []
    for i in range(0, max(1, len(e) - n), 5): w = e[i:i + n]; c.append((np.percentile(w, 15) + .5 * np.median(w) - .25 * (w.max() - np.median(w)), i / 10))
    out = []
    for _, t in sorted(c, reverse=True):
        if all(abs(t - u) > .7 * d for u in out): out.append(t)
    return out


@lru_cache(None)
def _machine(src):
    """Filtre qui efface les notes fixes d'une machine : il ne reste que son souffle."""
    f, a, b = SOURCES[src]; P = welch(enregistrement(f, a, b - a).mean(1), SR, nperseg=8192)[1]; e = 10 * np.log10(P + 1e-14); h = np.fft.irfft(lin(-np.clip(e - median_filter(e, 41) - 1, 0, 36))); return (np.roll(h, len(h) // 2) * np.hanning(len(h)))[:, None]


def couche(src, d, k=0, r=1., hp=110, lp=None, n=1, rev=0.):
    """Un enregistrement réglé au niveau commun. n : passages superposés, r : vitesse, rev : résonance de la salle."""
    f, a, b = SOURCES[src]; q = (d + .1) * r; y = np.zeros((int(d * SR), 2), 'float32')
    if q > b - a: m = .9 * (b - a) / r; return pose([(fondu(couche(src, m, k + i, r, hp, lp, n, rev), .3 if i else 0, .3), i * (m - .3), 1) for i in range(int(d / (m - .3)) + 1)], d)   # prise trop courte : bouts enchaînés
    P = _places(src, round(q, 1))
    for j in range(n):
        x = enregistrement(f, a + P[(k * n + j) % len(P)], q); x = vitesse(x, r)[: len(y)]; x = x if j % 2 == 0 else x[:, ::-1]; m = min(len(x), len(y)); y[:m] += x[:m] / (np.sqrt((x ** 2).mean()) + 1e-9)
    if src in MACHINES: y = fftconvolve(y, _machine(src), 'same', axes=0).astype('float32')
    y = filtre(y, 'highpass', hp, 3); y = filtre(y, 'lowpass', lp, 2) if lp else y; return regle(y + .9 * reverb(y, rev) if rev else y)


def semis(d, r, sons, pas, g=(.4, 1.)):
    """Petits sons semés au hasard, toutes les « pas » secondes environ. sons : liste de fonctions r → son."""
    L = []; t = pas * r.uniform(.1, .6)
    while t < d - .1: L.append((sons[int(r.integers(len(sons)))](r), t, r.uniform(*g))); t += pas * r.uniform(.6, 1.4)
    return pose(L, d)


def jeu(nom, d=None, rr=(.9, 1.12)): return lambda r: fondu(vitesse(enregistrement(f'jeu/{nom}', 0, d), r.uniform(*rr)), .004, .06) @ np.diag(np.array([1 + .5 * (p := r.uniform(-1, 1)), 1 - .5 * p], 'float32'))
def lent(r, d, bas=.55, pas=1.3): m = int(d / pas) + 3; return np.interp(T(d), np.arange(m) * pas, r.uniform(bas, 1, m))[:, None]   # respiration lente du niveau


# ——— couches fabriquées : du bruit façonné, jamais de note ———
def rafales(r, d, bas=60, haut=350, creux=.12, pas=.35): return regle(filtre(souffle(r, d), 'bandpass', [bas, haut], 1) * lent(r, d, creux, pas))
def sable(r, d): return regle(filtre(souffle(r, d), 'bandpass', [3400, 8200]) * lent(r, d, .15, .5) ** 2)
def ventilation(r, d): return regle(filtre(souffle(r, d), 'bandpass', [260, 1900], 1) * lent(r, d, .8))
def pales(r, d): return regle(filtre(souffle(r, d), 'bandpass', [240, 1500]) * (.72 + .28 * np.sin(2 * np.pi * 19 * T(d)))[:, None])
def etincelles(r, d): m = int(d * 14) + 3; e = np.interp(T(d), np.arange(m) / 14, r.random(m) ** 4)[:, None]; return regle((r.random((len(T(d)), 2)) < .02 * e) * souffle(r, d) * 8 + .004 * souffle(r, d))   # crépitement irrégulier
def tictac(r, d, pas=1.): return regle(pose([(enregistrement(f'jeu/opengameart/clock_tick-{3 + i % 2}'), .2 + i * pas, 1 - .15 * (i % 2)) for i in range(int(d / pas) + 1)], d))


def cigale(r, d):
    """Une cigale : rafales de craquements secs autour de 4 à 6 kHz, cinq à sept fois par seconde."""
    t = T(d); f = r.uniform(4.4, 7.4); u = (t * f + .25 * np.sin(2 * np.pi * r.uniform(.2, .5) * t) + r.random()) % 1; e = np.clip(np.minimum(u / .08, (.62 - u) / .1), 0, 1) * (.55 + .45 * np.sin(2 * np.pi * t * r.uniform(170, 230)) ** 2); c = r.uniform(4300, 5600); return st(filtre(r.standard_normal((len(t), 1)), 'bandpass', [c * .84, c * 1.2], 3)[:, 0] * e * lent(r, d, .6)[:, 0], r.uniform(-.8, .8))


def cigales(r, d): return regle(sum(cigale(r, d) * g for g in np.linspace(1, .45, 14)))


def respiration(r, d):
    """Souffle lent dans un casque."""
    L = []; t = .2
    while t < d - .4: L.append((vitesse(enregistrement('jeu/opengameart/breath-3'), r.uniform(.68, .8)), t, r.uniform(.7, 1))); t += r.uniform(3.3, 4.2)
    return regle(filtre(pose(L, d), 'lowpass', 2600) + .001 * souffle(r, d))


def passages(r, d):
    """De lents souffles graves qui traversent l'espace, d'une oreille à l'autre."""
    def un(q): n = q.uniform(1.6, 2.4); u = T(n) / n; x = bande(souffle(q, n, 1), [240, q.uniform(500, 1100), 260], 0, .8)[:, 0] * np.sin(np.pi * u ** q.uniform(.7, 1.3)) ** 1.6; a = (q.choice([-1, 1]) * np.linspace(-.7, .7, len(x)) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1).astype('float32')
    return regle(semis(d, r, [un], 1.5, (.5, 1.)) + .02 * souffle(r, d))


BULLES = [jeu(f'opengameart/bubbles-{i}') for i in (2, 3, 5)] + [jeu('opengameart/bubbles-1', 1.2)]
MOUETTES = [jeu(f'opengameart/seagull-{i}') for i in (2, 3, 4, 5)]


def mele(*L):
    """Superpose des couches : (son, dB), (son, dB)…"""
    return sum(x * lin(g) for x, g in L)


def brouhaha(d, k, n=8, lp=2800, rev=.9): return couche('cafe', d, k, n=n, lp=lp, hp=200, rev=rev)   # six conversations ou plus mêlées : une foule, mais aucun mot compréhensible


# ——— les décors : c(source, …) donne une couche de la bonne durée ———
DECORS = {
    # dehors
    'desert': lambda c, r, d, k: mele((c('vent', hp=150, lp=4600), -3), (rafales(r, d), -3), (rafales(r, d, 250, 2000, .1, .5), 0), (sable(r, d), -9)),
    'banquise': lambda c, r, d, k: mele((c('blizzard', hp=60), 0), (rafales(r, d, 60, 500, .1, .3), 0), (rafales(r, d, 600, 3000, .1, .6), -4)),
    'mer_froide': lambda c, r, d, k: mele((c('mer'), 0), (c('blizzard', hp=230), -3)),
    'altitude': lambda c, r, d, k: mele((c('vent', r=1.12, hp=200, lp=7500), -2), (rafales(r, d), -5), (rafales(r, d, 300, 2600, .12, .45), 0)),
    'chute_libre': lambda c, r, d, k: mele((c('vent', r=1.4, hp=260), -1), (rafales(r, d, 350, 3200, .35, .16), 0)),
    'prairie': lambda c, r, d, k: c('prairie', hp=180),
    'prairie_vent': lambda c, r, d, k: mele((c('prairie', hp=180), 0), (c('vent', hp=180, lp=3400), -3)),
    'jardin': lambda c, r, d, k: mele((c('prairie', hp=180), 0), (c('aube'), -5)),
    'matin': lambda c, r, d, k: mele((c('aube'), 0), (c('prairie', hp=180), -6)),
    'foret': lambda c, r, d, k: mele((c('foret', hp=160), 0), (c('aube'), -6)),
    'jungle': lambda c, r, d, k: mele((c('bresil'), 0), (c('aube', r=.8), -7)),
    'jurassique': lambda c, r, d, k: mele((c('bresil', r=.85), 0), (c('foret', r=.8, hp=140), -3), (c('aube', r=.45), -6)),
    'volcan': lambda c, r, d, k: mele((rafales(r, d, 40, 260, .15, .3), 2), (c('feu', r=.6, hp=60, lp=2000), -6), (c('bresil', r=.8), -5)),
    'fleuve': lambda c, r, d, k: mele((c('ruisseau', lp=3600), 0), (c('aube'), -4)),
    'nuit': lambda c, r, d, k: mele((c('grillons'), 0), (c('foret', hp=160, lp=2200), -9)),
    'nuit_ile': lambda c, r, d, k: mele((c('grillons'), -2), (c('mer', lp=4000), -1)),
    'garrigue': lambda c, r, d, k: mele((cigales(r, d), 0), (c('prairie', hp=180), -7)),
    'ville': lambda c, r, d, k: c('rue', hp=160),
    # eau
    'mer': lambda c, r, d, k: c('mer'),
    'rivage': lambda c, r, d, k: mele((c('vagues'), 0), (regle(semis(d, r, MOUETTES, 1.1)), -4)),
    'plage': lambda c, r, d, k: mele((c('mer'), 0), (cigales(r, d), -5)),
    'nuit_mer': lambda c, r, d, k: mele((c('mer', lp=2000), 0), (c('grillons'), -7)),
    'sous_leau': lambda c, r, d, k: mele((c('sous_eau', hp=140, lp=1500), 0), (c('mer', r=.5, lp=800), -3), (regle(semis(d, r, BULLES, .7)), -3)),
    'profond': lambda c, r, d, k: filtre(mele((c('sous_eau', hp=120, lp=900), 2), (c('mer', r=.4, lp=520), 0)), 'lowpass', 700),
    'aquarium': lambda c, r, d, k: mele((c('bouillon', r=.82, hp=170, lp=2600), 0), (c('piece', hp=240), -5)),
    'conduite': lambda c, r, d, k: c('tuyau', hp=150, lp=1800),
    'piscine': lambda c, r, d, k: mele((c('ruisseau', lp=5200), 0), (brouhaha(d, k, 6, 3400, 1.2), -5)),
    # pluie
    'averse': lambda c, r, d, k: c('averse'),
    'bruine': lambda c, r, d, k: mele((c('averse', hp=900), 0), (c('vent', hp=200, lp=2600), -7)),
    'orage': lambda c, r, d, k: mele((c('averse'), 0), (c('orage'), -2)),
    'apres_pluie': lambda c, r, d, k: c('oiseaux_pluie', hp=150),
    # foule et intérieurs
    'public': lambda c, r, d, k: brouhaha(d, k, 8, 3400, .6),
    'fete': lambda c, r, d, k: mele((brouhaha(d, k, 8, 4200, .5), 0), (c('applaudir'), -6)),
    'theatre': lambda c, r, d, k: brouhaha(d, k, 6, 1900, 1.9),
    'musee': lambda c, r, d, k: brouhaha(d, k, 6, 2600, 1.6),
    'aeroport': lambda c, r, d, k: mele((brouhaha(d, k, 6, 2800, 2.), 0), (c('reacteurs', hp=120), -8)),
    'foule_jour': lambda c, r, d, k: mele((brouhaha(d, k, 8, 3600, .4), 0), (c('aube'), -4)),
    'foule_nuit': lambda c, r, d, k: mele((brouhaha(d, k, 8, 2600, .4), -2), (c('grillons'), -3)),
    'interieur': lambda c, r, d, k: mele((c('feu', hp=60), 0), (tictac(r, d), -5)),
    'horloges': lambda c, r, d, k: mele((tictac(r, d), 0), (ventilation(r, d), -8)),
    'bureau': lambda c, r, d, k: mele((c('clavier', hp=160), 0), (tictac(r, d), -6), (ventilation(r, d), -7)),
    'labo': lambda c, r, d, k: mele((c('bouillon', hp=120), 0), (regle(semis(d, r, BULLES, .5)), -2), (ventilation(r, d), -9)),
    'cuisson': lambda c, r, d, k: c('poele', hp=160),
    'congelateur': lambda c, r, d, k: mele((c('frigo', hp=180, lp=4200), 0), (c('blizzard', hp=300), -6)),
    'cabine': lambda c, r, d, k: c('reacteurs', hp=70),
    'ventilateur': lambda c, r, d, k: mele((pales(r, d), 0), (cigales(r, d), -9)),
    'courant': lambda c, r, d, k: mele((etincelles(r, d), 0), (c('cascade', r=.5, hp=120, lp=1100), -5)),
    # espace et suspense : du souffle grave, rien d'autre
    'espace': lambda c, r, d, k: mele((c('cascade', r=.42, hp=110, lp=900) * lent(r, d, .55, 1.6), -2), (passages(r, d), 0), (rafales(r, d, 70, 420, .4, .7), -7)),
    'scaphandre': lambda c, r, d, k: mele((respiration(r, d), 0), (c('cascade', r=.42, hp=110, lp=1000), -4)),
    'sourd': lambda c, r, d, k: mele((c('vent', r=.68, hp=130, lp=950), 0), (rafales(r, d), 0)),
}
# réglage à l'oreille d'un décor face aux autres (dB) : les sons très reconnaissables (insectes, oiseaux) ressortent plus que le vent
AJUSTE = {'nuit': -1, 'nuit_ile': -2, 'garrigue': -3, 'jungle': -1, 'jurassique': -1, 'matin': -1, 'jardin': -1, 'scaphandre': -1, 'courant': -2, 'cuisson': -2}


def plancher(x, r, ecart=6.):
    """Jamais de trou : entre deux tic-tac ou deux chants d'oiseau, un léger souffle d'air tient le fond."""
    h = int(.1 * SR); y = filtre(filtre(x, 'highpass', 320, 3), 'lowpass', 8000, 2); e = (y[: len(y) // h * h] ** 2).mean(1).reshape(-1, h).mean(1); manque = lin(NIVEAU - ecart) ** 2 - np.percentile(e, 20)
    return x + ventilation(r, len(x) / SR + .01)[: len(x)] * np.sqrt(manque) / lin(NIVEAU) if manque > 0 else x


def ambiance(nom, d, k=0):
    """Décor « nom » pendant d secondes (stéréo). k : numéro du passage, pour ne pas rejouer deux fois le même extrait."""
    g = sum((i + 1) * ord(c) for i, c in enumerate(nom)) + 1000 * k; r = np.random.default_rng(g); n = int(d * SR)
    x = DECORS[nom](lambda src, **o: couche(src, d, k, **o), r, d, k)[:n]; x = np.pad(x, ((0, n - len(x)), (0, 0))); m = x.mean(1, keepdims=True); x = m + .6 * (x - m)   # largeur réduite : rien ne se perd sur un téléphone à un seul haut-parleur
    return plancher(regle(adoucit(regle(filtre(x, 'highpass', 70)))), r) * lin(AJUSTE.get(nom, 0))


if __name__ == '__main__':   # python audio/ambiances.py [dossier] → un extrait de 6 s par décor
    import os, soundfile as sf
    dos = sys.argv[1] if len(sys.argv) > 1 else 'build/decors'; os.makedirs(dos, exist_ok=True)
    for nom in DECORS: x = ambiance(nom, 6.); sf.write(f'{dos}/{nom}.wav', x, SR); print(f'{nom:13s} niveau {niveau(x):6.1f} dB  crête {db(np.abs(x).max()):6.1f} dB')
