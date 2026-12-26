# people in 1 km squares, 256 km across, for the largest bombs; added to each prepared city file
import rasterio,numpy as np,math,os,json,base64
os.environ['CURL_CA_BUNDLE']=os.path.expanduser('~/.ccr/ca-bundle.crt');os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
d=rasterio.open('https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-pop/r2023a/4326/30asec/2025/GHS_POP_E2025_GLOBE_R2023A_4326_30ss_V1_0.tif');print(d.profile);H=128;ky=111.132
for l in open('cities.txt'):
    c,nm,lat,lon=l.strip().split('|');lat=float(lat);lon=float(lon);kx=111.32*math.cos(math.radians(lat))
    w=d.window(lon-H/kx,lat-H/ky,lon+H/kx,lat+H/ky).round_offsets().round_lengths();a=d.read(1,window=w,boundless=True,fill_value=0);t=d.window_transform(w);i,j=np.nonzero(a>0)
    X=np.floor((t.c+(j+.5)*t.a-lon)*kx+H).astype(int);Y=np.floor((t.f+(i+.5)*t.e-lat)*ky+H).astype(int);k=(X>=0)&(X<256)&(Y>=0)&(Y<256);o=np.zeros((256,256));np.add.at(o,(Y[k],X[k]),a[i,j][k])
    m=o.max();q=np.round(np.sqrt(o/m)*255).astype(np.uint8);f=f'out/{c}.json';J=json.load(open(f));J['wide']=base64.b64encode(q.tobytes()).decode();J['wideMax']=float(m);open(f,'w').write(json.dumps(J,separators=(',',':')));print(nm,int(o.sum()),'coded',int(((q/255.)**2*m).sum()))
