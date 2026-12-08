/* 2º Cérebro | Aura Studio 12.0 — dashboard real para a tela Hoje.
   Usa somente registros existentes. Não grava dados automaticamente. */
(function(){
'use strict';
const key='sc190-dashboard';
let day='',filter='all',rendering=false,initialized=false, selected=null, selectedHabit='';
const viewKey='sc193_hoje_formato';
const viewNames={caderno:'Caderno editorial',relogio:'Agenda de relógio',essencial:'Modo Essencial'};
const viewOptions=Object.keys(viewNames);
function initialView(){try{const v=localStorage.getItem(viewKey);if(viewOptions.includes(v))return v;}catch(_){}return 'caderno';}
let format=initialView(),clockWindow=null,clockStamp='',recentInput=0,followsToday=true;
const calendars=new Map();
const wide=()=>window.matchMedia?.('(min-width: 960px)').matches===true;
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const data=()=>typeof D==='object'&&D?D:{};
const rows=type=>Array.isArray(data()[type])?data()[type]:[];
const currentDay=()=>typeof hojeISO==='function'?hojeISO():new Date().toLocaleDateString('sv-SE');
const addDays=(d,n)=>{if(typeof somaDias==='function')return somaDias(d,n);const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
const asDate=d=>new Date(d+'T12:00:00');
const lifecycle=x=>{try{if(typeof sc155Lifecycle==='function')return sc155Lifecycle(x);}catch(_){}
  const st=String(x?.status||'').toLowerCase();return ['feita','concluido','concluida','pago','finalizado'].includes(st)?'done':['cancelado','cancelada'].includes(st)?'cancel':'open';};
const name=x=>String(x?.titulo||x?.nome||x?.descricao||'Sem título');
const safePct=p=>Math.max(0,Math.min(100,Number(p)||0));
function pctGoal(g){try{if(typeof pct==='function')return safePct(pct(g));}catch(_){}
 return safePct(g.progresso);}
const countLabel=(n,sing,plural)=>n===1?'1 '+sing:n+' '+plural;
const icon=name=>({task:'✓',calendar:'▦',project:'◇',habit:'♧',money:'▣',goal:'◎',star:'☆'}[name]||'✦');
const hour=v=>/^\d{1,2}:\d{2}$/.test(String(v||''))?String(v).padStart(5,'0'):'';
function nav(to){if(typeof irPara==='function')irPara(to);}
function openDay(mode){
  if(typeof agDia==='string')agDia=day;
  nav('agenda');
  const root=$('v-agenda');
  const input=root?.querySelector('[data-sc148-date]');
  // A alteração da data força o planner a voltar ao modo Dia.
  // Selecione Semana/Mês SOMENTE depois da data ter sido aplicada.
  if(input&&input.value!==day){
    input.value=day;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  root?.querySelector('[data-sc148="view"][data-view="'+mode+'"]')?.click();
}
function accountBalance(){
  const c=data().config||{};
  let account;try{account=JSON.parse(c.sc147_account||'null');}catch(_){return null;}
  if(!account||!Number.isSafeInteger(account.initial)||! /^\d{4}-\d{2}-\d{2}$/.test(account.date||''))return null;
  let balance=account.initial;
  for(const f of rows('financas')){
    if(f.status!=='pago'||String(f.data||'')<account.date||String(f.data||'')>currentDay())continue;
    const cents=Number(f.valor_centavos);
    if(!Number.isSafeInteger(cents)||cents<0||!['receita','despesa'].includes(f.tipo))return null;
    balance+=f.tipo==='receita'?cents:-cents;
    if(!Number.isSafeInteger(balance))return null;
  }
  return balance;
}
const money=cent=>cent==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cent/100);
function scheduledHabits(d){
  const weekday=asDate(d).getDay();
  return rows('habitos').filter(h=>h.ativo!=='Não'&&String(h.dias||'').split(',').map(x=>x.trim()).includes(String(weekday)));
}
function habitDone(id,d){try{return typeof habitoFeito==='function'&&habitoFeito(id,d);}catch(_){return false;}}
function actualAgenda(d){
  let list=[];
  try{if(typeof itensDoDia==='function')list=itensDoDia(d,'hora');}catch(_){}
  if(!Array.isArray(list)||!list.length){
    list=rows('eventos').filter(x=>x.data===d).map(x=>({...x,tipo:'evento',inicio:x.inicio||x.hora||''}));
    list.push(...rows('tarefas').filter(x=>x.data===d&&x.hora&&lifecycle(x)==='open').map(x=>({...x,tipo:'tarefa',inicio:x.hora})));
  }else{
    list = list.slice();
  }
  // A agenda do dia também mostra tarefas concluídas com horário,
  // porque a função legada itensDoDia() exclui tarefas finalizadas.
  list.push(...rows('tarefas').filter(t=>t.data===d&&t.hora&&lifecycle(t)==='done')
    .map(t=>({...t,tipo:'tarefa',inicio:t.hora,feito:true})));
  const originals = {
    tarefa: new Map(rows('tarefas').map(t=>[String(t.id),t])),
    evento: new Map(rows('eventos').map(e=>[String(e.id),e]))
  };
  const seen=new Set();
  return list.filter(x=>{
    if(!x)return false;
    const status=lifecycle(originals[x.tipo]?.get(String(x.id))||x);
    return status!=='cancel'&&status!=='inactive';
  }).filter(x=>{
    const id=[x.tipo||'',x.id||'',x.titulo||'',hour(x.inicio)].join('|');
    if(seen.has(id))return false;seen.add(id);return true;
  }).map(x=>lifecycle(originals[x.tipo]?.get(String(x.id))||x)==='done'?{...x,feito:true}:x).sort((a,b)=>String(a.inicio||'99:99').localeCompare(String(b.inicio||'99:99')));
}
function priority(t){
  if(String(t.top3||'')===String(day||currentDay()))return true;
  const v=String(t.prioridade||t.prioritaria||t.importancia||'').toLowerCase();
  return /alta|urgente|prior|important|^1$|^sim$|^true$/.test(v);
}
function model(){
  const d=day||currentDay();
  const tasks=rows('tarefas').filter(t=>{
    const status=lifecycle(t);
    return (t.data===d&&['open','done'].includes(status))||(!t.data&&d===currentDay()&&status==='open');
  });
  const open=tasks.filter(t=>lifecycle(t)!=='done');
  const done=tasks.filter(t=>lifecycle(t)==='done');
  const projects=rows('projetos').filter(p=>!['concluido','pausado','cancelado'].includes(String(p.status||'').toLowerCase()));
  const goals=rows('metas').filter(g=>!['concluida','cancelada','pausada'].includes(String(g.status||'').toLowerCase()));
  const habits=scheduledHabits(d);
  const agenda=actualAgenda(d);
  return {d,tasks,open,done,projects,goals,habits,agenda,balance:accountBalance()};
}
function button(txt,action,extra='',cls=''){return '<button type="button" class="'+esc(cls)+'" data-sc190="'+esc(action)+'" '+extra+'>'+txt+'</button>';}
const auraLamp='<svg class="sc191-lamp" viewBox="0 0 190 120" aria-hidden="true"><defs><radialGradient id="sc191-lamp-light"><stop stop-color="#ffc78e" stop-opacity=".74"/><stop offset="1" stop-color="#edb0cf" stop-opacity="0"/></radialGradient><linearGradient id="sc191-lamp-shade"><stop stop-color="#dcabbf"/><stop offset="1" stop-color="#b98dc5"/></linearGradient></defs><ellipse cx="99" cy="71" rx="80" ry="42" fill="url(#sc191-lamp-light)"/><path d="M100 34v63m-17 0h34" stroke="#92718f" stroke-width="4" stroke-linecap="round"/><path d="M84 21h32l13 34H71z" fill="url(#sc191-lamp-shade)"/><path d="M75 54h50" stroke="#f8ddcf" stroke-width="2.5" stroke-linecap="round"/></svg>';
function hero(m){
  const current=m.d===currentDay();
  return '<header class="sc190-hero">'+auraLamp+'<div class="sc190-hero-copy"><h1 id="sc190-day-heading">'+(current?'Hoje':'Agenda do dia')+'</h1>'+
    '<time datetime="'+esc(m.d)+'">'+esc(asDate(m.d).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))+'</time></div></header>';
}
function dayControls(m){
  return '<div class="sc190-day-controls" role="group" aria-label="Navegar por dia">'+button('<span aria-hidden="true">‹</span>','prev','aria-label="Dia anterior"','sc190-dayarrow')+
    button('<span aria-hidden="true">›</span>','next','aria-label="Próximo dia"','sc190-dayarrow')+
    (m.d!==currentDay()?button('Voltar a hoje','today','','sc190-today'):'')+'</div>';
}
function miniFold(key,label,caption,content){
  return '<details class="sc190-card sc191-fold" data-sc191-fold="'+esc(key)+'"><summary><strong>'+esc(label)+'</strong><span>'+esc(caption)+'</span><span aria-hidden="true" class="sc191-fold-chevron">›</span></summary>'+content+'</details>';
}
function taskRow(t){
  const done=lifecycle(t)==='done';
  const tagged=priority(t);
  const late=window.SC153?.state(t,'tarefas')==='late';
  const sync=window.SCContexto?.syncLabel(t.id)||'';
  return '<div class="sc190-task '+(done?'sc190-task-done':'')+'" data-sc133-task="'+esc(t.id)+'">'+
    '<button type="button" class="sc190-taskcheck" data-sc126-check="'+esc(t.id)+'" aria-label="'+(done?'Reabrir ':'Concluir ')+esc(name(t))+'" aria-pressed="'+done+'">'+(done?'✓':'')+'</button>'+
    '<button type="button" class="sc190-taskname" data-sc190="task-detail" data-id="'+esc(t.id)+'"><strong>'+esc(name(t))+'</strong>'+
    (t.area||!t.data||sync?'<small>'+esc([t.area,!t.data?'Sem data':'',sync].filter(Boolean).join(' · '))+'</small>':'')+'</button>'+
    (done?'<span class="sc191-status sc191-done">Concluída</span>':late?'<span class="sc191-status sc191-late">Atrasada</span>':tagged?'<span class="sc190-tag">Prioridade</span>':'')+
    (t.hora?'<span class="sc190-tasktime">'+esc(hour(t.hora))+'</span>':'')+
    '<button type="button" class="sc190-rowarrow" data-sc190="task-detail" data-id="'+esc(t.id)+'" aria-label="Abrir detalhes da tarefa">›</button></div>';
}

let expandedTasks=false;
const taskPreviewSize=4;
function ritmoPanel(m){
  if(m.d!==currentDay()||!window.Celebracao?.ritmo)return '';
  const r=Celebracao.ritmo(m.d);
  if(!r.total&&!r.anterior.total)return '';
  const dias=n=>n===1?'1 dia':n+' dias';
  return '<details class="sc191-fold sc190-ritmo" data-sc191-fold="ritmo"><summary><strong>Seu ritmo</strong><small>'+
    (r.dias?dias(r.dias)+' com progresso':'Últimos 7 dias')+'</small></summary>'+
    '<p>Últimos 7 dias: <b>'+r.total+'</b> '+(r.total===1?'tarefa concluída':'tarefas concluídas')+
    ' <span>·</span> 7 dias anteriores: <b>'+r.anterior.total+'</b></p>'+
    '<ul aria-label="Tarefas concluídas por dia">'+r.semana.map(x=>'<li><span>'+esc(x.data.slice(8)+'/'+x.data.slice(5,7))+
    '</span><b>'+x.total+'</b></li>').join('')+'</ul></details>';
}
function taskPanel(m){
  const filters=[['all','Sem horário'],['priority','Prioridade'],['pending','Todas pendentes']];
  const chosen=m.open.filter(t=>filter==='pending'||filter==='priority'&&priority(t)||filter==='all'&&!t.hora);
  return '<section class="sc190-card sc190-priorities"><div class="sc190-cardhead"><h2>A fazer</h2>'+
    '<details class="sc191-taskfilters" data-sc191-fold="filters"><summary aria-label="Filtrar tarefas">Filtros <span aria-hidden="true">⌄</span></summary><div class="sc190-filters" role="group" aria-label="Filtrar tarefas">'+filters.map(([v,t])=>button(esc(t),'filter','data-value="'+v+'" aria-pressed="'+(filter===v)+'"','sc190-chip '+(filter===v?'selected':''))).join('')+'</div></details></div>'+
    taskSyncPanel(m)+(chosen.length?'<div class="sc190-tasklist">'+(expandedTasks?chosen:chosen.slice(0,taskPreviewSize)).map(taskRow).join('')+'</div>':(m.open.length?'<p class="sc190-empty">Nenhuma tarefa nesta seleção.</p>':
      '<div class="sc194-state"><strong>Nenhuma tarefa pendente</strong><p>Use o botão + para planejar o próximo passo.</p></div>'))+
    '<div class="sc190-cardfoot">'+(chosen.length>taskPreviewSize?button(expandedTasks?'Recolher tarefas':'Mostrar mais '+(chosen.length-taskPreviewSize),'expand-tasks','aria-expanded="'+expandedTasks+'"'):'')+
    button('Ver todas','tasks','aria-label="Ver todas as tarefas"')+button('+ Nova tarefa','new-task')+'</div>'+
    ritmoPanel(m)+(m.done.length?'<details class="sc191-fold sc191-completed" data-sc191-fold="done"><summary><strong>Concluídas ('+m.done.length+')</strong><span aria-hidden="true" class="sc191-fold-chevron">›</span></summary><div class="sc190-tasklist">'+m.done.map(taskRow).join('')+'</div></details>':'')+'</section>';
}
const minute=v=>{
  const normalized=hour(v);
  if(!normalized)return null;
  const [h,m]=normalized.split(':').map(Number);
  return h<24&&m<60?h*60+m:null;
};
const hourLabel=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function timeInfo(m){
  const clock=new Date(),now=clock.getHours()*60+clock.getMinutes(),today=m.d===currentDay();
  const list=m.agenda.filter(x=>minute(x.inicio)!==null&&!(x.feito||lifecycle(x)==='done')).sort((a,b)=>minute(a.inicio)-minute(b.inicio));
  const next=today?list.find(x=>minute(x.inicio)>=now):list[0];
  return {now,today,list,next,calendar:calendarState(m.d)};
}
const timeStamp=()=>{const n=new Date();return currentDay()+' '+n.getHours()+':'+n.getMinutes();};
function viewControl(){
  return '<div class="sc193-toolbar"><label for="sc193-view">Formato</label><select id="sc193-view" aria-label="Formato de Hoje">'+viewOptions.map(v=>
    '<option value="'+v+'"'+(v===format?' selected':'')+'>'+viewNames[v]+'</option>').join('')+'</select></div>';
}
function agendaRow(e,m,info,options={}){
  const type=e.tipo||'evento',id=String(e.id||''),active=selected?.id===id&&selected.type===type;
  const subtitle=[hour(e.fim)?'até '+hour(e.fim):'',e.local||''].filter(Boolean).join(' · ');
  const swipe=id&&type==='tarefa'?' data-sc133-task="'+esc(id)+'"':
    (id&&['evento','rotina'].includes(type)?' data-sc190-swipe="'+esc(type)+'" data-id="'+esc(id)+'" data-dia="'+esc(m.d)+'"':'');
  const past=info.today&&(minute(e.fim)??minute(e.inicio))<info.now;
  return '<div class="sc190-event'+(e===info.next?' sc191-next':'')+(past?' sc193-past':'')+(options.cls?' '+options.cls:'')+'"'+swipe+(options.style?' style="'+options.style+'"':'')+'>'+
    '<time class="sc190-eventtime">'+esc(hour(e.inicio))+'</time><span class="sc190-dot" aria-hidden="true"></span>'+
    '<button type="button" class="sc190-eventtitle" data-sc190="event" data-type="'+esc(type)+'" data-id="'+esc(id)+'"'+(active?' aria-current="true"':'')+'><strong>'+esc(name(e))+'</strong>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</button>'+
    (e===info.next?'<span class="sc191-status">Próximo</span>':'')+'</div>';
}
function nowLine(now,top=null){
  return '<div class="sc193-now"'+(top!==null?' style="--sc193-top:'+top+'px"':'')+' aria-label="Hora atual: '+hourLabel(now)+'"><time datetime="'+hourLabel(now)+'">'+hourLabel(now)+'</time><span aria-hidden="true"></span></div>';
}
function diaryList(m,info,visible){
  const cut=info.today?visible.findIndex(e=>minute(e.inicio)>=info.now):-1;
  return '<div class="sc190-timeline">'+visible.map((e,i)=>
    (i===cut?nowLine(info.now):'')+agendaRow(e,m,info)).join('')+(info.today&&cut<0?nowLine(info.now):'')+'</div>';
}
function emptyAgenda(info){
  if(info.calendar!=='ready')return '';
  return '<div class="sc194-state"><strong>Nenhum compromisso pendente com horário</strong>'+
    '<p>Os horários aparecem aqui quando você adicionar um compromisso.</p>'+
    button('+ Novo compromisso','new-event','','sc194-state-action')+'</div>';
}
function calendarState(d){
  if(data().config?.google_agenda!=='Sim')return 'ready';
  if(window.SC167?.calendarFresh(d))return 'ready';
  if(navigator.onLine===false)return 'offline';
  return calendars.get(d)?.state==='error'?'error':'loading';
}
function calendarBanner(info){
  if(info.calendar==='ready')return '';
  const [title,body]={
    loading:['Carregando agenda','Buscando os compromissos do Google.'],
    offline:['Google Agenda indisponível','Sem conexão. Os compromissos do aparelho continuam visíveis.'],
    error:['Não foi possível atualizar a agenda','Os compromissos do aparelho continuam visíveis.']
  }[info.calendar];
  return '<div class="sc194-state sc194-calendar-state" role="status"><strong>'+title+'</strong><p>'+body+'</p>'+
    (info.calendar==='error'?button('Tentar novamente','calendar-retry','','sc194-state-action'):'')+'</div>';
}
function requestCalendar(d,force=false){
  if(data().config?.google_agenda!=='Sim'||navigator.onLine===false||!window.SC167?.calendar||
     typeof sc166Confirmado!=='undefined'&&!sc166Confirmado)return;
  const prev=calendars.get(d);
  if(!force&&(window.SC167?.calendarFresh(d)||prev?.state==='loading'||prev&&Date.now()-prev.at<15000))return;
  const run={state:'loading',at:Date.now()};calendars.set(d,run);
  if(calendars.size>24)calendars.delete(calendars.keys().next().value);
  const timeout=window.setTimeout(()=>{if(calendars.get(d)===run&&run.state==='loading'){run.state='error';if(day===d)render();}},9000);
  function finish(ok){
    window.clearTimeout(timeout);
    if(calendars.get(d)!==run)return;
    run.state=ok?'done':'error';run.at=Date.now();
    if(d===day)render();
  }
  Promise.resolve().then(()=>window.SC167.calendar(d,d,force)).then(finish,()=>finish(false));
}
function taskSyncPanel(m){
  const recent=typeof sc194UltimaConfirmacao==='object'?sc194UltimaConfirmacao:null;
  const queued=typeof fila!=='undefined'&&Array.isArray(fila)?fila:[];
  const pending=m.done.find(t=>queued.some(c=>c.tipo==='SALVAR'&&c.tabela==='tarefas'&&
    [].concat(c.itens||[]).some(o=>String(o.id)===String(t.id)&&o.status==='feita')));
  if(pending){
    const offline=navigator.onLine===false;
    return '<div class="sc194-state sc194-pending" role="status"><strong>'+(offline?'Sem conexão':'Sincronização pendente')+'</strong>'+
      '<p>“'+esc(name(pending))+'” foi salva neste aparelho. A confirmação do servidor ainda está pendente.</p></div>';
  }
  const synced=recent&&typeof sc166Escopo==='string'&&recent.scope===sc166Escopo&&Date.now()-recent.at<12000?
    m.done.find(t=>String(t.id)===recent.id):null;
  return synced?'<div class="sc194-state sc194-confirmed" role="status"><strong>✓ Sincronizado</strong><p>O servidor confirmou a conclusão de “'+esc(name(synced))+'”.</p></div>':'';
}
function openEventSummary(e,m){
  if(typeof abrirModal!=='function'){if(typeof abrirEvento==='function')abrirEvento(e.id);return;}
  const f=[['Dia',asDate(m.d).toLocaleDateString('pt-BR',{day:'numeric',month:'long'})],
    ['Horário',[hour(e.inicio),hour(e.fim)].filter(Boolean).join(' às ')],['Local',e.local],
    ['Lembrete',e.lembrete==='0'?'No horário':Number(e.lembrete)>0?Number(e.lembrete)+' min antes':'']].filter(x=>x[1]);
  const info=timeInfo(m);
  const mins=minute(e.inicio)-info.now;
  const hint=info.today&&String(info.next?.id)===String(e.id)?
    ('Próximo compromisso'+(mins>0&&mins<=180?' · em '+mins+' min':'')):'Compromisso';
  abrirModal(esc(name(e)),'<div class="sc194-event-summary"><p>'+esc(hint)+'</p><dl>'+f.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl></div>',
    button('Reprogramar','summary-edit','data-id="'+esc(e.id)+'"','sc194-summary-secondary')+
    '<button type="button" class="sc194-summary-primary" data-sc152-complete="'+esc(e.id)+'" data-wanted="true">Concluir</button>');
}

const segment=180,scale=1.38,offset=13;
function clockRange(info){
  const anchor=info.today?info.now:info.list.length?minute(info.list[0].inicio):540;
  return clockWindow??Math.floor(anchor/segment)*segment;
}
function clockModel(info,start){
  const end=start+segment;
  const lanes=[];
  const blocks=[];
  const displayed=info.list.filter(e=>minute(e.inicio)<end&&(minute(e.inicio)>=start||(minute(e.fim)??0)>start));
  for(const e of displayed){
    const from=minute(e.inicio),to=minute(e.fim);
    const a=Math.max(start,from),b=Math.min(end,to!==null&&to>from?to:from+16);
    const height=Math.max(44,(b-a)*scale-3);
    const top=offset+(a-start)*scale;
    let lane=lanes.findIndex(freeAt=>freeAt<=top);
    if(lane<0)lane=lanes.length;
    lanes[lane]=top+height+2;
    blocks.push({e,top,height,lane});
  }
  // Só chama de livre o intervalo até o próximo bloco quando a agenda
  // não tem um bloco em andamento nem outro sem fim que possa ocupá-lo.
  const minutesToNext=info.next?minute(info.next.inicio)-info.now:0;
  const lastBefore=info.list.filter(e=>minute(e.inicio)<info.now);
  const free=info.calendar==='ready'&&info.today&&info.now>=start&&info.now<end&&minutesToNext>=25&&info.now+minutesToNext<=end&&
    !lastBefore.some(e=>minute(e.fim)===null||minute(e.fim)<=minute(e.inicio)||minute(e.fim)>info.now)?minutesToNext:0;
  return {blocks,lanes:lanes.length,free,end,displayed};
}
function clockAgenda(m,info){
  const start=clockRange(info),{blocks,lanes,free,end,displayed}=clockModel(info,start);
  const range='<div class="sc193-range">'+button('‹','clock-prev',start===0?'disabled aria-label="Faixa anterior"':'aria-label="Faixa anterior"')+
    '<span>'+hourLabel(start)+' a '+hourLabel(end)+'</span>'+button('›','clock-next',end===1440?'disabled aria-label="Faixa seguinte"':'aria-label="Faixa seguinte"')+'</div>';
  if(lanes>2)return range+'<p class="sc193-clock-note">Horários próximos ou sobrepostos. Veja os itens em lista:</p>'+diaryList(m,info,displayed);
  const rules=Array.from({length:4},(_,i)=>{const n=start+i*60;return '<div class="sc193-tick" aria-hidden="true" style="--sc193-top:'+(offset+i*60*scale)+'px">'+
    (!(info.today&&Math.abs(info.now-n)<14)?'<span>'+hourLabel(n)+'</span>':'')+'</div>';}).join('');
  const gap=free?'<div class="sc193-gap" style="--sc193-top:'+(offset+(info.now-start)*scale+3)+'px;--sc193-height:'+(free*scale-6)+'px">'+free+' min livres na agenda</div>':'';
  const rows=blocks.map(g=>agendaRow(g.e,m,info,{cls:'sc193-slot',style:'--sc193-top:'+g.top+'px;--sc193-height:'+g.height+'px;--sc193-lane:'+g.lane})).join('');
  const height=Math.ceil(Math.max(offset+segment*scale+15,...blocks.map(g=>g.top+g.height+4)));
  return range+'<div class="sc190-timeline sc193-clock" style="--sc193-clock-height:'+height+'px;--sc193-lanes:'+Math.max(lanes,1)+'">'+
    rules+gap+rows+(info.today&&info.now>=start&&info.now<end?nowLine(info.now,offset+(info.now-start)*scale):'')+
    (!blocks.length&&info.calendar==='ready'?'<p class="sc193-empty-clock">Nenhum item nesta faixa.</p>':'')+'</div>';
}
function agendaPanel(m,info){
  const visible=info.list.slice(0,4);
  if(info.next&&!visible.includes(info.next))visible.splice(3,1,info.next);
  return '<section class="sc190-card sc190-agenda"><div class="sc190-cardhead"><h2>'+(format==='relogio'?'Agenda de relógio':'Agenda do dia')+'</h2>'+button('Ver dia ›','calendar')+'</div>'+
    calendarBanner(info)+(format==='relogio'?clockAgenda(m,info):visible.length?diaryList(m,info,visible):emptyAgenda(info))+'</section>';
}
function essentialPanel(m,info){
  const p=m.open.find(priority),first=info.next;
  const important=p?taskRow(p):'<p class="sc190-empty">Nenhuma prioridade escolhida para este dia.</p>';
  return '<section class="sc190-card sc190-agenda sc193-ess-next"><div class="sc190-cardhead"><h2>Próximo compromisso</h2></div>'+
    (first?'<div class="sc190-timeline">'+agendaRow(first,m,info)+'</div>':calendarBanner(info)||'<p class="sc190-empty">Nenhum próximo compromisso.</p>')+'</section>'+
    '<section class="sc190-card sc190-priorities"><div class="sc190-cardhead"><h2>Prioridade</h2></div>'+taskSyncPanel(m)+important+ritmoPanel(m)+'</section>'+
    '<section class="sc190-card sc193-ess-habit"><div class="sc190-cardhead"><h2>Hábito escolhido</h2></div>'+habitsPanel(m)+'</section>'+
    button('Ver dia completo ›','full-day','','sc193-full-day');
}
function selectedRecord(m){
  if(!selected)return null;
  const x=m.agenda.find(e=>String(e.id)===selected.id&&(e.tipo||'evento')===selected.type)||(selected.type==='tarefa'&&m.tasks.find(t=>String(t.id)===selected.id));
  if(!x)return null;
  const original=rows(selected.type==='tarefa'?'tarefas':'eventos').find(e=>String(e.id)===selected.id);
  return original?{...x,...original}:null;
}
function detailPanel(m){
  const e=selectedRecord(m);if(!e)return '';
  const type=selected.type,done=e.feito||lifecycle(e)==='done';
  const initial=hour(e.inicio||e.hora);
  const date=asDate(m.d).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  const facts=[['Horário',[initial,hour(e.fim)].filter(Boolean).join(' às ')||'Sem horário'],['Local',e.local],['Lembrete',e.lembrete==='-1'?'Sem lembrete':e.lembrete==='0'?'No horário':Number(e.lembrete)>0?e.lembrete+' min antes':'']].filter(([,v])=>v);
  const toggle=type==='evento'?button(done?'Reabrir':'Concluir','complete-event','','sc191-primary'):'<button type="button" class="sc191-primary" data-sc126-check="'+esc(selected.id)+'">'+(done?'Reabrir':'Concluir')+'</button>';
  return '<aside class="sc190-card sc191-detail" aria-labelledby="sc191-detail-title"><div class="sc191-detail-top"><span>'+ (type==='evento'?'Compromisso':'Tarefa')+'</span>'+
    button('×','close-detail','aria-label="Fechar detalhes"','sc190-dayarrow')+'</div><h2 id="sc191-detail-title" tabindex="-1">'+esc(name(e))+'</h2><p>'+esc(date)+'</p><dl>'+
    facts.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl><div class="sc191-detail-actions">'+toggle+
    button('Reprogramar','edit-event','','sc191-secondary')+'</div></aside>';
}
function pageNav(){
  const topo=$('topo');if(!topo)return;
  const heading=$('sc129-header');
  if(!heading)return;
  let root=$('sc191-navigation');
  if(!root){root=document.createElement('div');root.id='sc191-navigation';topo.prepend(root);}
  const active=typeof vistaAtual!=='undefined'?vistaAtual:'hoje';
  const route=active==='agenda'?'agenda':window.SC126?.tabFor(active)||active;
  if(root.dataset.active===route&&root.childNodes.length)return;
  root.dataset.active=route;
  root.innerHTML='<a class="sc191-brand" href="#v-hoje" data-sc126-route="hoje"><span aria-hidden="true">✦</span>2º Cérebro</a><nav aria-label="Áreas do 2º Cérebro">'+
    [['hoje','Hoje','M3 11 12 4l9 7v9h-6v-6H9v6H3z'],['agenda','Agenda','M4 6h16v14H4zM4 10h16M8 4v4m8-4v4'],['organizar','Organizar','m3 8 9-5 9 5-9 5zm0 4 9 5 9-5M3 16l9 5 9-5'],['biblioteca','Biblioteca','M12 5v16M12 5C9 3 6 3 3 4v16c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z']].map(([r,n,i])=>
      '<button type="button" data-sc126-route="'+r+'" aria-current="'+(r===route?'page':'false')+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+i+'"/></svg>'+n+'</button>').join('')+'</nav>';
}
const habitStates={
 realizado:['Realizado','✓'],nao_realizado:['Não realizado','×'],curta:['Sessão curta','·'],pausa:['Pausa planejada','Ⅱ'],sem_registro:['Sem registro','']
};
const activeHabits=()=>rows('habitos').filter(h=>h.ativo!=='Não');
const habitState=(id,d)=>window.SC120?.habitOccurrence?.(id,d)||(habitDone(id,d)?'realizado':'sem_registro');
function habitsPanel(m){
  const available=activeHabits();
  const habit=available.find(h=>String(h.id)===selectedHabit)||m.habits[0]||available[0];
  if(!habit)return '<section class="sc190-card sc190-habits"><p class="sc190-empty">Nenhum hábito ativo.</p>'+button('+ Criar hábito','habits')+'</section>';
  const days=Array.from({length:7},(_,i)=>addDays(m.d,i-6)),today=currentDay();
  const streak=typeof sequencia==='function'?sequencia(habit):0;
  const picker=available.length===1?'<strong>'+esc(habit.nome)+'</strong>':
    '<label for="sc192-habit-picker">Hábito</label><select id="sc192-habit-picker" aria-label="Escolher hábito">'+available.map(h=>
      '<option value="'+esc(h.id)+'"'+(String(h.id)===String(habit.id)?' selected':'')+'>'+esc(h.nome)+'</option>').join('')+'</select>';
  return '<section class="sc190-card sc190-habits sc192-habit" data-habit-id="'+esc(habit.id)+'" data-streak="'+esc(streak)+'">'+
    '<div class="sc192-habit-head">'+picker+(streak?'<span class="sc190-streak">'+streak+' '+(streak===1?'dia seguido':'dias seguidos')+'</span>':'')+'</div>'+
    '<div class="sc190-habitdays" role="group" aria-label="Histórico de sete dias">'+days.map(d=>{
      const state=habitState(habit.id,d),[label,icon]=habitStates[state]||habitStates.sem_registro;
      const date=asDate(d),weekday=date.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','');
      const full=date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
      const disabled=d>today;
      return '<button type="button" data-sc190="habit-day" data-id="'+esc(habit.id)+'" data-habit-day="'+esc(d)+'" data-state="'+esc(state)+'" class="sc190-habitday '+(state==='realizado'?'done':'')+'"'+(disabled?' disabled':'')+
        (d===today?' aria-current="date"':'')+' aria-label="'+esc(full+' · '+(disabled?'Dia futuro':label))+'"><span class="sc190-habitcircle" aria-hidden="true">'+icon+'</span><small aria-hidden="true">'+esc(weekday)+' '+date.getDate()+'</small></button>';
    }).join('')+'</div><p class="sc192-habit-legend"><span><b aria-hidden="true">✓</b> Realizado</span><span><b aria-hidden="true">×</b> Não realizado</span><span><b aria-hidden="true">○</b> Sem registro</span></p></section>';
}
function habitDay(b){
  const id=b.dataset.id,d=b.dataset.habitDay,habit=activeHabits().find(h=>String(h.id)===id);
  if(!habit||!d||d>currentDay()||typeof abrirModal!=='function')return;
  const date=asDate(d).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  const current=habitState(id,d);
  const choices=[['realizado','Realizado','✓'],['nao_realizado','Não realizado','×'],['sem_registro','Sem registro','○']];
  abrirModal('Registrar hábito',
    '<div id="sc192-habit-dialog"><h3>'+esc(habit.nome)+'</h3><p>'+esc(date)+' · <strong>'+esc((habitStates[current]||habitStates.sem_registro)[0])+'</strong></p>'+
    '<div class="sc192-habit-choices">'+choices.map(([value,label,icon])=>
      button('<span aria-hidden="true">'+icon+'</span> '+esc(label),'habit-set','data-id="'+esc(id)+'" data-habit-day="'+esc(d)+'" data-value="'+value+'"'+(current===value?' aria-current="true"':''),'sc192-habit-'+value)).join('')+'</div></div>');
}
function habitSet(b){
  const {id,habitDay:d,value}=b.dataset;
  try{
    if(!window.SC120?.recordHabitOccurrence?.(id,d,value))throw Error('Não consegui guardar a alteração.');
  }catch(err){if(typeof toast==='function')toast(err.message,true);return;}
  if(typeof fecharModal==='function')fecharModal();
  render();
  [...($(key)?.querySelectorAll('[data-sc190="habit-day"]')||[])].find(x=>x.dataset.id===id&&x.dataset.habitDay===d)?.focus({preventScroll:true});
  if(typeof toast==='function')toast(value==='sem_registro'?'Registro removido.':habitStates[value][0]+' · salvo neste aparelho.');
}
function goalsPanel(m){
  const chosen=m.goals.slice(0,3);
  return '<section class="sc190-card sc190-goals"><div class="sc190-cardhead"><h2><span class="sc190-heading-icon">◎</span> Metas em andamento</h2>'+button('Ver metas ›','goals')+'</div>'+
    (chosen.length?chosen.map(g=>{const pct=pctGoal(g);return '<button type="button" class="sc190-goal" data-progress="'+pct+'" data-sc126-open="metas" data-id="'+esc(g.id)+'"><span>'+esc(name(g))+' <strong>'+pct+'%</strong></span><span class="sc190-goalbar"><span style="width:'+pct+'%"></span></span></button>';}).join(''):'<div class="sc190-empty">Nenhuma meta ativa cadastrada.</div>')+'</section>';
}
function projectsPanel(m){
  const projects=m.projects.slice(0,3);
  return '<section class="sc190-card sc190-projects"><div class="sc190-cardhead"><h2><span class="sc190-heading-icon">◇</span> Projetos em andamento</h2>'+button('Ver todos ›','projects')+'</div>'+
    (projects.length?'<div class="sc190-projectgrid">'+projects.map(p=>{
      const related=rows('tarefas').filter(t=>String(t.projeto||'')===String(p.id)&&lifecycle(t)!=='cancel'&&lifecycle(t)!=='inactive');
      const total=related.length,done=related.filter(t=>lifecycle(t)==='done').length,pct=total?Math.round(done*100/total):0;
      return '<button type="button" class="sc190-project" data-sc126-open="projetos" data-id="'+esc(p.id)+'"><span class="sc190-projecttitle"><span class="sc190-projicon">▱</span><strong>'+esc(p.nome)+'</strong></span>'+
        '<span class="sc190-goalbar"><span style="width:'+pct+'%"></span></span><small>'+(total?pct+'% · '+done+' de '+total+' tarefas':'Sem tarefas vinculadas')+(p.prazo?' · '+esc(asDate(p.prazo).toLocaleDateString('pt-BR')):'')+'</small></button>';
    }).join('')+'</div>':'<div class="sc190-empty">Nenhum projeto em andamento.</div>')+'</section>';
}
function markup(m){
  const details=detailPanel(m);
  const habits=m.habits.filter(x=>habitDone(x.id,m.d)).length;
  const today=m.d===currentDay();
  const assist=today?(window.SCContexto?.next()||'')+(window.SCAutomacoes?.home()||''):'';
  const info=timeInfo(m);
  const intro=hero(m)+'<div class="sc195-daybar">'+dayControls(m)+viewControl()+'</div>'+(window.SC196UI?.dueHTML(m.d)||'')+(window.SC198UI?.todayHTML(m.d)||'');
  if(format==='essencial')return intro+'<div class="sc190-layout'+(details?' sc191-with-detail':'')+'"><div class="sc190-left">'+essentialPanel(m,info)+'</div>'+details+'</div>';
  return intro+'<div class="sc190-layout'+(details?' sc191-with-detail':'')+'"><div class="sc190-left">'+agendaPanel(m,info)+taskPanel(m)+
    '<div class="sc191-summaries">'+miniFold('habits','Hábitos',habits+' de '+m.habits.length+' feitos',habitsPanel(m))+
    miniFold('goals','Metas',countLabel(m.goals.length,'em andamento','em andamento'),goalsPanel(m))+
    miniFold('projects','Projetos',countLabel(m.projects.length,'ativo','ativos'),projectsPanel(m))+
    (assist?miniFold('planning','Sugestões de planejamento','',assist):'')+'</div></div>'+details+'</div>';
}
function decorateSidebar(){
  const aside=$('sc183-sidebar');if(!aside)return;
  const main=aside.querySelector('#sc183-main-links');if(!main)return;
  const access=aside.querySelector('.sc183-sidelinks');
  if(access&&access.dataset.sc190==='ready')return;
  // Não cria ferramentas sem suporte: usa apenas rotas já existentes.
  if(access){
    access.innerHTML='<span class="sc183-caption">Planejamento e áreas</span>'+
      '<button type="button" class="sc183-quick" data-sc190="week"><span aria-hidden="true">▦</span> Semana</button>'+
      '<button type="button" class="sc183-quick" data-sc190="month"><span aria-hidden="true">▣</span> Mês</button>'+
      '<button type="button" class="sc183-quick" data-sc126-library="notas"><span aria-hidden="true">▤</span> Notas</button>'+
      '<button type="button" class="sc183-quick" data-sc126-organize="projetos"><span aria-hidden="true">▱</span> Projetos</button>'+
      '<button type="button" class="sc183-quick" data-sc126-organize="metas"><span aria-hidden="true">◎</span> Metas</button>'+
      '<button type="button" class="sc183-quick" data-sc126-organize="habitos"><span aria-hidden="true">♧</span> Hábitos</button>'+
      '<button type="button" class="sc183-quick" data-sc126-organize="financas"><span aria-hidden="true">◈</span> Finanças</button>'+
      '<button type="button" class="sc183-quick" data-sc126-extra="ajustes"><span aria-hidden="true">⚙</span> Ajustes</button>';
    access.dataset.sc190='ready';
  }
}
const depthMarkup=new WeakMap();
function renderDepth(node, m){
  const nextMarkup=markup(m);
  if(depthMarkup.get(node)===nextMarkup)return;
  depthMarkup.set(node,nextMarkup);
  const sameDay=node.dataset.depthDay===m.d;
  const pending=new Set(Array.from(node.querySelectorAll('.sc190-task:not(.sc190-task-done)'),el=>el.dataset.sc133Task));
  const progress=new Map(Array.from(node.querySelectorAll('.sc190-goal'),el=>[el.dataset.id,Number(el.dataset.progress)]));
  const habit=node.querySelector('[data-habit-id]');
  const unmarked=new Set(Array.from(habit?.querySelectorAll('.sc190-habitday:not(.done)')||[],el=>el.dataset.habitDay));
  const folds=new Set(Array.from(node.querySelectorAll('details[open][data-sc191-fold]'),el=>el.dataset.sc191Fold));
  node.innerHTML=nextMarkup;
  if(sameDay)for(const el of node.querySelectorAll('details[data-sc191-fold]'))el.open=folds.has(el.dataset.sc191Fold);
  node.dataset.depthDay=m.d;
  if(!sameDay)return;

  for(const el of node.querySelectorAll('.sc190-task-done')){
    if(pending.has(el.dataset.sc133Task))el.classList.add('sc190-just-done');
  }
  const currentHabit=node.querySelector('[data-habit-id]');
  if(habit&&currentHabit?.dataset.habitId===habit.dataset.habitId){
    for(const el of currentHabit.querySelectorAll('.sc190-habitday.done')){
      if(unmarked.has(el.dataset.habitDay))el.classList.add('sc190-just-done');
    }
    const streak=Number(currentHabit.dataset.streak);
    if(streak>Number(habit.dataset.streak)&&streak%7===0)currentHabit.classList.add('sc190-milestone');
  }
  for(const goal of node.querySelectorAll('.sc190-goal')){
    const before=progress.get(goal.dataset.id);
    const after=Number(goal.dataset.progress);
    if(after>before){
      goal.style.setProperty('--sc190-progress-start',String(before/after));
      goal.classList.add('sc190-progress-advanced');
      if(after===100)goal.classList.add('sc190-milestone');
    }
  }
}
function render(){
  if(rendering)return;
  document.documentElement.classList.add('sc191-aura');
  pageNav();
  if(typeof vistaAtual!=='undefined'&&vistaAtual!=='hoje'){selected=null;decorateSidebar();return;}
  const home=$('v-hoje');if(!home)return;
  rendering=true;
  try{
    if(!day||followsToday&&day!==currentDay()){day=currentDay();clockWindow=null;selected=null;}
    requestCalendar(day);
    let node=$(key);
    if(!node){node=document.createElement('section');node.id=key;node.className='sc190-dashboard';node.setAttribute('aria-label','Painel de organização do dia');home.prepend(node);}
    node.dataset.format=format;
    clockStamp=timeStamp();
    const active=document.activeElement;
    const restoreFocus=node.contains(active)&&active.matches('button[data-sc190]');
    const action=restoreFocus?active.dataset.sc190:'';
    const value=restoreFocus?active.dataset.value:undefined;
    const id=restoreFocus?active.dataset.id:undefined;
    const habitDate=restoreFocus?active.dataset.habitDay:undefined;
    renderDepth(node,model());
    if(restoreFocus){
      Array.from(node.querySelectorAll('button[data-sc190]'))
        .find(b=>b.dataset.sc190===action&&b.dataset.value===value&&b.dataset.id===id&&b.dataset.habitDay===habitDate)?.focus({preventScroll:true});
    }
    document.documentElement.classList.add('sc190-premium');
    decorateSidebar();
  }finally{rendering=false;}
}
function bind(){
  if(initialized)return;initialized=true;
  const old=window.renderVista;
  if(typeof old==='function')window.renderVista=function(){const out=old.apply(this,arguments);render();return out;};
  const oldAll=window.renderTudo;
  if(typeof oldAll==='function')window.renderTudo=function(){const out=oldAll.apply(this,arguments);render();return out;};
  // A interface legada pode concluir tarefas/hábitos sem chamar renderVista().
  // Reconciliar a leitura DEPOIS da ação nativa, sem qualquer gravação adicional.
  document.addEventListener('click',e=>{
    if(e.target.closest('#sc190-dashboard [data-sc126-check],#sc190-dashboard [data-sc126-habit]')){
      Promise.resolve().then(render);
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='sc193-view'&&$(key)?.contains(e.target)){
      changeView(e.target.value);return;
    }
    const select=e.target.closest('#sc192-habit-picker');if(!select||!$(key)?.contains(select))return;
    if(!activeHabits().some(h=>String(h.id)===select.value))return;
    selectedHabit=select.value;render();$('sc192-habit-picker')?.focus({preventScroll:true});
  });
  document.addEventListener('click',function(e){
    const b=e.target.closest('[data-sc190]');if(!b)return;
    // Só gerencia controles próprios; criação e edição usam handlers originais.
    const act=b.dataset.sc190;
    if(!act||act==='ready')return;
    e.preventDefault();
    if(act==='habit-day')habitDay(b);
    else if(act==='habit-set')habitSet(b);
    else if(act==='prev'){selected=null;clockWindow=null;day=addDays(day,-1);followsToday=day===currentDay();filter='all';expandedTasks=false;render();}
    else if(act==='next'){selected=null;clockWindow=null;day=addDays(day,1);followsToday=day===currentDay();filter='all';expandedTasks=false;render();}
    else if(act==='today'){selected=null;clockWindow=null;day=currentDay();followsToday=true;filter='all';expandedTasks=false;render();}
    else if(act==='full-day'){changeView('caderno');}
    else if(act==='clock-prev'||act==='clock-next'){
      clockWindow=Math.min(1440-segment,Math.max(0,clockRange(timeInfo(model()))+(act==='clock-prev'?-segment:segment)));
      render();
    }
    else if(act==='filter'){filter=b.dataset.value||'all';expandedTasks=false;render();}
    else if(act==='week'||act==='month'||act==='calendar'){openDay(act==='week'?'semana':act==='month'?'mes':'dia');}
    else if(act==='expand-tasks'){expandedTasks=!expandedTasks;render();}
    else if(act==='tasks'){if(window.SC126?.openTasks)SC126.openTasks();else nav('tarefas');}
    else if(act==='calendar-retry'){requestCalendar(day,true);render();}
    else if(act==='new-event'&&typeof abrirEvento==='function')abrirEvento({data:day});
    else if(act==='summary-edit'&&typeof abrirEvento==='function')abrirEvento(b.dataset.id);
    else if(act==='new-task'&&typeof abrirTarefa==='function')abrirTarefa({data:day||currentDay()});
    else if(act==='projects'||act==='goals'||act==='habits'){const k=act==='projects'?'projetos':act==='goals'?'metas':'habitos';const target=asideFilter(k);if(target)target.click();else nav('organizar');}
    else if(act==='finance'){const target=asideFilter('financas');if(target)target.click();else nav('organizar');}
    else if(act==='task-detail'){
      const id=b.dataset.id;
      if(wide()){selected={type:'tarefa',id};render();$('sc191-detail-title')?.focus({preventScroll:true});}
      else if(window.SC126?.detail)SC126.detail('tarefas',id);
      else if(typeof abrirTarefa==='function')abrirTarefa(id);
    }
    else if(act==='close-detail'){
      const prev=selected;selected=null;render();
      [...$(key).querySelectorAll('[data-sc190="event"],[data-sc190="task-detail"]')].find(x=>x.dataset.id===prev?.id&&(x.dataset.type||'tarefa')===prev?.type)?.focus({preventScroll:true});
    }
    else if(act==='complete-event'){
      const e=selectedRecord(model());
      if(e&&window.SC152?.complete(selected.id,lifecycle(e)!=='done'))render();
    }
    else if(act==='edit-event'&&selected){
      if(selected.type==='tarefa'&&window.SC154?.open)SC154.open(selected.id);
      else if(selected.type==='tarefa'&&typeof abrirTarefa==='function')abrirTarefa(selected.id);
      else if(selected.type==='evento'&&typeof abrirEvento==='function')abrirEvento(selected.id);
    }
    else if(act==='event'){const type=b.dataset.type,id=b.dataset.id;
      const stored=rows(type==='tarefa'?'tarefas':'eventos').some(e=>String(e.id)===id);
      if(stored&&wide()&&['tarefa','evento'].includes(type)){
        selected={type,id};render();$('sc191-detail-title')?.focus({preventScroll:true});return;
      }
      if(type==='tarefa'&&typeof abrirTarefa==='function')abrirTarefa(id);
      else if(type==='evento'&&id&&typeof abrirEvento==='function'){
        const rec=rows('eventos').find(e=>String(e.id)===id);
        if(rec)openEventSummary(rec,model());else abrirEvento(id);
      }
      else if(type==='rotina'&&typeof abrirRotina==='function'){
        const occurrence=actualAgenda(day).find(x=>x.tipo===type&&x.id===id);
        if(occurrence)abrirRotina(occurrence.ri,occurrence.dia,occurrence.origemRotina);
      }
      else openDay('dia');
    }
  });
  document.addEventListener('pointerdown',e=>{if(e.target.closest?.('#'+key))recentInput=Date.now();},{capture:true,passive:true});
  // Não troca o conteúdo embaixo do dedo, de um controle focado ou de um diálogo aberto.
  window.setInterval(()=>{
    if(document.hidden||!followsToday||timeStamp()===clockStamp||Date.now()-recentInput<1500||
       $(key)?.contains(document.activeElement)||$('modal')&&!$('modal').classList.contains('hidden'))return;
    render();
  },12000);
  window.matchMedia?.('(min-width: 960px)').addEventListener?.('change',()=>{if(!wide()&&selected){selected=null;render();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
  window.addEventListener('online',()=>render());
  window.addEventListener('offline',()=>render());
  window.addEventListener('sc166:conta-limpa',()=>{const node=$(key);if(node)delete node.dataset.depthDay;day=currentDay();followsToday=true;calendars.clear();clockWindow=null;filter='all';expandedTasks=false;selected=null;selectedHabit='';render();});
  render();
}
function changeView(value){
  if(!viewOptions.includes(value)||format===value)return;
  format=value;clockWindow=null;selected=null;
  try{localStorage.setItem(viewKey,value);}catch(_){}
  render();$('sc193-view')?.focus({preventScroll:true});
}
function asideFilter(k){return document.querySelector('#sc183-sidebar [data-sc126-organize="'+k+'"]');}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
window.SC190Dashboard={render,model,openDay,getDay:()=>day,version:'2026-12-05c'};
})();
