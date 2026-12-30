# Le saviez-vous ?

Six vidéos verticales animées (1080×1920, 60 images/s, plus d'une minute) en français, pour TikTok, YouTube et Instagram.
Tout est calculé ici : voix, sous-titres mot à mot, dessins, musique et bruitages. Rien n'est filmé ni repris ailleurs.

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

# 2. liste des bruitages, puis mixage : dépôt VSCO 2 CE cloné dans vsco-2-ce/ (ou dans $SV_VSCO)
node rendu.mjs nuage
$PY audio/mixage.py nuage

# 3. vidéo et couvertures
node produire.mjs nuage
node couvertures.mjs
```

Contrôler des images sans tout calculer : `node rendu.mjs nuage --images 1,12.5,40 --sortie planche.png`.

## Ajouter un épisode

1. Écrire le texte dans `scripts/episodes.json`. `*mot*` met un mot en valeur, `[lu|affiché]` sépare la prononciation du sous-titre.
2. Générer la voix : `build/<épisode>/temps.json` donne l'instant de chaque mot.
3. Dessiner les scènes dans `episodes/<épisode>.mjs`. Tout se cale sur les mots (`T.m('a1', 'nuage')`) : si la voix change, l'image suit.
4. Mixer, puis produire.

Vérifier chaque fait avant de l'écrire : les sources des six épisodes sont dans `kit/index.html`.

## Origine et licences

| Élément | Origine | Licence |
|---|---|---|
| Voix | Supertonic 3, archive des versions de `k2-fsa/sherpa-onnx` | OpenRAIL-M : usage commercial permis, mention « voix générée par IA » obligatoire |
| Contrôle de la voix | Parakeet TDT 0.6b v3, même origine | CC-BY-4.0 |
| Instruments | VSCO 2 Community Edition, `sgossner/vsco-2-ce` | CC0 |
| Musique, bruitages, dessins | créés dans ce dossier | celle du dépôt |
| Cartes | Natural Earth, par `world-atlas` | domaine public |
| Police des vidéos | Bricolage Grotesque | SIL Open Font License 1.1 (`polices/OFL.txt`) |
