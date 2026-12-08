'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const code=fs.readFileSync('sc-aura-dashboard.js','utf8');
const css=fs.readFileSync('sc-aura-dashboard.css','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
function setup(){
  const dom=new JSDOM('<!doctype html><html lang="pt-BR" class="sc126 sc100-active sc11-active" data-sc-theme="minimal"><body><div id="v-hoje" class="sc148-active"><section class="sc148-root">Original planner</section></div><div id="v-agenda"></div><aside id="sc183-sidebar"><div id="sc183-main-links"></div><div class="sc183-sidelinks"></div></aside></body></html>',{url:'https://example.test/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window;
  w.D={config:{nome:'Teste',sc147_account:JSON.stringify({initial:100000,date:'2026-11-01'})},tarefas:[
    {id:'t1',titulo:'Estudar recursos',data:'2026-11-21',hora:'11:00',prioridade:'Alta',status:'aberta',projeto:'p1'},
    {id:'t2',titulo:'Relatório concluído',data:'2026-11-21',status:'feita',projeto:'p1'},
    {id:'t3',titulo:'Outra tarefa',data:'2026-11-21',status:'aberta',top3:'2026-11-21'},
    {id:'t4',titulo:'Amanhã',data:'2026-11-22',status:'aberta'}],
    projetos:[{id:'p1',nome:'Projeto teste',status:'ativo'}],
    metas:[{id:'m1',titulo:'Estudar semanalmente',status:'ativa',progresso:65}],
    habitos:[{id:'h1',nome:'Leitura',dias:'0,1,2,3,4,5,6',ativo:'Sim'}],
    registros:[{habito_id:'h1',data:'2026-11-19'},{habito_id:'h1',data:'2026-11-20'}],
    eventos:[{id:'e1',titulo:'Reunião',data:'2026-11-21',inicio:'14:00',fim:'15:00',status:'aberto'}],
    financas:[{id:'f1',tipo:'receita',valor_centavos:'30000',status:'pago',data:'2026-11-15'},
              {id:'f2',tipo:'despesa',valor_centavos:'15000',status:'pago',data:'2026-11-16'}],
    notas:[]};
  w.vistaAtual='hoje';
  w.hojeISO=()=> '2026-11-21';
  w.somaDias=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
  w.sc155Lifecycle=x=>x.status==='feita'?'done':'open';
  w.habitoFeito=(id,d)=>w.D.registros.some(r=>r.habito_id===id&&r.data===d);
  w.sequencia=()=>2;
  w.pct=x=>Number(x.progresso)||0;
  w.itensDoDia=(day)=>[{tipo:'tarefa',id:'t1',titulo:'Estudar recursos',inicio:'11:00'},{tipo:'evento',id:'e1',titulo:'Reunião',inicio:'14:00'}].filter(x=>day==='2026-11-21');
  w.renderVista=()=>{};
  w.renderTudo=()=>{};
  w.irPara=to=>w.vistaAtual=to;
  w.abrirTarefa=()=>{};
  w.SC148={refresh:()=>{}};
  w.eval(code);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  return {dom,w};
}
test('HTML inclui arquivos de estrutura real e service worker os instala offline',()=>{
  assert.match(html,/sc-aura-dashboard\.css\?v=2026-12-08b/);
  assert.match(html,/sc-aura-dashboard\.js\?v=2026-12-08a/);
  assert.match(sw,/const ESSENCIAIS=\[[\s\S]*?sc-aura-dashboard\.js[\s\S]*?\];/);
  assert.match(sw,/sc-aura-dashboard\.css\?v=2026-12-08b/);
  assert.match(sw,/sc-aura-dashboard\.js\?v=2026-12-08a/);
  assert.match(sw,/const VERSION='2026-11-20d';/);
});
test('Código e CSS são legíveis e não alteram dados automaticamente',()=>{
  new vm.Script(code);
  assert.doesNotMatch(code,/google\.script\.run|fetch\(|DriveApp/);
  assert.equal((code.match(/localStorage\.setItem\(/g)||[]).length,1);
  assert.match(code,/localStorage\.setItem\(viewKey,value\)/);
  assert.match(css,/#sc190-dashboard/);
  assert.match(css,/\.sc190-layout/);
  assert.match(css,/\.sc190-metrics/);
  assert.match(css,/\.sc190-habitdays/);
});
test('O dashboard ocupa Hoje e preserva a rota Agenda',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const root=w.document.getElementById('sc190-dashboard');
  assert(root);
  assert.equal(w.SC190Dashboard.model().tasks.length,3);
  assert.equal(w.SC190Dashboard.model().open.length,2);
  assert.equal(w.SC190Dashboard.model().balance,115000);
  for(const heading of ['A fazer','Agenda do dia','Hábitos','Metas em andamento','Projetos em andamento'])
    assert(root.textContent.includes(heading),heading);
  assert(w.document.querySelector('#v-hoje .sc148-root'));
  assert(!root.textContent.includes('R$'),'Saldo fica em Finanças');
  assert.equal(root.querySelectorAll('.sc190-hero time').length,1);
  assert.equal(root.querySelector('.sc191-completed').open,false);
  assert(!root.querySelector('.sc190-priorities [data-sc133-task="t1"]'),'Tarefa agendada não duplica na lista padrão');
  assert(!root.textContent.includes('R$ 4.320,00'),'Nenhum saldo fictício');
});
test('Controles reais usam a delegação existente sem simularem ações',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const clicks=[];
  w.document.addEventListener('click',e=>{
    const b=e.target.closest('[data-sc126-check],[data-sc126-open],[data-sc126-habit]');
    if(b)clicks.push([b.dataset.sc126Check||b.dataset.sc126Open||'hábito',b.dataset.id||b.dataset.sc126Habit]);
  });
  w.document.querySelector('[data-sc190="filter"][data-value="pending"]').click();
  w.document.querySelector('#sc190-dashboard [data-sc126-check="t1"]').click();
  w.document.querySelector('#sc190-dashboard [data-sc126-open="projetos"]').click();
  assert.deepEqual(clicks,[['t1',undefined],['projetos','p1']]);
  assert.equal(w.D.tarefas[0].status,'aberta','Não grava dados sem delegação real');
});
test('Filtros e navegação temporal funcionam e exibem resultados dos dados',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  w.document.querySelector('#sc190-dashboard [data-sc190="filter"][data-value="priority"]').click();
  assert.equal(w.document.querySelectorAll('#sc190-dashboard .sc190-task:not(.sc190-task-done)').length,2,'Prioridade alta e top3 do dia');
  w.document.querySelector('#sc190-dashboard [data-sc190="next"]').click();
  assert.equal(w.SC190Dashboard.getDay(),'2026-11-22');
  assert.equal(w.SC190Dashboard.model().tasks.length,1);
  w.document.querySelector('#sc190-dashboard [data-sc190="today"]').click();
  assert.equal(w.SC190Dashboard.getDay(),'2026-11-21');
});
test('Sidebar mantém rotas reais, sem criar Minutas ou Work inexistentes',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const links=w.document.querySelector('.sc183-sidelinks');
  for(const term of ['Semana','Mês','Notas','Projetos','Metas','Hábitos','Finanças','Ajustes'])
    assert(links.textContent.includes(term),term);
  assert(!links.textContent.includes('Minutas'));
  assert(!links.textContent.includes('Work'));
});
test('Sem conta configurada, saldo não é inventado',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  delete w.D.config.sc147_account;
  w.SC190Dashboard.render();
  assert.equal(w.SC190Dashboard.model().balance,null);
  assert.doesNotMatch(w.document.getElementById('sc190-dashboard').textContent,/Saldo atual|Configure nas Finanças/);
});

test('Concluir tarefa pela interface original atualiza o novo painel',async t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  w.document.addEventListener('click',e=>{
    if(e.target.closest('#sc190-dashboard [data-sc126-check="t1"]')){
      w.D.tarefas[0].status='feita';
    }
  });
  w.document.querySelector('[data-sc190="filter"][data-value="pending"]').click();
  w.document.querySelector('#sc190-dashboard [data-sc126-check="t1"]').click();
  await Promise.resolve();
  const r=w.document.getElementById('sc190-dashboard');
  assert.equal(w.SC190Dashboard.model().open.length,1);
  assert.equal(r.querySelectorAll('.sc190-task-done').length,2);
  assert(r.textContent.includes('Concluídas (2)'));
  assert.equal(r.querySelector('.sc191-completed').open,false);
});
test('Rerender global atualiza indicadores quando os dados são sincronizados',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  w.D.projetos.push({id:'p2',nome:'Novo projeto',status:'ativo'});
  w.renderTudo();
  assert.equal(w.document.querySelectorAll('#sc190-dashboard .sc190-project').length,2);
});
test('Trocar a data preserva os modos Semana e Mês do planner',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const agenda=w.document.getElementById('v-agenda');
  agenda.innerHTML='<input type="date" data-sc148-date value="2026-11-20">'+
    '<button data-sc148="view" data-view="semana">Semana</button><button data-sc148="view" data-view="mes">Mês</button>';
  let mode='dia';const trace=[];
  agenda.querySelector('input').addEventListener('change',()=>{
    mode='dia';trace.push('date');
  });
  for(const v of ['semana','mes']){
    agenda.querySelector('[data-view="'+v+'"]').addEventListener('click',()=>{
      mode=v;trace.push(v);
    });
  }
  w.SC190Dashboard.openDay('semana');
  assert.deepEqual(trace,['date','semana']);
  assert.equal(mode,'semana');
  w.SC190Dashboard.openDay('mes');
  assert.equal(mode,'mes');
});
test('Agenda preserva tarefas concluídas com horários',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  w.D.tarefas[1].hora='09:00';
  const m=w.SC190Dashboard.model();
  // itenDoDia omite a tarefa concluída; o painel deve apresentá-la mesmo assim.
  assert(m.agenda.some(x=>x.id==='t2'&&x.feito===true));
});

