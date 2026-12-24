// Blind reference, written from SPEC.md only. mm, rad.
const L=0.00055,rad=Math.PI/180,AS=206264.806247;
const R={};
R.layout=d=>{const F=d.D*d.N,od=d.tubeId+2*d.wall,T=od/2+d.focuserHeight+d.focusAbove,zs=F-T;
 // offset: numeric cut of the fully-lit-field cone by the 45deg plane
 const a=d.secondary,V=R.fullField({...d},T);
 return{F,od,throwLen:T,zs,front:zs+d.frontLen,back:-d.backLen,tubeLen:zs+d.frontLen+d.backLen,offset:R.offsetExact(d,T)}};
// cone from primary rim (z=sag) to field disc V at focus. x=lateral toward focuser... s=distance toward primary
R.coneCut=(d,V,T)=>{const F=d.D*d.N,s=d.D*d.D/16/F,k=(d.D-V)/2/(F-s);const r=x=>V/2+k*x; // radius at distance x from focus
 // points on plane: offset u toward primary => lateral u away from focuser. |u|=r(T+u) , |u|=r(T-u)
 const u1=(V/2+k*T)/(1-k),u2=(V/2+k*T)/(1+k);
 // true minor width of the elliptical cut
 const c=(u1-u2)/2,semiMaj=(u1+u2)/2; // projected
 const minor=2*Math.sqrt(Math.max(0,r(T+c)**2-c*c));
 return{offset:c,along:2*semiMaj,minor}};
R.secondaryFor=(d,V,T)=>R.coneCut(d,V,T).minor;          // exact ellipse minor axis
R.secondaryAlong=(d,V,T)=>R.coneCut(d,V,T).along;        // exact major/sqrt2 (what a commercial 1:1.414 flat must have)
const bis=(f,a,b)=>{let fa=f(a);for(let i=0;i<80;i++){const m=(a+b)/2,fm=f(m);(fm>0)===(fa>0)?(a=m,fa=fm):b=m}return(a+b)/2};
R.fullField=(d,T)=>bis(V=>R.secondaryAlong(d,V,T)-d.secondary,-d.D,d.D*.99);
R.offsetExact=(d,T)=>R.coneCut(d,R.fullField(d,T),T).offset;
// ---- 3D trace of one ray: paraboloid + 45 deg flat. star direction so that chief image is at (hx,hy)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
R.reflectPrimary=(F,px,py,ax,ay)=>{ // ax,ay image height
 const z=(px*px+py*py)/4/F,n0=[-px/2/F,-py/2/F,1],nl=Math.hypot(...n0),n=n0.map(v=>v/nl);
 const i0=[ax/F,ay/F,-1],il=Math.hypot(...i0),i=i0.map(v=>v/il); // travelling down
 const c=2*dot(i,n);return{p:[px,py,z],i,o:i.map((v,k)=>v-c*n[k])}};
// share of light. focuser is toward +y; hy: field coordinate along the original pre-fold y
R.trace=(d,lay,hx,hy,o={})=>{const n=o.n||120,F=lay.F,T=lay.throwLen,off=o.offset??(d.offset?lay.offset:0),a=d.secondary/2;
 let lit=0,all=0,rim=0,sec=0,tube=0;
 for(let j=0;j<n;j++)for(let k=0;k<n;k++){const px=((j+.5)/n*2-1)*d.D/2,py=((k+.5)/n*2-1)*d.D/2;if(px*px+py*py>d.D*d.D/4)continue;
  const r=R.reflectPrimary(F,px,py,hx,hy);
  // shadow: incoming ray vs flat ellipse
  const cz=lay.zs-off,cy=-off; // toward primary, away from focuser
  const hit=(P,v)=>{ // plane through (0,cy,cz), contains x axis and direction (0,1,1)/sqrt2 or (0,1,-1): normal (0,1,-1)/... 
   // flat turns +z into +y: normal ∝ (0,1,-1): v'=v-2(v.n)n ; v=(0,0,1): v.n=-1/√2 -> (0,1,0) ok. plane: (y-cy)-(z-cz)=0
   const den=v[1]-v[2],t=-((P[1]-cy)-(P[2]-cz))/den;return[P[0]+t*v[0],P[1]+t*v[1],P[2]+t*v[2]]};
  const s=hit(r.p,r.i);const inE=q=>(q[0]/a)**2+((q[1]-cy)/a)**2<=1; // projected along-y semi = a for 1:1.414 flat
  if(inE(s))continue;all++;
  const tf=(lay.front-r.p[2])/r.i[2],fx=r.p[0]+tf*r.i[0],fy=r.p[1]+tf*r.i[1];
  if(fx*fx+fy*fy>d.tubeId**2/4){rim++;continue}
  const q=hit(r.p,r.o);if(!inE(q)){sec++;continue}
  const v=[r.o[0],r.o[2],r.o[1]];// reflect: swap y,z
  let ok=true;for(const b of o.stops||[]){const t=(b.y-q[1])/v[1];const X=q[0]+t*v[0],Z=q[2]+t*v[2]-lay.zs;if(X*X+Z*Z>b.r*b.r){ok=false;break}}
  if(!ok){tube++;continue}lit++}
 return{share:lit/all,rim:rim/all,sec:sec/all,tube:tube/all}};
