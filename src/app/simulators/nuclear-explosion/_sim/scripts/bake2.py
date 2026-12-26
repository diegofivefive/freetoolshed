import sys,math,json,base64,io,numpy as np,pyarrow.parquet as pq,shapely,time
from PIL import Image,ImageDraw,ImageFilter
city,name,lat,lon=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]);t0=time.time()
KX=111320*math.cos(math.radians(lat));KY=111132
def loc(g):return shapely.transform(g,lambda c:np.column_stack([(c[:,0]-lon)*KX,(c[:,1]-lat)*KY]))
num=lambda c:c.to_numpy(zero_copy_only=False).astype(float)
def geo(f,cols):
    t=pq.read_table(f,columns=cols);return t,shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))
t,g=geo(f'{city}_building.parquet',['geometry','height','num_floors'])
h=num(t['height']);fl=num(t['num_floors']);del t
b=shapely.bounds(g);area=shapely.area(g)*KX*KY
cx=((b[:,0]+b[:,2])/2-lon)*KX;cy=((b[:,1]+b[:,3])/2-lat)*KY
rng=np.random.default_rng(1)
h=np.where(np.isfinite(h)&(h>1),h,np.where(np.isfinite(fl)&(fl>0),fl*3.3+1,np.where(area>1500,14,np.where(area>300,11,8))+rng.random(len(h))*2.5))
h=np.minimum(h,560);d=np.hypot(cx,cy)
print(city,'buildings',len(h),round(time.time()-t0),flush=True)
sc=area*h/(1+(d/3800)**2.6);sc[area<45]=0;sc[d>31000]=0
N=72000;idx=np.argpartition(-sc,N)[:N]
mr=shapely.oriented_envelope(loc(g[idx]))
c=shapely.get_coordinates(mr).reshape(-1,5,2)
e1=c[:,1]-c[:,0];e2=c[:,2]-c[:,1];w=np.hypot(*e1.T);dd=np.hypot(*e2.T);rot=np.arctan2(e1[:,1],e1[:,0])%math.pi;m=c[:,:4].mean(1)
fill=np.clip(area[idx]/np.maximum(w*dd,1),.35,1)**.5 # keep the footprint area for L and U shapes
w*=fill;dd*=fill
o=np.argsort(-h[idx]);rec=np.zeros(N,dtype=[('x','<i2'),('y','<i2'),('w','u1'),('d','u1'),('r','u1'),('h','u1')])
rec['x']=np.round(m[o,0]);rec['y']=np.round(m[o,1]);rec['w']=np.clip(np.sqrt(w[o])*12,1,255);rec['d']=np.clip(np.sqrt(dd[o])*12,1,255);rec['r']=(rot[o]/math.pi*256).astype(int)%256;rec['h']=np.clip(np.sqrt(h[idx][o])*10.7,1,255)
dsel=np.hypot(rec['x'],rec['y']);print(city,'picked',N,'within 4km',(dsel<4000).sum(),'of',((d<4000)&(area>45)).sum(),flush=True)
LAND=(58,53,48);WATER=(17,30,42);PARK=(50,49,41);ROAD=(92,84,75);MAJ=(128,113,94);BLD=(84,78,71)
def polys(gs):
    for p in shapely.get_parts(gs):
        if p.geom_type=='Polygon':yield p
tw,gw=geo(f'{city}_water.parquet',['geometry']);gw=loc(gw)
tl,gl=geo(f'{city}_land_use.parquet',['geometry','subtype']);k=np.isin(tl['subtype'].to_numpy(zero_copy_only=False),['park','protected','golf','recreation']);gl=loc(gl[k])
ts,gs=geo(f'{city}_segment.parquet',['geometry','class','subtype']);cl=ts['class'].to_numpy(zero_copy_only=False);rd=ts['subtype'].to_numpy(zero_copy_only=False)=='road'
def tex(size,span,minor):
    S=size;q=S/span;im=Image.new('RGB',(S*2,S*2),LAND);dr=ImageDraw.Draw(im);Q=q*2;H=S
    P=lambda c:[(float(x*Q+H),float(H-y*Q)) for x,y in c]
    box=shapely.box(-span/2,-span/2,span/2,span/2)
    for p in polys(gl[shapely.intersects(gl,box)&(shapely.area(gl)>(1.5/q)**2)]):dr.polygon(P(shapely.get_coordinates(p.exterior)),fill=PARK)
    if minor:
        ii=np.nonzero((d<span*.75)&(area>40))[0];co,off=shapely.get_coordinates(shapely.get_exterior_ring(g[ii]),return_index=True) if False else (None,None)
        for p in g[ii]:
            if p.geom_type!='Polygon':continue
            c=shapely.get_coordinates(p.exterior);dr.polygon(P(np.column_stack([(c[:,0]-lon)*KX,(c[:,1]-lat)*KY])),fill=BLD)
    else:
        px=((cx/span+.5)*S).astype(int);py=((.5-cy/span)*S).astype(int);kk=(px>=0)&(px<S)&(py>=0)&(py<S);den=np.zeros((S,S));np.add.at(den,(py[kk],px[kk]),area[kk]);den=np.clip(den/(span/S)**2,0,1)**.7
        a=np.asarray(im.resize((S,S))).astype(np.float32);a+=(np.array(BLD,np.float32)-a)*den[...,None].astype(np.float32);im=Image.fromarray(a.astype(np.uint8)).resize((S*2,S*2));dr=ImageDraw.Draw(im)
    for p in polys(gw[shapely.intersects(gw,box)]):
        if p.area<(1.2/q)**2:continue
        dr.polygon(P(shapely.get_coordinates(p.exterior)),fill=WATER)
        for r in p.interiors:
            c=shapely.get_coordinates(r)
            if shapely.Polygon(c).area>(1.5/q)**2:dr.polygon(P(c),fill=LAND)
    W={'motorway':(MAJ,3 if minor else 2),'trunk':(MAJ,3 if minor else 2),'primary':(ROAD,3 if minor else 1),'secondary':(ROAD,2 if minor else 0),'tertiary':(ROAD,1 if minor else 0)}
    for kc in('tertiary','secondary','primary','trunk','motorway'):
        col,ww=W[kc]
        if not ww:continue
        s=loc(gs[rd&(cl==kc)]);s=s[shapely.intersects(s,box)]
        for l in shapely.get_parts(s):dr.line(P(shapely.get_coordinates(l)),fill=col,width=ww)
    return im.resize((S,S),Image.LANCZOS)
def enc(im,q):
    f=io.BytesIO();im.save(f,'WEBP',quality=q,method=5);return f.getvalue()
out={}
far=tex(2048,64000,False);near=tex(2048,14000,True)
pop=np.load(city+'_ghs.npy');mx=pop.max();pq8=np.round(np.sqrt(pop/mx)*255).astype(np.uint8)
B64=lambda b:base64.b64encode(b).decode()
for n,i in(('far',far),('near',near)):i.save(f'out/{city}_{n}.png')
W=[enc(near,74),enc(far,70)]
js=json.dumps(dict(name=name,lat=lat,lon=lon,popMax=float(mx),buildings=B64(rec.tobytes()),pop=B64(pq8.tobytes()),near=B64(W[0]),far=B64(W[1])),separators=(',',':'),ensure_ascii=False)
open(f'out/{city}.json','w').write(js);print(city,'KB',len(js)//1024,'tex',[len(x)//1024 for x in W],'pop check',int(((pq8/255.)**2*mx).sum()),int(pop.sum()),round(time.time()-t0),'s')
