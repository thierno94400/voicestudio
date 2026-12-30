// Animaux dessinés à la main (vectoriel), animés par t.
import { Path2D, TAU, avec, boite, cel, clamp, degrade, lerp, lisse, osc, ovale, radial, rgba, rond, trait, tube, fonce, clair, mix, createCanvas, courbe } from './base.mjs';
import { oeil, bouche, clin } from './mascotte.mjs';

const cachesprites = new Map();
/** Petit cache d'images pour dessiner des centaines de copies. */
export function sprite(cle, w, h, f, q = 1) { let s = cachesprites.get(cle); if (!s) { s = createCanvas(Math.ceil(w * q), Math.ceil(h * q)); const c = s.getContext('2d'); c.scale(q, q); c.translate(w / 2, h / 2); f(c); cachesprites.set(cle, s); } return s; }
export const pose = (c, im, x, y, w, h, r = 0, sx = 1, a = 1) => { c.save(); if (a < 1) c.globalAlpha *= a; c.translate(x, y); if (r) c.rotate(r); if (sx !== 1) c.scale(sx, 1); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); };

/** Éléphant de profil (~260 px de large à s=1), pieds à y=+95. */
export function elephant(c, { x = 0, y = 0, s = 1, t = 0, vol = 0, marche = 0, sens = 1, coul = '#93A4CC', r = 0, humeur = 1, trompe = 0 }) {
  avec(c, { x, y, r, sx: s * sens, sy: s }, () => {
    const o = fonce(coul, .24), pas = (i) => vol ? .35 * osc(t, 1.6, i * .25) : marche * .38 * osc(t, 1.5, i * .25);
    const patte = (px, i, cc) => avec(c, { x: px, y: 18, r: pas(i) }, () => { const p = new Path2D(); p.roundRect(-21, -10, 42, 88, 15); cel(c, p, cc, { dx: -6, dy: 0 }); for (const q of [-11, 1, 12]) ovale(c, q, 74, 5.5, 4.5, '#EEF1FA'); });
    trait(c, [[-104, -36], [-128, -14 + 8 * osc(t, 1.1)], [-124, 14 + 10 * osc(t, 1.1, .1)]], o, 8); ovale(c, -124, 20 + 10 * osc(t, 1.1, .1), 7, 11, fonce(coul, .45));
    patte(-44, .5, o); patte(66, 0, o);
    const b = lisse([[-108, -12], [-96, -68], [-40, -96], [28, -98], [82, -74], [100, -20], [86, 34], [30, 50], [-50, 50], [-98, 32]]); cel(c, b, coul, { ombre: o, dx: -8, dy: -16 });
    patte(-74, 0, coul); patte(36, .5, coul);
    const l = 1 + trompe * .4, q = i => osc(t, .7, -i * .09) * (6 + i * 3), T = [[150, -56], [176, -34], [186, 2 - trompe * 40], [184 + q(1), 34 - trompe * 96], [192 + q(2), 58 - trompe * 150], [210 + q(2.4), 64 - trompe * 190]];
    const L = courbe(T); cel(c, tube(L, [48, 20]), coul, { ombre: o, dx: -5, dy: -3 });
    const te = new Path2D(); te.ellipse(118, -62, 60, 57, .1, 0, TAU); cel(c, te, coul, { ombre: o, dx: -6, dy: -10 });
    c.strokeStyle = '#fff'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(146, -26); c.quadraticCurveTo(160, -6, 178, -12); c.stroke();
    const batt = vol ? osc(t, 2.4) : .25 * osc(t, .6); avec(c, { x: 84, y: -74, sx: 1 - .16 * batt, r: vol ? -.5 * batt : .1 * batt }, () => { const e = lisse([[22, -44], [-14, -60], [-52, -38], [-62, 8], [-40, 48], [-6, 52], [20, 24]]); cel(c, e, clair(coul, .08), { ombre: o, dx: -7, dy: -7 }); c.save(); c.translate(-14, -2); c.scale(.62, .66); c.fillStyle = '#E9A6BE'; c.fill(e); c.restore(); });
    const cl = clin(t, x * .01); oeil(c, 136, -72, 8.5, 11, { ferme: cl }); c.globalAlpha *= .5; ovale(c, 122, -46, 11, 7, '#ff8fa3'); c.globalAlpha *= 2; c.strokeStyle = '#2b1645'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(132, -36); c.quadraticCurveTo(140, -36 + 9 * humeur, 150, -40); c.stroke();
  });
}

