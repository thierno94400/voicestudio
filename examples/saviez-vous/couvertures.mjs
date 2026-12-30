// Couvertures (1080×1920), photo de profil et bannière YouTube : node couvertures.mjs <dossier>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as B from './lib/base.mjs'; import { ligneDeTemps, episode } from './lib/moteur.mjs'; import { mascotte } from './lib/mascotte.mjs';
const { createCanvas, W, H } = B, ICI = path.dirname(fileURLToPath(import.meta.url)), BUILD = process.env.SV_BUILD || path.join(ICI, 'build'), dos = process.argv[2] || path.join(BUILD, 'videos'); fs.mkdirSync(dos, { recursive: true });
const INSTANT = { nuage: 1.5, pieuvre: 2.05, temps: 1.6, france: 2.4, lune: 1.6, tardigrade: 2.0 };
const ecris = (cv, f) => fs.writeFileSync(path.join(dos, f), cv.toBuffer('image/jpeg', 93));
/** Le logo de la série : « LE SAVIEZ-VOUS » + la mascotte en point d'interrogation. */
function logo(c, x, y, s, t = 1.1) { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-.03); B.titre(c, 'LE SAVIEZ-VOUS', -92, 0, 142, { c1: '#fff', c2: '#FFE27A', max: 800 }); mascotte(c, { x: 408, y: -30, s: .62, t, humeur: 'joie', ouv: .7, g: [-120, -20, 'ouverte', -.3, .9], d: [120, -30, 'ouverte', .3, .9] }); c.restore(); }
for (const [n, t] of Object.entries(INSTANT)) {
  const T = ligneDeTemps(path.join(BUILD, n)), ep = episode({ T, ...(await import(`./episodes/${n}.mjs`)).default(T) }), i = ep.scenes.findLastIndex(s => s.de <= t), s = ep.scenes[i], cv = createCanvas(W, H), c = cv.getContext('2d');
  c.save(); s.f(c, t - s.de, (ep.scenes[i + 1]?.de ?? ep.duree) - s.de, t); c.restore();
  const g = c.createLinearGradient(0, 1180, 0, 1560); g.addColorStop(0, 'rgba(18,8,48,0)'); g.addColorStop(1, 'rgba(18,8,48,.82)'); c.fillStyle = g; c.fillRect(0, 1180, W, H - 1180); logo(c, 540, 1548, 1); ecris(cv, `${n}-couverture.jpg`);
}
{ const cv = createCanvas(1080, 1080), c = cv.getContext('2d'); B.fond(c, ['#3B1E8F', '#7A3BE0', '#FF7A9A']); B.rayons(c, 540, 560, 16, 'rgba(255,255,255,.14)', .1, 1500); B.lueur(c, 540, 600, 560, '#ffffff', .35); mascotte(c, { x: 540, y: 716, s: 1.9, t: 1.1, humeur: 'joie', ouv: .8, g: [-120, -20, 'ouverte', -.3, .9], d: [120, -30, 'ouverte', .3, .9] }); ecris(cv, 'photo-de-profil.jpg'); }