test('A agenda usa o estado dos registros originais e não modifica a lista recebida',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const list=w.itensDoDia('2026-11-21');
  w.itensDoDia=()=>list;
  w.D.tarefas[0].status='cancelada';
  w.D.tarefas[1].hora='09:00';
  w.sc155Lifecycle=x=>x.status==='feita'?'done':x.status==='cancelada'?'cancel':'open';
  const agenda=w.SC190Dashboard.model().agenda;
  assert.deepEqual(Array.from(agenda,x=>x.id),['t2','e1']);
  assert.equal(list.length,2);
});
test('Selecionar um filtro mantém o foco no controle atualizado',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const selector='#sc190-dashboard [data-sc190="filter"][data-value="priority"]';
  const button=w.document.querySelector(selector);
  button.focus();
  button.click();
  assert(w.document.activeElement.matches(selector));
  assert.equal(w.document.activeElement.getAttribute('aria-pressed'),'true');
});

test('profundidade sinaliza apenas conclusões e progresso novos', t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const query=s=>w.document.querySelector(s);
  assert.equal(query('.sc190-just-done'),null);
  query('[data-sc190="filter"][data-value="pending"]').click();
  w.D.tarefas[0].status='feita';
  w.D.metas[0].progresso=100;
  w.D.registros.push({habito_id:'h1',data:'2026-11-21'});
  w.sequencia=()=>7;
  w.renderTudo();
  assert.equal(query('.sc190-task.sc190-just-done').dataset.sc133Task,'t1');
  assert.equal(query('.sc190-goal.sc190-milestone').style.getPropertyValue('--sc190-progress-start'),'0.65');
  assert(query('.sc190-habits.sc190-milestone .sc190-habitday.sc190-just-done'));
  const marked=query('.sc190-task.sc190-just-done');
  w.renderTudo();
  assert.equal(query('.sc190-task.sc190-just-done'),marked);
});