/** Mammouth : même famille, laine + grandes défenses. */
export function mammouth(c, { x = 0, y = 0, s = 1, t = 0, sens = 1, coul = '#9A5B34', marche = 0, trompe = 0 }) {
  avec(c, { x, y, sx: s * sens, sy: s }, () => {
    const o = fonce(coul, .3), h = clair(coul, .16), pas = i => marche * .3 * osc(t, 1.2, i * .25);
    const patte = (px, i, cc) => avec(c, { x: px, y: 20, r: pas(i) }, () => { const p = new Path2D(); p.roundRect(-26, -10, 52, 92, 16); cel(c, p, cc, { dx: -7, dy: 0 }); for (const q of [-13, 2, 15]) ovale(c, q, 78, 6, 5, '#EADBC8'); });
    patte(-46, .5, o); patte(70, 0, o);
    const poils = (y0, a, n, l, cc) => { const q = new Path2D(); q.moveTo(-a, y0 - 44); q.lineTo(-a, y0); for (let i = 0; i < n; i++) { const x0 = lerp(-a, a, i / n), x1 = lerp(-a, a, (i + 1) / n), sw = 4 * osc(t, .6, i * .13); q.quadraticCurveTo(x0 + 2 + sw, y0 + l, (x0 + x1) / 2 + sw, y0 + l * (i % 2 ? 1 : .8)); q.quadraticCurveTo(x1 - 2 + sw, y0 + l * .7, x1, y0); } q.lineTo(a, y0 - 44); q.closePath(); c.fillStyle = cc; c.fill(q); };
    const b = lisse([[-122, 0], [-118, -60], [-70, -108], [0, -122], [60, -112], [104, -60], [108, 10], [70, 44], [-60, 46], [-112, 34]]); poils(44, 106, 10, 40, o); cel(c, b, coul, { ombre: o, dx: -8, dy: -16 }); patte(-78, 0, coul); patte(38, .5, coul); poils(30, 100, 9, 34, coul);
    const T = [[158, -60], [182, -30], [188, 6 - trompe * 40], [182, 40 - trompe * 100], [192, 66 - trompe * 160], [212, 70 - trompe * 200]].map(([a, d], i) => [a + (i > 2 ? 6 * osc(t, .6, -i * .1) : 0), d]), L = courbe(T); cel(c, tube(L, [54, 22]), coul, { ombre: o, dx: -5, dy: -3 });
    const te = lisse([[74, -40], [70, -100], [96, -148], [132, -158], [164, -128], [178, -76], [160, -30], [110, -18]]); cel(c, te, coul, { ombre: o, dx: -6, dy: -12 });
    { const f = lisse([[86, -128], [92, -168 + 3 * osc(t, .7)], [118, -186], [146, -176 + 3 * osc(t, .7, .2)], [160, -146], [146, -126], [132, -140], [120, -122], [106, -138]]); cel(c, f, h, { ombre: fonce(coul, .1), dx: -4, dy: -7 }); }
    for (const [dx, dy, cc] of [[13, -3, '#D8C7AC'], [0, 0, '#FFF6E4']]) { const D = courbe([[140, -42], [156, 0], [196, 26], [240, 12], [256, -34], [240, -70]].map(([p, q]) => [p + dx, q + dy]), 7); c.fillStyle = cc; c.fill(tube(D, [22, 6])); }
    avec(c, { x: 92, y: -86, r: .08 * osc(t, .6) }, () => { const e = lisse([[14, -24], [-12, -32], [-34, -14], [-34, 16], [-14, 32], [10, 18]]); cel(c, e, h, { ombre: o, dx: -5, dy: -5 }); });
    oeil(c, 142, -92, 8.5, 11, { ferme: clin(t, 3) }); c.strokeStyle = '#2b1645'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(130, -52); c.quadraticCurveTo(140, -42, 152, -52); c.stroke();
  });
}

