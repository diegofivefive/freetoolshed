// Compare drawn star (view.js star) with an independently ray-traced comatic spot, in a real canvas
const fs=require('fs'),dir=process.argv[2]||require('path').join(__dirname,'../../src'),R=require('./reference.js');let pw;try{pw=require(process.env.PLAYWRIGHT||'playwright')}catch(e){console.log('SKIPPED star pictures: playwright is not installed');process.exit(0)}const {chromium}=pw;
(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.setContent('<canvas id=c width=180 height=180></canvas>');
for(const f of['engine.js','view.js'])await p.addScriptTag({content:'var FIELDS={},TEXTURES={},DATA={};'+fs.readFileSync(dir+'/'+f,'utf8')});
const draw=o=>p.evaluate(o=>{const c=document.getElementById('c');c.width=c.height=180;VIEW.star(c,o);return Array.from(c.getContext('2d').getImageData(0,0,180,180).data).filter((_,i)=>i%4==0)},o);
const stat=(a,g)=>{let s=0,x=0,y=0;const v=a.map(q=>Math.pow(q/255,1/g));v.forEach((q,i)=>{s+=q;x+=q*(i%180);y+=q*Math.floor(i/180)});x/=s;y/=s;let xx=0,yy=0,x3=0;v.forEach((q,i)=>{const d=i%180-x,e=Math.floor(i/180)-y;xx+=q*d*d;yy+=q*e*e;x3+=q*d*d*d});return{x,y,sx:Math.sqrt(xx/s),sy:Math.sqrt(yy/s),skew:x3/s}};
const F=1000,N=5,h=10,span=60,coma=3*h/16/25/F*206265,per=span/180,blur=2,e=.25;
const a=stat(await draw({span,coma,blur,e,ang:0,pixel:0,D:200,gamma:.6}),.6);
let X=[],Y=[];for(let i=0;i<200;i++)for(let j=0;j<200;j++){const px=(i+.5)-100,py=(j+.5)-100,r=Math.hypot(px,py);if(r>100||r<25)continue;const q=R.reflectPrimary(F,px,py,0,h),t=(F-q.p[2])/q.o[2];X.push((q.p[1]+t*q.o[1])/F*206265/per);Y.push((q.p[0]+t*q.o[0])/F*206265/per)}
const mean=v=>v.reduce((s,q)=>s+q,0)/v.length,sd=v=>{const m=mean(v);return Math.sqrt(mean(v.map(q=>(q-m)**2)))},s=blur/per/2.355;
console.log('drawn px sd',a.sx,a.sy,'skew',a.skew>0,'traced',Math.hypot(sd(X),s),Math.hypot(sd(Y),s));
const rE=.69,sp=7.5*rE,im=(await draw({span:sp,coma:0,blur:1,e:.25,ang:0,pixel:0,D:200,airy:true,gamma:.38}));const x=(120.5-90)*sp/180;const v=Math.pow(im[90*180+120]/255,1/.38),xx=Math.PI*Math.hypot(30.5,.5)*sp/180/206265*200/.00055;console.log('airy pixel',v,R.airy(xx,.25));
const v2=Math.pow(im[90*180+102]/255,1/.38),x2=Math.PI*Math.hypot(12.5,.5)*sp/180/206265*200/.00055,ok2=Math.abs(v2-R.airy(x2,.25))<.006;console.log('airy steep',v2,R.airy(x2,.25));const ps=stat(await draw({span:14,coma:0,blur:2.1,e:.25,ang:0,pixel:0,D:200,gamma:.6}),.6);console.log('gauss fwhm',ps.sx*2.355*14/180,'want 2.1');
await b.close();const ok=ok2&&Math.abs(a.sx/Math.hypot(sd(X),s)-1)<.05&&Math.abs(a.sy/Math.hypot(sd(Y),s)-1)<.05&&Math.abs(v-R.airy(xx,.25))<.004&&Math.abs(ps.sx*2.355*14/180-2.1)<.05;console.log(ok?'STAR ok':'FAIL star');process.exit(ok?0:1)})();
