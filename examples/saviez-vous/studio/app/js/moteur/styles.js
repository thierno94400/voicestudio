// Les styles graphiques. Tout le dessin passe par un « Pinceau » : c'est lui qui décide du trait, du remplissage, de l'ombre et de la matière.
import { W, H, borne, mix, clair, fonce, voile, lumi, gris, rvb, hex, alea, toile, libere } from './base.js';

export const STYLES = {
  plat: { nom: '2D épurée', mot: 'Formes nettes, sans contour', police: 'Sora', graisse: 800, sousTitre: 'pastille', transition: 'glisse', ips: 0 },
  dessin: { nom: 'Dessin animé', mot: 'Contours ronds, couleurs vives', police: 'Fredoka', graisse: 700, contour: 7, encre: '#2b2433', sousTitre: 'contour', transition: 'cercle', ips: 0 },
  papier: { nom: 'Papier découpé', mot: 'Feuilles superposées, image par image', police: 'Fredoka', graisse: 700, ombre: [7, 11, .26], grain: 'papier', sousTitre: 'pastille', transition: 'page', ips: 12 },
  ombres: { nom: 'Ombres chinoises', mot: 'Silhouettes sur ciel coloré', police: 'Sora', graisse: 800, silhouette: 1, sousTitre: 'halo', transition: 'fondu', ips: 0 },
  craie: { nom: 'Craie', mot: 'Traits blancs au tableau', police: 'Caveat Brush', graisse: 400, corps: 1.16, trait: 6, encre: '#f4f1e6', feuille: '#24352f', grain: 'craie', sousTitre: 'nu', transition: 'efface', ips: 8 },
  croquis: { nom: 'Croquis', mot: 'Crayon et taches de couleur', police: 'Caveat Brush', graisse: 400, corps: 1.16, trait: 5, encre: '#2d2f36', feuille: '#fbfaf6', decale: [9, 7], grain: 'papier', sousTitre: 'surligne', transition: 'page', ips: 8 },
  bd: { nom: 'Bande dessinée', mot: 'Encre épaisse et trames', police: 'Bangers', graisse: 400, contour: 10, encre: '#111114', trame: 1, sousTitre: 'bulle', transition: 'eclat', ips: 0 },
  pixel: { nom: 'Rétro pixel', mot: 'Jeu vidéo des années 90', police: 'Jersey 10', graisse: 400, corps: 1.22, pixels: 6, sousTitre: 'boite', transition: 'mosaique', ips: 12 },
  plan: { nom: 'Plan technique', mot: 'Lignes blanches sur bleu', police: 'Recursive', graisse: 700, trait: 4, encre: '#eaf3ff', feuille: '#1d4f8f', grille: 1, sousTitre: 'nu', transition: 'efface', ips: 0 },
  pate: { nom: 'Pâte à modeler', mot: 'Volumes doux, image par image', police: 'Fredoka', graisse: 700, volume: 1, ombre: [5, 12, .22], grain: 'pate', sousTitre: 'contour', transition: 'cercle', ips: 12 },
};

const motifs = new Map();
function motif(nom, fait) { let m = motifs.get(nom); if (!m) motifs.set(nom, m = fait()); return m; }
const bruitImage = (n, f) => { const c = toile(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), r = alea(11); for (let i = 0; i < n * n; i++) { const v = f(r, i % n, i / n | 0); d.data.set(v, i * 4); } x.putImageData(d, 0, 0); return c; };
export const trameDe = (couleur, a = .2, pas = 15, r = 4.4) => motif(`t${couleur}${a}${pas}`, () => { const c = toile(pas * 2, pas * 2), x = c.getContext('2d'); x.fillStyle = voile(couleur, a); for (const [i, j] of [[.5, .5], [1.5, 1.5]]) { x.beginPath(); x.arc(i * pas, j * pas, r, 0, 7); x.fill(); } return c; });

