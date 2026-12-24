// Independent table typed from sources (see out/data.json). usage: node check.js [codeDir]; exits 1 and lists failures.
// A few limits are looser guards, not sourced figures: upper read-noise bounds, secondary sizes 58/110/125, row counts, class 9 sky, 1.5x and 2.25x Barlow factors.
const fs=require('fs'),dir=process.argv[2]||require('path').join(__dirname,'../../src');
const D=new Function(fs.readFileSync(dir+'/data.js','utf8')+';return DATA')();
const fails=[];const bad=(id,f,o,e)=>fails.push(`${id}  ${f}: ours ${o}, source ${e}`);
const near=(a,b,t)=>Math.abs(a-b)<=t;
const kgok=(a,b)=>near(a,b,Math.max(.06,.15*b));
const get=(k,id)=>{const m=D[k].filter(r=>r.id===id);if(m.length!==1)bad(id,k+' rows',m.length,1);return m[0]};
// eyepieces: id, f, afov, barrel, published field stop (null = not published), kg (null = skip)
const TV='tele-vue-',ES='explore-scientific-',PX='pentax-xw-',HY='baader-hyperion-',XC='celestron-x-cel-lx-',PL='pl-ssl-standard-';
const EP=[
[PL+40,40,43,1.25,27,.187],[PL+32,32,50,1.25,27,.176],[PL+25,25,50,1.25,21.2,.122],[PL+20,20,50,1.25,17.1,.085],[PL+15,15,50,1.25,12.6,.074],
[TV+'ethos-21',21,100,2,36.2,1.021],[TV+'ethos-17',17,100,2,29.6,.703],[TV+'ethos-13',13,100,1.25,22.3,.59],[TV+'ethos-10',10,100,1.25,17.7,.499],[TV+'ethos-8',8,100,1.25,13.9,.431],[TV+'ethos-6',6,100,1.25,10.4,.44],[TV+'ethos-sx-4.7',4.7,110,1.25,8.94,.59],[TV+'ethos-sx-3.7',3.7,110,1.25,7.04,.499],
[TV+'nagler-31',31,82,2,42,.998],[TV+'nagler-22',22,82,2,31.1,.68],[TV+'nagler-17',17,82,2,24.3,.726],[TV+'nagler-16',16,82,1.25,22.1,.201],[TV+'nagler-13',13,82,1.25,17.6,.181],[TV+'nagler-11',11,82,1.25,14.9,.19],[TV+'nagler-9',9,82,1.25,12.4,.19],[TV+'nagler-7',7,82,1.25,9.7,.227],[TV+'nagler-5',5,82,1.25,7,.224],[TV+'nagler-3.5',3.5,82,1.25,4.8,.241],
[TV+'delos-17.3',17.3,72,1.25,21.2,.408],[TV+'delos-14',14,72,1.25,17.3,.408],[TV+'delos-12',12,72,1.25,15,.408],[TV+'delos-10',10,72,1.25,12.7,.408],[TV+'delos-8',8,72,1.25,9.9,.454],[TV+'delos-6',6,72,1.25,7.6,.454],[TV+'delos-4.5',4.5,72,1.25,5.6,.499],[TV+'delos-3.5',3.5,72,1.25,4.4,.499],
[TV+'panoptic-41',41,68,2,46,.953],[TV+'panoptic-35',35,68,2,38.7,.726],[TV+'panoptic-27',27,68,2,30.5,.465],[TV+'panoptic-24',24,68,1.25,27,.233],[TV+'panoptic-19',19,68,1.25,21.3,.187],
[TV+'delite-18.2',18.2,62,1.25,19.1,.216],[TV+'delite-13',13,62,1.25,13.8,.221],[TV+'delite-9',9,62,1.25,9.6,.207],[TV+'delite-7',7,62,1.25,7.5,.207],[TV+'delite-5',5,62,1.25,5.3,.213],[TV+'delite-3',3,62,1.25,3.2,.221],[TV+'pl-ssl-55',55,50,2,46,.513],
[ES+'100-25',25,100,2,41,1.09],[ES+'100-20',20,100,2,34.8,.916],[ES+'100-14',14,100,2,24.4,.845],[ES+'100-9',9,100,2,15.7,.63],[ES+'100-5.5',5.5,100,2,9.6,.62],
[ES+'82-30',30,82,2,43,.995],[ES+'82-24',24,82,2,33.5,.7],[ES+'82-18',18,82,2,25.3,.395],[ES+'82-14',14,82,1.25,18.9,.27],[ES+'82-11',11,82,1.25,15.9,.29],[ES+'82-8.8',8.8,82,1.25,12.4,.25],[ES+'82-6.7',6.7,82,1.25,9.5,.235],[ES+'82-4.7',4.7,82,1.25,6.9,.22],
[ES+'68-40',40,68,2,45.5,1.02],[ES+'68-34',34,68,2,38.6,.7],[ES+'68-28',28,68,2,31.8,.475],[ES+'68-24',24,68,1.25,27.2,.34],[ES+'68-20',20,68,1.25,22.8,.265],[ES+'68-16',16,68,1.25,18.2,.165],
[PX+40,40,70,2,null,.7],[PX+30,30,70,2,null,.74],[PX+20,20,70,1.25,null,.335],[PX+14,14,70,1.25,null,.365],[PX+10,10,70,1.25,null,.39],[PX+7,7,70,1.25,null,.39],[PX+5,5,70,1.25,null,.395],[PX+3.5,3.5,70,1.25,null,.405],
[HY+24,24,68,1.25,null,.311],[HY+17,17,68,1.25,null,.385],[HY+13,13,68,1.25,null,.387],[HY+10,10,68,1.25,null,.391],[HY+8,8,68,1.25,null,.37],[HY+5,5,68,1.25,null,.401],
[XC+25,25,60,1.25,25,.184],[XC+18,18,60,1.25,18.4,.184],[XC+12,12,60,1.25,13,.178],[XC+9,9,60,1.25,9.5,.17],[XC+7,7,60,1.25,7,.184],[XC+5,5,60,1.25,5.1,.184]];
for(const [id,f,a,b,s,kg] of EP){const r=get('EYEPIECES',id);if(!r)continue;
 if(r.f!==f)bad(id,'f',r.f,f);if(r.afov!==a)bad(id,'afov',r.afov,a);if(r.barrel!==b)bad(id,'barrel',r.barrel,b);
 if(s){const u=r.stop||r.f*r.afov*Math.PI/180;const tol=r.stop?Math.max(.05,.012*s):.04*s;if(!near(u,s,tol))bad(id,r.stop?'field stop':'field stop from apparent field',+u.toFixed(2),s)}
 else if(r.stop&&r.stop>(r.barrel===2?46:27)+.01)bad(id,'field stop wider than barrel',r.stop,r.barrel===2?46:27);
 if(!kgok(r.kg,kg))bad(id,'kg',r.kg,kg)}