// coma by tracing: tangential extent on focal plane
R.comaTrace=(h,N,D=200)=>{const F=D*N;const at=(px,py)=>{const r=R.reflectPrimary(F,px,py,0,h);const t=(F-r.p[2])/r.o[2];return r.p[1]+t*r.o[1]};
 return Math.abs((at(0,D/2)+at(0,-D/2))/2-at(1e-6,0))};
R.coma=(h,N)=>3*h/16/N/N;
// Strehl integration, W=c*(r^3-2r/3)cos, c=PV-peak coefficient (waves). W131 = h/(32 N^3)*... from trace-free third order: W=h r^3/(4... )
R.strehlComa=(h,N)=>{const w=h/(32*N**3)/L;let re=0,im=0,s=0;const n=200,m=128;
 const tilt=t=>{re=im=s=0;for(let i=0;i<n;i++){const r=(i+.5)/n;for(let j=0;j<m;j++){const p=2*Math.PI*w*(r**3-t*r)*Math.cos(2*Math.PI*(j+.5)/m);re+=r*Math.cos(p);im+=r*Math.sin(p);s+=r}}return(re*re+im*im)/s/s};
 let b=0;for(let t=.55;t<.8;t+=.01)b=Math.max(b,tilt(t));return b};
R.comaFree=N=>bis(h=>R.strehlComa(h,N)-.8,0,N**3/30);
R.airyDiameter=N=>2*3.8317059702/Math.PI*L*N;
R.rayleigh=D=>3.8317059702/Math.PI*L/D*AS;
R.dawes=D=>4.56*25.4/D;
R.focusZone=N=>{const lam=L;// sag difference of two spheres, unit check numerically with marginal ray: W=dz(1-cos u)
 const F=1000,D=F/N,u=2*Math.atan(D/4/F);return 2*(lam/4)/(1-Math.cos(u))};
R.curvature=(h,F,D=F/8)=>{ // best rms focus by trace, small aperture so coma is small; returns signed z shift, minus=toward mirror
 let sxx=0,sxy=0,A=[];const n=40;for(let j=0;j<n;j++)for(let k=0;k<n;k++){const x=((j+.5)/n*2-1)*D/2,y=((k+.5)/n*2-1)*D/2;if(x*x+y*y>D*D/4)continue;const r=R.reflectPrimary(F,x,y,0,h);const t=(F-r.p[2])/r.o[2];A.push([r.p[0]+t*r.o[0],r.p[1]+t*r.o[1],r.o[0]/r.o[2],r.o[1]/r.o[2]])}
 const m=[0,1,2,3].map(i=>A.reduce((s,a)=>s+a[i],0)/A.length);for(const a of A){sxx+=(a[2]-m[2])**2+(a[3]-m[3])**2;sxy+=(a[2]-m[2])*(a[0]-m[0])+(a[3]-m[3])*(a[1]-m[1])}return-sxy/sxx};
R.mtf=(v,e,n=700)=>{ // pupil autocorrelation, columns
 const col=(x,r)=>Math.abs(x)<r?Math.sqrt(r*r-x*x):0;const ov=(a,b)=>Math.min(a,b);
 let s=0,t=0;for(let i=0;i<n*4;i++){const x=-2+(i+.5)/n; // ring heights at x and x-2v
  const A=col(x,1),B=col(x-2*v,1),a=col(x,e),b=col(x-2*v,e);const m=ov(A,B),k=Math.max(a,b);s+=Math.max(0,m-Math.min(k,m));t+=Math.max(0,A-a)}return s/t};
