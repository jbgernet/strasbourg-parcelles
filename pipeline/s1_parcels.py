import sys, json, numpy as np, time, pickle
sys.path.insert(0, 'pipeline')
from geo import *
t=time.time()
d = json.load(open('work/raw/parcelles.geojson'))
F = sorted(d['features'], key=lambda f: f['properties']['idu'])
ids = [f['properties']['idu'] for f in F]
cont = [f['properties'].get('contenance') for f in F]
polys = [polys_of(f['geometry']) for f in F]
print('loaded', len(F), time.time()-t)
allxy = np.vstack([r for P in polys for p in P for r in p])
x0, y0 = np.floor(allxy.min(0)) - 20
x1, y1 = np.ceil(allxy.max(0)) + 20
G = Grid(x0, y0, int(x1-x0), int(y1-y0))
print('grid', G.W, G.H)
E = edges(polys, np.arange(1, len(F)+1))
L = np.zeros((G.H, G.W), dtype=np.int32)
for R0,R1,C0,C1 in G.tiles():
    a = G.raster(E, R0,R1,C0,C1)
    L[R0:R1, C0:C1] = np.rint(a).astype(np.int32)
bad = (L < 0) | (L > len(F))
print('bad cells', bad.sum()); L[bad] = 0
cnt = np.bincount(L.ravel(), minlength=len(F)+1)
np.save('work/out/L.npy', L)
pickle.dump(dict(ids=ids, cont=cont, polys=polys, grid=(x0,y0,G.W,G.H)), open('work/out/parcels.pkl','wb'))
c = np.array([float(v) if v is not None else np.nan for v in cont])
r = cnt[1:]/c
print('cells/contenance median', np.nanmedian(r), 'zero-cell parcels', (cnt[1:]==0).sum(), 'time', time.time()-t)
print('pct within 15%', np.nanmean(np.abs(r-1)<0.15))
