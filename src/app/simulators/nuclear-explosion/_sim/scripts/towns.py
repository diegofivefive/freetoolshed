# small towns in 12 degree squares, for labels and for finding your own town: name|lat*1000|lon*1000|population
import pyarrow.parquet as pq,math,os,shutil,collections
t=pq.read_table('divs.parquet',columns=['names','population','subtype','class','bbox']);D=collections.defaultdict(list)
for n,p,s,c,b in zip(*(t.column(k).to_pylist() for k in('names','population','subtype','class','bbox'))):
    p=p or 0
    if s!='locality' or (p<1000 and not(c=='town' and not p)) : continue
    pr=(n or {}).get('primary')
    if not pr: continue
    en=dict(n.get('common') or []).get('en') or pr;la,lo=b['ymin'],b['xmin'];D[(math.floor((la+90)/12),math.floor((lo+180)/12))].append((p,en.replace('|',' ').replace('\n',' '),la,lo))
shutil.rmtree('towns',ignore_errors=True);os.makedirs('towns');T=0
for (a,b),r in D.items():
    r.sort(key=lambda q:-q[0]);s='\n'.join(f'{n}|{round(la*1000)}|{round(lo*1000)}|{p}' for p,n,la,lo in r);T+=len(s.encode());open(f'towns/{a}_{b}.txt','w').write(s)
print(len(D),sum(map(len,D.values())),T//1024,'KB',max(os.path.getsize('towns/'+f) for f in os.listdir('towns'))//1024)
