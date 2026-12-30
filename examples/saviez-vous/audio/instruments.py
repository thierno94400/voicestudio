"""Instruments : échantillons libres (VSCO 2 CE, CC0) accordés automatiquement, puis joués par rééchantillonnage."""
import json, os, re, glob
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from fractions import Fraction

SR = 44100
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VSCO = os.environ.get('SV_VSCO') or os.path.join(ICI, 'vsco-2-ce')
CACHE = os.path.join(os.environ.get('SV_BUILD') or os.path.join(ICI, 'build'), 'instruments.json')
NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
# nom : (dossier, motif avec note + octave, nuance préférée, sorte)
FAMILLES = {
    'contrebasse': ('Strings/Solo Contrabass/Pizz', r'Pizz_([A-G]#?)(\d)_v1_rr(\d)', 'pince'),
    'celloP': ('Strings/Cello Section/pizzT', r'pizzT_([A-G]#?)(\d)_v2_RR(\d)', 'pince'),
    'altoP': ('Strings/Viola Section/pizz', r'pizz_([A-G]#?)(\d)_v1_rr(\d)', 'pince'),
    'violonP': ('Strings/Violin Section/Pizz', r'Pizz_([A-G]#?)(\d)_v2_rr(\d)', 'pince'),
    'violonS': ('Strings/Violin Section/Spic', r'Spic_([A-G]#?)(\d)_v2_rr(\d)', 'court'),
    'violon': ('Strings/Violin Section/susVib', r'susVib_([A-G]#?)(\d)_v1()', 'tenu'),
    'alto': ('Strings/Viola Section/susvib', r'susvib_([A-G]#?)(\d)_v1_(\d)', 'tenu'),
    'cello': ('Strings/Cello Section/susvib', r'susvib_([A-G]#?)(\d)_v1_(\d)', 'tenu'),
    'tremolo': ('Strings/Violin Section/Trem', r'Trem_([A-G]#?)(\d)_v2()', 'tenu'),
    'harpe': ('Strings/Harp', r'KSHarp_([A-G]#?)(\d)_m?[fp]f?()', 'pince'),
    'clarinette': ('Woodwinds/Clarinet/stac', r'stac_([A-G]#?)(\d)_v2_rr(\d)', 'court'),
    'flute': ('Woodwinds/Flute/stac', r'stac_([A-G]#?)(\d)_v2_rr(\d)', 'court'),
    'fluteT': ('Woodwinds/Flute/susvib', r'susvib_([A-G]#?)(\d)_v1_(\d)', 'tenu'),
    'basson': ('Woodwinds/Bassoon/stac', r'PSBassoon_([A-G]#?)(\d)_v2_rr(\d)', 'court'),
    'cor': ('Brass/F Horn/sus', r'sus_([A-G]#?)(\d)_v[23]_(\d)', 'tenu'),
    'marimba': ('Percussion/Marimba', r'Outrigger_([A-G]#?)(\d)_loud_(\d+)', 'lame'),
    'xylo': ('Percussion/Xylo', r'Medium_([A-G]#?)(\d)_ff_(\d+)', 'lame'),
    'glock': ('Percussion/Glock', r'medium_([A-G]#?)(\d)()', 'lame'),
    'piano': ('Keys/Upright Piano', r'dyn2_rr1_(\d+)', 'piano'),
}


def lire(chemin, coupe=True):
    x, sr = sf.read(chemin, dtype='float32', always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR:
        f = Fraction(SR, sr).limit_denominator(1000); x = resample_poly(x, f.numerator, f.denominator, axis=0).astype('float32')
    if coupe:   # attaque calée au début du son
        e = np.abs(x).max(1); p = e.max() or 1; i = int(np.argmax(e > p * .06)); i = max(0, i - 90); x = x[i:].copy(); n = min(90, len(x)); x[:n] *= np.linspace(0, 1, n)[:, None]
    return x


def hauteur(x, attendu=None, lame=False):
    """Hauteur (MIDI, avec décimales) : produit harmonique, affiné par interpolation."""
    m = x.mean(1); a = int(.05 * SR); m = m[a:a + int(1.2 * SR)]; n = 1 << 18; w = np.hanning(len(m)); F = np.abs(np.fft.rfft(m * w, n)); fr = np.arange(len(F)) * SR / n
    if lame: lo, hi = 60, 9000; k = np.argmax(F * ((fr > lo) & (fr < hi)))
    else:
        L = np.log(F + F.max() * 1e-4); c = []; g = np.arange(22, 100, .1)
        for z in g:
            f0 = 440 * 2 ** ((z - 69) / 12); s = 0
            for h in range(1, 9):
                if f0 * h < 12000: j = int(round(f0 * h * n / SR)); r = max(2, int(j * .006)); s += L[max(0, j - r):j + r + 1].max() * .86 ** h
                if h < 6: j2 = int(round(f0 * (h + .5) * n / SR)); r = max(2, int(j2 * .006)); s -= L[max(0, j2 - r):j2 + r + 1].max() * .86 ** h * .55
            c.append(s)
        c = np.array(c)
        if attendu is not None: c = c - 1e9 * (np.abs(((g - attendu + 6) % 12) - 6) > 1.2)
        z = g[int(np.argmax(c))]; f0 = 440 * 2 ** ((z - 69) / 12); j = int(round(f0 * n / SR)); r = max(3, int(j * .035)); k = max(1, j - r) + int(np.argmax(F[max(1, j - r):j + r + 1]))
    a, b, d = np.log(F[k - 1:k + 2] + 1e-12); q = k + .5 * (a - d) / (a - 2 * b + d + 1e-12); return 69 + 12 * np.log2(q * SR / n / 440)


def construire():
    out = {}
    for nom, (d, motif, sorte) in FAMILLES.items():
        L = []
        for p in sorted(glob.glob(os.path.join(glob.escape(os.path.join(VSCO, d)), '*.wav'))):
            m = re.search(motif, os.path.basename(p))
            if not m: continue
            if sorte == 'piano': nominal = 21 + 2 * int(m.group(1))
            else: nominal = 12 * (int(m.group(2)) + 1) + NOTES[m.group(1)[0]] + ('#' in m.group(1))
            x = lire(p); z = hauteur(x, nominal, sorte == 'lame'); L.append([p, nominal, float(z), float(np.abs(x).max())])
        dec = [round((z - n) / 12) for _, n, z, _ in L]; o = int(np.median(dec)) if dec else 0
        for e, k in zip(L, dec):
            v = e[1] + 12 * o; ecart = e[2] - 12 * (round((e[2] - v) / 12)) - v; e.append(v); e.append(float(ecart))
        out[nom] = {'sorte': sorte, 'octave': o, 'sons': [{'p': p, 'midi': v, 'cents': round(ec * 100), 'ok': k == o, 'max': mx} for (p, n, z, mx, v, ec), k in zip(L, dec)]}
    json.dump(out, open(CACHE, 'w'), indent=1); return out


if __name__ == '__main__':
    for nom, d in construire().items():
        s = d['sons']; print(f"{nom:12s} {len(s):3d} sons, décalage d'octave {d['octave']:+d}, tessiture {min(x['midi'] for x in s)}–{max(x['midi'] for x in s)}, d'accord sur l'octave {sum(x['ok'] for x in s)}/{len(s)}, écarts (cents) {sorted(x['cents'] for x in s)[:3]}…{sorted(x['cents'] for x in s)[-3:]}")
