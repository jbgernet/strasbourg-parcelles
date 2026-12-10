import sys, json, csv, gzip, math, numpy as np, time, pickle, collections, re
sys.path.insert(0, 'pipeline')
from geo import *
import json as _j
_old=_j.JSONEncoder.default
_j.JSONEncoder.default=lambda self,o: o.item() if hasattr(o,'item') else (o.tolist() if hasattr(o,'tolist') else _old(self,o))
t=time.time(); U='work/raw/'
L = np.load('work/out/L.npy', mmap_mode='r')
PK = pickle.load(open('work/out/parcels.pkl','rb')); S = pickle.load(open('work/out/s3.pkl','rb'))
x0,y0,W,H = PK['grid']; ids=PK['ids']; P=len(ids); polys=PK['polys']; ROW=S['ROW']
YT=y0+H  # JS: X = x-x0, Y = YT-y (meters)
idx={u:i for i,u in enumerate(ids)}
def lab_at(x,y,search=0):
    c=np.floor((np.asarray(x)-x0)).astype(int); r=np.floor((np.asarray(y)-y0)).astype(int)
    ok=(c>=0)&(c<W)&(r>=0)&(r<H); out=np.zeros(len(c),dtype=np.int64); out[ok]=L[r[ok],c[ok]]
    if search:
        for k in np.where(ok&(out==0))[0]:
            r0,r1,c0,c1=max(r[k]-search,0),min(r[k]+search+1,H),max(c[k]-search,0),min(c[k]+search+1,W)
            win=np.asarray(L[r0:r1,c0:c1]); nz=np.argwhere(win>0)
            if len(nz):
                d=(nz[:,0]+r0-r[k])**2+(nz[:,1]+c0-c[k])**2; j=nz[d.argmin()]; out[k]=win[j[0],j[1]]
    return out
# ---------- BAN addresses
ban=[r for r in csv.DictReader(gzip.open(U+'ban.csv.gz','rt'),delimiter=';') if r['code_insee']=='67482']
bx,by=proj([float(r['lon']) for r in ban],[float(r['lat']) for r in ban])
bl=lab_at(bx,by,search=12)
bpi=[]
for r,l in zip(ban,bl):
    cp=r['cad_parcelles'].split('|')[0]
    bpi.append(idx[cp] if cp in idx else (l-1 if l else -1))
print('ban->parcel', sum(i>=0 for i in bpi), len(ban))
banid={r['id']:k for k,r in enumerate(ban)}
addr=collections.defaultdict(list)
def num(r): return (r['numero']+(' '+r['rep'] if r['rep'] else '')).strip()
order=sorted(range(len(ban)),key=lambda k:(ban[k]['nom_voie'],int(ban[k]['numero'] or 0),ban[k]['rep']))
for k in order:
    if bpi[k]>=0: addr[bpi[k]].append(f"{num(ban[k])} {ban[k]['nom_voie']}")
streets=sorted(set(r['nom_voie'] for r in ban)); si={s:i for i,s in enumerate(streets)}
AIDX={'s':streets,'a':[[si[ban[k]['nom_voie']],num(ban[k]),bpi[k],round(float(bx[k]-x0),1),round(float(YT-by[k]),1),ban[k]['id'][6:]] for k in order]}
json.dump(AIDX,open('adresses_index.json','w'),ensure_ascii=False,separators=(',',':'))
# street labels : axes des rues (BD TOPO, tronçons de route) ; à défaut, alignement des adresses (BAN)
import unicodedata, os
def nkey(t): return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFD',t).encode('ascii','ignore').decode().lower()).strip()
BANN={nkey(r['nom_voie']):r['nom_voie'] for r in ban}
def norm_ang(dx,dy):
    a=-math.degrees(math.atan2(dy,dx))
    while a>90: a-=180
    while a<=-90: a+=180
    return round(a)
RUES=[]
TR=[]
if os.path.exists(U+'troncons.geojson'):
    for f in json.load(open(U+'troncons.geojson')).get('features',[]):
        p=f['properties']; g=f.get('geometry')
        if not g: continue
        nm=None
        for k in ('nom_voie_ban_gauche','nom_voie_ban_droite','nom_collaboratif_gauche','nom_collaboratif_droite','nom_1_gauche','nom_1_droite'):
            v=p.get(k)
            if v and nkey(v) in BANN: nm=BANN[nkey(v)]; break
        if not nm: continue
        cs=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for c in cs:
            a_=np.array(c)[:,:2]
            if len(a_)<2: continue
            x,y=proj(a_[:,0],a_[:,1]); TR.append((nm,np.c_[x,y]))
