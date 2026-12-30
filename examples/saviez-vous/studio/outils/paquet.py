"""Range les 158 petits sons (bruitages, échantillons de voix) dans un seul fichier : une requête au lieu de vingt pour mixer une vidéo."""
import glob, json, os, shutil
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; D=A+'app/sons/'; O=A+'sons-separes/'; os.makedirs(O,exist_ok=True)
for f in glob.glob(D+'b-*.mp3')+glob.glob(D+'voix-*.mp3'): shutil.move(f,O+os.path.basename(f))
b=b''; P={}
for f in sorted(glob.glob(O+'*.mp3')): d=open(f,'rb').read(); P[os.path.basename(f)[:-4]]=[len(b),len(d)]; b+=d
open(D+'petits.mp3','wb').write(b); json.dump(P,open(D+'petits.json','w'),separators=(',',':')); print(len(P),len(b))