test('Hoje inclui tarefas sem data e permite expandir a lista resumida',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const doc=w.document;
  for(let i=0;i<10;i++)w.D.tarefas.push({id:'extra'+i,titulo:'Tarefa '+i,status:'aberta'});
  w.renderTudo();
  assert.equal(doc.querySelectorAll('#sc190-dashboard .sc190-task:not(.sc190-task-done)').length,4);
  doc.querySelector('[data-sc190="expand-tasks"]').click();
  assert.equal(doc.querySelectorAll('#sc190-dashboard .sc190-task:not(.sc190-task-done)').length,11);
  assert.match(doc.querySelector('[data-sc133-task="extra9"]').textContent,/Sem data/);
  let creation,opened=false;
  w.abrirTarefa=task=>{creation=task;};
  w.SC126={openTasks(){opened=true;}};
  doc.querySelector('[data-sc190="next"]').click();
  doc.querySelector('[data-sc190="new-task"]').click();
  assert.equal(creation.data,'2026-11-22');
  doc.querySelector('[data-sc190="tasks"]').click();
  assert.equal(opened,true);
});

test('Caderno, relógio e Essencial usam a mesma agenda; alternar só grava a preferência',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const q=s=>w.document.querySelector(s);
  const Base=w.Date;
  w.Date=class extends Base{constructor(...a){super(...(a.length?a:[2026,10,21,10,5]))}};
  w.itensDoDia=()=>[
    {tipo:'evento',id:'a',titulo:'Primeiro',inicio:'09:00',fim:'09:40'},
    {tipo:'evento',id:'b',titulo:'Próximo',inicio:'10:30',fim:'11:15'},
    {tipo:'evento',id:'c',titulo:'Depois',inicio:'11:30',fim:'12:00'}];
  w.SC190Dashboard.render();
  assert.equal(q('#sc190-dashboard').dataset.format,'caderno');
  assert.equal(q('.sc193-now time').textContent,'10:05');
  const before=JSON.stringify(w.D);
  const choose=v=>{const select=q('#sc193-view');select.value=v;select.dispatchEvent(new w.Event('change',{bubbles:true}));};
  choose('relogio');
  assert.equal(q('.sc193-gap').textContent,'25 min livres na agenda');
  assert.equal(w.document.querySelectorAll('.sc193-slot').length,3);
  assert.equal(q('.sc193-slot.sc191-next').dataset.id,'b');
  q('[data-sc190="clock-next"]').click();
  assert.match(q('.sc193-range').textContent,/12:00 a 15:00/);
  assert(!q('.sc193-now'));
  choose('essencial');
  assert.equal(w.document.querySelectorAll('#sc190-dashboard .sc190-event').length,1);
  assert.match(q('.sc190-priorities').textContent,/Estudar recursos/);
  assert.match(q('.sc193-ess-habit').textContent,/Leitura/);
  assert.equal(w.localStorage.getItem('sc193_hoje_formato'),'essencial');
  q('[data-sc190="full-day"]').click();
  assert.equal(q('#sc190-dashboard').dataset.format,'caderno');
  assert.equal(JSON.stringify(w.D),before,'somente leitura dos registros');
});
test('Relógio não inventa janela livre e não sobrepõe blocos quando a agenda está densa',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const q=s=>w.document.querySelector(s),Base=w.Date;
  w.Date=class extends Base{constructor(...a){super(...(a.length?a:[2026,10,21,10,5]))}};
  const e=(id,inicio,fim)=>({tipo:'evento',id,titulo:'Compromisso '+id,inicio,fim});
  w.itensDoDia=()=>[e('a','09:00',''),e('b','10:30','11:15')];
  const pick=q('#sc193-view');pick.value='relogio';pick.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert(!q('.sc193-gap'),'um item sem duração não comprova que o intervalo está livre');
  w.itensDoDia=()=>[e('a','09:00','11:30'),e('b','10:30','11:15'),e('c','10:40','11:55')];
  w.SC190Dashboard.render();
  assert(!q('.sc193-clock'));
  assert(q('.sc193-clock-note'));
  assert.equal(w.document.querySelectorAll('.sc190-event').length,3);
  assert(!q('.sc193-gap'));
});

