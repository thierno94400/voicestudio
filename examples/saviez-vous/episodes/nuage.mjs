import * as B from '../lib/base.mjs';
import * as O from '../lib/objets.mjs';
import { mascotte, acc } from '../lib/mascotte.mjs';
import { elephant, sprite, pose } from '../lib/animaux.mjs';
import { signature } from '../lib/moteur.mjs';
const { W, H, TAU, avec, clamp, lerp, inv, map, pop, puls, osc, rnd, outC, inC, ioC, ioS, outB, back, inQ, elast, amorti, titre, texte, etiquette, nuage, fond, rayons, lueur, trait, rond, ovale, boite, nombre, rgba, mix, courbe } = B;

const CIEL = ['#3FA9F5', '#8FD3FB', '#D9F1FF', '#FFF0CF'];
const ciel = (c, t, y = 1470, o = {}) => { fond(c, o.cols || CIEL); rayons(c, 900, 120, 14, 'rgba(255,255,255,.10)', t * .04, 2400); O.soleil(c, ...(o.sol || [905, 330, 82]), t, { visage: o.soleil ?? 1 }); c.save(); c.globalAlpha = .75; for (const [x, yy, s, v] of [[160, 380, .3, 9], [760, 560, .24, -7], [330, 980, .2, 6]]) nuage(c, x + v * t, yy, s, { t }); c.restore(); if (y < H + 200) O.collines(c, y, { t }); };
const oiseaux = (c, t, y = 470) => { for (let i = 0; i < 3; i++) { const x = ((t * 60 + i * 90) % 1400) - 150, b = 13 * osc(t, 2.4, i * .3), yy = y + i * 34 + 10 * osc(t, .3, i); trait(c, [[x - 24, yy - b], [x - 8, yy + 2], [x, yy], [x + 8, yy + 2], [x + 24, yy - b]], '#2b4a7a', 5); } };
/** Repère isométrique : x→droite, y→gauche, z→haut (en pixels d'arête). */
const iso = (ox, oy) => (x, y, z) => [ox + (x - y) * .866, oy - (x + y) * .5 - z];
function cube(c, ox, oy, e, o = {}) {
  const P = iso(ox, oy), { a = .9, coul = '#fff', l = 5, faces = .1, n = 0, devant = true, derriere = true } = o, L = (A, Z, al = 1, w = l) => trait(c, [P(...A), P(...Z)], rgba(coul, a * al), w);
  if (derriere) { L([e, e, 0], [e, 0, 0], .4); L([e, e, 0], [0, e, 0], .4); L([e, e, 0], [e, e, e], .4); }
  if (devant) {
    const F = (pts, al) => { c.fillStyle = rgba(coul, al); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...P(...p)) : c.moveTo(...P(...p))); c.closePath(); c.fill(); };
    if (faces) { F([[0, 0, 0], [e, 0, 0], [e, 0, e], [0, 0, e]], faces); F([[0, 0, 0], [0, e, 0], [0, e, e], [0, 0, e]], faces * .5); F([[0, 0, e], [e, 0, e], [e, e, e], [0, e, e]], faces * 1.7); }
    if (n) for (let i = 1; i < n; i++) { const q = e * i / n; L([q, 0, 0], [q, 0, e], .38, l * .5); L([0, 0, q], [e, 0, q], .38, l * .5); L([0, q, 0], [0, q, e], .38, l * .5); L([0, 0, q], [0, e, q], .38, l * .5); L([q, 0, e], [q, e, e], .38, l * .5); L([0, q, e], [e, q, e], .38, l * .5); }
    for (const [A, Z] of [[[0, 0, 0], [e, 0, 0]], [[0, 0, 0], [0, e, 0]], [[0, 0, 0], [0, 0, e]], [[e, 0, 0], [e, 0, e]], [[0, e, 0], [0, e, e]], [[0, 0, e], [e, 0, e]], [[0, 0, e], [0, e, e]], [[e, 0, e], [e, e, e]], [[0, e, e], [e, e, e]]]) L(A, Z);
  } return P;
}

