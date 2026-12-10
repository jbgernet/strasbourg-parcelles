import sys, json, numpy as np, time, pickle
sys.path.insert(0, 'pipeline')
from geo import *
t=time.time()
U='work/raw/'
L = np.load('work/out/L.npy', mmap_mode='r')
PK = pickle.load(open('work/out/parcels.pkl','rb'))
x0,y0,W,H = PK['grid']; G = Grid(x0,y0,W,H); P = len(PK['ids'])
def feats(f): 
    d=json.load(open(f)); return d['features']
NC={'<50':1,'0-50':1,'50-55':2,'55-60':3,'60-65':4,'65-70':5,'70-75':6,'>=75':7}
def noiseE(f):
    F=feats(f); return edges([polys_of(x['geometry']) for x in F],[NC[x['properties']['valeur']] for x in F])
NZ={k:noiseE(U+f) for k,f in [('rl','bruit_route_lden.geojson'),('rn','bruit_route_ln.geojson'),('fl','bruit_fer_lden.geojson'),('fn','bruit_fer_ln.geojson')]}
print('noise', time.time()-t)
def catE(f, key, cats):
    F=feats(f); out={}
    for c in cats:
        sel=[x for x in F if x['properties'][key]==c]
        out[c]=edges([polys_of(x['geometry']) for x in sel],[1]*len(sel))
    return out
IPD=['01','02','03','04','05','06','07']; RN=['21','22','23','24']
EI=catE(U+'ppri_ipd.geojson','id_zone',IPD)
ER=catE(U+'ppri_rn.geojson','id_zone',RN)
EM=catE(U+'monuments.json','typeass',['Monument historique','Périmètre des abords'])
print('ppri/mh', time.time()-t)
plu=feats(U+'plu.json'); EP=edges([polys_of(x['geometry']) for x in plu], range(1,len(plu)+1))
iris=feats(U+'iris.json'); EIR=edges([polys_of(x['geometry']) for x in iris], range(1,len(iris)+1))
sis=json.load(open(U+'sis.json'))['data']
import ast
sisg=[(s['geom'] if not isinstance(s['geom'],str) else (None if s['geom'] in ('None','') else ast.literal_eval(s['geom']))) for s in sis]
ES=edges([polys_of(g) for g in sisg], range(1,len(sis)+1))
B=feats('work/raw/batiments.geojson'); B=[b for b in B if b['properties']['etat_de_l_objet'] in ('En service','En construction')]
EB=edges([polys_of(b['geometry']) for b in B], range(1,len(B)+1))
print('edges built', time.time()-t, len(B))
z=lambda *s: np.zeros(s)
cells=z(P+1); sx=z(P+1); sy=z(P+1); bc=z(P+1); bx=z(P+1); by=z(P+1)
NOI={k:z(P+1,8) for k in ['rl','rn','fl','fn','j','n']}
CI=z(P+1,len(IPD)); CR=z(P+1,len(RN)); MH=z(P+1); AB=z(P+1)
pairs={'b':[], 'plu':[], 'iris':[], 'sis':[]}
def addpairs(name, l, f, nf):
    f=np.rint(f).astype(np.int64); m=(l>0)&(f>0)&(f<=nf)
    if m.any():
        k,c=np.unique(l[m].astype(np.int64)*(nf+1)+f[m], return_counts=True); pairs[name].append((k,c))
BMg=np.zeros((H,W),dtype=np.uint8)
for R0,R1,C0,C1 in G.tiles():
    l = np.asarray(L[R0:R1,C0:C1]); lf=l.ravel()
    if not lf.any(): continue
    xs,ys=G.cell_xy(R0,R1,C0,C1); XX=np.broadcast_to(xs-x0,(R1-R0,C1-C0)).ravel(); YY=np.broadcast_to((ys-y0)[:,None],(R1-R0,C1-C0)).ravel()
    bc_=lambda w: np.bincount(lf, weights=w, minlength=P+1)
    cells+=bc_(None); sx+=bc_(XX); sy+=bc_(YY)
    b=G.raster(EB,R0,R1,C0,C1).ravel(); bm=(np.rint(b)>0); BMg[R0:R1,C0:C1]=bm.reshape(R1-R0,C1-C0)
    bc+=bc_(bm.astype(float)); bx+=bc_(XX*bm); by+=bc_(YY*bm)
    addpairs('b', lf, b, len(B))
    v={}
    for k,E in NZ.items():
        a=np.rint(G.raster(E,R0,R1,C0,C1).ravel()).astype(np.int64); a[(a<1)|(a>7)]=1; v[k]=a
    v['j']=np.maximum(v['rl'],v['fl']); v['n']=np.maximum(v['rn'],v['fn'])
    for k,a in v.items(): NOI[k]+=np.bincount(lf*8+a, minlength=(P+1)*8).reshape(P+1,8)
    for i,c in enumerate(IPD): CI[:,i]+=bc_((G.raster(EI[c],R0,R1,C0,C1).ravel()>0.5).astype(float))
    for i,c in enumerate(RN): CR[:,i]+=bc_((G.raster(ER[c],R0,R1,C0,C1).ravel()>0.5).astype(float))
    MH+=bc_((G.raster(EM['Monument historique'],R0,R1,C0,C1).ravel()>0.5).astype(float))
    AB+=bc_((G.raster(EM['Périmètre des abords'],R0,R1,C0,C1).ravel()>0.5).astype(float))
    addpairs('plu', lf, G.raster(EP,R0,R1,C0,C1).ravel(), len(plu))
    addpairs('iris', lf, G.raster(EIR,R0,R1,C0,C1).ravel(), len(iris))
    addpairs('sis', lf, G.raster(ES,R0,R1,C0,C1).ravel(), len(sis))
    print('tile',R0,C0, round(time.time()-t))
def merge(name, nf):
    if not pairs[name]: return np.array([],dtype=np.int64), np.array([],dtype=np.int64), np.array([])
    k=np.concatenate([a for a,_ in pairs[name]]); c=np.concatenate([b for _,b in pairs[name]])
    k2,inv=np.unique(k, return_inverse=True); c2=np.bincount(inv, weights=c)
    return k2//(nf+1), k2%(nf+1), c2
out=dict(cells=cells,sx=sx,sy=sy,bc=bc,bx=bx,by=by,NOI=NOI,CI=CI,CR=CR,MH=MH,AB=AB,
  pb=merge('b',len(B)), pplu=merge('plu',len(plu)), piris=merge('iris',len(iris)), psis=merge('sis',len(sis)),
  Bprops=[b['properties'] for b in B], plu=[x['properties'] for x in plu], iris=[x['properties'] for x in iris], sis=sis)
# building centroids (for unassigned)
out['Bcent']=np.array([np.vstack([r for p in polys_of(b['geometry']) for r in p[:1]]).mean(0) if b['geometry'] else [np.nan,np.nan] for b in B])
pickle.dump(out, open('work/out/layers.pkl','wb')); np.save('work/out/BM.npy', BMg)
print('done', time.time()-t)
