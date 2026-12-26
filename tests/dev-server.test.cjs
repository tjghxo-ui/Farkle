const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {resolve}=require('node:path');
const {readdirSync}=require('node:fs');
const vm=require('node:vm');
const root=resolve(__dirname,'../dist');

test('development server serves every game script and every WebP asset, with browser globals',async t=>{
 const server=spawn(process.execPath,['scripts/dev.mjs'],{cwd:resolve(__dirname,'..'),env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
 t.after(()=>server.kill());
 const url=await new Promise((res,rej)=>{
  const timeout=setTimeout(()=>rej(Error('dev server startup timeout')),5000);
  server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timeout);res(match[0]);}});
  server.on('exit',code=>{clearTimeout(timeout);rej(Error('dev server exited: '+code));});
  server.on('error',rej);
 });
 const page=await fetch(url);assert.equal(page.status,200);
 const html=await page.text(),scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 const ctx=vm.createContext({});
 for(const script of scripts){
  const r=await fetch(url+'/'+script);assert.equal(r.status,200,script);assert.match(r.headers.get('content-type'),/javascript/);
  const source=await r.text();if(script.split('?')[0]!=='game.js')vm.runInContext(source,ctx,{filename:script});
 }
 assert.equal(vm.runInContext('FarkleDialogue.saltvik.atmosphere.village.length',ctx),6);
 assert.equal(vm.runInContext('FarkleDialogue.saltvik.npcs.bart.name',ctx),'바트');
 const images=readdirSync(resolve(root,'assets'),{recursive:true}).filter(x=>x.endsWith('.webp'));
 assert.ok(images.length>=35);
 for(const file of images){
  const asset=await fetch(url+'/assets/'+file.replaceAll('\\','/'),{method:'HEAD'});
  assert.equal(asset.status,200,file);assert.equal(asset.headers.get('content-type'),'image/webp');
 }
 assert.match(html, /rel="icon" type="image\/png" href="assets\/ui\/krendel-crest\.png"/);
 assert.match(html, /class="crest" src="assets\/ui\/krendel-crest\.png"/);
 assert.match(html, /class="coin" src="assets\/ui\/kren-coin\.webp"/);
 const crest=await fetch(url+'/assets/ui/krendel-crest.png');
 assert.equal(crest.status,200);assert.equal(crest.headers.get('content-type'),'image/png');
 assert.equal(Buffer.from(await crest.arrayBuffer()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal((await fetch(url+'/missing.js')).status,404);
 assert.equal((await fetch(url+'/README.md')).status,404);
});
