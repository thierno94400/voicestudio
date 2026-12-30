import fs from 'fs'; import { EN, FR, META, nomDe, corps, morceaux, ecrit } from './emoji.mjs'; import { V, REMPLACE } from './visages.mjs';
const S = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), sg = Object.fromEntries(Object.entries(META.subgroups)), fr = Object.fromEntries(FR.map(e => [e.hexcode, e]));
const non = /^(\?|face-|cat-face|monkey-face|person|family|skin|hair|country|subdivision|gender)/, garde = [...'👻🤖👾💩👽💀'].concat('☠️', '🙈', '🙉', '🙊', '👤', '👥'), vire = new Set([...'💮🧧🈁🈶🈯🉐🈹🈚🈲🉑🈸🈴🈳🈺🈵🀄🎴🏣🔞🖕💏👙🩱👅🫦💋'].concat('🈂️', '🈷️', '㊗️', '㊙️'));
// thèmes à éviter dans le cadre respectueux
const reserve = new Set([...'🍷🍸🍹🍺🍻🥂🥃🍾🍶🎰🃏🎲🔮🧿🪬💋👙🩱🩲🚬♈♉♊♋♌♍♎♏♐♑♒♓⛎🔯🪩💒🔪🎴💘💝💕💞💑'].concat('♠️', '♥️', '♦️', '♣️', '🕉️', '☸️', '✝️', '☦️', '✡️', '🪯'));
const O = {}, Lab = []; let n = 0;
for (const e of EN) {
  const g = sg[e.subgroup] ?? '?', nom = nomDe(e.hexcode), c = nom && corps(nom); if (!c || vire.has(e.emoji) || (non.test(g) && !garde.includes(e.emoji))) continue;
  const L = morceaux(c), s = L.some(m => m.autre), v = V[nom], o = { b: c.replace(/^<g fill="none">([\s\S]*)<\/g>$/, '$1').replace(/\n/g, '') };
  if (v && !s) { o.y = ecrit(L.filter((_, i) => !v[0].includes(i))); o.v = v[1].length ? ecrit(L.filter((_, i) => !v[0].includes(i) && !v[1].includes(i))) : 0; }
  if (/^animal-/.test(g) && !['🪶', '🐚', '🪸', '🕸️', '🐾'].includes(e.emoji)) o.a = 1; if (reserve.has(e.emoji)) o.r = 1;
  O[e.emoji] = o; const f = fr[e.hexcode]; Lab.push([e.emoji, f?.label ?? e.label, (f?.tags ?? []).join(' '), META.groups[e.group] ?? '', g]); n++;
}
for (const k of Object.values(REMPLACE)) if (k && !O[k]) console.log('remplaçant absent', k);
const rond = s => s.replace(/(\d+\.\d{2})\d+/g, '$1'); for (const o of Object.values(O)) { if (o.y) o.y = rond(o.y); if (o.v) o.v = rond(o.v); }
fs.mkdirSync(S + '/app/donnees', { recursive: true }); fs.writeFileSync(S + '/app/donnees/dessins.json', JSON.stringify({ remplace: REMPLACE, dessins: O })); fs.writeFileSync(S + '/app/donnees/noms.json', JSON.stringify(Lab)); console.log(n, 'dessins', fs.statSync(S + '/app/donnees/dessins.json').size / 1e6, 'Mo ; noms', fs.statSync(S + '/app/donnees/noms.json').size / 1e3, 'ko');
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1900, height: 1130 } }), sv = (x, w = 72) => `<svg width=${w} height=${w} viewBox="0 0 32 32">${x}</svg>`;
await p.setContent(`<style>body{margin:2px;display:grid;grid-template-columns:repeat(12,1fr);gap:0;background:#dfe7ea}</style>${Object.values(O).filter(o => o.y).map(o => `<div>${sv(o.y)}${sv(o.v || o.y)}</div>`).join('')}`); await p.screenshot({ path: S + '/vues/sans.png' }); await b.close();
