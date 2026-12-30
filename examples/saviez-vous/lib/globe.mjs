// Globes et cartes (Natural Earth, domaine public, via world-atlas).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoInterpolate, geoCentroid, geoArea } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { TAU, radial, rgba, lerp, trait, avec, rond, cel, Path2D, pop } from './base.mjs';
export { geoDistance, geoInterpolate, geoPath, geoCentroid, geoArea };

const dossier = path.dirname(createRequire(import.meta.url).resolve('world-atlas/countries-110m.json')), cache = {};
export function atlas(res = '110m') { if (!cache[res]) { const t = JSON.parse(fs.readFileSync(path.join(dossier, `countries-${res}.json`), 'utf8')), o = t.objects.countries; cache[res] = { pays: feature(t, o).features, terre: feature(t, t.objects.land), bords: mesh(t, o, (a, b) => a !== b) }; cache[res].id = Object.fromEntries(cache[res].pays.map(f => [f.id, f])); } return cache[res]; }
/** Garde les morceaux d'un pays dont le centre vérifie le test (ex. : la métropole sans l'outre-mer). */
export function morceaux(f, test) { const g = f.geometry, P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return { type: 'Feature', id: f.id, geometry: { type: 'MultiPolygon', coordinates: P.filter(p => test(geoCentroid({ type: 'Polygon', coordinates: p }))) } }; }
export const chemin = (c, proj, f, fill, stroke, l = 2) => { c.beginPath(); geoPath(proj, c)(f); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = l; c.lineJoin = 'round'; c.stroke(); } };
/** Globe ; rend une fonction p(lon, lat) → {x, y, v} (v : point visible). */
export function globe(c, o) {
  const { x = 540, y = 800, r = 400, lon = 0, lat = 20, roule = 0, res = '110m', mer = ['#5BC8F5', '#1E86D8', '#0E4FA3'], terre = '#8BD17C', bord = 'rgba(20,70,60,.35)', surligne = [], grille = 'rgba(255,255,255,.14)', halo = '#7CD0FF', ombre = .42, dessus } = o;
  const A = atlas(res), proj = geoOrthographic().rotate([-lon, -lat, roule]).scale(r).translate([x, y]).clipAngle(90).precision(.4);
  if (halo) { c.fillStyle = radial(c, x, y, r * 1.28, [[0, rgba(halo, .75)], [.76, rgba(halo, .6)], [.86, rgba(halo, .18)], [1, rgba(halo, 0)]]); c.beginPath(); c.arc(x, y, r * 1.28, 0, TAU); c.fill(); }
  c.fillStyle = radial(c, x - r * .35, y - r * .4, r * 1.6, mer); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); if (grille) chemin(c, proj, geoGraticule10(), null, grille, 1.6);
  c.save(); c.translate(0, r * .012); chemin(c, proj, A.terre, 'rgba(6,40,70,.35)'); c.restore(); chemin(c, proj, A.terre, terre); if (bord) chemin(c, proj, A.bords, null, bord, 1.6);
  for (const [f, col, l] of surligne) if (f) chemin(c, proj, typeof f === 'string' ? A.id[f] : f, col, l === 0 ? null : 'rgba(255,255,255,.9)', l ?? 3);
  if (dessus) dessus(proj);
  c.fillStyle = radial(c, x - r * .38, y - r * .42, r * 1.62, [[0, 'rgba(255,255,255,.2)'], [.35, 'rgba(255,255,255,0)'], [.62, rgba('#06123a', ombre * .25)], [1, rgba('#06123a', ombre * 1.7)]]); c.beginPath(); c.arc(x, y, r + .5, 0, TAU); c.fill();
  return (lo, la) => { const [a, b] = proj([lo, la]) || [0, 0]; return { x: a, y: b, v: geoDistance([lo, la], [lon, lat]) < Math.PI / 2 }; };
}
/** Épingle de carte, pointe en (x, y). */
export function epingle(c, x, y, s, col = '#FF3B5C', f) { avec(c, { x, y, s }, () => { c.save(); c.scale(1, .3); rond(c, 0, 0, 20, 'rgba(10,5,40,.35)'); c.restore(); const p = new Path2D(); p.moveTo(0, 0); p.bezierCurveTo(-14, -40, -46, -58, -46, -92); p.arc(0, -92, 46, Math.PI, 0); p.bezierCurveTo(46, -58, 14, -40, 0, 0); p.closePath(); cel(c, p, col, { dx: -5, dy: -6 }); rond(c, 0, -92, 26, '#fff'); if (f) avec(c, { y: -92 }, f); }); }
/** Frontière commune à deux pays : liste de lignes [lon, lat]. */
export function frontiere(res, a, b) { const t = JSON.parse(fs.readFileSync(path.join(dossier, `countries-${res}.json`), 'utf8')); return mesh(t, t.objects.countries, (x, y) => x !== y && [x.id, y.id].sort().join() === [a, b].sort().join()).coordinates; }
