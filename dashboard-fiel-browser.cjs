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
async function agendaTouch(browser,artifact){
 const {page,ctx}=await open(browser,390,860,'minimal',true);
 try{
  await page.evaluate(()=>{
   D.tarefas.push({id:'swipe-task',titulo:'Ler capítulo',data:'2026-11-21',hora:'08:00',status:'aberta'});
   const routine={titulo:'Caminhada',inicio:'12:00',fim:'12:30',dias:[0]};
   D.config.rotina=JSON.stringify([routine]);
   D.config.rotina_exc=JSON.stringify({'2026-11-22':{[rotChave(routine)]:{destino:'2026-11-21'}}});
   renderTudo();
  });
  const cdp=await ctx.newCDPSession(page);
  const row=id=>page.locator('#sc190-dashboard .sc190-event').filter({has:page.locator('button[data-id="'+id+'"]')});
  async function drag(target,dx,dy,{cancel=false,preview=false}={}){
   const button=target.locator('button');
   const box=await button.boundingBox();
   assert(box,'linha visível para o gesto');
   const x=Math.round(box.x+Math.min(dx<0?100:26,box.width/2)),y=Math.round(box.y+box.height/2);
   const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   await touch('touchStart',[{x,y}]);
   for(let i=1;i<=6;i++)await touch('touchMove',[{x:x+dx*i/6,y:y+dy*i/6}]);
   if(preview){
    assert.equal(await target.getAttribute('data-swipe-hint'),'✓ Concluir');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
   }
   await touch(cancel?'touchCancel':'touchEnd',[]);
  }
  const event=row('e1'),routine=row('rot0-2026-11-22'),task=row('swipe-task');
  await page.evaluate(()=>window.scrollTo(0,0));
  await drag(event,-105,0);
  await drag(event,31,0);
  await drag(event,120,0,{cancel:true});
  assert.equal(await page.evaluate(()=>D.eventos.find(e=>e.id==='e1')?.concluido||''),'');
  assert.equal(await page.locator('#modal').isHidden(),true);
  await page.evaluate(()=>window.scrollTo(0,0));
  await event.locator('button').tap();
  await page.locator('#modal [data-sc152-complete="e1"]').waitFor();
  await page.evaluate(()=>fecharModal());
  await page.locator('#modal').waitFor({state:'hidden'});
  await drag(event,120,0,{preview:true});
  await page.waitForFunction(()=>D.eventos.find(e=>e.id==='e1')?.concluido==='Sim');
  await event.waitFor({state:'detached'});
  assert.equal(await page.locator('#modal').isHidden(),true);
  await page.screenshot({path:path.join(artifact,'aura-agenda-gesto-concluido.png'),animations:'disabled'});
  await page.locator('#toasts').getByRole('button',{name:/^Desfazer/}).last().click();
  await event.waitFor();
  assert.equal(await page.evaluate(()=>D.eventos.find(e=>e.id==='e1').concluido),'');
  await drag(routine,120,0);
  await page.waitForFunction(()=>itensDoDia('2026-11-21',false).some(i=>i.tipo==='rotina'&&i.feito));
  assert.equal(await page.evaluate(()=>Object.values(rotExc()['2026-11-22'])[0].feito),1);
  await drag(task,120,0);
  await page.waitForFunction(()=>D.tarefas.find(t=>t.id==='swipe-task').status==='feita');
  assert.equal(await page.locator('#modal').isHidden(),true);
  await drag(event,15,-130);
  await page.waitForFunction(()=>window.scrollY>0);
  assert.equal(await page.evaluate(()=>D.eventos.find(e=>e.id==='e1').concluido),'');
  console.log('PASS: swipes reais de toque na Agenda do dia: compromisso, desfazer, rotina movida, tarefa, toques e gestos sem conclusão.');
 }finally{await ctx.close();}
}
async function editorialModes(browser,artifact){
 const {page,ctx}=await open(browser,390,900,'editorial',true);
 try{
  // Horários de teste no mesmo dia; o relógio está congelado às 09h.
  await page.evaluate(()=>{
   D.eventos.push({id:'earlier',titulo:'Revisar planejamento',data:'2026-11-21',inicio:'08:00',fim:'08:45'});
   D.eventos.push({id:'between',titulo:'Separar material',data:'2026-11-21',inicio:'09:25',fim:'10:05'});
   D.tarefas.find(t=>t.id==='t1').top3='2026-11-21';
   renderTudo();
  });
  const picker=page.getByRole('combobox',{name:'Formato de Hoje'});
  const dash=page.locator('#sc190-dashboard');
  assert.equal(await picker.inputValue(),'caderno');
  assert.equal(await dash.locator('.sc193-now time').textContent(),'09:00');
  await page.screenshot({path:path.join(artifact,'01-caderno-editorial-app.png'),animations:'disabled'});
  await picker.selectOption('relogio');
  assert.equal(await dash.locator('.sc193-gap').textContent(),'25 min livres na agenda');
  assert.equal(await dash.locator('.sc193-slot').count(),2);
  const rects=await dash.locator('.sc193-slot').evaluateAll(xs=>xs.map(x=>({rect:x.getBoundingClientRect().toJSON(),left:getComputedStyle(x).left})));
  assert(rects.every(r=>r.rect.width>200&&r.rect.right<390&&r.left!=='auto'));
  assert(rects[0].rect.bottom<rects[1].rect.top);
  await picker.evaluate(n=>n.blur());
  await page.screenshot({path:path.join(artifact,'02-agenda-relogio-app.png'),animations:'disabled'});
  await page.getByRole('button',{name:'Faixa seguinte'}).click();
  assert.match(await dash.locator('.sc193-range').innerText(),/12:00 a 15:00/);
  await page.getByRole('button',{name:'Faixa anterior'}).click();
  await dash.getByRole('button',{name:/Separar material/}).tap();
  await page.locator('#modal [data-sc152-complete="between"]').waitFor();
  await page.keyboard.press('Escape');
  await picker.selectOption('essencial');
  assert.equal(await dash.locator('.sc190-event').count(),1);
  assert.match(await dash.locator('.sc190-priorities').innerText(),/Revisar introdução do TCC/);
  await dash.getByRole('combobox',{name:'Escolher hábito'}).selectOption('h2');
  await dash.getByRole('combobox',{name:'Escolher hábito'}).evaluate(n=>n.blur());
  await page.screenshot({path:path.join(artifact,'03-modo-essencial-app.png'),animations:'disabled'});
  await dash.locator('[data-habit-day="2026-11-21"]').click();
  await page.getByRole('button',{name:'Não realizado',exact:true}).click();
  assert.equal(await page.evaluate(()=>SC120.habitOccurrence('h2','2026-11-21')),'nao_realizado');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#carregando').waitFor({state:'hidden'});
  assert.equal(await picker.inputValue(),'essencial','formato persiste ao reabrir');
  await dash.getByRole('button',{name:/Ver dia completo/}).click();
  assert.equal(await picker.inputValue(),'caderno');
  assert(await dash.getByRole('heading',{name:'Agenda do dia'}).isVisible());
  await page.setViewportSize({width:320,height:800});
  await picker.selectOption('relogio');
  assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=321);
  await picker.selectOption('essencial');
  assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=321);
  console.log('Caderno, relógio e Essencial verificados no navegador com toque, registro de hábito e reabertura.');
 }finally{await ctx.close();}
}
async function unifiedFlows(browser,artifact){
 const {page,ctx}=await open(browser,390,940,'editorial',true);
 try{
  const dash=page.locator('#sc190-dashboard');
  await page.evaluate(()=>{
   const task=D.tarefas.find(t=>t.id==='t1');
   task.top3='2026-11-21';
   renderTudo();
  });
  await page.screenshot({path:path.join(artifact,'unificado-caderno.png'),animations:'disabled'});
  await dash.getByRole('button',{name:/Treino/}).tap();
  await page.locator('.sc194-event-summary').waitFor();
  assert.match(await page.locator('.sc194-event-summary').innerText(),/Academia/);
  await page.screenshot({path:path.join(artifact,'unificado-compromisso.png'),animations:'disabled'});
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>SC190Dashboard.getDay()),'2026-11-21');
  await ctx.setOffline(true);
  await dash.getByRole('button',{name:/Concluir Revisar introdução/}).tap();
  const status=dash.locator('.sc194-pending');
  await status.waitFor();
  assert.match(await status.innerText(),/Sem conexão/);
  assert.match(await status.innerText(),/salva neste aparelho/);
  await page.screenshot({path:path.join(artifact,'unificado-offline.png'),animations:'disabled'});
  await dash.locator('details[data-sc191-fold="habits"] summary').tap();
  await dash.locator('[data-habit-day="2026-11-21"]').tap();
  await page.getByRole('button',{name:'Não realizado',exact:true}).tap();
  assert.equal(await dash.locator('[data-habit-day="2026-11-21"]').getAttribute('data-state'),'nao_realizado');
  const undo=page.locator('.sc194-conclusao-toast').getByRole('button',{name:/Desfazer/}).first();
  await undo.click();
  assert(await dash.getByRole('button',{name:/Concluir Revisar introdução/}).isVisible());

  // Nova conclusão, confirmação por teor da resposta, e texto ampliado sem rolagem lateral.
  await dash.getByRole('button',{name:/Concluir Revisar introdução/}).tap();
  await ctx.setOffline(false);
  await page.waitForFunction(()=>window.__fixtureSends?.length);
  await page.evaluate(()=>{
    // A primeira conclusão, a reabertura e a nova conclusão são operações distintas.
    let i=0;
    while(i<(window.__fixtureSends||[]).length&&i<8){
      const {cmd,ok}=window.__fixtureSends[i++];
      const reply={usuario:D.usuario,seq:2+i,config:structuredClone(D.config),
        tarefas:structuredClone(D.tarefas),eventos:structuredClone(D.eventos),registros:structuredClone(D.registros)};
      for(const saved of cmd.tabela==='tarefas'?cmd.itens:[]) {
        const row=reply.tarefas.find(t=>t.id===saved.id); if(row)Object.assign(row,saved);
      }
      ok(reply);
    }
  });
  await dash.locator('.sc194-confirmed').waitFor();
  await page.screenshot({path:path.join(artifact,'unificado-confirmado.png'),animations:'disabled'});
  await page.setViewportSize({width:360,height:900});
  await page.evaluate(()=>document.documentElement.style.fontSize='150%');
  assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=361);
  await page.screenshot({path:path.join(artifact,'unificado-fonte-maior.png'),animations:'disabled'});
  console.log('Resumo de compromisso, desfazer, hábito sem aviso sobre controles e confirmação verificados.');
 }finally{await ctx.close();}
}
async function calendarStates(browser,artifact){
 const {page,ctx}=await open(browser,390,940,'editorial',true);
 try{
  const dash=page.locator('#sc190-dashboard');
  await page.evaluate(()=>{
   D.eventos=[];D.tarefas=[];D.config.google_agenda='Sim';
   SC167.calendarFresh=()=>false;
   SC167.calendar=()=>new Promise(resolve=>{window.__finishCalendar=resolve;});
   renderTudo();
  });
  await dash.getByText('Carregando agenda',{exact:true}).waitFor();
  assert.equal(await dash.getByText('Nenhum compromisso pendente com horário',{exact:true}).count(),0);
  await page.screenshot({path:path.join(artifact,'unificado-carregando.png'),animations:'disabled'});
  await page.evaluate(()=>window.__finishCalendar(false));
  await dash.getByRole('button',{name:'Tentar novamente',exact:true}).waitFor();
  await dash.getByRole('button',{name:'Tentar novamente',exact:true}).tap();
  await dash.getByText('Carregando agenda',{exact:true}).waitFor();
  await page.evaluate(()=>{SC167.calendarFresh=()=>true;window.__finishCalendar(true);});
  await dash.getByRole('button',{name:/Novo compromisso/}).waitFor();
  await page.screenshot({path:path.join(artifact,'unificado-vazio.png'),animations:'disabled'});
  await dash.getByRole('button',{name:/Novo compromisso/}).tap();
  assert(await page.locator('#f-data').isVisible());
  console.log('Carregamento, falha, nova tentativa e agenda vazia testados.');
 }finally{await ctx.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 const artifact=path.join(root,'artefacts');fs.mkdirSync(artifact,{recursive:true});
 try{
  await agendaTouch(browser,artifact);
  await editorialModes(browser,artifact);
  await unifiedFlows(browser,artifact);
  await calendarStates(browser,artifact);
  let n=0;
  for(const theme of ['minimal','glass','editorial','neural','executive']){
   for(const width of [320,390,768,1000,1440]){
    const {page,ctx}=await open(browser,width,900,theme);
    try{
     const status=await page.evaluate(()=>{
      const visible=s=>!!document.querySelector(s)?.getClientRects().length;
      const dashboard=document.querySelector('#sc190-dashboard');const rect=dashboard.getBoundingClientRect();
      const a=document.querySelector('.sc190-agenda').getBoundingClientRect(),b=document.querySelector('.sc190-priorities').getBoundingClientRect();
      return {overflow:document.documentElement.scrollWidth, left:rect.left,right:rect.right,side:visible('#sc183-sidebar'),old:visible('#v-hoje .sc148-root'),desktop:visible('#sc191-navigation nav'),mobile:visible('#nav-movel'),ordered:innerWidth>=960?a.right<b.left&&Math.abs(a.top-b.top)<4:a.top<b.top,topTabs:document.querySelectorAll('#sc191-navigation nav button').length,bottomTabs:document.querySelectorAll('#nav-movel button').length,completed:document.querySelector('.sc191-completed')?.open,next:document.querySelector('.sc191-next')?.textContent};
     });
     assert(status.overflow<=width+2,theme+' '+width+' overflow '+JSON.stringify(status));
     assert(status.right<=width+1&&status.left>=0&&status.ordered,JSON.stringify(status));assert.equal(status.side,false);assert.equal(status.old,false);
     assert.deepEqual([status.desktop,status.mobile,status.topTabs,status.bottomTabs],[width>=960,width<960,4,4]);assert.equal(status.completed,false);assert.match(status.next,/Treino/);
     const banner=page.locator('.sc190-hero'),daybar=page.locator('.sc195-daybar');
     assert.equal(await banner.locator('button, select').count(),0);
     assert.equal(await daybar.getByRole('button').count(),2);
     assert((await daybar.boundingBox()).y>=(await banner.boundingBox()).y+(await banner.boundingBox()).height);
     if(theme==='editorial'&&(width===320||width===1440)){
      await daybar.getByRole('button',{name:'Próximo dia',exact:true}).click();
      assert.equal(await page.evaluate(()=>SC190Dashboard.getDay()),tomorrow);
      assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+2);
      await daybar.getByRole('button',{name:'Voltar a hoje',exact:true}).click();
      await page.screenshot({path:path.join(artifact,`banner-sem-botoes-${width}.png`),animations:'disabled'});
     }
     if(width===320){
      await page.locator('details[data-sc191-fold="habits"] summary').click();
      assert(await page.getByRole('combobox',{name:'Escolher hábito'}).isVisible());
      assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+2);
     }
     if(theme==='minimal'&&width===390){
      await page.screenshot({path:path.join(artifact,'aura-dashboard-android.png')});
      await page.locator('.sc191-completed summary').click();
      assert(await page.getByRole('button',{name:'Leitura para revisão',exact:true}).isVisible());
      await page.locator('.sc191-completed summary').click();
      await page.locator('details[data-sc191-fold="habits"] summary').click();
      await page.getByRole('combobox',{name:'Escolher hábito'}).selectOption('h2');
      const habit=page.locator('.sc192-habit[data-habit-id="h2"]');
      const mon=habit.locator('[data-habit-day="2026-11-16"]');
      const sat=habit.locator('[data-habit-day="2026-11-21"]');
      assert.equal(await mon.getAttribute('data-state'),'realizado');
      assert.equal(await sat.getAttribute('data-state'),'sem_registro');
      await sat.click();
      await page.locator('#sc192-habit-dialog').waitFor();
      assert.match(await page.locator('#sc192-habit-dialog').innerText(),/Alongamento/);
      await page.screenshot({path:path.join(artifact,'aura-dashboard-habito-registro.png'),animations:'disabled'});
      await page.getByRole('button',{name:'Não realizado',exact:true}).click();
      await page.waitForFunction(()=>SC120.habitOccurrence('h2','2026-11-21')==='nao_realizado');
      assert.equal(await mon.getAttribute('data-state'),'realizado');
      assert.equal(await sat.getAttribute('data-state'),'nao_realizado');
      await habit.screenshot({path:path.join(artifact,'aura-dashboard-habitos.png'),animations:'disabled'});
      await mon.click();
      await page.getByRole('button',{name:'Não realizado',exact:true}).click();
      await page.waitForFunction(()=>SC120.habitOccurrence('h2','2026-11-16')==='nao_realizado');
      assert.equal(await page.evaluate(()=>habitoFeito('h2','2026-11-16')),false);
      await mon.click();
      await page.getByRole('button',{name:'Realizado',exact:true}).click();
      await page.waitForFunction(()=>habitoFeito('h2','2026-11-16'));
      await sat.click();
      await page.getByRole('button',{name:'Sem registro',exact:true}).click();
      assert.equal(await sat.getAttribute('data-state'),'sem_registro');
      await page.locator('details[data-sc191-fold="habits"] summary').click();
      await page.getByRole('button',{name:'Próximo dia',exact:true}).click();
      assert.equal(await page.evaluate(()=>SC190Dashboard.getDay()),tomorrow);
      await page.getByRole('button',{name:'Voltar a hoje',exact:true}).click();
      await page.locator('#captura').fill('Marque uma consulta amanhã às 14h');
      await page.locator('#sc-cap-review .sc191-cap-conflict').waitFor();
      assert.match(await page.locator('.sc191-cap-conflict').innerText(),/Reunião do projeto/);
      assert.match(await page.locator('.sc191-cap-recommend').innerText(),/14:45/);
      assert(await page.locator('.sc191-cap-primary').isVisible());
      await page.screenshot({path:path.join(artifact,'aura-dashboard-captura.png')});
      await page.locator('.sc191-cap-options[data-option] summary').click();
      assert(await page.getByRole('button',{name:'Manter sobreposição',exact:true}).isVisible());
      await page.locator('.sc191-cap-primary').click();
      await page.waitForFunction(()=>!document.querySelector('.sc191-cap-conflict'));
      await page.getByRole('button',{name:'Salvar compromisso',exact:true}).click();
      await page.waitForFunction(()=>D.eventos.some(x=>x.titulo.toLowerCase().includes('consulta')&&x.inicio==='14:45'));
      await page.locator('#nav-movel button[data-sc126-route="agenda"]').click();
      assert.equal(await page.evaluate(()=>vistaAtual),'agenda');
     }
     if(theme==='minimal'&&width===1440){
      await page.locator('#sc190-dashboard .sc190-eventtitle').filter({hasText:'Treino'}).click();
      assert(await page.locator('.sc191-detail').getByRole('heading',{name:'Treino',exact:true}).isVisible());
      assert.match(await page.locator('.sc191-detail').innerText(),/15 min antes/);
      assert(await page.locator('.sc190-agenda').isVisible());
      await page.screenshot({path:path.join(artifact,'aura-dashboard-pc.png')});
      await page.locator('.sc191-detail').getByRole('button',{name:'Reprogramar',exact:true}).click();
      assert(await page.locator('#f-ini').isVisible());
      await page.keyboard.press('Escape');
      await page.locator('.sc191-detail').getByRole('button',{name:'Concluir',exact:true}).click();
      await page.waitForFunction(()=>D.eventos.find(x=>x.id==='e1').concluido==='Sim');
      await page.locator('#sc191-navigation').getByRole('button',{name:'Agenda',exact:true}).click();
      assert.equal(await page.evaluate(()=>vistaAtual),'agenda');
     }
     if(theme==='neural'&&width===390)await page.screenshot({path:path.join(artifact,'aura-dashboard-escuro.png')});
     n++;
    }finally{await ctx.close();}
   }
  }
  console.log('Aura Premium: '+n+' versões de tela/tema sem rolagem horizontal; ações reais de Hoje, Captura e Agenda.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
