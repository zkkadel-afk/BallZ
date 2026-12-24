"""Build dist/world/world-geo-data.js for Spin the World's "where am I?" lookup.

Source: Natural Earth (public domain) 1:50m admin-0 countries and 1:110m marine
polygons, from https://github.com/nvkelso/natural-earth-vector (geojson/).
Usage: python3 -I scripts/build-world-geo.py <countries-50m.geojson> <marine-110m.geojson> dist/world/world-geo-data.js
Coordinates are simplified (Douglas-Peucker) and stored as delta-encoded
integers in 1/100 degree, so the whole world is a small lazy file."""
import json, sys

Q = 100           # units per degree (0.01°)
TOL = 0.012       # simplification tolerance in degrees

# Kid-facing names. `say` is the exact text Ryan speaks after "You found ".
RENAME = {
 'United States of America':'the United States','Antigua and Barb.':'Antigua and Barbuda','Bosnia and Herz.':'Bosnia and Herzegovina',
 'British Virgin Is.':'the British Virgin Islands','Cayman Is.':'the Cayman Islands','Central African Rep.':'the Central African Republic',
 'Congo':'the Republic of the Congo','Dem. Rep. Congo':'the Democratic Republic of the Congo','Cook Is.':'the Cook Islands',
 'Dominican Rep.':'the Dominican Republic','Eq. Guinea':'Equatorial Guinea','Faeroe Is.':'the Faroe Islands','Falkland Is.':'the Falkland Islands',
 'Fr. Polynesia':'French Polynesia','Gambia':'the Gambia','Marshall Is.':'the Marshall Islands','N. Mariana Is.':'the Northern Mariana Islands',
 'S. Sudan':'South Sudan','Solomon Is.':'the Solomon Islands','St-Barthélemy':'Saint Barthélemy','St-Martin':'Saint Martin',
 'St. Kitts and Nevis':'Saint Kitts and Nevis','St. Pierre and Miquelon':'Saint Pierre and Miquelon','St. Vin. and Gren.':'Saint Vincent and the Grenadines',
 'São Tomé and Principe':'São Tomé and Príncipe','Turks and Caicos Is.':'the Turks and Caicos Islands','U.S. Virgin Is.':'the U.S. Virgin Islands',
 'United Arab Emirates':'the United Arab Emirates','United Kingdom':'the United Kingdom','Vatican':'Vatican City','W. Sahara':'Western Sahara',
 'Wallis and Futuna Is.':'Wallis and Futuna','eSwatini':'Eswatini','Åland':'the Åland Islands','Bahamas':'the Bahamas','Maldives':'the Maldives',
 'Netherlands':'the Netherlands','Philippines':'the Philippines','Seychelles':'the Seychelles','Isle of Man':'the Isle of Man','Macao':'Macau',
 'Pitcairn Is.':'the Pitcairn Islands',
}
MERGE = {'N. Cyprus':'Cyprus','Somaliland':'Somalia'}
# Tiny or unnamed-for-kids areas: a landing there names the sea around it.
SKIP = {'Ashmore and Cartier Is.','Br. Indian Ocean Ter.','Indian Ocean Ter.','Heard I. and McDonald Is.','Fr. S. Antarctic Lands','S. Geo. and the Is.','Siachen Glacier'}
WATER = {
 'North Pacific Ocean':'the Pacific Ocean','South Pacific Ocean':'the Pacific Ocean','North Atlantic Ocean':'the Atlantic Ocean','South Atlantic Ocean':'the Atlantic Ocean',
 'INDIAN OCEAN':'the Indian Ocean','SOUTHERN OCEAN':'the Southern Ocean','Arctic Ocean':'the Arctic Ocean',
}
# Seas whose English name is contested: a landing there names the ocean instead.
OCEAN_OF = {'Sea of Japan':'the Pacific Ocean','Persian Gulf':'the Indian Ocean','Gulf of Mexico':'the Atlantic Ocean'}

def dp(pts, tol):
    if len(pts) < 4: return pts
    keep = [False]*len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts)-1)]
    while stack:
        a, b = stack.pop(); (x1,y1),(x2,y2) = pts[a], pts[b]; dx, dy = x2-x1, y2-y1; L = (dx*dx+dy*dy)**.5
        best, bi = -1, -1
        for i in range(a+1, b):
            x, y = pts[i]
            d = abs(dy*x-dx*y+x2*y1-y2*x1)/L if L else ((x-x1)**2+(y-y1)**2)**.5
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; stack += [(a,bi),(bi,b)]
    return [p for p,k in zip(pts,keep) if k]

def rings(geom):
    polys = geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
    out = []
    for poly in polys:
        for j, ring in enumerate(poly):
            r = dp([(x,y) for x,y in ring], TOL)
            q = []
            for x,y in r:
                p = (round(x*Q), round(y*Q))
                if not q or q[-1] != p: q.append(p)
            if len(q) >= 4: out.append(q)
    return out

def enc(q):
    flat = [q[0][0], q[0][1]]
    for (a,b),(c,d) in zip(q, q[1:]): flat += [c-a, d-b]
    return flat

def main(countries, marine, dest):
    regions = {}
    def add(name, kind, cc, cont, geom):
        r = regions.setdefault(name, {'name':name, 'kind':kind, 'cc':cc, 'cont':cont, 'rings':[]})
        r['rings'] += rings(geom)
    for f in json.load(open(countries, encoding='utf-8'))['features']:
        p = f['properties']; n = p['NAME']
        if n in SKIP: continue
        n = MERGE.get(n, n); cc = p['ISO_A2_EH'] if len(p['ISO_A2_EH'])==2 else ''
        if n in MERGE.values(): cc = {'Cyprus':'CY','Somalia':'SO'}[n]
        add(RENAME.get(n, n), 'land', cc, p['CONTINENT'], f['geometry'])
    for f in json.load(open(marine, encoding='utf-8'))['features']:
        n = f['properties']['name']
        kind = 'ocean' if f['properties']['featurecla']=='ocean' or n in OCEAN_OF else 'sea'
        if n in OCEAN_OF: n = OCEAN_OF[n]; add(n, kind, '', '', f['geometry']); continue
        add(WATER.get(n, n if n.endswith(' Bay') else 'the '+n), kind, '', '', f['geometry'])
    out = []
    for r in sorted(regions.values(), key=lambda r:(r['kind']!='land', r['name'])):
        out.append([r['name'], r['kind'], r['cc'], r['cont'], [enc(q) for q in r['rings']]])
    js = ('/* Generated by scripts/build-world-geo.py from Natural Earth (public domain).\n'
          '   [name as spoken after "You found", kind, flag code, continent, rings]. Rings are\n'
          '   delta-encoded [lng,lat] in 1/'+str(Q)+' degree. Do not edit by hand. */\n'
          'globalThis.BallZWorldGeoData={q:'+str(Q)+',regions:'+json.dumps(out, ensure_ascii=False, separators=(',',':'))+'};\n')
    open(dest, 'w', encoding='utf-8').write(js)
    print(len(out), 'regions', sum(len(r[4]) for r in out), 'rings', len(js)//1024, 'KB')

main(*sys.argv[1:4])
