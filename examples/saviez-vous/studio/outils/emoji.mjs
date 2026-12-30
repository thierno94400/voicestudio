// Prépare les dessins (Fluent Emoji, MIT) : complet, sans yeux, sans visage.
import fs from 'fs'; import { createRequire } from 'module';
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), R = createRequire(S + '/x.js'), svgpath = R('svgpath'), bornes = R('svg-path-bounds'), J = p => JSON.parse(fs.readFileSync(S + '/node_modules/' + p));
export const I = J('@iconify-json/fluent-emoji-flat/icons.json'), C = J('@iconify-json/fluent-emoji-flat/chars.json'), EN = J('emojibase-data/en/data.json'), FR = J('emojibase-data/fr/data.json'), META = J('emojibase-data/meta/groups.json');
export const corps = n => (I.icons[n] ?? I.icons[I.aliases?.[n]?.parent])?.body;
const cle = h => h.toLowerCase().replace(/^0+/, ''), sansFe = h => cle(h).split('-').filter(x => x !== 'fe0f').join('-');
const parCode = {}; for (const [k, v] of Object.entries(C)) parCode[sansFe(k)] ??= v;
export const nomDe = hex => parCode[sansFe(hex)];
// un dessin → liste plate de morceaux {balise, attributs, sous-tracés}
export function morceaux(body) {
  const L = []; let pile = [{}];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, fin, b, a, auto] = m; if (fin) { if (b === 'g') pile.pop(); continue; }
    const at = Object.fromEntries([...a.matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    if (b === 'g') { pile.push({ ...pile.at(-1), ...at }); if (auto) pile.pop(); continue; }
    if (!['path', 'circle', 'ellipse', 'rect'].includes(b)) { L.push({ b, at, autre: 1 }); continue; }
    const h = { ...pile.at(-1), ...at };
    if (b === 'path') { const segs = []; svgpath(h.d).abs().unshort().iterate((s, i, x, y) => { if (s[0] === 'M') segs.push([]); if (!segs.length) segs.push([['M', x, y]]); segs.at(-1).push(s); }); for (const s of segs) { const d = s.map(q => q[0] + q.slice(1).join(' ')).join(''); let bb; try { bb = bornes(d); } catch { continue; } L.push({ b, at: h, d, bb, n: segs.length }); } }
    else { const cx = +h.cx || +h.x + h.width / 2, cy = +h.cy || +h.y + h.height / 2, rx = +(h.r ?? h.rx ?? h.width / 2), ry = +(h.r ?? h.ry ?? h.height / 2); L.push({ b, at: h, bb: [cx - rx, cy - ry, cx + rx, cy + ry], n: 1 }); }
  } return L;
}
export const lum = c => { const m = /^#(.)(.)(.)$/.exec(c || '') ? '#' + [...c.slice(1)].map(x => x + x).join('') : c; const v = /^#(..)(..)(..)/.exec(m || ''); return v ? (.299 * parseInt(v[1], 16) + .587 * parseInt(v[2], 16) + .114 * parseInt(v[3], 16)) / 255 : null; };
export const ecrit = L => L.map(p => { const a = Object.entries(p.at).filter(([k]) => k !== 'd' && !(p.b === 'path' && ['cx', 'cy', 'r'].includes(k))).map(([k, v]) => `${k}="${v}"`).join(' '); return p.d ? `<path ${a} d="${p.d}"/>` : `<${p.b} ${a}/>`; }).join('');
