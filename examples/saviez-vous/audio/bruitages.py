"""Bruitages : de vrais objets enregistrés (pages, pierres, pas, vagues, animaux…) et du souffle façonné. Un nom → un son stéréo.

Aucun son musical : pas de note, pas de jingle, pas de percussion d'orchestre.
"""
import os
import numpy as np
import ambiances
from outils import SR, T, bande, enregistrement, filtre, fondu, pose, queue, souffle, st, vitesse

# force visée (dB, crête RMS sur 60 ms) ; absent = -23
FORCE = {'acclame': -22, 'alarme': -28, 'applaudit': -23, 'avion': -25, 'bip': -30, 'bipplat': -29, 'bloc': -22, 'boum': -14, 'carte': -26, 'chronometre': -25, 'chute': -25, 'cigales': -30, 'clavier': -29, 'clic': -24, 'coeur': -20, 'compteur': -28, 'coq': -23, 'crayon': -28, 'debris': -25, 'degonfle': -25, 'electrique': -26, 'elan': -26, 'elephant': -24, 'eteint': -22, 'feuilles': -29, 'fusee': -21, 'glisse': -27, 'gronde': -21, 'grillons': -30, 'hibou': -24, 'impact': -18, 'klaxon': -27, 'laser': -23, 'lime': -29, 'moteur': -26, 'mouettes': -25, 'pages': -25, 'pas': -25, 'pasgeant': -19, 'photo': -24, 'pluie': -29, 'pop': -23, 'poule': -25, 'retombe': -26, 'rideau': -26, 'rit': -24, 'ronfle': -25, 'ruban': -28, 'rugir': -20, 'signature': -21, 'souffle_grave': -25, 'stupeur': -23, 'tampon': -17, 'tic': -28, 'tictac': -27, 'tonnerre': -20, 'vague': -25, 'vent': -28, 'ventilo': -31, 'vibreur': -26, 'whoosh': -24}


def enr(nom, d=None, ratio=1., pan=0., g=1.):
    """Son enregistré, calé sur son attaque, à pleine échelle. ratio : vitesse de lecture."""
    x = enregistrement(nom); e = np.abs(x).max(1); i = max(0, int(np.argmax(e > e.max() * .06)) - 90); x = x[i:]; x = vitesse(x[: int(d * ratio * SR) + 2] if d else x, ratio); x = fondu(x, .001, .08 if d else .02); return x / (np.abs(x).max() + 1e-9) * g * np.array([min(1, 1 - pan), min(1, 1 + pan)], 'float32')
def oga(n, *a, **o): return enr('jeu/opengameart/' + n, *a, **o)
def fs(n, *a, **o): return enr('jeu/freesound/' + n, *a, **o)
def choc(n, *a, **o): return enr('jeu/impact-sounds/' + n, *a, **o)
def rpg(n, *a, **o): return enr('jeu/rpg-audio/' + n, *a, **o)
def env(x, t, v, p=1.): return x * (np.interp(np.arange(len(x)) / SR, t, v) ** p)[:, None]   # enveloppe : instants, niveaux
def sinus(f, d=None): f = np.full(int(d * SR), f) if np.ndim(f) == 0 else np.asarray(f, float); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def harmo(f, n=8, p=1.): ph = 2 * np.pi * np.cumsum(np.asarray(f, float)) / SR; return sum(np.sin(ph * k) / k ** p for k in range(1, n + 1))
def grain(r, d, bas, haut, dec): return filtre(souffle(r, d), 'bandpass', [bas, haut]) * np.exp(-T(d) / dec)[:, None]   # petit claquement sec
def poids(r, d=.5, dec=.09): return filtre(souffle(r, d), 'bandpass', [38, 190], 1) * np.exp(-T(d) / dec)[:, None] * 2.2   # masse grave, sans hauteur


