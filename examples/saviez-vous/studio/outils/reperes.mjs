import { VIVANTS, detecte } from './yeux.mjs'; import { corps, morceaux, lum } from './emoji.mjs'; import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), n = 40, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2000, height: 1270 } });
for (let k = 0; k < Math.ceil(VIVANTS.length / n); k++) {
  const h = VIVANTS.slice(k * n, k * n + n).map(v => {
    const L = morceaux(corps(v.n)); let s = corps(v.n), q = [], i = 0;
    L.forEach((m, i) => { if (m.autre) return; const [x0, y0, x1, y1] = m.bb, w = x1 - x0, h = y1 - y0; if (w > 8.5 || h > 7 || y0 > 23) return; const l = lum(m.at.fill && m.at.fill !== 'none' ? m.at.fill : m.at.stroke); if (l !== null && l > .5 && (w > 5 || l < .93)) return; q.push([i, (x0 + x1) / 2, (y0 + y1) / 2]); });
    const N = q.length, pos = q.map((e, j) => { const a = -Math.PI / 2 + (j + .5) / N * 2 * Math.PI, gx = 16 + 17.6 * Math.cos(a), gy = 15 + 16.4 * Math.sin(a); return [...e, gx, gy]; });
    // évite les croisements : trie par angle autour du centre
    const c = [q.reduce((a, e) => a + e[1], 0) / (N || 1), q.reduce((a, e) => a + e[2], 0) / (N || 1)], o = q.map(e => [...e, Math.atan2(e[2] - c[1], e[1] - c[0])]).sort((a, b) => a[3] - b[3]);
    return `<div><b>${v.n}</b><svg viewBox="-4 -3 40 37" width=240 height=222>${s}${o.map(([i, x, y], j) => { const a = -Math.PI + (j + .5) / N * 2 * Math.PI, gx = 16 + 18.4 * Math.cos(a), gy = 15.5 + 16.6 * Math.sin(a); return `<path d="M${x} ${y}L${gx} ${gy}" stroke="#00f" stroke-width=".12"/><text x="${gx}" y="${gy + .7}" font-size="2.3" font-weight="700" fill="#d00" text-anchor="middle" stroke="#fff" stroke-width=".5" paint-order="stroke">${i}</text>`; }).join('')}</svg></div>`; }).join('');
  await p.setContent(`<style>body{margin:4px;display:grid;grid-template-columns:repeat(8,1fr);gap:0;font:12px sans-serif;background:#e8eef0}div{height:250px;overflow:hidden}b{display:block;height:14px}</style>${h}`); await p.screenshot({ path: `${S}/vues/reperes${k}.png` });
} await b.close();
