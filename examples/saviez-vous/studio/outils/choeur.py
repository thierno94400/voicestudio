"""Fonds chantés sans aucun instrument : échantillons de chœur FluidR3 GM (Frank Wen, CC BY 3.0). → app/sons/voc-*.mp3"""
import sys, subprocess, json
from functools import lru_cache
from banque import *
G=os.environ.get('SV_SOUNDFONTS','midi-js-soundfonts')+'/FluidR3_GM/'; N=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
@lru_cache(None)
def ech(i,m):
    f=f'{G}{i}-mp3/{N[m%12]}{m//12-1}.mp3'; x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout,'float32').reshape(-1,2).copy(); e=np.abs(x).max(1); a=int(np.argmax(e>e.max()*.02)); x=x[a:]; k=int(1.2*SR); return x/(np.sqrt((x[int(.2*SR):k]**2).mean())+1e-9)*.1
def note(i,m,d,v,r,att=.12,rel=.45,pan=0.):
    x=ech(i,m); x=vitesse(x,2**(r.normal(0,4)/1200)); n=min(len(x),int((d+rel)*SR)); y=x[:n].copy(); a=int(att*SR); y[:a]*=(np.sin(np.linspace(0,np.pi/2,a))**2)[:,None]; q=min(n,int(rel*SR)); y[-q:]*=(np.cos(np.linspace(0,np.pi/2,q))**2)[:,None]; return y*v*np.array([min(1,1-pan),min(1,1+pan)],'float32')
OO,AA='voice_oohs','choir_aahs'
def tenue(L,i,m,t,d,v,r,pan):   # note longue : reprises fondues, comme des chanteurs qui respirent chacun leur tour
    pas=1.5; k=0
    while k*pas<d-.05: L.append((note(i,m,min(1.75,d-k*pas),v,r,.42 if k else .3,.7,pan),t+k*pas+r.uniform(0,.03),1)); k+=1
def doux(r):
    b=60/66; A_=[([48,55],[64,67,74]),([45,52],[64,67,72]),([41,53],[60,64,69]),([43,50],[62,65,72]),([48,55],[64,67,72]),([40,52],[62,67,71]),([41,53],[60,65,69]),([43,55],[62,67,71])]; L=[]
    mel=[(0,76,3),(3,74,1),(4,72,4),(8,69,2),(10,72,2),(12,74,4),(16,76,2),(18,79,2),(20,76,4),(24,72,2),(26,69,2),(28,71,4)]
    for k,(g,h) in enumerate(A_):
        for m in g: tenue(L,OO,m,k*4*b,4*b,.8,r,0)
        for j,m in enumerate(h): tenue(L,OO,m,k*4*b,4*b,.5,r,(-.4,.1,.4)[j])
    for q,m,n in mel: tenue(L,AA,m-12,q*b,n*b,.34,r,.05)
    return L,32*b
def epique(r):
    b=60/84; A_=[([38,50],[57,62,65]),([34,46],[58,62,65]),([41,53],[57,60,65]),([36,48],[55,60,64])]*2; L=[]
    mel=[(0,69,2),(2,74,2),(4,74,3),(7,72,1),(8,72,2),(10,69,2),(12,67,4),(16,69,2),(18,77,2),(20,76,1),(21,74,3),(24,72,2),(26,77,2),(28,76,3),(31,72,1)]
    for k,(g,h) in enumerate(A_):
        for m in g: tenue(L,AA,m,k*4*b,4*b,.7,r,0)
        for j,m in enumerate(h): tenue(L,AA,m,k*4*b,4*b,.5,r,(-.45,0,.45)[j])
        for q in (0,1.5,2.5): L.append((note(OO,g[1],.28,.55,r,.02,.14),(k*4+q)*b,1))
    for q,m,n in mel: tenue(L,OO,m,q*b,n*b,.5,r,.1)
    return L,32*b
def malin(r):
    b=60/100; A_=[(43,[58,62,65]),(43,[58,62,67]),(39,[58,63,67]),(41,[57,60,65])]*2; L=[]
    for k,(g,h) in enumerate(A_):
        for q,m,v in ((0,g,1),(1.5,g+12,.55),(2,g+7,.8),(3,g,.8),(3.5,g+10 if k%2 else g+7,.6)): L.append((note(OO,m,.2,v*.95,r,.012,.12),(k*4+q)*b,1))
        for q in ((.5,1.5,2.5,3.5) if k%2==0 else (.5,1.5,2.5)):
            for j,m in enumerate(h): L.append((note(OO,m,.11,.46,r,.012,.1,(-.4,0,.4)[j]),(k*4+q)*b,1))
        for q in (1,3): x=doigts(r)*.16; L.append((x,(k*4+q)*b,1))
    for q,m in ((6,74),(6.5,72),(7,70),(14,72),(14.5,70),(15,67),(22,74),(22.5,75),(23,74),(30,72),(30.5,69),(31,65)): L.append((note(OO,m,.2,.55,r,.015,.14,.1),q*b,1))
    return L,32*b
for nom,f in (('doux',doux),('epique',epique),('malin',malin)):
    L,d=f(np.random.default_rng(7)); x=pose(L,2*d+4.); x=filtre(x,'highpass',70); x=x+(.55 if nom!='malin' else .28)*reverb(x,2.4 if nom!='malin' else 1.1)[:len(x)]
    n=int(d*SR); y=x[:n].copy(); q=len(x)-n; z=x[n:]; m=min(len(z),n); y[:m]+=z[:m]   # la réverbération de la fin rejoint le début
    z=np.concatenate([y[-int(.3*SR):],y,y[:int(.5*SR)]]); z=fort(z,-20.); mp3(z*min(1,.94/np.abs(z).max()),'voc-'+nom,96); I=json.load(open(D+'index.json')); I['voc-'+nom]=round(d,4); json.dump(I,open(D+'index.json','w'),separators=(',',':')); m=z.mean(1); e=20*np.log10(np.sqrt((m[:len(m)//8820*8820]**2).reshape(-1,8820).mean(1))+1e-9); print(nom,round(d,2),'s crête',round(float(np.abs(z).max()),2),'niveau 5/50/95 %',np.round(np.percentile(e,[5,50,95]),1))
