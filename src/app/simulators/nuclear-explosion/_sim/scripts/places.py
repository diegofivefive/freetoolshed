import pyarrow.parquet as pq,json,collections
t=pq.read_table('divs.parquet',columns=['names','country','region','population','subtype','bbox','class']).to_pylist()
r=[]
for d in t:
    p=d['population'] or 0
    if d['subtype'] not in('locality','borough','localadmin') or p<(8000 if d['subtype']=='locality' else 60000):continue
    n=d['names'] or {};pr=n.get('primary');
    if not pr:continue
    en=dict(n.get('common') or []).get('en') or pr
    b=d['bbox'];r.append((en,pr if pr!=en else '',d['country'] or '',(d['region'] or '').split('-')[-1] if d['country'] in('US','CA','AU','BR','IN','CN','MX') else '',round(b['ymin'],3),round(b['xmin'],3),p,d['subtype']))
r.sort(key=lambda a:-a[6]);seen=set();o=[]
import math
for a in r:
    k=(a[0],round(a[4],1),round(a[5],1))
    if any((a[0],round(a[4]+i,1),round(a[5]+j,1)) in seen for i in(-.1,0,.1) for j in(-.1,0,.1)):continue
    seen.add(k);o.append(a)
print(len(r),len(o),o[:12]);print([a for a in o if a[0] in('Hiroshima','Nagasaki','Washington','Bend','Kyiv','Moscow','Gaza City','Paris','Lagos')][:14])
s='\n'.join('|'.join([a[0],a[1],a[2],a[3],str(round(a[4]*1000)),str(round(a[5]*1000)),str(round(a[6]/1000))]) for a in o)
open('places.txt','w').write(s);print(len(s.encode())//1024,'KB')
