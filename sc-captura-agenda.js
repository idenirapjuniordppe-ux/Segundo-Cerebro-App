/* Interpretação local e confirmação de encaixes da captura. */
(function(){
'use strict';
const normalize=scNormalizarTexto;
const clock=/^([01]\d|2[0-3]):[0-5]\d$/;
const weekdays=['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
const task=id=>D.tarefas.find(t=>String(t.id)===String(id));
const values=a=>Object.fromEntries(a.campos.map(f=>[f.campo,f.valor]));
const fields=o=>Object.entries(o).filter(([,v])=>v!==undefined&&v!==null).map(([campo,v])=>({campo,valor:String(v)}));
const action=(table,o,ref,alvo='',kind=alvo?'alterar':'criar')=>({acao:kind,tabela:table,alvo,ref:alvo?'':ref,campos:fields(o)});
const result=acoes=>({resposta:'',pergunta:'',acoes});
const copy=x=>JSON.parse(JSON.stringify(x));
const key=()=>sc166Escopo?'sc_captura_agenda:'+sc166Escopo:'';
const projectContext=()=>window.SCContexto?.captureProject?.()||'';
let draft=null,busy=false,version=0,lastBatch=null,unwrittenEdit=false;
const travelTimes=new Map();
function prefs(){try{return JSON.parse(D.config.sc148_prefs||'{}')||{};}catch(_){return {};}}

function dateOf(s){
 const q=normalize(s),today=hojeISO();
 if(/\bdepois de amanha\b/.test(q))return somaDias(today,2);
 if(/\bamanha\b/.test(q))return somaDias(today,1);
 if(/\bhoje\b/.test(q))return today;
 const day=weekdays.findIndex(x=>new RegExp('\\b'+x+'\\b').test(q));
 if(day>=0)return somaDias(today,(day-deISO(today).getDay()+7)%7||7);
 const iso=s.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
 if(iso)return sc120Date_(iso)?iso:'';
 const parsed=vozLocal('t: Conferir '+s,false);
 return parsed.item.dataDita&&!parsed.bloqueio?parsed.item.data:'';
}
function split(text){
 return vozSeparar(text.replace(/\.\s+(?=(?:tamb[eé]m\s+)?(?:preciso|tenho que|vou|quero|agende|marque|estudar|treino|pagar|enviar|ligar|compre|comprar)\b)/gi,'; '));
}
function explicitType(text){
 const q=normalize(text);
 if(/^(?:t:|tarefa\s*:)/i.test(text)||/^(?:crie|criar|adicione) (?:uma )?tarefa\b/.test(q))return 'tarefa';
 if(/^(?:e:|evento\s*:|compromisso\s*:)/i.test(text)||/^(?:marque|marca|agende|agendar|marcar|crie (?:um )?(?:evento|compromisso))\b/.test(q))return 'evento';
 return '';
}
function preferences(){
 try{return JSON.parse(D.config.sc_captura_preferencias||'{}')||{};}catch(_){return {};}
}
function classifier(text){
 return normalize(text).split(' ').find(w=>['treino','estudar','reuniao','consulta','academia','leitura','aula'].includes(w))||'';
}
function recognize(text,projectId=projectContext()){
 if(/^(?:nao|exclua|apague|cancele|conclua|reabra|altere|desmarque|mova|passe|passa|reagende|reprograme|desfazer)\b/.test(normalize(text)))return null;
 const parts=split(text);
 if(!parts.length||parts.length>12)return null;
 return parts.map((raw,i)=>{
  const ref='@cap'+i,q=normalize(raw);
  const idea=raw.match(/^\s*(?:guarde|anote|salve)\s+(?:uma\s+)?ideia\s+para\s+([^:]+):\s*(.+)$/i);
  if(idea){
   const found=D.projetos.filter(p=>normalize(p.nome)===normalize(idea[1]));
   const project=found.length===1?found[0]:null;
   if(!project)return null;
   const notes=SC126.related(project).notas.filter(n=>normalize(n.titulo)==='ideias '+normalize(project.nome));
   const note=notes.length===1?notes[0]:null;
   return {a:note?action('notas',{conteudo:'- '+idea[2]},ref,String(note.id),'anexar_nota'):
    action('notas',{titulo:'Ideias · '+project.nome,conteudo:'- '+idea[2],area:project.area||'',etiquetas:'#'+normalize(project.nome).replace(/ /g,'-')},ref),title:idea[2],kind:'nota'};
  }
  const text0=raw.replace(/^\s*(?:tamb[eé]m\s+)?(?:preciso(?:\s+de)?|tenho que|vou|quero)\s+/i,'');
  const deadline=text0.match(/\s+at[ée]\s+((?:dia\s+)?(?:\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|hoje|amanh[ãa]|domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?)\s*$/i);
  let due=deadline?dateOf(deadline[1]):'';
  if(deadline&&!due&&/^dia\s+\d{1,2}$/i.test(deadline[1]))due='';
  const dayNumber=text0.match(/\s+at[ée]\s+dia\s+(\d{1,2})\s*$/i);
  if(dayNumber&&!deadline){
   const today=hojeISO();
   for(let month=0;month<2&&!due;month++){
    const root=SC146.addMonths(today.slice(0,7)+'-01',month);
    const candidate=root.slice(0,8)+pad2(Number(dayNumber[1]));
    if(sc120Date_(candidate)&&candidate>=today)due=candidate;
   }
  }
  if((deadline||dayNumber)&&!due)return null;
  const text=(deadline||dayNumber)?text0.slice(0,(deadline||dayNumber).index):text0;
  const explicit=explicitType(text);
  let normalizedText=text.replace(/^\s*(?:tarefa|evento|compromisso)\s*:/i,m=>m.toLowerCase().startsWith('tarefa')?'t:':'e:');
  if(explicit==='evento')normalizedText=normalizedText.replace(/^\s*crie\s+(?:um\s+)?(?:evento|compromisso)\s+(?:de\s+)?/i,'e: ');
  const card=vozLocal(normalizedText,false),v=card.item;
  if(card.comando||!v.titulo||!['tarefa','evento','nota','projeto','meta','habito'].includes(v.tipo))return null;
  const type=explicit||preferences()[classifier(text)]||v.tipo;
  if(!explicit&&!deadline&&!dayNumber&&!v.data&&!card.pergunta&&!/^\s*(?:n\s*:|nota\s*:|projeto\s*:|meta\s*:|h[áa]bito\s*:|comprar|pagar|enviar|ligar|estudar|ler|revisar|buscar|entregar)\b/i.test(text)&&!urlDe(text))return null;
  let day=v.data||dateOf(text),start=v.inicio||'',end=v.fim||'',question=card.pergunta||'';
  const exact=text.match(/(?:^|\s)(\d{1,2})h(?:(\d{2})(?!\d))?(?=\s|$|[,.!?])/i);
  if(exact){
   const parsed=pad2(Number(exact[1]))+':'+(exact[2]||'00');
   start=clock.test(parsed)?parsed:'';
   if(start&&card.bloqueio==='inicio')question='';
   if(!start)question='Qual é o horário correto?';
  }
  if(card.bloqueio&&['nota','projeto','meta','habito'].includes(type))return null;
  const period=/\b(?:qualquer horario|sem horario fixo|horario livre)\b/.test(q);
  const range=/\b(?:a tarde|da tarde)\b/.test(q)?[720,1080]:/\b(?:a noite|da noite)\b/.test(q)?[1080,1440]:/\b(?:de manha|da manha)\b/.test(q)?[360,720]:[0,1440];
  if(period&&card.bloqueio==='inicio')question='';
  if((start||period)&&!day)question='Em qual dia?';
  if(card.bloqueio==='data'&&!day)question=card.pergunta||'Em qual dia?';
  if(day&&!sc120Date_(day))return null;
  const isTimed=['tarefa','evento'].includes(type);
  const title=String(v.titulo).trim().replace(/\s+(?:em\s+)?(?:qualquer hor[áa]rio|hor[áa]rio livre|sem hor[áa]rio fixo)(?:\s+[àa]\s+(?:tarde|noite))?\b/ig,'').trim();
  const cfg=prefs();
  const minutes=Number(v.duracao)||Number(cfg.duration)||0;
  const o={titulo:title,area:v.area||''};
  if(isTimed&&v.local)o.local=v.local;
  if(isTimed&&v.lembrete!=null)o.lembrete=v.lembrete===''?'-1':v.lembrete;
  if(type==='tarefa'){
   Object.assign(o,{data:day,hora:start,prioridade:v.prioridade||'media',duracao:minutes?String(minutes):undefined,
    notas:due?SC170.withDeadline('',due):undefined,projeto:projectId||undefined});
  }
  if(type==='evento')Object.assign(o,{data:day,inicio:start,fim:end});
  if(type==='nota'){o.conteudo=v.conteudo||text;o.etiquetas=(v.etiquetas||[]).join(',');}
  if(type==='meta')Object.assign(o,{prazo:day||due});
  if(type==='projeto'){o.nome=title;delete o.titulo;o.prazo=day||due;}
  if(type==='habito'){o.nome=title;delete o.titulo;o.dias=(v.dias||[]).join(',');}
  if(isTimed&&(start||period)&&!end&&!minutes&&!question)question='Quanto tempo devo reservar?';
  if(type==='evento'&&!start&&!period&&!question)question='Qual é o horário de início?';
  const table={tarefa:'tarefas',evento:'eventos',nota:'notas',projeto:'projetos',meta:'metas',habito:'habitos'}[type];
  return {a:action(table,o,ref),title,kind:type,day,start,end,minutes,period,range,due,question,raw,explicit:!!explicit,
   alternate:(card.opcoes||[]).filter(x=>clock.test(x))};
 });
}
function numeric(time){return clock.test(time||'')?Number(time.slice(0,2))*60+Number(time.slice(3)):null;}
function effective(c){return c.end?numeric(c.end)-numeric(c.start):Number(c.minutes);}
function times(c){
 const start=numeric(c.start),length=effective(c);
 if(start===null||!Number.isInteger(length)||length<1||length>1440)return null;
 return {start,end:start+length};
}
function dates(c){
 const span=times(c);
 return span?.end>1440?[c.day,somaDias(c.day,1)]:[c.day];
}
function durationLabel(c){
 const v=times(c);
 return v?c.start+'–'+hhmm(v.end%1440)+(v.end>=1440?' (+1 dia)':''):'';
}
function blocks(day,exclude=[]){
 return SC148.busyBlocks(day).filter(b=>!exclude.some(x=>x.id===String(b.id)&&x.kind===b.kind));
}
function matchingTask(c){return c.a.tabela==='tarefas'&&c.a.alvo?{kind:'task',id:c.a.alvo}:null;}
function tripKey(from,to){return from+'\n'+to+'\n'+modoTrajeto();}
function travelGap(c,b,span,margin){
 const loc=values(c.a).local||c.local||'',other=b.local||'';
 if(!loc||!other||normalize(loc)===normalize(other))return margin;
 const pair=span.start>=b.end?[other,loc]:[loc,other];
 return Math.max(margin,travelTimes.get(tripKey(...pair))||0);
}
function occupied(c,others,exclude=[],buffer=0){
 const span=times(c);if(!span)return [];
 const own=matchingTask(c);
 if(own)exclude=exclude.concat(own);
 if(c.a.tabela==='eventos'&&c.a.alvo)exclude=exclude.concat({kind:'event',id:c.a.alvo});
 const out=[];
 for(const day of dates(c)){
  const next=day!==c.day,s=next?0:span.start,e=next?span.end-1440:Math.min(span.end,1440);
  const related=others.filter(x=>x!==c&&dates(x).includes(day)).flatMap(x=>{
   const t=times(x);if(!t)return [];
   return [{kind:'capture',id:x.a.ref||x.a.alvo,title:x.title,local:values(x.a).local||x.local||'',start:x.day===day?t.start:0,end:x.day===day?Math.min(1440,t.end):t.end-1440}];
  });
  for(const b of blocks(day,exclude).concat(related)){
   const gap=travelGap(c,b,{start:s,end:e},buffer);
   if(s<b.end+gap&&b.start-gap<e)out.push({...b,day,margin:s>=b.end||b.start>=e,travel:gap>buffer?gap:0});
  }
 }
 return out;
}
function buffer(){const v=Number(prefs().buffer);return Number.isInteger(v)&&v>=0&&v<=60?v:15;}
function options(c,others,exclude=[]){
 const len=effective(c)||Number(c.minutes),range=c.period?c.range:[0,1440];
 if(!sc120Date_(c.day)||!Number.isInteger(len)||len<1||len>=1440||c.due&&c.day>c.due)return [];
 const delta=c.period?0:numeric(c.start)??0;
 const available=SC148.gapRanges(c.day);
 const fit=(g,earliest,latest)=>{
  for(let start=Math.ceil(Math.max(earliest,g.a,range[0])/5)*5;start+len<=Math.min(latest,g.b,range[1])&&start+len<1440;start+=5){
   const candidate={...c,start:hhmm(start),end:'',minutes:len};
   if(!occupied(candidate,others,exclude,buffer()).length)return candidate;
  }
  return null;
 };
 const after=available.map(g=>fit(g,delta,1440)).filter(Boolean);
 const before=delta?available.map(g=>fit(g,0,delta)).filter(Boolean).reverse():[];
 return after.concat(before).slice(0,3);
}
function updateTimes(c,start,minutes){
 c.start=start;c.minutes=minutes;c.end='';
 const o=values(c.a);
 if(c.a.tabela==='eventos'){
  o.inicio=start;o.fim=hhmm((numeric(start)+minutes)%1440);
 }else{ o.hora=start;o.duracao=String(minutes); }
 o.data=c.day;
 c.a={...c.a,campos:fields(o)};
}
const durationQuestion='Quanto tempo devo reservar?';
function defaultEventMinutes(start){
 const configured=Number(prefs().duration);
 const minutes=Number.isInteger(configured)&&configured>0?configured:30;
 return Math.min(minutes,start?1439-numeric(start):1439);
}
function withSuggestedDuration(c){
 if(c.a.tabela!=='eventos'||c.a.acao!=='criar'||!sc120Date_(c.day)||c.end||c.question&&c.question!==durationQuestion)return c;
 if(c.period&&!c.start){
  if(!effective(c))c.minutes=defaultEventMinutes('');
  c.question='';
 }else if(clock.test(c.start)&&!effective(c)){
  const duration=defaultEventMinutes(c.start);
  if(duration>0){
   c.question='';c.suggestedDuration=true;
   updateTimes(c,c.start,duration);
  }else c.question='Escolha um horário de início mais cedo.';
 }
 return c;
}
function finalize(c){
 if(!times(c))return;
 updateTimes(c,c.start,effective(c));
}
function validate(c){
 if(c.question)return c.question;
 if(c.due&&c.day&&c.day>c.due)return 'O horário fica depois do prazo final.';
 if(c.a.tabela==='eventos'&&times(c)?.end>=1440)return 'Escolha um horário que termine antes da meia-noite.';
 if(c.period&&!c.start)return 'Sem janela confirmada no período solicitado.';
 if(c.start&&!times(c))return c.a.tabela==='eventos'?'Confira os horários do compromisso.':'Informe o horário e a duração.';
 return '';
}
// A primeira entrada mantém o formato anterior; as demais ficam no mesmo
// registro local para que trocar de captura não descarte a revisão anterior.
const maxDrafts=12;
function draftList(){
 if(!key())return [];
 try{
  const raw=JSON.parse(localStorage.getItem(key())||'null');
  if(!raw)return [];
  return [raw,...(Array.isArray(raw.others)?raw.others:[])].filter(x=>Array.isArray(x?.cards)&&x.cards.length>0&&x.cards.length<=20)
   .map(({others,...x})=>({...x,id:x.id||'legacy'})).slice(0,maxDrafts);
 }catch(_){return [];}
}
function refreshDraftButton(list=draftList()){
 const anchor=el('captura-prev');
 if(!anchor)return;
 let b=el('sc-cap-drafts');
 if(!b&&list.length){
  b=document.createElement('button');b.id='sc-cap-drafts';b.type='button';b.className='btn btn-s mt-1 text-xs';
  b.addEventListener('click',()=>openDraft(draftList()[0]?.id));anchor.insertAdjacentElement('afterend',b);
 }
 if(!b)return;
 b.classList.toggle('hidden',!list.length);
 b.hidden=!list.length;
 b.textContent='Rascunhos ('+list.length+')';
}
function storeDrafts(list){
 if(!key())return false;
 try{
  if(list.length)localStorage.setItem(key(),JSON.stringify({...list[0],others:list.slice(1)}));
  else localStorage.removeItem(key());
 }catch(_){return false;}
 refreshDraftButton(list);
 return true;
}
function persist(){
 if(!key()||!draft)return false;
 const existing=draftList().filter(x=>x.id!==draft.id);
 if(existing.length>=maxDrafts)return false;
 const {id,text,suf,local,cards,original,unknown}=draft;
 const ok=storeDrafts([{id,text,suf,local,cards,original,unknown,at:Date.now()},...existing]);
 if(ok)unwrittenEdit=false;
 return ok;
}
function discard(){
 if(draft&&key()&&!storeDrafts(draftList().filter(x=>x.id!==draft.id)))return false;
 openOptions.clear();draft=null;unwrittenEdit=false;version++;busy=false;return true;
}
function choice(label,fn,index='',extra='',primary=false){
 return '<button type="button" class="btn btn-s'+(primary?' sc191-cap-primary':'')+'"'+(primary?' autofocus':'')+' onclick="'+C('SCCapturaAgenda.'+fn,index,extra)+'">'+h(label)+'</button>';
}
const close='<button type="button" class="btn btn-s" onclick="fecharModal()">Fechar</button>';
const openOptions=new Set();
const shell=(label,body)=>'<section class="sc-reg-card"><strong>'+h(label)+'</strong>'+body+'</section>';
function matchesAccepted(c,hits){
 return c.accepted&&c.accepted===finger(hits);
}
function finger(hits){return hits.map(b=>[b.kind,b.id,b.day,b.start,b.end,b.title,b.margin,b.travel].join('|')).sort().join('\n');}
function liveMove(c){
 const m=c.move,t=m&&task(m.id);
 return t&&SC120.snapshot('tarefas',t)===m.base&&flexible(t)?m:null;
}
function flexible(t){
 return sc155Lifecycle(t)==='open'&&/\[planner:auto\]/.test(t.notas||'')&&!/\[planner:fixo\]/.test(t.notas||'')&&
   !t.recorrencia&&!SC145.blocked(t).length&&!SC170.groupedIds(D,t.data).has(String(t.id));
}
function suggestedMove(c,others,hits){
 if(hits.length!==1||hits[0].kind!=='task')return null;
 const t=task(hits[0].id);
 if(!t||!flexible(t)||t.data!==c.day)return null;
 const id=String(t.id),existing={a:action('tarefas',{},'',id),title:t.titulo,day:t.data,start:t.hora,minutes:SC148.taskMinutes(t),due:SC170.deadline(t)};
 const ignore=[{id,kind:'task'}];
 // Search the entire day with the old placement removed and the new item treated as busy.
 const cfg=prefs(),lo=numeric(cfg.start||D.config.dia_inicio||'08:00')??480,
  hi=numeric(cfg.end||D.config.dia_fim||'20:00')??1200;
 const now=new Date(),first=Math.max(lo,t.data===hojeISO()?now.getHours()*60+now.getMinutes()+5:0);
 for(let n=Math.ceil(first/5)*5;n+existing.minutes<=hi&&n+existing.minutes<1440;n+=5){
  if(hhmm(n)===t.hora||existing.due&&existing.day>existing.due)continue;
  const candidate={...existing,start:hhmm(n)};
  if(!occupied(candidate,others.concat(c),ignore,buffer()).length)
   return {id,title:t.titulo,from:t.hora,start:candidate.start,minutes:existing.minutes,day:existing.day,base:SC120.snapshot('tarefas',t)};
 }
 return null;
}
function scheduleFields(c,i,issue){
 if(!c.question&&!c.start&&!c.period&&!(c.a.tabela==='eventos'&&c.a.acao==='criar'))return '';
 const day='<label>Dia<input class="input" type="date" id="sc-cap-day-'+i+'" value="'+h(c.edit?.day??c.day??'')+'"></label>';
 const hour='<label>Hora<input class="input" type="time" id="sc-cap-time-'+i+'" value="'+h(c.edit?.start??c.start??'')+'"></label>';
 if(c.a.tabela==='eventos'){
  const fields='<div class="sc-reg-tools">'+day+hour+'</div>';
  return issue?fields:'<details class="sc191-cap-options"'+(c.edit?' open':'')+'><summary>Editar data e hora</summary>'+fields+'</details>';
 }
 const duration='<label>Duração (min)<input class="input" type="number" inputmode="numeric" min="1" max="1440" id="sc-cap-min-'+i+'" value="'+h(c.edit?.minutes??(effective(c)||''))+'"></label>';
 if(issue&&!c.suggestedDuration)return '<div class="sc-reg-tools">'+day+hour+duration+'</div>';
 return '<div class="sc-reg-tools">'+duration+'</div><details class="sc191-cap-options"'+(c.edit?' open':'')+'><summary>Editar data e hora</summary><div class="sc-reg-tools">'+day+hour+'</div></details>';
}
function readSchedule(c,i,startOverride,apply=true){
 const d=el('sc-cap-day-'+i),t=el('sc-cap-time-'+i),m=el('sc-cap-min-'+i);
 if(!d||!t)return '';
 const event=c.a.tabela==='eventos';
 if(!event&&!m)return '';
 const day=d.value,start=startOverride??t.value,old=effective(c)||0;
 let min=event?old:Number(m.value);
 if(event&&(!c.end||c.suggestedDuration)){
  if(clock.test(start)&&(!min||c.suggestedDuration&&start!==c.start))min=defaultEventMinutes(start);
 }else if(event&&min<=0&&clock.test(start)){
  min=numeric(c.end)-numeric(start);
 }
 if(day===c.day&&start===c.start&&min===old){if(apply)delete c.edit;return '';}
 if(!sc120Date_(day))return 'Escolha uma data válida.';
 if(!clock.test(start))return 'Informe o horário de início.';
 if(!Number.isInteger(min)||min<1||min>1440)return event?'Confira os horários do compromisso.':'Informe a duração em minutos.';
 if(event&&numeric(start)+min>=1440)return 'Escolha um horário de início mais cedo.';
 if(apply){
  delete c.edit;c.day=day;c.period=false;c.question='';c.accepted='';c.move=null;c.suggestedDuration=false;
  updateTimes(c,start,min);
 }
 return '';
}
function showReviewIssue(i,message){
 const row=el('sc-cap-error-'+i);if(!row)return;
 row.textContent=message;row.hidden=!message;
 if(message){row.scrollIntoView?.({block:'nearest'});row.focus({preventScroll:true});}
}
function editedField(ev){
 const input=ev.target,m=/^sc-cap-(?:day|time|min)-(\d+)$/.exec(input?.id||'');
 if(!m||busy||!draft||!input.closest('#sc-cap-review')||el('modal')?.classList.contains('hidden'))return;
 const i=Number(m[1]),c=draft.cards[i],day=el('sc-cap-day-'+i),time=el('sc-cap-time-'+i);
 if(!c||!day||!time)return;
 c.edit={day:day.value,start:time.value,minutes:el('sc-cap-min-'+i)?.value};
 c.accepted='';c.move=null;
 const state=el('sc-cap-edited-'+i);if(state)state.hidden=false;
 if(!persist()){
  unwrittenEdit=true;
  const row=el('sc-cap-error-'+i);
  if(row){row.textContent='Não consegui guardar a edição neste aparelho. Mantenha esta revisão aberta.';row.hidden=false;}
 }
}
function openDraft(id){
 if(busy||!sc166Escopo||!id)return false;
 const stored=draftList().find(x=>x.id===id);
 if(!stored)return false;
 if(draft?.id===id){
  if(el('modal')?.classList.contains('hidden')||!el('sc-cap-review'))render();
  return true;
 }
 if(unwrittenEdit&&!persist()){
  toast('Ainda não consegui guardar a edição. Mantenha a revisão atual aberta.',true);return false;
 }
 const cards=stored.cards.map(c=>withSuggestedDuration({...c,accepted:'',move:null}));
 openOptions.clear();
 draft={...stored,cards,generation:sc166Geracao,unknown:stored.unknown===true};version++;
 // Retomar um rascunho nunca grava; a Agenda é conferida ao salvar.
 render();
 return true;
}
function render(){
 if(!draft)return;
 const body=draft.cards.map((c,i)=>{
  const issue=validate(c);
  const others=draft.cards.filter(x=>x!==c&&!x.question);
  const hits=c.edit?[]:occupied(c,others,liveMove(c)?[{id:c.move.id,kind:'task'}]:[],buffer());
  const conflict=hits.length&&!matchesAccepted(c,hits);
  const alt=conflict||(!c.start&&c.period)?options(c,others):[];
  const move=conflict?suggestedMove(c,others,hits):null;
  const shownDay=c.edit?.day??c.day,shownTime=c.edit?c.edit.start:durationLabel(c);
  let html='<p class="subt">'+h([c.operation&&({excluir:'Excluir',alterar:'Alterar',registrar_habito:'Registrar hábito',anexar_nota:'Acrescentar à nota'})[c.operation],shownDay&&dataBonita(shownDay),shownTime,c.due&&'Prazo: '+dataBonita(c.due)].filter(Boolean).join(' · '))+'</p>';
  let tools='';
  html+='<p id="sc-cap-error-'+i+'" tabindex="-1" role="alert"'+(issue?'':' hidden')+'>'+h(issue)+'</p>';
  html+=scheduleFields(c,i,issue);
  html+='<p class="subt" id="sc-cap-edited-'+i+'"'+(c.edit?'':' hidden')+'>Horário editado. A agenda será conferida ao salvar.</p>';
  if(issue&&c.alternate?.length)html+=c.alternate.map(x=>choice(x,'pickTime',i,x)).join('');
  if(conflict)html+='<div class="sc191-cap-conflict"><strong>'+h(c.start?c.start+' precisa de ajuste':'Horário em conflito')+'</strong><p role="status">'+h('Conflito: '+[...new Set(hits.map(x=>x.title+(x.travel?' · trajeto de '+x.travel+' min':x.margin?' · margem de transição':'')+' '+hhmm(x.start)+'–'+(x.end===1440?'24:00':hhmm(x.end))))].join(' · '))+'</p></div>';
  if(alt.length){
   const first=alt[0];
   html+='<div class="sc191-cap-recommend"><span>Próximo horário livre</span><strong>'+h(first.start+'–'+hhmm((numeric(first.start)+first.minutes)%1440))+'</strong></div>'+
     choice('Usar '+first.start,'pickTime',i,first.start,true);
   tools+=alt.slice(1).map(x=>choice('Usar '+x.start,'pickTime',i,x.start)).join('');
  }
  if(move)tools+='<p>'+h('Manter '+c.start+' e mover '+move.title+' de '+move.from+' para '+move.start)+'</p>'+choice('Confirmar os dois horários','moveTask',i);
  if(conflict&&c.start)tools+=choice('Manter sobreposição','allow',i);
  if(c.move)html+='<p>'+h(c.move.title+' será movida para '+c.move.start+'.')+'</p>';
  if(draft.local&&c.raw&&!c.explicit&&['tarefa','evento'].includes(c.kind)&&c.start)
   tools+=choice(c.kind==='tarefa'?'Registrar como compromisso':'Registrar como tarefa','switchKind',i);
  tools+=choice('Retirar da captura','remove',i);
  html+='<details class="sc191-cap-options" data-option="'+i+'"'+(openOptions.has(i)?' open':'')+'><summary>'+(conflict?'Ver opções':'Mais opções')+'</summary>'+tools+'</details>';
  return shell(c.title,html+(!issue&&!conflict&&!draft.unknown&&draft.cards.length>1?choice('Salvar só este','save',i):''));
 }).join('');
 const others=draftList().filter(x=>x.id!==draft.id);
 const switcher=others.length?'<details class="sc191-cap-options"><summary>Rascunhos guardados ('+others.length+')</summary><div class="sc-reg-tools">'+
   others.map(x=>choice('Retomar: '+String(x.cards[0]?.title||x.text||'Captura').slice(0,75),'openDraft',x.id)).join('')+'</div></details>':'';
 const singleEvent=draft.cards.length===1&&draft.cards[0].a.tabela==='eventos'&&draft.cards[0].a.acao==='criar';
 abrirModal('Revisar captura','<div id="sc-cap-review">'+
  (draft.unknown?'<p role="status">Google Agenda ainda não conferido. A captura fica guardada neste aparelho.</p>'+choice('Conferir novamente','retry'):'')+
  body+switcher+'</div>',close+choice(singleEvent?'Salvar compromisso':'Salvar captura','save'));
 el('sc-cap-review')?.querySelectorAll('details[data-option]').forEach(row=>row.addEventListener('toggle',()=>{const i=Number(row.dataset.option);if(row.isConnected){if(row.open)openOptions.add(i);else openOptions.delete(i);}}));
}
function active(versionAtStart,origin){return version===versionAtStart&&sc166Geracao===origin&&draft?.generation===origin;}
function checkTravel(cards){
 if(navigator.onLine===false)return Promise.resolve();
 const pairs=new Map();
 const collect=(from,to)=>{
  if(!from||!to||normalize(from)===normalize(to))return;
  const key=tripKey(from,to);
  if(!travelTimes.has(key))pairs.set(key,[from,to]);
 };
 for(const c of cards){
  const loc=values(c.a).local||c.local;
  if(!loc||!c.day)continue;
  for(const b of blocks(c.day)){collect(loc,b.local);collect(b.local,loc);}
  for(const other of cards.filter(x=>x!==c&&x.day===c.day)){const dest=values(other.a).local||other.local;collect(loc,dest);}
 }
 const generation=sc166Geracao;
 return Promise.all([...pairs].slice(0,8).map(([key,[from,to]])=>new Promise(resolve=>{
  let settled=false;
  const done=r=>{if(settled)return;settled=true;clearTimeout(timer);
   if(generation===sc166Geracao&&Number.isFinite(Number(r?.minutos))&&Number(r.minutos)>0)travelTimes.set(key,Math.ceil(Number(r.minutos)));
   resolve();};
  const timer=setTimeout(done,2500);
  try{google.script.run.withSuccessHandler(done).withFailureHandler(()=>done()).trajeto(from,to,modoTrajeto());}catch(_){done();}
 })));
}
async function verify(cards){
 const days=[...new Set(cards.filter(c=>c.day&&(c.start||c.period)).flatMap(dates))];
 if(D.config.google_agenda==='Sim'&&days.length){
  if(navigator.onLine===false)return false;
  const results=await Promise.all(days.map(day=>SC167.calendar(day,day,true)));
  if(!results.every(Boolean))return false;
 }
 await checkTravel(cards);
 return true;
}
function snapshotsFor(cards,original){
 const ctx=SC120.context(draft?.text||''),snap={};
 for(const c of ctx.registros){
  const r=D[c.tabela].find(x=>String(x.id)===c.id);
  snap[c.tabela+':'+c.id]=SC120.snapshot(c.tabela,r);
 }
 for(const c of cards){
  const id=c.a.alvo;if(!id)continue;
  const latest=D[c.a.tabela].find(x=>String(x.id)===id);
  const k=c.a.tabela+':'+id;
  if(original?.[k]&&original[k]!==SC120.snapshot(c.a.tabela,latest))throw Error('Um registro mudou. Confira novamente antes de gravar.');
 }
 // Targets filtered out by the normal context limit are inserted explicitly, with full snapshots.
 for(const a of cards.map(x=>x.a)){
  for(const [table,id] of [[a.tabela,a.alvo],['projetos',values(a).projeto]]){
   if(!id||id.startsWith('@')||ctx.registros.some(r=>r.tabela===table&&r.id===id))continue;
   const r=D[table].find(x=>String(x.id)===id);if(!r)continue;
   snap[table+':'+id]=SC120.snapshot(table,r);
   ctx.registros.push({tabela:table,id,campos:JSON.parse(snap[table+':'+id]),camposResumidos:[]});
  }
 }
 return {ctx,snap};
}
function learn(card){
 const term=classifier(card.raw||'');if(!term)return;
 const pref=preferences();pref[term]=card.kind;
 salvarConfig({sc_captura_preferencias:JSON.stringify(pref)});
}
function ack(){
 if(!lastBatch||lastBatch.generation!==sc166Geracao)return;
 const {cids,suf}=lastBatch;
 let dead=[];
 try{dead=lista(localStorage.getItem(sc166QuarentenaKey()),[]);}catch(_){}
 if(dead.some(c=>cids.includes(c.cid))){lastBatch=null;return;}
 if(fila.some(c=>cids.includes(c.cid)))return;
 const box=el('captura-prev'+suf);
 if(box?.dataset.scCaptureAck===lastBatch.token&&!el('captura'+suf)?.value.trim())
  box.textContent='Alterações confirmadas pelo Google.';
 lastBatch=null;
}
function saveMessage(message,suf){
 const box=el('captura-prev'+suf);
 if(box){box.textContent=message;box.classList.remove('hidden');if(lastBatch){lastBatch.suf=suf;box.dataset.scCaptureAck=lastBatch.token;}}
 toast(message,false,SC120.canUndo()?{rotulo:'Desfazer',fn:()=>{
  try{toast(SC120.undoLast());}catch(e){toast(e.message,true);}
 }}:null);
}
function apply(cards,remaining){
 const moves=new Map();
 for(const c of cards){
  if(!c.move)continue;
  const m=liveMove(c);if(!m||moves.has(m.id))throw Error('A tarefa flexível mudou. Revise o encaixe.');
  moves.set(m.id,m);
 }
 const moving=[...moves.values()].map(m=>({a:action('tarefas',{data:m.day,hora:m.start},'',m.id),title:m.title,day:m.day,start:m.start,minutes:m.minutes}));
 const ignore=[...moves.keys()].map(id=>({id,kind:'task'}));
 for(const c of cards.concat(moving)){
  const issue=validate(c);if(issue)throw Error(issue);
  const hits=occupied(c,cards.concat(moving,remaining),ignore,buffer());
  if(hits.length&&!matchesAccepted(c,hits))throw Error('A disponibilidade mudou ou ainda há um conflito. Confira os horários.');
  finalize(c);
 }
 const {ctx,snap}=snapshotsFor(cards.concat(moving),draft.original);
 const before=new Set(fila.map(c=>c.cid));
 const out=SC120.execute(result(moving.concat(cards).map(c=>c.a)),ctx,snap,true);
 const cids=fila.filter(c=>!before.has(c.cid)).map(c=>c.cid);
 lastBatch=cids.length?{cids,token:String(Date.now())+Math.random(),generation:sc166Geracao}:null;
 cards.filter(c=>c.learn).forEach(learn);
 return out;
}
async function save(index=''){
 if(!draft||busy)return;
 const cards=index===''?draft.cards.slice():[draft.cards[Number(index)]];
 if(!cards.length||!cards[0])return;
 const remaining=draft.cards.filter(c=>!cards.includes(c)),stamp=version,origin=draft.generation;
 // Primeiro verifica todos os campos; depois consolida as alterações do formulário.
 // Assim um erro em outro item não descarta a digitação.
 for(const c of cards){
  const i=draft.cards.indexOf(c),issue=readSchedule(c,i,undefined,false);
  showReviewIssue(i,issue);
  if(issue)return;
 }
 for(const c of cards)readSchedule(c,draft.cards.indexOf(c));
 for(const c of cards){
  const issue=validate(c);
  if(issue){showReviewIssue(draft.cards.indexOf(c),issue);persist();return;}
 }
 if(!persist()){showReviewIssue(draft.cards.indexOf(cards[0]),'Não consegui guardar a edição neste aparelho. Os campos foram mantidos.');return;}
 const fields=Array.from(el('sc-cap-review')?.querySelectorAll('input,button')||[]),footer=el('modal-rodape');
 const submit=footer&&Array.from(footer.querySelectorAll('button')).find(b=>b.getAttribute('onclick')?.includes('SCCapturaAgenda.save'));
 const controls=submit?fields.concat(submit):fields;
 const previous=submit?.textContent;
 controls.forEach(x=>x.disabled=true);
 if(submit)submit.textContent='Conferindo…';
 busy=true;
 try{
  const verified=await verify(cards);
  if(!active(stamp,origin))return;
  if(!verified){draft.unknown=true;persist();render();return;}
  const message=apply(cards,remaining),suf=draft.suf;
  if(remaining.length){draft.cards=remaining;draft.unknown=false;persist();render();}
  else if(discard()){fecharModal();}else{toast('O registro foi salvo, mas não consegui limpar o rascunho deste aparelho.',true);draft=null;version++;busy=false;fecharModal();}
  saveMessage(message,suf);
 }catch(e){if(active(stamp,origin)){render();showReviewIssue(draft.cards.indexOf(cards[0]),e.message);}}
 finally{
  controls.forEach(x=>{if(x.isConnected)x.disabled=false;});
  if(submit?.isConnected)submit.textContent=previous;
  if(active(stamp,origin))busy=false;
 }
}
async function inspect(auto){
 const stamp=version,origin=draft.generation,session=draft;
 busy=true;
 try{
  const verified=await verify(session.cards);
  if(!active(stamp,origin))return;
  session.unknown=!verified;
  if(verified){
   for(const c of session.cards){
    if(c.period&&!c.start&&!c.question){
     const best=options(c,session.cards)[0];if(best)updateTimes(c,best.start,best.minutes);
    }
   }
   const clear=session.cards.every(c=>!c.suggestedDuration&&!validate(c)&&!occupied(c,session.cards,[],buffer()).length);
   if(auto&&clear){const message=apply(session.cards,[]),suf=session.suf;discard();saveMessage(message,suf);return;}
  }
  persist();render();
 }catch(e){if(active(stamp,origin)){toast(e.message,true);persist();render();}}
 finally{if(active(stamp,origin))busy=false;}
}
function begin(cards,text,suf,local,original){
 if(busy){toast('A captura anterior ainda está sendo conferida. Sua mensagem foi mantida.');return false;}
 if(!cards?.length||cards.some(x=>!x))return false;
 if(!sc166Escopo)return false;
 if(unwrittenEdit&&!persist())throw Error('Ainda não consegui guardar a revisão atual. O novo texto foi mantido.');
 const list=draftList(),same=list.find(x=>x.text===text&&(x.suf||'')===(suf||''));
 if(same)return openDraft(same.id);
 if(list.length>=maxDrafts)throw Error('Há 12 rascunhos guardados. Retome um deles antes de iniciar outro. Seu texto foi mantido.');
 const prior=draft;
 openOptions.clear();draft={id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,10),cards:cards.map(withSuggestedDuration),text,suf,local,original,generation:sc166Geracao,unknown:false};version++;
 if(!persist()){draft=prior;throw Error('Não consegui guardar esta captura no aparelho. O texto foi mantido.');}
 if(draft.cards.some(c=>c.suggestedDuration))render();
 else inspect(local&&cards.every(c=>c.a.acao==='criar'||c.a.acao==='anexar_nota'));
 return true;
}
function local(text,suf){return begin(recognize(text),text,suf,true);}
function proposed(result,text,suf,ctx,snapshots){
 if(!result?.acoes?.length)return false;
 const actions=sc120Validate_(result,ctx).acoes;
 const cards=actions.map(a=>{
  const old=a.alvo&&D[a.tabela].find(t=>String(t.id)===a.alvo),o=Object.assign({},old||{},values(a));
  const scheduled=['tarefas','eventos'].includes(a.tabela)&&a.acao!=='excluir'&&
    (a.acao==='criar'||a.campos.some(f=>['data','hora','inicio','fim','duracao'].includes(f.campo)));
  const start=scheduled?(o.hora||o.inicio||''):'',end=scheduled?(o.fim||''):'';
  return {a,title:o.titulo||o.nome||'Registro',kind:a.tabela==='eventos'?'evento':'tarefa',day:scheduled?o.data:'',start,end,
    minutes:Number(o.duracao)||0,local:o.local||'',due:SC170.deadline(o),question:start&&!end&&!Number(o.duracao)?'Quanto tempo devo reservar?':'',
    operation:a.acao};
 });
 if(!cards.some(c=>c.start||c.operation!=='criar'))return false;
 return begin(cards,text,suf,false,snapshots);
}
function access(i){return !busy&&draft&&el('sc-cap-review')&&!el('modal').classList.contains('hidden')?draft.cards[Number(i)]:null;}
function pickTime(i,time){
 const c=access(i);if(!c||!clock.test(time))return;
 const issue=readSchedule(c,i,time);
 if(issue){showReviewIssue(i,issue);return;}
 const min=effective(c)||c.minutes;
 if(!min){showReviewIssue(i,c.a.tabela==='eventos'?'Confira os horários do compromisso.':'Informe a duração em minutos.');return;}
 c.question='';c.accepted='';c.move=null;
 updateTimes(c,time,min);persist();inspect(false);
}
function reviewEdited(c,i){
 if(!c.edit)return false;
 const issue=readSchedule(c,i);
 if(issue){showReviewIssue(i,issue);return true;}
 persist();inspect(false);return true;
}
function allow(i){
 const c=access(i);if(!c||reviewEdited(c,i))return;
 c.accepted=finger(occupied(c,draft.cards,[],buffer()));
 persist();render();
}
function moveTask(i){
 const c=access(i);if(!c||reviewEdited(c,i))return;
 const others=draft.cards.filter(x=>x!==c);
 c.move=suggestedMove(c,others,occupied(c,others,[],buffer()));c.accepted='';
 persist();render();
}
function switchKind(i){
 const c=access(i);if(!c||reviewEdited(c,i)||!c.start)return;
 const o=values(c.a);
 if(c.kind==='tarefa'&&c.due){toast('Mantenha a tarefa para preservar o prazo final.',true);return;}
 c.kind=c.kind==='tarefa'?'evento':'tarefa';
 c.a=action(c.kind==='evento'?'eventos':'tarefas',{titulo:c.title,area:o.area,data:c.day,local:o.local??c.local,lembrete:o.lembrete},c.a.ref);
 updateTimes(c,c.start,effective(c));c.learn=true;persist();render();
}
function remove(i){
 if(!access(i))return;
 if(draft.cards.length===1){
  if(discard())fecharModal();else toast('Não consegui remover o rascunho deste aparelho.',true);
  return;
 }
 const previous=draft.cards;
 draft.cards=draft.cards.filter((_,index)=>index!==Number(i));
 if(persist())render();
 else{draft.cards=previous;toast('Não consegui remover o item. O rascunho foi mantido.',true);}
}
function retry(){
 if(!draft||busy)return;
 for(let i=0;i<draft.cards.length;i++){
  const issue=readSchedule(draft.cards[i],i,undefined,false);
  if(issue){showReviewIssue(i,issue);return;}
 }
 draft.cards.forEach((c,i)=>readSchedule(c,i));
 persist();inspect(false);
}
function resume(){
 if(busy||!sc166Escopo)return;
 const list=draftList();
 refreshDraftButton(list);
 if(draft)return; // Um seletor do Android também dispara focus; não redesenhar os campos durante a edição.
 if(el('modal')?.classList.contains('hidden'))openDraft(list[0]?.id);
}
document.addEventListener('input',editedField);
document.addEventListener('change',editedField);
window.addEventListener('online',resume);
window.addEventListener('focus',resume);
window.addEventListener('storage',ev=>{if(ev.key===key())refreshDraftButton();});
window.addEventListener('sc166:conta-limpa',()=>{draft=null;unwrittenEdit=false;version++;busy=false;lastBatch=null;travelTimes.clear();refreshDraftButton([]);});
window.SCCapturaAgenda={local,proposed,recognize,pickTime,allow,moveTask,switchKind,remove,retry,resume,save,ack,openDraft};
// Em rede rápida, os dados podem estar prontos antes deste script.
function resumeReady(){if(el('carregando')?.classList.contains('hidden'))resume();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',resumeReady,{once:true});else resumeReady();
})();
