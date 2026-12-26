# download Overture theme for bbox -> parquet
import sys,os,time,json,urllib.request
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc, fsspec
from concurrent.futures import ThreadPoolExecutor
import s3fs
os.environ.setdefault('AWS_CA_BUNDLE',os.path.expanduser('~/.ccr/ca-bundle.crt'))
fs=s3fs.S3FileSystem(anon=True,client_kwargs={'region_name':'us-west-2'},config_kwargs={'proxies':{'https':os.environ['HTTPS_PROXY']}})
R='overturemaps-us-west-2/release/2026-12-16.0'
def run(theme,typ,box,cols,out):
    files=fs.ls(f'{R}/theme={theme}/type={typ}/')
    files=[f for f in files if f.endswith('.parquet')]
    x0,y0,x1,y1=box
    def meta(f):
        return f,pq.ParquetFile(fs.open(f,block_size=4<<20)).metadata
    cache=f'meta_{typ}.pkl'; import pickle
    if os.path.exists(cache): st=pickle.load(open(cache,'rb'))
    else:
        st=[]
        with ThreadPoolExecutor(16) as ex:
            for f,m in ex.map(meta,files):
                names=[m.row_group(0).column(j).path_in_schema for j in range(m.num_columns)]
                ix={k:names.index('bbox.'+k) for k in('xmin','xmax','ymin','ymax')}
                for i in range(m.num_row_groups):
                    g=m.row_group(i); s={k:g.column(j).statistics for k,j in ix.items()}
                    st.append((f,i,s['xmin'].min,s['xmax'].max,s['ymin'].min,s['ymax'].max))
        pickle.dump(st,open(cache,'wb'))
    hit=[(f,i) for f,i,a,b,c,d in st if a<=x1 and b>=x0 and c<=y1 and d>=y0]
    print(typ,len(files),'files',len(st),'rgs',len(hit),'hit',flush=True)
    def rd(h):
        t=pq.ParquetFile(fs.open(h[0],block_size=8<<20)).read_row_group(h[1],columns=cols+['bbox'])
        b=t['bbox']; f=lambda k:pc.struct_field(b,k)
        return t.filter(pc.and_(pc.and_(pc.less_equal(f('xmin'),x1),pc.greater_equal(f('xmax'),x0)),pc.and_(pc.less_equal(f('ymin'),y1),pc.greater_equal(f('ymax'),y0))))
    with ThreadPoolExecutor(6) as ex: ts=list(ex.map(rd,hit))
    t=pa.concat_tables(ts); pq.write_table(t,out); print(out,t.num_rows,flush=True)
if __name__=='__main__':
    city,lat,lon,rk=sys.argv[1],*map(float,sys.argv[2:5])
    import math
    dy=rk/110.57; dx=rk/(111.32*math.cos(math.radians(lat))); box=(lon-dx,lat-dy,lon+dx,lat+dy)
    todo={'building':('buildings',['geometry','height','num_floors']),'water':('base',['geometry','subtype','class']),'segment':('transportation',['geometry','class','subtype']),'land_use':('base',['geometry','subtype','class'])}
    for typ in sys.argv[5].split(','):
        t0=time.time(); run(todo[typ][0],typ,box,todo[typ][1],f'{city}_{typ}.parquet'); print(round(time.time()-t0),'s')
