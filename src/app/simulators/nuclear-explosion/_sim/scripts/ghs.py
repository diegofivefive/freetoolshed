import rasterio,numpy as np,math,os,sys
os.environ['CURL_CA_BUNDLE']=os.path.expanduser('~/.ccr/ca-bundle.crt');os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
c,lat,lon=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]);N=256;half=32000;kx=111320*math.cos(math.radians(lat));ky=111132
d=rasterio.open('https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-pop/r2023a/4326/3asec/2025/GHS_POP_E2025_GLOBE_R2023A_4326_3ss_V1_0.tif')
w=d.window(lon-half/kx-.002,lat-half/ky-.002,lon+half/kx+.002,lat+half/ky+.002).round_offsets().round_lengths();a=d.read(1,window=w);t=d.window_transform(w);i,j=np.nonzero(a>0)
x=(t.c+(j+.5)*t.a-lon)*kx;y=(t.f+(i+.5)*t.e-lat)*ky;X=((x+half)//250).astype(int);Y=((y+half)//250).astype(int);k=(X>=0)&(X<N)&(Y>=0)&(Y<N);o=np.zeros((N,N));np.add.at(o,(Y[k],X[k]),a[i,j][k]);np.save(c+'_ghs.npy',o);print(c,'people',int(o.sum()))
