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
async function until(fn,description){
 for(let n=0;n<80;n++){
  if(await fn())return;
  await new Promise(r=>setTimeout(r,125));
 }
 assert.fail(description);
}
async function waitRevision(page,v){
 await until(async()=>await page.evaluate(()=>navigator.serviceWorker.controller?.state)==='activated'&&(await revision(page))?.revision===v,'aguardar ativação real: '+v);
}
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
   await p.goto(url);await ready(p);
   await waitRevision(p,'2026-12-05h');await clearNotice(p);
   assert(!hits.some(x=>tool.test(x)));
   await ctx.setOffline(true);
   await open(p,'treino');
   await p.getByRole('button',{name:'Tentar novamente'}).waitFor();
   await ctx.setOffline(false);
   await p.evaluate(()=>irPara('hoje'));
   await p.evaluate(()=>abrirTarefa({}));
   await p.locator('#f-tit').fill('Rascunho que precisa ficar');
   usePrevious=false;
   await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
   await until(()=>p.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting),'worker novo deve aguardar enquanto há edição');
   assert.equal((await revision(p)).revision,'2026-12-05h');
   await p.evaluate(()=>SC127Update.check());
   assert.equal(await p.locator('#f-tit').inputValue(),'Rascunho que precisa ficar');
   await clearNotice(p);await p.evaluate(()=>SC127Update.check());
   await p.waitForFunction(()=>window.SC_SHELL_REVISION==='2026-12-09a');
   await waitRevision(p,'2026-12-09a');await ctx.close();
  }
  hits.length=0;
  const ctx=await ctxFor(b);let p=await ctx.newPage(); const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await ready(p);await waitRevision(p,'2026-12-09a');await clearNotice(p);
  assert.equal(await p.evaluate(()=>!!window.SC197UI||!!window.SC196UI),false);
  const cachedTools=await p.evaluate(async()=>{
   const key=(await caches.keys()).find(x=>x.includes('abertura-2026-12-09a-'));
   return (await (await caches.open(key)).keys()).filter(r=>/sc-(?:treino|financas)/.test(r.url)).length;
  });
  assert.equal(cachedTools,9,'worker guardou os módulos para uso offline');
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/sc-(?:treino|financas)/.test(e.name)).length),0,'a página não carrega os módulos na abertura');
  await ctx.setOffline(true);
  const offline=await ctx.newPage();
  offline.on('pageerror',e=>errors.push(e.message));
  const reopen=await offline.goto(url);await ready(offline);await clearNotice(offline);
  assert(reopen.fromServiceWorker(),'reabertura offline precisa usar o service worker');
  assert.equal(await offline.evaluate(()=>D.tarefas[0]?.titulo),'Revisar agenda');
  await open(offline,'treino');
  await offline.getByRole('button',{name:'Registrar treino',exact:true}).click();
  const modal=offline.locator('#modal');
  await modal.locator('#sc197-title').fill('Treino offline');
  const field=(item,n)=>modal.locator('#sc197-items fieldset').nth(item).locator('[data-sc197-field="'+n+'"]');
  await field(0,'name').fill('Afundo Smith');
  await field(0,'qty').fill('3');
  await field(0,'reps').fill('6-8');
  await field(0,'kg').fill('40');
  await modal.getByRole('button',{name:'Adicionar exercício',exact:true}).click();
  await field(1,'type').selectOption('cardio');
  await field(1,'name').fill('Corrida');
  await field(1,'minutes').fill('20');
  await field(1,'km').fill('3');
  await modal.getByRole('button',{name:'Salvar treino',exact:true}).click();
  assert.equal(await offline.evaluate(()=>fila.length),1);
  await offline.reload();await ready(offline);await clearNotice(offline);
  await open(offline,'treino');
  await offline.getByText('Treino offline',{exact:true}).waitFor();
  const saved=await offline.evaluate(()=>{
   const session=SC197.decode(D.config,hojeISO()).sessions.find(x=>x.title==='Treino offline');
   return {sets:session.items[0].sets.map(s=>[s.reps,s.kg]),name:session.items[1].name,pending:fila.length};
  });
  assert.deepEqual(saved,{sets:[['6-8',40],['6-8',40],['6-8',40]],name:'Corrida',pending:1});
  await open(offline,'financas');
  await offline.locator('#v-organizar .sc196').waitFor();
  assert.deepEqual(errors,[]);
  const today=new Date().toLocaleDateString('sv-SE'),id='1'.repeat(32),id2='2'.repeat(32);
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
