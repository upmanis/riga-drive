// puts the agents' records and credits into the shared files, one line per record as they are now
import fs from 'node:fs';
const S=process.argv[2].replace(/\/?$/,'/'),W=new URL('../../../data/',import.meta.url).pathname;
const ids={...JSON.parse(fs.readFileSync(S+'cands.json')),...(fs.existsSync(S+'extra.json')?JSON.parse(fs.readFileSync(S+'extra.json')):{})};
const cred=JSON.parse(fs.readFileSync(W+'photo-credits.json')),have=new Set(cred.map(c=>c.page));let nc=0;
for(const k of fs.readdirSync(S+'out')){const p=S+'out/'+k+'/record.json';if(!fs.existsSync(p)||!fs.existsSync(W+'buildings/detailed/'+k+'/model.mjs')){console.log('MISSING',k);continue}
 const r=JSON.parse(fs.readFileSync(p)),id=String(ids[k].id);if(r.detail!==k){console.log('DETAIL?',k);continue}
 const f=fs.readdirSync(W+'buildings').filter(f=>f.endsWith('.json')).filter(f=>new RegExp('^\\s*"'+id+'":','m').test(fs.readFileSync(W+'buildings/'+f,'utf8')));
 if(f.length!==1){console.log('FILES',k,id,f);continue}
 const file=W+'buildings/'+f[0],L=fs.readFileSync(file,'utf8').split('\n'),i=L.findIndex(l=>new RegExp('^\\s*"'+id+'":').test(l)),comma=/,\s*$/.test(L[i])?',':'',pre=L[i].match(/^\s*"\d+":\s*/)[0];
 JSON.parse('{'+L[i].replace(/,\s*$/,'')+'}');L[i]=pre+JSON.stringify(r)+comma;fs.writeFileSync(file,L.join('\n'));JSON.parse(fs.readFileSync(file));
 for(const c of JSON.parse(fs.readFileSync(S+'out/'+k+'/credits.json')))if(!have.has(c.page)){have.add(c.page);cred.push({title:c.title,author:c.author,licence:c.licence,page:c.page,use:c.use});nc++}
 console.log('ok',k,f[0]);}
fs.writeFileSync(W+'photo-credits.json',JSON.stringify(cred,null,1));console.log(nc,'credits');
