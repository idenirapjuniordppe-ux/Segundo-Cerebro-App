(function(){
'use strict';
const P=window.SC198,K=window.SC197;if(!P||!K)return;
const $=id=>document.getElementById(id),today=()=>hojeISO();
const E=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const num=(x,max=2)=>x==null?'—':Number(x).toLocaleString('pt-BR',{maximumFractionDigits:max});
const dd=x=>K.iso(x)?x.slice(8)+'/'+x.slice(5,7):'—';
const mm=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const sportLabels={corrida:'Corrida',caminhada:'Caminhada',bike:'Bike',outro:'Outro cardio'};
const tags={work:'Trabalho',warmup:'Aquecimento',drop:'Série com redução'};
const partLabels={todo:'Prevista',done:'Concluída',skip:'Pulada'};
const B=(t,a,id='',primary=false,attrs='')=>'<button type="button" class="btn '+(primary?'btn-p':'')+'" data-sc198="'+a+'" data-id="'+E(id)+'" '+attrs+'>'+E(t)+'</button>';
const card=(h,b,cls='')=>'<section class="sc197-card sc198-card '+cls+'"><h2>'+E(h)+'</h2>'+b+'</section>';
const note=v=>'<p class="sc197-note">'+E(v)+'</p>';
const row=(h,p,v='',extra='')=>'<div class="sc197-row"><div><strong>'+E(h)+'</strong><small>'+E(p)+'</small></div><div><b>'+E(v)+'</b>'+extra+'</div></div>';
const label=(t,v)=>'<label>'+E(t)+v+'</label>';
const input=(id,v='',attrs='')=>'<input class="input" id="'+id+'" value="'+E(v)+'" '+attrs+'>';
const select=(id,list,val,attrs='')=>'<select class="input" id="'+id+'" '+attrs+'>'+list.map(([k,n])=>'<option value="'+E(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+E(n)+'</option>').join('')+'</select>';
const exerciseNoteView=v=>v?'<p class="sc197-exercise-note">'+E(v)+'</p>':'';
const exerciseNoteInput=(v,attrs)=>label('Observação do exercício','<textarea class="input" rows="2" maxlength="'+K.noteLimit+'" placeholder="Ex.: Ajustar a pegada" '+attrs+'>'+E(v)+'</textarea>');
const exerciseNoteDetails=(v,attrs)=>'<details class="sc197-exercise-note-edit"><summary>'+(v?'Editar observação':'Adicionar observação')+'</summary>'+exerciseNoteInput(v,attrs)+'</details>';
const V=id=>$(id)?.value?.trim()||'';
const config=()=>D?.config||{};
const model=()=>P.state(config());
const sessions=()=>K.decode(config(),today()).sessions;
const settledPlan=(p,s)=>s.some(x=>!x.archived&&x.planId===p.id);
const storageKey=()=>scope?'sc198_draft:'+scope:'';
let current='',scope='',weekDay='',track='',reps='',lapSession='',upload=null,tplEditorId='',announce='',failing='';
function trackScope(){
 const n=String(window.sc166Escopo||'');
 if(n!==scope){scope=n;current='';weekDay='';track='';reps='';lapSession='';upload=null;announce='';failing='';tplEditorId='';}
}
function draft(){
 const key=storageKey();if(!key)return null;
 try{const x=JSON.parse(localStorage.getItem(key)||'null');if(!x||!/^[a-f0-9]{32}$/.test(x.id)||!Array.isArray(x.items)||!K.iso(x.date))return null;return x;}catch(_){return null;}
}
function put(d){
 const key=storageKey();if(!key)throw Error('Conecte a conta antes de guardar uma sessão.');
 try{if(d)localStorage.setItem(key,JSON.stringify(d));else localStorage.removeItem(key);}catch(_){throw Error('Não consegui guardar o rascunho neste aparelho. Confira o armazenamento do navegador.');}
}
function repaint(){window.SC126?.refresh();}
function msg(x){
 failing=x;const err=$('sc198-error')||$('sc198-err');if(err)err.textContent=x;else toast(x,true);
}
function show(x){announce=x;failing='';repaint();}
function modal(t,c,footer=''){
 abrirModal(t,'<div class="sc197-edit sc198-edit">'+c+'<p id="sc198-error" role="alert"></p></div>',footer);
}
function encode(e){const s=JSON.stringify(e);if(s.length>35000)throw Error('O registro ultrapassa o limite. Divida em partes menores.');return s;}
function save(kind,id,value,deleted=false){
 const prior=id?model()[kind]?.get(id):null;
 let at=Date.now();
 if(prior?.rev){try{at=Math.max(at,Number(JSON.parse(config()[prior.rev]).at)+1);}catch(_){}}
 return salvarConfig({[P.prefix+uuid()]:encode({id:id||uuid(),at,kind,deleted,value:deleted?null:P.normalize(kind,value)})});
}
function resetTab(){current='';}
function openTab(to){trackScope();current=to;repaint();}
const tabs=[['fichas','Fichas'],['live','Ao vivo'],['records','Recordes'],['week','Semana'],['data','Dados']];
function nav(){
 trackScope();
 return '<nav aria-label="Treino avançado" class="sc198-tabs">'+tabs.map(([k,n])=>B(n,'tab',k,false,current===k?'aria-current="page"':'')).join('')+'</nav>';
}
function entry(){
 trackScope();const d=draft(),st=model(),s=sessions(),next=[...st.plan.values()].filter(x=>x.status==='scheduled'&&!settledPlan(x,s)&&x.date>=today()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
 if(d)return card('Treino em andamento',note(d.template+' · rascunho guardado neste aparelho.')+B('Continuar treino','tab','live',true),'sc197-hero');
 if(next){const t=st.tpl.get(next.tpl);if(t)return card('Próximo treino',row(t.name,dd(next.date)+' · '+next.time,'Planejado')+B(next.date===today()?'Iniciar ficha':'Ver na agenda de treino',next.date===today()?'start-plan':'tab',next.date===today()?next.id:'fichas',true));}
 return '';
}
function todayHTML(day){
 if(!K.iso(day))return '';trackScope();
 const st=model(),s=sessions();const d=draft();
 const plans=[...st.plan.values()].filter(p=>p.date===day&&p.status==='scheduled'&&!settledPlan(p,s)&&st.tpl.has(p.tpl)).sort((a,b)=>a.time.localeCompare(b.time));
 if(!plans.length&&!(d&&day===today()))return '';
 return '<section class="sc198-today" aria-label="Treino na agenda">'+(d&&day===today()?B('Continuar treino · '+d.template,'open-live','',true):'')+
 plans.slice(0,3).map(p=>B(p.time+' · '+st.tpl.get(p.tpl).name,day===today()?'today-start':'today-plan',p.id)).join('')+'</section>';
}
function agendaHTML(from,to){
 if(!K.iso(from)||!K.iso(to))return '';trackScope();
 const st=model(),s=sessions();
 const rows=[...st.plan.values()].filter(p=>p.date>=from&&p.date<=to&&p.status==='scheduled'&&!settledPlan(p,s)&&st.tpl.has(p.tpl)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 return rows.length?'<div class="sc198-today sc198-in-agenda"><strong>Treinos planejados</strong>'+rows.slice(0,14).map(p=>B(dd(p.date)+' · '+p.time+' · '+st.tpl.get(p.tpl).name,p.date===today()?'today-start':'today-plan',p.id)).join('')+'</div>':'';
}
function tplList(){
 const st=model(),s=sessions();
 const p=[...st.plan.values()].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const upcoming=p.filter(x=>x.status==='scheduled'&&!settledPlan(x,s)&&st.tpl.has(x.tpl));
 const past=p.filter(x=>x.status!=='scheduled'||settledPlan(x,s));
 return card('Fichas reutilizáveis',B('Criar ficha','template','',true)+([...st.tpl.values()].length?[...st.tpl.values()].map(t=>row(t.name,t.items.length+' exercício(s)', '',
  '<div class="sc198-actions">'+B('Iniciar','start',t.id)+B('Agendar','schedule',t.id)+B('Editar','template',t.id)+'</div>')).join(''):note('Crie a sua ficha A/B/C ou um modelo de cardio. A ficha não grava séries realizadas.'))) +
 card('Agenda de treino',upcoming.length?upcoming.slice(0,35).map(z=>{
  const t=st.tpl.get(z.tpl);return row(t.name,dd(z.date)+' · '+z.time,z.date<today()?'Não iniciado':'Planejado',
   '<div class="sc198-actions">'+(z.date<=today()?B('Começar','start-plan',z.id,true):'')+B('Remarcar','reschedule',z.id)+B('Marcar não realizado','skip-plan',z.id)+'</div>');
 }).join(''):note('Agende uma ficha para ver o treino também na tela Hoje.'))+
 (past.length?card('Planejado × realizado',past.slice(-18).reverse().map(z=>{
  const x=s.find(x=>!x.archived&&x.planId===z.id),t=st.tpl.get(z.tpl);
  return row(t?.name||x?.title||'Ficha',dd(z.date)+' · '+z.time,x?'Realizado':'Não realizado',x?B('Ver comparação','compare-plan',x.id):B('Reagendar','reschedule',z.id));
 }).join('')):'');
}
function tplItem(x={}){
 return '<fieldset data-x198><legend>Exercício</legend>'+label('Nome',input('',''+(x.name||''),'data-k198="name" maxlength="90"'))+
 '<div class="sc197-fields">'+label('Tipo',select('',[['strength','Força'],['cardio','Cardio']],x.type||'strength','data-k198="type"'))+
 label('Descanso (segundos)',input('',x.rest??90,'data-k198="rest" inputmode="numeric" maxlength="3"'))+'</div>'+
 '<div class="sc198-lift sc197-fields" '+(x.type==='cardio'?'hidden':'')+'>'+
 label('Séries de trabalho',input('',x.sets??3,'data-k198="sets" inputmode="text" maxlength="5" placeholder="Ex.: 4×"'))+
 label('Repetições previstas',input('',x.reps??8,'data-k198="reps" inputmode="text" maxlength="14" placeholder="6-8 ou Max"'))+
 label('Peso previsto (kg)',input('',x.kg??'','data-k198="kg" inputmode="decimal" maxlength="8"'))+
 label('Séries de aquecimento',input('',x.warm??0,'data-k198="warm" inputmode="numeric" maxlength="1"'))+'</div>'+
 '<div class="sc198-sport" '+(x.type!=='cardio'?'hidden':'')+'>'+label('Modalidade',select('',Object.entries(sportLabels),x.sport||'outro','data-k198="sport"'))+'</div>'+
 exerciseNoteDetails(x.note,'data-k198="note"')+
 '<div class="sc198-actions">'+B('Subir','tpl-up')+B('Descer','tpl-down')+B('Remover','tpl-remove')+'</div></fieldset>';
}
function tplEdit(id,preset=null){
 const t=id?model().tpl.get(id):preset;tplEditorId=id||'';
 const heading=preset?'Revisar ficha importada':t?'Editar ficha':'Criar ficha';
 modal(heading,label('Nome da ficha',input('sc198-name',t?.name,'maxlength="90" placeholder="Ex.: Ficha A · Superior"'))+
 label('Nota da ficha (opcional)',input('sc198-notes',t?.notes,'maxlength="1000"'))+
 note(preset?'Confira e corrija os dados extraídos. Nada será salvo até você confirmar.':'Use Adicionar exercício para incluir outro movimento. Séries e cargas só entram no histórico quando forem realizadas.')+
 '<div id="sc198-tpl-items">'+(t?.items||[{}]).map(tplItem).join('')+'</div>',B('Adicionar exercício','tpl-add')+B('Salvar ficha','save-template','',true));
}
function schedule(id,entryId=''){
 const st=model(),p=st.plan.get(entryId),t=st.tpl.get(id||p?.tpl);if(!t)return;
 modal(p?'Remarcar treino':'Agendar treino',note(t.name)+label('Data',input('sc198-date',p?.date||today(),'type="date" min="'+today()+'"'))+
 label('Horário',input('sc198-time',p?.time||'18:00','type="time"'))+
 '<input id="sc198-tpl" type="hidden" value="'+t.id+'">',B(p?'Salvar nova data':'Agendar','save-plan',entryId,true));
}
function openInTrain(to){
 current=to;
 if(typeof window.SC126?.openTreino==='function')window.SC126.openTreino();else repaint();
}
function start(id,plan=''){
 const st=model(),p=st.plan.get(plan),t=st.tpl.get(id||p?.tpl);if(!t||plan&&(!p||p.status!=='scheduled'||settledPlan(p,sessions())))return;
 if(draft()){openInTrain('live');return;}
 const now=Date.now();
 put(P.makeDraft(t,{id:uuid(),plan,date:today(),time:now}));openInTrain('live');
}
function currentIndex(d){
 const focused=Number.isInteger(d.focus)?d.items[d.focus]:null;
 if(focused){const j=focused.series.findIndex(x=>x.status==='todo');if(j>=0)return [d.focus,j];}
 for(let i=0;i<d.items.length;i++){const j=d.items[i].series.findIndex(s=>s.status==='todo');if(j>=0)return [i,j];}return [-1,-1];
}
function reference(x){
 const st=model(),ss=sessions().filter(s=>!s.archived);const key=P.aliasFor(st,x.type,x.name).key;
 for(const s of ss){
  const e=s.items.filter(item=>item.type===x.type&&P.aliasFor(st,x.type,item.name).key===key);
  if(!e.length)continue;
  if(x.type==='cardio'){const z=e[0];return dateRef(s.date,num(z.minutes)+' min'+(z.km!=null?' · '+num(z.km,3)+' km':''));}
  const sets=e.flatMap(z=>z.sets.filter(p=>(p.tag||'work')==='work'));if(sets.length){const best=sets.sort((a,b)=>(b.kg??-1)-(a.kg??-1)||(K.repBounds(b.reps)?.[1]||0)-(K.repBounds(a.reps)?.[1]||0))[0];return dateRef(s.date,(best.kg==null?'':num(best.kg)+' kg × ')+K.repsLabel(best.reps));}
 }
 return '';
}
function dateRef(d,s){return row('Sessão anterior',dd(d),s);}
function fieldOnLive(labelText,key,idx,value,inputMode,locked=false){
 return label(labelText,'<input class="input" maxlength="14" value="'+E(value)+'" inputmode="'+inputMode+'" data-live198="'+key+'" data-idx198="'+idx+'" '+(locked?'disabled':'')+'>');
}
function strengthBlocks(x,i,open,jx){
 return K.seriesBlocks(x.series).map(g=>{
  const range=i+':'+g.start+':'+g.end;
  const rows=x.series.slice(g.start,g.end),todo=rows.filter(z=>z.status==='todo').length,done=rows.filter(z=>z.status==='done').length,skipped=rows.length-todo-done;
  const headline=g.qty+' '+(g.qty===1?'série':'séries')+' × '+(g.reps===''?'—':K.repsLabel(K.repetitions(g.reps)??g.reps))+' × '+(g.kg===''?'—':g.kg+' kg');
  const isCurrent=open&&jx>=g.start&&jx<g.end;
  return '<details class="sc198-series sc198-block '+(isCurrent?'sc198-current':'')+'" '+(isCurrent?'open':'')+' data-block198="'+range+'"><summary>'+E(headline)+(g.tag==='work'?'':' · '+E(tags[g.tag]||g.tag))+'</summary>'+
   '<p class="sc197-note">'+done+' de '+g.qty+' concluídas'+(skipped?' · '+skipped+' pulada(s)':'')+'</p>'+
   (todo?'<div class="sc197-block-fields">'+label('Séries',input('sc198-qty-'+i+'-'+g.start,g.qty,'inputmode="text" maxlength="5" data-live-qty198'))+
    fieldOnLive('Repetições','reps',range,g.reps,'text')+fieldOnLive('Peso (kg)','kg',range,g.kg,'decimal')+
    '</div><details class="sc198-set-options"><summary>Tipo de série</summary>'+label('Tipo',select('',Object.entries(tags),g.tag,'data-live198="tag" data-idx198="'+range+'"'))+'</details>':'')+
   '<div class="sc198-actions">'+(todo?B(todo>1?'Concluir bloco':'Concluir','finish-block',range,true)+(todo>1?B('Concluir 1 série','finish-one',range):'')+
    B('Pular 1 série','skip-one',range)+B('Aplicar quantidade','resize-block',range,false,'hidden'):'')+
    (done||skipped?B(todo?'Reabrir 1 série':'Reabrir bloco',todo?'reopen-one':'reopen-block',range):'')+'</div></details>';
 }).join('');
}
function live(){
 const d=draft();
 if(!d)return card('Treino ao vivo',note('Inicie uma ficha para registrar séries e descanso no momento do treino.')+B('Abrir fichas','tab','fichas',true));
 const [ix,jx]=currentIndex(d),done=d.items.reduce((n,x)=>n+x.series.filter(z=>z.status==='done').length,0),all=d.items.reduce((n,x)=>n+x.series.length,0);
 const cur=d.items[ix];const elapsed=Math.max(0,((d.pausedAt||Date.now())-d.started-d.pausedTotal)/1000);
 let upcoming=d.items.map((x,i)=>{
  const open=i===ix;
  const heading='<summary>'+E(x.name)+' · '+x.series.filter(y=>y.status==='done').length+'/'+x.series.length+'</summary>';
  const group=x.type==='strength'?strengthBlocks(x,i,open,jx):x.series.map((s,j)=>{
   const idx=i+':'+j,isCurrent=open&&j===jx;
   const values=s.status==='done'?' · '+s.minutes+' min'+(s.km?' · '+s.km+' km':''):'';
   return '<details class="sc198-series '+(isCurrent?'sc198-current':'')+'" '+(isCurrent?'open':'')+'><summary>'+E('Cardio · '+partLabels[s.status]+values)+'</summary>'+
    (s.laps.length?note(s.laps.length+' parcial(is)'):'')+
    '<div class="sc197-fields">'+fieldOnLive('Tempo (min)','minutes',idx,s.minutes,'decimal',s.status==='done')+fieldOnLive('Distância (km), opcional','km',idx,s.km,'decimal',s.status==='done')+'</div>'+
    '<div class="sc198-actions">'+(s.status==='done'?B('Reabrir','redo',idx):s.status==='skip'?B('Recolocar','redo',idx):B('Concluir','done',idx,true)+B('Pular','skip',idx))+
    (s.status==='done'?'':B('Parciais','live-laps',idx))+'</div></details>';
  }).join('');
  return '<details class="sc198-group" data-open198="'+i+'" '+(open?'open':'')+'>'+heading+'<div>'+reference(x)+group+
   (x.type==='strength'?'<details class="sc198-set-options"><summary>Valores diferentes? Adicionar bloco</summary><div class="sc197-batch">'+label('Quantidade de séries',input('sc198-batch-'+i,'','inputmode="text" maxlength="5" placeholder="1 ou 4×" aria-label="Quantidade de séries a adicionar"'))+B('Adicionar bloco','live-add-set',i)+'</div></details>':'')+
   exerciseNoteView(x.note)+'<div class="sc198-actions">'+B('Substituir exercício','live-replace',i)+B(x.note?'Editar observação':'Adicionar observação','live-note',i)+(i?B('Subir exercício','live-up',i):'')+(i<d.items.length-1?B('Descer exercício','live-down',i):'')+'</div></div></details>';
 }).join('');
 return card(d.template,row(d.pausedAt?'Sessão pausada':'Sessão em andamento','Rascunho permanece neste aparelho',mm(elapsed)+' min')+
 '<p class="sc197-note">'+done+' de '+all+' atividades/séries concluídas. As puladas e as em aberto não entram no histórico.</p>'+
 '<p id="sc198-err" role="alert">'+E(failing)+'</p>'+(d.notes?note('Nota da ficha: '+d.notes):'')+
 '<div class="sc198-actions">'+B('Adicionar exercício','live-exercise','',true)+B(d.pausedAt?'Retomar':'Pausar','pause')+B('Finalizar treino','finish')+B('Descartar rascunho','discard')+'</div>','sc197-hero')+
 card('Descanso','<div class="sc197-row"><div><b class="sc198-clock" id="sc198-timer" data-end="'+d.deadline+'">'+mm(d.deadline?(d.deadline-Date.now())/1000:0)+'</b><small id="sc198-timer-hint">'+(d.deadline?'Temporizador da série':'Começa ao concluir uma série com descanso definido')+'</small></div>'+
 '<div class="sc198-actions">'+B('+ 15 s','plus-rest')+B('Encerrar','stop-rest')+'</div></div>')+card(cur?'Agora: '+cur.name:'Séries revisadas',upcoming);
}
function replaceExerciseForm(index){
 const d=draft(),x=d?.items[index];if(!x)return;
 const strength=x.type==='strength';
 const suggestions=strength?['Supino com halteres','Supino máquina','Chest press','Crucifixo máquina','Flexão de braços','Remada baixa','Remada unilateral','Puxada frontal','Pulley','Desenvolvimento com halteres','Elevação lateral','Rosca direta','Rosca martelo','Tríceps na polia','Tríceps francês','Agachamento livre','Leg press','Cadeira extensora','Mesa flexora','Stiff','Elevação pélvica','Panturrilha em pé']:['Esteira','Bicicleta ergométrica','Elíptico','Caminhada','Corrida','Bike'];
 modal('Substituir exercício',note('Atual: '+x.name)+label('Novo exercício',input('sc198-replace-name','','maxlength="90" list="sc198-replace-options" placeholder="Digite ou escolha um movimento"'))+
 '<datalist id="sc198-replace-options">'+suggestions.map(v=>'<option value="'+E(v)+'"></option>').join('')+'</datalist>'+
 (strength?'<div class="sc197-fields">'+label('Repetições','<input class="input" id="sc198-replace-reps" value="'+E(x.series.find(z=>z.status==='todo')?.reps||x.reps||8)+'" maxlength="14" placeholder="6-8 ou Max">')+label('Carga (kg)','<input class="input" id="sc198-replace-kg" value="'+E(x.series.find(z=>z.status==='todo')?.kg||'')+'" inputmode="decimal" maxlength="8">')+'</div>':label('Modalidade',select('sc198-replace-sport',Object.entries(sportLabels),x.sport||'outro')))+
 label('Descanso (segundos)',input('sc198-replace-rest',x.rest??90,'inputmode="numeric" maxlength="3"'))+
 note('As séries já concluídas ou puladas permanecem vinculadas ao exercício original. As séries ainda não iniciadas passam para o substituto. Escolha um movimento equivalente e adequado à sua condição física.'),B('Confirmar substituição','live-save-replace',String(index),true));
}
function liveExercise(){
 if(!draft())return;
 modal('Adicionar exercício ao treino',label('Nome do exercício',input('sc198-live-name','','maxlength="90" placeholder="Ex.: Remada sentada"'))+
 label('Tipo',select('sc198-live-type',[['strength','Força'],['cardio','Cardio']],'strength'))+
 '<div id="sc198-live-extra-strength" class="sc197-block-fields">'+label('Séries',input('sc198-live-count','1','inputmode="text" maxlength="5" placeholder="Ex.: 4×"'))+
 label('Repetições',input('sc198-live-reps','','inputmode="text" maxlength="14" placeholder="6-8 ou Max"'))+
 label('Peso (kg)',input('sc198-live-kg','','inputmode="decimal" maxlength="8"'))+'</div>'+
 '<div id="sc198-live-extra-sport" hidden>'+label('Modalidade',select('sc198-live-sport',Object.entries(sportLabels),'outro'))+'</div>'+
 label('Descanso (segundos)',input('sc198-live-rest','90','inputmode="numeric" maxlength="3"'))+
 exerciseNoteDetails('','id="sc198-live-new-note"')+
 note('O novo exercício entra no rascunho. O que já foi registrado continua como está.'),B('Incluir exercício','live-save-exercise','',true));
}
function focusExercise(i){
 requestAnimationFrame(()=>{const g=document.querySelector('#v-organizar .sc198-group[data-open198="'+i+'"]');if(!g)return;g.open=true;g.scrollIntoView({block:'center'});});
}
function getLiveIndex(d,id){const [i,j]=String(id).split(':').map(Number);return [d.items[i],d.items[i]?.series[j]];}
function blockOperation(k,id,b){
 let d=draft();if(!d)return;
 const [i,start,end]=id.split(':').map(Number),x=d.items[i];
 if(!x||x.type!=='strength'||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>x.series.length)return;
 const value=b.closest('.sc198-block')?.querySelector('[data-live-qty198]')?.value;
 let until=end;
 if(value!=null&&K.seriesCount(value)!==end-start){
  d=P.resizeBlock(d,i,start,end,value);until=start+K.seriesCount(value);
 }
 if(k==='resize-block'){put(d);show('Quantidade do bloco atualizada.');focusExercise(i);return;}
 const item=d.items[i],all=item.series.slice(start,until),pending=all.filter(z=>z.status==='todo'),closed=all.filter(z=>z.status!=='todo');
 if(k==='finish-block'||k==='finish-one'){
  if(d.pausedAt)throw Error('Retome a sessão antes de concluir.');
  const list=k==='finish-one'?pending.slice(0,1):pending;
  if(!list.length||list.some(z=>!P.validSeries(item,z)))throw Error('Preencha as repetições e, se usar carga, o peso antes de concluir.');
  list.forEach(z=>{z.status='done';});d.deadline=item.rest?Date.now()+item.rest*1000:0;
 }else if(k==='skip-one'&&pending.length)pending[0].status='skip';
 else if(k==='reopen-one'||k==='reopen-block'){
  const list=k==='reopen-one'?closed.slice(-1):closed;
  list.forEach(z=>{z.status='todo';});d.focus=i;
 }
 put(d);show('');focusExercise(i);
}
function liveOperation(k,id){
 const d=draft();if(!d)return;
 const time=Date.now();const [x,s]=getLiveIndex(d,id);
 if(k==='done'){
  if(d.pausedAt)throw Error('Retome a sessão antes de concluir.');
  if(!x||!s||!P.validSeries(x,s))throw Error('Confira os valores da série antes de concluir.');
  s.status='done';d.deadline=x.rest?time+x.rest*1000:0;
 }else if(k==='skip'&&s)s.status='skip';
 else if(k==='redo'&&s)s.status='todo';
 else if(k==='pause'){if(d.pausedAt){d.pausedTotal+=Math.max(0,time-d.pausedAt);d.pausedAt=0;}else d.pausedAt=time;}
 else if(k==='plus-rest')d.deadline=Math.max(time,d.deadline)+15000;
 else if(k==='stop-rest')d.deadline=0;
 else if(k==='live-up'||k==='live-down'){
  const i=Number(id),j=i+(k==='live-up'?-1:1);
  if(d.items[i]&&d.items[j]){[d.items[i],d.items[j]]=[d.items[j],d.items[i]];if(d.focus===i)d.focus=j;else if(d.focus===j)d.focus=i;}
 }
 else if(k==='discard'){if(confirm('Descartar o rascunho local? Nenhuma sessão será criada.')){put(null);show('Rascunho descartado.');}return;}
 else if(k==='finish'){
  const ss=sessions();
  if(ss.some(x=>x.id===d.id)){put(null);current='';show('Este treino já estava no histórico.');return;}
  if(d.plan&&ss.some(x=>x.planId===d.plan&&!x.archived))throw Error('Esse treino planejado já foi concluído em outro aparelho.');
  const workout=P.completedDraft(d,today(),time);
  if(!confirm('Finalizar com '+P.finishCount(workout)+' série(s) ou cardio(s) concluídos? O restante não será registrado.'))return;
  if(salvarConfig({[K.prefix+d.id]:encode({id:d.id,base:'',at:time,archived:false,session:workout})})){put(null);current='';show('Treino guardado neste aparelho.');toast('Treino guardado neste aparelho.');}return;
 }
 put(d);show('');
}
function lapForm(id){
 const d=draft();if(!d)return;const [x,s]=getLiveIndex(d,id);if(!s||x.type!=='cardio')return;
 const val=(s.laps||[]).map(x=>String(x.minutes).replace('.',',')+';'+(x.km==null?'':String(x.km).replace('.',','))).join('\n');
 modal('Parciais · '+x.name,note('Uma linha por parcial: minutos; km. Exemplo 5,6;1. A distância é opcional.')+
 label('Parciais','<textarea class="input" id="sc198-lap-lines" rows="5" maxlength="3000">'+E(val)+'</textarea>'),B('Salvar parciais','save-laps',id,true));
}
function saveLaps(id){
 const d=draft();if(!d)return;const [x,s]=getLiveIndex(d,id);if(!s||x.type!=='cardio')return;
 const lines=V('sc198-lap-lines').split('\n').map(l=>l.trim()).filter(Boolean);if(lines.length>100)throw Error('Até 100 parciais por cardio.');
 const laps=lines.map(l=>{const [m,k]=l.split(';'),minutes=K.number(m,.01,1440),km=k?.trim()?K.number(k,.001,1000):null;if(l.split(';').length>2||minutes===null||k?.trim()&&km===null)throw Error('Use minutos; km, um parcial por linha.');return {minutes,km};});
 s.laps=laps;
 if(laps.length){s.minutes=String(Number(laps.reduce((a,b)=>a+b.minutes,0).toFixed(3)));s.km=laps.every(x=>x.km!=null)?String(Number(laps.reduce((a,b)=>a+b.km,0).toFixed(3))):'';}
 put(d);fecharModal();show('');
}
function records(){
 const all=P.recordList(model(),sessions());
 if(!all.length)return card('Recordes por repetições',note('Registre uma série de trabalho com carga e repetições exatas. As faixas e Max ficam no histórico, mas não entram nos recordes por repetições.')+B('Unir nomes do mesmo exercício','alias'));
 const t=all.find(x=>x.key===track)||all[0];track=t.key;const values=[...new Set(t.points.map(z=>z.reps))].sort((a,b)=>a-b);
 if(!values.includes(Number(reps)))reps=String(values.includes(8)?8:values[0]);
 const x=P.compare(t,Number(reps)),mx=Math.max(x.best||0,1);
 const bars='<ul class="sc198-bars">'+x.points.slice(0,8).map(z=>'<li><span>'+dd(z.date)+'</span><i aria-hidden="true" style="width:'+(z.kg/mx*100).toFixed(1)+'%"></i><b>'+num(z.kg)+' kg</b>'+B('Ver sessão','session-detail',z.id)+'</li>').join('')+'</ul>';
 return card('Comparar séries de trabalho','<div class="sc197-fields">'+label('Exercício',select('sc198-record',all.map(x=>[x.key,x.name]),track))+
 label('Mesmas repetições',select('sc198-reps',values.map(x=>[x,x+' rep.']),reps))+'</div>'+
 row('Recorde registrado','Sem aquecimento ou séries com redução',num(x.best)+' kg')+
 (x.last?row('Última sessão',dd(x.last.date),num(x.last.kg)+' kg × '+reps):'')+
 (x.previous?row('Sessão anterior',dd(x.previous.date),num(x.previous.kg)+' kg × '+reps):note('Registre outra sessão com as mesmas repetições para comparar.'))+
 bars+B('Unir nomes do mesmo exercício','alias'),'sc197-hero');
}
function detail(id){
 const s=sessions().find(x=>x.id===id);if(!s)return;
 const count=P.finishCount(s);
 const rows=s.items.map(x=>(x.type==='strength'?row(x.name,'Força',K.seriesBlocks(x.sets).map(z=>(z.tag==='warmup'?'Aq. ':z.tag==='drop'?'Red. ':'')+z.qty+' '+(z.qty===1?'série':'séries')+' × '+K.repsLabel(z.reps)+(z.kg===''?'':' × '+num(z.kg)+' kg')).join(' · ')):
  row(x.name,sportLabels[x.sport]||'Cardio',num(x.minutes)+' min'+(x.km==null?'':' · '+num(x.km,3)+' km')))+exerciseNoteView(x.note)).join('');
 const lapRows=s.items.filter(x=>x.type==='cardio'&&x.laps?.length).map(x=>'<h3>'+E(x.name)+' · Parciais</h3>'+x.laps.map((l,i)=>row('Parcial '+(i+1),l.km==null?'Distância não informada':num(l.km,3)+' km',mm(l.minutes*60))).join('')).join('');
 modal(s.title, note(dd(s.date)+(s.minutes==null?'':' · '+num(s.minutes)+' min'))+
 (s.planned?row('Planejado × realizado','Aquecimento, séries de trabalho e cardio quando aplicável',count>s.planned.total?count+' realizadas · '+s.planned.total+' previstas':count+' de '+s.planned.total):'')+rows+lapRows+(s.notes?note(s.notes):''));
}
function weekly(){
 const day=weekDay||today(),ss=sessions(),w=P.week(ss,day),st=model(),g=[...st.goal.values()][0];
 const target=g?.count??0;const opts=[['corrida','Corrida'],['caminhada','Caminhada'],['bike','Bike'],['outro','Outro cardio']];
 const c='<div class="sc198-week">'+w.days.map((x,i)=>'<div '+(x.count?'class="sc198-filled"':'')+'><small>'+['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]+'</small><b>'+dd(x.date)+'</b><span>'+x.count+'</span></div>').join('')+'</div>';
 const list=ss.filter(s=>!s.archived&&s.date>=w.start&&s.date<=w.end&&s.items.some(e=>e.type==='cardio'));
 return card('Semana de '+dd(w.start)+' a '+dd(w.end),'<div class="sc198-actions">'+B('Semana anterior','week-back')+B('Semana seguinte','week-next')+'</div>'+c+
 row('Sessões',target?'Meta: '+target+' por semana':'Sem meta configurada',target?w.count+' de '+target:String(w.count))+B('Configurar meta','goal'),'sc197-hero')+
 card('Cardio por modalidade',row('Total de cardio','Apenas distâncias anotadas',num(w.cardioMinutes)+' min · '+num(w.km,3)+' km')+
 opts.filter(([k])=>w.by[k].count).map(([k,t])=>row(t,w.by[k].count+' atividade(s)',num(w.by[k].minutes)+' min · '+num(w.by[k].km,3)+' km')).join('')+
 (list.length?list.map(x=>row(x.title,dd(x.date),'',B('Ver parciais','session-detail',x.id))).join(''):note('Nenhum cardio registrado nesta semana.')));
}
function download(kind){
 const ss=sessions();
 if(kind==='csv')return downloadFile('treinos.csv','text/csv;charset=utf-8',P.csv(ss));
 const records=Object.fromEntries(Object.entries(config()).filter(([k])=>k.startsWith(K.prefix)||k.startsWith(P.prefix)));
 return downloadFile('treinos-backup.json','application/json;charset=utf-8',JSON.stringify({format:'segundo-cerebro-treino',version:1,records},null,2));
}
function dataPanel(){
 return card('Levar seus dados',note('O CSV é para planilha. O JSON preserva fichas, agenda, metas, nomes vinculados e revisões. Rascunhos locais não entram no arquivo.')+
 '<div class="sc198-actions">'+B('Exportar CSV','export','csv')+B('Baixar backup JSON','export','json')+'</div>')+
 card('Importar com revisão',note('PDF para criar fichas de exercícios. TCX/GPX para atividades. JSON para restaurar registros sem sobrescrever os existentes. Os arquivos são lidos neste aparelho.')+
 B('Escolher arquivo','import','',true))+card('Conexões',note('Não é necessário conectar relógio ou conta externa para usar estas funções.'));
}
function importDialog(){
 upload=null;
 modal('Importar arquivo',label('Arquivo',input('sc198-file','','type="file" accept=".pdf,.gpx,.tcx,.json,application/pdf,application/json,application/xml"'))+
 '<div id="sc198-import-preview"></div>',B('Importar selecionados','apply-import','',true));
}
function parseBackup(data){
 if(!data||data.format!=='segundo-cerebro-treino'||data.version!==1||!data.records||Array.isArray(data.records))throw Error('Escolha um backup JSON do Treino.');
 const k=Object.entries(data.records),out={};
 if(k.length>1500)throw Error('Este backup tem mais de 1.500 eventos. Use uma cópia compatível.');
 for(const [key,v] of k){
  if(!/^sc(?:197|198)_evt_[a-f0-9]{32}$/.test(key)||typeof v!=='string'||v.length>35000)throw Error('Há registros inválidos neste backup.');
  const p=JSON.parse(v);
  if(!p||!/^[a-f0-9]{32}$/.test(p.id)||!Number.isSafeInteger(p.at))throw Error('Backup incompleto ou inválido.');
  if(key.startsWith(K.prefix)){if(typeof p.base!=='string'||p.base&&!/^sc197_evt_[a-f0-9]{32}$/.test(p.base))throw Error('Há uma revisão inválida.');K.clean(p.session,today());}
  else if(!p.deleted)P.normalize(p.kind,p.value);else if(!['tpl','plan','alias','goal'].includes(p.kind))throw Error('Tipo de registro inválido.');
  if(!Object.hasOwn(config(),key))out[key]=v;else if(config()[key]!==v)throw Error('O backup diverge de um registro existente. Nada foi sobrescrito.');
 }
 return out;
}
function filePreview(raw,name){
 const el=$('sc198-import-preview');if(!el)return;
 const apply=document.querySelector('[data-sc198="apply-import"]');if(apply)apply.hidden=false;
 if(name.toLowerCase().endsWith('.json')){
  const data=parseBackup(JSON.parse(raw));upload={kind:'json',data,scope};
  el.innerHTML=note(Object.keys(data).length+' evento(s) novos no backup. Os registros já existentes serão mantidos.');
  return;
 }
 const ls=P.fromXML(raw,new DOMParser()),prev=sessions(),seen=new Set();
 const values=ls.map((s,i)=>{
  K.clean(s,today());
  const dupe=P.duplicate(s,prev)||seen.has(s.fingerprint);seen.add(s.fingerprint);
  return {s,i,dupe};
 });
 upload={kind:'activity',values,scope};
 el.innerHTML=values.map(({s,i,dupe})=>row(s.title,dd(s.date)+' · '+num(s.minutes)+' min'+(s.items[0].km==null?'':' · '+num(s.items[0].km,3)+' km'),
  dupe?'Possível repetição':'Novo',dupe?'':label('Importar','<input id="sc198-pick-'+i+'" type="checkbox" checked>'))).join('');
}
function applyImport(){
 if(!upload||upload.scope!==scope)throw Error('Selecione um arquivo antes de importar.');
 if(upload.kind==='template')throw Error('Use “Revisar ficha PDF” para conferir os exercícios antes de salvar.');
 let rows={};
 if(upload.kind==='json'){rows=Object.fromEntries(Object.entries(upload.data).filter(([k])=>!Object.hasOwn(config(),k)));}
 else{
  const now=Date.now(),prev=sessions();
  for(const {s,i,dupe} of upload.values)if(!dupe&&$('sc198-pick-'+i)?.checked&&!P.duplicate(s,prev)){
   const id=uuid();rows[K.prefix+id]=encode({id,base:'',at:now+i,archived:false,session:K.clean(s,today())});prev.push(s);
  }
 }
 if(!Object.keys(rows).length)throw Error('Não há registros novos selecionados.');
 // Keep each durable queue command bounded. Never drop data after a partial queue write.
 const groups=[];let batch={},size=0;
 for(const [k,v] of Object.entries(rows)){if(size+v.length>65000&&Object.keys(batch).length){groups.push(batch);batch={};size=0;}batch[k]=v;size+=v.length;}if(Object.keys(batch).length)groups.push(batch);
 let n=0;for(const group of groups){if(!salvarConfig(group)){if(n)msg(n+' registro(s) já foram guardados. Reabra a revisão para tentar os restantes.');return;}n+=Object.keys(group).length;}
 upload=null;fecharModal();show(n+' registro(s) guardados neste aparelho.');
}
function pane(){
 trackScope();if(!current)return null;
 const map={fichas:tplList,live,records,week:weekly,data:dataPanel};
 const text=[announce?'<p class="sc197-notice" role="status">'+E(announce)+'</p>':'',map[current]?.()||''].join('');
 return '<div class="sc198-pane">'+text+'</div>';
}
function run(k,id,b){
 const st=model();
 if(k==='tab')return openTab(id);
 if(k==='open-live')return openInTrain('live');
 if(k==='today-start'){current='live';return start('',id);}
 if(k==='today-plan')return openInTrain('fichas');
 if(k==='template')return tplEdit(id);
 if(k==='tpl-add'){const root=$('sc198-tpl-items');if(root.children.length>=30)throw Error('Limite de 30 exercícios.');root.insertAdjacentHTML('beforeend',tplItem());root.lastElementChild.querySelector('input')?.focus();return;}
 if(k==='tpl-remove'||k==='tpl-up'||k==='tpl-down'){
  const x=b.closest('fieldset'),parent=x.parentNode;
  if(k==='tpl-remove'){if(parent.children.length<2)throw Error('Mantenha pelo menos um exercício.');x.remove();}
  if(k==='tpl-up'&&x.previousElementSibling)parent.insertBefore(x,x.previousElementSibling);
  if(k==='tpl-down'&&x.nextElementSibling)parent.insertBefore(x.nextElementSibling,x);
  return;
 }
 if(k==='save-template'){
  const rows=[...$('sc198-tpl-items').children].map(x=>Object.fromEntries([...x.querySelectorAll('[data-k198]')].map(y=>[y.dataset.k198,y.value])));
  if(save('tpl',tplEditorId,{name:V('sc198-name'),notes:V('sc198-notes'),items:rows})){fecharModal();show('Ficha guardada neste aparelho.');}return;
 }
 if(k==='schedule')return schedule(id);
 if(k==='reschedule')return schedule('',id);
 if(k==='save-plan'){
  const date=V('sc198-date'),time=V('sc198-time'),tpl=V('sc198-tpl');if(date<today()||!st.tpl.has(tpl))throw Error('Selecione hoje ou uma data futura.');
  if(save('plan',id,{date,time,tpl,status:'scheduled'})){fecharModal();show('Treino planejado. Isso não registra uma sessão realizada.');}return;
 }
 if(k==='skip-plan'){
  const p=st.plan.get(id);if(!p||settledPlan(p,sessions()))return;
  if(!confirm('Marcar só este treino planejado como não realizado?'))return;
  if(save('plan',id,{...p,status:'skipped'}))show('Agenda atualizada. Seu histórico de sessões não mudou.');return;
 }
 if(k==='start')return start(id);
 if(k==='start-plan')return start('',id);
 if(k==='live-exercise')return liveExercise();
 if(k==='live-replace')return replaceExerciseForm(Number(id));
 if(k==='live-save-replace'){
  const d=draft(),i=Number(id),x=d?.items[i];if(!x)return;
  const updated=P.replaceExercise(d,i,{name:V('sc198-replace-name'),type:x.type,reps:V('sc198-replace-reps'),kg:V('sc198-replace-kg'),sport:V('sc198-replace-sport'),rest:V('sc198-replace-rest')});
  put(updated);fecharModal();show('Exercício substituído. O registro das séries anteriores foi preservado.');focusExercise(updated.focus);return;
 }
 if(k==='live-note'){
  const d=draft(),x=d?.items[Number(id)];if(!x)return;
  return modal('Observação do exercício',note(x.name)+exerciseNoteInput(x.note,'id="sc198-live-note"'),
   B('Salvar observação','live-save-note',d.id+':'+id,true));
 }
 if(k==='live-save-note'){
  const d=draft(),[draftId,index]=id.split(':'),x=d?.items[Number(index)];
  if(!x||d.id!==draftId||!$('sc198-live-note'))return;
  const value=K.exerciseNote(V('sc198-live-note'));
  if(value)x.note=value;else delete x.note;
  put(d);fecharModal();show(value?'Observação guardada no rascunho.':'Observação removida.');focusExercise(Number(index));return;
 }
 if(k==='live-save-exercise'){
  const d=draft();if(!d)return;
  const reps=V('sc198-live-reps'),kg=V('sc198-live-kg');
  const updated=P.addExercise(d,{type:V('sc198-live-type'),name:V('sc198-live-name'),sport:V('sc198-live-sport'),sets:V('sc198-live-count'),reps:reps||1,kg,warm:0,rest:V('sc198-live-rest'),note:V('sc198-live-new-note')});
  if(updated.items.at(-1).type==='strength')updated.items.at(-1).series.forEach(z=>{z.reps=reps;z.kg=kg;});
  put(updated);fecharModal();show('Exercício incluído no treino em andamento.');focusExercise(updated.focus);return;
 }
 if(k==='live-add-set'){
  const d=draft();if(!d)return;
  const count=K.seriesCount(V('sc198-batch-'+id)||'1');
  if(count===null)throw Error('Informe de 1 a 24 séries. Ex.: 4×.');
  const updated=P.addSet(d,Number(id),count);put(updated);show(count===1?'1 série incluída neste exercício.':count+' séries incluídas neste exercício.');focusExercise(updated.focus);return;
 }
 if(k==='live-laps')return lapForm(id);
 if(k==='save-laps')return saveLaps(id);
 if(['finish-block','finish-one','skip-one','reopen-one','reopen-block','resize-block'].includes(k))return blockOperation(k,id,b);
 if(['done','skip','redo','pause','plus-rest','stop-rest','live-up','live-down','discard','finish'].includes(k))return liveOperation(k,id);
 if(k==='compare-plan'||k==='session-detail')return detail(id);
 if(k==='week-back'||k==='week-next'){weekDay=K.add(weekDay||today(),k==='week-back'?-7:7);show('');return;}
 if(k==='goal')return modal('Meta semanal',label('Sessões por semana',input('sc198-goal',[...st.goal.values()][0]?.count??0,'inputmode="numeric" maxlength="2"'))+note('Use 0 para acompanhar sem uma meta.'),B('Salvar meta','save-goal','',true));
 if(k==='save-goal'){if(save('goal',[...st.goal.keys()][0]||uuid(),{count:V('sc198-goal')})){fecharModal();show('Meta semanal atualizada.');}return;}
 if(k==='alias')return modal('Vincular nomes',note('Use apenas para corrigir ou padronizar o nome do mesmo movimento. Ex.: “Supino barra” → “Supino com barra”. Não una variações diferentes.')+
 label('Nome antigo',input('sc198-from','','maxlength="90"'))+label('Nome que deve aparecer',input('sc198-to','','maxlength="90"')),B('Vincular nomes','save-alias','',true));
 if(k==='save-alias'){
  const from=V('sc198-from'),to=V('sc198-to'),a=K.norm(from);
  if(P.aliasFor(st,'strength',to).key===a)throw Error('O vínculo faria um ciclo. Confira os nomes.');
  const existing=[...st.alias.values()].find(x=>x.type==='strength'&&x.from===a);
  if(save('alias',existing?.id||uuid(),{from,to,name:to,type:'strength'})){fecharModal();show('Os nomes foram vinculados. Os registros originais não foram regravados.');}return;
 }
 if(k==='export')return download(id);
 if(k==='import')return importDialog();
 if(k==='review-pdf'){
  const t=upload?.kind==='template'&&upload.scope===scope?upload.template:null;
  if(!t)throw Error('Selecione novamente o PDF da ficha.');
  upload=null;return tplEdit('',t);
 }
 if(k==='apply-import')return applyImport();
}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-sc198]');if(!b)return;trackScope();try{run(b.dataset.sc198,b.dataset.id||'',b);}catch(e){msg(e.message||'Não foi possível concluir a ação.');}});
document.addEventListener('input',ev=>{
 const t=ev.target;if(t.hasAttribute('data-live-qty198')){const apply=t.closest('.sc198-block')?.querySelector('[data-sc198="resize-block"]');if(apply)apply.hidden=false;return;}
 if(!t.dataset.live198)return;trackScope();const d=draft();if(!d)return;
 const [i,j,end]=String(t.dataset.idx198).split(':').map(Number),x=d.items[i];
 if(!x||!x.series[j])return;
 const field=t.dataset.live198;if(!['minutes','km','reps','kg','tag'].includes(field))return;
 if(field==='tag'&&!P.setTags.includes(t.value))return;
 const rows=Number.isInteger(end)?x.series.slice(j,end):[x.series[j]];
 rows.filter(z=>z.status==='todo').forEach(z=>{z[field]=String(t.value).slice(0,14);});
 try{put(d);const area=$('sc198-err');if(area)area.textContent='';}catch(e){msg(e.message);}
});
let pdfJsPromise=null;
function loadPdfJs(){
 if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
 if(pdfJsPromise)return pdfJsPromise;
 pdfJsPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  script.crossOrigin='anonymous';script.async=true;
  script.onload=()=>window.pdfjsLib?resolve(window.pdfjsLib):reject(new Error('O leitor PDF carregou sem inicializar.'));
  script.onerror=()=>reject(new Error('Não consegui carregar o leitor de PDF. Conecte-se à internet e tente novamente.'));
  document.head.appendChild(script);
 }).catch(e=>{pdfJsPromise=null;throw e;});
 return pdfJsPromise;
}
async function readPdfText(file){
 const pdfjs=await loadPdfJs();
 pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
 try{
  if(!doc.numPages||doc.numPages>40)throw new Error('O PDF deve ter entre 1 e 40 páginas.');
  const pages=[];
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),content=await page.getTextContent(),items=(content.items||[]).filter(x=>x.str&&x.str.trim()).map(x=>({x:x.transform?.[4]||0,y:x.transform?.[5]||0,str:x.str.trim()})).sort((a,b)=>b.y-a.y||a.x-b.x);
   const lines=[];
   for(const item of items){
    let line=lines.find(z=>Math.abs(z.y-item.y)<=2.5);
    if(!line){line={y:item.y,items:[]};lines.push(line);}
    line.items.push(item);
   }
   pages.push(lines.sort((a,b)=>b.y-a.y).map(z=>z.items.sort((a,b)=>a.x-b.x).map(x=>x.str).join(' ')).join('\n'));
  }
  return pages.join('\n');
 }finally{await doc.destroy?.();}
}
async function previewPdf(file){
 const el=$('sc198-import-preview');if(!el)return;
 const apply=document.querySelector('[data-sc198="apply-import"]');if(apply)apply.hidden=true;
 el.textContent='Lendo o PDF neste aparelho…';
 const raw=await readPdfText(file),template=P.fromPDFText(raw,file.name);
 upload={kind:'template',template,scope};
 el.innerHTML=note('Ficha identificada: '+template.items.length+' exercício(s). Confira os dados antes de salvar.')+
 template.items.map((x,i)=>row((i+1)+'. '+x.name,x.sets+' séries · '+x.reps+' repetições'+(x.kg?' · '+num(x.kg)+' kg':''))).join('')+
 '<div class="sc198-actions">'+B('Revisar ficha PDF','review-pdf','',true)+'</div>';
}
document.addEventListener('change',async ev=>{
 const t=ev.target;
 if(t.id==='sc198-live-type'){$('sc198-live-extra-strength').hidden=t.value==='cardio';$('sc198-live-extra-sport').hidden=t.value!=='cardio';}
 if(t.dataset.k198==='type'){const f=t.closest('fieldset');f.querySelector('.sc198-lift').hidden=t.value==='cardio';f.querySelector('.sc198-sport').hidden=t.value!=='cardio';}
 if(t.id==='sc198-record'||t.id==='sc198-reps'){if(t.id==='sc198-record'){track=t.value;reps='';}else reps=t.value;repaint();$(t.id)?.focus();}
 if(t.id==='sc198-file'&&t.files?.[0]){
  trackScope();const f=t.files[0],owner=scope;upload=null;
  const pdf=/\.pdf$/i.test(f.name);
  if(f.size>(pdf?12*1024*1024:1800000)){msg(pdf?'Use um PDF de até 12 MB.':'Use um arquivo de até 1,8 MB.');return;}
  try{
   if(pdf)await previewPdf(f);
   else{const raw=await f.text();if(t.isConnected&&scope===owner&&f===t.files?.[0])filePreview(raw,f.name);}
  }catch(e){const el=$('sc198-import-preview');if(el)el.textContent='';msg(e.message||'Não consegui ler este arquivo.');}
 }
});
window.setInterval(()=>{const t=$('sc198-timer');if(!t)return;const end=Number(t.dataset.end)||0,remaining=(end-Date.now())/1000;
 t.textContent=mm(end?remaining:0);if(end&&remaining<=0){const p=$('sc198-timer-hint');if(p)p.textContent='Descanso concluído';}
},500);
window.SC198UI={nav,pane,entry,resetTab,todayHTML,agendaHTML,detail};
})();
