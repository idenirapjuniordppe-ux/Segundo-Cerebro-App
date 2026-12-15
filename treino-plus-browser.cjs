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
   if(n==='getDados')return ()=>setTimeout(()=>ok?.(JSON.parse(sessionStorage.getItem("tre-test-server")||JSON.stringify(fixture))),0);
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
try{const {page,ctx}=await open(b,390,950,'editorial',true);
const panel=page.locator('#v-organizar .sc197'),modal=page.locator('#modal');
const go=async()=>{await page.evaluate(()=>SC126.openTreino());await panel.getByRole('heading',{name:'Treino',exact:true}).waitFor();};
const click=n=>panel.getByRole('button',{name:n,exact:true}).click();
const btn=n=>modal.getByRole('button',{name:n,exact:true}).click();
async function ack(){await page.waitForFunction(()=>window.__fixtureSends?.some(x=>!x.done)&&fila.length>=1);await page.evaluate(()=>{
 const item=window.__fixtureSends.find(x=>!x.done);item.done=true;const prev=JSON.parse(sessionStorage.getItem('tre-test-server')||'{}');
 const response={usuario:D.usuario,seq:(Number(prev.seq)||1)+1,config:structuredClone(D.config),tarefas:structuredClone(D.tarefas),eventos:structuredClone(D.eventos),notas:structuredClone(D.notas),financas:structuredClone(D.financas)};
 sessionStorage.setItem('tre-test-server',JSON.stringify(response));item.ok(response);
 });await page.waitForFunction(()=>!fila.length);}
await go();
await click('Fichas');await click('Criar ficha');
await modal.locator('#sc198-name').fill('Ficha A');
await modal.locator('[data-k198="name"]').fill('Supino com barra');
await modal.locator('[data-k198="warm"]').fill('1');
await modal.getByText('Adicionar observação',{exact:true}).click();
await modal.locator('[data-k198="note"]').fill('Controlar a descida');
await btn('Salvar ficha');await ack();
await click('Agendar');await modal.locator('#sc198-time').fill('17:30');await btn('Agendar');await ack();
assert.equal(await page.evaluate(()=>SC197.decode(D.config,hojeISO()).sessions.length),0);
await click('Remarcar');await modal.locator('#sc198-time').fill('18:15');await btn('Salvar nova data');await ack();
await page.evaluate(()=>irPara('agenda'));await page.locator('#v-agenda .sc198-in-agenda').getByText(/18:15.*Ficha A/).waitFor();
await page.evaluate(()=>irPara('hoje'));await page.locator('#v-hoje .sc198-today').getByRole('button',{name:'18:15 · Ficha A',exact:true}).click();
await panel.getByRole('heading',{name:'Descanso',exact:true}).waitFor();
assert.equal(await page.evaluate(()=>SC197.decode(D.config,hojeISO()).sessions.length),0);
await ctx.setOffline(true);
await panel.getByText('Controlar a descida',{exact:true}).waitFor();
await click('Editar observação');
await modal.locator('#sc198-live-note').fill('Pegada mais aberta');
await btn('Salvar observação');await panel.getByText('Pegada mais aberta',{exact:true}).waitFor();
const s=(i)=>panel.locator('.sc198-series').nth(i);
await s(0).locator('[data-live198="reps"]').fill('10');await s(0).locator('[data-live198="kg"]').fill('20');
await s(0).getByRole('button',{name:'Concluir',exact:true}).click();
await s(1).locator('[data-live198="kg"]').fill('30');await s(1).getByRole('button',{name:'Concluir 1 série',exact:true}).click();
assert.match(await panel.innerText(),/2 de 4/);
if(process.env.TREPLUS_SCREENSHOT){await page.evaluate(()=>{document.querySelector('#v-organizar .sc197-header').scrollIntoView();window.scrollBy(0,-115);});await page.waitForTimeout(160);await page.screenshot({path:process.env.TREPLUS_SCREENSHOT,animations:'disabled'});}
await ctx.setOffline(false);
await page.reload({waitUntil:'domcontentloaded'});await page.locator('#carregando').waitFor({state:'hidden'});await go();await click('Ao vivo');
await panel.getByText('Pegada mais aberta',{exact:true}).waitFor();assert.match(await panel.innerText(),/2 de 4/);assert.equal(await s(1).locator('[data-live198="kg"]').inputValue(),'30');
await ctx.setOffline(true);page.on('dialog',d=>d.accept());
await click('Adicionar exercício');
await modal.locator('#sc198-live-name').fill('Remada sentada');
await modal.locator('#sc198-live-count').fill('4×');
await modal.locator('#sc198-live-reps').fill('9');
await modal.locator('#sc198-live-kg').fill('22,5');
await modal.locator('#sc198-live-rest').fill('60');
await modal.getByText('Adicionar observação',{exact:true}).click();
await modal.locator('#sc198-live-new-note').fill('Manter o tronco firme');
await btn('Incluir exercício');
const extra=panel.locator('.sc198-group[data-open198="1"]');
await extra.getByText('4 séries × 9 rep. × 22,5 kg',{exact:true}).waitFor();
assert.equal(await extra.locator('.sc198-block').count(),1);
assert.equal(await extra.locator('[data-live198="kg"]').count(),1);
await extra.getByRole('button',{name:'Concluir 1 série',exact:true}).click();
await extra.locator('[data-live-qty198]').fill('5');
await extra.getByRole('button',{name:'Aplicar quantidade',exact:true}).click();
assert.equal(await extra.locator('.sc198-block').count(),1);
assert.match(await panel.innerText(),/3 de 9/);
assert.equal(await extra.locator('[data-live198="kg"]').first().inputValue(),'22,5');
if(process.env.TREPLUS_SCREENSHOT)await extra.screenshot({path:process.env.TREPLUS_SCREENSHOT,animations:'disabled'});
await click('Finalizar treino');
await panel.getByText(/ainda sem confirmação do servidor/).waitFor();
assert.deepEqual(await page.evaluate(()=>{const s=SC197.decode(D.config,hojeISO()).sessions[0];return [s.items[0].sets.length,s.items[0].sets[0].tag,s.items[1].name,s.items[1].sets.length,s.items[1].sets[0].kg,s.planned.total,!!s.planId]}),[2,'warmup','Remada sentada',1,22.5,4,true]);
await ctx.setOffline(false);await ack();
await click('Recordes');await panel.locator('#sc198-record').selectOption('supino com barra');assert.match(await panel.innerText(),/30 kg × 8/);assert.doesNotMatch(await panel.innerText(),/20 kg × 10/);
await click('Fichas');await click('Ver comparação');assert.match(await modal.innerText(),/3 de 4/);
assert.deepEqual(await modal.locator('.sc197-exercise-note').allTextContents(),['Pegada mais aberta','Manter o tronco firme']);await page.keyboard.press('Escape');
await click('Dados');
const [csvDownload]=await Promise.all([page.waitForEvent('download'),click('Exportar CSV')]);
assert.equal(csvDownload.suggestedFilename(),'treinos.csv');
const exported=fs.readFileSync(await csvDownload.path(),'utf8');
assert.match(exported,/"Observação do exercício"/);
assert.match(exported,/"Supino com barra";[^\r\n]*"Pegada mais aberta"/);
assert.match(exported,/"Remada sentada";[^\r\n]*"Manter o tronco firme"/);
await click('Escolher arquivo');
const payload='<TrainingCenterDatabase xmlns="urn:tcx"><Activities><Activity Sport="Running"><Id>2026-11-20T14:00:00Z</Id><Lap StartTime="2026-11-20T14:00:00Z"><TotalTimeSeconds>330</TotalTimeSeconds><DistanceMeters>1000</DistanceMeters></Lap></Activity></Activities></TrainingCenterDatabase>';
const file={name:'corrida.tcx',mimeType:'application/xml',buffer:Buffer.from(payload)};
await modal.locator('#sc198-file').setInputFiles(file);await modal.getByText('Novo',{exact:true}).waitFor();await btn('Importar selecionados');await ack();
await click('Escolher arquivo');await modal.locator('#sc198-file').setInputFiles(file);await modal.getByText('Possível repetição',{exact:true}).waitFor();await page.keyboard.press('Escape');
await click('Escolher arquivo');
await page.evaluate(()=>{window.pdfjsLib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:'Supino reto',transform:[1,0,0,1,10,100]},{str:'3x12 20 kg',transform:[1,0,0,1,10,80]}]})}),destroy:async()=>{}})})};});
const pdf={name:'Ficha-Triceps.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 fake fixture')};
await modal.locator('#sc198-file').setInputFiles(pdf);
await modal.getByText(/Ficha identificada: 1 exercício/).waitFor();
await modal.getByRole('button',{name:'Revisar ficha PDF'}).click();
await modal.getByRole('heading',{name:'Revisar ficha importada'}).waitFor();
assert.equal(await modal.locator('#sc198-name').inputValue(),'Ficha-Triceps');
assert.equal(await modal.locator('[data-k198="name"]').first().inputValue(),'Supino reto');
assert.equal(await modal.locator('[data-k198="sets"]').first().inputValue(),'3');
assert.equal(await modal.locator('[data-k198="reps"]').first().inputValue(),'12');
await modal.getByRole('button',{name:'Salvar ficha'}).click();
await panel.getByText('Ficha guardada neste aparelho.').waitFor();await ack();
assert([...await page.evaluate(()=>[...SC198.state(D.config).tpl.values()].map(x=>x.name))].includes('Ficha-Triceps'));
await click('Semana');await panel.getByText('Corrida',{exact:true}).first().waitFor();await click('Configurar meta');await modal.locator('#sc198-goal').fill('4');await btn('Salvar meta');await ack();
assert.match(await panel.innerText(),/2 de 4/);
await click('Fichas');await click('Editar');
assert.equal(await modal.locator('[data-k198="name"]').first().inputValue(),'Supino com barra');
await btn('Adicionar exercício');
await modal.locator('[data-k198="name"]').nth(1).fill('Corrida');
await modal.locator('[data-k198="type"]').nth(1).selectOption('cardio');
assert.equal(await modal.locator('[data-k198="name"]').first().inputValue(),'Supino com barra');
await modal.locator('[data-k198="sets"]').first().fill('4×');
await btn('Salvar ficha');await ack();
assert.deepEqual(await page.evaluate(()=>[...SC198.state(D.config).tpl.values()][0].items.map(x=>[x.name,x.type,x.sets??null])),[['Supino com barra','strength',4],['Corrida','cardio',null]]);
assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=391);
await ctx.close();console.log('Ficha, remarcação, Agenda, retomada offline, finalização, recorde, semana e importação passaram no navegador.');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
