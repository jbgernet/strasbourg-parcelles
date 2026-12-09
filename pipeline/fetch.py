"""Télécharge toutes les sources dans work/raw/.
Sources « critiques » (cadastre, bâtiments, adresses, DPE) : en cas d'échec, on arrête tout
et le site garde ses données précédentes. Autres sources : on reprend la copie de pipeline/cache/.
Usage : python pipeline/fetch.py [--offline DOSSIER]   (--offline : copie des fichiers locaux, pour test)"""
import json, os, sys, gzip, time, csv, io, shutil, datetime, urllib.request, urllib.parse

RAW = 'work/raw'; CACHE = 'pipeline/cache'
os.makedirs(RAW, exist_ok=True)
STATUS = {}
OFFLINE = sys.argv[sys.argv.index('--offline') + 1] if '--offline' in sys.argv else None
UA = {'User-Agent': 'strasbourg-parcelles (GitHub Actions; données ouvertes)'}
INSEE = '67482'

def get(url, tries=4, timeout=300):
    if OFFLINE: raise RuntimeError('hors ligne')
    err = None
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception as e:
            err = e; time.sleep(5 * (k + 1))
    raise RuntimeError(f'{url[:120]} : {err}')

def getjson(url): return json.loads(get(url))

def save_json(name, obj):
    with open(os.path.join(RAW, name), 'w') as f: json.dump(obj, f)

def wfs(typename, cql=None, bbox=None, sort=None, props=None, count=5000):
    base = 'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326'
    q = f'{base}&TYPENAMES={typename}&COUNT={count}'
    if cql: q += '&CQL_FILTER=' + urllib.parse.quote(cql)
    if bbox: q += '&BBOX=' + bbox
    if sort: q += '&SORTBY=' + sort
    if props: q += '&PROPERTYNAME=' + props
    feats = []; start = 0
    while True:
        d = getjson(f'{q}&STARTINDEX={start}')
        f = d.get('features', [])
        feats += f
        if len(f) < count: break
        start += count
    return {'type': 'FeatureCollection', 'features': feats}

def ods(ids, search, need):
    """Export GeoJSON de data.strasbourg.eu : essaie les identifiants connus, sinon cherche dans le catalogue
    un jeu dont les champs contiennent `need`."""
    B = 'https://data.strasbourg.eu/api/explore/v2.1/catalog/datasets'
    tried = list(ids)
    try:
        cat = getjson(f'{B}?limit=50&where=' + urllib.parse.quote(f'search("{search}")'))
        for r in cat.get('results', []):
            names = {f['name'] for f in r.get('fields', [])}
            if set(need) <= names and r['dataset_id'] not in tried: tried.append(r['dataset_id'])
    except Exception: pass
    for i in tried:
        try:
            d = getjson(f'{B}/{i}/exports/geojson')
            F = d.get('features', [])
            if F and set(need) <= set(F[0].get('properties', {})):
                return d, i
        except Exception: continue
    raise RuntimeError('aucun jeu trouvé parmi ' + ', '.join(tried))

def georisques(path):
    out = []; page = 1
    while True:
        d = getjson(f'https://georisques.gouv.fr/api/v1/ssp/{path}?code_insee={INSEE}&page_size=1000&page={page}')
        data = d.get('data', [])
        out += data
        if not data or len(out) >= (d.get('results') or 0) or len(data) < 1000: break
        page += 1
    return {'results': len(out), 'data': out}