/** T-rex de profil, pieds à y=+190 ; tel(c) est dessiné dans sa petite main. */
export function trex(c, { x = 0, y = 0, s = 1, t = 0, sens = 1, coul = '#4FB477', ouv = 0, marche = 0, tel, lunettes, humeur = 1, r = 0 }) {
  avec(c, { x, y, sx: s * sens, sy: s, r }, () => {
    const o = fonce(coul, .27), v = clair(coul, .42), b = 4 * osc(t, .8);
    const Q = [[-70, 30], [-130, 44], [-190, 34 + 10 * osc(t, .5)], [-244, 6 + 22 * osc(t, .5, -.1)], [-286, -34 + 34 * osc(t, .5, -.2)]], L = courbe(Q);
    const jambe = (px, i, cc) => { const a = marche * .45 * osc(t, 1.4, i); avec(c, { x: px, y: 60, r: a }, () => { const p = lisse([[-46, -34], [6, -52], [44, -22], [36, 30], [14, 58], [-24, 40]]); cel(c, p, cc, { ombre: o, dx: -8, dy: -8 }); const q = new Path2D(); q.roundRect(-14, 34, 36, 84, 15); cel(c, q, cc, { ombre: o, dx: -7, dy: 0 }); const f = lisse([[-20, 106], [10, 100], [58, 114], [60, 132], [-16, 132]]); cel(c, f, cc, { ombre: o, dx: -4, dy: -5 }); for (const g of [30, 44, 57]) ovale(c, g, 128, 6, 5, '#fff'); }); };
    jambe(24, .5, o); cel(c, tube(L, [112, 14]), coul, { ombre: o, dx: -4, dy: -16 });
    const co = lisse([[-104, 20], [-70, -40], [0, -92 + b], [58, -150 + b], [104, -140 + b], [112, -70], [96, 10], [54, 74], [-20, 96], [-84, 72]]); cel(c, co, coul, { ombre: o, dx: -10, dy: -14 }); c.save(); c.clip(co); c.fillStyle = v; c.fill(lisse([[120, -90], [70, -60], [56, 0], [30, 60], [-20, 100], [60, 120], [140, 20]])); c.restore();
    jambe(-26, 0, coul);
    avec(c, { x: 92, y: -176 + b, r: .03 * osc(t, .7) }, () => {
      const g = ouv * 34, m = lisse([[-34, 24], [30, 30 + g * .5], [118, 32 + g], [150, 26 + g * 1.1], [146, 48 + g * 1.1], [60, 66 + g * .8], [-24, 58]]); cel(c, m, coul, { ombre: o, dx: -4, dy: -8 }); if (ouv > .05) { c.fillStyle = '#7a1f3a'; c.beginPath(); c.moveTo(6, 22); c.lineTo(140, 24); c.lineTo(140, 30 + g); c.lineTo(20, 34 + g * .5); c.closePath(); c.fill(); }
      const h = lisse([[-58, 20], [-60, -40], [-20, -76], [40, -74], [92, -50], [152, -38], [170, -8], [154, 26], [60, 32], [-20, 40]]); cel(c, h, coul, { ombre: o, dx: -7, dy: -12 });
      c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(48 + i * 18, 27); c.lineTo(66 + i * 18, 27); c.lineTo(57 + i * 18, 42); c.closePath(); c.fill(); }
      ovale(c, 146, -18, 5, 7, o); rond(c, 26, -34, 21, '#fff'); oeil(c, 30, -34, 11, 14, { ferme: clin(t, 5) }); c.strokeStyle = o; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(4, -62 + 5 * humeur); c.lineTo(48, -58 - 6 * humeur); c.stroke();
      if (lunettes) { c.strokeStyle = '#2b1645'; c.lineWidth = 7; c.beginPath(); c.arc(28, -34, 27, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(55, -34); c.lineTo(86, -30); c.moveTo(1, -36); c.lineTo(-46, -46); c.stroke(); }
    });
    avec(c, { x: 92, y: -52, r: .12 * osc(t, 1.1) + (tel ? -.32 : 0) }, () => { if (tel) avec(c, { x: 62, y: 4 }, tel); const p = tube([[0, 0], [26, 12], [50, 4]], [26, 17]); cel(c, p, coul, { ombre: o, dx: -3, dy: -4 }); for (const a of [-6, 5]) ovale(c, 58, 2 + a, 7, 4.5, '#fff'); });
    for (let i = 0; i < 7; i++) { const k = i / 6, px = lerp(-150, 44, k), py = lerp(-14, -138 + b, k ** 1.5); avec(c, { x: px, y: py, r: -.55 }, () => { c.fillStyle = mix(coul, '#F6A93B', .85); c.beginPath(); c.moveTo(-13, 9); c.lineTo(0, -19); c.lineTo(13, 9); c.closePath(); c.fill(); }); }
  });
}

