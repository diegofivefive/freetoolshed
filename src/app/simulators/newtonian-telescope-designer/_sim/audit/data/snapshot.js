// Lists every built-in number that changed since the last review. node snapshot.js [src] [--accept]
// Catches slips in figures that have no published source to compare with. After a deliberate change, run with --accept.
const fs=require('fs'),path=require('path'),dir=process.argv.slice(2).find(a=>a[0]!=='-')||path.join(__dirname,'../../src'),file=path.join(__dirname,'snapshot.json');
const DATA=new Function(fs.readFileSync(path.join(dir,'data.js'),'utf8')+';return DATA')(),flat={};
(function walk(v,k){if(v&&typeof v==='object')for(const i in v)walk(v[i],k+'/'+(Array.isArray(v)&&v[i]&&v[i].id||i));else flat[k]=v})(DATA,'');
if(process.argv.includes('--accept')){fs.writeFileSync(file,JSON.stringify(flat));console.log('saved '+Object.keys(flat).length+' values');process.exit(0)}
const old=JSON.parse(fs.readFileSync(file)),ch=[...new Set([...Object.keys(old),...Object.keys(flat)])].filter(k=>old[k]!==flat[k]);
ch.forEach(k=>console.log('CHANGED '+k+': '+old[k]+' -> '+flat[k]));console.log(Object.keys(flat).length+' values, '+ch.length+' changed');process.exit(ch.length?1:0);
