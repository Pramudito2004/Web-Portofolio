// Sharp screenshots of chosen stops. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/see.cjs toolbox desk contact:.3  -> .shots/s-<stop>.jpg (the number is how far into the stop)
const fs_=require("fs");const OUT=process.cwd()+"/.shots/";fs_.mkdirSync(OUT,{recursive:true});
const {chromium}=require(process.cwd()+'/node_modules/@playwright/test');const sharp=require(process.cwd()+'/node_modules/sharp');const o=OUT;
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--enable-gpu']});const c=await b.newContext({viewport:{width:1500,height:844},deviceScaleFactor:1.5});const p=await c.newPage();
p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,400)));await p.goto('http://localhost:3000/hangar');await p.waitForTimeout(6000);
for(const a of process.argv.slice(2)){const [id,k=.1]=a.split(':');await p.evaluate(([id,k])=>{const e=document.getElementById(id);scrollTo({top:e.offsetTop+(e.offsetHeight-innerHeight)*k,behavior:'instant'})},[id,+k]);await p.waitForTimeout(1800);
await sharp(await p.screenshot()).jpeg({quality:90}).toFile(o+'s-'+id+'.jpg')}await b.close()})()
