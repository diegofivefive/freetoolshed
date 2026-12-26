import json,shapely,numpy as np,base64
from shapely.geometry import shape
A='/root/dl/ne/'
def rings(f,tol,minarea,line=False):
    o=[]
    for x in json.load(open(A+f+'.geojson'))['features']:
        if not x['geometry']:continue
        for p in shapely.get_parts(shape(x['geometry'])):
            if not line and p.area<minarea:continue
            q=p.simplify(tol)
            if q.is_empty:continue
            for r in ([q] if line else [q.exterior,*q.interiors]):
                c=np.round(np.asarray(r.coords)*90).astype(np.int16)
                if len(c)>(1 if line else 3) and (not line or f.find('states')<0 or r.length>.12):o.append(np.diff(c,axis=0,prepend=0*c[:1]).astype(np.int16))
    return o
out={}
for k,a in(('land',('ne_10m_land',.011,.003)),('lakes',('ne_10m_lakes',.012,.006)),('borders',('ne_10m_admin_0_boundary_lines_land',.012,0,True)),('states',('ne_10m_admin_1_states_provinces_lines',.05,0,True))):
    r=rings(*a);n=np.array([len(c) for c in r],np.uint16);out[k]=[base64.b64encode(n.tobytes()).decode(),base64.b64encode(np.concatenate(r).astype('<i2').tobytes()).decode()];print(k,len(r),n.sum(),n.max())
open('/root/work/world.json','w').write(json.dumps(out));print(len(json.dumps(out))//1024,'KB')