export default function (T) {
  const s = [], S = (de, f, o = {}) => s.push({ de, f, ...o }), son = [], bruit = (t, n, g = 1) => son.push({ t: +t.toFixed(3), s: n, g }), lieux = [], ambi = (t, n) => lieux.push({ t: +t.toFixed(3), s: n });
  const tb = T.m('h2', '500') + .1, t100 = T.m('h3', '100');

  // 1. Le nuage-ballon… qui pèse 500 tonnes
  const ouverture = (c, u, d, t) => {
    const chute = t < tb - .2 ? 0 : t < tb ? inC((t - tb + .2) / .2) : 1, apres = t >= tb, leger = puls(t, T.m('h1', 'léger'), .5);
    B.cam(c, { z: apres ? 1 : 1.05 - .02 * Math.min(1, t), y: 960 }, () => {
      ciel(c, t, 1470, { sol: [850, 545, 105] }); oiseaux(c, t, 560);
      const cx = 540 + (apres ? 0 : 12 * osc(t, .22)), cy = lerp(735 + 18 * osc(t, .3) - 46 * leger, 1010, chute), am = amorti(t, tb, 2.6, 5), gris = clamp((t - tb + .12) * 6);
      if (apres) { const k = clamp((t - tb) * 5); B.ombreSol(c, 540, 1190, 430, 60, .4); for (const [a, l] of [[-2.9, 330], [-2.5, 190], [-.25, 340], [-.62, 200], [2.86, 250], [.3, 260]]) { const q = [[540, 1195]]; for (let i = 1; i < 5; i++) q.push([540 + Math.cos(a) * l * i / 4 * k * 1.5, 1195 + Math.sin(Math.abs(a)) * 26 * i / 4 + (i % 2 ? 14 : -10)]); trait(c, q, 'rgba(26,70,48,.75)', 10 * (1 - .1)); } }
      const mh = apres ? -330 * Math.sin(Math.PI * clamp((t - tb) / .85)) : -34 * leger, mx = apres ? lerp(300, 190, clamp((t - tb) / .85)) : 300, mr = apres && t < tb + .85 ? -(t - tb) * 7.4 : 0;
      if (!apres) { const F = courbe([[cx - 6, cy + 178], [cx - 46, cy + 300], [430, 1040], [mx + 118, 1092 + mh]], 10); trait(c, F, '#ffffff', 7); trait(c, F, '#E8604C', 4); }
      avec(c, { x: cx, y: cy + 180, sx: 1 + .22 * am, sy: 1 - .3 * am }, () => { nuage(c, 0, -180, 1.18, { t, base: mix('#ffffff', '#A9B8D8', gris), ombre: mix('#bcd6f2', '#66789F', gris), reflet: mix('#ffffff', '#D6DFF3', gris) }); O.visageNuage(c, 0, -165, 1.05, t, { humeur: gris > .4 ? 'dur' : 'zen', ouv: 0 }); });
      const p = T.parle(t); mascotte(c, { x: mx, y: 1130 + mh, s: .92, t, r: mr, lx: .5, ly: apres ? -.2 : -.8, humeur: apres ? 'surpris' : 'joie', excl: apres ? pop(t, tb, .25) : 0, ...p, d: apres ? [138, -40, 'ouverte'] : [124, -34 + 5 * osc(t, .6), 'moufle'], g: apres ? [-138, -40, 'ouverte'] : undefined, squash: apres ? .2 * amorti(t, tb + .85, 3, 7) : 0 });
      if (apres) { for (let i = 0; i < 16; i++) { const k = outC(clamp((t - tb) / 1.1)), q = i % 2 ? 1 : -1, r = (46 + 46 * rnd(i, 2)) * (1 - .4 * k); c.globalAlpha = (1 - k) * .85; rond(c, 540 + q * (240 + k * (160 + 330 * rnd(i, 3))), 1180 - k * 150 * rnd(i, 4), r, '#ffffff'); } c.globalAlpha = 1; }
    });
    if (!apres) { const a = 1 - inv(t, tb - .22, tb - .1), z = 1 + .014 * osc(t, .9); titre(c, 'COMBIEN PÈSE', 540, 356, 128, { sc: z, a, rot: -.02 }); titre(c, 'CE NUAGE ?', 540, 492, 152, { c1: '#FFE95C', c2: '#FF9417', sc: z, a, rot: -.02 }); }
    if (apres) { const k = pop(t, tb, .34, elast), z = 1 + .03 * (t - tb); titre(c, '500', 540, 500, 330, { c1: '#FFE95C', c2: '#FF9417', sc: k * z, rot: -.04 }); titre(c, 'TONNES', 540, 690, 190, { c1: '#ffffff', c2: '#FFE9A8', sc: pop(t, T.m('h2', 'tonnes') - .04, .34) * z, rot: -.04 }); }
  };
  S(0, ouverture); ambi(0, 'prairie'); bruit(tb - .25, 'chute', .7); bruit(tb, 'boum', 1.15); bruit(tb + .02, 'debris', .6); bruit(T.m('h1', 'léger'), 'souffle_grave', .6);

  // 2. Cent éléphants
  const rangs = [11, 11, 11, 10, 10, 10, 9, 8, 7, 6, 5, 2], places = []; rangs.forEach((n, r) => { for (let i = 0; i < n; i++) places.push([540 + (i - (n - 1) / 2) * 61, 800 - r * 45, r]); });
  const d3 = T.d('h3') - .08;
  S(d3, (c, u, d, t) => {
    fond(c, ['#2F8FE8', '#7CC6F8', '#CFEBFF']); rayons(c, 540, 700, 18, 'rgba(255,255,255,.12)', t * .1, 1900); O.collines(c, 1560, { t, deco: false });
    const plein = clamp((t - t100 + .1) / 1.05), nb = Math.floor(plein * 100), lourd = 26 * plein + 5 * osc(t, .7);
    avec(c, { y: lourd }, () => {
      nuage(c, 540, 850, .9, { t: t + 1, base: '#B4C2DF', ombre: '#7588B2', reflet: '#DCE4F6' });
      [...places].reverse().forEach(([x, y, r], j) => { const i = 99 - j, t0 = t100 - .1 + i / 100 * 1.05, k = inv(t, t0, t0 + .2); if (k <= 0) return; const im = sprite('el' + (i % 4), 330, 230, q => elephant(q, { x: -18, y: 10, s: .95, t: i % 4 * .7, trompe: i % 4 === 1 ? 1 : 0, coul: ['#93A4CC', '#8796C4', '#A3B2D6', '#8FA0C2'][i % 4] }), .5), sg = (i * 7) % 3 === 0 ? -1 : 1; pose(c, im, x, y - 170 * (1 - B.bounce(k)) + 1.6 * osc(t, 1.4, i * .13), 98, 68, 0, sg); });
      nuage(c, 540, 955, 1.16, { t, base: '#C6D2EA', ombre: '#7588B2', reflet: '#F2F6FF', plat: .84 - .05 * plein }); O.visageNuage(c, 540, 965, .95, t, { humeur: plein > .3 ? 'dur' : 'zen' });
    });
    if (nb > 0) etiquette(c, '× ' + nb, 850, 372, 100, { fondc: '#FFD93D', sc: pop(t, t100 - .1, .3) * (1 + .08 * puls(t, t100 + .95, .3)), rot: .08 });
    const tr = 4 * Math.sin(t * 60) * plein; mascotte(c, { x: 540 + tr, y: 1262, s: .52, t, ly: -1, humeur: 'inquiet', ...T.parle(t), d: [104, -30], g: [-134, 40], dos: q => { trait(q, [[104, -20], [104, -250]], '#7a4a2a', 12); } });
    avec(c, { x: 540 + tr + 54, y: 1132, s: .62 }, () => { const p = new B.Path2D(); p.moveTo(-150, 6); p.bezierCurveTo(-140, -112, 140, -112, 150, 6); for (let i = 0; i < 4; i++) p.quadraticCurveTo(112 - i * 75, -26, 75 - i * 75, 6); p.closePath(); B.cel(c, p, '#FF5D73', { dx: -6, dy: -8 }); });
  }, { tr: 'haut', trd: .4 });
  ambi(d3, 'prairie_vent'); bruit(d3, 'glisse'); for (let i = 0; i < 12; i++) bruit(t100 - .1 + i * .092, 'pop', .35 + i * .03); bruit(t100 + .95, 'elephant', .55);

  // 3. Signature
  S(T.d('sig') - .1, (c, u, d, t) => signature(c, u, d, t, { fonds: ['#1E88E5', '#42A5F5'], rayon: 'rgba(255,255,255,.16)', deco: (q, v, tt) => { nuage(q, 150, 420, .5, { t: tt }); nuage(q, 930, 1330, .55, { t: tt + 2 }); } }), { tr: 'iris', coul: '#FFD93D', trd: .36 });
  ambi(T.d('sig') - .1, 'altitude'); bruit(T.d('sig') - .1, 'signature', .9);

  // 4. Le plan : 1 km × 1 km × 1 km
  const a2 = T.d('a2');
  S(T.d('a1') - .12, (c, u, d, t) => {
    fond(c, ['#163B87', '#1F56B5', '#163B87']); c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 18; i++) { c.moveTo(i * 60, 0); c.lineTo(i * 60, H); } for (let i = 0; i <= 32; i++) { c.moveTo(0, i * 60); c.lineTo(W, i * 60); } c.stroke();
    const e = 440, ox = 540, oy = 1092, k = clamp((t - a2 + .2) / .7), z = lerp(1.08, 1, outC(clamp(u / 2)));
    B.cam(c, { z, y: 760 }, () => {
      if (k > 0) cube(c, ox, oy, e, { devant: false, a: .9 * k });
      const im = pop(t, T.d('a1') + .1, .5); nuage(c, 540, 660 + 8 * osc(t, .3), 1.04 * im, { t }); if (im > .5) O.visageNuage(c, 540, 685 + 8 * osc(t, .3), .95 * im, t, {});
      if (k > 0) { const P = cube(c, ox, oy, e, { derriere: false, a: .85 * k, faces: .05 * k }), cote = (A, Z, id, nom, dx, dy, n = 0) => { const q = pop(t, T.m('a2', id, n) - .05, .35, outC); if (q <= 0) return; const a = P(...A), b = P(...Z); trait(c, [a, [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]], '#FFD93D', 15); const m = [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy]; etiquette(c, '1 km', m[0], m[1], 62, { fondc: '#FFD93D', sc: pop(t, T.m('a2', id, n) - .05, .35) }); };
        cote([0, 0, 0], [e, 0, 0], 'large', 'large', 74, 34); cote([0, 0, 0], [0, e, 0], 'long', 'long', -74, 34); cote([e, 0, 0], [e, 0, e], 'haut', 'haut', 0, 0); }
      const q = pop(t, a2 + 1.5, .45); if (q > 0) { O.eiffel(c, 176, 1206, .44 * q, '#FFD9A0'); texte(c, 'Tour Eiffel', 176, 1236, 38, '#FFD9A0', { a: q }); }
    });
    if (t < a2 + .1) { const q = pop(t, T.d('a1') - .02, .3) * (1 - inv(t, a2 - .1, a2 + .1)); titre(c, '? × ? × ?', 540, 392, 150, { c1: '#fff', c2: '#BFE0FF', sc: q }); }
  }, { tr: 'zoom', trd: .45 });
  bruit(T.d('a1') - .12, 'whoosh'); bruit(T.d('a1') + .1, 'pop', .6); for (const m of ['large', 'long', 'haut']) bruit(T.m('a2', m) - .05, 'crayon', .8);

  // 5. Un mètre cube : un demi-gramme
  const a3 = T.d('a3'), tg = T.m('a3', 'demi');
  S(a3 - .12, (c, u, d, t) => {
    fond(c, ['#4FB4F2', '#BDE6FF', '#EAF8FF']); lueur(c, 540, 760, 760, '#ffffff', .5); c.fillStyle = B.degrade(c, ['#CFEBF9', '#8FCDEE'], 0, 1190, 0, H); c.fillRect(-200, 1190, W + 400, H); B.ombreSol(c, 600, 1212, 420, 60, .2);
    const e = 372 * pop(t, a3 - .05, .5), ox = 620, oy = 1216; cube(c, ox, oy, e, { devant: false, coul: '#1C6FB8', a: .8 });
    c.save(); c.globalAlpha = .5; for (let i = 0; i < 26; i++) { const P = iso(ox, oy)(e * rnd(i, 1), e * rnd(i, 2), e * rnd(i, 3)); rond(c, P[0] + 8 * osc(t, .2, i * .3), P[1] + 8 * osc(t, .17, i * .4), 22 + 34 * rnd(i, 4), 'rgba(255,255,255,.5)'); } c.restore();
    const g = pop(t, tg - .05, .5), gx = ox, gy = 860; if (g > 0) { lueur(c, gx, gy, 210, '#fff', .9 * g); O.goutte(c, gx, gy + 6 * osc(t, .5), 40 * g, { visage: 1, t, col: '#219BE8' }); }
    cube(c, ox, oy, e, { derriere: false, coul: '#1C6FB8', faces: .06, a: .85 });
    etiquette(c, '1 m³', ox + 236, 1130, 66, { fondc: '#1C6FB8', coul: '#fff', sc: pop(t, a3 + .1, .35) });
    if (g > 0) { O.fleche(c, [[330, 500], [430, 560], [560, 800]], inv(t, tg + .05, tg + .4), '#1b1030', 13, 32); titre(c, '0,5 g', 300, 480, 190, { c1: '#FFE95C', c2: '#FFA41F', sc: g, rot: -.06 }); }
    const rien = t > T.m('a3', 'Presque') - .05; mascotte(c, { x: 176, y: 1108, s: .84, t, lx: .9, ly: -.3, humeur: rien ? 'blase' : 'pense', ombre: 1, ...T.parle(t), d: rien ? [138, -14, 'ouverte', .5] : [132, -30, 'doigt', .7], g: rien ? [-138, -14, 'ouverte', -.5] : undefined, r: rien ? .05 * osc(t, 1) : 0 });
  }, { tr: 'zoom', trd: .42 });
  bruit(a3 - .12, 'whoosh'); bruit(tg - .05, 'goutte', 1); bruit(T.m('a3', 'Presque'), 'degonfle', .8);

  // 6. × 1 milliard = une piscine de 25 m
  const a4 = T.d('a4'), te = T.m('a4', 'Et');
  S(a4 - .08, (c, u, d, t) => {
    fond(c, ['#0E2C6B', '#1D55B8', '#4D9BEA']); B.etoiles(c, t, 40, 7, H, .35);
    const k = ioS(clamp((t - a4 - .05) / (te - a4 - .25))), p = inv(t, te - .12, te + .22), log = lerp(0, 3, k), vol = 10 ** (3 * log);
    if (p < 1) avec(c, { s: 1 - p * .75, x: 540 * p * .75, y: 1000 * p * .75, a: 1 - p }, () => { const E0 = 300; for (let L = 3; L >= 0; L--) { const e = E0 * 10 ** (L - log) * lerp(1, 1.4, k); if (e < 5 || e > 5200) continue; const a = clamp(inv(e, 5, 40)) * clamp(1 - inv(e, 900, 3600)); if (a > .02) cube(c, 540, 1000 + e * .46, e, { a, n: e > 60 ? 10 : 0, l: clamp(e / 70, 1.4, 6), faces: .07 * a, coul: L === 3 ? '#FFE27A' : '#CFE8FF' }); } });
    if (p < 1) { c.globalAlpha = 1 - p; titre(c, nombre(vol >= 9.9e8 ? 1e9 : vol), 540, 372, 158, { c1: '#fff', c2: '#BFE0FF', max: 960 }); texte(c, 'mètres cubes', 540, 452, 72, '#FFE27A', { bord: '#0E2C6B' }); c.globalAlpha = 1; }
    if (p > 0) { const q = back(1.4)(p), P0 = iso(432, 1125), X = 540, Y = 270, Z = 74, w = (x, y) => 5 * Math.sin(x * .03 + t * 5) + 4 * Math.sin(y * .05 - t * 4); avec(c, { a: p * 2, y: 260 * (1 - q) }, () => { const poly = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((a, i) => i ? c.lineTo(...P0(...a)) : c.moveTo(...P0(...a))); c.closePath(); c.fill(); };
      poly([[-46, -46, 0], [X + 46, -46, 0], [X + 46, Y + 46, 0], [-46, Y + 46, 0]], '#F6E7CF'); poly([[-46, -46, 0], [X + 46, -46, 0], [X + 46, -46, -40], [-46, -46, -40]], '#D9C3A0'); poly([[-46, -46, 0], [-46, Y + 46, 0], [-46, Y + 46, -40], [-46, -46, -40]], '#C7AE88');
      const S1 = []; for (let i = 0; i <= 20; i++) S1.push([X * i / 20, 0, w(X * i / 20, 0) - 6]); for (let i = 0; i <= 8; i++) S1.push([X, Y * i / 8, w(X, Y * i / 8) - 6]); for (let i = 20; i >= 0; i--) S1.push([X * i / 20, Y, w(X * i / 20, Y) - 6]); for (let i = 8; i >= 0; i--) S1.push([0, Y * i / 8, w(0, Y * i / 8) - 6]); poly(S1, '#2FA9F0');
      for (let l = 1; l < 4; l++) { const L = []; for (let i = 0; i <= 24; i++) { const x = X * i / 24; L.push(P0(x, Y * l / 4, w(x, Y * l / 4))); } trait(c, L, 'rgba(255,255,255,.75)', 6, { dash: [22, 16], off: -t * 20 }); } const a = P0(0, -76, 0), b = P0(X, -76, 0); trait(c, [a, b], '#FFD93D', 9); etiquette(c, 'Piscine de 25 m', (a[0] + b[0]) / 2 + 44, (a[1] + b[1]) / 2 + 62, 46, { fondc: '#FFD93D', sc: pop(t, te + .55, .3), rot: -.35 });
      mascotte(c, { x: P0(X * .52, Y * .5, 0)[0], y: P0(X * .52, Y * .5, 0)[1] - 34 + 7 * osc(t, .8), s: .56, t, humeur: 'fier', ...T.parle(t), acc: acc.lunettesSoleil, r: .08 * osc(t, .5) }); const bou = P0(X * .52, Y * .5, 0); c.strokeStyle = '#fff'; c.lineWidth = 30; c.beginPath(); c.ellipse(bou[0], bou[1] + 6 * osc(t, .8), 86, 34, 0, -.25, Math.PI + .25); c.stroke(); c.strokeStyle = '#FF4D5E'; c.setLineDash([42, 42]); c.beginPath(); c.ellipse(bou[0], bou[1] + 6 * osc(t, .8), 86, 34, 0, -.25, Math.PI + .25); c.stroke(); c.setLineDash([]); });
      titre(c, '= 500 T', 540, 480, 230, { c1: '#FFE95C', c2: '#FF9417', sc: pop(t, T.m('a4', '500') - .05, .4, elast) }); }
  }, { tr: 'coupe' });
  ambi(a4 - .08, 'piscine'); bruit(a4 - .05, 'compteur', .9); bruit(te - .05, 'plouf', 1); bruit(T.m('a4', '500') - .05, 'impact', .7);

  // 7. Le monstre : cumulonimbus
  const a5 = T.d('a5'), tm = T.m('a5', 'million'), tg5 = T.m('a5', 'Un', 1);
  S(a5 - .12, (c, u, d, t) => {
    const n = clamp((t - tg5 + .2) * 2.5), fl = Math.max(puls(t, tm, .22), .7 * puls(t, tm + .32, .16), .5 * puls(t, tg5 + .5, .14)); fond(c, [mix('#3FA9F5', '#141B3C', n), mix('#8FD3FB', '#2B3768', n), mix('#FFF0CF', '#56659B', n)]); O.collines(c, 1500, { t, cols: ['#9BDB7B', '#6CC46A', '#3FA35B'].map(q => mix(q, '#1b2a4a', n * .6)) });
    if (n > 0) { const m = lerp(700, 0, outC(clamp((t - tg5 + .2) / .75))), cc = { t, base: mix('#5B6B9A', '#C6D0F5', fl), ombre: mix('#2C3560', '#6F7DB3', fl), reflet: mix('#94A5D8', '#FFFFFF', fl) }; avec(c, { x: m }, () => { nuage(c, 640, 330, 1.75, { ...cc, plat: .56 }); nuage(c, 720, 560, 1.35, cc); nuage(c, 640, 770, 1.5, { ...cc, seed: .3 }); nuage(c, 690, 985, 1.72, { ...cc, seed: .6 }); O.visageNuage(c, 690, 960, 1.35, t, { humeur: 'dur', ouv: .5 + .3 * osc(t, 3) }); if (fl > .1) { O.eclair(c, 470, 1230, 1.1, fl * 1.4); O.eclair(c, 830, 1260, .8, fl); } });
      c.strokeStyle = 'rgba(170,205,255,.5)'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 60; i++) { const x = rnd(i, 1) * 1200 - 40, y = 1150 + ((t * 1500 + rnd(i, 2) * 800) % 800); c.moveTo(x, y); c.lineTo(x - 14, y + 58); } c.stroke(); }
    const pt = lerp(.95, .42, n), px = lerp(540, 200, n), py = lerp(760, 1085, n); nuage(c, px + 3 * Math.sin(t * 50) * n, py, pt, { t }); O.visageNuage(c, px + 3 * Math.sin(t * 50) * n, py + 20 * pt, pt * .9, t, { humeur: n > .3 ? 'peur' : 'zen' }); etiquette(c, '500 t', px, py + 215 * pt + 24, lerp(80, 46, n), { fondc: '#fff' });
    if (t > tm - .1) { titre(c, '1 MILLION', 540, 400, 200, { c1: '#FFF27A', c2: '#FFB02E', sc: pop(t, tm - .05, .4, elast), max: 1000 }); titre(c, 'DE TONNES', 540, 530, 116, { sc: pop(t, tm + .15, .3) }); }
    if (fl > 0) { c.fillStyle = `rgba(230,238,255,${fl * .42})`; c.fillRect(-100, -100, W + 200, H + 200); }
  }, { tr: 'droite', trd: .4 });
  ambi(a5 - .12, 'orage'); bruit(a5 - .12, 'glisse'); bruit(tg5 - .2, 'vent', .9); bruit(tm, 'tonnerre', 1.1);

  // 8. Pourquoi il ne tombe pas ?
  S(T.d('b1') - .12, (c, u, d, t) => {
    ciel(c, t, 1420, { cols: ['#2F8FE8', '#8FD0F8', '#FFF0CF'] }); const cl = 1 + .02 * osc(t, 2.4), y = 540 + 60 * ioC(clamp(u / d)) + 6 * Math.sin(t * 34) * clamp(u / d); trait(c, [[540, -60], [540, y - 170]], '#fff', 6); avec(c, { x: 540, y, r: .035 * osc(t, .7), s: cl }, () => { nuage(c, 0, 0, 1.38, { t, base: '#B7C5E2', ombre: '#6C7EA8', reflet: '#E9EFFB' }); O.visageNuage(c, 0, 0, 1.3, t, { humeur: 'dur' }); }); B.ombreSol(c, 540, 1300, 420, 46, .3); etiquette(c, '500 t', 540, y + 205, 84, { fondc: '#FF5D73', coul: '#fff', rot: .035 * osc(t, .7) });
    mascotte(c, { x: 540, y: 1196, s: .84, t, ly: -1, humeur: 'inquiet', ombre: 1, ...T.parle(t), acc: acc.gaulois, g: [-128, -26 + 6 * Math.sin(t * 30), 'ouverte', -.3], d: [128, -26 - 6 * Math.sin(t * 30), 'ouverte', .3] }); for (let i = 0; i < 3; i++) texte(c, '?', [215, 870, 800][i], [1110, 1090, 930][i] + 12 * osc(t, .6, i * .3), [130, 160, 90][i], '#fff', { bord: '#1b1030', r: [-.25, .2, .1][i], s: pop(t, T.m('b1', 'pourquoi') + i * .14, .35) });
  }, { tr: 'bas', trd: .4 });
  ambi(T.d('b1') - .12, 'prairie_vent'); bruit(T.d('b1') - .12, 'glisse'); for (let i = 0; i < 3; i++) bruit(T.m('b1', 'pourquoi') + i * .14, 'pop', .5);

  // 9. Des gouttelettes plus fines qu'un cheveu
  const b2 = T.d('b2'), tc = T.m('b2', 'découpée'), th = T.m('b2', 'bien');
  S(b2 - .1, (c, u, d, t) => {
    fond(c, ['#0B4A8F', '#1C7CCB', '#58B7EE']); lueur(c, 540, 760, 820, '#9FE0FF', .5); const ex = clamp((t - tc - .08) / .9), loupe = pop(t, th - .35, .5, outC);
    if (t < tc + .1) { const tr = clamp((t - tc + .5) * 2); O.goutte(c, 540 + 7 * Math.sin(t * 70) * tr, 760, 235 * pop(t, b2 - .1, .4), { visage: 1, t, humeur: tr > .2 ? 'peur' : 'zen' }); trait(c, [[190, 560], [lerp(190, 890, clamp((t - tc + .12) / .16)), lerp(560, 960, clamp((t - tc + .12) / .16))]], t > tc - .12 ? '#fff' : 'rgba(255,255,255,0)', 16); }
    else for (let i = 0; i < 230; i++) { const a = rnd(i, 1) * TAU, r = Math.sqrt(rnd(i, 2)) * lerp(200, 660, outC(ex)), x = 540 + Math.cos(a) * r * .86 + 14 * osc(t, .3, i * .17), y = 760 + Math.sin(a) * r * .95 + 14 * osc(t, .25, i * .29), q = 8 + 15 * rnd(i, 3); O.goutte(c, x, y, q, { col: i % 3 ? '#8AD8FF' : '#C6EEFF' }); }
    if (loupe > 0) { const R = 430 * loupe, x = 540, y = 760; c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); fond(c, ['#D9F3FF', '#A6DDFA']); const hx = lerp(-500, 0, outC(clamp((t - th) / .5))); avec(c, { x: x + 120 + hx, y, r: .42 }, () => { c.fillStyle = B.degrade(c, ['#5B3420', '#A86A41', '#7C4A2C', '#4A2917'], -112, 0, 112, 0); c.fillRect(-112, -700, 224, 1400); c.strokeStyle = 'rgba(40,18,8,.35)'; c.lineWidth = 6; for (let i = -9; i < 10; i++) { c.beginPath(); c.moveTo(-112, i * 74); c.quadraticCurveTo(0, i * 74 + 44, 112, i * 74 + (i % 2) * 12); c.stroke(); } }); for (let i = 0; i < 9; i++) O.goutte(c, x - 330 + (i % 3) * 122 + 40 * rnd(i, 5) + 10 * osc(t, .3, i * .2), y - 250 + Math.floor(i / 3) * 190 + 50 * rnd(i, 6) + 12 * osc(t, .35, i * .31), 32, { visage: 1, t: t + i }); c.restore();
      c.strokeStyle = '#1b1030'; c.lineWidth = 40; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke(); c.strokeStyle = '#FFD93D'; c.lineWidth = 24; c.stroke(); if (loupe > .9) { etiquette(c, 'Un cheveu', 760, 520, 58, { fondc: '#5B3420', coul: '#fff', sc: pop(t, T.m('b2', 'cheveu') - .3, .35), rot: .06 }); etiquette(c, 'Une gouttelette', 330, 1130, 54, { fondc: '#1C7CCB', coul: '#fff', sc: pop(t, th + .1, .35), rot: -.05 }); } }
  }, { tr: 'zoom', trd: .4 });
  ambi(b2 - .1, 'bruine'); bruit(b2 - .1, 'whoosh'); bruit(tc - .1, 'coupe', .8); bruit(tc + .08, 'bulles', .9); bruit(th - .35, 'whoosh', .6);

  // 10. L'air chaud les fait remonter
  const b3 = T.d('b3'), tch = T.m('b3', 'courant');
  S(b3 - .12, (c, u, d, t) => {
    const k = ioS(clamp((t - tch) / .6)); fond(c, [mix('#5AB9F3', '#FF9D6B', k * .55), mix('#BFE7FF', '#FFD3A0', k * .7), '#FFF3D9']); O.soleil(c, 170, 330, 90, t, { ouv: k * .7 }); O.collines(c, 1420, { t });
    if (k > 0) for (let i = 0; i < 6; i++) { const x = 130 + i * 164, L = [], v = (t * .9 + i * .37) % 1; for (let j = 0; j <= 8; j++) L.push([x + 26 * Math.sin(j * .9 + t * 4 + i), 1370 - j * 86 * k - v * 200]); c.save(); c.globalAlpha = k * .85 * Math.sin(Math.PI * v); O.fleche(c, L, 1, '#FF6B3D', 22, 48); c.restore(); }
    for (let i = 0; i < 13; i++) { const x = [150, 420, 700, 930, 280, 560, 830, 130, 400, 690, 940, 260, 540][i], y0 = [560, 400, 520, 380, 760, 690, 700, 960, 930, 960, 930, 1120, 1130][i] - 60, desc = (t - b3) * 44, mont = k * 60 + Math.max(0, t - tch - .2) ** 1.6 * 230 * k, y = y0 + desc - mont, r = 38 + 16 * rnd(i, 3), b = osc(t, .4, i * .21); avec(c, { x: x + 20 * b, y, r: .16 * b }, () => { if (k < .5) { c.globalAlpha = 1 - k * 2; const p = new B.Path2D(); p.moveTo(-r * 1.35, -r * 1.7); p.bezierCurveTo(-r * 1.2, -r * 3.2, r * 1.2, -r * 3.2, r * 1.35, -r * 1.7); p.quadraticCurveTo(0, -r * 2.25, -r * 1.35, -r * 1.7); p.closePath(); B.cel(c, p, ['#FF5D73', '#FFD93D', '#8B5CF6', '#3DDBD9'][i % 4], { dx: -4, dy: -5 }); trait(c, [[-r * 1.3, -r * 1.7], [0, -r * .8], [r * 1.3, -r * 1.7]], '#fff', 3.5); c.globalAlpha = 1; } O.goutte(c, 0, 0, r, { visage: 1, t: t + i, ouv: k > .5 ? .8 : 0 }); }); }
  }, { tr: 'haut', trd: .4 });
  ambi(b3 - .12, 'prairie_vent'); bruit(b3 - .12, 'glisse'); bruit(tch, 'vent', 1); bruit(tch + .3, 'elan', .8);

  // 11. Un million de gouttelettes → une goutte
  const c1 = T.d('c1'), t1m = T.m('c1', 'million');
  S(c1 - .1, (c, u, d, t) => {
    fond(c, ['#0A2A66', '#1453A6', '#2E8FD8']); rayons(c, 540, 800, 20, 'rgba(160,220,255,.08)', -t * .3, 1900); const k = clamp((t - c1 - .3) / (t1m + .35 - c1 - .3)), R = lerp(26, 235, ioS(k)) * (1 + .05 * amorti(t, t1m + .35, 3, 4));
    for (let i = 0; i < 420; i++) { const ph = rnd(i, 1), v = (ph + t * .42) % 1, a = rnd(i, 2) * TAU + t * 1.1 + v * 3, r = lerp(980, R * .7, v ** .8); if (k >= 1 && v < .55) continue; c.globalAlpha = Math.min(1, v * 4) * .9; rond(c, 540 + Math.cos(a) * r, 800 + Math.sin(a) * r, 5 + 8 * rnd(i, 3), i % 3 ? '#8AD8FF' : '#E2F6FF'); } c.globalAlpha = 1; lueur(c, 540, 800, R * 2.4, '#7FD4FF', .6); O.goutte(c, 540, 800, R, { visage: 1, t, ouv: k >= 1 ? .8 : .15 }); titre(c, nombre(10 ** (6 * k)), 540, 430, 172, { c1: '#fff', c2: '#BFE8FF', max: 940, sc: 1 + .1 * puls(t, t1m + .3, .3) }); texte(c, 'gouttelettes', 540, 500, 62, '#FFE27A'); if (k >= 1) titre(c, '= 1 goutte', 540, 1190, 120, { c1: '#FFE95C', c2: '#FFA41F', sc: pop(t, t1m + .38, .35) });
  }, { tr: 'iris', iris: [540, 800], coul: '#8AD8FF', trd: .42 });
  ambi(c1 - .1, 'averse'); bruit(c1 - .1, 'whoosh', .7); bruit(c1 + .2, 'compteur', .8); bruit(t1m + .35, 'goutte', 1.2);

  // 12. La larme : FAUX !
  const tf = T.m('c2', 'ça') + .02;
  S(T.d('c2') - .1, (c, u, d, t) => {
    fond(c, ['#5A2A9C', '#8E4FD6', '#5A2A9C']); c.save(); c.globalCompositeOperation = 'screen'; for (const q of [-1, 1]) { c.fillStyle = B.degrade(c, ['rgba(255,240,190,.5)', 'rgba(255,240,190,0)'], 0, 0, 0, 1300); c.beginPath(); c.moveTo(540 + q * 420, -60); c.lineTo(540 - 330, 1230); c.lineTo(540 + 330, 1230); c.closePath(); c.fill(); } c.restore(); ovale(c, 540, 1190, 340, 74, '#3B1670'); ovale(c, 540, 1168, 340, 74, '#FFD93D'); ovale(c, 540, 1160, 300, 58, '#FFE99A');
    const ap = t > tf; O.goutte(c, 540 + (ap ? 8 * amorti(t, tf, 9, 5) * 3 : 0), 900 + 6 * osc(t, .6), 215 * pop(t, T.d('c2') - .06, .45), { larme: 1, visage: 1, t, col: '#4CC1FA', humeur: ap ? 'peur' : 'zen' }); if (!ap) for (let i = 0; i < 7; i++) B.etoile(c, 540 + Math.cos(i * 2.2) * 350, 760 + Math.sin(i * 1.7) * 330, 30 * Math.abs(osc(t, .8, i * .17)), '#fff', 4, .2); O.tampon(c, 'FAUX !', 540, 830, 220, t, tf);
  }, { tr: 'gauche', trd: .38 });
  ambi(T.d('c2') - .1, 'theatre'); bruit(T.d('c2') - .1, 'glisse'); bruit(tf + .13, 'tampon', 1.1); bruit(tf + .2, 'buzz', .6);

  // 13. La vraie forme… un burger
  const c3 = T.d('c3'), tb4 = T.m('c4', 'pain') - .02;
  S(c3 - .1, (c, u, d, t) => {
    fond(c, ['#1D6FC0', '#4FAEEB', '#A8DDF8']); const ap = t > tb4, pl = ioS(clamp((t - T.m('c3', 'aplatit') + .1) / .9)); if (ap) { fond(c, ['#FF8A3D', '#FFB648']); rayons(c, 540, 800, 18, 'rgba(255,255,255,.22)', t * .5, 1900); } B.vitesse(c, t, { dir: -1, a: ap ? .16 : .4 });
    if (!ap) { const a0 = T.m('c3', 'air'); for (let i = 0; i < 5; i++) { const x = 540 + (i - 2) * 118, q = inv(t, a0 - .1 + i * .05, a0 + .3 + i * .05), y = 1240 - 26 * osc(t, 2, i * .2); if (q > 0) O.fleche(c, [[x, y], [x, y - 60], [x + (i - 2) * 12, y - 150]], q, '#fff', 22, 50); } O.goutte(c, 540 + 5 * Math.sin(t * 40), 800 + 8 * osc(t, 1.3), 250, { larme: .0, pain: pl, visage: 1, t, humeur: pl > .3 ? 'peur' : 'zen', ouv: .3 }); if (t < T.m('c3', 'air') + .1) etiquette(c, 'Selon la NASA', 540, 420, 74, { sc: pop(t, c3, .35) }); }
    else { const k = clamp((t - tb4) / .5); O.burger(c, 540, 850 + 10 * osc(t, 1), 2.35 * (1 + .1 * amorti(t, tb4 + .5, 3, 5)), { t, ass: lerp(.55, 1, k), ouv: .7, r: .04 * osc(t, .9) }); titre(c, 'UN BURGER ?!', 540, 440, 160, { c1: '#fff', c2: '#FFF0B8', sc: pop(t, T.m('c4', 'burger') - .06, .4, elast), rot: -.05, max: 960 }); B.confettis(c, t, tb4 + .3, 540, 800, 60, { cols: ['#5BBE4B', '#F0523D', '#FFF6DC', '#FFD93D'] }); if (t < tb4 + .14) { c.fillStyle = `rgba(255,255,255,${1 - (t - tb4) / .14})`; c.fillRect(-100, -100, W + 200, H + 200); } mascotte(c, { x: 178, y: 1190, s: .68, t, lx: .8, ly: -.7, humeur: 'fou', excl: 1, ouv: .9, v: 'o', g: [-120, -60, 'ouverte'], d: [130, -60, 'ouverte'] }); }
  }, { tr: 'haut', trd: .34 });
  ambi(c3 - .1, 'chute_libre'); bruit(c3 - .1, 'chute', .5); bruit(T.m('c3', 'aplatit'), 'etire', .7); bruit(tb4, 'pop', .5); bruit(tb4 + .85, 'poele', .55);

  // 14. Pluie de burgers et éléphants volants
  const d1 = T.d('d1'), tv = T.m('d2', 'lâchés'), tbg = T.m('d2', 'burgers');
  const pluie = (c, t, t0, n, k = 1) => { for (let i = 0; i < n; i++) { const v = 620 + 300 * rnd(i, 1), p = (t - t0) * v - i / n * 2100; if (p < 0) continue; const y = -180 + (p % 2100), im = sprite('bg', 300, 300, q => O.burger(q, 0, 20, 1, {}), .7), z = 100 + 110 * rnd(i, 4); pose(c, im, 60 + rnd(i, 3) * 960, y, z, z, osc(t, .5, i * .2) * .5, 1, k); } };
  S(d1 - .1, (c, u, d, t) => {
    fond(c, ['#5E79A8', '#93ADD1', '#D5E2F0']); O.collines(c, 1440, { t, cols: ['#8FC77A', '#63B068', '#3B9158'] }); const haut = ioC(clamp((t - tv + .15) / .9)); avec(c, { y: haut * 520 }, () => { nuage(c, 250, 330, .95, { t, base: '#C3CFE6', ombre: '#8596BA' }); nuage(c, 800, 270, 1.1, { t: t + 1, base: '#B5C3DE', ombre: '#788AB2' }); });
    pluie(c, t, tbg - .75, 30);
    if (haut > 0) for (const [x, y, z, sg, v] of [[700, 400, 1.3, 1, .9], [270, 690, 1.5, 1, 1.1], [760, 960, 1.25, -1, 1]]) elephant(c, { x: x + 30 * osc(t, .3, x) + (sg * 26) * (t - tv), y: y - (1 - outB(clamp((t - tv + .1) / .6 * v))) * 900 + 26 * osc(t, .8, x), s: z, t: t + x, vol: 1, sens: sg, trompe: 1, r: -.08 * sg });
    if (haut < .9) avec(c, { y: haut * 900 }, () => { const j = -30 * puls(t, tbg - .1, .25); mascotte(c, { x: 500, y: 1130 + j, s: .92, t, ly: -.8, humeur: t > tbg - .2 ? 'surpris' : 'joie', excl: t > tbg - .2 ? 1 : 0, ombre: 1, ...T.parle(t), d: [112, -6] }); trait(c, [[606, 1130 + j], [606, 760 + j]], '#7a4a2a', 13); avec(c, { x: 606, y: 790 + j, s: 1.5 }, () => { const p = new B.Path2D(); p.moveTo(-170, 6); p.bezierCurveTo(-158, -126, 158, -126, 170, 6); for (let i = 0; i < 4; i++) p.quadraticCurveTo(127 - i * 85, -28, 85 - i * 85, 6); p.closePath(); B.cel(c, p, '#FF5D73', { dx: -6, dy: -9 }); }); });
  }, { tr: 'gauche', trd: .4 });
  ambi(d1 - .1, 'averse'); bruit(d1 - .1, 'glisse'); bruit(d1 + .1, 'pluie', .7); for (let i = 0; i < 6; i++) bruit(tbg - .1 + i * .22, 'ploc', .6); bruit(tv, 'elephant', .8);

  // 15. Appel à l'action, puis on lève les yeux : retour à la première image
  const ct = T.d('cta'), tl = T.m('cta', 'levez') - .1;
  S(ct - .12, (c, u, d, t) => {
    const k = ioC(clamp((t - tl) / (T.duree - tl - .06))); avec(c, { y: 1500 * k }, () => { fond(c, ['#D9F1FF', '#FFF0CF']); O.collines(c, 900, { t }); const p = T.parle(t); mascotte(c, { x: 540, y: 1100, s: 1.15, t, humeur: 'joie', ombre: 1, ly: t > tl - .15 ? -1 : -.1, ...p, d: [140, -70 + 14 * osc(t, 1.6), t > tl - .3 ? 'doigt' : 'ouverte', .1], excl: t > tl - .15 ? 1 : 0 }); O.abonne(c, 540, 560, 1.1, t, ct); });
    if (k > 0) { c.save(); c.translate(0, -1920 * (1 - k)); c.beginPath(); c.rect(-100, -100, W + 200, H + 100); c.clip(); ouverture(c, 0, 1, 0); c.restore(); }
  }, { tr: 'bas', trd: .4 });
  ambi(ct - .12, 'apres_pluie'); ambi(tl + .3, 'prairie'); bruit(ct - .12, 'glisse'); bruit(ct + .75, 'clic', 1); bruit(tl, 'elan', .7);

  return { scenes: s, accent: '#FFD93D', chocs: [[tb, 44, .6], [t100 + .95, 14, .3], [T.m('a4', '500'), 16, .3], [tm, 26, .5], [tf + .14, 24, .35]], sons: son, ysub: t => t > d3 && t < T.d('sig') - .1 ? 1400 : 1375, cache: ['sig'], ambiances: lieux };
}
