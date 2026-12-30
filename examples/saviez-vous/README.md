# Le saviez-vous ?

Six vidéos verticales animées (1080×1920, 60 images/s, plus d'une minute) en français, pour TikTok, YouTube et Instagram.
La voix, les sous-titres mot à mot et les dessins sont calculés ici : aucune image n'est filmée ni reprise ailleurs.
Il n'y a pas de musique. Derrière la voix, on entend le lieu montré (désert, mer, jungle, orage, foule…) et des bruitages, à partir de vrais enregistrements libres de droits. Le son ne tombe jamais à zéro.

| Épisode | Sujet |
|---|---|
| `nuage` | Ce nuage pèse 500 tonnes |
| `pieuvre` | 3 cœurs, le sang bleu, et une évasion |
| `temps` | Cléopâtre est plus proche de votre téléphone que des pyramides |
| `france` | La plus longue frontière de France |
| `lune` | La Lune est en train de nous quitter |
| `tardigrade` | Il survit à l'espace, mais pas à la canicule |

## Refaire une vidéo

Il faut Node 22, Python 3.12, ffmpeg et uv. Les fichiers produits vont dans `build/` (ou dans `$SV_BUILD`).

```bash
npm ci
uv venv build/venv && uv pip install --python build/venv sherpa-onnx numpy scipy soundfile pyloudnorm praat-parselmouth num2words
PY=build/venv/bin/python

# 1. voix : modèles à décompresser dans modeles/ (voir « Origine et licences »)
$PY audio/voix.py nuage

# 2. enregistrements (une seule fois, rangés dans sons/ ou dans $SV_SONS), liste des sons, puis mixage
$PY audio/sons.py
node rendu.mjs nuage
$PY audio/mixage.py nuage

# 3. vidéo et couvertures
node produire.mjs nuage
node couvertures.mjs
```

Contrôler des images sans tout calculer : `node rendu.mjs nuage --images 1,12.5,40 --sortie planche.png`.
Refaire seulement le son d'une vidéo déjà produite : `node produire.mjs nuage --son`, après le mixage.

## Ajouter un épisode

1. Écrire le texte dans `scripts/episodes.json`. `*mot*` met un mot en valeur, `[lu|affiché]` sépare la prononciation du sous-titre.
2. Générer la voix : `build/<épisode>/temps.json` donne l'instant de chaque mot.
3. Dessiner les scènes dans `episodes/<épisode>.mjs`. Tout se cale sur les mots (`T.m('a1', 'nuage')`) : si la voix change, l'image suit.
   Pour le son, `ambi(t, 'mer')` choisit le lieu entendu (liste `DECORS` dans `audio/ambiances.py`) et `bruit(t, 'pop')` pose un bruitage (`audio/bruitages.py`).
4. Mixer, puis produire.

Vérifier chaque fait avant de l'écrire : les sources des six épisodes sont dans `kit/index.html`.

## Faire ses propres vidéos sans ligne de commande

Le dossier [`studio/`](studio/README.md) contient un studio d'animation qui s'ouvre dans un navigateur : sujet, texte, voix, personnages 2D (avec ou sans visage), sons sans musique, fichier final. Le texte et la vidéo doivent être validés avant toute sortie.

## Origine et licences

| Élément | Origine | Licence |
|---|---|---|
| Voix | Supertonic 3, archive des versions de `k2-fsa/sherpa-onnx` | OpenRAIL-M : usage commercial permis, mention « voix générée par IA » obligatoire |
| Contrôle de la voix | Parakeet TDT 0.6b v3, même origine | CC-BY-4.0 |
| Lieux, orage, explosion | `Asion001/mangarr-sounds` v1.0.0 : klangfabrik, cobratronik, FlatHill, bajko, straget, yosarrian, priesjensen, lupalenzuela, SoundsExciting, gchase, tommccann (Freesound) | CC0 |
| Lieux | `CameronBrooks11/longquiet` : pulswelle, MeliaRoger, SamsterBirdies, NickTayloe, bruno.auzet, lastraindrop, pippone59, Petrosilia, hargissssound (Freesound) | CC0 |
| Nuit d'été, feu | `rafaelmardojai/blanket` : Lisa Redfern, ezwa (SoundBible) | domaine public |
| Bruitages | paquet npm `game-sound-effects` 0.2.6 : Kenney, OpenGameArt, Freesound | CC0 |
| Dessins, assemblage des sons | créés dans ce dossier | celle du dépôt |
| Cartes | Natural Earth, par `world-atlas` | domaine public |
| Police des vidéos | Bricolage Grotesque | SIL Open Font License 1.1 (`polices/OFL.txt`) |