// cameras: id,w,h,px,back,kg,mono,qe,rnMin,rnMax
const CA=[['asi2600',23.5,15.7,3.76,17.5,.7,0,.8,1,3.3],['asi2600m',23.5,15.7,3.76,17.5,.7,1,.91,1,3.3],['asi533',11.31,11.31,3.76,17.5,.47,0,.8,1,3.8],['asi533m',11.31,11.31,3.76,17.5,.47,1,.91,1,3.8],['asi6200',36,24,3.76,17.5,.7,0,.8,.86,3.7],['asi2400',36,24,5.94,17.5,.7,0,.8,1.1,9],['asi294',19.1,13,4.63,17.5,.41,0,.75,1.2,7.3],['asi1600',17.7,13.4,3.8,17.5,.41,1,.6,1.2,3.7],['asi183',13.2,8.8,2.4,17.5,.41,0,.84,1.6,3.1],['asi585',11.2,6.3,2.9,17.5,.12,0,.91,.7,9],['asi678',7.7,4.3,2,12.5,.126,0,.83,.6,2.7],['asi662',5.6,3.2,2.9,12.5,.126,0,.91,.8,6.9],['asi462',5.6,3.2,2.9,12.5,.12,0,null,.47,2.65],['asi174',11.3,7.1,5.86,17.5,.14,1,.77,3.5,7],['asi120',4.8,3.6,3.75,12.5,.1,0,null,4,6.6],
['ff24',35.8,23.9,5.96,55,null,0,null,0,99],['ff45',35.9,23.9,4.37,55,null,0,null,0,99],['ff61',35.7,23.8,3.76,55,null,0,null,0,99],['apsc24',23.5,15.6,3.91,55,null,0,null,0,99],['apsccanon',22.4,14.9,3.2,55,null,0,null,0,99],['mft20',17.35,13,3.34,55,null,0,null,0,99]];
for(const [id,w,h,px,back,kg,m,q,r0,r1] of CA){const r=get('CAMERAS',id);if(!r)continue;
 if(!near(r.w,w,.012*w))bad(id,'w',r.w,w);if(!near(r.h,h,.012*h))bad(id,'h',r.h,h);if(!near(r.px,px,.012*px))bad(id,'px',r.px,px);if(!near(r.back,back,.01))bad(id,'back',r.back,back);
 if(kg&&!near(r.kg,kg,.02+.05*kg))bad(id,'kg',r.kg,kg);if(!!r.mono!==!!m)bad(id,'mono',r.mono,!!m);if(q&&!near(r.qe,q,.07))bad(id,'qe',r.qe,q);if(r.rn<r0-.01||r.rn>r1+.01)bad(id,'read noise',r.rn,r0+'-'+r1);
 if(/QHY/.test(r.name)&&![14.5,23.5].includes(r.back))bad(id,'back focus of the QHY model named in the label',r.back,'14.5 (current) or 23.5 (first version)')}
