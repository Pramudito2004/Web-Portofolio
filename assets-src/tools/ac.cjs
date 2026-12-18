// Large screenshots of the opening, the Quadplane stop and the takeoff. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/ac.cjs  -> .shots/a0.png, a1.png, a2.png
const fs_=require("fs");const OUT=process.cwd()+"/.shots/";fs_.mkdirSync(OUT,{recursive:true});
const {chromium}=require(process.cwd()+'/node_modules/@playwright/test');const sharp=require(process.cwd()+'/node_modules/sharp');const o=OUT;
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--enable-gpu']});const c=await b.newContext({viewport:{width:1600,height:900},deviceScaleFactor:1.75});const p=await c.newPage();
p.on('console',m=>['error','warning'].includes(m.type())&&console.log(m.type(),m.text().slice(0,300)));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:3000/hangar');await p.waitForTimeout(6000);
const go=async(id,k=.1)=>{await p.evaluate(([id,k])=>{const e=document.getElementById(id);scrollTo({top:e.offsetTop+(e.offsetHeight-innerHeight)*k,behavior:'instant'})},[id,k]);await p.waitForTimeout(1800)};
await p.screenshot({path:o+'a0.png'});await go('quadplane');await p.screenshot({path:o+'a1.png'});await go('contact',.3);await p.screenshot({path:o+'a2.png'});
await sharp(o+'a1.png').metadata().then(m=>console.log(m.width,m.height));await b.close()})()