print('troncons nommes',len(TR))
if len(TR)>2000:
    tot=collections.Counter(); 
    for nm,l in TR: tot[nm]+=np.hypot(*np.diff(l,axis=0).T).sum()
    placed=collections.defaultdict(list)
    for nm,l in sorted(TR,key=lambda t:-np.hypot(*np.diff(t[1],axis=0).T).sum()):
        d=np.hypot(*np.diff(l,axis=0).T); L_=d.sum()
        if L_<35: continue
        cum=np.r_[0,np.cumsum(d)]
        n=max(1,int(L_//260))
        for k in range(n):
            t=L_*(k+0.5)/n
            px=np.interp(t,cum,l[:,0]); py=np.interp(t,cum,l[:,1])
            if any(math.hypot(px-qx,py-qy)<220 for qx,qy in placed[nm]): continue
            if not lab_at(np.array([px]),np.array([py]),search=6)[0]: continue   # hors de Strasbourg
            t0,t1=max(0,t-18),min(L_,t+18)
            dx=np.interp(t1,cum,l[:,0])-np.interp(t0,cum,l[:,0]); dy=np.interp(t1,cum,l[:,1])-np.interp(t0,cum,l[:,1])
            first=not placed[nm]; placed[nm].append((px,py))
            lv=(0 if tot[nm]>=1500 else (1 if tot[nm]>=400 else 2)) if first else 2
            RUES.append([nm,round(float(px-x0),1),round(float(YT-py),1),norm_ang(dx,dy),lv])
    print('etiquettes sur axes',len(RUES))
else:
    pts=collections.defaultdict(list)
    for k,r in enumerate(ban): pts[r['nom_voie']].append((bx[k],by[k]))
    for nm,pp in pts.items():
        a_=np.array(pp)
        if len(a_)<2: continue
        c=a_.mean(0); u,s_,vt=np.linalg.svd(a_-c,full_matrices=False); ax=vt[0]
        pr=(a_-c)@ax; ext=pr.max()-pr.min()
        lvl=0 if len(a_)>=60 or ext>800 else (1 if len(a_)>=15 else 2)
        nseg=max(1,int(ext//450)+1); edges_=np.linspace(pr.min(),pr.max()+1e-6,nseg+1)
        for sgi in range(nseg):
            m=(pr>=edges_[sgi])&(pr<edges_[sgi+1])
            if m.sum()<1: continue
            sub=a_[m]; cc=sub.mean(0)
            d=np.linalg.svd(sub-cc,full_matrices=False)[2][0] if m.sum()>=3 else ax
            p_=sub[np.argmin(((sub-cc)**2).sum(1))]
            RUES.append([nm,round(float(p_[0]-x0),1),round(float(YT-p_[1]),1),norm_ang(d[0],d[1]),lvl if sgi==nseg//2 else 2])
json.dump(RUES,open('rues.json','w'),ensure_ascii=False,separators=(',',':'))
print('rues',len(RUES))
# ---------- DPE
dpe=list(csv.DictReader(open('work/raw/dpe.csv')))
fit=[(float(r['x']),float(r['y']),float(r['lon']),float(r['lat'])) for r in ban[::7] if r['x']]
F=np.array(fit); X=F[:,0]/1e6; Y=F[:,1]/1e6
M=np.c_[np.ones(len(X)),X,Y,X*X,X*Y,Y*Y,X**3,X*X*Y,X*Y*Y,Y**3]
clo=np.linalg.lstsq(M,F[:,2],rcond=None)[0]; cla=np.linalg.lstsq(M,F[:,3],rcond=None)[0]
print('L93 fit err m', np.abs(M@clo-F[:,2]).max()*75000, np.abs(M@cla-F[:,3]).max()*111000)
dx=np.array([float(r['coordonnee_cartographique_x_ban']) for r in dpe])/1e6; dy=np.array([float(r['coordonnee_cartographique_y_ban']) for r in dpe])/1e6
M2=np.c_[np.ones(len(dx)),dx,dy,dx*dx,dx*dy,dy*dy,dx**3,dx*dx*dy,dx*dy*dy,dy**3]
px,py=proj(M2@clo,M2@cla); dl=lab_at(px,py,search=12)
DP=collections.defaultdict(lambda: dict(c=[0]*7,yr=[],n=0))
LET='ABCDEFG'; nb=0
for k,r in enumerate(dpe):
    b=banid.get(r['identifiant_ban']); i=bpi[b] if b is not None else -1
    if i<0: i=dl[k]-1
    if i<0 or r['etiquette_dpe'] not in LET: continue
    g=DP[i]; g['c'][LET.index(r['etiquette_dpe'])]+=1; g['n']+=1; nb+=1
    try:
        y=int(float(r['annee_construction']))
        if 1500<y<2030: g['yr'].append(y)
    except: pass
print('dpe assigned', nb, len(dpe))
# ---------- IRIS indicators
log=list(csv.DictReader(open('pipeline/static/log_iris_sxb.csv'),delimiter=';'))
DIMS=['OCS','L_STAY','TDW','NRG_SRC','CARS','CARPARK','NOR','TSH','BUILD_END','UFS']
V={}
for r in log: V[(r['GEO'],r['RP_MEASURE'])+tuple(r[d] for d in DIMS)]=float(r['OBS_VALUE'] or 0)
def g(geo,meas='DWELLINGS',**kw):
    key=(geo,meas)+tuple(kw.get(d,'_T') for d in DIMS); return V.get(key)
filo={r['IRIS']:r for r in csv.DictReader(open('pipeline/static/filo_iris_sxb.csv'),delimiter=';')}
def fnum(s):
    try: return float(s.replace(',','.'))
    except: return None
def pc(a,b): return None if a is None or not b else round(100*a/b,1)
iris=S['iris']; IND=[]
def ind(k,n,t,u,y): IND.append(dict(k=k,n=n,t=t,u=u,y=y))
ind('log_tot','Logements','Logement','','2023');ind('pct_rp','Résidences principales','Logement','%','2023');ind('pct_vac','Logements vacants','Logement','%','2023')
ind('pct_app','Appartements','Logement','%','2023');ind('pct_proprio','Ménages propriétaires','Logement','%','2023');ind('pct_locprive','Locataires du privé (vide)','Logement','%','2023')
ind('pct_hlm','Locataires HLM','Logement','%','2023');ind('pct_meuble','Locataires en meublé','Logement','%','2023')
ind('pct_av1946','Résidences principales construites avant 1946','Bâti','%','2023');ind('pct_4670','… entre 1946 et 1970','Bâti','%','2023');ind('pct_ap2006','… depuis 2006','Bâti','%','2023')
ind('pct_100m2','Résidences principales de 100 m² ou plus','Bâti','%','2023');ind('pct_lt40','… de moins de 40 m²','Bâti','%','2023')
ind('pers_log','Personnes par résidence principale','Ménages','','2023');ind('pct_emm2','Ménages installés depuis moins de 2 ans','Ménages','%','2023');ind('pct_emm10','… depuis 10 ans ou plus','Ménages','%','2023')
ind('pct_sansvoit','Ménages sans voiture','Mobilité','%','2023');ind('pct_parking','Ménages avec une place de stationnement','Mobilité','%','2023')
ind('pct_gaz','Chauffage principal au gaz de ville','Énergie','%','2023');ind('pct_elec','Chauffage principal à l’électricité','Énergie','%','2023');ind('pct_fioul','Chauffage principal au fioul','Énergie','%','2023')
ind('rev_med','Revenu disponible médian par unité de consommation','Revenus','€','2021');ind('tx_pauv','Taux de pauvreté','Revenus','%','2021');ind('rap_interdec','Rapport interdécile (D9/D1)','Revenus','','2021')
ind('pct_prest','Part des prestations sociales dans le revenu','Revenus','%','2021')
ind('dpe_n','DPE de logements enregistrés (2021–2026)','DPE','','2026');ind('dpe_fg','DPE classés F ou G','DPE','%','2026');ind('dpe_ab','DPE classés A ou B','DPE','%','2026')
feats=[]
iris_of=[r['iris'] for r in ROW]
dpe_iris=collections.defaultdict(lambda:[0]*7)
for i,gq in DP.items():
    q=iris_of[i]
    if q is not None:
        for j in range(7): dpe_iris[q][j]+=gq['c'][j]
def simp(r,tol):
    # Douglas-Peucker on Nx2 array (closed ring)
    if len(r)<=4: return r
    keep=np.zeros(len(r),bool); keep[0]=keep[-1]=True; st=[(0,len(r)-1)]
    while st:
        a,b=st.pop()
        if b<=a+1: continue
        p=r[a];q=r[b];seg=q-p;l=np.hypot(*seg)
        d=np.abs(seg[0]*(r[a+1:b,1]-p[1])-seg[1]*(r[a+1:b,0]-p[0]))/l if l>0 else np.hypot(*(r[a+1:b]-p).T)
        k=np.argmax(d)
        if d[k]>tol: keep[a+1+k]=True; st+= [(a,a+1+k),(a+1+k,b)]
    out=r[keep]
    return out if len(out)>=4 else r
for qi,ir in enumerate(iris):
    c=ir['code_iris']; tot=g(c); rp=g(c,OCS='DW_MAIN'); v={}
    v['log_tot']=round(tot) if tot else None; v['pct_rp']=pc(rp,tot); v['pct_vac']=pc(g(c,OCS='DW_VAC'),tot)
    v['pct_app']=pc(g(c,TDW='2'),g(c))
    v['pct_proprio']=pc(g(c,OCS='DW_MAIN',TSH='100'),rp); v['pct_locprive']=pc(g(c,OCS='DW_MAIN',TSH='211'),rp)
    v['pct_hlm']=pc(g(c,OCS='DW_MAIN',TSH='221'),rp); v['pct_meuble']=pc(g(c,OCS='DW_MAIN',TSH='212_222'),rp)
    be=lambda k:g(c,OCS='DW_MAIN',BUILD_END=k) or 0
    v['pct_av1946']=pc(be('Y_LT1919')+be('Y1919T1945'),rp); v['pct_4670']=pc(be('Y1946T1970'),rp); v['pct_ap2006']=pc(be('Y2006TAAAA'),rp)
    uf=lambda k:g(c,OCS='DW_MAIN',UFS=k) or 0
    v['pct_100m2']=pc(uf('100T119')+uf('GE120'),rp); v['pct_lt40']=pc(uf('LT30')+uf('30T39'),rp)
    pop=g(c,'DWELLINGS_POPSIZE',OCS='DW_MAIN'); v['pers_log']=round(pop/rp,2) if pop and rp else None
    ls=lambda k:g(c,'DWELLING_L_STAY',OCS='DW_MAIN',L_STAY=k) or 0
    lt=sum(ls(k) for k in ['Y_LT2','Y2T4','Y5T9','Y_GE10']); v['pct_emm2']=pc(ls('Y_LT2'),lt); v['pct_emm10']=pc(ls('Y_GE10'),lt)
    v['pct_sansvoit']=pc(g(c,OCS='DW_MAIN',CARS='C0'),rp); v['pct_parking']=pc(g(c,OCS='DW_MAIN',CARPARK='1'),rp)
    v['pct_gaz']=pc(g(c,OCS='DW_MAIN',NRG_SRC='TOWN_GAS'),rp); v['pct_elec']=pc(g(c,OCS='DW_MAIN',NRG_SRC='ELC'),rp); v['pct_fioul']=pc(g(c,OCS='DW_MAIN',NRG_SRC='OIL'),rp)
    f=filo.get(c,{})
    v['rev_med']=fnum(f.get('DISP_MED21','')); v['tx_pauv']=fnum(f.get('DISP_TP6021','')); v['rap_interdec']=fnum(f.get('DISP_RD21','')); v['pct_prest']=fnum(f.get('DISP_PPSOC21',''))
    dc=dpe_iris.get(qi); n=sum(dc) if dc else 0
    v['dpe_n']=n or None; v['dpe_fg']=pc(dc[5]+dc[6],n) if n>=20 else None; v['dpe_ab']=pc(dc[0]+dc[1],n) if n>=20 else None
    geom=[]
    for poly in polys_of(json.load(open(U+'iris.json'))['features'][qi]['geometry']) if False else []: pass
    feats.append(dict(code=qi,nom=ir['nom_iris'],ic=c,typ=ir['type_iris'],v=v))
irisF=json.load(open(U+'iris.json'))['features']
for qi,f in enumerate(irisF):
    gg=[]
    for poly in polys_of(f['geometry']):
        rr=[]
        for r in poly:
            r2=simp(r,4.0); lo,la=unproj(r2[:,0],r2[:,1]); rr.append([[round(float(a),5),round(float(b),5)] for a,b in zip(lo,la)])
        gg.append(rr)
    feats[qi]['geom']=gg
themes=[]; [themes.append(i['t']) for i in IND if i['t'] not in themes]
QD=dict(feats=feats,ind=IND,themes=themes,sg=[f['code'] for f in feats])
json.dump(QD,open('work/out/quartiers.json','w'),ensure_ascii=False,separators=(',',':'))
print('iris ok', time.time()-t)
# ---------- carreaux table
car=S['car']; used=sorted(set(r['car'] for r in ROW if r['car'] is not None)); cmap={c:k for k,c in enumerate(used)}
def cf(r,k): 
    try: return float(r[k])
    except: return 0.0
CAR=[]
for c in used:
    r=car[c]; ind_=cf(r,'ind'); men=cf(r,'men'); lg=sum(cf(r,k) for k in ['log_av45','log_45_70','log_70_90','log_ap90','log_inc'])
    CAR.append([round(ind_), round(cf(r,'ind_snv')/ind_) if ind_ else None, pc(cf(r,'men_prop'),men), pc(cf(r,'log_soc'),lg), pc(cf(r,'men_pauv'),men),
      pc(cf(r,'ind_0_3')+cf(r,'ind_4_5')+cf(r,'ind_6_10'),ind_), pc(cf(r,'men_1ind'),men), pc(cf(r,'men_fmp'),men), pc(cf(r,'ind_65_79')+cf(r,'ind_80p'),ind_), int(r['i_est_200'] or 0)])
# ---------- rows
COLS=['id','voie','fpo','fdeg','jmin','jmax','nmin','nmax','rl','fl','rn','fn','surf','bati','libre','emp','fac','front','jard','angle','log','nbat','etg','haut','usage','annee',
      'dpe','dpeyr','inon','inonp','nappe','nappep','plu','mh','mhn','sis','casias','casd','cas50','cyd','cyt','vpd','vp150','iris','car','nadr']
USE=sorted(set(r['usage'] for r in ROW if r['usage']))
rows=[]; MHN={}; ORI=['N','NE','E','SE','S','SO','O','NO']
for i,r in enumerate(ROW):
    d=DP.get(i); a=addr.get(i,[])
    rr=dict(r); rr['id']=ids[i][8:]; rr['usage']=USE.index(r['usage']) if r['usage'] else None
    rr['dpe']=d['c'] if d else None; rr['dpeyr']=int(np.median(d['yr'])) if d and d['yr'] else None
    rr['car']=cmap[r['car']] if r['car'] is not None else None
    rr['nadr']=len(a)
    rr['mhn']=[MHN.setdefault(n,len(MHN)) for n in r['mhn']] if r['mhn'] else None
    rr['front']=ORI.index(r['front']) if r['front'] else None; rr['jard']=ORI.index(r['jard']) if r['jard'] else None
    rows.append([rr[c] for c in COLS])
import datetime, os
ST=json.load(open('work/status.json')) if os.path.exists('work/status.json') else {}
meta=dict(maj=ST.get('date',datetime.date.today().isoformat()),src=ST.get('sources',{}),cols=COLS,usage=USE,plu=[list(z) for z in S['zl']],cas=S['CAS'],cyt=S['TY'],sis=[[s['nom'],s['fiche_risque']] for s in S['sis']],car=CAR,
  iris=[[f['nom'],f['ic']] for f in feats],mhn=list(MHN))
json.dump(dict(meta=meta,rows=rows),open('parcelles.json','w'),ensure_ascii=False,separators=(',',':'))
# ---------- geometry
GE=[]; nv=0
for P_ in polys:
    pr=[]
    for poly in P_:
        for r in poly:
            r2=simp(r,0.3)[:-1]; X=np.rint((r2[:,0]-x0)*10).astype(int); Y=np.rint((YT-r2[:,1])*10).astype(int)
            fl=np.empty(2*len(X),int); fl[0::2]=np.r_[X[0],np.diff(X)]; fl[1::2]=np.r_[Y[0],np.diff(Y)]
            pr.append(fl.tolist()); nv+=len(X)
    GE.append(pr)
json.dump(dict(w=W,h=H,p=GE),open('parcelles_geo.json','w'),separators=(',',':'))
print('vertices',nv,'done',time.time()-t)