/** Stégosaure, pieds à y=+120. */
export function stego(c, { x = 0, y = 0, s = 1, t = 0, sens = 1, coul = '#6C8AE4', marche = 0 }) {
  avec(c, { x, y, sx: s * sens, sy: s }, () => {
    const o = fonce(coul, .27), pq = '#FF9D5C', pas = i => marche * .35 * osc(t, 1.2, i);
    const patte = (px, i, cc, l = 78) => avec(c, { x: px, y: 34, r: pas(i) }, () => { const p = new Path2D(); p.roundRect(-22, -14, 46, l + 14, 16); cel(c, p, cc, { ombre: o, dx: -7, dy: 0 }); for (const q of [-9, 5, 17]) ovale(c, q, l - 4, 6, 5, '#EEF1FA'); });
    patte(-52, .5, o); patte(88, 0, o);
    const Q = [[-120, 10], [-176, 18], [-232, 4 + 12 * osc(t, .5)], [-286, -26 + 26 * osc(t, .5, -.1)]], L = courbe(Q);
    for (const [k, a] of [[.95, -.6], [.86, -.2]]) { const p = L[Math.floor(k * (L.length - 1))]; for (const g of [1, -1]) avec(c, { x: p[0], y: p[1], r: a * g - .5 }, () => { c.fillStyle = '#FFF3DC'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(0, -52); c.lineTo(8, 0); c.closePath(); c.fill(); }); }
    const D0 = courbe([[-236, 0 + 10 * osc(t, .5)], [-176, -22], [-128, -46], [-46, -108], [34, -110], [104, -62], [140, -14]], 12), dos = k => D0[Math.round(clamp(k) * (D0.length - 1))];
    for (const [dec, cc, m] of [[.055, fonce(pq, .22), .92], [0, pq, 1]]) for (let i = 0; i < 9; i++) { const k = (i + .5) / 9 + dec, p = dos(k - .01), q = dos(k + .03), h = (30 + 62 * Math.sin(Math.PI * clamp(k)) ** 1.4) * m; avec(c, { x: p[0], y: p[1] + 8, r: Math.atan2(q[1] - p[1], q[0] - p[0]) + .03 * osc(t, .7, i * .1) }, () => { const f = new Path2D(); f.moveTo(0, -h); f.lineTo(h * .42, -h * .42); f.lineTo(h * .24, 10); f.lineTo(-h * .24, 10); f.lineTo(-h * .42, -h * .42); f.closePath(); c.lineJoin = 'round'; c.strokeStyle = cc; c.lineWidth = 9; c.stroke(f); c.fillStyle = cc; c.fill(f); }); }
    cel(c, tube(L, [84, 12]), coul, { ombre: o, dx: -3, dy: -14 });
    const b = lisse([[-150, 26], [-120, -52], [-46, -112], [34, -112], [104, -62], [146, 2], [120, 50], [30, 64], [-90, 60]]); cel(c, b, coul, { ombre: o, dx: -8, dy: -18 }); c.fillStyle = rgba(clair(coul, .4), .5); for (const [a, d, r] of [[-60, -40, 13], [-20, -66, 10], [22, -34, 14], [62, -58, 9], [-96, -6, 9]]) { c.beginPath(); c.arc(a, d, r, 0, TAU); c.fill(); }
    patte(-88, 0, coul); patte(56, .5, coul, 72);
    avec(c, { x: 138, y: 14, r: .06 * osc(t, .5) }, () => { cel(c, tube([[-26, -10], [20, 2], [54, 14]], [66, 44]), coul, { ombre: o, dx: -3, dy: -8 }); const h = lisse([[30, -16], [66, -22], [108, -4], [124, 18], [104, 36], [56, 40], [30, 24]]); cel(c, h, coul, { ombre: o, dx: -5, dy: -9 }); oeil(c, 74, 4, 8, 10.5, { ferme: clin(t, 8) }); ovale(c, 112, 12, 3, 4, o); c.strokeStyle = '#2b1645'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(80, 26); c.quadraticCurveTo(94, 32, 108, 24); c.stroke(); });
  });
}

