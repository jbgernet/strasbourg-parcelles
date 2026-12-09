import numpy as np, json, math
LON0, LAT0 = 7.75, 48.58
_p = math.radians(LAT0)
MLAT = 111132.954 - 559.822*math.cos(2*_p) + 1.175*math.cos(4*_p)
MLON = 111412.84*math.cos(_p) - 93.5*math.cos(3*_p)
def proj(lon, lat):
    return (np.asarray(lon)-LON0)*MLON, (np.asarray(lat)-LAT0)*MLAT
def unproj(x, y):
    return np.asarray(x)/MLON+LON0, np.asarray(y)/MLAT+LAT0

def polys_of(geom):
    """list of polygons; polygon = list of rings (np arrays Nx2 in meters), orientation normalised (outer CCW, holes CW)"""
    if geom is None: return []
    t = geom['type']; c = geom['coordinates']
    if t == 'Polygon': c = [c]
    elif t != 'MultiPolygon': return []
    out = []
    for poly in c:
        rs = []
        for k, r in enumerate(poly):
            a = np.asarray(r, dtype=float)[:, :2]
            if len(a) < 3: continue
            x, y = proj(a[:, 0], a[:, 1])
            a = np.column_stack([x, y])
            if not np.allclose(a[0], a[-1]): a = np.vstack([a, a[:1]])
            ar = 0.5*np.sum(a[:-1, 0]*a[1:, 1]-a[1:, 0]*a[:-1, 1])
            if (k == 0) != (ar > 0): a = a[::-1]
            rs.append(a)
        if rs: out.append(rs)
    return out

def edges(polys_list, weights):
    """polys_list: list (per feature) of list of polygons. returns X1,Y1,X2,Y2,W with signed weights"""
    X1=[];Y1=[];X2=[];Y2=[];W=[]
    for polys, w in zip(polys_list, weights):
        for poly in polys:
            for r in poly:
                X1.append(r[:-1,0]);Y1.append(r[:-1,1]);X2.append(r[1:,0]);Y2.append(r[1:,1]);W.append(np.full(len(r)-1, float(w)))
    if not X1: return None
    X1=np.concatenate(X1);Y1=np.concatenate(Y1);X2=np.concatenate(X2);Y2=np.concatenate(Y2);W=np.concatenate(W)
    k = Y1 != Y2
    X1,Y1,X2,Y2,W = X1[k],Y1[k],X2[k],Y2[k],W[k]
    sgn = np.where(Y2 < Y1, 1.0, -1.0)   # down edge +w (CCW interior positive)
    return dict(x1=X1,y1=Y1,x2=X2,y2=Y2,w=W*sgn,ymin=np.minimum(Y1,Y2),ymax=np.maximum(Y1,Y2),xmin=np.minimum(X1,X2))

class Grid:
    def __init__(s, x0, y0, W, H, res=1.0, tile=2000):
        s.x0,s.y0,s.W,s.H,s.res,s.tile=x0,y0,W,H,res,tile
    def tiles(s):
        for R0 in range(0, s.H, s.tile):
            for C0 in range(0, s.W, s.tile):
                yield R0, min(R0+s.tile, s.H), C0, min(C0+s.tile, s.W)
    def raster(s, E, R0, R1, C0, C1):
        """returns float array (R1-R0, C1-C0) of winding-weighted sums"""
        h, w = R1-R0, C1-C0
        if E is None: return np.zeros((h, w))
        res = s.res
        ty0 = s.y0 + R0*res; ty1 = s.y0 + R1*res; tx1 = s.x0 + C1*res
        m = (E['ymax'] > ty0) & (E['ymin'] < ty1) & (E['xmin'] < tx1)
        if not m.any(): return np.zeros((h, w))
        x1,y1,x2,y2,wt,ymn,ymx = (E[k][m] for k in ('x1','y1','x2','y2','w','ymin','ymax'))
        ra = np.ceil((ymn - s.y0)/res - 0.5).astype(np.int64)
        rb = np.ceil((ymx - s.y0)/res - 0.5).astype(np.int64)
        ra = np.maximum(ra, R0); rb = np.minimum(rb, R1)
        n = rb - ra; k = n > 0
        x1,y1,x2,y2,wt,ra,n = x1[k],y1[k],x2[k],y2[k],wt[k],ra[k],n[k]
        if not len(n): return np.zeros((h, w))
        idx = np.repeat(np.arange(len(n)), n)
        off = np.cumsum(n) - n
        r = ra[idx] + (np.arange(idx.size) - off[idx])
        yc = s.y0 + (r + 0.5)*res
        xi = x1[idx] + (yc - y1[idx])*(x2[idx]-x1[idx])/(y2[idx]-y1[idx])
        c = np.ceil((xi - s.x0)/res - 0.5).astype(np.int64) - C0
        c = np.clip(c, 0, w)
        acc = np.bincount((r - R0)*(w+1) + c, weights=wt[idx], minlength=h*(w+1)).reshape(h, w+1)
        return np.cumsum(acc, axis=1)[:, :w]
    def cell_xy(s, R0, R1, C0, C1):
        xs = s.x0 + (np.arange(C0, C1)+0.5)*s.res
        ys = s.y0 + (np.arange(R0, R1)+0.5)*s.res
        return xs, ys