const eq=(k,id,f,v,t)=>{const r=get(k,id);if(r&&!near(r[f],v,t||1e-9))bad(id,f,r[f],v)};
for(const [id,x] of [['b15',1.5],['b2s',2],['b2',2],['b225',2.25],['b25',2.5],['b3',3],['t25',2.5],['t4',4],['t5',5]])eq('BARLOWS',id,'factor',x);
eq('BARLOWS','t25','kg',.204,.06);eq('BARLOWS','t4','kg',.545,.08);eq('BARLOWS','t5','kg',.181,.06);eq('BARLOWS','b2s','kg',.085,.06);eq('BARLOWS','b3','kg',.15,.06);
for(const [id,f,v,t] of [['cc1','factor',1],['cc1','back',55],['cc1','minN',3.5],['cc115','factor',1.15],['cc115','back',55.5,.6],['cc115','minN',3],['cc095','factor',.95],['cc095','back',55],['cc095','circle',31.5,3.6],['cc095','minN',3.5,.5],['cc095','kg',.285,.066],['cc075','factor',.75],['cc075','back',55],['cc075','circle',28],['cc075','shift',0],['cc075','kg',.335,.07],['cc075','minN',3.25,.26]])eq('CORRECTORS',id,f,v,t);
{const r=get('CORRECTORS','cc115');if(r&&!near(r.eyepieceNeed-r.shift,19.05,4))bad('cc115','in-travel with an eyepiece (eyepieceNeed - shift)',r.eyepieceNeed-r.shift,'about 19 (3/4 inch, Tele Vue)')}
for(const f of D.FOCUSERS)if(!near(f.bore,/big3/.test(f.id)?76.2:/125/.test(f.id)?31.75:50.8,.3))bad(f.id,'bore',f.bore,'');
eq('FOCUSERS','low2','height',36.8,3);eq('FOCUSERS','low2','travel',38.1,1);eq('FOCUSERS','photo2','height',48,6);eq('FOCUSERS','hel2','height',24,5);eq('FOCUSERS','big3','travel',50,3);eq('FOCUSERS','rp125','travel',49,6);
for(const [id,v] of [['boro',2.23],['plate',2.52],['quartz',2.203],['zero',2.53]])eq('GLASS',id,'density',v,.03);
eq('TUBES','steel','density',7.85,.03);eq('TUBES','alu','density',2.7,.02);
for(const s of [31,38.6,47,50,54,63,70,75,88,100,110,125])if(!D.SECONDARIES.some(x=>near(x,s,.05)))bad('SECONDARIES','size missing or changed','-',s);
if(D.SECONDARIES.length!==19)bad('SECONDARIES','count',D.SECONDARIES.length,19);D.SECONDARIES.forEach((x,i,a)=>{if(i&&x<=a[i-1])bad('SECONDARIES','order',x,a[i-1])});
// targets: id, RA, dec, position tolerance arcmin, mag, magTol, long, short, size tolerance, pa (null = round or not published)
const T=[['m31',10.6848,41.269,1,3.4,.1,190,60,.03,35],['m42',83.8187,-5.3897,2,4,.1,65,60,.02,null],['m45',56.869,24.105,8,1.6,.1,120,120,.1,null],['m13',250.4235,36.4613,1,5.8,.1,20,20,.02,null],['m51',202.4696,47.1952,1,8.4,.1,11.2,6.9,.02,163],['m57',283.3959,33.0286,1,8.8,.1,1.4,1,.1,null],['m27',299.9016,22.721,1,7.4,.15,8,5.6,.03,null],['m81',148.8882,69.0653,1,6.9,.1,26.9,14.1,.02,157],['m101',210.8023,54.349,1,7.9,.1,28.8,26.9,.02,null],['m104',189.9976,-11.6231,1,8,.1,9,4,.13,90],['m33',23.462,30.6602,1,5.7,.1,70.8,41.7,.02,23],['m8',270.922,-24.3802,1,4.8,.3,90,40,.02,null],['m16',274.7007,-13.8072,1,6.2,.3,null,null,0,null],['m1',83.6332,22.0145,1,8.4,.1,6.5,4.4,.1,null],['ngc7000',314.8214,44.5288,15,4,.1,120,null,.02,null],['veil',314.0795,31.7428,6,7,.1,60,8,.02,null],['ngc869',35,57.133,2,3.7,.1,60,null,.02,null],['ngc891',35.6392,42.3491,1,10,.15,13.5,2.5,.02,22],['b33',85.2458,-2.4583,1,null,0,null,null,0,null],['m87',186.549,12.9462,15,8.9,.1,8.9,5.8,.02,128]];
for(const [id,ra,dec,pt,mag,mt,l,s,st,pa] of T){const r=get('TARGETS',id);if(!r)continue;
 const dist=60*Math.hypot((r.ra-ra)*Math.cos(dec*Math.PI/180),r.dec-dec);if(dist>pt)bad(id,'position off by '+dist.toFixed(1)+"'",r.ra+','+r.dec,ra+','+dec);
 if(mag!==null&&!near(r.mag,mag,mt))bad(id,'mag',r.mag,mag);if(l&&!near(r.w,l,st*l+.01))bad(id,'long axis',r.w,l);if(s&&!near(r.h,s,st*s+.01))bad(id,'short axis',r.h,s);if(pa!==null&&!near(r.pa,pa,4))bad(id,'pa',r.pa,pa)}
