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
 {id:'start',titulo:'Começar revisão',data:'2026-11-21',status:'aberta'},
 {id:'priority',titulo:'Revisar a prioridade',data:'2026-11-21',top3:'2026-11-21',status:'aberta'},
 {id:'tomorrow',titulo:'Somente amanhã',data:'2026-11-22',status:'aberta'},
 {id:'nowait',titulo:'Aguardando retorno',data:'2026-11-20',etiquetas:'aguardando',prioridade:'alta',status:'aberta'},
 {id:'historic',titulo:'Tarefa anterior',data:'2026-11-11',status:'feita',concluida_em:'11/11/2026 08:00'},
 {id:'due-only',titulo:'Sem data da conclusão',data:'2026-11-20',status:'feita'}
];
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
  window.__buzz=[];
  Object.defineProperty(navigator,'vibrate',{value:n=>{window.__buzz.push(n);return true}});
  localStorage.setItem('sc193_hoje_formato','editorial');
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
  const a=await open(browser,360,850,'editorial',true),{page,ctx}=a;
  try{
   const done=name=>page.locator('#v-hoje').getByRole('button',{name:'Concluir '+name,exact:true}).tap();
   const notice=page.locator('#toasts .sc194-conclusao-toast');
   await page.evaluate(()=>{window.__clips=[];SomConquistas.tocar=n=>window.__clips.push(n)});
   assert.deepEqual(await page.evaluate(()=>{const r=Celebracao.ritmo(hojeISO());return [r.total,r.dias,r.anterior.total]}),[0,0,1]);
   await ctx.setOffline(true);await done('Começar revisão');
   await notice.getByText(/Primeiro passo dado.*Revisar a prioridade/).waitFor();
   assert.deepEqual(await page.evaluate(()=>__buzz),[10]);
   assert.deepEqual(await page.evaluate(()=>__clips),['tarefa']);
   const ritmo=page.locator('#v-hoje .sc190-ritmo');
   await ritmo.locator('summary').tap();
   await ritmo.getByText(/Últimos 7 dias: 1 tarefa concluída/).waitFor();
   assert.equal(await ritmo.locator('li').count(),7);
   assert.equal(await ritmo.locator('li').last().locator('b').innerText(),'1');
   await notice.getByRole('button',{name:/^Desfazer/}).tap();
   await page.waitForFunction(()=>Celebracao.ritmo(hojeISO()).total===0);
   await done('Começar revisão');
   await notice.getByText('✓ Tarefa concluída',{exact:true}).waitFor();
   assert.equal(await notice.locator('.sc-incentivo').count(),0);
   await done('Revisar a prioridade');
   await notice.getByText(/Missão cumprida/).waitFor();
   assert.deepEqual(await page.evaluate(()=>__buzz.at(-1)),[24,65,36]);
   assert.equal(await page.evaluate(()=>__clips.at(-1)),'dia');
   assert.equal(await page.evaluate(()=>Celebracao.ritmo(hojeISO()).total),2);
  }finally{await ctx.close();}
  fixture.tarefas.push(
    {id:'tuesday',titulo:'Concluída na terça',status:'feita',concluida_em:'17/11/2026 09:00'},
    {id:'thursday',titulo:'Concluída na quinta',status:'feita',concluida_em:'19/11/2026 10:00'}
  );
  const b=await open(browser,390,870,'editorial',true);
  try{
   const p=b.page;await p.emulateMedia({reducedMotion:'reduce'});
   await p.locator('#v-hoje').getByRole('button',{name:'Concluir Começar revisão',exact:true}).tap();
   await p.locator('.sc-incentivo').getByText(/3 dias com tarefas concluídas nos últimos 7/).waitFor();
   assert.deepEqual(await p.evaluate(()=>__buzz),[]);
   assert.equal(await p.locator('#toasts .sc-celebracao').count(),0);
   await p.evaluate(()=>{localStorage.setItem('sc_fx_encouragement','0');localStorage.setItem('sc_fx_haptics','0')});
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.locator('#v-hoje').getByRole('button',{name:'Concluir Revisar a prioridade',exact:true}).tap();
   const last=p.locator('#toasts .sc194-conclusao-toast').last();
   await last.getByText(/Missão cumprida/).waitFor();
   assert.equal(await last.locator('.sc-incentivo').count(),0);
   assert.deepEqual(await p.evaluate(()=>__buzz),[]);
  }finally{await b.ctx.close();}
  console.log('PASS: Android, histórico real, primeiro passo, desfazer, constância, sons, vibração graduada e acessibilidade.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
