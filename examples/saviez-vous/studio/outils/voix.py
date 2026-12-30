"""Prépare la voix du navigateur : Supertonic 3 (int8) découpé en morceaux servis comme modules WebAssembly. → app/voix/
    python voix.py [dossier du modèle sherpa-onnx-supertonic-3-tts-int8-…]
Une sortie « att » (attention son → texte) est ajoutée au modèle : elle donne l'instant de chaque mot.
Les octets sont rangés dans une section « poids » : les pages hébergées servent .wasm tel quel, alors qu'un .bin peut être refusé (415)."""
import glob, json, os, sys
import onnx
from onnx import TensorProto, helper

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); V = R + '/app/voix/'; PART = 30 * 1024 * 1024
M = sys.argv[1] if len(sys.argv) > 1 else next(iter(sorted(glob.glob(os.path.dirname(R) + '/modeles/sherpa-onnx-supertonic-3-tts-int8-*'))), '')
if not os.path.isdir(M): sys.exit('Modèle introuvable : donnez son dossier, ou décompressez-le dans modeles/ (voir README).')
lis = lambda f: open(os.path.join(M, f), 'rb').read()

def module(d):
    """Module WebAssembly valide et vide, avec d dans une section « custom ». En-tête fixe de 20 octets."""
    corps = b'\x05poids' + d; n = len(corps); taille = bytes([(n >> 7 * i & 127) | (128 if i < 4 else 0) for i in range(5)])
    return b'\0asm\1\0\0\0' + b'\0' + taille + corps

m = onnx.load(os.path.join(M, 'vector_estimator.int8.onnx')); o = '/vector_estimator/vector_field/main_blocks.15/attn/Softmax_output_0'
if not any(o in n.output for n in m.graph.node): sys.exit('Couche d’attention introuvable : le modèle a changé.')
m.graph.node.append(helper.make_node('Identity', [o], ['att'], name='att')); m.graph.output.append(helper.make_tensor_value_info('att', TensorProto.FLOAT, None))

tout = b''; modeles = {}
for k, d in (('dp', lis('duration_predictor.int8.onnx')), ('voc', lis('vocoder.int8.onnx')), ('te', lis('text_encoder.int8.onnx')), ('ve', m.SerializeToString())):
    modeles[k] = [len(tout), len(d)]; tout += d
styles, index = lis('voice.bin')[48:], lis('unicode_indexer.bin')  # 48 octets : dimensions des deux tableaux de styles
os.makedirs(V, exist_ok=True); n = -(-len(tout) // PART)
for i in range(n): open(f'{V}p{i}.wasm', 'wb').write(module(tout[i * PART:(i + 1) * PART]))
open(V + 'petit.wasm', 'wb').write(module(styles + index))
json.dump({'taille': len(tout), 'part': PART, 'parts': n, 'modeles': modeles, 'style': [50, 256, 8, 16], 'voix': 10, 'indexe': [len(styles), len(index)], 'tete': 20}, open(V + 'plan.json', 'w'))
print(n, 'morceaux,', len(tout) // 1048576, 'Mo')