for(const [id,a,b,m0,m1] of [['moon',1760,2046,-12.8,-9.5],['jupiter',29.8,50.1,-2.94,-1.66],['saturn',14.5,20.1,-.55,1.17],['mars',3.5,25.1,-2.94,1.86]]){const r=get('TARGETS',id);if(!r)continue;const mid={moon:1865,jupiter:44,saturn:18.5,mars:21}[id];if(r.arcsec<a||r.arcsec>b||!near(r.arcsec,mid,.12*mid))bad(id,'arcsec',r.arcsec,a+'-'+b);if(r.mag<m0||r.mag>m1)bad(id,'mag',r.mag,m0+' to '+m1)}
const B=[[21.76,22],[21.6,21.75],[21.3,21.6],[20.8,21.3],[19.25,20.3],[18.5,19.25],[18,18.5],[17,18],[15,17.5]];
B.forEach(([a,b],i)=>{const r=D.SKIES[i];if(!r||r[2]!==i+1||r[0]<a||r[0]>b)bad('sky'+(i+1),'SQM',r&&r[0],a+'-'+b)});
const n={EYEPIECES:87,CAMERAS:21,TARGETS:24,PRESETS:7};for(const k in n)if(D[k].length!==n[k])bad(k,'count',D[k].length,n[k]);
if(fails.length){console.log('FAILED '+fails.length);fails.forEach(x=>console.log(x));process.exit(1)}console.log('all confirmed values match');