/** Trajectoire de chaque bras (0..7) selon la pose. */
export const poses = t => { const cote = i => i % 2 ? 1 : -1, rg = i => i >> 1, P = {
    repos: i => { const q = cote(i), k = rg(i), w = osc(t, .45, i * .17), z = osc(t, .45, i * .17 - .18); return [[q * (12 + k * 20), 34 - k * 5], [q * (30 + k * 46), 108 + (3 - k) * 10], [q * (54 + k * 76), 170 - k * 8 + 7 * w], [q * (96 + k * 82), 186 - k * 17 + 12 * w], [q * (124 + k * 78 + 5 * z), 156 - k * 24 + 18 * z], [q * (110 + k * 72 + 8 * z), 128 - k * 26 + 16 * z]]; },
    nage: i => { const q = cote(i), k = rg(i), ou = .55 + .45 * osc(t, 1.15, -.1), L = []; for (let j = 0; j < 6; j++) L.push([q * (12 + k * 17) * (1 + j * .16 * ou) + (4 + j * 5) * osc(t, 1.15, -j * .13 + k * .08), 34 + j * (62 - k * 5) * (1.08 - .16 * ou)]); return L; },
    haut: i => { const q = cote(i), k = rg(i), w = osc(t, 1.1, i * .13); return k < 1 ? P.repos(i) : [[q * (16 + k * 24), 30], [q * (70 + k * 40), 66 - k * 8], [q * (130 + k * 34), 26 - k * 38], [q * (152 + k * 24 + 10 * w), -46 - k * 46], [q * (140 + k * 14 + 18 * w), -112 - k * 44], [q * (116 + k * 12 + 22 * w), -142 - k * 40]]; },
    marche: i => { const q = cote(i), k = rg(i), a = osc(t, 1.35, i % 2 ? .5 : 0), le = Math.max(0, osc(t, 1.35, (i % 2 ? .5 : 0) + .25)); if (k === 0) return [[q * 26, 40], [q * 30 + a * 22, 96], [q * 26 + a * 48, 150 - le * 18], [q * 26 + a * 66, 206 - le * 34], [q * 26 + a * 72 + 6, 214 - le * 34]]; const w = osc(t, 1.35, i * .1); return k === 1 ? [[q * 52, 34], [q * 116, 60], [q * 142, 22 + 6 * w], [q * 104, -2 + 6 * w], [q * 78, 12]] : [[q * (30 + k * 20), 30], [q * (100 + k * 24), 78 - k * 14], [q * (160 + k * 20), 50 - k * 40 + 10 * w], [q * (184 + k * 18), 4 - k * 44 + 18 * w], [q * (166 + k * 16), -26 - k * 40 + 20 * w]]; },
  }; return P; };
