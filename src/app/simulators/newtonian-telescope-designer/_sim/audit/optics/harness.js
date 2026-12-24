// Loads the page code outside a browser: real engine/data/drawing/app, stubbed DOM and VIEW (star() calls are recorded).
const fs=require('fs'),path=require('path');
module.exports=function(dir){const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
 const ENGINE=new Function(rd('engine.js')+';return ENGINE')(),DATA=new Function(rd('data.js')+';return DATA')();
 const FIELDS=new Function(rd('fields.js')+';return FIELDS')();const DRAW=new Function('ENGINE',rd('drawing.js')+';return DRAW')(ENGINE);
 const els={},stars=[];
 function el(id){const o={id,_h:'',style:{},dataset:{},classList:{contains:()=>false},clientWidth:1000,offsetHeight:100,className:'',value:'',children:[],
  set innerHTML(v){this._h=v},get innerHTML(){return this._h},setAttribute(){},getAttribute(){return null},addEventListener(){},querySelector:()=>el('x'),querySelectorAll:()=>[],closest:()=>el('x'),matches:()=>false,add(){},appendChild(){},remove(){},replaceWith(){},scrollIntoView(){},
  getBoundingClientRect:()=>({top:0,bottom:500,left:0,right:900}),getContext:()=>({drawImage(){}})};return o}
 const $=id=>els[id]||(els[id]=el(id));
 const document={getElementById:$,querySelector:()=>el('x'),querySelectorAll:s=>s==='[data-star]'?[0,1,2].map(i=>{const e=el('s'+i);e.dataset.star=String(i);return e}):[],addEventListener(){},createElement:()=>el('n'),documentElement:el('root'),activeElement:null,body:el('b')};
 const location={hash:'',origin:'',pathname:'',search:''};
 const win={addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),innerHeight:900,scrollY:0,devicePixelRatio:1,location,document};win.parent=win;
 const obs=class{observe(){}};
 const VIEW={star:(cv,o)=>stars.push(o),camera:()=>({}),eyepiece:()=>({})};
 let s=rd('app.js');const k=s.lastIndexOf('})();');
 s=s.slice(0,k)+';__out.api={shooting,powerCard,BASE,LIMITS,work,design,applyPreset,setFocuser,setTube,planFocus,nextSize,litAt,sheetRows,checks,set,perfStage,perfMore,camMore,shapeSpan,paintShapes,cutOpts,len,big,kg,setS:x=>{S=x;C=work(S)},getS:()=>S,getC:()=>C,recalc:()=>{C=work(S)}};\n'+s.slice(k);
 const out={};
 new Function('__out','FIELDS','ENGINE','DATA','DRAW','VIEW','document','window','location','localStorage','navigator','requestAnimationFrame','ResizeObserver','MutationObserver','Option',s)
  (out,FIELDS,ENGINE,DATA,DRAW,VIEW,document,win,location,{getItem:()=>null,setItem(){}},{},()=>1,obs,obs,function(){});
 const A=out.api;A.els=els;A.stars=stars;A.ENGINE=ENGINE;A.DATA=DATA;A.DRAW=DRAW;A.FIELDS=FIELDS;
 A.preset=(id,over)=>{const S=JSON.parse(JSON.stringify(A.BASE));A.applyPreset(S,id);S.unit='mm';Object.assign(S,over||{});A.setS(S);return A.getC()};
 return A};
