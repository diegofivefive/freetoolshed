"""Pack downloaded catalogs into compact base64 blobs for the simulator HTML.
Usage: python3 -I pack.py <data_dir> <out_js>
"""
import sys, json, math, struct, base64

data_dir, out_js = sys.argv[1], sys.argv[2]
MAG_LIMIT = 6.5

# ---------- Stars (Yale BSC5, fixed-width) ----------
stars = []
with open(f"{data_dir}/bsc5.dat", "r", encoding="latin-1") as f:
    for line in f:
        try:
            rah, ram, ras = int(line[75:77]), int(line[77:79]), float(line[79:83])
            sgn = -1 if line[83] == '-' else 1
            ded, dem, des = int(line[84:86]), int(line[86:88]), int(line[88:90])
            vmag = float(line[102:107])
        except ValueError:
            continue  # novae / entries without J2000 position
        bvs = line[109:114].strip()
        bv = float(bvs) if bvs else 0.6
        if vmag > MAG_LIMIT:
            continue
        ra = (rah + ram / 60 + ras / 3600) * 15
        dec = sgn * (ded + dem / 60 + des / 3600)
        hr = int(line[0:4])
        stars.append((ra, dec, vmag, bv, hr))

stars.sort(key=lambda s: s[2])  # brightest first
buf = bytearray()
for ra, dec, m, bv, hr in stars:
    buf += struct.pack('<HhBb',
                       int(round(ra / 360 * 65535)) % 65536,
                       int(round(dec / 90 * 32767)),
                       max(0, min(255, int(round((m + 1.6) * 30)))),
                       max(-127, min(127, int(round(bv * 50)))))
star_b64 = base64.b64encode(bytes(buf)).decode()

NAMES = [("Sirius",101.287,-16.716),("Canopus",95.988,-52.696),("Rigil Kentaurus",219.90,-60.83),
 ("Arcturus",213.915,19.182),("Vega",279.235,38.784),("Capella",79.172,45.998),("Rigel",78.634,-8.202),
 ("Procyon",114.825,5.225),("Achernar",24.429,-57.237),("Betelgeuse",88.793,7.407),("Hadar",210.956,-60.373),
 ("Altair",297.696,8.868),("Acrux",186.650,-63.099),("Aldebaran",68.980,16.509),("Antares",247.352,-26.432),
 ("Spica",201.298,-11.161),("Pollux",116.329,28.026),("Fomalhaut",344.413,-29.622),("Deneb",310.358,45.280),
 ("Mimosa",191.930,-59.689),("Regulus",152.093,11.967),("Adhara",104.656,-28.972),("Castor",113.650,31.888),
 ("Shaula",263.402,-37.104),("Bellatrix",81.283,6.350),("Elnath",81.573,28.608),("Alnilam",84.053,-1.202),
 ("Alnitak",85.190,-1.943),("Mintaka",83.002,-0.299),("Alioth",193.507,55.960),("Dubhe",165.932,61.751),
 ("Mirfak",51.081,49.861),("Alkaid",206.885,49.313),("Polaris",37.955,89.264),("Alhena",99.428,16.399),
 ("Mizar",200.981,54.925),("Saiph",86.939,-9.670),("Algol",47.042,40.956),("Denebola",177.265,14.572),
 ("Hamal",31.793,23.462),("Rasalhague",263.734,12.560),("Schedar",10.127,56.537),("Kochab",222.676,74.156),
 ("Sadr",305.557,40.257),("Albireo",292.680,27.960),("Alcyone (Pleiades)",56.871,24.105),("Peacock",306.412,-56.735)]

def sep(a1, d1, a2, d2):
    a1, d1, a2, d2 = map(math.radians, (a1, d1, a2, d2))
    c = math.sin(d1)*math.sin(d2) + math.cos(d1)*math.cos(d2)*math.cos(a1-a2)
    return math.degrees(math.acos(max(-1, min(1, c))))

names = {}
for nm, ra, dec in NAMES:
    best = min(range(len(stars)), key=lambda i: sep(ra, dec, stars[i][0], stars[i][1]) + (0 if stars[i][2] < 3.5 else 99))
    if sep(ra, dec, stars[best][0], stars[best][1]) < 0.6:
        names[best] = nm
    else:
        print("no match", nm, file=sys.stderr)

# ---------- Polylines ----------
def dp(pts, tol):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1e-9
    imax, dmax = 0, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L if L > 1e-9 else math.hypot(x - x1, y - y1)
        if d > dmax:
            imax, dmax = i, d
    if dmax > tol:
        return dp(pts[:imax + 1], tol)[:-1] + dp(pts[imax:], tol)
    return [pts[0], pts[-1]]

def lines_from_geojson(path, closed_polys):
    g = json.load(open(path))
    out = []
    for feat in g['features']:
        geom = feat['geometry']
        t, c = geom['type'], geom['coordinates']
        if t == 'Polygon': rings = c
        elif t == 'MultiPolygon': rings = [r for p in c for r in p]
        elif t == 'LineString': rings = [c]
        elif t == 'MultiLineString': rings = c
        else: continue
        out += [[(p[0], p[1]) for p in r] for r in rings]
    return out

def pack_lines(lines, tol, scale=100):
    b = bytearray(); npts = 0
    for ln in lines:
        s = dp(ln, tol) if tol else ln
        if len(s) < 2: continue
        for x, y in s:
            b += struct.pack('<hh', int(round(x * scale)), int(round(y * scale))); npts += 1
        b += struct.pack('<hh', 32767, 32767)
    return base64.b64encode(bytes(b)).decode(), npts

land_b64, n1 = pack_lines(lines_from_geojson(f"{data_dir}/land.geojson", True), 0.12)
bord_b64, n2 = pack_lines(lines_from_geojson(f"{data_dir}/borders.geojson", False), 0.15)
st = json.load(open(f"{data_dir}/states.geojson"))
us = [f for f in st['features'] if f['properties'].get('adm0_a3', f['properties'].get('ADM0_A3', 'USA')) == 'USA']
st['features'] = us
json.dump(st, open(f"{data_dir}/_us_states.geojson", "w"))
state_b64, n3 = pack_lines(lines_from_geojson(f"{data_dir}/_us_states.geojson", False), 0.15)
const_b64, n4 = pack_lines(lines_from_geojson(f"{data_dir}/const.json", False), 0)

with open(out_js, 'w') as f:
    f.write("// Packed data: Yale Bright Star Catalog 5th ed. (V<=%.1f, %d stars), Natural Earth 1:110m, d3-celestial constellation lines\n" % (MAG_LIMIT, len(stars)))
    f.write("const STAR_B64='%s';\n" % star_b64)
    f.write("const STAR_NAMES=%s;\n" % json.dumps({str(k): v for k, v in names.items()}, separators=(',', ':')))
    f.write("const LAND_B64='%s';\nconst BORDER_B64='%s';\nconst STATE_B64='%s';\nconst CONST_B64='%s';\n" % (land_b64, bord_b64, state_b64, const_b64))

print("stars", len(stars), "named", len(names), "land pts", n1, "border pts", n2, "state pts", n3, "const pts", n4, file=sys.stderr)
