# main roads of the world, from Natural Earth: [base64 class per line, base64 line lengths, base64 points]; degrees x 180, delta-encoded per line
import json,shapely,numpy as np,base64
from shapely.geometry import shape
C=[];N=[];P=[]
for x in json.load(open('/root/dl/ne/ne_10m_roads.geojson'))['features']:
    p=x['properties']
    if not x['geometry'] or p['type'] in('Ferry Route','Track') or (p['scalerank'] or 9)>8: continue
    for g in shapely.get_parts(shape(x['geometry'])):
        g=g.simplify(.007)
        c=np.round(np.asarray(g.coords)[:,:2]*180).astype(np.int16);c=c[np.r_[True,np.any(np.diff(c,axis=0),axis=1)]]
        if len(c)<2: continue
        C.append(0 if p['type'] in('Major Highway','Beltway') or p['scalerank']<=4 else 1);N.append(len(c));P.append(np.diff(c,axis=0,prepend=0*c[:1]).astype('<i2'))
b=lambda a:base64.b64encode(a.tobytes()).decode()
s=json.dumps([b(np.array(C,np.uint8)),b(np.array(N,'<u2')),b(np.concatenate(P))],separators=(',',':'));open('roads.json','w').write(s);print(len(N),sum(N),len(s)//1024,'KB')
