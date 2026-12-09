(function(){
'use strict';
const K=window.SC197;if(!K)return;
const $=id=>document.getElementById(id),today=()=>hojeISO();
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const n=(x,max=2)=>x===null||x===undefined?'—':Number(x).toLocaleString('pt-BR',{maximumFractionDigits:max});
const formValue=x=>x===null||x===undefined?'':String(x).replace('.',',');
const date=(x,short=false)=>x.slice(8)+'/'+x.slice(5,7)+(short?'':'/'+x.slice(0,4));
const pace=x=>{if(x==null)return '—';const s=Math.round(x*60);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' min/km';};
const button=(label,action,id='',primary=false)=>'<button type="button" class="btn '+(primary?'btn-p':'')+'" data-sc197="'+action+'" data-id="'+e(id)+'">'+e(label)+'</button>';
const card=(title,content,cls='')=>'<section class="sc197-card '+cls+'"><h2>'+e(title)+'</h2>'+content+'</section>';
const label=(s,input)=>'<label>'+e(s)+input+'</label>';
const input=(k,v='',attr='')=>'<input id="'+k+'" class="input" value="'+e(v)+'" '+attr+'>';
const empty=s=>'<p class="sc197-note">'+e(s)+'</p>';
const pair=(title,subtitle,value='',side='')=>'<div class="sc197-row"><div><strong>'+e(title)+'</strong><small>'+e(subtitle)+'</small></div><div>'+e(value)+side+'</div></div>';
const current=()=>K.decode(D?.config||{},today());
let view='recent',selected='',metric='',query='',period='all',scope='',draft=null,formNr=0,notice='';
function scoped(){const s=String(window.sc166Escopo||'');if(s!==scope){scope=s;view='recent';selected='';metric='';query='';period='all';draft=null;notice='';}return s;}
function repaint(){window.SC126?.refresh();}
function checkNotice(model){
 const isMine=x=>Object.keys(x?.dados||{}).some(k=>k.startsWith(K.prefix)||k.startsWith('sc198_evt_'));
 const pending=(typeof fila!=='undefined'?fila:[]).filter(isMine);
 let review=[];try{const k=typeof sc166QuarentenaKey==='function'?sc166QuarentenaKey():'';if(k){const q=JSON.parse(localStorage.getItem(k)||'[]');if(Array.isArray(q))review=q.filter(isMine);}}catch(_){}
 return (pending.length?'<p class="sc197-notice" role="status">'+pending.length+' alteração(ões) salvas neste aparelho, ainda sem confirmação do servidor.</p>':'')+
 (review.length?'<p class="sc197-notice" role="status">Há uma alteração de treino aguardando conferência em Ajustes.</p>':'')+
 (model.conflicts.length?'<p class="sc197-notice" role="status">Há edições concorrentes no histórico de treino. Mantive uma versão por sessão, sem duplicar os resultados.</p>':'');
}
function renderSession(s){
 const lifts=s.items.filter(x=>x.type==='strength').length,cardio=s.items.length-lifts;
 const descr=[date(s.date),lifts?lifts+' força':'',cardio?cardio+' cardio':'',s.minutes==null?'':n(s.minutes)+' min'].filter(Boolean).join(' · ');
 return pair(s.title,descr,'',button(s.archived?'Ver arquivado':'Abrir','details',s.id));
}
function recent(m){
 const stats=K.stats(m.sessions,today()),active=m.sessions.filter(x=>!x.archived);
 const max=Math.max(1,...stats.blocks.map(x=>x.count));
 return card('Sua frequência','<div class="sc197-kpis"><div><span>Em 7 dias</span><b>'+stats.last7+'</b></div><div><span>Em 28 dias</span><b>'+stats.last28+'</b></div><div><span>Minutos em 28 dias</span><b>'+n(stats.minutes,1)+'</b></div></div>'+
 (stats.last28?'<div class="sc197-weeks" aria-label="Quatro períodos de sete dias">'+stats.blocks.map(b=>'<div title="'+e(date(b.from)+' a '+date(b.end))+'"><i style="height:'+Math.max(2,Math.round(b.count/max*34))+'px"></i><strong>'+b.count+'</strong><small>'+date(b.end,true)+'</small></div>').join('')+'</div>':'')+
 empty('Os minutos somam apenas sessões com duração preenchida.'),'sc197-hero')+
 card('Últimos treinos',active.length?active.slice(0,4).map(renderSession).join('')+button('Ver histórico','tab','history'):empty('Nenhum treino registrado. Adicione exercícios de força ou cardio à primeira sessão.'));
}
function history(m){
 const opts=[['all','Todas as datas'],['28','Últimos 28 dias'],['90','Últimos 90 dias'],['archived','Arquivados']];
 const list=m.sessions.filter(x=>(period==='archived'?x.archived:!x.archived)&&(!['28','90'].includes(period)||x.date>=K.add(today(),1-Number(period)))&&
 (!query||K.norm([x.title,x.notes,...x.items.flatMap(e=>[e.name,e.note])].join(' ')).includes(K.norm(query))));
 return card('Histórico','<form id="sc197-search">'+label('Período','<select id="sc197-period" class="input">'+opts.map(([k,v])=>'<option value="'+k+'" '+(period===k?'selected':'')+'>'+v+'</option>').join('')+'</select>')+
 label('Buscar treino ou exercício',input('sc197-query',query,'type="search" maxlength="90"'))+'<button type="submit" class="btn">Filtrar</button></form>'+
 (list.length?list.slice(0,75).map(renderSession).join('')+(list.length>75?empty('Mostrando os 75 mais recentes. Use o filtro para encontrar registros anteriores.'):''):empty('Nenhum treino nesse filtro.')));
}
const metricLabels={top:'Carga máxima',volume:'Volume',reps:'Repetições',km:'Distância',minutes:'Tempo',pace:'Ritmo'};
function statusValue(value,key){
 if(key==='pace')return pace(value);
 if(value==null)return '—';
 return n(value,2)+(key==='top'?' kg':key==='volume'?' kg × rep.':key==='km'?' km':key==='minutes'?' min':'');
}
function measured(p,key){
 if(p[key+'Unknown'])return 'Sem contagem exata';
 const range=p[key+'Range'];
 if(range)return n(range[0],2)+'–'+n(range[1],2)+(key==='volume'?' kg × rep.':' rep.');
 return statusValue(p[key],key);
}
function bars(points,key){
 const p=points.slice(0,6).reverse(),values=p.map(x=>x[key]).filter(x=>x!=null),max=Math.max(1,...values);
 if(!values.length)return empty(p.some(x=>x[key+'Unknown'])?'Séries com Max ficam sem contagem exata de repetições ou volume correspondente.':p.some(x=>x[key+'Range'])?'As faixas aparecem como intervalos, sem barras de valor exato.':'Nenhum valor informado para esta medida.');
 return '<ol class="sc197-bars" aria-label="Medições por treino">'+p.map(x=>'<li><span>'+date(x.date,true)+'</span><div aria-hidden="true"><i style="width:'+(x[key]==null?0:Math.min(100,Math.max(0,x[key]/max*100))).toFixed(1)+'%"></i></div><strong>'+e(measured(x,key))+'</strong></li>').join('')+'</ol>';
}
function evolution(m){
 const tracks=K.tracks(m.sessions);
 if(!tracks.length)return card('Evolução por exercício',empty('O primeiro treino cria o histórico. Registre o mesmo exercício de novo para comparar sessões.'));
 let t=tracks.find(t=>t.id===selected)||tracks[0];selected=t.id;
 const metrics=t.type==='strength'?['top','volume','reps']:['km','minutes','pace'];
 if(!metrics.includes(metric))metric=metrics[0];
 const a=t.points[0],b=t.points[1],known=a[metric]!=null&&b?.[metric]!=null,delta=known?a[metric]-b[metric]:null;
 const picks=label('Exercício','<select id="sc197-exercise" class="input">'+tracks.map(x=>'<option value="'+e(x.id)+'" '+(selected===x.id?'selected':'')+'>'+e(x.name)+(x.type==='cardio'?' · Cardio':' · Força')+'</option>').join('')+'</select>')+
 label('Medida','<select id="sc197-metric" class="input">'+metrics.map(k=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+metricLabels[k]+'</option>').join('')+'</select>');
 return card('Evolução por exercício','<div class="sc197-fields">'+picks+'</div><div class="sc197-kpis"><div><span>Último · '+date(a.date,true)+'</span><b>'+e(measured(a,metric))+'</b></div>'+
 (b?'<div><span>Anterior · '+date(b.date,true)+'</span><b>'+e(measured(b,metric))+'</b></div>':'')+'</div>'+
 (delta!=null?empty(metric==='pace'?'Diferença de ritmo: '+(delta===0?'sem mudança':(delta>0?'+':'−')+pace(Math.abs(delta)))+'.':'Diferença: '+(delta>0?'+':'')+statusValue(delta,metric)+'.'):empty(b?(a[metric+'Range']||b[metric+'Range']?'A faixa fica como intervalo, sem calcular uma diferença exata.':'Uma das sessões não tem essa medida exata.'):'Compare quando houver uma segunda sessão deste exercício.'))+bars(t.points,metric)+
 empty(t.type==='strength'?'Só séries de trabalho entram nestas medidas. Volume soma repetições × carga externa; séries sem carga entram apenas na contagem.':'O ritmo só é calculado quando tempo e distância foram informados.'),'sc197-hero')+
 card('Sessões com este exercício',t.points.slice(0,12).map(x=>pair(x.title,date(x.date),measured(x,metric),button('Abrir','details',x.id))).join(''));
}
function html(){
 scoped();const m=current(),active=m.sessions.filter(s=>!s.archived),plus=window.SC198UI,plusNav=plus?.nav()||'',plusPane=plus?.pane();
 return '<section class="sc197" aria-label="Treino"><header class="sc197-header"><div><small>ORGANIZAR</small><h1>Treino</h1></div>'+button('Registrar treino','new','',true)+'</header>'+
 '<nav aria-label="Áreas de Treino">'+[['recent','Resumo'],['history','Histórico'],['evolution','Evolução']].map(([k,v])=>'<button type="button" class="btn" data-sc197="tab" data-id="'+k+'"'+(!plusPane&&view===k?' aria-current="page"':'')+'>'+v+'</button>').join('')+'</nav>'+
 plusNav+checkNotice(m)+(plusPane||((view==='recent'?plus?.entry()||'':'')+(view==='history'?history(m):view==='evolution'?evolution(m):recent(m))))+
 (!plusPane&&view==='recent'&&active.length?button('Usar o último como modelo','copy',active[0].id):'')+'</section>';
}
function get(id){return current().sessions.find(s=>s.id===id);}
function modal(title,body,footer){
 abrirModal(title,'<div class="sc197-edit">'+body+'<p id="sc197-error" role="alert"></p></div>',footer);
}
function describe(s){
 const rows=s.items.map(x=>(x.type==='strength'?pair(x.name,'Força',K.seriesBlocks(x.sets).map(y=>y.qty+' '+(y.qty===1?'série':'séries')+' × '+K.repsLabel(y.reps)+(y.kg===''?'':' × '+n(y.kg)+' kg')).join(' · ')):pair(x.name,'Cardio',[n(x.minutes)+' min',x.km!=null?n(x.km,3)+' km':'',x.km?pace(x.minutes/x.km):''].filter(Boolean).join(' · ')))+(x.note?'<p class="sc197-exercise-note">'+e(x.note)+'</p>':''));
 return '<p>'+e([date(s.date),s.minutes!=null?n(s.minutes)+' min':'',s.effort!=null?'Esforço '+s.effort+'/10':'',s.archived?'Arquivado':''].filter(Boolean).join(' · '))+'</p>'+rows.join('')+(s.notes?'<p class="sc197-snippet">'+e(s.notes)+'</p>':'');
}
function details(id){
 const s=get(id);if(!s)return;
 modal(s.title,describe(s)+(!s.archived?button('Usar como modelo','copy',id):''),
 (s.archived?button('Restaurar treino','restore',id,true):button('Arquivar','archive',id)+button('Editar treino','edit',id,true)));
}
function error(msg){const p=$('sc197-error');if(p)p.textContent=msg;else toast(msg,true);}
function E197Tag(tag){return tag==='warmup'?'Aquecimento':tag==='drop'?'Série com redução':'Trabalho';}
function blocksHTML(blocks,group){
 return blocks.map((s,i)=>'<div class="sc197-set sc197-block"><div class="sc197-block-fields">'+
 label('Séries','<input class="input" inputmode="text" maxlength="5" data-sc197-field="qty" aria-label="Séries do bloco '+(i+1)+' do exercício '+group+'" value="'+e(s.qty??1)+'">')+
 label('Repetições','<input class="input" inputmode="text" maxlength="14" placeholder="6-8 ou Max" data-sc197-field="reps" aria-label="Repetições do bloco '+(i+1)+' do exercício '+group+'" value="'+e(s.reps??'')+'">')+
 label('Peso (kg)','<input class="input" inputmode="decimal" maxlength="8" data-sc197-field="kg" aria-label="Peso do bloco '+(i+1)+' do exercício '+group+'" value="'+e(formValue(s.kg))+'">')+'</div>'+
 '<input type="hidden" data-sc197-field="tag" value="'+e(s.tag||'')+'">'+
 ((s.tag&&s.tag!=='work')?'<small>'+E197Tag(s.tag)+'</small>':'')+
 (blocks.length>1||i>0?button('Remover bloco','remove-set'):'')+'</div>').join('');
}

function fields(x){
 const group=++formNr;
 return '<fieldset class="sc197-editor-item" data-group="'+group+'" data-sport198="'+e(x.sport||'')+'" data-laps198="'+e(JSON.stringify(x.laps||[]))+'"><legend>Exercício</legend>'+
 '<div class="sc197-fields">'+label('Nome do exercício','<input class="input" list="sc197-suggestions" maxlength="90" data-sc197-field="name" value="'+e(x.name||'')+'" placeholder="Ex.: Supino">')+
 label('Tipo','<select class="input" data-sc197-field="type"><option value="strength"'+(x.type==='strength'?' selected':'')+'>Força</option><option value="cardio"'+(x.type==='cardio'?' selected':'')+'>Cardio</option></select>')+'</div>'+
 '<div class="sc197-strength"'+(x.type==='cardio'?' hidden':'')+'><div class="sc197-sets">'+blocksHTML(K.seriesBlocks(x.sets?.length?x.sets:[{}]),group)+'</div>'+button('Valores diferentes? Adicionar bloco','add-set')+'</div>'+
 '<div class="sc197-cardio sc197-fields"'+(x.type!=='cardio'?' hidden':'')+'>'+
 label('Tempo (min)','<input class="input" inputmode="decimal" maxlength="8" data-sc197-field="minutes" value="'+e(formValue(x.minutes))+'">')+
 label('Distância (km), opcional','<input class="input" inputmode="decimal" maxlength="8" data-sc197-field="km" value="'+e(formValue(x.km))+'">')+'</div>'+
 '<details class="sc197-exercise-note-edit"><summary>'+(x.note?'Editar observação':'Adicionar observação')+'</summary>'+
 label('Observação do exercício','<textarea class="input" rows="2" maxlength="'+K.noteLimit+'" data-sc197-field="note" placeholder="Ex.: Ajustar a pegada">'+e(x.note)+'</textarea>')+'</details>'+
 button('Remover exercício','remove-item')+'</fieldset>';
}
function editor(id='',copy=false,mode='strength'){
 const s=id?get(id):null;if(id&&!s)return;
 const items=copy?s.items.map(x=>x.type==='strength'?{type:x.type,name:x.name,sets:x.sets.map(()=>({}))}:{type:x.type,name:x.name}):s?.items||[{type:mode,sets:[{}]}];
 draft={id:copy?'':id,base:copy?'':s?.rev||'',scope:scoped(),source:copy?null:s};
 formNr=0;const names=[...new Set(K.tracks(current().sessions).map(t=>t.name))];
 modal(s&&!copy?'Editar treino':copy?'Registrar novo treino':'Registrar treino',
 (copy?empty('Copiei os exercícios e a quantidade de séries. Preencha o que você realmente fez nesta nova sessão.'):'')+
 label('Nome do treino',input('sc197-title',s?.title,'maxlength="100" placeholder="Ex.: Pernas ou corrida"'))+
 '<div class="sc197-fields">'+label('Data',input('sc197-date',copy?today():s?.date||today(),'type="date" max="'+today()+'"'))+
 label('Duração (min), opcional',input('sc197-min',copy?'':formValue(s?.minutes),'inputmode="decimal" maxlength="8"'))+'</div>'+
 label('Percepção de esforço, opcional (1–10)',input('sc197-effort',copy?'':s?.effort,'inputmode="numeric" maxlength="2"'))+
 '<datalist id="sc197-suggestions">'+names.map(x=>'<option value="'+e(x)+'">').join('')+'</datalist>'+
 '<p class="sc197-note">Use <strong>Adicionar exercício</strong> abaixo para incluir outro movimento. Cada exercício tem suas próprias séries.</p><p id="sc197-item-count" class="sc197-note" role="status">'+items.length+' exercício(s)</p>'+
 '<div id="sc197-items">'+items.map(fields).join('')+'</div>'+
 label('Observações do treino, opcionais','<textarea id="sc197-notes" class="input" rows="2" maxlength="1500">'+e(copy?'':s?.notes)+'</textarea>'),
 button('Adicionar exercício','add-item','strength')+button('Salvar treino','save','',true));
}
function field(r,name){return r.querySelector('[data-sc197-field="'+name+'"]')?.value??'';}
function readForm(){
 const item=[...document.querySelectorAll('#sc197-items fieldset')].map(r=>({type:field(r,'type'),name:field(r,'name'),minutes:field(r,'minutes'),km:field(r,'km'),note:field(r,'note'),sport:r.dataset.sport198,laps:JSON.parse(r.dataset.laps198||'[]'),sets:field(r,'type')==='strength'?K.expandBlocks([...r.querySelectorAll('.sc197-block')].map(y=>({qty:field(y,'qty'),reps:field(y,'reps'),kg:field(y,'kg'),tag:field(y,'tag')}))):[]}));
 return K.clean({planId:draft?.source?.planId,planned:draft?.source?.planned,fingerprint:draft?.source?.fingerprint,title:$('sc197-title')?.value,date:$('sc197-date')?.value,minutes:$('sc197-min')?.value,effort:$('sc197-effort')?.value,notes:$('sc197-notes')?.value,items:item},today());
}
function saveEvent(id,base,session,archived){
 const payload=JSON.stringify({id,base,at:Date.now(),archived,session});
 if(payload.length>35000)throw Error('Este treino tem muitos dados. Divida-o em duas sessões.');
 if(!salvarConfig({[K.prefix+uuid()]:payload}))return false;
 return true;
}
function save(){
 if(!draft||draft.scope!==scoped()||!$('sc197-items'))return;
 const old=draft.id?get(draft.id):null;
 if(draft.id&&(!old||old.archived||draft.base!==old.rev))throw Error('Essa sessão mudou. Reabra o treino antes de editar.');
 const s=readForm();
 if(saveEvent(draft.id||uuid(),draft.base,s,false)){view='history';query='';period='all';draft=null;fecharModal();repaint();toast('Treino guardado neste aparelho.');}
}
function archive(id,state){
 const s=get(id);if(!s||s.archived===state)return;
 const {id:i,rev,archived,updated,...session}=s;
 if(saveEvent(i,rev,session,state)){view='history';period=state?'archived':'all';query='';fecharModal();repaint();toast(state?'Treino arquivado. Você pode restaurá-lo no Histórico.':'Treino restaurado.');}
}
function reindex(root){
 const rows=[...root.querySelectorAll('.sc197-block')];
 rows.forEach((x,i)=>{for(const [k,name] of [['qty','Séries'],['reps','Repetições'],['kg','Peso']])x.querySelector('[data-sc197-field="'+k+'"]').setAttribute('aria-label',name+' do bloco '+(i+1)+' do exercício '+root.dataset.group);
  let remove=x.querySelector('[data-sc197="remove-set"]');
  if(!remove&&rows.length>1)x.insertAdjacentHTML('beforeend',button('Remover bloco','remove-set'));
  if(remove)remove.hidden=rows.length<=1;
 });
}

function run(b){
 const k=b.dataset.sc197,id=b.dataset.id||'';
 if(k==='tab'){window.SC198UI?.resetTab();view=id;repaint();return;}
 if(k==='new')return editor();
 if(k==='details')return details(id);
 if(k==='copy')return editor(id,true);
 if(k==='edit')return editor(id);
 if(k==='archive'||k==='restore')return archive(id,k==='archive');
 if(k==='save')return save();
 const list=$('sc197-items'),item=b.closest('fieldset');
 if(k==='add-item'&&list){if(list.children.length>=40)throw Error('Limite de 40 exercícios por sessão.');list.insertAdjacentHTML('beforeend',fields({type:id,sets:[{}]}));$('sc197-item-count').textContent=list.children.length+' exercício(s)';list.lastElementChild.querySelector('input')?.focus();}
 if(k==='remove-item'&&item){if(list.children.length<=1)throw Error('Mantenha pelo menos um exercício.');item.remove();$('sc197-item-count').textContent=list.children.length+' exercício(s)';}
 if(k==='add-set'&&item){
  const sets=item.querySelector('.sc197-sets'),used=[...sets.children].reduce((n,x)=>n+(K.seriesCount(field(x,'qty'))??24),0);
  if(used>=24)throw Error('Limite de 24 séries por exercício.');
  sets.insertAdjacentHTML('beforeend',blocksHTML([{qty:1}],item.dataset.group));reindex(item);sets.lastElementChild.querySelector('[data-sc197-field="reps"]')?.focus();
 }
 if(k==='remove-set'&&item){const row=b.closest('.sc197-set');if(row.parentNode.children.length<=1)throw Error('Mantenha pelo menos um bloco.');row.remove();reindex(item);}
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-sc197]');if(!b)return;try{run(b);}catch(ex){error(ex.message||'Não consegui concluir esta ação.');}});
document.addEventListener('submit',event=>{if(event.target.id!=='sc197-search')return;event.preventDefault();query=$('sc197-query')?.value?.trim()||'';period=$('sc197-period')?.value||'all';repaint();});
document.addEventListener('change',event=>{
 const t=event.target;
 if(t.id==='sc197-exercise'){selected=t.value;metric='';repaint();$('sc197-exercise')?.focus();return;}
 if(t.id==='sc197-metric'){metric=t.value;repaint();$('sc197-metric')?.focus();return;}
 if(t.dataset.sc197Field==='type'){const item=t.closest('fieldset');item.querySelector('.sc197-strength').hidden=t.value!=='strength';item.querySelector('.sc197-cardio').hidden=t.value!=='cardio';}
});
window.SC197UI={html,count:()=>current().sessions.filter(s=>!s.archived).length};
})();
