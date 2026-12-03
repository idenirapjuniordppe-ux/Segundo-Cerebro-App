/* Ações contextuais nas telas existentes. */
(function(){
'use strict';
const get=(table,id)=>obter(table,id);
const open=t=>!!t.id&&sc155Lifecycle(t)==='open';
const btn=(label,method,...args)=>'<button type="button" class="btn btn-s" onclick="'+C('SCContexto.'+method,...args)+'">'+h(label)+'</button>';
const close='<button type="button" class="btn btn-s" onclick="fecharModal()">Fechar</button>';
const card=(title,content)=>'<section class="sc-reg-card"><strong>'+h(title)+'</strong>'+content+'</section>';
const line=text=>'<p class="subt">'+h(text)+'</p>';
const date=day=>dataBonita(day);
const money=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
const normalize=text=>scNormalizarTexto(text);
const task=id=>get('tarefas',id);
const dependents=id=>D.tarefas.filter(t=>{
 if(!open(t))return false;
 const blocked=SC145.blocked(t);
 return blocked.length===1&&blocked[0]===String(id);
});
function project(id){
 const candidates=ordenarTarefas(D.tarefas.filter(t=>String(t.projeto)===String(id)&&open(t)&&!SC145.blocked(t).length));
 const t=candidates.find(x=>dependents(x.id).length);
 if(!t)return '';
 const unlocked=dependents(t.id), linked=String(t.notas||'').match(/\[nota:([^\]]+)\]/)?.[1];
 return card(t.titulo,line('Libera: '+unlocked.map(x=>x.titulo).join(' · '))+btn('Abrir tarefa','openTask',t.id)+
  (linked&&get('notas',linked).id?btn('Abrir nota','openNote',linked):''));
}
function openTask(id){SC126.detail('tarefas',id);}
function openNote(id){fecharModal();SC138Notes.open(id);}
function reschedule(id){SC154.open(id);}
function next(){
 const today=hojeISO();
 if(!SC167.calendarFresh(today))return '';
 const gap=SC148.gapRanges(today)[0];
 if(!gap||gap.a>new Date().getHours()*60+new Date().getMinutes()+10)return '';
 const waiting=lista(D.config.sc_auto_retornos,[]);
 const candidates=ordenarTarefas(D.tarefas.filter(t=>open(t)&&!t.hora&&(!t.data||t.data<=today)&&
  !SC170.afterDeadline(t,today)&&!SC145.blocked(t).length&&!SC170.groupedIds(D,today).has(String(t.id))&&
  !waiting.some(r=>r.id===t.id)&&duration(t)>=5&&duration(t)<=gap.b-gap.a));
 const t=candidates.find(x=>dependents(x.id).length)||candidates[0];
 if(!t)return '';
 const unlocked=dependents(t.id);
 return card('Próxima ação',line(t.titulo+' · '+duration(t)+' min de '+(gap.b-gap.a)+' min livres')+
  (unlocked.length?line('Libera: '+unlocked[0].titulo):SC170.deadline(t)?line('Prazo: '+date(SC170.deadline(t))):'')+
  btn('Abrir tarefa','openTask',t.id));
}
function duration(t){return window.SCRegistros?.estimate(t)?.minutes||Number(t.duracao)||0;}
function goal(id){
 const g=get('metas',id),today=hojeISO();
 if(!g.id||!sc120Date_(g.prazo)||g.prazo<today)return '';
 const linked=D.tarefas.filter(t=>String(t.meta_id)===String(id)&&open(t));
 if(!linked.length)return '';
 return card('Ritmo até '+date(g.prazo),line(linked.length+' tarefa(s) vinculada(s) em aberto')+btn('Rever plano','goalPlan',id));
}
async function goalPlan(id){
 const g=get('metas',id),today=hojeISO(),generation=sc166Geracao;
 if(!g.id||!sc120Date_(g.prazo)||g.prazo<today)return;
 const end=g.prazo<somaDias(today,6)?g.prazo:somaDias(today,6);
 abrirModal('Plano da meta','<p id="sc-context-goal">Conferindo a Agenda…</p>',close);
 const marker=el('sc-context-goal');
 if(D.config.google_agenda==='Sim')await SC167.calendar(today,end,true);
 if(generation!==sc166Geracao||el('modal').classList.contains('hidden')||marker!==el('sc-context-goal'))return;
 const days=[];
 for(let day=today;day<=end;day=somaDias(day,1))days.push(day);
 const linked=D.tarefas.filter(t=>String(t.meta_id)===String(id)&&open(t));
 const windows=days.flatMap(day=>SC167.calendarFresh(day)?SC148.gapRanges(day).map(gap=>({day,...gap})):[]);
 const eligible=linked.filter(t=>!t.hora&&!SC145.blocked(t).length);
 const min=Math.min(...eligible.map(duration).filter(n=>n>0));
 const viable=windows.filter(w=>w.b-w.a>=min);
 abrirModal('Plano da meta',line(linked.length+' tarefa(s) em aberto até '+date(g.prazo))+
  line(Number.isFinite(min)?viable.length+' janela(s) compatível(is) nesta semana com a menor duração informada.':'Informe a duração nas tarefas para comparar com a Agenda.')+
  linked.map(t=>'<p>'+btn(t.titulo,'openTask',t.id)+'</p>').join(''),close);
}
function history(key){
 try{return JSON.parse(D.config[key]||'{}')||{};}catch(_){return {};}
}
const habitKey=id=>'sc_habito_ocorrencia_'+id;
function habit(id){
 const hb=get('habitos',id);if(!hb.id)return '';
 const rows=Object.entries(history(habitKey(id))).filter(([,v])=>v==='curta'||v==='pausa');
 const statuses=window.SC120?.habitOccurrenceRecords?.(id)||D.registros.filter(r=>String(r.habito_id)===String(id)).map(r=>({day:r.data,status:'realizado'}));
 const labels={realizado:'Completa',nao_realizado:'Não realizado',curta:'Curta',pausa:'Pausa'};
 return '<details class="sc-reg-card"><summary>Ocorrências do hábito</summary>'+
  (hb.ativo==='Não'?'':btn('Registrar sessão curta','habitSet',id,'curta')+btn('Registrar pausa planejada','habitSet',id,'pausa')+
  (statuses.some(({day,status})=>day===hojeISO()&&['nao_realizado','curta','pausa'].includes(status))||rows.some(([day])=>day===hojeISO())?btn('Remover registro de hoje','habitSet',id,''):''))+
  statuses.slice(0,14).map(({day,status})=>line(date(day)+' · '+labels[status])).join('')+'</details>';
}
function habitSet(id,kind){
 const hb=get('habitos',id),day=hojeISO();
 if(!hb.id||hb.ativo==='Não'||!['curta','pausa',''].includes(kind))return;
 if(habitoFeito(id,day)){toast('Hoje já tem uma prática completa. Reabra a prática antes de alterar.',true);return;}
 const key=habitKey(id),items=history(key),dados={};
 if(kind)items[day]=kind;else delete items[day];
 dados[key]=JSON.stringify(items);
 const missKey=window.SC120?.habitDayKey?.(id,day);
 if(missKey&&D.config[missKey]==='1')dados[missKey]='';
 if(salvarConfig(dados))abrirHabito(id);
}
function habitCompleted(id,day){
 const key=habitKey(id),items=history(key),dados={};
 if(Object.hasOwn(items,day)){delete items[day];dados[key]=JSON.stringify(items);}
 const missKey=window.SC120?.habitDayKey?.(id,day);
 if(missKey&&D.config[missKey]==='1')dados[missKey]='';
 if(Object.keys(dados).length)salvarConfig(dados);
}
function routine(id,day){
 const r=rotinaDe(id);if(!r)return '';
 const ex=(rotExc()[day]||{})[rotChave(r)]||{};
 return line(ex.skip?'Pausa planejada':ex.scContextShort?'Sessão curta · 5 min':ex.feito?'Completa':'')+
  btn('Sessão curta · 5 min','routineShort',id,day);
}
function routineShort(id,day){
 const r=rotinaDe(id),start=(r&&(rotExc()[day]||{})[rotChave(r)]?.inicio)||r?.inicio;
 if(!r||!sc120Date_(day)||!/^\d\d:\d\d$/.test(start)||minutos(start)+5>=1440)return;
 const key=rotChave(r),ex=(rotExc()[day]||{})[key]||{};
 if(ex.feito){toast('Reabra a ocorrência antes de alterar a duração.',true);return;}
 if(r.flexivel&&!ex.inicio){toast('Confirme um horário livre para esta rotina primeiro.',true);return;}
 if(gravarRotExc(day,key,rotinaComDetalhe({...ex,skip:0,feito:0,inicio:start,fim:hhmm(minutos(start)+5),scContextShort:true}))){
  fecharModal();toast('Sessão curta reservada para '+date(day)+'.');
 }
}
function projection(){
 const account=SC146.account(),today=hojeISO(),end=somaDias(today,13);
 if(!account||account.invalid)return null;
 const pending=D.financas.filter(x=>x.status==='pendente'&&String(x.data)<=end);
 if(pending.some(x=>!SC146.valid(x)))return null;
 const deltas=new Map();
 for(const x of pending){
  const day=x.data<today?today:x.data;
  deltas.set(day,(deltas.get(day)||0)+(x.tipo==='receita'?1:-1)*Number(x.valor_centavos));
 }
 let balance=account.balance;
 const points=[];
 for(let day=today;day<=end;day=somaDias(day,1)){
  balance+=deltas.get(day)||0;
  if(!Number.isSafeInteger(balance))return null;
  points.push({day,balance});
 }
 return {points,pending,lowest:points.reduce((a,b)=>b.balance<a.balance?b:a)};
}
function finance(){
 const p=projection();
 return !p||!p.pending.length?'':card('Saldo previsto · 14 dias',line('Menor saldo: '+money(p.lowest.balance)+' · '+date(p.lowest.day))+btn('Ver lançamentos','financeDetail'));
}
function financeDetail(){
 const p=projection();if(!p)return;
 abrirModal('Saldo previsto',line('Menor saldo: '+money(p.lowest.balance)+' · '+date(p.lowest.day))+
  line('Contas vencidas entram na projeção de hoje.')+
  p.pending.slice().sort((a,b)=>a.data.localeCompare(b.data)).map(x=>line(date(x.data)+' · '+x.descricao+' · '+(x.tipo==='receita'?'+':'−')+money(Number(x.valor_centavos)))).join(''),close);
}
function matches(cmd,table,id){
 return cmd.tabela===table&&([...(cmd.itens||[]).map(x=>x.id),...(cmd.ids||[])].some(x=>String(x)===String(id)))||
  cmd.tipo==='UPSERT_LOTE'&&(cmd.dados?.[table]||[]).some(x=>String(x.id)===String(id));
}
function syncInfo(id){
 let dead=[];
 try{if(sc166Escopo)dead=lista(localStorage.getItem(sc166QuarentenaKey()),[]);}catch(_){}
 const failed=Array.isArray(dead)?dead.filter(c=>matches(c,'tarefas',id)):[];
 const queued=fila.filter(c=>matches(c,'tarefas',id));
 const status=failed.length?'Aguardando conferência':queued.length?'Salva no aparelho · aguardando Google':
  scContextConfirmedTasks.has(String(id))?'Confirmada pelo Google':'Confirmação do Google indisponível';
 return {status,failed,queued};
}
function syncLabel(id){const info=syncInfo(id);return info.failed.length||info.queued.length?info.status:'';}
function sync(id){
 const info=syncInfo(id);
 return btn(info.status,'syncDetail',id);
}
function syncDetail(id){
 const t=task(id),info=syncInfo(id);
 if(!t.id)return;
 abrirModal('Sincronização da tarefa',line(t.titulo)+line(info.status)+
  (info.failed.length?line(info.failed.at(-1).erroQuarentena||'Confira a seção de recuperação em Ajustes.'):'')+
  (info.queued.length&&ultimoErroFila?line(ultimoErroFila):''),close+
  (info.queued.length?'<button type="button" class="btn btn-s" onclick="retentarFila()">Tentar enviar</button>':'')+
  (info.failed.length?'<button type="button" class="btn btn-s" onclick="fecharModal();irPara(\'config\')">Abrir ajustes</button>':''));
}
let activeProject='',proposal=null;
function captureProject(){return activeProject;}
function context(id){activeProject=String(id||'');}
function capture(text){
 const match=normalize(text).match(/^(?:passa|passe|mude|muda|reagende|reprograme) (?:a |o )?(.+?) (?:para|pra) (?:a )?(.+)$/);
 if(!match)return '';
 const weekdays=['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
 const weekday=weekdays.indexOf(match[2].replace(/ feira$/,''));
 const today=hojeISO(),offset=weekday>=0?(weekday-deISO(today).getDay()+7)%7||7:match[2]==='amanha'?1:match[2]==='hoje'?0:null;
 if(offset===null)return '';
 const day=somaDias(today,offset),term=match[1].replace(/\brevisao\b/g,'revis').replace(/\b(dos?|das?|de)\b/g,' ').split(/\s+/).filter(Boolean);
 const projectId=vistaAtual==='organizar'?activeProject:'';
 const candidates=D.tarefas.filter(t=>open(t)&&(!projectId||String(t.projeto)===projectId)&&term.every(word=>normalize(t.titulo).includes(word)));
 if(!candidates.length)return '';
 proposal={day,generation:sc166Geracao,items:new Map(candidates.map(t=>[String(t.id),JSON.stringify(t)]))};
 const p=get('projetos',projectId);
 abrirModal(candidates.length>1?'Qual tarefa?':'Confirmar reprogramação',
  '<div id="sc-context-capture">'+line((p.id?p.nome+' · ':'')+date(day))+candidates.map(t=>'<p>'+btn(t.titulo,'confirmCapture',t.id)+'</p>').join('')+'</div>',close);
 return 'Confira a tarefa antes de mudar a data.';
}
function confirmCapture(id){
 const t=task(id),p=proposal;
 if(!p||!el('sc-context-capture')||el('modal').classList.contains('hidden')||p.generation!==sc166Geracao||p.items.get(String(id))!==JSON.stringify(t))return;
 if(SC170.afterDeadline(t,p.day)){toast('A data proposta ultrapassa o prazo final.',true);return;}
 if(t.hora){proposal=null;SC154.open(id,p.day);return;}
 if(salvar('tarefas',{id,data:p.day,...(ehTop3(t)&&t.data!==p.day?{top3:''}:{})})){
  proposal=null;fecharModal();toast('Tarefa reprogramada para '+date(p.day)+'.');
 }
}
window.addEventListener('sc166:conta-limpa',()=>{activeProject='';proposal=null;});
window.SCContexto={project,openTask,openNote,reschedule,next,goal,goalPlan,habit,habitSet,habitCompleted,routine,routineShort,finance,financeDetail,sync,syncLabel,syncDetail,context,captureProject,capture,confirmCapture};
})();