# ——— mouvements d'image ———
def glisse(r, k): d = .36; t = T(d); return bande(souffle(r, d), [500, 2600, 900], 0, .7) * (np.sin(np.pi * (t / d) ** .7) ** 2)[:, None]
def whoosh(r, k): d = .55; t = T(d); x = bande(souffle(r, d), [180, 1700, 320], 0, .9).mean(1) * np.sin(np.pi * (t / d) ** .8) ** 2; a = (np.linspace(-.7, .7, len(t)) * (1 if k % 2 else -1) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def elan(r, k): d = .8; u = T(d) / d; return bande(souffle(r, d), 260, 4200, .8) * (u ** 1.6 * np.minimum(1, (1 - u) / .1) * (.8 + .2 * np.sin(2 * np.pi * 17 * u * d)))[:, None]
def retombe(r, k): d = .8; u = T(d) / d; return bande(souffle(r, d), 3600, 220, .8) * ((1 - u) ** 1.1 * np.minimum(1, u / .06))[:, None]
def chute(r, k): d = .85; u = T(d) / d; return bande(souffle(r, d), 2800, 240, .8) * (np.minimum(1, u / .08) * (.55 + .45 * u) * np.minimum(1, (1 - u) / .06))[:, None]
def vent(r, k): d = 1.8; t = T(d); return bande(souffle(r, d), [320, 760, 430, 880, 380], 0, .6) * (np.sin(np.pi * t / d) ** .8)[:, None]
def souffle_grave(r, k): d = 1.5; t = T(d); return bande(souffle(r, d), [140, 420, 190], 0, 1.1) * (np.sin(np.pi * (t / d) ** .8) ** 1.4)[:, None]
def gronde(r, k): d = 1.15; u = T(d) / d; return pose([(filtre(souffle(r, d), 'bandpass', [55, 520], 1) * (u ** 1.5 * np.minimum(1, (1 - u) / .05) * (.7 + .3 * np.interp(u, np.linspace(0, 1, 24), r.random(24))))[:, None] * 3, 0, 1), (bande(souffle(r, d), 300, 2400, 1.) * (u ** 2.4 * np.minimum(1, (1 - u) / .05))[:, None], 0, .5)], d)


# ——— objets ———
def pop(r, k): return oga(f'pop-{1 + (k * 2 + k // 5) % 5}', ratio=r.uniform(.85, 1.35), pan=r.uniform(-.3, .3)) + .0
def tic(r, k): return oga(f'clock_tick-{3 + k % 2}')
def tictac(r, k): return pose([(oga('clock_tick-3'), 0, 1), (oga('clock_tick-4'), .24, .85)], .45)
def compteur(r, k):
    """Compteur mécanique : des déclics de plus en plus serrés, puis il se cale."""
    L = [(filtre(souffle(r, .88), 'bandpass', [900, 4200]) * (np.minimum(1, T(.88) / .1) * (.5 + .5 * T(.88)))[:, None], 0, .05), (oga('lever-2'), .9, 1.)]; t = 0.
    while t < .84: L.append((grain(r, .04, r.uniform(700, 1500), r.uniform(3500, 7500), r.uniform(.003, .007)), max(0, t + r.uniform(-.008, .008)), (.4 + .4 * t) * r.uniform(.7, 1.2))); t += .07 - .045 * t / .84
    return pose(L, 1.1)
def pages(r, k): t = np.cumsum([0, .15, .13, .11, .1, .09, .09]); return pose([(oga(f'page_turn-{1 + (i + k) % 5}', .34, 1.25 + .06 * i, r.uniform(-.4, .4)), t0, .6 + .06 * i) for i, t0 in enumerate(t)], 1.1)
def livre(r, k): return pose([(rpg('bookOpen'), 0, 1), (oga(f'page_turn-{1 + k % 5}'), .12, .8)], .9)
def carte(r, k): t = T(.12); return filtre(souffle(r, .12), 'bandpass', [1400, 6000]) * (np.exp(-t / .02) * (t > .012) + .8 * np.exp(-((t - .008) / .004) ** 2))[:, None]
def bloc(r, k): return pose([(env(filtre(souffle(r, .09), 'bandpass', [400, 2600]), [0, .07, .09], [.2, 1, 0], 1.5), 0, .5), (rpg(f'bookPlace{1 + k % 3}', ratio=r.uniform(.6, .8)), .07, 1), (grain(r, .12, 200, 1800, .03), .07, .8)], .4)   # une pierre qu'on glisse et qu'on pose
def tampon(r, k): return pose([(choc('impactPunch_medium_000', ratio=.9), 0, .9), (rpg('bookPlace1'), 0, .9), (grain(r, .12, 500, 2600, .025), 0, .8), (poids(r, .3, .05), 0, .6)], .5)
def impact(r, k): return pose([(poids(r, .9, .11), 0, 1), (grain(r, .5, 180, 1500, .07), 0, 1), (choc(f'impactMining_00{k % 5}', ratio=.55), 0, .7), (grain(r, .7, 300, 2600, .18), .03, .12)], 1.)
def boum(r, k): return queue(pose([(enr('mangarr/combat/explosion-01-235968', 2.2, .78), 0, 1), (poids(r, 1.6, .3), 0, 1.1)], 2.2), 1.2, .15)
def debris(r, k): return pose([(choc(f'impactMining_00{i % 5}', .3, r.uniform(.9, 1.7), r.uniform(-.7, .7)), .75 * r.random() ** 1.3, .15 + .5 * r.random()) for i in range(14)] + [(grain(r, .05, 1500, 7000, .006), .8 * r.random(), .3 * r.random()) for _ in range(16)], 1.05)
def pas(r, k): return pose([(choc(f'footstep_concrete_00{(i + k) % 5}', pan=.25 * (-1) ** i), i * .17, 1 if i % 2 == 0 else .8) for i in range(4)], .8)
def ventouses(r, k): p = pose([(oga('pop-3', ratio=.7), 0, .5), (oga('squish-2', .16, .8), 0, 1)], .2); return pose([(vitesse(p, r.uniform(.9, 1.1)), i * .17, 1 if i % 2 == 0 else .8) for i in range(4)], .9)
def pasgeant(r, k): return pose([(y, t, g) for i in (0, 1) for y, t, g in ((poids(r, .6, .1), .55 * i, 1 - .1 * i), (grain(r, .5, 60, 700, .1), .55 * i, .8), (enr('mangarr/combat/explosion-01-235968', .55, 1.15), .55 * i, .5))], 1.3)
def clic(r, k): return pose([(grain(r, .05, 1600, 5200, .0035), 0, 1), (grain(r, .05, 1600, 5200, .0035), .075, .6)], .16)
def verrou(r, k): return pose([(rpg('metalLatch'), 0, 1), (rpg('metalClick', .25), .1, .6)], .5)
def projecteur(r, k): return pose([(oga('lever-1'), 0, 1), (rpg('metalLatch'), 0, .7), (poids(r, .3, .05), 0, .6)], .5)
def metal(r, k): return queue(pose([(choc('impactMetal_heavy_000', ratio=.7), 0, 1), (rpg('doorClose_4'), 0, .7), (rpg('metalLatch'), .09, .5)], .8), .9, .25)
def photo(r, k): return oga(f'camera-{2 + k % 2}')
def etire(r, k): d = .55; return env(pose([(rpg('cloth2', d, .8), 0, 1), (rpg('creak3', d, 1.2), 0, .5)], d), [0, .03, d - .08, d], [0, 1, 1, 0])   # tissu qu'on tend
def ruban(r, k): d = .62; t = T(d); return bande(souffle(r, d), 1800, 4600, .7) * (np.abs(np.sin(2 * np.pi * 34 * t)) ** 2 * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .03))[:, None] * 1.1 + pose([(grain(r, .06, 900, 5000, .01), d - .07, 1.2)], d)
def crayon(r, k): d = .13; e = np.sin(np.pi * T(d) / d) ** 1.5; return pose([(bande(souffle(r, d), [1500, 3300, 1800], 0, .7) * e[:, None], i * .15, 1 - .1 * (i % 2)) for i in range(5)], .8)
def lime(r, k): d = .17; e = np.sin(np.pi * T(d) / d) ** 1.2; return pose([(filtre(souffle(r, d), 'bandpass', [2600, 7600]) * e[:, None], i * .21, 1 - .12 * i) for i in range(4)], .85)
def coupe(r, k): return pose([(oga(f'scissors-{1 + k % 3}'), 0, 1), (bande(souffle(r, .2), 2200, 8000, .6) * (np.sin(np.pi * T(.2) / .2) ** 2)[:, None], 0, .5)], .35)
def pieces(r, k): return pose([(rpg('handleCoins'), 0, 1), (rpg('handleCoins2'), .32, .7)], 1.)
def caisse(r, k): return pose([(rpg('doorOpen_1', .3, 1.3), 0, .6), (rpg('metalLatch'), .05, 1), (rpg('handleCoins'), .22, .9)], 1.1)
def verre(r, k): return choc(f'impactGlass_light_00{k % 5}')
def valise(r, k): return pose([(rpg('handleSmallLeather'), 0, 1), (rpg('clothBelt'), .1, .8), (rpg('doorClose_1'), .38, .7)], 1.)
def cape(r, k): return pose([(rpg('cloth1', ratio=.8), 0, 1), (rpg('cloth3', ratio=.75), .24, .9), (oga('wing_flap-2', ratio=.7), .46, .7)], 1.2)
def rideau(r, k): d = .75; t = T(d); return bande(souffle(r, d), [600, 1500, 700], 0, .9) * (np.sin(np.pi * t / d) ** 1.2 * (.75 + .25 * np.sin(2 * np.pi * 14 * t)))[:, None] + .3 * pose([(rpg('cloth4', ratio=.8), .05, 1)], d)
def panneau(r, k): return pose([(grain(r, .03, 1200, 5000, .004), i * .031 + .008 * r.random(), .5 + .5 * r.random()) for i in range(22)], .8)
def clavier(r, k): return oga('typing-1', 1.6)
def chronometre(r, k): return pose([(oga('lever-2'), 0, 1), (rpg('metalClick', .2), 0, .6)], .3)
def confettis(r, k): return pose([(oga('pop-1', ratio=.75), 0, 1), (grain(r, .2, 700, 6500, .04), 0, .8)] + [(grain(r, .04, 3000, 9000, .006), .08 + .75 * r.random() ** 1.4, .25 * r.random()) for _ in range(34)], .95)
def degonfle(r, k): d = .85; u = T(d) / d; return bande(souffle(r, d), 3000, 700, .7) * (np.minimum(1, u / .04) * (1 - u) ** .7 * (.45 + .55 * np.abs(np.sin(2 * np.pi * np.interp(u, [0, 1], [26, 11]) * u * d))))[:, None]


