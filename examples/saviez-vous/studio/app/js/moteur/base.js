// Outils communs du moteur : dimensions, mouvements, couleurs, hasard reproductible.
export const W = 1080, H = 1920, SOL = 1250;
export const borne = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mele = (a, b, t) => a + (b - a) * t, avance = (t, a, d) => borne((t - a) / d);
export const sort = x => 1 - (1 - x) ** 3, entre = x => x ** 3, doux = x => x * x * (3 - 2 * x), retour = (x, c = 1.9) => 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
export const rebond = x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; };
export const ressort = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.cos(x * 9.5) * Math.exp(-5.2 * x);
export function alea(g) { let a = (g * 2654435761) >>> 0; return (lo = 0, hi = 1) => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return lo + (hi - lo) * (((t ^ t >>> 14) >>> 0) / 4294967296); }; }
export const graine = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export const bruit = (t, g = 1) => { const i = Math.floor(t), f = doux(t - i), v = k => { let h = Math.imul(k + g * 7919, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) / 2147483648 - 1; }; return mele(v(i), v(i + 1), f); };
const memo = new Map();
export function rvb(c) { let v = memo.get(c); if (v) return v; let m; if ((m = /^#(.)(.)(.)$/.exec(c))) v = [1, 2, 3].map(i => parseInt(m[i] + m[i], 16)); else if ((m = /^#(..)(..)(..)/.exec(c))) v = [1, 2, 3].map(i => parseInt(m[i], 16)); else if ((m = /^rgba?\(([^)]+)\)/.exec(c))) v = m[1].split(',').slice(0, 3).map(Number); else v = [128, 128, 128]; memo.set(c, v); return v; }
export const hex = v => '#' + v.map(x => Math.round(borne(x, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const A = rvb(a), B = rvb(b); return hex(A.map((x, i) => mele(x, B[i], t))); };
export const clair = (c, t = .2) => mix(c, '#ffffff', t), fonce = (c, t = .2) => mix(c, '#000000', t), voile = (c, a) => { const v = rvb(c); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };
export const lumi = c => { const v = rvb(c); return (.299 * v[0] + .587 * v[1] + .114 * v[2]) / 255; };
export const gris = (c, t = 1) => { const l = lumi(c) * 255; return hex(rvb(c).map(x => mele(x, l, t))); };
export function tsl(c) { const [r, g, b] = rvb(c).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
export function deTsl(h, s, l) { const c = (1 - Math.abs(2 * l - 1)) * s, q = ((h % 360) + 360) % 360 / 60, x = c * (1 - Math.abs(q % 2 - 1)), m = l - c / 2, v = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(q) % 6]; return hex(v.map(k => (k + m) * 255)); }
// même teinte, plus lumineuse et plus franche : lisible sur fond sombre
export const vive = (c, l = .7) => { const [h, s, k] = tsl(c); return deTsl(h, s < .08 ? s : Math.max(s, .72), Math.max(k, l)); };
export const toile = (w, h) => { const c = typeof OffscreenCanvas === 'function' && toile.hors ? new OffscreenCanvas(Math.ceil(w), Math.ceil(h)) : Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) }); return c; };
export const libere = c => { if (c) { c.width = 1; c.height = 1; } };
export function rond(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
export const cercle = (x, X, Y, r, r2 = r, a = 0) => { x.moveTo(X + r * Math.cos(a), Y + r * Math.sin(a)); x.ellipse(X, Y, r, r2, a, 0, 7); x.closePath(); };
export const poly = (x, P) => { P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); };
// contour souple passant par des points
export function souple(x, P, ferme = true) { const n = P.length, q = i => ferme ? P[(i + n) % n] : P[borne(i, 0, n - 1)]; x.moveTo(P[0][0], P[0][1]); for (let i = 0; i < (ferme ? n : n - 1); i++) { const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } if (ferme) x.closePath(); }
