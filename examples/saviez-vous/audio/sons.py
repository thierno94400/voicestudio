"""Récupère les enregistrements du mixage (vent, mer, jungle, orage, foule, pas, portes…), tous libres de droits : CC0 ou domaine public.

    python audio/sons.py      → sons/ (ou $SV_SONS), environ 160 Mo à télécharger, une seule fois

Chaque téléchargement est comparé à son empreinte avant d'être rangé. Auteurs et licences : README.md.
"""
import hashlib, io, os, posixpath, re, tarfile, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from outils import SONS

MANGARR = 'https://github.com/Asion001/mangarr-sounds/releases/download/v1.0.0/mangarr-{}.zip'
LONGQUIET = 'https://github.com/CameronBrooks11/longquiet/releases/download/audio-2026.10.15/{}.mp3'
BLANKET = 'https://raw.githubusercontent.com/rafaelmardojai/blanket/88127f234de8471d5593dc482e2f2fddf1981045/data/resources/sounds/{}.ogg'
JEU = 'https://registry.npmjs.org/game-sound-effects/-/game-sound-effects-0.2.6.tgz'

# archives : adresse, empreinte sha256, fichiers à garder, rangement
ARCHIVES = [(MANGARR.format(p), h, r'mangarr-\w+/sounds/([\w-]+\.ogg)', f'mangarr/{p}/\\1') for p, h in {
    'weather': '7ce7799d7eda6846fbd38faff2e492281c15614146884db2fbd3f7c89e564209', 'city': 'ce22cdbf9b1c277895c6aec5294f7e6129c6f0592d30291356d7fe9b7a90176a',
    'nature': '62a05d1b8f324c6aa33e656bbf43e6c9e2d8a68ef218fc915127e6f1a23a0ebd', 'objects': 'bb1477507280a121900db664e6d8c744b0f0ead76e047e928043c0bf79327161',
    'combat': 'ce4e6254ced24a375b1c03d9f7babf6092d0155b0cf471f863d6f6853bff448a'}.items()] + [
    (JEU, '92ac6b3f6a5920d030edf433f6a0f6b46afc01260b56679ff591ac66a5e46020', r'package/public/sounds/(freesound|opengameart|impact-sounds|rpg-audio)/([\w-]+\.mp3)', r'jeu/\1/\2')]

# fichiers isolés : adresse, empreinte sha256, rangement
FICHIERS = [(LONGQUIET.format(n), h, f'longquiet/{n}.mp3') for n, h in {
    'ocean': 'd76f3a476c6e28a137fbdb2e6150dc6277f9c68f6974c9137df7f93dd1a5ba56', 'night': '506aeb0cba491ac9029784b2b9b54ac1b6c98f1fdf86a4ac8fa0312f5aa11af2',
    'dawn': '33c18b00b2980a072c14daecffc875baa6ace2346a3c9f830003df1eb1586e0e', 'forest': '962afdfbfed71e7167b845dc2518a777248e67d1faba8545e6a4592ce325a1ec',
    'meadow': '53c4721cef14b13143a5e7e3ca3311544518942281af6a9ea66642e35a9ac1ed', 'stream': '202cfb10f543a779f07931a3a373d541a0b1e590c26c2030adc44256449f007f',
    'waterfall': 'd48b240baf5737ad848f39855f2e668cad00e3184dc8219cb6a314b40f1cfa66', 'tent': '0e892526faa3bd224f352aa400bd62985c49c1b0f921f6e16928e36386473371',
    'birdsong-rain': '2b5496ce36ca66809227870855fb98c65ada07992f2d660b1bb6bb9d4690ab23'}.items()] + [(BLANKET.format(n), h, f'blanket/{n}.ogg') for n, h in {
    'summer-night': '2eb2efb8f5c6733e74dc8546f2ecfac40407e8242a9eed96a72e0fc68790ac6f', 'fireplace': 'a6395379a32c2dc30dd870c4571ded4a5311435aacfe354b3a82a9b3ab98620b'}.items()]


def prend(url, empreinte):
    with urllib.request.urlopen(url, timeout=60) as r: x = r.read()
    if hashlib.sha256(x).hexdigest() != empreinte: raise ValueError(f'{url} : empreinte inattendue, fichier refusé')
    return x


def range_(chemin, x):
    p = os.path.join(SONS, *chemin.split('/')); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + '.partiel', 'wb') as f: f.write(x)
    os.replace(p + '.partiel', p)


def contenu(url, x):
    """Chaque fichier d'une archive : nom, lecture."""
    if url.endswith('.zip'):
        with zipfile.ZipFile(io.BytesIO(x)) as z: yield from ((n, lambda n=n: z.read(n)) for n in z.namelist())
    else:
        with tarfile.open(fileobj=io.BytesIO(x)) as t: yield from ((m.name, lambda m=m: t.extractfile(m).read()) for m in t if m.isfile())


def archive(a):
    url, empreinte, motif, ou = a; n = 0
    for nom, lit in contenu(url, prend(url, empreinte)):
        if m := re.fullmatch(motif, nom): range_(m.expand(ou), lit()); n += 1
    return f'{posixpath.basename(url)} : {n} sons'


def fichier(a): url, empreinte, ou = a; range_(ou, prend(url, empreinte)); return ou


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as p:
        for f, L in ((archive, ARCHIVES), (fichier, FICHIERS)):
            for r in p.map(f, L): print(r, flush=True)
    print(f'Enregistrements prêts dans {SONS}')