# ——— eau, feu, air, orage ———
def goutte(r, k): return queue(oga('splash-4', ratio=1.05 + .12 * (k % 3)), .8, .3)
def ploc(r, k): return pose([(oga(f'pop-{3 + 2 * (k % 2)}', ratio=.6 + .08 * (k % 3), pan=.4 * (-1) ** k), 0, 1), (oga(f'squish-{(2, 4, 5)[k % 3]}', ratio=.85), 0, .5)], .5)
def plouf(r, k): return pose([(oga('splash-3', 1.4), 0, 1), (oga('splash-5'), 0, .6)], 1.5)
def bulles(r, k): return pose([(oga('bubbles-1', 1.2, 1.1), 0, 1), (oga('bubbles-2'), .3, .6), (oga('bubbles-5', ratio=1.2), .7, .6)], 1.35)
def vague(r, k): return oga(f'ocean_wave-{(1, 4)[k % 2]}', 2.6)
def pluie(r, k): return env(enregistrement('longquiet/tent', 32., 1.8), [0, .35, 1.2, 1.8], [0, 1, 1, 0])
def tonnerre(r, k): return env(pose([(enr('mangarr/weather/sfx-thunder-blast-399656', 3.4), 0, .8), (oga('thunder-1', 3.4), .05, 1)], 3.4), [0, 2.2, 3.4], [1, .8, 0])
def poele(r, k): return fs('frying_sizzle-2', 1.8)
def glace(r, k): return pose([(oga('ice-2'), 0, 1), (oga('ice-3', ratio=1.15), .12, .6)], 1.7)
def feuilles(r, k): return pose([(oga('leaves-2'), 0, 1), (oga('leaves-3'), .35, .8)], 1.6)
def fusee(r, k): d = 2.; t = T(d); u = t / d; return filtre(souffle(r, d), 'lowpass', 900) * (np.interp(u, [0, .12, .5, 1], [0, 1, .8, 0]) * (.8 + .2 * np.sin(2 * np.pi * 19 * t)))[:, None] + .4 * bande(souffle(r, d), 900, 2600, .8) * np.interp(u, [0, .2, 1], [0, .6, 0])[:, None]
def ventilo(r, k): d = 2.; t = T(d); return filtre(souffle(r, d), 'bandpass', [200, 1400]) * ((.7 + .3 * np.sin(2 * np.pi * 21 * t)) * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .5))[:, None]
def tuyau(r, k): d = 1.3; return pose([(oga('bubbles-1', 1.2, .8), 0, 1), (filtre(oga('water_flow-3', d), 'lowpass', 1700), 0, .6)], d)