test('Hoje avança à meia-noite somente quando segue o dia atual',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  let current='2026-11-21';w.hojeISO=()=>current;
  current='2026-11-22';w.document.dispatchEvent(new w.Event('visibilitychange'));
  assert.equal(w.SC190Dashboard.getDay(),'2026-11-22');
  w.document.querySelector('[data-sc190="prev"]').click();
  current='2026-11-23';w.document.dispatchEvent(new w.Event('visibilitychange'));
  assert.equal(w.SC190Dashboard.getDay(),'2026-11-21');
  w.document.querySelector('[data-sc190="today"]').click();
  assert.equal(w.SC190Dashboard.getDay(),'2026-11-23');
});

test('Agenda não anuncia janela livre enquanto o Google Agenda não está verificado',t=>{
  const {dom,w}=setup();t.after(()=>dom.window.close());
  const q=s=>w.document.querySelector(s),Base=w.Date;
  w.Date=class extends Base{constructor(...a){super(...(a.length?a:[2026,10,21,10,5]))}};
  w.D.config.google_agenda='Sim';
  w.SC167={calendarFresh:()=>false};
  w.itensDoDia=()=>[
    {tipo:'evento',id:'a',titulo:'Primeiro',inicio:'09:00',fim:'09:40'},
    {tipo:'evento',id:'b',titulo:'Próximo',inicio:'10:30',fim:'11:15'}];
  const picker=q('#sc193-view');picker.value='relogio';picker.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert(q('.sc194-calendar-state').textContent.includes('Carregando agenda'));
  assert(!q('.sc193-gap'));
  w.SC167.calendarFresh=()=>true;
  w.SC190Dashboard.render();
  assert(!q('.sc194-calendar-state'));
  assert.equal(q('.sc193-gap').textContent,'25 min livres na agenda');
});
