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
const fixture={usuario:'teste@example.test',seq:1,config:{sc147_account:'{"initial":145000,"date":"2026-11-01"}',sc148_auto:'Não',sc148_prefs:'{"duration":30,"buffer":15}'},financas:[{id:'legada',descricao:'Despesa anterior',tipo:'despesa',status:'pago',valor_centavos:'1000',data:'2026-11-05'}],tarefas:tasks,eventos:slots,habitos:[{id:'h1',nome:'Leitura',dias:'0,1,2,3,4,5,6',ativo:'Sim'},{id:'h2',nome:'Alongamento',dias:'1,3,5',ativo:'Sim'}],registros:[{id:'h2-old',habito_id:'h2',data:'2026-11-16'}],metas:[{id:'m1',titulo:'Ler 2 livros',progresso:40,status:'ativa'}],notas:[]};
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
  window.Date=class extends Base{constructor(...a){super(...(a.length?a:[t]))}static now(){return t+Math.floor(performance.now())}};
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
 for(const width of [360,1100]){
 const {page,ctx}=await open(b,width,950,'minimal',width<500);
 try{
 await page.evaluate(()=>{irPara('organizar');document.querySelector('[data-sc126-organize="financas"]').click();});
 const panel=page.locator('#v-organizar .sc196');
 await panel.getByRole('heading',{name:'Finanças',exact:true}).waitFor();
 assert.match(await panel.locator('.sc196-hero').innerText(),/1\.440,00/);
 for(const id of ['#fab','#sc5-fab','#sc117-fab'])assert.equal(await page.locator(id).isVisible(),false);
 if(width===360){
 const click=(n)=>panel.getByRole('button',{name:n,exact:true}).click();
 const modal=page.locator('#modal');
 const fill=(id,v)=>modal.locator('#sc196-'+id).fill(v);
 const sel=(id,v)=>modal.locator('#sc196-'+id).selectOption(v);
 async function ack(){await page.waitForFunction(()=>window.__fixtureSends?.some(x=>!x.done)&&fila.length>=1);await page.evaluate(()=>{
  const item=window.__fixtureSends.find(x=>!x.done);item.done=true;
  item.ok({usuario:D.usuario,seq:(Number(D.seq)||1)+1,config:structuredClone(D.config),tarefas:structuredClone(D.tarefas),eventos:structuredClone(D.eventos),notas:structuredClone(D.notas),financas:structuredClone(D.financas)});
 });await page.waitForFunction(()=>!fila.length);}
 await click('Contas e cartões');await click('Adicionar cartão');
 await fill('name','Cartão Jade');await modal.getByRole('button',{name:'Salvar cartão'}).click();
 await panel.getByText(/Ainda não confirmadas pelo servidor/).waitFor();await ack();
 await click('Assistente');await panel.locator('#sc196-capture').fill('Cadeira de R$ 240 em 3x no Cartão Jade');
 await click('Preparar rascunho');assert.equal(await modal.locator('#sc196-count').inputValue(),'3');
 await modal.getByRole('button',{name:'Salvar lançamento'}).click();await ack();
 await click('Contas e cartões');await click('Ver faturas');
 // The fixture's date is after the November closing day.
 await panel.locator('#sc196-invoice-month').fill('2026-12');
 await panel.getByText('Cadeira · 1/3').waitFor();
 assert.match(await panel.getByText('Total da fatura').locator('..').locator('..').innerText(),/80,00/);
 await click('Registrar pagamento');await fill('amount','30,00');await modal.getByRole('button',{name:'Registrar pagamento'}).click();await ack();
 await panel.getByText('R$ 30,00 / R$ 50,00',{exact:true}).waitFor();
 await click('Resumo');assert.match(await panel.locator('.sc196-hero').innerText(),/1\.410,00/);
 await click('Lançamentos');await click('Importar OFX/CSV');await modal.locator('#sc196-file').setInputFiles({name:'exemplo.csv',mimeType:'text/csv',buffer:Buffer.from('Data;Descrição;Valor;Movimento\n20/11/2026;Padaria;26,50;Despesa')});
 await modal.getByText('Novo candidato',{exact:false}).waitFor();
 await modal.getByRole('button',{name:'Gravar itens escolhidos'}).click();await ack();
 await click('Informar saldo do extrato');await fill('amount','1383,50');await modal.getByRole('button',{name:'Conferir saldo'}).click();await ack();
 await panel.getByText('Saldos coincidem').waitFor();
 await click('Contas e cartões');await click('Registrar parcela');
 await fill('name','Parcela teste');await fill('amount','100,00');await fill('principal','75,00');
 await modal.getByRole('button',{name:'Salvar lançamento'}).click();await ack();
 await panel.getByText('Parcela teste',{exact:true}).locator('..').locator('..').getByRole('button',{name:'Registrar baixa'}).click();
 await fill('partial','40,00');await fill('principal','30,00');await modal.getByRole('button',{name:'Confirmar baixa'}).click();await ack();
 assert.deepEqual(await page.evaluate(()=>SC196.ledger(D.config,D.financas,hojeISO()).transactions.filter(t=>t.type==='debt').map(t=>[t.status,t.amount,t.principal]).sort()),[['planned',6000,4500],['posted',4000,3000]]);
 await click('Planejar');await click('Só despesas');await click('Mostrar vencimentos em Hoje');await ack();
 await click('Lançamentos');await click('Gerenciar registros antigos');
 await panel.locator('.sc196-legacy').waitFor();
 assert.equal(await panel.locator('.sc146-root').count(),0);
 assert.equal(await page.evaluate(()=>D.financas.length),1);
 await click('Voltar aos lançamentos');
 await click('Resumo');
 const out=process.env.FIN_SCREENSHOT;
 if(out){await panel.scrollIntoViewIfNeeded();await page.screenshot({path:out,animations:'disabled'});}
 }
 assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+1);
 }finally{await ctx.close();}
 }
 console.log('Finanças real: lançamento por captura, fatura, pagamento parcial, extrato, conferência, fila e navegação antiga verificados.');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
