# Studio d'animation

Une page web qui fabrique des vidéos verticales animées de bout en bout : sujet, texte, voix, scènes en 2D, sons, fichier MP4, textes de publication et calendrier.
Elle est faite pour tourner comme artéfact claude.ai. Le calcul (voix, dessin, encodage) se fait dans l'appareil ; Claude n'est appelé que pour écrire, vérifier et retoucher.

## Ce qui est garanti

- **Deux validations obligatoires.** La voix et l'animation ne partent qu'après accord sur le texte. Le fichier final n'est fabriqué qu'après avoir vu la vidéo en entier et coché quatre points. Toute retouche annule l'accord (`texteOK` et `videoOK` dans `app/js/etat.js`, contrôle dans `Usine.rendu`).
- **Personnages au choix** : avec visage, sans yeux, sans visage, silhouettes, ou aucun être vivant. Les animaux suivent la même règle. Lunettes et masques qui feraient croire à des yeux disparaissent avec eux.
- **Pas de musique d'office.** Dix fonds sans instrument, la musique reste une option à part.

## Ouvrir le studio sur son ordinateur

Il faut Node 22, Python 3.12, ffmpeg et un Playwright installé (planches et essais). Les gros fichiers ne sont pas dans le dépôt : ces commandes les refont.

```bash
npm install
npm run preparer                                 # app/lib, app/polices, app/donnees
python outils/voix.py <dossier du modèle>        # app/voix (demande le paquet Python onnx)
python outils/banque.py && python outils/choeur.py && python outils/paquet.py   # app/sons, à partir de ../sons
python serveur.py . 8123 &                       # http://127.0.0.1:8123/app/index.html
npm run vignettes                                # app/img, à refaire après un changement de dessin
```

`outils/choeur.py` lit les échantillons de `gleitz/midi-js-soundfonts` (dossier donné par `$SV_SOUNDFONTS`).
Hors de claude.ai, tout marche sauf ce qui demande Claude, l'enregistrement de fichiers et la sauvegarde en ligne.

## Où est quoi

| Dossier | Rôle |
|---|---|
| `app/js/moteur/` | dessin et animation : styles, lieux, personnages, objets, scènes, montage |
| `app/js/vues/` | écrans : accueil, nouvelle vidéo, texte, animation, sortie, série, ma chaîne |
| `app/js/atelier.js` | file de travail : écriture, voix, fabrication du fichier |
| `app/js/claude.js` | demandes à Claude, réponses coupées comprises |
| `app/js/voix*.js`, `son.js`, `export.js` | voix de synthèse, mixage, encodage |
| `outils/` | préparation des données ; `visages.mjs` liste les yeux et visages de chaque animal |
| `test/` | essais dans un vrai navigateur, avec un faux Claude (`faux.js`) |

Essais : `node test/studio.cjs <scénario> [largeur] [hauteur] [clair|sombre]`, par exemple `node test/studio.cjs fin 390 844` pour le parcours validation → fichier.

## Mettre à jour l'artéfact

Envoyer le contenu de `app/` avec les fonctions `sample` (recherche web), `db`, `downloads` et `ui`. Aucun fichier ne doit dépasser 32 Mo : la voix est découpée pour cela.
Ne pas utiliser `.bin` : ce type est refusé à la lecture, d'où les morceaux de voix rangés dans des modules `.wasm`.

## Licences

Voix Supertonic 3 (OpenRAIL-M, conditions dans `app/voix/LICENCE.txt`, mention « voix générée par IA » à garder), dessins Fluent Emoji (MIT), noms Emojibase (MIT), ONNX Runtime Web (MIT), Mediabunny (MPL 2.0), carte Natural Earth (domaine public), chœurs FluidR3 GM (CC BY 3.0), polices sous licence OFL. Les sons viennent des mêmes sources que les vidéos du dossier parent. La liste complète s'affiche dans « Ma chaîne ».