def dpe():
    sel = 'numero_dpe,date_etablissement_dpe,etiquette_dpe,etiquette_ges,adresse_ban,identifiant_ban,surface_habitable_logement,annee_construction,type_batiment,coordonnee_cartographique_x_ban,coordonnee_cartographique_y_ban'
    url = ('https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?size=10000&select=' + sel +
           '&qs=' + urllib.parse.quote(f'code_insee_ban:{INSEE}'))
    rows = {}; total = None
    while url:
        d = getjson(url); total = d.get('total', total)
        for r in d.get('results', []): rows[r.get('numero_dpe')] = r
        url = d.get('next')
    cols = sel.split(',')
    with open(os.path.join(RAW, 'dpe.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction='ignore'); w.writeheader()
        for r in rows.values(): w.writerow({c: r.get(c, '') for c in cols})
    return len(rows)

def check_fc(d, mini):
    n = len(d.get('features', []))
    if n < mini: raise RuntimeError(f'{n} objets seulement (minimum attendu {mini})')
    return n

def step(name, fn, critical=False, optional=False):
    t = time.time()
    try:
        info = fn()
        STATUS[name] = {'ok': True, 'info': info}
        gz = os.path.join(CACHE, name + '.gz')
        if not critical and not os.path.exists(gz) and not OFFLINE:   # première réussite : copie de secours
            os.makedirs(CACHE, exist_ok=True)
            with open(os.path.join(RAW, name), 'rb') as a, gzip.open(gz, 'wb', 6) as b: shutil.copyfileobj(a, b)
        print(f'OK   {name} : {info} ({time.time()-t:.0f} s)', flush=True)
    except Exception as e:
        if OFFLINE:
            src = os.path.join(OFFLINE, name)
            if os.path.exists(src):
                shutil.copy(src, os.path.join(RAW, name)); STATUS[name] = {'ok': True, 'info': 'copie locale'}; print('LOC ', name); return
        if critical:
            print(f'ÉCHEC CRITIQUE {name} : {e}', flush=True); sys.exit(1)
        gz = os.path.join(CACHE, name + '.gz')
        if not os.path.exists(gz):
            if optional:
                save_json(name, {'type': 'FeatureCollection', 'features': []})
                STATUS[name] = {'ok': False, 'info': f'indisponible, solution de repli utilisée ({e})'[:300]}
                print(f'REPLI {name} : {e}', flush=True); return
            print(f'ÉCHEC {name} sans copie de secours : {e}', flush=True); sys.exit(1)
        with gzip.open(gz, 'rb') as a, open(os.path.join(RAW, name), 'wb') as b: shutil.copyfileobj(a, b)
        STATUS[name] = {'ok': False, 'info': f'copie de secours ({e})'[:300]}
        print(f'SECOURS {name} : {e}', flush=True)

def parcels():
    d = wfs('CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle', cql=f"code_insee='{INSEE}'", sort='idu')
    n = check_fc(d, 45000); save_json('parcelles.geojson', d); return n
def batiments():
    d = wfs('BDTOPO_V3:batiment', bbox='48.49,7.68,48.65,7.84,urn:ogc:def:crs:EPSG::4326', sort='cleabs',
            props='cleabs,usage_1,usage_2,nombre_de_logements,nombre_d_etages,hauteur,date_d_apparition,etat_de_l_objet,geometrie')
    n = check_fc(d, 75000); save_json('batiments.geojson', d); return n
def ban():
    b = get('https://adresse.data.gouv.fr/data/ban/adresses/latest/csv/adresses-67.csv.gz')
    n = sum(1 for l in gzip.decompress(b).decode('utf-8').splitlines() if f';{INSEE};' in l)
    if n < 25000: raise RuntimeError(f'{n} adresses seulement')
    open(os.path.join(RAW, 'ban.csv.gz'), 'wb').write(b); return n
def dpe_step():
    n = dpe()
    if n < 90000: raise RuntimeError(f'{n} DPE seulement')
    return n
def simple(name, fn, mini):
    def f():
        d = fn(); n = check_fc(d, mini); save_json(name, d); return n
    return f
def odsstep(name, ids, search, need, mini):
    def f():
        d, i = ods(ids, search, need); n = check_fc(d, mini); save_json(name, d); return f'{n} ({i})'
    return f
def geor(name, path, mini):
    def f():
        d = georisques(path)
        if len(d['data']) < mini: raise RuntimeError(f"{len(d['data'])} sites seulement")
        save_json(name, d); return len(d['data'])
    return f

step('parcelles.geojson', parcels, critical=True)
step('batiments.geojson', batiments, critical=True)
step('ban.csv.gz', ban, critical=True)
step('dpe.csv', dpe_step, critical=True)
step('plu.json', simple('plu.json', lambda: wfs('wfs_du:zone_urba', cql="partition='DU_246700488'", sort='gid'), 1500))
step('monuments.json', simple('monuments.json', lambda: wfs('wfs_sup:assiette_sup_s', cql="partition='172014607_SUP_67_AC1'", sort='gid'), 500))
step('iris.json', simple('iris.json', lambda: wfs('STATISTICALUNITS.IRIS:contours_iris', cql=f"code_insee='{INSEE}'"), 100))
step('casias.json', geor('casias.json', 'casias', 1000))
step('sis.json', geor('sis.json', 'conclusions_sis', 5))
def troncons():
    d = wfs('BDTOPO_V3:troncon_de_route', bbox='48.49,7.68,48.65,7.84,urn:ogc:def:crs:EPSG::4326', sort='cleabs')
    n = check_fc(d, 5000)
    P = d['features'][0]['properties']
    if not any(k in P for k in ('nom_voie_ban_gauche', 'nom_collaboratif_gauche', 'nom_1_gauche')): raise RuntimeError('champs de nom absents')
    keep = [k for k in P if k.startswith('nom_') or k in ('importance', 'nature', 'cleabs')]
    for x in d['features']: x['properties'] = {k: x['properties'].get(k) for k in keep}
    save_json('troncons.geojson', d); return n
step('troncons.geojson', troncons, optional=True)
NOISE = ['millesime', 'periode', 'valeur']
step('bruit_route_lden.geojson', odsstep('bruit_route_lden.geojson', ['bruit_route_a_ld_2022', 'bruit_route_a_lden_2022'], 'bruit route', NOISE, 2))
step('bruit_route_ln.geojson', odsstep('bruit_route_ln.geojson', ['bruit_route_a_ln_2022'], 'bruit route', NOISE, 2))
step('bruit_fer_lden.geojson', odsstep('bruit_fer_lden.geojson', ['bruit_fer_a_ld_2022', 'bruit_fer_a_lden_2022'], 'bruit fer', NOISE, 2))
step('bruit_fer_ln.geojson', odsstep('bruit_fer_ln.geojson', ['bruit_fer_a_ln_2022'], 'bruit fer', NOISE, 2))
step('ppri_ipd.geojson', odsstep('ppri_ipd.geojson', ['ppri-zonage-ipd'], 'ppri zonage', ['id_zone', 'nom', 'texte', 'urlpdf'], 500))
step('ppri_rn.geojson', odsstep('ppri_rn.geojson', ['ppri-zonage-rn'], 'ppri nappe', ['id_zone', 'nom', 'texte'], 1000))
step('stationnement.geojson', odsstep('stationnement.geojson', ['stationnementcyclable_ville_et_eurometropole_de_strasbourg'], 'stationnement cyclable', ['coordonneesxy', 'capacite'], 2000))
step('amenagements.geojson', odsstep('amenagements.geojson', ['amenagements_cyclables', 'amenagements-cyclables', 'amenagements_cyclables_b'], 'amenagements cyclables', ['ame_d', 'ame_g', 'statut_d'], 3000))

# Les sources critiques doivent rester cohérentes avec la version précédente
prev = 'parcelles.json'
if os.path.exists(prev):
    try:
        old = len(json.load(open(prev))['rows']); new = len(json.load(open(os.path.join(RAW, 'parcelles.geojson')))['features'])
        if abs(new - old) > 0.05 * old: print(f'Nombre de parcelles suspect : {old} → {new}'); sys.exit(1)
    except (KeyError, ValueError): pass
json.dump({'date': datetime.date.today().isoformat(), 'sources': STATUS}, open('work/status.json', 'w'), ensure_ascii=False, indent=1)
print('Téléchargements terminés.')
