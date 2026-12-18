// All tour stops on desktop or phone, plus a contact sheet. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/shots.cjs [desk|phone]  -> .shots/<desk|phone>-sheet.jpg
const {chromium,devices}=require(process.cwd()+'/node_modules/@playwright/test');const fs=require('fs');
const out=process.cwd()+'/.shots';fs.mkdirSync(out,{recursive:true});const sharp=require(process.cwd()+'/node_modules/sharp');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--enable-gpu']});
const only=process.argv[2];
for(const [n,o] of Object.entries({desk:{viewport:{width:1440,height:810}},phone:{...devices['Pixel 7']}})){if(only&&only!==n)continue;
const c=await b.newContext(o);const p=await c.newPage();p.on('console',m=>['error','warning'].includes(m.type())&&console.log(n,m.type(),m.text().slice(0,300)));p.on('pageerror',e=>console.log(n,'ERR',e.message));
await p.goto('http://localhost:3000/hangar');await p.waitForTimeout(5000);
const ids=await p.$$eval('section[id]',s=>s.map(x=>x.id));const files=[];
const shot=async k=>{const f=`${out}/${n}-${k}.png`;await p.screenshot({path:f,scale:'css'});files.push(f)};
for(const id of ids){await p.evaluate(id=>{const e=document.getElementById(id);window.scrollTo({top:e.offsetTop+innerHeight*.1,behavior:'instant'})},id);await p.waitForTimeout(id==='wall'?2500:700);await shot(id);}
for(const k of [.35,.55,.8]){await p.evaluate(k=>{const e=document.getElementById('contact');window.scrollTo({top:e.offsetTop+(e.offsetHeight-innerHeight)*k,behavior:'instant'})},k);await p.waitForTimeout(900);await shot('fly'+k*100);}
await p.click('text=Lihat denah');await p.waitForTimeout(900);await shot('plan');
const {width,height}=o.viewport;const cols=n==='desk'?3:8;const w=n==='desk'?660:250,h=Math.round(w*height/width);
await sharp({create:{width:cols*w,height:Math.ceil(files.length/cols)*h,channels:3,background:'#fff'}}).composite(await Promise.all(files.map(async(f,i)=>({input:await sharp(f).resize(w,h,{fit:'fill'}).toBuffer(),left:(i%cols)*w,top:Math.floor(i/cols)*h})))).jpeg({quality:88}).toFile(`${out}/${n}-sheet.jpg`);
console.log(n,ids.length,files.length)}await b.close()})()
