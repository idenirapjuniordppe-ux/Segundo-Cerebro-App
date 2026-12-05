'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {chromium,devices}=require('playwright');
const previous=process.env.SC_PREVIOUS;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
const tool=/^sc-(?:treino|financas)/;
let usePrevious=false,hits=[];
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(!url.pathname.startsWith('/app/')){res.writeHead(404).end();return;}
 const rel=url.pathname.slice(5)||'index.html',root=usePrevious?previous:__dirname;
 let file;
 try{
  const resolved=path.resolve(root,rel);
  if(!resolved.startsWith(root+'/'))throw Error('fora');
  file=rel==='pwa-transport.js'?Buffer.from('/* fixture */'):fs.readFileSync(resolved);
 }catch(_){return res.writeHead(404).end();}
 hits.push(rel);
 const suffix=path.extname(rel);
 const body=['.html','.js','.css'].includes(suffix)?zlib.gzipSync(file):file;
 res.writeHead(200,{'Content-Type':types[suffix]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-store',...(file!==body?{'Content-Encoding':'gzip'}:{})}).end(body);
});
const fixture={usuario:'teste@example.test',seq:1,config:{sc148_auto:'Não'},tarefas:[{id:'ex1',titulo:'Revisar agenda',data:'2026-12-05',status:'aberta'}],eventos:[],notas:[],habitos:[],registros:[],financas:[]};
async function ctxFor(b,data=fixture){
 const ctx=await b.newContext({...devices['Pixel 5']});
 ctx.setDefaultTimeout(10000);
 await ctx.addInitScript(fixture=>{
  const bridge=(ok,fail)=>new Proxy({},{get:(_,k)=>{
   if(k==='withSuccessHandler')return f=>bridge(f,fail);
   if(k==='withFailureHandler')return f=>bridge(ok,f);
   if(k==='getDados')return ()=>setTimeout(()=>navigator.onLine?ok?.(structuredClone(fixture)):fail?.(new Error('Offline')),10);
   return ()=>{};
  }});
  localStorage.setItem('sc_nov_30e','1');
  Object.assign(window,{__PWA:true,scPwaConfigurado:()=>true,scPwaAutenticado:()=>true,scPwaStorageScope:()=> 'servidor-de-teste',scPwaSessionMarker:()=> 'sessao-de-teste'});
  window.google={script:{run:bridge()}};
  Object.defineProperty(navigator,'connection',{value:{saveData:true,effectiveType:'4g'}});
 },data);
 return ctx;
}
async function revision(page){return page.evaluate(()=>SC127Update.version(navigator.serviceWorker.controller));}
async function waitRevision(page,v){await page.waitForFunction(async v=>navigator.serviceWorker.controller?.state==='activated'&&(await window.SC127Update?.version(navigator.serviceWorker.controller))?.revision===v,v);}
async function ready(page){await page.locator('#carregando').waitFor({state:'hidden'});await page.waitForFunction(()=>window.SC190Dashboard&&window.SC126);}
async function clearNotice(page){await page.evaluate(()=>{if(!el('modal').classList.contains('hidden'))fecharModal();});}
async function open(page,key){await page.evaluate(key=>{irPara('organizar');document.querySelector('[data-sc126-organize="'+key+'"]').click();},key);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/app/';
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  if(previous){
   usePrevious=true;
   const ctx=await ctxFor(b),p=await ctx.newPage();
   await p.goto(url);await ready(p);assert(hits.some(x=>tool.test(x)));
   await waitRevision(p,'2026-12-05g');await clearNotice(p);
   await p.evaluate(()=>abrirTarefa({}));
   await p.locator('#f-tit').fill('Rascunho que precisa ficar');
   usePrevious=false;
   await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
   await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
   assert.equal((await revision(p)).revision,'2026-12-05g');
   await p.evaluate(()=>SC127Update.check());
   assert.equal(await p.locator('#f-tit').inputValue(),'Rascunho que precisa ficar');
   await clearNotice(p);await p.evaluate(()=>SC127Update.check());
   await p.waitForFunction(()=>window.SC_SHELL_REVISION==='2026-12-05h');
   await waitRevision(p,'2026-12-05h');await ctx.close();
  }
  hits.length=0;
  const ctx=await ctxFor(b);let p=await ctx.newPage(); const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await ready(p);await waitRevision(p,'2026-12-05h');await clearNotice(p);
  assert.equal(await p.evaluate(()=>!!window.SC197UI||!!window.SC196UI),false);
  assert(!hits.some(x=>tool.test(x)),'não baixa ferramentas sem dados vinculados e sem solicitação');
  await ctx.setOffline(true);
  const offline=await ctx.newPage();
  offline.on('pageerror',e=>errors.push(e.message));
  const reopen=await offline.goto(url);await ready(offline);await clearNotice(offline);
  assert(reopen.fromServiceWorker(),'reabertura offline precisa usar o service worker');
  assert.equal(await offline.evaluate(()=>D.tarefas[0]?.titulo),'Revisar agenda');
  await open(offline,'treino');await offline.getByRole('button',{name:'Tentar novamente'}).waitFor();
  await ctx.setOffline(false);
  await offline.evaluate(()=>[...document.querySelectorAll('[data-sc-fast] button')].find(x=>x.textContent==='Tentar novamente')?.click());
  await offline.getByRole('button',{name:'Registrar treino',exact:true}).waitFor();
  await open(offline,'financas');
  await offline.locator('#v-organizar .sc196').waitFor();
  await offline.evaluate(()=>navigator.serviceWorker.controller.postMessage({type:'SC_FAST_WARM'}));
  await offline.waitForFunction(async()=>!!await caches.match('./hero-neural-11-21.webp'));
  await ctx.setOffline(true);
  await offline.reload();await ready(offline);await clearNotice(offline);
  await open(offline,'treino');await offline.getByRole('button',{name:'Registrar treino',exact:true}).waitFor();
  await open(offline,'financas');await offline.locator('#v-organizar .sc196').waitFor();
  assert.deepEqual(errors,[]);
  const today=new Date().toISOString().slice(0,10),id='1'.repeat(32),id2='2'.repeat(32);
  const data={...fixture,config:{...fixture.config,
   sc198_evt_tpl:JSON.stringify({kind:'tpl',id,at:1,value:{name:'Ficha teste',items:[{name:'Supino',type:'strength',rest:90,sets:3,reps:'6-8'}]}}),
   sc198_evt_plan:JSON.stringify({kind:'plan',id:id2,at:2,value:{tpl:id,time:'18:00',date:today,status:'scheduled'}}),
   sc196_evt_due:JSON.stringify({at:1,ops:[{kind:'prefs',id:'general',value:{showAgenda:true}},{kind:'tx',id:'f1',value:{type:'expense',date:today,amount:1000,account:'principal',name:'Conta teste',status:'planned'}}]})
  }};
  const c=await ctxFor(b,data),home=await c.newPage();
  await home.goto(url);await ready(home);
  await home.waitForFunction(()=>SCFast.ready('treino')&&SCFast.ready('financas'));
  await home.locator('#sc190-dashboard .sc198-today').getByRole('button',{name:/Ficha teste/}).waitFor();
  await home.getByRole('button',{name:/Finanças: 1 movimento/}).waitFor();
  await home.evaluate(()=>irPara('agenda'));
  await home.locator('#v-agenda .sc198-in-agenda').getByText(/Ficha teste/).waitFor();
  await c.close();
  console.log('PASS: Android emulado, cache primeiro, migração sem interromper formulário, reconexão e ferramentas offline.');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