export class Pinceau {
  constructor(nom) { this.nom = STYLES[nom] ? nom : 'plat'; this.s = STYLES[this.nom]; this.prof = 0; this.t = 0; this.amb = null; this.fond = '#101418'; }
  sur(x) { this.x = x; return this; }
  temps(t) { const f = this.s.ips; this.t = f ? Math.floor(t * f + 1e-6) / f : t; this.pas = Math.floor(t * (f || 12) + 1e-6); return this.t; }
  // couleur d'une forme selon le style, la lumière de la scène et la profondeur (0 = devant, 1 = au loin)
  col(c, o = {}) {
    if (this.uni) return this.uni;
    if (o.emis) return this.s.silhouette && !o.vrai ? mix(c, '#ffffff', .1) : c;
    if (this.s.silhouette) { const p = o.prof ?? this.prof; return mix(this.sombre ?? '#14131d', this.lointain ?? '#8a6f86', borne(p) * .82); }
    return this.amb && !o.franc ? this.amb(c) : c;
  }
  forme(ch, c, o = {}) {
    const x = this.x, s = this.s, k = this.col(c, o);
    if (s.trait) return this.croque(ch, c, o);
    if (s.ombre && !o.plate) { x.save(); x.translate(s.ombre[0], s.ombre[1]); x.fillStyle = `rgba(20,14,28,${s.ombre[2] * (o.ombre ?? 1)})`; if (this.fin) { x.shadowColor = `rgba(20,14,28,${s.ombre[2]})`; x.shadowBlur = 14 * this.fin; } x.beginPath(); ch(x); x.fill(); x.restore(); }
    x.beginPath(); ch(x); x.fillStyle = k; x.fill();
    if (s.volume && !o.plate) this.modele(ch, k, o);
    if (s.trame && !o.plate && lumi(k) > .12) { x.save(); x.clip(); x.fillStyle = x.createPattern(trameDe('#000000', .16), 'repeat'); x.beginPath(); const b = o.boite; if (b) x.rect(b[0], b[1] + b[3] * .5, b[2], b[3]); else x.rect(-4000, -4000, 8000, 8000); if (b) x.fill(); x.restore(); }
    if (s.contour && !o.nu) { x.beginPath(); ch(x); x.lineWidth = (o.ep ?? 1) * s.contour * (this.finesse ?? 1); x.strokeStyle = this.prof > .3 ? mix(this.amb ? this.amb(s.encre) : s.encre, k, .35) : s.encre; x.lineJoin = x.lineCap = 'round'; x.stroke(); }
    if (s.silhouette && o.jour) { x.beginPath(); ch(x); x.lineWidth = 3; x.strokeStyle = mix(k, this.lointain ?? '#8a6f86', .5); x.stroke(); }
  }
  // volumes de pâte : une lumière en haut à gauche, un creux en bas à droite, dans la forme seulement
  modele(ch, k, o) { const x = this.x, e = (o.ep ?? 1) * 26; x.save(); x.beginPath(); ch(x); x.clip(); x.lineJoin = 'round'; for (const [dx, dy, c, a, w] of [[-7, -9, fonce(k, .4), .2, e], [-3, -4, fonce(k, .35), .16, e * .5], [8, 10, clair(k, .6), .22, e], [4, 5, clair(k, .7), .2, e * .45]]) { x.save(); x.translate(dx * (o.ep ?? 1), dy * (o.ep ?? 1)); x.beginPath(); ch(x); x.lineWidth = w; x.strokeStyle = voile(c, a); x.stroke(); x.restore(); } x.restore(); }
  // dessin au trait : on cache ce qui est derrière avec la couleur de la feuille, puis on trace deux fois, légèrement décalé
  croque(ch, c, o) {
    if (this.uni) c = this.uni; const x = this.x, s = this.s, p = o.prof ?? this.prof, f = this.fond, r = alea(1 + (this.pas % 3) * 17 + (this.n = (this.n || 0) + 1) % 97), a = borne(1 - p * .62, .3, 1), tr = (o.ep ?? 1) * s.trait * (this.finesse ?? 1), sec = o.franc || lumi(c) > .04;
    x.beginPath(); ch(x); x.fillStyle = f; x.fill();
    if (s.decale) { x.save(); x.beginPath(); ch(x); x.clip(); x.translate(s.decale[0], s.decale[1]); x.beginPath(); ch(x); x.fillStyle = voile(this.amb ? this.amb(c) : c, .82 * (1 - p * .45)); x.fill(); x.restore(); }
    else if (this.nom === 'craie' && sec) { x.save(); x.beginPath(); ch(x); x.clip(); x.fillStyle = voile(mix(c, '#ffffff', o.emis ? .1 : .25), (o.emis ? .72 : .30) * a); x.fill(); x.restore(); }
    else if (this.nom === 'plan') { x.beginPath(); ch(x); x.fillStyle = voile('#ffffff', .05 + .05 * lumi(c)); x.fill(); }
    if (o.nu) return;
    x.lineJoin = x.lineCap = 'round'; const e = this.nom === 'plan' ? mix(f, s.encre, a) : this.nom === 'craie' ? mix(f, mix(c, '#ffffff', lumi(c) > .5 || !o.franc ? .72 : .55), a) : mix(f, s.encre, a);
    for (let i = 0; i < (s.ips ? 2 : 1); i++) { x.save(); if (s.ips) x.translate(r(-1.6, 1.6), r(-1.6, 1.6)); x.beginPath(); ch(x); x.lineWidth = tr * (i ? .55 : 1); x.strokeStyle = e; x.stroke(); x.restore(); }
  }
  ligne(ch, c, ep, o = {}) {
    const x = this.x, s = this.s; x.save(); x.lineCap = o.bout ?? 'round'; x.lineJoin = 'round';
    if (s.trait) { x.beginPath(); ch(x); x.lineWidth = Math.max(s.trait * .8, Math.min(ep, s.trait * 1.3)); x.strokeStyle = mix(this.fond, this.nom === 'craie' ? mix(c, '#ffffff', .6) : s.encre, borne(1 - (o.prof ?? this.prof) * .62, .3, 1)); x.stroke(); x.restore(); return; }
    if (s.ombre && !o.plate) { x.save(); x.translate(s.ombre[0], s.ombre[1]); x.beginPath(); ch(x); x.lineWidth = ep; x.strokeStyle = `rgba(20,14,28,${s.ombre[2]})`; x.stroke(); x.restore(); }
    if (s.contour && !o.nu) { x.beginPath(); ch(x); x.lineWidth = ep + s.contour * 2 * (this.finesse ?? 1); x.strokeStyle = s.encre; x.stroke(); }
    x.beginPath(); ch(x); x.lineWidth = ep; x.strokeStyle = this.col(c, o); x.stroke(); x.restore();
  }
  // un membre (bras, jambe) : épais, articulé, avec contour continu
  membre(P, ep, c, o = {}) {
    const x = this.x, s = this.s, ch = x => { x.moveTo(P[0][0], P[0][1]); if (P.length === 3) { const [a, b, d] = P, u = .72; x.lineTo(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u); x.quadraticCurveTo(b[0], b[1], b[0] + (d[0] - b[0]) * (1 - u), b[1] + (d[1] - b[1]) * (1 - u)); x.lineTo(d[0], d[1]); } else for (const p of P.slice(1)) x.lineTo(p[0], p[1]); };
    x.save(); x.lineCap = o.bout ?? 'round'; x.lineJoin = 'round'; const trace = (w, k) => { x.beginPath(); ch(x); x.lineWidth = w; x.strokeStyle = k; x.stroke(); };
    if (s.trait) { const e = this.nom === 'craie' ? mix(c, '#ffffff', .7) : s.encre, tr = s.trait * (this.finesse ?? 1); trace(ep + tr, e); trace(ep - tr, this.fond); if (s.decale) { x.translate(3, 2); trace(ep - tr * 1.6, voile(c, .82)); } else trace(ep - tr, voile(this.nom === 'plan' ? '#ffffff' : c, this.nom === 'plan' ? .08 : .3)); x.restore(); return; }
    if (s.ombre) { x.save(); x.translate(s.ombre[0] * .8, s.ombre[1] * .8); trace(ep, `rgba(20,14,28,${s.ombre[2]})`); x.restore(); }
    if (s.contour) trace(ep + s.contour * 2 * (this.finesse ?? 1), s.encre);
    const k = this.col(c, o); if (s.silhouette && o.jour !== 0) trace(ep + 5, mix(k, this.lointain ?? '#8a6f86', .5)); trace(ep, k);
    if (s.volume) { x.save(); x.translate(-ep * .14, -ep * .17); trace(ep * .34, voile(clair(k, .6), .32)); x.restore(); }
    x.restore();
  }
  // matière posée sur toute l'image à la fin
  finition(x, t, e = 1) {
    const s = this.s, k = Math.floor(t * 8); if (!s.grain && !s.grille) return; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); const w = x.canvas.width, h = x.canvas.height;
    if (s.grain === 'papier') { const m = motif('papier', () => bruitImage(256, r => { const v = r() < .5 ? 0 : 255; return [v, v, v, r(0, 15)]; })); x.fillStyle = x.createPattern(m, 'repeat'); x.translate((k * 61) % 256, (k * 97) % 256); x.fillRect(-256, -256, w + 512, h + 512); }
    else if (s.grain === 'pate') { const m = motif('pate', () => bruitImage(200, r => { const v = r() < .5 ? 0 : 255; return [v, v, v, r(0, 11)]; })); x.fillStyle = x.createPattern(m, 'repeat'); x.fillRect(0, 0, w, h); }
    else if (s.grain === 'craie') { const f = rvb(this.fond), m = motif('craie' + this.fond, () => bruitImage(256, r => [f[0], f[1], f[2], r() < .34 ? r(60, 200) : 0])); x.fillStyle = x.createPattern(m, 'repeat'); x.translate((k * 83) % 256, (k * 41) % 256); x.globalAlpha = .62; x.fillRect(-256, -256, w + 512, h + 512); }
    x.restore();
  }
}

