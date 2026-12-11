import sys, json, csv, gzip, ast, math, numpy as np, time, pickle, collections
sys.path.insert(0, 'pipeline')
from geo import *
from scipy.spatial import cKDTree
from matplotlib.path import Path
t=time.time(); U='work/raw/'
L = np.load('work/out/L.npy', mmap_mode='r')
PK = pickle.load(open('work/out/parcels.pkl','rb')); A = pickle.load(open('work/out/layers.pkl','rb'))
x0,y0,W,H = PK['grid']; ids=PK['ids']; P=len(ids); polys=PK['polys']
cells=A['cells'][1:]
# representative point
cx=np.where(cells>0, A['sx'][1:]/np.maximum(cells,1)+x0, np.nan); cy=np.where(cells>0, A['sy'][1:]/np.maximum(cells,1)+y0, np.nan)
for i in np.where(cells==0)[0]:
    r=polys[i][0][0]; cx[i],cy[i]=r[:-1].mean(0)
def lab_at(x,y,search=0):
    c=np.floor((np.asarray(x)-x0)).astype(int); r=np.floor((np.asarray(y)-y0)).astype(int)
    ok=(c>=0)&(c<W)&(r>=0)&(r<H); out=np.zeros(len(c),dtype=np.int64)
    out[ok]=L[r[ok],c[ok]]
    if search:
        for k in np.where(ok&(out==0))[0]:
            r0,r1,c0,c1=max(r[k]-search,0),min(r[k]+search+1,H),max(c[k]-search,0),min(c[k]+search+1,W)
            win=np.asarray(L[r0:r1,c0:c1]); nz=np.argwhere(win>0)
            if len(nz):
                d=(nz[:,0]+r0-r[k])**2+(nz[:,1]+c0-c[k])**2; j=nz[d.argmin()]; out[k]=win[j[0],j[1]]
    return out  # 1-based label, 0 = none
COLS=[]; ROW=[dict() for _ in range(P)]
def put(name, arr): 
    for i,v in enumerate(arr): ROW[i][name]=v
# ---------- noise
def nmin(C, thr=3):
    out=[]; 
    for c in C[1:]:
        pres=np.where(c[1:]>=min(thr, max(c.sum()*0.02,1)))[0]+1
        if not len(pres): pres=np.where(c[1:]>0)[0]+1
        out.append((None,None) if not len(pres) else (int(pres.min()),int(pres.max())))
    return out
dB=lambda k: None if k is None else (0 if k==1 else 40+5*k)
N=A['NOI']
for key,nm in [('j','j'),('n','n')]:
    mm=nmin(N[key]); put(nm+'min',[dB(a) for a,b in mm]); put(nm+'max',[dB(b) for a,b in mm])
for key in ['rl','fl','rn','fn']:
    put(key,[dB(b) for a,b in nmin(N[key])])
