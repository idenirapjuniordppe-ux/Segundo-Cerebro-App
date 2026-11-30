(function(){
'use strict';

const prefix='sc_reg_';
const sessions='sc_sessao_';
const button=(label,method,...args)=>'<button type="button" class="btn btn-s" onclick="'+C('SCRegistros.'+method,...args)+'">'+h(label)+'</button>';
const close='<button type="button" class="btn btn-s" onclick="fecharModal()">Fechar</button>';
const note=id=>obter('notas',id);
const task=id=>obter('tarefas',id);
const plain=text=>String(text||'').trim();
const normalized=text=>scNormalizarTexto(plain(text));
const uid=()=>crypto.randomUUID();
const dateText=value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));
function read(prefix){
 return Object.entries(D.config||{}).filter(([key])=>key.startsWith(prefix)).flatMap(([key,value])=>{
  try{const row=JSON.parse(value);return row&&typeof row==='object'?[{...row,key}]:[];}catch(_){return [];}
 });
}
function entries(id){
 return read(prefix).filter(x=>x.note===String(id)&&Number.isFinite(x.at))
  .sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));
}
function blocks(content){
 let fence='';
 return String(content||'').split(/\r?\n/).flatMap(line=>{
  const marker=line.match(/^\s*(`{3,}|~{3,})/);
  if(marker){
   if(!fence)fence=marker[1];
   else if(fence[0]===marker[1][0]&&marker[1].length>=fence.length)fence='';
   return [];
  }
  return fence?[]:[line];
 });
}
function checklist(n){
 const seen=new Map();
 return blocks(n.conteudo).flatMap(line=>{
  const match=line.match(/^\s*[-*]\s*\[([ xX])\]\s*(\S.*)/);
  if(!match)return [];
  const title=match[2].trim(), occurrence=(seen.get(title)||0)+1;
  seen.set(title,occurrence);
  return [{title,item:JSON.stringify([title,occurrence]),checked:match[1]!==' '}];
 });
}
function rows(id){
 const grouped=new Map(checklist(note(id)).map(x=>[x.item,{...x,events:[]}]));
 for(const entry of entries(id)){
  if(!grouped.has(entry.item))grouped.set(entry.item,{title:entry.title,item:entry.item,events:[]});
  grouped.get(entry.item).events.push(entry);
 }
 return [...grouped.values()];
}
function state(row){
 return row.events.filter(e=>e.kind!=='providencia').at(-1)?.kind||(row.checked?'marcado':'pendente');
}
const labels={marcado:'Marcado na lista',pendente:'Pendente',atendido:'Atendimento realizado',providencia:'Providência registrada',aguardando:'Aguardando retorno',retorno:'Retorno recebido'};
const localDay=at=>new Date(at).toLocaleDateString('sv-SE');
function noteAction(id){
 return checklist(note(id)).length||entries(id).length?button('Registros da lista','list',id,'pending'):'';
}
function list(id,filter='pending'){
 const n=note(id);if(!n.id)return;
 const visible=rows(id).filter(row=>filter==='all'||(filter==='waiting'?state(row)==='aguardando':filter==='done'?['marcado','atendido','retorno'].includes(state(row)):filter==='today'?
  row.events.some(e=>e.kind==='atendido'&&localDay(e.at)===hojeISO()):state(row)==='pendente'));
 const tabs=[['pending','Pendentes'],['waiting','Aguardando'],['done','Concluídos'],['today','Atendidos hoje'],['all','Histórico']].map(([key,label])=>
  filter===key?'<strong>'+label+'</strong>':button(label,'list',id,key)).join('');
 abrirModal('Registros da lista','<p class="subt">'+h(n.titulo)+'</p><div class="sc-reg-tools">'+tabs+'</div>'+
  (visible.map(row=>'<details class="sc-reg-card"><summary>'+h(row.title)+' <small>'+h(labels[state(row)])+'</small></summary>'+
   row.events.map(e=>'<p><time>'+h(dateText(e.at))+'</time> · '+h(labels[e.kind])+(e.text?' · '+h(e.text):'')+'</p>').join('')+
   button('Registrar ação','form',id,row.item,filter)+'</details>').join('')||'<p>Nenhum registro neste filtro.</p>'),close);
}
function form(id,item,filter){
 const row=rows(id).find(x=>x.item===item);if(!row)return;
 abrirModal('Registrar ação','<p>'+h(row.title)+'</p><label for="sc-reg-kind">Ação</label><select class="input" id="sc-reg-kind">'+
  Object.keys(labels).filter(x=>!['pendente','marcado'].includes(x)).map(key=>'<option value="'+key+'">'+labels[key]+'</option>').join('')+
  '</select><label for="sc-reg-at">Data e hora (opcional)</label><input class="input" type="datetime-local" id="sc-reg-at"><label for="sc-reg-text">Detalhe opcional</label><textarea class="input" id="sc-reg-text" maxlength="500"></textarea>',
  button('Voltar','list',id,filter)+button('Salvar registro','save',id,item,filter));
}
function save(id,item,filter){
 const row=rows(id).find(x=>x.item===item),kind=val('sc-reg-kind');
 if(!row||!Object.hasOwn(labels,kind)||['pendente','marcado'].includes(kind))return;
 const when=val('sc-reg-at'),at=when?new Date(when).getTime():Date.now();
 if(!Number.isFinite(at)||at>Date.now()){toast('Informe uma data e hora válidas, até o momento atual.',true);return;}
 const event={note:String(id),item,title:row.title,kind,text:plain(val('sc-reg-text')).slice(0,500),at};
 if(salvarConfig({[prefix+uid()]:JSON.stringify(event)}))list(id,kind==='atendido'?'today':kind==='aguardando'?'waiting':kind==='retorno'?'done':filter);
}

const stop=new Set('a o os as de da das do dos e em no na nos nas um uma com ficou foi que qual quais como onde quando eu sobre voce anotado anotei diferenca entre'.split(' '));
function search(query){
 const q=normalized(query);
 const tokens=q.split(/\W+/).filter(x=>x.length>2&&!stop.has(x));
 const today=hojeISO(),week=['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
 const named=week.findIndex(x=>new RegExp('\\b'+x+'\\b').test(q));
 const day=/\bontem\b/.test(q)?somaDias(today,-1):/\bhoje\b/.test(q)?today:
  named>=0?somaDias(today,-((deISO(today).getDay()-named+7)%7)): '';
 const pending=/\b(pendente|pendentes|retorno|retornos)\b/.test(q);
 const attendance=/\batendimentos?\b/.test(q);
 if(pending&&(attendance||day)){
  const records=D.notas.flatMap(n=>rows(n.id).filter(row=>['pendente','aguardando'].includes(state(row))&&
   (!attendance||state(row)==='aguardando'||normalized(n.titulo).includes('atendimento'))&&
   (!day||row.events.some(e=>localDay(e.at)===day))).map(row=>{
    const e=row.events.filter(x=>x.kind==='aguardando').at(-1)||row.events.at(-1);
    return {id:n.id,title:n.titulo,excerpt:e?.text||row.title,at:e?.at||0,item:row.item,score:10};
   }));
  const tasks=attendance?[]:D.tarefas.filter(t=>sc155Lifecycle(t)==='open'&&(!day||t.data===day)).map(t=>{
   const p=obter('projetos',t.projeto);
   return {id:t.id,title:t.titulo,excerpt:[t.data&&dataBonita(t.data),p.nome,String(t.notas||'').split('\n').find(x=>x.trim()&&!/^\[/.test(x))].filter(Boolean).join(' · ')||'Tarefa em aberto',table:'tarefas'};
  });
  return records.concat(tasks).slice(0,8);
 }
 if(!tokens.length)return [];
 return D.notas.flatMap(n=>{
  const lines=blocks(n.conteudo).map(plain).filter(Boolean);
  const scored=lines.map(line=>{
   const text=normalized(line),title=normalized(n.titulo);
   return {id:n.id,title:n.titulo,excerpt:line,at:0,score:tokens.every(t=>text.includes(t)||title.includes(t))?
    tokens.reduce((sum,t)=>sum+(text.includes(t)?2:0),0):0};
  }).filter(x=>x.score);
  return scored.sort((a,b)=>b.score-a.score).slice(0,1);
 }).sort((a,b)=>b.score-a.score).slice(0,8);
}
function sources(query){
 if(sc119Filtro&&!['Nota','Tarefa'].includes(sc119Filtro))return '';
 const results=search(query).filter(x=>!sc119Filtro||(x.table?'Tarefa':'Nota')===sc119Filtro);
 if(!results.length)return '';
 return '<section class="sc-reg-card"><strong>Resultados com fonte</strong>'+results.map(x=>
  '<blockquote>'+h(x.excerpt.slice(0,360))+'</blockquote><p class="subt">'+h(x.title)+(x.at?' · '+h(dateText(x.at)):'')+'</p>'+
  button(x.table?'Abrir tarefa':x.item?'Abrir registro':'Abrir trecho na nota','source',String(x.id),x.item||'',x.excerpt.slice(0,360),x.table||'')).join('<hr>')+'</section>';
}
function source(id,item,excerpt,table){
 fecharModal();
 if(table==='tarefas'){SC126.detail(table,id);return;}
 SC138Notes.open(id);
 if(el('np-document')?.querySelector('.np-reader')?.dataset.sc138Note!==id)return;
 if(item){
  list(id,'all');
  const index=rows(id).findIndex(row=>row.item===item);
  const detail=el('modal-corpo').querySelectorAll('details')[index];
  if(detail){detail.open=true;detail.scrollIntoView?.({block:'nearest'});}
  return;
 }
 const plainExcerpt=normalized(excerpt.replace(/^[#>*+\-\s]+/,'').replace(/[*_`]/g,''));
 if(!plainExcerpt)return;
 const reader=el('np-document')?.querySelector('.np-reader');
 const target=[...(reader?.children||[])].find(node=>normalized(node.textContent).includes(plainExcerpt));
 if(target){target.classList.add('sc-reg-source');target.scrollIntoView?.({block:'center'});}
}

function recordSession(t,min){
 if(!t.id||!Number.isInteger(min)||min<1||min>480)return;
 const row={id:t.id,project:t.projeto||'',title:normalized(t.titulo),minutes:min,at:Date.now()};
 salvarConfig({[sessions+uid()]:JSON.stringify(row)});
}
function estimate(t){
 if(!t.id)return null;
 let measured=read(sessions).filter(r=>r.id===t.id||(r.title&&r.title===normalized(t.titulo)&&r.project===(t.projeto||'')))
  .filter(r=>Number.isInteger(r.minutes)&&r.minutes>0&&r.minutes<=480)
  .sort((a,b)=>b.at-a.at).slice(0,7).map(r=>r.minutes).sort((a,b)=>a-b);
 if(measured.length<2){
  const completed=D.tarefas.filter(x=>sc155Lifecycle(x)==='done'&&normalized(x.titulo)===normalized(t.titulo)&&
    (x.projeto||'')===(t.projeto||'')).sort((a,b)=>String(b.concluida_em||'').localeCompare(String(a.concluida_em||'')))
    .map(x=>Number(x.tempo_feito)).filter(x=>Number.isInteger(x)&&x>=5&&x<=240).slice(0,7);
  if(completed.length<3)return null;
  measured=completed.sort((a,b)=>a-b);
 }
 const middle=measured.length>>1;
 const median=(measured[middle]+measured[Math.floor((measured.length-1)/2)])/2;
 return {median,count:measured.length,minutes:Math.min(240,Math.max(5,Math.ceil(median/5)*5))};
}
function plannerAction(t){
 return estimate(t)&&sc155Lifecycle(t)==='open'&&!t.hora?button('Planejar pelo tempo real','planner',String(t.id),t.data>=hojeISO()?t.data:hojeISO()):'';
}
function agendaAction(day){
 return button('Tempo real','agenda',day);
}
function agenda(day){
 const candidates=D.tarefas.filter(t=>sc155Lifecycle(t)==='open'&&!t.hora&&!SC170.afterDeadline(t,day)&&estimate(t));
 abrirModal('Planejar pelo tempo real',candidates.map(t=>'<p>'+button(t.titulo,'planner',t.id,day)+'</p>').join('')||
  '<p>Registre pelo menos duas sessões no modo foco de uma tarefa para receber uma estimativa.</p>',close);
}
function options(t,day,learned){
 if(!t.id||t.hora||sc155Lifecycle(t)!=='open'||SC170.afterDeadline(t,day)||SC145.blocked(t).length||
   SC170.groupedIds(D,day).has(String(t.id)))return [];
 return SC148.gapRanges(day).filter(g=>g.b-g.a>=5).map(g=>({
  start:g.a,minutes:g.b-g.a>=learned.minutes?learned.minutes:Math.min(15,g.b-g.a),partial:g.b-g.a<learned.minutes
 })).sort((a,b)=>Number(a.partial)-Number(b.partial)).slice(0,12);
}
async function planner(id,day){
 const t=task(id),learned=estimate(t),generation=sc166Geracao;
 if(!learned||!sc120Date_(day))return;
 abrirModal('Tempo real','<p id="sc-reg-planner-status">Conferindo horários disponíveis…</p>',close);
 const loading=el('sc-reg-planner-status');
 if(D.config.google_agenda==='Sim')await SC167.calendar(day,day,true);
 if(generation!==sc166Geracao||loading!==el('sc-reg-planner-status')||el('modal').classList.contains('hidden'))return;
 const current=task(id),currentEstimate=estimate(current);
 if(!currentEstimate){loading.textContent='A tarefa ou o histórico foi alterado.';return;}
 const slots=options(current,day,currentEstimate),deadline=SC170.deadline(current);
 abrirModal('Tempo real','<p><strong>'+h(current.titulo)+'</strong></p><p>Previsto: '+h(current.duracao||'—')+
  ' min · Mediana: '+currentEstimate.median+' min em '+currentEstimate.count+' registros</p>'+
  (deadline?'<p>Prazo: '+h(dataBonita(deadline))+(day>deadline?' · O dia escolhido ultrapassa o prazo.':'')+'</p>':'')+
  (slots.map(g=>'<p>'+button(hhmm(g.start)+' · '+(g.partial?'Sessão curta de ':'Reservar ')+g.minutes+' min'+(deadline?' · antes do prazo ou no dia':''),
    'reserve',id,day,g.start,g.minutes,String(g.partial))+'</p>').join('')||'<p>Sem janela confirmada para esta tarefa.</p>'),close);
}
function reserve(id,day,start,minutes,partial){
 const t=task(id),learned=estimate(t);
 if(!learned||!SC167.calendarFresh(day)||!options(t,day,learned).some(g=>g.start===Number(start)&&g.minutes===Number(minutes)&&String(g.partial)===partial)){
  toast('A disponibilidade mudou. Confira novamente.',true);return;
 }
 const time=hhmm(Number(start)),duration=String(minutes);
 if(partial==='true'){
  if(D.tarefas.some(x=>x.pai===id&&x.data===day&&x.hora===time)){toast('Esta sessão já foi reservada.');return;}
  if(!salvar('tarefas',{titulo:'Sessão curta: '+t.titulo,pai:id,projeto:t.projeto||'',area:t.area||'',data:day,hora:time,duracao:duration,status:'aberta'}))return;
 }else if(!salvar('tarefas',{id,data:day,hora:time,duracao:duration,lembrete:ajustarLembrete(day,time,lembreteValor(t.lembrete)).lembrete}))return;
 fecharModal();toast('Horário reservado.');
}
const style=document.createElement('style');
style.textContent='.sc-reg-tools{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin:.7rem 0}.sc-reg-card{border:1px solid var(--sc128-border);border-radius:12px;padding:.75rem;margin:.55rem 0;overflow-wrap:anywhere}.sc-reg-card small{margin-inline-start:.6rem}.sc-reg-card blockquote{padding:.5rem;margin:.5rem 0;border-inline-start:3px solid var(--sc11-accent)}.sc-reg-source{outline:2px solid var(--sc11-accent);scroll-margin-top:110px}';
document.head.append(style);
window.SCRegistros={estimate,noteAction,list,form,save,sources,source,recordSession,plannerAction,agendaAction,agenda,planner,reserve};
})();
