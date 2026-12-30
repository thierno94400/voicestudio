"""Banque sonore du studio : décors en boucle, fonds sans musique, bruitages, boucles musicales (option). → app/sons/*.mp3 + index.json
    python banque.py k n   (part k sur n, pour travailler en parallèle)"""
import sys, os, json, subprocess, tempfile
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P=os.path.join(os.path.dirname(R), 'audio'); sys.path.insert(0, P)
import numpy as np, soundfile as sf, pyloudnorm as pyln
import ambiances as A, bruitages as B
from outils import SR, T, bande, db, enregistrement, filtre, fondu, lin, pose, reverb, souffle, vitesse
D=R+'/app/sons/'; os.makedirs(D, exist_ok=True); J=pyln.Meter(SR)
oga, fs, choc, rpg, enr, grain, poids, env = B.oga, B.fs, B.choc, B.rpg, B.enr, B.grain, B.poids, B.env

def mp3(x, nom, k): 
    f=tempfile.mktemp('.wav'); sf.write(f, np.clip(x, -1, 1), SR, subtype='PCM_16'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-c:a','libmp3lame','-b:a',f'{k}k','-joint_stereo','1',D+nom+'.mp3'], check=True); os.remove(f)
def boucle(x, d, f=1.5):   # x dure d+f : la fin se fond dans le début, puis on ajoute un peu de rab de chaque côté
    n, q = int(d*SR), int(f*SR); y = x[:n].copy(); r = np.sin(np.linspace(0, np.pi/2, q))[:, None]; y[:q] = y[:q]*r + x[n:n+q]*r[::-1]; return np.concatenate([y[-int(.3*SR):], y, y[:int(.5*SR)]])
def fort(x, v): return x*lin(v-J.integrated_loudness(x))
def sem(d, r, L, pas, g=(.4,1.)): return A.semis(d, r, L, pas, g)
def clap(r, w=1.):   # un groupe tape dans ses mains : plusieurs paumes, jamais tout à fait ensemble
    L=[]
    for i in range(int(5*w)+2): L.append((oga(f'clap-{1+int(r.integers(3))}', .22, r.uniform(.86,1.16), r.uniform(-.6,.6)), abs(r.normal(0,.009)), r.uniform(.5,1)))
    x=pose(L,.45); return x+.35*reverb(x,.5)[:len(x)]
def doigts(r): t=T(.12); x=filtre(souffle(r,.12),'bandpass',[1500,4200],2)*(np.exp(-t/.012))[:,None]+filtre(souffle(r,.12),'bandpass',[2100,2700],2)*(np.exp(-t/.022))[:,None]*1.4; return x/np.abs(x).max()
def pied(r): return pose([(choc(f'footstep_wood_00{int(r.integers(5))}', .3, .8), 0, .9), (poids(r,.35,.06), 0, .8)], .4)
def bois(r, k=0): return choc(f'impactWood_light_00{int(r.integers(5))}', .2, r.uniform(1.2,1.5)+k*.25)
def rythme(d, r, bpm, motif, sons):   # motif : liste (temps, son, force) sur « mesure » temps ; aucune note, aucun instrument
    b=60/bpm; mes=motif['mesure']*b; L=[]; n=int(d/mes)+1
    for m in range(n):
        for (q, s, g) in motif['coups'][m % len(motif['coups'])]: L.append((sons[s](r), m*mes+q*b+abs(r.normal(0,.004)), g*r.uniform(.88,1.05)))
    return pose(L, d)

c0=lambda src, d, k=0, **o: A.couche(src, d, k, **o)
NEUF={   # décors ajoutés
 'ferme': lambda r,d: A.mele((c0('prairie',d,1,hp=180),0),(A.regle(sem(d,r,[lambda q:fs('chicken-1',1.4,q.uniform(.9,1.1),q.uniform(-.6,.6)),lambda q:oga('sheep-1',1.6,q.uniform(.9,1.05),q.uniform(-.6,.6)),lambda q:oga('cow-1',2.2,q.uniform(.9,1.),-.4),lambda q:fs('duck-1',1.,1.,.5)],3.4,(.25,.6))),-7)),
 'grotte': lambda r,d: A.mele((c0('vent',d,r=.6,hp=90,lp=700),-5),(reverb(A.regle(sem(d,r,[lambda q:fs('drip-1',.8,q.uniform(.8,1.3),q.uniform(-.6,.6)),lambda q:B.goutte(q,int(q.integers(6)))],1.1,(.3,1.))),1.6)*.8+A.regle(sem(d,r,[lambda q:B.goutte(q,int(q.integers(6)))],1.6,(.3,1.))),-1)),
 'usine': lambda r,d: A.mele((c0('reacteurs',d,hp=90),-3),(A.regle(sem(d,r,[lambda q:reverb(choc(f'impactMetal_heavy_00{int(q.integers(5))}',.6,q.uniform(.5,.8),q.uniform(-.6,.6)),1.2)[:int(1.6*SR)],lambda q:oga('hiss-1',1.,.8,q.uniform(-.5,.5)),lambda q:oga('drill-1',1.2,.8,.4)],1.3,(.2,.6))),-5),(A.pales(r,d),-6)),
 'corps': lambda r,d: A.mele((c0('sous_eau',d,hp=70,lp=700),-2),(A.regle(pose([(oga('heartbeat-1',.9,.9),i*1.02,1) for i in range(int(d/1.02)+1)],d)),-1)),
 'feu': lambda r,d: c0('feu',d,hp=60), 'hopital': lambda r,d: A.mele((c0('piece',d,hp=150),0),(A.ventilation(r,d),-4),(A.regle(sem(d,r,[lambda q:choc(f'footstep_concrete_00{int(q.integers(5))}',.3,1.1,q.uniform(-.7,.7))],.62,(.1,.4))),-9)),
 # fonds qui remplacent la musique
 'crayon': lambda r,d: A.mele((A.regle(sem(d,r,[lambda q:env(enr(f'jeu/opengameart/pencil-{1+int(q.integers(2))}',1.5,q.uniform(.9,1.15),q.uniform(-.35,.35)),[0,.1,1.2,1.5],[0,1,1,0]),lambda q:B.crayon(q,int(q.integers(4))),lambda q:oga(f'paper-{1+int(q.integers(5))}',1.,1.,q.uniform(-.4,.4))*.6],1.15,(.5,1.))),0),(c0('piece',d,hp=200),-6),(A.ventilation(r,d),-10)),
 'gouttes': lambda r,d: A.mele((c0('averse',d,1,hp=700,lp=5200),-7),(A.regle(sem(d,r,[lambda q:B.goutte(q,int(q.integers(6))),lambda q:fs('drip-1',.8,q.uniform(.85,1.3),q.uniform(-.5,.5))],.8,(.35,1.))),0)),
 'coeur': lambda r,d: A.mele((A.regle(pose([(oga('heartbeat-1',.9,.86),i*1.0,1) for i in range(int(d)+1)],d)),0),(A.rafales(r,d,60,300,.3,1.6),-3),(c0('vent',d,r=.55,hp=90,lp=600),-6),(A.regle(sem(d,r,[lambda q:reverb(rpg(f'creak{1+int(q.integers(3))}',1.2,.7,q.uniform(-.6,.6)),1.5)[:int(2.2*SR)]],7.,(.2,.4))),-12)),
 'horloge': lambda r,d: A.mele((A.tictac(r,d,.5),0),(A.rafales(r,d,60,320,.4,2.),-4),(c0('piece',d,hp=180),-9)),
 'souffle': lambda r,d: (lambda x: x+.8*reverb(x,2.2)[:len(x)])(A.mele((c0('vent',d,r=.8,hp=140,lp=2400)*A.lent(r,d,.3,3.),0),(filtre(souffle(r,d),'bandpass',[220,900],1)*A.lent(r,d,.12,2.4)*lin(-24)/.12,-2),(c0('mer',d,1,r=.7,lp=1500)*A.lent(r,d,.2,4.),-4))),
 'mains': lambda r,d: rythme(d,r,104,dict(mesure=4,coups=[[(0,'p',1),(1,'c',.9),(1.5,'p',.7),(2,'p',.9),(3,'c',1)],[(0,'p',1),(1,'c',.9),(2,'p',.9),(2.5,'p',.6),(3,'c',1),(3.5,'c',.45)]]),dict(p=lambda q:pied(q)*.9,c=lambda q:clap(q))),
 'doigts': lambda r,d: rythme(d,r,92,dict(mesure=4,coups=[[(0,'b',.7),(1,'d',.9),(1.5,'b',.4),(2,'b',.7),(2.5,'b',.4),(3,'d',1)],[(0,'b',.7),(.75,'b',.35),(1,'d',.9),(2,'b',.7),(3,'d',1),(3.5,'t',.5)]]),dict(b=lambda q:bois(q),d=lambda q:doigts(q),t=lambda q:B.clic(q,0)*.8)),
}
AMB='ville matin prairie foret jungle garrigue desert fleuve altitude banquise plage mer rivage sous_leau volcan espace scaphandre nuit nuit_mer foule_jour foule_nuit public jurassique jardin labo interieur bureau cuisson musee theatre courant orage averse cabine sourd'.split()
E=lambda n,d=None,q=1.: (lambda r,k: enr('jeu/'+n,d,q))
O='opengameart/'; F='freesound/'
PLUS={'chat':E(O+'cat-1',1.6),'chien':E(O+'dog-1',1.4),'vache':E(O+'cow-1',2.4),'mouton':E(O+'sheep-1',1.6),'cheval':E(O+'horse-1',2.),'loup':E(F+'wolf_howl-1',3.),'grenouille':E(O+'frog-1',1.2),'corbeau':E(O+'crow-1',1.6),'oiseau':E(O+'bird-1',1.8),'abeille':E(F+'bee-1',1.8),'singe':E(F+'monkey-1',1.6),'canard':E(F+'duck-1',1.2),'cochon':E(F+'pig-1',1.4),
 'helico':E(O+'helicopter-1',2.4),'marteau':E(O+'hammer-1',1.),'scie':E(O+'sawing-1',1.6),'perceuse':E(O+'drill-1',1.4),'pelle':E(O+'dig-1',1.4),'epee':E('rpg-audio/drawKnife1',.9),'fleche':E(O+'arrow-1',.8),'porte':E('rpg-audio/doorClose_1',1.),'ouvre':E('rpg-audio/doorOpen_1',1.2),'telephone':E(O+'phone_ring-1',1.8),'sonnette':E(O+'bicycle_bell-1',1.2),'caisse_enreg':E(O+'cash-1',1.4),'feu':E(O+'campfire-1',2.2),'allumette':E(F+'matchstick-1',1.4),'verse':E(O+'pour-1',2.),'boit':E(O+'drink-1',1.4),'machine':E(O+'typewriter-1',1.4),'branche':E(O+'twig_snap-1',.7),'fermeture':E(O+'zipper-1',1.),'soupir':E(O+'breath-1',1.6),'sirene':E(O+'siren-1',2.2),'crie':E(O+'scream-1',1.2),'nage':E(O+'swim-1',1.8),'vapeur':E(O+'steam_whistle-1',1.6),'artifice':E(F+'firework-1',2.2),'vaisselle':E(O+'dishes-1',1.4),'bois':E('impact-sounds/impactWood_medium_000',.5),'claque':lambda r,k: clap(r,1.3),'clapdoigt':lambda r,k: doigts(r)}
SFX=[n for n in B.FORCE if n not in ('signature','bip','bipplat')]+['beurk','avion','caisse','cape','cigales','coupe','derape','envoi','etire','feuilles','glace','goutte','grince','lasso','livre','metal','miam','panneau','pieces','plouf','ploc','poele','projecteur','rembobine','ressort','reveil','soucoupe','tuyau','valise','ventouses','verre','verrou','bulles','buzz','confettis']
SFX=list(dict.fromkeys(SFX)); VAR={'pop':4,'whoosh':3,'glisse':2,'pages':2,'pas':2,'crayon':2,'impact':2,'clic':1,'tic':2,'goutte':3,'ploc':2,'verre':2,'acclame':2}

if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2]); T_=[('a',x) for x in AMB]+[('n',x) for x in NEUF]+[('m',x) for x in (('malice','nuage'),('abysses','pieuvre'),('horloges','temps'),('nocturne','lune'))]+[('s',(x,j)) for x in SFX for j in range(VAR.get(x,1))]+[('p',x) for x in PLUS]; I={}
    for q,(t,x) in enumerate(T_):
        if q%n!=k: continue
        try:
            if t in 'an':
                d={'corps':20.4,'coeur':24.,'horloge':24.,'mains':8*240/104,'doigts':8*240/92}.get(x,22.); r=np.random.default_rng(sum((i+1)*ord(c) for i,c in enumerate(x))); y=A.ambiance(x,d+1.6) if t=='a' else NEUF[x](r,d+1.6)
                if t=='n': m=y.mean(1,keepdims=True); y=m+.65*(y-m); y=filtre(y,'highpass',60)
                rythm=x in('mains','doigts'); y=y if rythm else y
                if rythm: n0=int(d*SR); z=y[:n0].copy(); b=y[n0:]; z=np.concatenate([z[-int(.3*SR):],z,z[:int(.5*SR)]])
                else: z=boucle(y,d)
                z=fort(z,-20.); z=z*min(1,.94/np.abs(z).max()); mp3(z,'amb-'+x,72); I['amb-'+x]=[round(d,4),round(float(J.integrated_loudness(z)),1)]
            elif t=='m':
                y,sr=sf.read(f'{S}/build/{x[1]}/musique.wav',dtype='float32'); assert sr==SR; y=y[int(1.2*SR):int((1.2+45.6)*SR)]; z=fort(boucle(y,44.,1.6),-20.); mp3(z*min(1,.94/np.abs(z).max()),'mus-'+x[0],96); I['mus-'+x[0]]=[44.,-20.]
            elif t=='s': y=B.fabrique(*x); y=y*1.6; y=y*min(1,.94/np.abs(y).max()); mp3(y,f'b-{x[0]}{x[1] or ""}',88); I[f'b-{x[0]}{x[1] or ""}']=[round(len(y)/SR,2)]
            else: y=np.nan_to_num(np.asarray(PLUS[x](np.random.default_rng(5),0),'float32')); y=filtre(y,'highpass',40); y=fondu(y,.001,.05)*10**((-23-B.force(y))/20)*1.6; y=y*min(1,.94/np.abs(y).max()); mp3(y,'b-'+x,88); I['b-'+x]=[round(len(y)/SR,2)]
        except Exception as e: print('ERREUR',t,x,repr(e)[:160],flush=True)
    json.dump(I,open(f'{S}/studio/test/banque{k}.json','w')); print(k,len(I),flush=True)
