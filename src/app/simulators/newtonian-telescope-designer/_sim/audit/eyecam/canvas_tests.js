// Runs in the page. Returns [id, measured, expected, tolerance(relative)] rows.
module.exports=async()=>{
 const rows=[],E=ENGINE,wait=ms=>new Promise(r=>setTimeout(r,ms));
 const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const px=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 const T=id=>DATA.TARGETS.find(t=>t.id===id);
 const until=async(fn)=>{for(let i=0;i<60;i++){let again=false;const r=fn(()=>{again=true});await wait(80);if(!again&&i>1)return r;}};
 // blank target: known stars or a uniform glow
 let k=0;const blank=(lum,stars)=>{const t={id:'blank'+(k++),kind:'nebula',mag:30,w:20,h:20,pa:0,frame:4000};const f=VIEW.field(t);f.lum.fill(lum);f.stars=stars||[];f.sketch=false;return t};
 const eye=(t,o)=>Object.assign({target:t,D:200,e:.25,mag:100,tfov:.7*Math.PI/180,exit:2,pupil:6.5,through:.75,sky:20,observer:2,seeing:.5,N:6,corrected:true,vanes:0,stopMm:14,focal:1200,flip:false,phase:180,limit:14,closer:1,litAt:()=>1},o);
 const width=(c,y,th)=>{const d=px(c),W=c.width;let a=-1,b=-1;for(let x=0;x<W;x++){const v=d[(y*W+x)*4+1];if(v>th){if(a<0)a=x;b=x}}return b-a+1};
 for(const af of[50,70,100]){const c=cv(800,800);VIEW.eyepiece(c,eye(blank(0),{tfov:af/100*Math.PI/180}),()=>{});rows.push(['eye circle diameter afov '+af,width(c,400,3),792*Math.min(1,af/88),.008]);}
 for(const [id,tf]of[['jupiter',.1],['moon',.8]]){const c=cv(900,900),s=eye(T(id),{tfov:tf*Math.PI/180,mag:70/tf,seeing:.5});await until(d=>VIEW.eyepiece(c,s,d));
  const D=px(c);let mx=0;for(let x=0;x<900;x++)mx=Math.max(mx,D[(450*900+x)*4+1]);rows.push(['eye '+id+' width px',width(c,450,mx*.45),T(id).arcsec/3600/tf*892*70/88,.05]);}
 for(const flip of[false,true]){const c=cv(600,600);VIEW.eyepiece(c,eye(blank(0,[[10,5,6,.4]]),{tfov:.7*Math.PI/180,flip,sky:22}),()=>{});const d=px(c);let m=0,X,Y;for(let i=0;i<360000;i++)if(d[i*4+1]>m){m=d[i*4+1];X=i%600;Y=i/600|0}
  const R=296*70/88,q=R/21;rows.push(['eye star x (east left) flip='+flip,X-300,(flip?1:-1)*10*q,.03],['eye star y (north up) flip='+flip,Y-300,(flip?1:-1)*5*q,.05]);}
 const cam=(t,o)=>Object.assign({target:t,D:200,e:.25,scale:1,nx:600,ny:400,zoom:1,minutes:60,sub:60,trail:0,rn:0,mono:true,full:1e12,rate22:1,sky:20,darks:true,slide:0,seeing:2,focal:1200,N:6,corrected:true,circle:99,vanes:0,px:3.76,flat:true,flip:false,phase:180,litAt:()=>1},o);
 const inv=(c,lum0)=>{const d=px(c),a=[];for(let i=0;i<d.length;i+=4)a.push(d[i+1]/255);return a};
 const TOP=Math.asinh(250);const val=p=>Math.sinh((p-.085)*TOP/.93); // in units of soft=3.2 noise, while the stretch is at its floor
 const stat=c=>{const a=inv(c).map(val);const m=a.reduce((x,y)=>x+y,0)/a.length;return [m,Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)]};
 // S/N per pixel of a glow of lum (22 mag units) against theory, including read noise and stacking
 for(const o of[{minutes:1,sub:60},{minutes:4,sub:60},{minutes:16,sub:60},{minutes:64,sub:60},{minutes:16,sub:1,rn:3},{minutes:16,sub:.2,rn:3},{minutes:16,sub:60,nx:2400,ny:1600,rn:3}]){const c=cv(600,400),L=o.nx||o.minutes>16?.4:o.minutes>4?1:2;VIEW.camera(c,cam(blank(L),o),()=>{});const s=stat(c),t=o.minutes*60,b=(o.nx||600)/600,bg=10**.8;
  const th=L*t*b*b/Math.sqrt((L+bg)*t*b*b+(o.rn||0)**2*b*b*Math.max(1,t/o.sub));rows.push(['camera S/N '+JSON.stringify(o),s[0]/s[1],th,.03]);}
 // trail
 for(const tr of[20,60]){const c=cv(600,400);VIEW.camera(c,cam(blank(0,[[0,0,8,.4]]),{trail:tr}),()=>{});const d=px(c);let mx=0;for(let x=0;x<600;x++)mx=Math.max(mx,d[(200*600+x)*4+1]);
  // compare with same star untrailed: extra width along x
  const c0=cv(600,400);VIEW.camera(c0,cam(blank(0,[[0,0,8+2.5*Math.log10(1+tr/2),.4]]),{trail:0}),()=>{});rows.push(['camera trail '+tr+'px',width(c,200,100)-width(c0,200,100),tr,.15],['camera trail is east-west',(()=>{let n=0;for(let y=0;y<400;y++)if(d[(y*600+300)*4+1]>100)n++;return n<width(c,200,100)?1:0})(),1,0]);}
 // vignetting: with flats off, sky-subtracted glow (scene without noise) falls; with flats the mean is level but noisier
 const lit=h=>1-.4*Math.min(1,h/1.35);for(const flat of[true,false]){const LV=flat?1.5:12;const c=cv(600,400);VIEW.camera(c,cam(blank(LV),{flat,litAt:lit}),()=>{});const a=inv(c).map(val);const av=(x0,y0)=>{let s=[];for(let y=y0;y<y0+30;y++)for(let x=x0;x<x0+30;x++)s.push(a[y*600+x]);const m=s.reduce((p,q)=>p+q)/900;return[m,Math.sqrt(s.reduce((p,q)=>p+(q-m)**2,0)/900)]};const C=av(285,185),K=av(0,0);
  const vk=lit(Math.hypot(285,185)*3.76/1000),bg=10**.8,exp=flat?1:(LV*vk-bg*(1-vk))/LV;rows.push(['camera corner/centre signal flat='+flat,K[0]/C[0],exp,.05]);if(flat)rows.push(['camera corner noise rise with flats',K[1]/C[1],1/Math.sqrt(vk),.08]);}
 for(const flip of[false,true]){const c=cv(600,400);VIEW.camera(c,cam(blank(0,[[2,1,8,.4]]),{flip}),()=>{});const d=px(c);let m=0,sx=0,sy=0;for(let i=0;i<240000;i++){const v=d[i*4+1]>200?1:0;m+=v;sx+=v*(i%600);sy+=v*(i/600|0)}rows.push(['camera star x flip='+flip,sx/m-300,(flip?1:-1)*120,.02],['camera star y flip='+flip,sy/m-200,(flip?1:-1)*60,.02]);}
 for(const id of['jupiter','mars','moon']){const sc=T(id).arcsec/300,c=cv(600,400),s=cam(T(id),{scale:sc,seeing:.5});await until(d=>VIEW.camera(c,s,d));const d=px(c);let mx=0;for(let x=0;x<600;x++)mx=Math.max(mx,d[(200*600+x)*4+1]);rows.push(['camera '+id+' width px',width(c,200,mx*.35),300,.05]);}
 {const sc=T('jupiter').arcsec/300,c=cv(600,400);await until(d=>VIEW.camera(c,cam(T('jupiter'),{scale:sc}),d));const d=px(c);let a=-1,b;for(let y=0;y<400;y++)if(d[(y*600+300)*4+1]>40){if(a<0)a=y;b=y}rows.push(['jupiter polar/equatorial',(b-a+1)/width(c,200,40),.935,.03]);}
 {const c=cv(900,500);await until(d=>VIEW.camera(c,cam(T('saturn'),{scale:19/300,nx:900,ny:500}),d));rows.push(['saturn ring span/globe',width(c,250,60)/300,2.269,.05]);}
 // Moon: terminator position and lit side. phase = degrees from new. Terminator at x=-R cos(phase)... lit right side when waxing, north up
 for(const ph of[45,90,135]){const c=cv(600,400);await until(d=>VIEW.camera(c,cam(T('moon'),{scale:1865/300,phase:ph,seeing:.5}),d));const d=px(c);let n=0,N=0,right=0;for(let y=50;y<350;y++)for(let x=150;x<450;x++)if(Math.hypot(x-300,y-200)<149){N++;if(d[(y*600+x)*4+1]>30){n++;if(x>300)right++}}rows.push(['moon lit share, phase '+ph,n/N,(1-Math.cos(ph*Math.PI/180))/2,.12],['moon lit side right, phase '+ph,right/n>.5?1:0,1,0]);}
 // total brightness of each stored picture against the catalogue magnitude
 const bright=[];for(const t of DATA.TARGETS.filter(t=>t.w)){await new Promise(r=>{VIEW.field(t,r);setTimeout(r,700)});const f=VIEW.field(t);let s=0;for(const v of f.lum)s+=v;bright.push([t.id,t.mag,+(22-2.5*Math.log10(s*(2*f.half*60/f.n)**2)).toFixed(2),!!f.sketch])}
 return {rows,bright};
};