# ——— machines ———
def moteur(r, k): return oga('car_start-1', 2.1)
def klaxon(r, k): x = oga('car_horn-1', .16); return pose([(x, 0, 1), (x, .21, 1)], .5)
def avion(r, k): d = 1.9; return env(pose([(filtre(souffle(r, d), 'bandpass', [140, 1500]), 0, 1), (fs('fridge-1', d), 0, 1.2)], d), [0, .4 * d, d], [0, 1, 0], 1.3)
def derape(r, k): return fs('tire_skid-1')
def vibreur(r, k): d = .3; t = T(d); b = (filtre(souffle(r, d), 'bandpass', [180, 2600], 1) * (np.abs(np.sin(2 * np.pi * 78 * t)) ** 3 * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .03))[:, None]); return pose([(b, 0, 1), (b, .42, 1)], .8)
def envoi(r, k): d = .3; t = T(d); return bande(souffle(r, d), 700, 4200, .5) * (np.sin(np.pi * (t / d) ** 1.5) ** 2)[:, None]
def alarme(r, k): d = .13; return pose([(env(filtre(souffle(r, d), 'bandpass', [500, 2600], 1) * (np.abs(np.sin(2 * np.pi * 66 * T(d))) ** 4)[:, None], [0, .01, d - .02, d], [0, 1, 1, 0]), i * .19, 1) for i in range(5)], .95)
def bip(r, k): return st(fondu(sinus(1000., .08), .003, .02))
def bipplat(r, k): return st(fondu(sinus(1000., .8), .005, .1))
def buzz(r, k): d = .36; return env(filtre(souffle(r, d), 'bandpass', [250, 2400], 1) * (np.abs(np.sin(2 * np.pi * 58 * T(d))) ** 4)[:, None], [0, .01, d - .04, d], [0, 1, 1, 0])
def eteint(r, k): return pose([(oga('lever-1', ratio=.8), 0, 1), (env(filtre(souffle(r, .5), 'bandpass', [200, 1200], 1), [0, .02, .5], [0, 1, 0], 2), .02, .25)], .6)
def electrique(r, k): d = .75; t = T(d); z = (r.random(len(t)) < .02 * (1 - t / d)) * r.standard_normal(len(t)) * 6; return st(filtre(z[:, None], 'highpass', 700)[:, 0], r.uniform(-.3, .3)) + .5 * st(filtre(np.sign(sinus(100., d))[:, None] * r.random((len(t), 1)), 'bandpass', [300, 3200])[:, 0] * np.exp(-t / .22))
def laser(r, k): d = .34; t = T(d); return bande(souffle(r, d), 6500, 380, .3) * np.exp(-t / .09)[:, None] * .75 + filtre(souffle(r, d), 'bandpass', [700, 5200]) * np.exp(-t / .07)[:, None]
def rembobine(r, k): return pose([(oga('wrench-1', .8, 1.6), 0, 1), (bande(souffle(r, .75), 700, 4200, .8) * (np.sin(np.pi * T(.75) / .75) ** .8)[:, None], 0, .25)], .85)
def soucoupe(r, k): d = 1.3; t = T(d); return bande(souffle(r, d), [260, 700, 420, 900], 0, .5) * (np.sin(np.pi * t / d) ** .7 * (.45 + .55 * np.sin(2 * np.pi * 13 * t) ** 2))[:, None]
def lasso(r, k): d = .75; t = T(d); return bande(souffle(r, d), [700, 1500, 800, 1800], 0, .5) * (np.abs(np.sin(2 * np.pi * 3.4 * t)) ** 2 * np.minimum(1, (d - t) / .1))[:, None]
def reveil(r, k): d = .95; t = T(d); return pose([(grain(r, .035, 2200, 7800, .008), i * .036, .8 + .2 * r.random()) for i in range(26)], d) * np.minimum(1, (d - t) / .1)[:, None]