// ——— Images (dessins, photos) mises au style ———
export function habille(src, P, taille, o = {}) {
  if (o.uni) { const c = toile(src.width, src.height), y = c.getContext('2d'); y.drawImage(src, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = o.uni; y.fillRect(0, 0, c.width, c.height); src = c; }
  const s = P.s, m = Math.ceil(taille * .14) + 14, T = Math.ceil(taille) + m * 2, c = toile(T, T), x = c.getContext('2d'), l = src.width, h = src.height, k = taille / Math.max(l, h), w = l * k, z = h * k, X = (T - w) / 2, Y = (T - z) / 2, pose = (y, dx = 0, dy = 0) => y.drawImage(src, X + dx, Y + dy, w, z);
  const teinte = (couleur, a = 1) => { const d = toile(T, T), y = d.getContext('2d'); pose(y); y.globalCompositeOperation = 'source-in'; y.fillStyle = voile(couleur, a); y.fillRect(0, 0, T, T); return d; };
  const grossit = (im, r, n = 16) => { for (let i = 0; i < n; i++) x.drawImage(im, r * Math.cos(i / n * 6.283), r * Math.sin(i / n * 6.283)); };
  const e = P.echelle ?? 1;
  if (s.trait) {
    const f = teinte(P.fond), enc = P.nom === 'craie' ? null : s.encre; x.drawImage(f, 0, 0); if (s.decale) { x.save(); x.globalAlpha = .85; pose(x, s.decale[0] * .6 * e, s.decale[1] * .6 * e); x.restore(); const g = toile(T, T), y = g.getContext('2d'); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'destination-in'; const u = teinte('#000000'); y.drawImage(u, 0, 0); y.drawImage(u, 0, 0); x.clearRect(0, 0, T, T); x.drawImage(g, 0, 0); libere(g); libere(u); }
    else { x.save(); x.globalAlpha = P.nom === 'craie' ? .36 : .1; pose(x); x.restore(); }
    x.drawImage(traits(src, T, X, Y, w, z, enc, Math.max(1.6, s.trait * .85 * e)), 0, 0); libere(f);
  } else if (s.silhouette) { const k = o.uni ?? P.sombre ?? '#14131d'; x.drawImage(teinte(k), 0, 0); x.globalAlpha = .2; pose(x); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 1; x.fillStyle = voile(k, .35); x.fillRect(0, 0, T, T); }
  else {
    if (s.ombre) { const o2 = teinte('#140e1c', s.ombre[2] * 1.25); x.save(); for (const q of [.6, 1, 1.35]) { x.globalAlpha = .42; x.drawImage(o2, s.ombre[0] * q * 1.3 * e, s.ombre[1] * q * 1.3 * e); } x.restore(); libere(o2); }
    if (s.contour) { const t = teinte(s.encre); grossit(t, s.contour * 1.0 * e, 24); grossit(t, s.contour * .5 * e, 12); libere(t); }
    if (P.nom === 'papier') { const t = teinte('#fffdf6'); grossit(t, 8 * e, 20); libere(t); }
    pose(x);
    if (s.trame) { const d = toile(T, T), y = d.getContext('2d'); pose(y); y.globalCompositeOperation = 'source-in'; y.fillStyle = y.createPattern(trameDe('#000000', .2, 13, 4), 'repeat'); y.fillRect(0, 0, T, T); y.globalCompositeOperation = 'destination-out'; const g = y.createLinearGradient(X, Y, X + w, Y + z); g.addColorStop(.42, '#000'); g.addColorStop(.62, 'rgba(0,0,0,0)'); y.fillStyle = g; y.fillRect(0, 0, T, T); x.drawImage(d, 0, 0); libere(d); }
    if (s.volume) { const d = toile(T, T), y = d.getContext('2d'); pose(y); y.globalCompositeOperation = 'source-atop'; const u = teinte('#000000'), r = taille * .03; const bord = (dx, dy, k, a) => { const g = toile(T, T), z2 = g.getContext('2d'); z2.fillStyle = k; z2.fillRect(0, 0, T, T); z2.globalCompositeOperation = 'destination-out'; z2.drawImage(u, dx, dy); y.globalAlpha = a; y.drawImage(g, 0, 0); libere(g); }; for (const q of [.5, 1, 1.6]) { bord(-r * q, -r * q * 1.2, '#1a0f22', .13); bord(r * q, r * q * 1.2, '#ffffff', .17); } x.drawImage(d, 0, 0); libere(d); libere(u); }
  }
  return { c, T, m, w, h: z };
}
// Lignes d'un dessin : les frontières entre deux aplats de couleur
function traits(src, T, X, Y, w, h, encre, ep) {
  const n = Math.min(420, Math.ceil(Math.max(w, h))), k = n / Math.max(w, h), a = toile(n + 6, n + 6), x = a.getContext('2d', { willReadFrequently: true }), nw = w * k, nh = h * k; x.drawImage(src, 3, 3, nw, nh);
  const L = n + 6, d = x.getImageData(0, 0, L, L), p = d.data, o = x.createImageData(L, L), q = o.data;
  for (let y = 1; y < L - 1; y++) for (let i = 1; i < L - 1; i++) { const j = (y * L + i) * 4; let m = 0; for (const v of [j + 4, j + L * 4, j + L * 4 + 4]) { const e = Math.abs(p[j + 3] - p[v + 3]) * 1.5 + (Math.abs(p[j] - p[v]) + Math.abs(p[j + 1] - p[v + 1]) + Math.abs(p[j + 2] - p[v + 2])) * Math.min(p[j + 3], p[v + 3]) / 255; if (e > m) m = e; } if (m > 34) { const c = encre ? rvb(encre) : [p[j] * .3 + 178, p[j + 1] * .3 + 178, p[j + 2] * .3 + 178]; q[j] = c[0]; q[j + 1] = c[1]; q[j + 2] = c[2]; q[j + 3] = Math.min(255, 70 + m * 2.2); } }
  x.putImageData(o, 0, 0); const c = toile(T, T), y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; const r = Math.max(.4, ep / 2 - .5 / k), N = 8; for (let i = 0; i < N; i++) y.drawImage(a, X - 3 / k + r * Math.cos(i / N * 6.283), Y - 3 / k + r * Math.sin(i / N * 6.283), L / k, L / k); y.drawImage(a, X - 3 / k, Y - 3 / k, L / k, L / k); libere(a); return c;
}