/** Pieuvre ; pose : repos | nage | marche | haut. Tête ~260 px de large, bras jusqu'à y≈+190. */
export function pieuvre(c, o) {
  const { x = 540, y = 800, s = 1, t = 0, coul = '#FF6B5E', humeur = 'joie', ouv = 0, v = 'a', pose = 'repos', lx = 0, ly = 0, r = 0, sx = 1, sy = 1, sil, motif, bras, acc, dessous, chaussures, tete = 1 } = o;
  const om = sil ? sil : fonce(coul, .26), base = sil || coul, cl = clair(base, sil ? 0 : .42), cote = i => i % 2 ? 1 : -1, rg = i => i >> 1;
  const P = poses(t);
  avec(c, { x, y, r, sx: s * sx, sy: s * sy }, () => {
    const D = i => { const L = courbe((bras && bras(i, t)) || P[pose](i), 7), av = i % 4 < 2, cc = av ? base : fonce(base, sil ? 0 : .13), n = L.length; cel(c, tube(L, k => lerp(48, 11, k ** .8)), cc, { ombre: sil || fonce(cc, .24), dx: -4, dy: -6 }); if (!sil) for (let j = 5; j < n - 2; j += 3) { const a = L[j - 1], b = L[j + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = lerp(48, 11, (j / (n - 1)) ** .8), q = -cote(i) * (pose === 'nage' ? -1 : 1); const X = L[j][0] + (b[1] - a[1]) / d * w * .24 * q, Y = L[j][1] - (b[0] - a[0]) / d * w * .24 * q; rond(c, X, Y, w * .17, clair(cc, .5)); rond(c, X, Y, w * .08, fonce(cc, .1)); } if (chaussures && i < 2) { const e = L[n - 1]; avec(c, { x: e[0] + 10, y: e[1] + 4 }, () => { const p = new Path2D(); p.moveTo(-26, -20); p.lineTo(4, -22); p.quadraticCurveTo(14, -4, 40, 0); p.quadraticCurveTo(48, 12, 40, 18); p.lineTo(-26, 18); p.closePath(); c.fillStyle = '#fff'; c.fill(p); c.fillStyle = '#FFD23F'; c.fillRect(-26, 10, 68, 9); trait(c, [[-8, -12], [6, -14]], '#2B7BE4', 5); trait(c, [[-4, -2], [14, -5]], '#2B7BE4', 5); }); } };
    for (const i of [6, 7, 2, 3, 4, 5, 0, 1]) D(i);
    if (dessous) dessous(c);
    const b = 1 + .02 * osc(t, .5); avec(c, { sx: (2 - b) * tete, sy: b * tete }, () => {
      const h = lisse([[0, -206], [84, -186], [134, -110], [122, -34], [92, 34], [50, 64], [0, 70], [-50, 64], [-92, 34], [-122, -34], [-134, -110], [-84, -186]]); cel(c, h, base, { ombre: om, dx: -12, dy: -15 });
      if (!sil) { c.save(); c.clip(h); if (motif) motif(c); c.globalAlpha *= .75; ovale(c, -62, -148, 34, 17, '#fff', -.6); c.globalAlpha *= .55; for (const [a, d, q] of [[60, -140, 17], [88, -104, 11], [34, -168, 9], [-98, -92, 10]]) rond(c, a, d, q, clair(base, .35)); c.restore(); }
      if (sil !== undefined && o.yeux === undefined) return;
      const M = humeur, k = M === 'surpris' ? 1.18 : 1; for (const q of [-1, 1]) { if (M === 'effort') { c.strokeStyle = '#3a1030'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(q * 62, -28); c.lineTo(q * 32, -12); c.lineTo(q * 62, 4); c.stroke(); continue; } if (M === 'dort') { oeil(c, q * 46, -14, 22, 24, { ferme: 1 }); continue; } const cf = clin(t, 7); if (cf > .85) { oeil(c, q * 46, -14, 22, 24, { ferme: 1, coul: sil ? '#fff' : undefined }); continue; } ovale(c, q * 46, -14, 33 * k, 37 * k * (1 - cf), '#fff'); oeil(c, q * 46 + lx * 11, -12 + ly * 12, 19 * (M === 'surpris' ? .7 : 1), 23 * (M === 'surpris' ? .7 : 1), { ferme: cf }); if (M === 'malin' || M === 'blase') { c.fillStyle = base; c.beginPath(); c.moveTo(q * 46 - 40, -56); c.lineTo(q * 46 + 40, -56); c.lineTo(q * 46 + 40, M === 'malin' ? -18 - q * -q * 0 - (q > 0 ? 10 : 0) : -16); c.lineTo(q * 46 - 40, M === 'malin' ? -18 - (q < 0 ? 10 : 0) : -16); c.closePath(); c.fill(); trait(c, [[q * 46 - 36, M === 'malin' && q < 0 ? -27 : -17], [q * 46 + 36, M === 'malin' && q > 0 ? -27 : -17]], om, 6); } }
      c.save(); c.globalAlpha *= .45; ovale(c, -84, 22, 17, 10, '#ff3d6e'); ovale(c, 84, 22, 17, 10, '#ff3d6e'); c.restore(); bouche(c, 0, 30, 40, ouv, { v, sourire: M === 'surpris' || M === 'effort' ? -1 : 1, ep: 7 });
    });
    if (acc) acc(c);
  });
}