# ——— êtres vivants ———
def coeur(r, k): b = [env(filtre(souffle(r, .14), 'bandpass', [90, 420]), [0, .02, .14], [0, 1, 0], 1.6) for _ in range(2)]; return pose([(b[0], 0, 1), (b[1], .19, .65)], .45)
def miam(r, k): return pose([(oga(f'eat-{(1, 3, 4)[k % 3]}'), 0, 1)], 1.)
def beurk(r, k): return fs('burp-2', .8, 1.1)
def ressort(r, k): return oga('spring-4')
def grince(r, k): return rpg(f'creak{(1, 2)[k % 2]}')
def elephant(r, k): d = .85; t = T(d); u = t / d; f = np.interp(u, [0, .12, .45, .8, 1], [390, 720, 840, 760, 430]) * (1 + .03 * np.sin(2 * np.pi * 27 * t) + .02 * np.sin(2 * np.pi * 6 * t)); x = np.tanh(1.6 * harmo(f, 9, .7) * (.7 + .3 * np.sin(2 * np.pi * 31 * t))) + .25 * filtre(souffle(r, d), 'bandpass', [900, 3500])[:, 0]; return queue(st(filtre(x[:, None], 'bandpass', [420, 4200])[:, 0] * np.minimum(1, t / .05) * np.minimum(1, (1 - u) / .2)), .7, .2)
def rugir(r, k): return pose([(oga('roar-5', ratio=.7), 0, 1), (oga('roar-4', ratio=.7), .3, .8)], 1.5)
def coq(r, k): return fs('rooster-4')
def poule(r, k): return fs('chicken-1')
def hibou(r, k): return queue(fs('owl-2', 2.2), 1.2, .25)
def mouettes(r, k): return pose([(oga('seagull-2', pan=-.5), 0, 1), (oga('seagull-4', pan=.5), .5, .8), (oga('seagull-3', pan=.1), 1.05, .7)], 2.4)
def grillons(r, k): return env(enregistrement('blanket/summer-night', 12., 1.6), [0, .2, 1.2, 1.6], [0, 1, 1, 0])
def cigales(r, k): return env(ambiances.cigales(r, 1.9), [0, .25, 1.5, 1.9], [0, 1, 1, 0])
def ronfle(r, k): return fs('snore-3', 2.4)
def rit(r, k): return oga('laugh-2')
def stupeur(r, k): return queue(pose([(fs('gasp-1', pan=-.4), 0, 1), (fs('gasp-2', pan=.4), .04, .8), (fs('gasp-1', ratio=.9), .07, .6), (fs('gasp-2', ratio=1.1, pan=-.2), .1, .5)], .9), .7, .12)
def applaudit(r, k): return env(oga('applause-1', 2.6), [0, .12, 1.2, 2.6], [0, 1, .8, 0])
def acclame(r, k): return env(enregistrement('mangarr/city/crowd-cheering-365132', 4. + 2 * (k % 2), 2.4), [0, .15, 1.3, 2.4], [0, 1, .85, 0])


