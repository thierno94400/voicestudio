// Repère les yeux et le visage des animaux et créatures ; planche avant / après.
import fs from 'fs'; import { EN, META, nomDe, corps, morceaux, lum, ecrit } from './emoji.mjs';
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), sg = Object.fromEntries(Object.entries(META.subgroups));
const gr = new Set(['animal-mammal', 'animal-bird', 'animal-amphibian', 'animal-reptile', 'animal-marine', 'animal-bug']), plus = [...'👻👽🤖💩👾🎃⛄🌚🌝🌛🌜🌞🪆🧸🪅🗿💀🎏'].concat('☃️', '☠️'), non = new Set([...'🪶🪽🐚🪸🕸🦠🪱'].concat('🕸️'));
export const VIVANTS = EN.filter(e => (gr.has(sg[e.subgroup]) || plus.includes(e.emoji)) && !non.has(e.emoji) && nomDe(e.hexcode) && corps(nomDe(e.hexcode))).map(e => ({ e: e.emoji, n: nomDe(e.hexcode) }));
const t = b => [b[2] - b[0], b[3] - b[1]], dans = (a, b, m = .4) => a[0] >= b[0] - m && a[1] >= b[1] - m && a[2] <= b[2] + m && a[3] <= b[3] + m;
export function detecte(L) {
  const y = new Set(), s = i => t(L[i].bb), c = p => p.at.fill && p.at.fill !== 'none' ? p.at.fill : p.at.stroke;
  L.forEach((p, i) => { if (p.autre) return; const [w, h] = s(i), l = lum(c(p)); if (l !== null && l < .2 && w > .5 && h > .5 && w < 5.6 && h < 5.6 && w / h > .4 && w / h < 2.4) y.add(i); });
  for (const i of [...y]) L.forEach((p, j) => { if (p.autre || y.has(j)) return; const l = lum(c(p)); if (l > .75 && dans(p.bb, L[i].bb, .3) && t(p.bb)[0] < 3) y.add(j); });
  return [...y].sort((a, b) => a - b);
}
if (process.argv[2]) {
  const n = 40, lots = Math.ceil(VIVANTS.length / n); console.log(VIVANTS.length, 'vivants');
  const { chromium } = (await import('node:module')).createRequire(import.meta.url)('playwright'); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  for (let k = 0; k < lots; k++) {
    const h = VIVANTS.slice(k * n, k * n + n).map(v => { const L = morceaux(corps(v.n)), y = detecte(L); const sv = (x, w = 92) => `<svg width=${w} height=${w} viewBox="0 0 32 32">${x}</svg>`; return `<div><b>${v.n}</b><br>${sv(corps(v.n))}${sv(ecrit(L.filter((_, i) => !y.includes(i))))}<br><small>${L.map((q, i) => { const l = q.autre ? null : lum(q.at.fill && q.at.fill !== 'none' ? q.at.fill : q.at.stroke); return !q.autre && t(q.bb)[0] < 9 && t(q.bb)[1] < 9 ? `<i style="color:${y.includes(i) ? 'red' : '#666'}">${i}</i>` : ''; }).join(' ')}</small></div>`; }).join('');
    await p.setContent(`<style>body{margin:4px;display:grid;grid-template-columns:repeat(8,1fr);gap:2px;font:11px sans-serif;background:#e8eef0}div{overflow:hidden}small{font-size:9px}</style>${h}`); await p.screenshot({ path: `${S}/vues/vivants${k}.png` });
  } await b.close();
}
