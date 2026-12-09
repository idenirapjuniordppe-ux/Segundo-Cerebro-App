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
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
try{
 for(const width of [320,390,1100]){
 const {page,ctx}=await open(b,width,910,width===320?'executive':'editorial',width<500);
 try{
 await page.evaluate(()=>{irPara('organizar');document.querySelector('[data-sc126-organize="treino"]').click();});
 const panel=page.locator('#v-organizar .sc197'), modal=page.locator('#modal');
 await panel.getByRole('heading',{name:'Treino',exact:true}).waitFor();
 if(width<500){
 const b=await page.locator('#v-organizar .sc197-organize-tools [data-sc126-organize]').evaluateAll(xs=>xs.map(x=>({w:x.getBoundingClientRect().width,y:x.getBoundingClientRect().y})));
 assert.equal(b.length,7);assert(b.every(x=>x.w>=54));assert.equal(new Set(b.map(x=>Math.round(x.y))).size,2);
 }
 for(const id of ['#fab','#sc5-fab','#sc117-fab'])assert.equal(await page.locator(id).isVisible(),false);
 const c=(n)=>panel.getByRole('button',{name:n,exact:true}).click(),m=(n)=>modal.getByRole('button',{name:n,exact:true}).click();
 const field=(item,n)=>modal.locator('#sc197-items fieldset').nth(item).locator('[data-sc197-field="'+n+'"]');
 const fill=(id,v)=>modal.locator('#sc197-'+id).fill(v);
 async function ack(){await page.waitForFunction(()=>window.__fixtureSends?.some(x=>!x.done)&&fila.length>=1);await page.evaluate(()=>{
  const item=window.__fixtureSends.find(x=>!x.done);item.done=true;
  const c=structuredClone(D.config);item.ok({usuario:D.usuario,seq:(Number(D.seq)||1)+1,config:c,tarefas:structuredClone(D.tarefas),eventos:structuredClone(D.eventos),notas:structuredClone(D.notas)});
 });await page.waitForFunction(()=>!fila.length);}
 await c('Registrar treino');await m('Salvar treino');assert.match(await modal.locator('#sc197-error').innerText(),/nome.*data/);
 if(width!==390){assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+1);await page.keyboard.press('Escape');continue;}
 await fill('title','Treino A');await fill('date','2026-11-20');await fill('min','45');
 await field(0,'name').fill('Supino');await field(0,'qty').fill('4×');await field(0,'reps').fill('10');await field(0,'kg').fill('25');
 assert.equal(await modal.locator('.sc197-block').count(),1);
 await m('Valores diferentes? Adicionar bloco');await field(0,'qty').nth(1).fill('2');await field(0,'reps').nth(1).fill('8');await field(0,'kg').nth(1).fill('27,5');
 assert.equal(await modal.locator('.sc197-block').count(),2);
 assert.equal(await field(0,'kg').first().inputValue(),'25');
 await m('Adicionar exercício');await field(1,'type').selectOption('cardio');await field(1,'name').fill('Corrida');await field(1,'minutes').fill('30');await field(1,'km').fill('5');
 const noteField=i=>field(i,'note');
 assert.equal(await noteField(0).isVisible(),false);
 for(const [i,value] of ['Pegada neutra <controle>','Ritmo leve'].entries()){
  await modal.locator('#sc197-items fieldset').nth(i).getByText('Adicionar observação',{exact:true}).click();
  await noteField(i).fill(value);
 }
 await fill('notes','Observação geral da sessão');
 await ctx.setOffline(true);await m('Salvar treino');
 await panel.getByText(/ainda sem confirmação do servidor/).waitFor();
 assert.equal(await page.evaluate(()=>SC197.decode(D.config,hojeISO()).sessions.length),1);
 assert.deepEqual(await page.evaluate(()=>SC197.decode(D.config,hojeISO()).sessions[0].items[0].sets.map(s=>[s.reps,s.kg])),[[10,25],[10,25],[10,25],[10,25],[8,27.5],[8,27.5]]);
 await ctx.setOffline(false);await ack();
 await c('Abrir');
 assert.deepEqual(await modal.locator('.sc197-exercise-note').allTextContents(),['Pegada neutra <controle>','Ritmo leve']);
 assert.equal(await modal.locator('.sc197-exercise-note controle').count(),0);
 assert.match(await modal.locator('.sc197-snippet').innerText(),/Observação geral da sessão/);
 await m('Usar como modelo');assert.equal(await noteField(0).inputValue(),'');assert.equal(await field(0,'reps').first().inputValue(),'');assert.equal(await field(1,'minutes').inputValue(),'');
 assert.equal(await field(0,'qty').first().inputValue(),'6');
 await field(0,'reps').first().fill('10');await field(0,'kg').first().fill('30');
 await field(1,'minutes').fill('28');await field(1,'km').fill('5');await m('Salvar treino');await ack();
 await c('Evolução');await panel.locator('#sc197-exercise').selectOption('strength:supino');
 assert.match(await panel.innerText(),/30 kg/);assert.match(await panel.innerText(),/27,5 kg/);
 if(process.env.TREINO_SCREENSHOT){await page.locator('#sc197-exercise').evaluate(x=>x.blur());await page.waitForTimeout(1600);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:process.env.TREINO_SCREENSHOT,animations:'disabled'});}
 await panel.locator('#sc197-exercise').selectOption('cardio:corrida');await panel.locator('#sc197-metric').selectOption('pace');assert.match(await panel.innerText(),/5:36 min\/km/);
 await c('Histórico');await cByRow(panel,'21/11/2026');await m('Editar treino');await fill('title','Treino A revisado');
 await field(0,'name').fill('Afundo Smith');await field(0,'qty').fill('3');await field(0,'reps').fill('6-8');await field(0,'kg').fill('40');
 await modal.locator('#sc197-items fieldset').nth(0).getByText('Adicionar observação',{exact:true}).click();
 await noteField(0).fill('Pausa no fundo');
 await m('Salvar treino');await ack();
 assert.deepEqual(await page.evaluate(()=>{
   const a=SC197.decode(D.config,hojeISO()).sessions.find(x=>x.title==='Treino A revisado');return a.items[0].sets.map(z=>[z.reps,z.kg]);
 }),[['6-8',40],['6-8',40],['6-8',40]]);
 await cByRow(panel,'21/11/2026');assert.match(await modal.innerText(),/3 séries × 6-8 rep\. × 40 kg/);assert.deepEqual(await modal.locator('.sc197-exercise-note').allTextContents(),['Pausa no fundo']);await m('Editar treino');
 await modal.locator('#sc197-items fieldset').nth(0).getByText('Editar observação',{exact:true}).click();
 assert.equal(await noteField(0).inputValue(),'Pausa no fundo');await noteField(0).fill('');
 await m('Salvar treino');await ack();await cByRow(panel,'21/11/2026');
 assert.equal(await modal.locator('.sc197-exercise-note').count(),0);
 await m('Arquivar');await ack();await c('Ver arquivado');await m('Restaurar treino');await ack();
 await panel.getByText('Treino A revisado',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>SC197.decode(D.config,hojeISO()).sessions.filter(x=>!x.archived).length),2);
 await c('Registrar treino');await fill('title','Stiff Max');
 await field(0,'name').fill('Stiff');await field(0,'qty').fill('3');await field(0,'reps').fill('Max');await field(0,'kg').fill('70');
 assert.equal(await modal.locator('.sc197-block').count(),1);
 await ctx.setOffline(true);await m('Salvar treino');
 const maxRow=panel.locator('.sc197-row').filter({hasText:'Stiff Max'});
 await maxRow.getByRole('button',{name:'Abrir',exact:true}).click();
 assert.match(await modal.innerText(),/3 séries × Max × 70 kg/);
 await m('Editar treino');assert.equal(await field(0,'reps').inputValue(),'Max');
 await page.keyboard.press('Escape');
 await c('Evolução');await panel.locator('#sc197-exercise').selectOption('strength:stiff');await panel.locator('#sc197-metric').selectOption('reps');
 assert.match(await panel.innerText(),/Sem contagem exata/);
 await ctx.setOffline(false);await ack();
 assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+1);
 await page.locator('#v-organizar .sc197-organize-tools [data-sc126-organize="financas"]').click();await page.locator('#v-organizar .sc196').waitFor();
 }finally{await ctx.close();}
 }
 console.log('Treino real: força, cardio, uso de modelo, evolução, arquivo, restauração, fila offline e retorno a Finanças.');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function cByRow(p,day){await p.locator('.sc197-row').filter({hasText:day}).getByRole('button',{name:'Abrir',exact:true}).click();}
