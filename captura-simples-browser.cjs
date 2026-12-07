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
  const {page,ctx}=await open(browser,360,780,'minimal',true);
  try{
   const review=page.locator('#sc-cap-review'),duration=review.getByLabel('Duração (min)');
   const save=page.getByRole('button',{name:'Salvar compromisso',exact:true});
   await page.evaluate(()=>{D.config.sc148_prefs='{"buffer":0}';});
   await page.locator('#captura').fill('Marque revisão hoje às 11h50');
   await review.waitFor();
   assert.equal(await duration.count(),0);
   assert.doesNotMatch(await review.innerText(),/duração/i);
   assert.match(await review.innerText(),/11:50–12:20/);
   assert.equal(await page.evaluate(()=>D.eventos.length),3,'duração sugerida requer confirmação');
   assert.equal(await page.getByRole('button',{name:'Conferir horário',exact:true}).count(),0);
   assert.equal(await review.getByLabel('Dia',{exact:true}).isVisible(),false);
   await save.tap();
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='11:50'&&e.fim==='12:20'));
   assert.equal(await page.evaluate(()=>D.eventos.filter(e=>e.inicio==='11:50').length),1);
   await page.locator('#captura').fill('Marque reunião amanhã às 16h');
   await review.waitFor();
   await review.getByText('Editar data e hora',{exact:true}).tap();
   await review.getByLabel('Hora',{exact:true}).fill('');
   await save.tap();
   await review.locator('#sc-cap-error-0').waitFor();
   assert.equal(await review.locator('#sc-cap-error-0').innerText(),'Informe o horário de início.');
   assert.equal(await review.getByLabel('Hora',{exact:true}).inputValue(),'');
   await review.getByLabel('Hora',{exact:true}).fill('17:05');
   await save.tap();
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='17:05'&&e.fim==='17:35'));
   assert.equal(await page.evaluate(()=>D.eventos.some(e=>e.inicio==='16:00')),false);
   await page.locator('#captura').fill('Marque consulta amanhã às 13h45');
   await review.waitFor();
   await save.tap();
   await review.getByText(/Conflito: Reunião do projeto/).waitFor();
   assert.equal(await duration.count(),0);
   assert.equal(await page.evaluate(()=>D.eventos.some(e=>e.inicio==='13:45')),false);
   await review.getByRole('button',{name:'Usar 14:30',exact:true}).tap();
   await page.waitForFunction(()=>!document.querySelector('.sc191-cap-conflict'));
   await save.tap();
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='14:30'&&e.fim==='15:00'));
   // Compatibilidade com um rascunho gravado na versão que exigia duração manual.
   await page.evaluate(()=>{
    const text='Marque retorno amanhã às 19h',cards=SCCapturaAgenda.recognize(text);
    localStorage.setItem('sc_captura_agenda:'+sc166Escopo,JSON.stringify({text,cards,suf:'',local:true,at:Date.now()}));
   });
   await page.reload({waitUntil:'domcontentloaded'});
   await review.waitFor();
   assert.equal(await duration.count(),0);
   await save.tap();
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='19:00'&&e.fim==='19:30'));
   await page.locator('#captura').fill('Marque uma apresentação amanhã das 15h30 às 16h15');
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='15:30'&&e.fim==='16:15'));
   assert.equal(await duration.count(),0);
   await page.locator('#captura').fill('Marque uma ligação amanhã');
   await review.waitFor();
   assert.equal(await duration.count(),0);
   await review.getByLabel('Hora',{exact:true}).fill('18:00');
   await save.tap();
   await page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='18:00'&&e.fim==='18:30'));
   // Simula Google Agenda que não responde. O formulário não trava nem confirma gravação.
   page.setDefaultTimeout(13000);
   await page.evaluate(()=>{D.config.google_agenda='Sim';});
   await page.locator('#captura').fill('Marque conferência amanhã às 20h');
   await review.waitFor();
   await review.getByText('Editar data e hora',{exact:true}).tap();
   await review.getByLabel('Hora',{exact:true}).fill('20:15');
   await save.tap();
   await page.getByRole('button',{name:'Conferindo…',exact:true}).waitFor();
   await review.getByText(/Google Agenda ainda não conferido/).waitFor();
   await save.waitFor();
   assert.equal(await save.isEnabled(),true);
   assert.equal(await duration.count(),0);
   assert.match(await review.innerText(),/20:15–20:45/);
   assert.equal(await page.evaluate(()=>D.eventos.some(e=>e.inicio==='20:15')),false);
   console.log('PASS: Android, salvar em um toque, conflito, retomada e timeout sem perder edição.');
  }finally{await ctx.close();}
  const desktop=await open(browser,1280,800,'minimal');
  try{
   const review=desktop.page.locator('#sc-cap-review');
   await desktop.page.evaluate(()=>{D.config.sc148_prefs=JSON.stringify({buffer:0});});
   await desktop.page.locator('#captura').fill('Marque revisão hoje às 11h50');
   await review.waitFor();
   assert.equal(await review.getByLabel('Duração (min)').count(),0);
   await desktop.page.getByRole('button',{name:'Salvar compromisso',exact:true}).click();
   await desktop.page.waitForFunction(()=>D.eventos.some(e=>e.inicio==='11:50'&&e.fim==='12:20'));
   console.log('PASS: computador, revisão sem campo de duração.');
  }finally{await desktop.ctx.close();}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