def signature(r, k):
    """« Le saviez-vous ? » : un souffle, trois coups secs (un par mot, comme au théâtre), puis la mascotte se pose."""
    toc = [pose([(rpg(f'bookPlace{1 + i}'), 0, 1), (grain(r, .05, 700, 3000, .006), 0, .5)], .3) for i in range(3)]
    return pose([(whoosh(r, 0), 0, .5), (toc[0], .06, .8), (toc[1], .18, .85), (toc[2], .34, 1), (pop(r, 2), .82, .7), (poids(r, .3, .05), .82, .35)], 1.3)


def force(x):
    k = int(.06 * SR); m = np.convolve((x ** 2).mean(1), np.ones(k) / k, 'same'); return 10 * np.log10(m.max() + 1e-12)


def fabrique(nom, k=0):
    r = np.random.default_rng(sum((i + 1) * ord(c) for i, c in enumerate(nom)) + 1009 * k); x = np.nan_to_num(np.asarray(globals()[nom](r, k), 'float32')); x = filtre(x, 'highpass', 32); return fondu(x, .001, .03) * 10 ** ((FORCE.get(nom, -23) - force(x)) / 20)


if __name__ == '__main__':   # python audio/bruitages.py [dossier] → un exemple de chaque bruitage
    import sys, types, soundfile as sf
    from outils import db
    dos = sys.argv[1] if len(sys.argv) > 1 else 'build/bruitages'; os.makedirs(dos, exist_ok=True); aides = {'env', 'enr', 'oga', 'fs', 'choc', 'rpg', 'sinus', 'harmo', 'grain', 'poids', 'force', 'fabrique'}
    for nom, f in list(globals().items()):
        if isinstance(f, types.FunctionType) and f.__module__ == '__main__' and nom not in aides: x = fabrique(nom); sf.write(f'{dos}/{nom}.wav', x, SR); print(f'{nom:13s} {len(x) / SR:4.2f} s  crête {db(np.abs(x).max()):6.1f} dB')