R.airy=(x,e)=>{let s=0,w=0;const n=2000;for(let i=0;i<n;i++){const r=e+(1-e)*(i+.5)/n;s+=j0(x*r)*r;w+=r}return(s/w)**2};
function j0(x){let s=0;const m=200;for(let i=0;i<m;i++)s+=Math.cos(x*Math.sin(Math.PI*(i+.5)/m));return s/m}
R.barlow=(M,body,depth,back,tele)=>{const s0=(body+depth),f=-s0/(M-1);if(tele)return{factor:M,need:s0/M+back/M/M-depth};
 const si=s0+back,so=1/(1/si-1/f);// 1/si = 1/so + 1/f (so virtual object distance)
 return{factor:si/so,need:so-depth}};
R.focus=(d,need)=>{const r=d.focusAbove-(d.extension||0)-need;return{rack:r,ok:r>=-1e-9&&r<=d.travel+1e-9,short:Math.max(0,-r),long:Math.max(0,r-d.travel)}};
R.sagitta=d=>d.D/16/d.N;
R.glass=d=>{let v=0;const n=4000,F=d.D*d.N,s=R.sagitta(d);for(let i=0;i<n;i++){const r=(i+.5)/n*d.D/2;v+=2*Math.PI*r*(d.D/2/n)*(d.thickness-s+r*r/4/F)}return v/1000*d.glassDensity/1000};
R.figure=d=>{const F=d.D*d.N,Rc=2*F,a=d.D/2;
 // sphere: exact longitudinal caustic -> OPD by integrating slope, best defocus for min PV, by brute force
 const n=400,Z=[];const foc=r=>Rc-Rc/2/Math.cos(Math.asin(r/Rc)); // axis crossing from vertex
 let W=0;const w=[0];for(let i=1;i<=n;i++){const r=(i-.5)/n*a;const f=foc(r);// slope err relative to paraxial F: ray crosses at f instead of F
   W+=(F-f)*r/(F*F)*(a/n);w.push(W)}
 let best=1e9;for(let c=-1;c<=3;c+=.001){let lo=1e9,hi=-1e9;for(let i=0;i<=n;i++){const v=w[i]-c*w[n]*(i/n)**2;lo=Math.min(lo,v);hi=Math.max(hi,v)}best=Math.min(best,hi-lo)}
 return{radius:Rc,sagitta:R.sagitta(d),knife:a*a/Rc,sphere:best/L}};
// surface rms nm, calibrated on published PLOP runs: rms=k(n)*D^4/t^2
R.plopK={3:3.8/3.379e6,6:3.13/2.401e7,9:1.88/9e6,18:.34/9e6,27:.40/2.401e7};
R.cellRms=(d,n)=>R.plopK[n]*d.D**4/d.thickness**2;
R.cellMin=d=>[3,6,9,18,27].find(n=>R.cellRms(d,n)<=4.2)||36;
R.transmission=d=>d.reflectivity**2*(1-(d.secondary/d.D)**2);
if(typeof module!=='undefined')module.exports=R;
if(require.main===module){const d={D:200,N:6,thickness:25,reflectivity:.9,secondary:50,focuserHeight:70,travel:40,focusAbove:20,tubeId:230,wall:1.5,frontLen:150,backLen:60,glassDensity:2.23,offset:true};
 const l=R.layout(d);console.log(l,'V',R.fullField(d,l.throwLen),'Sacek offset (D-A)A/4(F-T)',150*50/4/(1200-l.throwLen),'A/4N',50/24);
 console.log('share',[0,10,15,25].map(h=>[R.trace(d,l,h,0).share,R.trace(d,l,0,h).share,R.trace(d,l,0,-h).share]));
 console.log('noffset',[0,10,15,25].map(h=>[R.trace(d,l,0,h,{offset:0}).share,R.trace(d,l,0,-h,{offset:0}).share]));
 console.log('coma',R.coma(10,5),R.comaTrace(10,5),'free',[4,5,8].map(N=>[R.comaFree(N),N**3/90]));
 console.log('curv',R.curvature(10,1200),100/2400,R.curvature(10,1200,300));
 console.log('zone',R.focusZone(5),4*L*25);console.log('mtf',R.mtf(.3,.25),R.mtf(.3,0),'airy',R.airy(3,.25),R.airy(5.1,0));
 console.log('fig',R.figure(d),200/2048/216/L);console.log(R.glass(d),R.cellMin(d),R.barlow(2,20,60,0),R.barlow(2,20,60,50))}
