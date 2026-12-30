// Copie les bibliothèques et les polices depuis node_modules, sans les transformer. → app/lib/ et app/polices/
import fs from 'node:fs';
const R = new URL('..', import.meta.url), N = f => new URL('node_modules/' + f, R), A = f => new URL('app/' + f, R);
const COPIES = {
  'lib/ort.wasm.min.mjs': 'onnxruntime-web/dist/ort.wasm.min.mjs', 'lib/ort-wasm-simd-threaded.mjs': 'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'lib/ort-wasm-simd-threaded.wasm': 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'lib/mediabunny.min.mjs': 'mediabunny/dist/bundles/mediabunny.min.mjs', 'lib/mediabunny-aac-encoder.min.mjs': '@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.min.mjs',
  'polices/bangers.woff2': '@fontsource/bangers/files/bangers-latin-400-normal.woff2', 'polices/caveat-brush.woff2': '@fontsource/caveat-brush/files/caveat-brush-latin-400-normal.woff2', 'polices/fredoka.woff2': '@fontsource/fredoka/files/fredoka-latin-700-normal.woff2',
  'polices/jersey-10.woff2': '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2', 'polices/recursive.woff2': '@fontsource-variable/recursive/files/recursive-latin-full-normal.woff2', 'polices/sora.woff2': '@fontsource-variable/sora/files/sora-latin-wght-normal.woff2',
};
for (const d of ['lib/', 'polices/']) fs.mkdirSync(A(d), { recursive: true });
for (const [vers, de] of Object.entries(COPIES)) fs.copyFileSync(N(de), A(vers));
// la page n'a pas d'« import map » : le seul import nommé devient un chemin
const f = A('lib/mediabunny-aac-encoder.min.mjs'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replaceAll('from"mediabunny"', 'from"./mediabunny.min.mjs"'));
console.log(Object.keys(COPIES).length, 'fichiers copiés');
