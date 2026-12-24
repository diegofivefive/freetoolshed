// Opens the page from a code folder with app.js's private functions exposed. Used by check.js and measure.js.
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
exports.open=async dir=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eyecam-'));for(const f of fs.readdirSync(dir))fs.copyFileSync(path.join(dir,f),path.join(tmp,f));
 let a=fs.readFileSync(path.join(tmp,'app.js'),'utf8');const i=a.lastIndexOf('})();');
 a=a.slice(0,i)+';window.__A={work,shooting,camScene,eyeScene,shotFacts,shotCard,camMore,camStage,eyeMore,eyeStage,powerCard,seenCard,verdict,checks,applyPreset,span,shotLen,many,litAt,get S(){return S},set(o){Object.assign(S,o);rebuild=true;render();return C},preset(id,o){S=JSON.parse(JSON.stringify(BASE));applyPreset(S,id);Object.assign(S,o||{});rebuild=true;render();return C},get C(){return C}};\n'+a.slice(i);
 fs.writeFileSync(path.join(tmp,'app.js'),a);
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(String(e)));
 await p.goto('file://'+tmp+'/index.html');await p.waitForFunction('window.__A');
 return {p,errs,close:async()=>{await b.close();fs.rmSync(tmp,{recursive:true,force:true})}};};
