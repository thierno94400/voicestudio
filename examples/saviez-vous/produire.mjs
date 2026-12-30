// Production complète : node produire.mjs <episode…|tous> [--ips 60] [--crf 18] [--debit 8000] [--taches 4] [--sortie dossier] [--sans-image] [--son]
// Images calculées par morceaux de 5 s en parallèle, assemblées sans perte (build/<épisode>/maitre.mp4),
// puis encodées en deux passes à un poids raisonnable pour un téléphone (environ 65 Mo) avec le mixage audio.
// --son : garde telles quelles les images d'une vidéo déjà produite et ne remplace que le son (quelques secondes).
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), BUILD = process.env.SV_BUILD || path.join(ICI, 'build'), a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const EPS = JSON.parse(fs.readFileSync(path.join(ICI, 'scripts/episodes.json'))), noms = a.includes('tous') ? Object.keys(EPS).filter(k => k[0] !== '_') : a.filter(k => k in EPS), ips = +opt('ips', 60), crf = opt('crf', '18'), sortie = opt('sortie', path.join(BUILD, 'videos')), PAS = ips * 5;
const lance = (cmd, args) => new Promise((ok, ko) => { const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, SV_BUILD: BUILD } }); p.on('close', c => c ? ko(new Error(`${cmd} ${args.slice(0, 4).join(' ')} → ${c}`)) : ok()); });
fs.mkdirSync(sortie, { recursive: true });
const plan = noms.map(n => { const { duree } = JSON.parse(fs.readFileSync(path.join(BUILD, n, 'temps.json'))), total = Math.floor(duree * ips), dos = path.join(BUILD, n, 'morceaux'); fs.mkdirSync(dos, { recursive: true }); const m = []; for (let i = 0; i < total; i += PAS) m.push({ n, de: i, fin: Math.min(total, i + PAS), f: path.join(dos, String(i).padStart(5, '0') + '.mp4') }); return { n, total, m, dos, reste: m.length }; });
const file = a.includes('--sans-image') ? [] : plan.flatMap(p => p.m.map(x => ({ ...x, p }))), debut = Date.now(); let faits = 0;
const audio = p => ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-metadata', `title=${EPS[p.n].titre}`, '-metadata:s:a:0', 'language=fra', '-movflags', '+faststart', '-t', String(p.total / ips)], mix = p => path.join(BUILD, p.n, 'mix.wav');
async function remplaceSon(p) { const v = path.join(sortie, `${p.n}.mp4`), neuf = path.join(sortie, `${p.n}.nouveau.mp4`); await lance('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', mix(p), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...audio(p), neuf]); fs.renameSync(neuf, v); console.log(`${p.n} : son remplacé`); }
if (a.includes('--son')) { for (const p of plan) await remplaceSon(p); process.exit(0); }
async function assemble(p) {
  const liste = path.join(p.dos, 'liste.txt'), out = path.join(sortie, `${p.n}.mp4`); fs.writeFileSync(liste, p.m.map(x => `file '${x.f}'`).join('\n'));
  const maitre = path.join(BUILD, p.n, 'maitre.mp4'), couleur = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'], debit = opt('debit', '8000');
  await lance('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', maitre]);
  const passe = (n, fin) => lance('ffmpeg', ['-y', '-loglevel', 'error', '-i', maitre, ...(n === 2 ? ['-i', mix(p), '-map', '0:v', '-map', '1:a'] : ['-an']), '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-b:v', `${debit}k`, '-maxrate', '20M', '-bufsize', '30M', '-pix_fmt', 'yuv420p', '-g', String(ips * 2), ...couleur, '-pass', String(n), '-passlogfile', path.join(p.dos, 'passe'), ...fin]);
  await passe(1, ['-f', 'null', '-']);
  await passe(2, [...audio(p), out]);
  console.log(`${p.n} : ${(fs.statSync(out).size / 1e6).toFixed(1)} Mo, ${(p.total / ips).toFixed(2)} s, terminé après ${Math.round((Date.now() - debut) / 1000)} s`);
}
if (!file.length) for (const p of plan) await assemble(p);
await Promise.all(Array.from({ length: +opt('taches', 4) }, async () => { for (let x; (x = file.shift());) { await lance('node', [path.join(ICI, 'rendu.mjs'), x.n, '--morceau', `${x.de},${x.fin}`, '--ips', String(ips), '--crf', crf, '--sortie', x.f]); faits++; if (!--x.p.reste) await assemble(x.p); } }));