print('noise ok', time.time()-t)
# ---------- built
bc=A['bc'][1:]; put('surf',[int(round(float(c))) if c not in (None,'') else int(n) for c,n in zip(PK['cont'],cells)])
put('bati',[int(b) for b in bc]); put('libre',[int(c-b) for c,b in zip(cells,bc)])
put('emp',[int(round(100*b/c)) if c>0 else None for b,c in zip(bc,cells)])
ORI=['N','NE','E','SE','S','SO','O','NO']
def az(dx,dy): return ORI[int(((math.degrees(math.atan2(dx,dy))+360+22.5)%360)//45)]
fx=A['sx'][1:]-A['bx'][1:]; fy=A['sy'][1:]-A['by'][1:]; fc=cells-bc
jard=[]
for i in range(P):
    if bc[i]>=10 and fc[i]>=15:
        dx=fx[i]/fc[i]-A['bx'][i+1]/bc[i]; dy=fy[i]/fc[i]-A['by'][i+1]/bc[i]
        jard.append(az(dx,dy) if math.hypot(dx,dy)>=2 else None)
    else: jard.append(None)
put('jard',jard)
# road parcels (Alsace-Moselle: la voirie est cadastrée)
import gzip, csv as _csv
nad=collections.Counter(r['cad_parcelles'].split('|')[0] for r in _csv.DictReader(gzip.open(U+'ban.csv.gz','rt'),delimiter=';') if r['code_insee']=='67482')
nadr=np.array([nad.get(u,0) for u in ids])
per=np.array([sum(np.hypot(*np.diff(r,axis=0).T).sum() for p in Pp for r in p) for Pp in polys])
width=2*cells/np.maximum(per,1)
road=(nadr==0)&(bc<0.2*np.maximum(cells,1))&(width<25)&(per>=60)&((per**2/np.maximum(cells,1)>=40)|(per>=150))
# axes de rue (BD TOPO) : une parcelle sans bâti ni adresse traversée par beaucoup de chaussée est de la voirie
import os as _os
if _os.path.exists(U+'troncons.geojson'):
    EXC={'Sentier','Escalier','Chemin','Piste cyclable','Bac ou liaison maritime'}
    TX=[];TY=[]
    for f in json.load(open(U+'troncons.geojson')).get('features',[]):
        g=f.get('geometry')
        if not g or (f['properties'].get('nature') in EXC): continue
        for c in (g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]):
            a=np.array(c)[:,:2]
            if len(a)<2: continue
            x,y=proj(a[:,0],a[:,1]); d=np.hypot(np.diff(x),np.diff(y)); n=np.maximum(1,np.round(d).astype(int))
            for k in range(len(d)):
                s_=(np.arange(n[k])+0.5)/n[k]; TX.append(x[k]+(x[k+1]-x[k])*s_); TY.append(y[k]+(y[k+1]-y[k])*s_)
    if TX:
        TX=np.concatenate(TX); TY=np.concatenate(TY); tl=lab_at(TX,TY)
        lax=np.bincount(tl[tl>0]-1,minlength=P).astype(float)   # mètres de chaussée dans la parcelle
        elg=per**2/np.maximum(cells,1)
        # bâti limité à 3 % : au-delà, ce sont des résidences ou équipements traversés par une voie interne
        road2=(nadr<=1)&(bc<0.03*np.maximum(cells,1))&(lax>=20)&(cells<=60*np.maximum(lax,1))&(cells<=25000)&((cells<=8000)|(elg>=25))
        print('voirie par axes',road2.sum(),'dont nouvelles',(road2&~road).sum())
        road=road|road2
# frontage: sample outward points
SX=[];SY=[];NX=[];NY=[];PI=[]
for i,P_ in enumerate(polys):
    for poly in P_:
        for r in poly:
            d=np.diff(r,axis=0); ln=np.hypot(d[:,0],d[:,1]); k=ln>0.2
            a=r[:-1][k]; d=d[k]; ln=ln[k]
            n=np.maximum(1,np.round(ln).astype(int)); idx=np.repeat(np.arange(len(n)),n)
            f=(np.arange(idx.size)-(np.cumsum(n)-n)[idx]+0.5)/n[idx]
            ux=d[idx,0]/ln[idx]; uy=d[idx,1]/ln[idx]
            px=a[idx,0]+d[idx,0]*f; py=a[idx,1]+d[idx,1]*f
            SX.append(px+1.5*uy); SY.append(py-1.5*ux); NX.append(uy*(ln[idx]/n[idx])); NY.append(-ux*(ln[idx]/n[idx])); PI.append(np.full(idx.size,i))
SX,SY,NX,NY,PI=[np.concatenate(a) for a in (SX,SY,NX,NY,PI)]
# rues découpées en petites parcelles (vieille ville : rue des Malteurs…) et trottoirs en lanières :
# parcelle sans bâti ni adresse, petite et traversée par un axe, ou étroite et bordée de voirie, rattachée de proche en proche
lab_out=lab_at(SX,SY); cntP=np.maximum(np.bincount(PI,minlength=P),1)
def frac_road(r): return np.bincount(PI,weights=np.r_[True,r][lab_out],minlength=P)/cntP
free0=(nadr==0)&(bc<np.maximum(0.03*cells,10)); free=free0&(cells<=400)   # 10 m² : débord du bâti voisin au tramage
lax_=lax if 'lax' in dir() else np.zeros(P)
r_=road.copy(); r_|=free&(lax_>=3)
# chaînes de lanières (ruelles, trottoirs découpés) : parcelles étroites libres reliées bout à bout sur 30 m ou plus
nar=free0&(width<3)&(cells<=1500)&~r_
m_=lab_out>0; ea=PI[m_]; eb=lab_out[m_]-1; k_=nar[ea]&nar[eb]
par=np.arange(P)
def _fd(x):
    while par[x]!=x: par[x]=par[par[x]]; x=par[x]
    return x
for u,v in zip(ea[k_],eb[k_]):
    ru,rv=_fd(u),_fd(v)
    if ru!=rv: par[ru]=rv
comp=np.array([_fd(x) for x in range(P)])
clen=np.bincount(comp,weights=np.where(nar,cells/np.maximum(width,0.5),0),minlength=P)
csz=np.bincount(comp,weights=nar.astype(float),minlength=P)
r_|=nar&(clen[comp]>=60)&(csz[comp]>=2)
for _ in range(6):
    fr=frac_road(r_)
    r_|=(free&((((width<4)|(lax_>=3))&(fr>=0.4))|(fr>=0.7)))|(free0&(width<2.5)&(cells<=1500)&(fr>=0.2))|(free0&(width<4)&(cells<=1500)&(fr>=0.35))|(free0&(cells<=800)&(fr>=0.5))
print('voirie morcelée',(r_&~road).sum()); road=r_
print('road parcels',road.sum())
put('voie',[int(v) for v in road])
lab=lab_at(SX,SY); roadx=np.r_[True,road]; street=roadx[lab]&~road[PI]
seglen=np.hypot(NX,NY)
fac=np.bincount(PI[street],weights=seglen[street],minlength=P)
fnx=np.bincount(PI[street],weights=NX[street],minlength=P); fny=np.bincount(PI[street],weights=NY[street],minlength=P)
put('fac',[round(float(v),1) if v>=1 else 0 for v in fac])
put('front',[az(a,b) if f>=2 and math.hypot(a,b)>0.3*f else None for a,b,f in zip(fnx,fny,fac)])
ang=(np.degrees(np.arctan2(NX,NY))+360)%360; b8=((ang+22.5)//45).astype(int)%8
H8=np.zeros((P,8)); np.add.at(H8,(PI[street],b8[street]),seglen[street])
corner=[]
for h in H8:
    s=[k for k in range(8) if h[k]>=3]; c=0
    for a_ in s:
        for b_ in s:
            dd=min((a_-b_)%8,(b_-a_)%8)
            if dd in (2,3): c=1
    corner.append(c)
put('angle',corner)
print('frontage ok', time.time()-t)
# ---------- buildings
pb,bb,cnt=A['pb']; Bp=A['Bprops']
best={}
for p_,b_,c_ in zip(pb,bb,cnt):
    if c_>best.get(b_,(0,0))[0]: best[b_]=(c_,p_)
agg=collections.defaultdict(lambda: dict(lg=0,lgk=0,nb=0,et=None,h=None,big=(0,None,None),yr=None))
for b_,(c_,p_) in best.items():
    pr=Bp[b_-1]; g=agg[p_-1]
    if pr['usage_1']!='Annexe' or c_>=20: g['nb']+=1
    if pr['nombre_de_logements'] is not None: g['lg']+=pr['nombre_de_logements']; g['lgk']=1
    if pr['nombre_d_etages']: g['et']=max(g['et'] or 0,pr['nombre_d_etages'])
    if pr['hauteur']: g['h']=max(g['h'] or 0,pr['hauteur'])
    if c_>g['big'][0]: g['big']=(c_,pr['usage_1'],b_-1)
    d=pr['date_d_apparition']
    if d and c_>=20:
        y=int(str(d)[:4]); g['yr']=y if g['yr'] is None else min(g['yr'],y)
put('log',[agg[i]['lg'] if i in agg and agg[i]['lgk'] else None for i in range(P)])
put('nbat',[agg[i]['nb'] if i in agg else 0 for i in range(P)])
put('etg',[agg[i]['et'] if i in agg else None for i in range(P)])
put('haut',[round(agg[i]['h'],1) if i in agg and agg[i]['h'] else None for i in range(P)])
put('usage',[agg[i]['big'][1] if i in agg else None for i in range(P)])
put('annee',[agg[i]['yr'] if i in agg else None for i in range(P)])
print('buildings ok', time.time()-t)
# ---------- façades du bâtiment principal
BM=np.load('work/out/BM.npy', mmap_mode='r')
Bf=json.load(open('work/raw/batiments.geojson'))['features']; Bf=[b for b in Bf if b['properties']['etat_de_l_objet'] in ('En service','En construction')]
assert len(Bf)==len(Bp)
FX=[];FY=[];FNX=[];FNY=[];FP=[]
for i,g in agg.items():
    bi=g['big'][2]
    if bi is None or g['big'][0]<15: continue
    for poly in polys_of(Bf[bi]['geometry']):
        for r in poly:
            d=np.diff(r,axis=0); ln=np.hypot(d[:,0],d[:,1]); k=ln>0.3
            a=r[:-1][k]; d=d[k]; ln=ln[k]
            if not len(ln): continue
            n=np.maximum(1,np.round(ln).astype(int)); idx=np.repeat(np.arange(len(n)),n)
            f=(np.arange(idx.size)-(np.cumsum(n)-n)[idx]+0.5)/n[idx]
            ux=d[idx,0]/ln[idx]; uy=d[idx,1]/ln[idx]
            FX.append(a[idx,0]+d[idx,0]*f+1.2*uy); FY.append(a[idx,1]+d[idx,1]*f-1.2*ux)
            FNX.append(uy*(ln[idx]/n[idx])); FNY.append(-ux*(ln[idx]/n[idx])); FP.append(np.full(idx.size,i))
FX,FY,FNX,FNY,FP=[np.concatenate(a) for a in (FX,FY,FNX,FNY,FP)]
c_=np.floor(FX-x0).astype(int); r_=np.floor(FY-y0).astype(int); ok=(c_>=0)&(c_<W)&(r_>=0)&(r_<H)
free=np.zeros(len(FX),bool); free[ok]=BM[r_[ok],c_[ok]]==0
fl=np.hypot(FNX,FNY); fb=((np.degrees(np.arctan2(FNX,FNY))+360+22.5)//45).astype(int)%8
HF=np.zeros((P,8)); np.add.at(HF,(FP[free],fb[free]),fl[free])
sv=np.c_[fnx,fny]; sn=np.hypot(sv[:,0],sv[:,1]); 
dot=(FNX*sv[FP,0]+FNY*sv[FP,1])/np.maximum(fl*sn[FP],1e-9)
mainm=free&(dot>0.5)&(fac[FP]>=2)
HM=np.zeros((P,8)); np.add.at(HM,(FP[mainm],fb[mainm]),fl[mainm])
fpo=[];fmask=[]
for i in range(P):
    h=HM[i] if HM[i].max()>=3 else HF[i]
    fpo.append(int(h.argmax()) if h.max()>=3 else None)
    fmask.append(sum(1<<k for k in range(8) if HF[i][k]>=4) or None)
put('fpo',fpo); put('fdeg',fmask)
print('facades ok', sum(v is not None for v in fpo), time.time()-t)
# ---------- PPRI, PLU, MH, SIS, IRIS
IPD=['01','02','03','04','05','06','07']; RN=['21','22','23','24']
IPDR={'04':1,'05':1,'02':2,'06':3,'03':4,'01':5,'07':6}; RNR={'24':1,'23':2,'22':3,'21':4}
def cat(C, codes, rank):
    o1=[];o2=[]
    for i in range(P):
        best=None
        for j,c in enumerate(codes):
            n=C[i+1,j]
            if n>=max(5,0.01*cells[i]) and (best is None or rank[c]>rank[best[0]]): best=(c,n)
        o1.append(best[0] if best else None); o2.append(int(round(100*best[1]/cells[i])) if best and cells[i] else None)
    return o1,o2
a,b=cat(A['CI'],IPD,IPDR); put('inon',a); put('inonp',b)
a,b=cat(A['CR'],RN,RNR); put('nappe',a); put('nappep',b)
def majority(pr):
    p_,f_,c_=pr; best={}
    for x,y,z in zip(p_,f_,c_):
        if z>best.get(x,(0,0))[0]: best[x]=(z,y)
    return best
plu=A['plu']; mp=majority(A['pplu']); zl=sorted(set((z['libelle'],z['libelong'],z['typezone']) for z in plu))
zi={z:i for i,z in enumerate(zl)}
put('plu',[zi[(plu[mp[i+1][1]-1]['libelle'],plu[mp[i+1][1]-1]['libelong'],plu[mp[i+1][1]-1]['typezone'])] if i+1 in mp else None for i in range(P)])
iris=A['iris']; mi=majority(A['piris'])
put('iris',[mi[i+1][1]-1 if i+1 in mi else None for i in range(P)])
sis=A['sis']; ms=majority(A['psis'])
put('sis',[ms[i+1][1]-1 if i+1 in ms and ms[i+1][0]>=5 else None for i in range(P)])
MH=A['MH'][1:]; AB=A['AB'][1:]
mh=[2 if (MH[i]>=20 or (cells[i] and MH[i]>=0.3*cells[i])) else (1 if AB[i]>=max(5,0.05*cells[i]) else 0) for i in range(P)]
# names
mon=json.load(open(U+'monuments.json'))['features']
def paths(g): return [Path(r) for p in polys_of(g) for r in p[:1]]
monP=[(m['properties']['typeass'],m['properties']['nomsuplitt'],paths(m['geometry'])) for m in mon]
mhn=[set() for _ in range(P)]
fl=np.array([i for i in range(P) if mh[i]]); pts_=np.c_[cx[fl],cy[fl]]
for ty,n,ps in monP:
    want=2 if ty=='Monument historique' else 1
    for p in ps:
        hit=p.contains_points(pts_)
        for i in fl[hit]:
            if mh[i]==want: mhn[i].add(n)
def fixm(t):
    try: return t.encode('latin-1').decode('utf-8')
    except Exception: return t
mhn=[sorted(fixm(n) for n in x)[:4] or None for x in mhn]
put('mh',mh); put('mhn',mhn)
print('regl ok', time.time()-t)
# ---------- CASIAS
cas=json.load(open(U+'casias.json'))['data']
cas=[c for c in cas if c['geom'] not in (None,'None')]
cg0=[(c['geom'] if isinstance(c['geom'],dict) else ast.literal_eval(c['geom']))['coordinates'] for c in cas]
keep=[k for k,g in enumerate(cg0) if isinstance(g,list) and len(g)>=2 and not isinstance(g[0],list)]
cas=[cas[k] for k in keep]; cg=[cg0[k] for k in keep]; print('casias pts',len(cas))
cxy=np.array([proj(g[0],g[1]) for g in cg]); tr=cKDTree(cxy)
clab=lab_at(cxy[:,0],cxy[:,1],search=10)
onp=collections.defaultdict(list)
for k,l in enumerate(clab):
    if l: onp[l-1].append(k)
d,_=tr.query(np.c_[cx,cy])
n50=[len(x) for x in tr.query_ball_point(np.c_[cx,cy],50)]
CAS=[[c['nom_etablissement'],c['statut'],c['identifiant_ssp'],c['adresse']] for c in cas]
put('casias',[onp.get(i) or None for i in range(P)]); put('casd',[int(v) for v in d]); put('cas50',n50)
# ---------- cycling
am=json.load(open(U+'amenagements.geojson'))['features']
SEC={'PISTE CYCLABLE':'piste cyclable','VOIE VERTE':'voie verte','AMENAGEMENT MIXTE PIETON VELO HORS VOIE ':'aménagement mixte piéton-vélo','BANDE CYCLABLE':'bande cyclable','DOUBLE SENS CYCLABLE BANDE':'double sens cyclable (bande)','COULOIR BUS+VELO':'couloir bus-vélo','VELO RUE':'vélorue'}
TY=list(SEC.values()); pts=[];ty=[]
for f in am:
    p=f['properties']; k=SEC.get(p['ame_d']) or SEC.get(p['ame_g'])
    if not k or not f['geometry']: continue
    a=np.array(f['geometry']['coordinates']); x,y=proj(a[:,0],a[:,1])
    for j in range(len(x)-1):
        n=max(1,int(math.hypot(x[j+1]-x[j],y[j+1]-y[j])//5)); s=np.arange(n+1)/n
        pts.append(np.c_[x[j]+(x[j+1]-x[j])*s,y[j]+(y[j+1]-y[j])*s]); ty+= [TY.index(k)]*(n+1)
pts=np.vstack(pts); ty=np.array(ty); d,j=cKDTree(pts).query(np.c_[cx,cy])
put('cyd',[int(v) for v in d]); put('cyt',[int(ty[k]) for k in j])
st=json.load(open(U+'stationnement.geojson'))['features']
sp=[];cap=[]
for f in st:
    p=f['properties']
    try: lo,la=json.loads(p['coordonneesxy'])
    except Exception: continue
    sp.append(proj(lo,la)); cap.append(float(p['capacite']) if p['capacite'] not in (None,'None','') else 0)
sp=np.array(sp); cap=np.array(cap); tr2=cKDTree(sp); d,_=tr2.query(np.c_[cx,cy])
put('vpd',[int(v) for v in d]); put('vp150',[int(cap[q].sum()) for q in tr2.query_ball_point(np.c_[cx,cy],150)])
print('prox ok', time.time()-t)
# ---------- carreaux LAEA
def laea(lon,lat):
    a=6378137.0; e=0.0818191910428158; lam0=math.radians(10); ph0=math.radians(52)
    def q(ph): s=np.sin(ph); return (1-e*e)*(s/(1-e*e*s*s)-(1/(2*e))*np.log((1-e*s)/(1+e*s)))
    qp=q(math.pi/2); b=np.arcsin(q(np.radians(lat))/qp); b0=math.asin(q(ph0)/qp); Rq=a*math.sqrt(qp/2)
    D=a*(math.cos(ph0)/math.sqrt(1-e*e*math.sin(ph0)**2))/(Rq*math.cos(b0)); dl=np.radians(lon)-lam0
    B=Rq*np.sqrt(2/(1+math.sin(b0)*np.sin(b)+math.cos(b0)*np.cos(b)*np.cos(dl)))
    return 4321000+B*D*np.cos(b)*np.sin(dl), 3210000+(B/D)*(math.cos(b0)*np.sin(b)-math.sin(b0)*np.cos(b)*np.cos(dl))
lo,la=unproj(cx,cy); E_,N_=laea(lo,la)
car=list(csv.DictReader(open('pipeline/static/carreaux_sxb.csv')))
ci={r['idcar_200m']:k for k,r in enumerate(car)}
put('car',[ci.get('CRS3035RES200mN%dE%d'%(int(n//200*200),int(e//200*200))) for e,n in zip(E_,N_)])
print('carreaux matched', sum(r['car'] is not None for r in ROW))
pickle.dump(dict(ROW=ROW,cx=cx,cy=cy,zl=zl,CAS=CAS,TY=TY,car=car,iris=iris,sis=sis,lab_at=None),open('work/out/s3.pkl','wb'))
print('done', time.time()-t)
