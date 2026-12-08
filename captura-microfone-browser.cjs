'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='http://aura-fixture.test';
const root=__dirname;
const tomorrow='2026-11-22';
const slots=[
 {id:'e1',titulo:'Treino',data:'2026-11-21',inicio:'11:00',fim:'11:45',local:'Academia',lembrete:'15'},
 {id:'e2',titulo:'Reunião do projeto',data:tomorrow,inicio:'14:00',fim:'14:30',local:'Olinda'},
 {id:'e3',titulo:'Aula',data:'2026-11-21',inicio:'14:00',fim:'14:30'}];
const tasks=[
 {id:'t1',titulo:'Revisar introdução do TCC',data:'2026-11-21',status:'aberta'},
 {id:'t2',titulo:'Pagar internet',data:'2026-11-20',status:'aberta'},
 {id:'t3',titulo:'Leitura para revisão',data:'2026-11-21',status:'feita'},
 {id:'t4',titulo:'Enviar comprovante',status:'aberta'}];
const fixture={usuario:'teste@example.test',seq:1,config:{sc148_auto:'Não',sc148_prefs:'{"duration":30,"buffer":15}'},tarefas:tasks,eventos:slots,habitos:[{id:'h1',nome:'Leitura',dias:'0,1,2,3,4,5,6',ativo:'Sim'},{id:'h2',nome:'Alongamento',dias:'1,3,5',ativo:'Sim'}],registros:[{id:'h2-old',habito_id:'h2',data:'2026-11-16'}],metas:[{id:'m1',titulo:'Ler 2 livros',progresso:40,status:'ativa'}],notas:[]};
async function open(browser,width,height,theme,touch=false){
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
 const page=await ctx.newPage();page.setDefaultTimeout(6500);
 page.on('pageerror',err=>{throw err});
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/pwa-transport.js')return route.fulfill({contentType:'text/javascript',body:'/* transporte simulado abaixo */'});
  const rel=u.pathname==='/'?'index.html':u.pathname.slice(1),p=path.resolve(root,rel);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p))return route.abort();
  return route.fulfill({path:p});
 });
 await page.addInitScript(fixture=>{
  const Base=Date,t=new Base(2026,10,21,9,0).getTime();
  window.Date=class extends Base{constructor(...a){super(...(a.length?a:[t]))}static now(){return t}};
  localStorage.setItem('sc_nov_30e','1');
  const bridge=(ok,fail)=>new Proxy({}, {get:(_,n)=>{
   if(n==='withSuccessHandler')return fn=>bridge(fn,fail);
   if(n==='withFailureHandler')return fn=>bridge(ok,fn);
   if(n==='getDados')return ()=>setTimeout(()=>ok?.(structuredClone(fixture)),0);
   if(n==='trajeto')return ()=>ok?.({minutos:0});
   if(n==='enviarComando')return cmd=>(window.__fixtureSends||=[]).push({cmd,ok,fail});
   return ()=>{};
  }});
  window.google={script:{run:bridge()}};
  window.__micStarts=0;
  window.SpeechRecognition=class {
   start(){window.__micStarts++;this.onstart?.();}
   stop(){this.onend?.();}
  };
  localStorage.setItem('sc193_hoje_formato','caderno');
 },fixture);
 assert.equal((await page.goto(origin,{waitUntil:'domcontentloaded'})).status(),200);
 await page.waitForFunction(()=>window.SC190Dashboard&&window.SC126&&document.getElementById('sc191-navigation'));
 await page.locator('#carregando').waitFor({state:'hidden'});
 await page.evaluate(theme=>{
  irPara('hoje');
  if(window.sc69SetTheme)sc69SetTheme(theme);
 },theme);
 return {page,ctx};
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const [width,theme] of [[320,'editorial'],[390,'minimal'],[390,'executive'],[1100,'editorial']]){
   const {page,ctx}=await open(browser,width,850,theme,width<500);
   try{
    await page.locator('#sc190-dashboard[data-format="caderno"]').waitFor();
    const mic=page.locator('#topo').getByRole('button',{name:'Ditar por voz',exact:true});
    const history=page.locator('#topo').getByRole('button',{name:'Histórico da conversa',exact:true});
    await mic.waitFor();
    const svg=mic.locator('svg');
    const styles=await svg.evaluate(el=>{const s=getComputedStyle(el),st=getComputedStyle(el.querySelector('path'));const r=el.getBoundingClientRect();return [r.width,r.height,s.visibility,st.stroke,st.fill]});
    assert.deepEqual(styles.slice(0,3),[22,22,'visible']);
    assert.match(styles[3],/^rgb/);
    assert.equal(styles[4],'none');
    const mx=await mic.boundingBox(),hx=await history.boundingBox();
    assert(mx.x+mx.width<=hx.x+2,'microfone e histórico não se sobrepõem');
    await mic.click();assert.equal(await mic.getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>__micStarts),1);
    await mic.click();assert.equal(await mic.getAttribute('aria-pressed'),'false');
    await history.click();
    const modal=page.locator('#modal').getByRole('button',{name:'Ditar por voz',exact:true});
    await modal.locator('svg').waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined;mostrarMicrofone()});
    await mic.waitFor({state:'hidden'});await history.waitFor();
    assert.equal(await page.locator('#captura').evaluate(el=>getComputedStyle(el).paddingRight),'48px');
   }finally{await ctx.close();}
  }
  console.log('PASS: ícone nítido no Caderno, temas claro/escuro, celular e computador; toque, histórico e navegador sem ditado.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
