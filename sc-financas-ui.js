(function(){
'use strict';
const K=window.SC196;
if(!K)return;
const $=id=>document.getElementById(id),d=()=>hojeISO();
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=n=>n==null?'—':(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date=s=>K.iso(s)?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'—';
const fmt=n=>n==null?'':(n/100).toFixed(2).replace('.',',');
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const table=()=>K.ledger(D?.config||{},D?.financas||[],d());
const label=(s,control)=>'<label>'+esc(s)+control+'</label>';
const text=(id,v='',attr='')=>'<input class="input" id="'+id+'" value="'+esc(v)+'" '+attr+'>';
const select=(id,opts,v)=>'<select class="input" id="'+id+'">'+opts.map(([k,n])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';
const button=(name,act,id='',primary=false)=>'<button type="button" class="btn '+(primary?'btn-p':'')+'" data-sc196="'+act+'" data-id="'+esc(id)+'"'+(act==='tab'&&id===tab?' aria-current="page"':'')+'>'+esc(name)+'</button>';
const card=(name,inside,cls='')=>'<section class="sc196-card '+cls+'"><h2>'+esc(name)+'</h2>'+inside+'</section>';
const row=(name,detail,value,action='')=>'<div class="sc196-row"><div><strong>'+esc(name)+'</strong><small>'+esc(detail)+'</small></div><div><b>'+esc(value)+'</b>'+action+'</div></div>';
const empty=s=>'<p class="sc196-note">'+esc(s)+'</p>';
const u=id=>$(id)?.value?.trim()||'';
const bad=s=>{const e=$('sc196-error');if(e)e.textContent=s;else toast(s,true);};
const op=(kind,id,value)=>({kind,id,value});
const txop=t=>op('tx',t.id,t);
const tabs=[['summary','Resumo'],['accounts','Contas e cartões'],['ledger','Lançamentos'],['plan','Planejar'],['review','Conferência'],['assist','Assistente']];
const labels={expense:'Despesa',income:'Receita',transfer:'Transferência',charge:'Compra no cartão',refund:'Estorno de cartão',payment:'Pagamento de fatura',debt:'Parcela de dívida',creditfee:'Juros ou tarifa do cartão'};
let tab='summary',mode='all',days=14,sim=0,categoryMonth='',focusCard='',sourceAccount='',query='',filter='all',staged=null,notice='',lastScope='';
function context(){const next=String(window.sc166Escopo||'');if(next!==lastScope){lastScope=next;tab='summary';mode='all';days=14;sim=0;categoryMonth='';focusCard='';sourceAccount='';query='';filter='all';staged=null;notice='';}}
function save(ops,title){
 const badOp=!ops.length||ops.length>100;
 if(badOp){bad('Escolha de 1 a 100 alterações por vez.');return false;}
 const payload=JSON.stringify({at:Date.now(),title,ops});if(payload.length>35000){bad('Este lote é grande demais. Divida-o em lotes menores.');return false;}
 const key=K.prefix+uuid();
 if(!salvarConfig({[key]:payload}))return false;
 notice='Alteração guardada. A confirmação da sincronização é exibida abaixo.';
 return true;
}
function refresh(){SC146.refresh();}
function editModal(title,body,buttonTitle,action,id=''){
 abrirModal(title,'<div class="sc196-edit">'+body+'<p id="sc196-error" role="alert" class="sc196-warn"></p></div>',action?button(buttonTitle,action,id,true):'');
}
function done(){fecharModal();refresh();}
function checkBalance(l){return K.projection(l,1).opening;}
function formatStatus(t,l){
 if(t.type==='transfer'&&t.status==='posted'){
  const linked=new Set([...l.links.values()].filter(x=>x.tx===t.id).map(x=>x.account));
  if(linked.has(t.account)&&linked.has(t.to))return 'Conferido com o extrato';
  if(linked.size)return 'Uma das contas conferida';
 }
 if(t.status==='planned')return 'Previsto';
 if(t.posted&&t.posted>l.today)return 'Data futura';
 if(t.type!=='transfer'&&[...l.links.values()].some(x=>x.tx===t.id))return 'Conferido com o extrato';
 if(['charge','refund','creditfee'].includes(t.type))return 'Na fatura';
 return t.type==='income'?'Recebido':t.type==='transfer'?'Transferido':'Pago';
}
function sync(l){
 const a=(typeof fila!=='undefined'?fila:[]).filter(x=>Object.keys(x.dados||{}).some(k=>k.startsWith(K.prefix)));
 let q=[];try{const key=typeof sc166QuarentenaKey==='function'?sc166QuarentenaKey():'';if(key)q=JSON.parse(localStorage.getItem(key)||'[]').filter(x=>Object.keys(x.dados||{}).some(k=>k.startsWith(K.prefix)));}catch(_){}
 if(q.length)return '<p class="sc196-warn" role="status">Há alterações financeiras que precisam de conferência na fila de sincronização.</p>';
 if(a.length)return '<p class="sc196-warn" role="status">'+a.length+' alteração(ões) na fila. Ainda não confirmadas pelo servidor.</p>';
 if(notice&&l.events.length)return '<p class="sc196-note" role="status">Nenhuma alteração financeira aguardando envio.</p>';
 return '';
}
function summary(l){
 const total=checkBalance(l),f=K.free(l),p=K.projection(l,14,false),next=K.obligations(l,K.dateAdd(l.today,29),true);
 return card('Saldo de hoje','<div class="sc196-money">'+money(total)+'</div>'+empty(total===null?'Informe o saldo inicial das contas. Lançamentos antigos inválidos também impedem um total confiável.':'Contas cadastradas, sem somar entradas futuras nem limite de cartão.')+button('Ver contas','tab','accounts'),'sc196-hero')+
 (f.opening===null?'':card('Saldo livre '+(f.incoming?'até '+date(f.horizon):'nos próximos 30 dias'),'<div class="sc196-money">'+money(f.free)+'</div>'+row('Compromissos até '+date(f.horizon),'Sem contar receitas ainda previstas',money(f.committed))+row('Reserva protegida','Fica fora do saldo livre',money(f.reserve))+button('Configurar reserva','reserve')+button('Ver previsão','tab','plan'),f.free<0?'sc196-alert':''))+
 (p.first?card('Atenção em '+date(p.first),empty('Sem entradas previstas, o saldo consolidado pode ficar negativo. Confira também o saldo por conta.')+button('Entender a projeção','tab','plan'),'sc196-alert'):'')+
 card('Próximos movimentos',next.length?next.slice(0,5).map(t=>row(t.name,date(t.when)+(t.when<l.today?' · vencido':''),money(t.amount))).join('')+button('Ver agenda financeira','tab','plan'):empty('Nenhuma pendência registrada para os próximos 30 dias.'));
}
function accounts(l){
 const shown=l.cards.find(x=>x.id===focusCard);
 const list=l.accounts.map(a=>row(a.name,'Base em '+date(a.start),money(K.balance(l,a)),button('Editar','account',a.id))).join('');
 const cards=l.cards.map(c=>row(c.name,'Fecha dia '+c.close+' · vence dia '+c.due,'',button('Ver faturas','card-view',c.id))).join('');
 let detail='';
 if(shown){
  const m=categoryMonth||d().slice(0,7),inv=K.invoice(l,shown,m);
  const periods=[...new Set(l.transactions.filter(t=>t.card===shown.id&&t.period>m).map(t=>t.period))].sort();
  detail=card('Fatura · '+shown.name,label('Mês da fatura',text('sc196-invoice-month',m,'type="month" data-sc196-month="invoice"'))+
   row('Total da fatura','Vencimento '+date(inv.due),money(inv.billed))+row('Pago / restante','Pagamento não conta como nova despesa',money(inv.paid)+' / '+money(inv.remaining))+
   (inv.credit?empty('Crédito nesta fatura: '+money(inv.credit)+'. O saldo credor não é usado automaticamente em outro mês.'):'' )+
   (inv.remaining?button('Registrar pagamento','payment',shown.id,true):'')+
   inv.charges.map(x=>row(x.name,labels[x.type]+' · '+date(x.date),money(x.type==='refund'?-x.amount:x.amount),button('Detalhes','txn-detail',x.id))).join('')+
   inv.payments.map(x=>row(x.name,formatStatus(x,l)+' · '+date(x.posted||x.date),money(x.amount),button('Detalhes','txn-detail',x.id))).join('')+
   (periods.length?'<details><summary>Parcelas e faturas futuras</summary>'+periods.map(p=>row(p,'Vence '+date(K.dueDate?K.dueDate(shown,p):K.onDay(p,shown.due)),money(K.invoice(l,shown,p).remaining))).join('')+'</details>':''));
 }
  const debts=l.transactions.filter(x=>x.type==='debt');
 return card('Contas',list+button('Adicionar conta','account','',true))+
 card('Cartões',cards||empty('Cadastre um cartão para separar a fatura do saldo em conta.'))+
 '<div class="sc196-actions">'+button('Adicionar cartão','card')+(shown?button('Editar '+shown.name,'card',shown.id):'')+'</div>'+detail+
 card('Dívidas e parcelas',debts.length?row('Principal programado em aberto','Soma do principal das parcelas pendentes cadastradas',money(debts.filter(t=>t.status==='planned').reduce((n,t)=>n+t.principal,0)))+
  debts.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-24).map(t=>row(t.name,date(t.date)+' · principal '+money(t.principal)+' · juros '+money(t.amount-t.principal),money(t.amount),button('Detalhes','txn-detail',t.id))).join(''):empty('Sem parcelas de empréstimo cadastradas. Registre principal e juros separadamente.')+button('Registrar parcela','new','debt'));
}
function ledger(l,old){
 if(tab==='legacy')return old().replace('class="sc146-root"','class="sc196-legacy"');
 const m=categoryMonth||d().slice(0,7);
 const rows=l.transactions.filter(t=>(t.period||t.date.slice(0,7))===m&&
 (filter==='all'||filter===formatStatus(t,l)||filter==='posted'&&t.status==='posted'||filter==='planned'&&t.status==='planned')&&
 (!query||K.norm([t.name,t.category,labels[t.type]].join(' ')).includes(K.norm(query)))).sort((a,b)=>a.date.localeCompare(b.date));
 return card('Lançamentos do mês','<div class="sc196-fields">'+label('Mês',text('sc196-ledger-month',m,'type="month" data-sc196-month="ledger"'))+
 label('Situação',select('sc196-ledger-filter',[['all','Todas'],['planned','Previstos'],['posted','Efetivados'],['Conferido com o extrato','Conferidos']],filter))+'</div>'+
 '<form id="sc196-search">'+label('Buscar',text('sc196-search-value',query,'type="search" maxlength="80"'))+'<button type="submit" class="btn">Buscar</button></form>'+
 '<div class="sc196-actions">'+button('Importar OFX/CSV','import')+button('Exportar CSV','export')+button('Gerenciar registros antigos','tab','legacy')+'</div>'+
 (rows.length?rows.map(t=>row(t.name,date(t.type==='charge'||t.type==='refund'?K.onDay(t.period,1):t.date)+' · '+formatStatus(t,l)+' · '+(t.category||labels[t.type]),money(t.amount),button('Detalhes','txn-detail',t.id)+(t.status==='planned'&&t.type!=='payment'?button(t.type==='income'?'Registrar recebimento':'Registrar baixa','post',t.id):''))).join(''):empty('Nenhum movimento com esses filtros.')))+
 (l.badLegacy?card('Revisar registros antigos',empty(l.badLegacy+' lançamento(s) com dados incompletos ficaram fora da nova visão. Nenhum foi apagado.')+button('Abrir versão anterior','tab','legacy'),'sc196-alert'):'');
}
function chart(p){
 const ys=p.point.map(x=>x.value).filter(x=>x!==null);if(!ys.length)return '';
 const min=Math.min(0,...ys),max=Math.max(0,...ys),scale=Math.max(1,max-min),y=n=>67-(n-min)/scale*55;
 const path=ys.map((n,i)=>(i?'L':'M')+(10+280*i/Math.max(1,ys.length-1)).toFixed(2)+' '+y(n).toFixed(2)).join(' ');
 return '<svg viewBox="0 0 300 78" role="img" aria-label="Evolução do saldo projetado"><path d="M 10 '+y(0)+' H 290" stroke="currentColor" opacity=".25" stroke-dasharray="4 3"/><path d="'+path+'" stroke="currentColor" stroke-width="2.3" fill="none" stroke-linecap="round"/></svg>';
}
function plan(l){
 const p=K.projection(l,days,mode==='all',sim?{amount:sim,account:sourceAccount||K.legacy}:null),m=categoryMonth||d().slice(0,7);
 const bs=K.budgets(l,m);
 const risk=l.accounts.filter(a=>p.min[a.id]?.value<0);
 const conf=Object.entries(p.min).some(([,v])=>v.value===null);
 const byDay=new Map();for(const t of p.rows){const k=t.when<l.today?l.today:t.when;if(!byDay.has(k))byDay.set(k,[]);byDay.get(k).push(t);}
 return card('Previsão de caixa','<div class="sc196-actions" role="group" aria-label="Período">'+[14,30,90].map(i=>'<span '+(i===days?'class="sc196-selected"':'')+'>'+button(i+' dias','days',i)+'</span>').join('')+'</div>'+
 '<div class="sc196-actions" role="group" aria-label="Cenário"><span '+(mode==='all'?'class="sc196-selected"':'')+'>'+button('Com entradas previstas','mode','all')+'</span><span '+(mode==='safe'?'class="sc196-selected"':'')+'>'+button('Só despesas','mode','safe')+'</span></div>'+
 (p.lowest?chart(p)+row('Menor saldo consolidado',date(p.lowest.day)+(sim?' · com simulação':''),money(p.lowest.value)):empty('Preencha os saldos iniciais e revise os movimentos sem dados suficientes.'))+
 (risk.length?'<div class="sc196-alert-inline">'+risk.map(a=>row('Risco em '+a.name,date(p.min[a.id].date),money(p.min[a.id].value))).join('')+'</div>':'')+
 (conf?empty('Há contas sem saldo inicial. A projeção consolidada ainda não está disponível.'):'')+
 '<form id="sc196-sim">'+label('Simular saída hoje (R$)',text('sc196-sim-value',fmt(sim),'inputmode="decimal" placeholder="0,00"'))+label('Conta',select('sc196-sim-account',l.accounts.map(x=>[x.id,x.name]),sourceAccount||K.legacy))+'<button class="btn" type="submit">Simular</button></form>'+
 '<details><summary>Agenda financeira e origem do cálculo</summary>'+(byDay.size?[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([dd,tx])=>'<h3>'+date(dd)+'</h3>'+tx.map(t=>row(t.name,t.when<l.today?'Vencido, incluído hoje':labels[t.type]||'Previsto',money(t.amount))).join('')).join(''):empty('Sem movimentações previstas no período.'))+'</details>'+window.SC196UI.agendaPreference())+
 card('Orçamento · '+m,label('Mês',text('sc196-budget-month',m,'type="month" data-sc196-month="budget"'))+
 (bs.length?bs.map(b=>row(b.category,'Realizado '+money(b.spent)+' · comprometido '+money(b.held),b.limit===null?'Sem limite':money(b.left)+' restante')).join(''):empty('Nenhuma categoria no período.'))+button('Definir limite','budget')+button('Limites antigos','legacy-budget'))+
 card('Metas de reserva',[...l.goals.values()].map(g=>row(g.name,'Meta de '+money(g.target),money(g.saved),button('Atualizar','goal',g.id))).join('')+button('Criar meta','goal'));
}
function statementCheck(l,id,day){
 const list=[...l.checks.values()].filter(c=>(c.account||c.id)===id);
 return day?list.find(c=>c.date===day):list.sort((a,b)=>b.date.localeCompare(a.date))[0];
}
function review(l){
 const a=l.accounts.find(x=>x.id===sourceAccount)||l.accounts[0];const cp=statementCheck(l,a?.id),m=categoryMonth||d().slice(0,7),closed=l.closes.get(m);
 const calculated=cp?K.balance(l,a,cp.date):null;
 const since=l.events.filter(e=>e.at>(closed?.at||Infinity)&&e.ops.some(o=>o.kind==='tx'&&String(o.value?.period||o.value?.posted||o.value?.date).slice(0,7)===m)).length;
 return card('Conferência por conta',label('Conta',select('sc196-review-account',l.accounts.map(a=>[a.id,a.name]),a?.id))+
 (cp?row('Saldo informado no extrato',date(cp.date),money(cp.balance))+row('Saldo calculado na mesma data','Antes de qualquer ajuste',money(calculated))+row('Diferença (app menos extrato)',calculated===cp.balance?'Saldos coincidem':'Revise os movimentos',calculated===null?'—':money(calculated-cp.balance)):empty('Informe o saldo e a data do extrato para comparar com o app.'))+
 button('Informar saldo do extrato','check',a?.id)+button('Conferir movimentos do extrato','import'))+
 card('Fechamento mensal',label('Mês a fechar',text('sc196-review-month',m,'type="month" data-sc196-month="review"'))+
 (closed?row('Resumo guardado',new Date(closed.at).toLocaleString('pt-BR'),money(closed.balance))+empty(since?since+' alteração(ões) no período após o fechamento anterior. Feche novamente para registrar nova revisão.':'O fechamento guarda um resumo; o histórico permanece disponível.'):empty('Só é possível fechar um mês já encerrado com as contas conferidas no último dia do período.'))+
 button(closed?'Registrar nova revisão':'Fechar mês','close',m))+
 card('Histórico e sincronização',empty('Previsto, pago e conferido descrevem o movimento. A fila indica separadamente se a gravação já foi confirmada.')+
 (l.events.length?l.events.slice(-20).reverse().map(e=>row(e.title||'Alteração financeira',new Date(e.at).toLocaleString('pt-BR'),e.ops.length+' item(ns)')).join(''):empty('Ainda não há alterações da nova ferramenta.')));
}
function assist(l){
 const charges=l.transactions.filter(x=>x.type==='expense'||x.type==='charge'),groups=new Map();
 for(const x of charges){const n=K.norm(x.name);if(x.group||!/^[^0-9]*$/.test(n))continue;const m=x.period||x.date.slice(0,7),g=groups.get(n)||[];if(!g.some(k=>(k.period||k.date.slice(0,7))===m))g.push(x);groups.set(n,g);}
 const recurring=[...groups.values()].filter(g=>g.length>=2).slice(0,8);
 return card('Capturar lançamento',empty('Descreva o movimento e revise o rascunho antes de salvar.')+
 label('Texto',text('sc196-capture','','maxlength="240" placeholder="Cadeira de R$ 240 em 3x no Cartão Jade"'))+
 '<div class="sc196-actions">'+button('Preparar rascunho','capture','',true)+button('Ditar','voice')+'</div>')+
 card('Possíveis recorrências',recurring.length?recurring.map(g=>{const x=g.slice().sort((a,b)=>b.date.localeCompare(a.date)),a=x[0],b=x[1];return row(a.name,g.length+' meses com lançamento semelhante'+(a.amount!==b.amount?' · valor mudou de '+money(b.amount):''),money(a.amount),button('Detalhes','txn-detail',a.id));}).join(''):empty('Após haver lançamentos semelhantes em dois meses, eles aparecem aqui para revisão.'))+
 card('Conexão com bancos',empty('Esta versão é manual ou por extrato OFX/CSV. Não solicita credenciais bancárias e não realiza pagamentos.'));
}
function wrap(old){
 context();
 const l=table();const value={summary:()=>summary(l),accounts:()=>accounts(l),ledger:()=>ledger(l,old),plan:()=>plan(l),review:()=>review(l),assist:()=>assist(l),legacy:()=>ledger(l,old)};
 return '<section class="sc146-root sc196" data-month="'+esc(SC146.getMonth())+'" aria-label="Finanças"><div class="sc196-heading"><div><small>2º Cérebro</small><h1>Finanças</h1></div>'+button('Novo lançamento','new','',true)+'</div>'+
 '<nav aria-label="Áreas de Finanças">'+tabs.map(([id,n])=>'<span '+(tab===id?'class="sc196-selected"':'')+'>'+button(n,'tab',id)+'</span>').join('')+'</nav>'+
 (tab==='legacy'?button('Voltar aos lançamentos','tab','ledger'):'')+sync(l)+(value[tab]||value.summary)()+'</section>';
}
function accountEditor(id){
 const l=table(),a=l.accounts.find(x=>x.id===id);
 editModal(a?'Editar conta':'Nova conta',label('Nome',text('sc196-name',a?.name,'maxlength="70"'))+label('Saldo inicial (R$)',text('sc196-amount',fmt(a?.initial),'inputmode="decimal"'))+
 label('Data base',text('sc196-date',a?.start||d(),'type="date"'))+empty('Informe o saldo antes dos movimentos da data base. Os lançamentos antigos ficam vinculados à conta principal.'),'Salvar conta','save-account',id);
}
function cardEditor(id){
 const l=table(),c=l.cards.find(x=>x.id===id);
 editModal(c?'Editar cartão':'Novo cartão',label('Nome',text('sc196-name',c?.name,'maxlength="70"'))+label('Conta de pagamento',select('sc196-account',l.accounts.map(a=>[a.id,a.name]),c?.account||K.legacy))+
 label('Dia de fechamento',text('sc196-close',c?.close||11,'type="number" min="1" max="31"'))+label('Dia de vencimento',text('sc196-due',c?.due||18,'type="number" min="1" max="31"'))+empty('Compras após o fechamento entram no ciclo seguinte. As parcelas já registradas não são remanejadas ao editar o cartão.'),'Salvar cartão','save-card',id);
}
function editor(data={}){
 const l=table(),type=data.type||'expense',a=l.accounts.map(s=>[s.id,s.name]);
 editModal('Novo lançamento',label('Movimento',select('sc196-type',Object.entries(labels).filter(([k])=>k!=='payment'),type))+
 label('Descrição',text('sc196-name',data.name,'maxlength="160"'))+label('Valor total (R$)',text('sc196-amount',fmt(data.amount),'inputmode="decimal"'))+
 label('Data / vencimento',text('sc196-date',data.date||d(),'type="date"'))+label('Categoria',text('sc196-cat',data.category,'maxlength="70"'))+
 '<div id="sc196-cash">'+label('Conta',select('sc196-account',a,data.account||K.legacy))+label('Situação',select('sc196-status',[['planned','Previsto'],['posted','Já ocorreu']],data.status||'planned'))+'</div>'+
 '<div id="sc196-other">'+label('Conta de destino',select('sc196-to',a,data.to||''))+'</div>'+
 '<div id="sc196-card">'+label('Cartão',select('sc196-card-id',[['','Selecione'],...l.cards.map(c=>[c.id,c.name])],data.card||''))+label('Fatura manual (opcional)',text('sc196-period',data.period,'type="month"'))+'</div>'+
 '<div id="sc196-debt">'+label('Principal dentro da parcela (R$)',text('sc196-principal',fmt(data.principal),'inputmode="decimal"'))+'</div>'+
 '<div id="sc196-repeat">'+label('Quantidade (1 = lançamento único)',text('sc196-count',data.count||1,'type="number" min="1" max="36"'))+'<p class="sc196-note" id="sc196-repeat-note"></p></div><input type="hidden" id="sc196-dedup" value="">',
 'Salvar lançamento','save-txn');editorFields();
}
function editorFields(){
 const t=u('sc196-type');if(!t)return;const charge=['charge','refund','creditfee'].includes(t);
 $('sc196-cash').hidden=charge;$('sc196-other').hidden=t!=='transfer';$('sc196-card').hidden=!charge;$('sc196-debt').hidden=t!=='debt';
 $('sc196-repeat').hidden=!['expense','income','charge'].includes(t);
 $('sc196-repeat-note').textContent=t==='charge'?'O total será dividido em parcelas, preservando os centavos.':'O valor informado será repetido mensalmente; apenas a primeira ocorrência pode já ter acontecido.';
}
function saveTxn(){
 const l=table(),t=u('sc196-type'),name=u('sc196-name').slice(0,160),price=K.cents(u('sc196-amount')),dt=u('sc196-date'),a=u('sc196-account'),cat=u('sc196-cat').slice(0,70);
 const count=['expense','income','charge'].includes(t)?Number(u('sc196-count')):1,id=uuid();
 if(!name||!(price>0)||!K.iso(dt)||!Number.isInteger(count)||count<1||count>36){bad('Confira descrição, valor positivo, data e quantidade de 1 a 36.');return;}
 let items;
 if(['charge','refund','creditfee'].includes(t)){
  const c=l.cards.find(c=>c.id===u('sc196-card-id')),override=u('sc196-period');
  if(!c||dt>d()||override&&!K.month(override)){bad('Selecione um cartão e uma data até hoje.');return;}
  try{items=K.parcels(c,dt,price,count,id,name,cat,t);if(override)items.forEach((x,i)=>x.period=K.periodAdd(override,i));}catch(e){bad(e.message);return;}
 }else{
  const posted=u('sc196-status')==='posted',to=u('sc196-to'),basePrincipal=K.cents(u('sc196-principal'));
  if(!l.accounts.some(x=>x.id===a)||posted&&dt>d()||t==='transfer'&&(a===to||!l.accounts.some(x=>x.id===to))||t==='debt'&&!(basePrincipal>=0&&basePrincipal<=price&&basePrincipal!==null)){bad('Confira contas, data da baixa e principal da parcela.');return;}
  items=Array.from({length:count},(_,i)=>({id:i?id+'_'+i:id,group:count>1?id:'',type:t,name,amount:price,date:K.shiftDay(dt,i),category:cat,account:a,to:t==='transfer'?to:undefined,principal:t==='debt'?basePrincipal:undefined,status:!i&&posted?'posted':'planned',posted:!i&&posted?dt:undefined}));
 }
 const dup=items.some(o=>l.transactions.some(x=>x.type===o.type&&x.account===o.account&&x.card===o.card&&x.date===o.date&&x.period===o.period&&K.norm(x.name)===K.norm(o.name)&&x.amount===o.amount));
 const sig=JSON.stringify(items.map(({id,group,...rest})=>rest));
 if(dup&&u('sc196-dedup')!==sig){$('sc196-dedup').value=sig;bad('Possível duplicidade. Revise os dados. Só clique novamente em Salvar se for outro movimento.');return;}
 if(items.every(K.goodTx)&&save(items.map(txop),items.length>1?'Série registrada':'Lançamento registrado')){tab='ledger';categoryMonth=(items[0].period||items[0].date).slice(0,7);done();}
}
function postEditor(id){
 const l=table(),t=l.transactions.find(t=>t.id===id);if(!t||t.status!=='planned')return;
 if(t.legacy){SC146.settle(t.legacy);return;}
 editModal('Registrar baixa',empty(t.name+' · '+money(t.amount))+label('Data em que ocorreu',text('sc196-date',d(),'type="date"'))+
  (t.type==='debt'?label('Valor pago (R$)',text('sc196-partial',fmt(t.amount),'inputmode="decimal"'))+label('Principal pago (R$)',text('sc196-principal',fmt(t.principal),'inputmode="decimal"'))+empty('Em caso de pagamento parcial, o restante da parcela continua pendente.'):''),'Confirmar baixa','save-post',id);
}
function details(id){
 const l=table(),t=l.transactions.find(t=>t.id===id);if(!t)return;
 if(t.legacy){SC146.edit(t.legacy);return;}
 const linked=[...l.links.values()].some(x=>x.tx===id);
 editModal(t.name,row(labels[t.type],formatStatus(t,l),money(t.amount))+row('Data original',date(t.date),t.period?'Fatura '+t.period:'')+
 (t.posted?row('Data da baixa',date(t.posted),''):'')+
 (linked?empty('Este lançamento já foi conferido com um extrato e não pode ser estornado por esta tela.'):t.type==='payment'||t.type==='charge'?button('Cancelar registro no app','void',id):button('Cancelar registro no app','void',id))+
 (t.status==='planned'&&t.type!=='payment'?button('Registrar baixa','post',id):'')+button('Editar descrição e categoria','edit-meta',id)+empty('Alterar um registro nunca movimenta seu banco.'),'','');
}
function payment(id){
 const l=table(),c=l.cards.find(c=>c.id===id),p=categoryMonth||d().slice(0,7);if(!c)return;
 const inv=K.invoice(l,c,p);
 editModal('Registrar pagamento · '+p,empty('Saldo desta fatura: '+money(inv.remaining)+'. Isto registra a baixa; não faz pagamento no banco.')+
 label('Valor pago (R$)',text('sc196-amount',fmt(inv.remaining),'inputmode="decimal"'))+
 label('Data do pagamento',text('sc196-date',d(),'type="date"'))+
 '<input id="sc196-period" type="hidden" value="'+esc(p)+'">','Registrar pagamento','save-payment',id);
}
function importForm(){
 const l=table();
 staged=null;
 editModal('Conferir extrato OFX ou CSV',label('Conta do extrato',select('sc196-import-account',l.accounts.map(a=>[a.id,a.name]),sourceAccount||K.legacy))+
 label('Arquivo',text('sc196-file','','type="file" accept=".ofx,.csv,text/csv,application/x-ofx"'))+
 empty('CSV: Data, Descrição, Valor. Use saídas negativas ou a coluna Movimento igual a despesa. Nenhum arquivo é enviado para fora do app.')+
 '<div id="sc196-import-result"></div>','Gravar itens escolhidos','apply-import');
}
function readImport(raw,account){
 const list=K.statement(raw);
 if(!list.length||list.length>50)throw Error('O extrato deve conter de 1 a 50 linhas por lote.');
 const l=table(),seen=new Set();
 const rows=list.map((x,i)=>{
  if(!K.iso(x.date)||x.date>d()||!K.amount(Math.abs(x.amount))||!x.amount||!x.name)return {...x,i,kind:'invalid'};
  x.name=x.name.slice(0,160);x.ref=x.ref.slice(0,100);
  if(x.ref&&seen.has(x.ref))return {...x,i,kind:'known'};if(x.ref)seen.add(x.ref);
  return {...x,i,...K.suggest(l,x,account)};
 });
 staged={rows,account,scope:lastScope};
 $('sc196-import-result').innerHTML=rows.map(x=>{
  const opts=[['skip','Ignorar'],['new','Incluir separado'],...(x.kind==='match'?[['match:'+x.tx.id,'Vincular ao existente']]:x.kind==='review'?x.matches.map(t=>['match:'+t.id,'Vincular: '+t.name+' · '+date(t.date)]):[])];
  return row(x.name||'Linha '+(x.i+1),date(x.date)+' · '+({invalid:'Valor ou data inválidos',known:'Correspondência já registrada',review:'Revisar possível correspondência',match:'Correspondência sugerida',new:'Novo candidato'}[x.kind]),money(x.amount),
   ['invalid','known'].includes(x.kind)?'':select('sc196-import-'+x.i,opts,x.kind==='new'?'new':x.kind==='match'?'match:'+x.tx.id:'skip'));
 }).join('');
}
function applyImport(){
 if(!staged||staged.scope!==lastScope||staged.account!==u('sc196-import-account')){bad('Selecione o arquivo novamente para esta conta.');return;}
 const l=table(),ops=[],chosen=new Set();
 for(const x of staged.rows){
  const pick=u('sc196-import-'+x.i);if(!pick||pick==='skip')continue;
  const s=K.suggest(l,x,staged.account);if(s.kind==='known'){bad('O extrato mudou de situação. Abra a importação novamente para evitar duplicidades.');return;}
  let id;
  if(pick.startsWith('match:')){
   id=pick.slice(6);const t=l.transactions.find(t=>t.id===id);
   if(!t||chosen.has(id)||[...l.links.values()].some(o=>o.tx===id&&o.account===staged.account)||!K.movements(t).some(([a,v])=>a===staged.account&&v===x.amount)){bad('Confira as correspondências: cada movimento só pode ser usado uma vez.');return;}
   if(t.status==='planned'){
    if(t.legacy){bad('Dê baixa no lançamento antigo antes de vinculá-lo ao extrato.');return;}
    ops.push(txop({...t,status:'posted',posted:x.date,event:undefined}));
   }
  }else{
   id=uuid();ops.push(txop({id,type:x.amount<0?'expense':'income',name:x.name,date:x.date,posted:x.date,amount:Math.abs(x.amount),status:'posted',account:staged.account,category:'',source:'extrato'}));
  }
  chosen.add(id);ops.push(op('links',uuid(),{account:staged.account,ref:x.ref,tx:id,date:x.date,amount:x.amount}));
 }
 if(!ops.length){bad('Nenhuma linha selecionada.');return;}
 if(save(ops,'Extrato conferido')){staged=null;tab='review';done();}
}
function exportLedger(){
 const l=table(),m=categoryMonth||d().slice(0,7);
 const csv=x=>'"'+String(x??'').replace(/^\s*[=+@-]/,v=>"'"+v).replaceAll('"','""')+'"';
 const lines=[['Descrição','Movimento','Valor (R$)','Data','Situação','Categoria','Conta','Cartão','Fatura'],...l.transactions.filter(t=>(t.period||t.date.slice(0,7))===m).map(t=>[t.name,labels[t.type],fmt(t.amount),t.date,formatStatus(t,l),t.category,l.accounts.find(a=>a.id===t.account)?.name,l.cards.find(c=>c.id===t.card)?.name,t.period])];
 downloadFile('financas-'+m+'.csv','text/csv;charset=utf-8','\ufeff'+lines.map(r=>r.map(csv).join(';')).join('\r\n'));
}
function captureDraft(){const draft=K.capture(table(),u('sc196-capture'),d());if(!draft){bad('Inclua um valor, por exemplo “Mercado R$ 85,00”.');return;}editor(draft);}
function voice(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){bad('Ditado não disponível neste navegador. Digite o lançamento.');return;}
 const input=$('sc196-capture');if(!input)return;
 const r=new Speech();r.lang='pt-BR';r.onresult=e=>{if(input.isConnected){input.value=e.results[0][0].transcript;input.focus();}};
 r.onerror=()=>bad('Não foi possível ditar. Confira a permissão do microfone ou digite.');
 toast('O ditado usa o serviço de voz do navegador. A gravação do lançamento exige revisão.');
 try{r.start();}catch(_){bad('O microfone não pôde ser iniciado.');}
}
function run(k,id){
 const l=table();
 if(k==='tab'){tab=id;refresh();return;}
 if(k==='new')return editor({type:id||'expense'});
 if(k==='account')return accountEditor(id);
 if(k==='card')return cardEditor(id);
 if(k==='txn-detail')return details(id);
 if(k==='edit-meta'){
  const t=l.transactions.find(x=>x.id===id);if(!t||t.legacy)return;
  return editModal('Editar lançamento',label('Descrição',text('sc196-name',t.name,'maxlength="160"'))+label('Categoria',text('sc196-cat',t.category,'maxlength="70"'))+
   (t.status==='planned'?label('Vencimento',text('sc196-date',t.date,'type="date"')):'')+
   '<input type="hidden" id="sc196-before" value="'+esc(t.event)+'">','Salvar edição','save-meta',id);
 }
 if(k==='save-meta'){
  const t=l.transactions.find(x=>x.id===id),name=u('sc196-name').slice(0,160),dt=u('sc196-date');
  if(!t||t.legacy||t.event!==u('sc196-before')||!name||t.status==='planned'&&!K.iso(dt)){bad('O registro mudou ou os campos não são válidos. Reabra para conferir.');return;}
  if(save([txop({...t,name,category:u('sc196-cat').slice(0,70),date:t.status==='planned'?dt:t.date,event:undefined})],'Lançamento revisado'))done();return;
 }
 if(k==='card-view'){focusCard=id;tab='accounts';refresh();return;}
 if(k==='post')return postEditor(id);
 if(k==='payment')return payment(id);
 if(k==='import')return importForm();
 if(k==='apply-import')return applyImport();
 if(k==='export')return exportLedger();
 if(k==='capture')return captureDraft();
 if(k==='voice')return voice();
 if(k==='save-txn')return saveTxn();
 if(k==='days'||k==='mode'){if(k==='days')days=Number(id);else mode=id;refresh();return;}
 if(k==='legacy-budget'){SC146.setMonth(categoryMonth||d().slice(0,7));tab='legacy';refresh();document.querySelector('.sc196 [data-sc146="budget"]')?.click();return;}
 if(k==='reserve')return editModal('Proteger uma reserva',label('Valor protegido (R$)',text('sc196-amount',fmt(l.prefs.reserve||0),'inputmode="decimal"'))+empty('O valor fica fora do saldo livre, sem movimentar nenhuma conta.'),'Salvar reserva','save-reserve');
 if(k==='check')return editModal('Saldo do extrato',label('Saldo (R$)',text('sc196-amount',fmt(statementCheck(l,id)?.balance),'inputmode="decimal"'))+label('Data do extrato',text('sc196-date',statementCheck(l,id)?.date||d(),'type="date"')),'Conferir saldo','save-check',id);
 if(k==='budget')return editModal('Limite do mês '+(categoryMonth||d().slice(0,7)),label('Categoria',text('sc196-name','','maxlength="70"'))+label('Limite (R$)',text('sc196-amount','','inputmode="decimal"')),'Salvar limite','save-budget');
 if(k==='goal'){const g=l.goals.get(id);return editModal('Meta financeira',label('Nome',text('sc196-name',g?.name,'maxlength="70"'))+label('Meta (R$)',text('sc196-amount',fmt(g?.target),'inputmode="decimal"'))+label('Já guardado (R$)',text('sc196-saved',fmt(g?.saved||0),'inputmode="decimal"'))+empty('Este acompanhamento não transfere dinheiro nem duplica a reserva no saldo.'),'Salvar meta','save-goal',id);}
 if(k==='void'){
  const t=l.transactions.find(t=>t.id===id);if(!t||t.legacy||[...l.links.values()].some(x=>x.tx===id))return;
  if(t.type==='charge'){const c=l.cards.find(q=>q.id===t.card);if(c&&K.invoice(l,c,t.period).paid>0){bad('Esta fatura já tem pagamento. Registre um estorno no lugar de cancelar a compra.');return;}}
  if(!confirm('Cancelar este lançamento no app? O histórico ficará preservado.'))return;
  if(save([txop({...t,status:'void',event:undefined})],'Lançamento cancelado'))done();return;
 }
 if(k==='close'){
  const end=K.dateAdd(K.periodAdd(id,1)+'-01',-1);
  if(end>=d()){bad('O mês ainda não terminou.');return;}
  const accounts=l.accounts.filter(a=>a.start<=end),values=accounts.map(a=>({id:a.id,value:K.balance(l,a,end),check:statementCheck(l,a.id,end)}));
  if(l.badLegacy||!values.length||values.some(x=>x.value===null||x.check?.date!==end||x.check.balance!==x.value)){bad('Concilie todas as contas ativas com extratos do último dia do mês antes de fechar.');return;}
  const bs=K.budgets(l,id);
  if(save([op('closes',id,{at:Date.now(),balance:values.reduce((s,x)=>s+x.value,0),accounts:values.map(({id,value})=>({id,value})),categories:bs})],'Fechamento de '+id))refresh();return;
 }
 const v=K.cents(u('sc196-amount')),day=u('sc196-date'),name=u('sc196-name').slice(0,70);
 if(k==='save-account'){
  if(!name||v===null||!K.iso(day)||day>d()){bad('Informe nome, saldo inicial e data até hoje.');return;}
  if(save([op('accounts',id||uuid(),{name,initial:v,start:day})],'Saldo inicial da conta registrado'))done();return;
 }
 if(k==='save-card'){
  const c=Number(u('sc196-close')),e=Number(u('sc196-due')),a=u('sc196-account');
  if(!name||!l.accounts.some(x=>x.id===a)||![c,e].every(x=>Number.isInteger(x)&&x>=1&&x<=31)){bad('Informe conta e dias de fechamento e vencimento entre 1 e 31.');return;}
  if(save([op('cards',id||uuid(),{name,account:a,close:c,due:e})],'Cartão configurado'))done();return;
 }
 if(k==='save-check'){
  if(v===null||!K.iso(day)||day>d()){bad('Confira o saldo e a data do extrato.');return;}
  if(save([op('checks',id+'_'+day,{account:id,balance:v,date:day})],'Saldo de extrato informado'))done();return;
 }
 if(k==='save-reserve'){
  if(v===null||v<0){bad('Informe um valor maior ou igual a zero.');return;}
  if(save([op('prefs','general',{reserve:v,showAgenda:!!l.prefs.showAgenda})],'Reserva protegida atualizada'))done();return;
 }
 if(k==='save-budget'){
  if(!name||!(v>0)){bad('Informe categoria e limite positivo.');return;}
  const m=categoryMonth||d().slice(0,7),existing=[...l.budgets.values()].find(x=>x.month===m&&K.norm(x.category)===K.norm(name));
  if(save([op('budgets',existing?.id?.startsWith('legacy:')?uuid():existing?.id||uuid(),{month:m,category:existing?.category||name,limit:v})],'Limite do orçamento atualizado'))done();return;
 }
 if(k==='save-goal'){
  const saved=K.cents(u('sc196-saved'));
  if(!name||!(v>0)||saved===null||saved<0){bad('Confira nome, meta e valor já guardado.');return;}
  if(save([op('goals',id||uuid(),{name,target:v,saved})],'Meta financeira atualizada'))done();return;
 }
 if(k==='save-post'){
  const t=l.transactions.find(t=>t.id===id);if(!t||t.legacy||t.status!=='planned'||!K.iso(day)||day>d()){bad('Informe a data real, até hoje.');return;}
  if(t.type==='debt'){
   const val=K.cents(u('sc196-partial')),principal=K.cents(u('sc196-principal'));
   if(!(val>0&&val<=t.amount)||principal===null||principal<0||principal>t.principal||principal>val||val-principal>t.amount-t.principal){bad('Confira o valor pago e a divisão entre principal e juros.');return;}
   if(val<t.amount){
    const ops=[txop({...t,amount:t.amount-val,principal:t.principal-principal,event:undefined}),txop({...t,id:uuid(),group:t.group||t.id,amount:val,principal,status:'posted',posted:day,event:undefined})];
    if(save(ops,'Pagamento parcial de dívida registrado'))done();return;
   }
  }
  if(save([txop({...t,status:'posted',posted:day,event:undefined})],'Baixa registrada'))done();return;
 }
 if(k==='save-payment'){
  const c=l.cards.find(x=>x.id===id),p=u('sc196-period');
  if(!c||!K.month(p)||!(v>0)||v>K.invoice(l,c,p).remaining||!K.iso(day)||day>d()){bad('Informe data até hoje e valor entre zero e o restante da fatura.');return;}
  if(save([txop({id:uuid(),type:'payment',card:id,period:p,account:c.account,name:'Pagamento · '+c.name,amount:v,date:day,posted:day,status:'posted'})],'Pagamento de fatura registrado'))done();
 }
}
function dueHTML(day){
 if(!K.iso(day)||!table().prefs.showAgenda)return ''; // only opt-in; avoid exposing amounts outside Finanças
 const l=table(),rows=K.obligations(l,day===l.today?K.dateAdd(day,3):day,true).filter(t=>day===l.today||t.when===day);
 const caption=day===l.today?' próximos ou vencidos':' neste dia';
 return rows.length?'<div class="sc196-agenda"><button type="button" class="btn" data-sc196="open-agenda">Finanças: '+rows.length+' movimento(s)'+caption+'</button></div>':'';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-sc196]');if(!b)return;
 const k=b.dataset.sc196,id=b.dataset.id||'';
 if(k==='open-agenda'){tab='plan';SC146.open();return;}
 if(k==='agenda-pref'){const l=table();if(save([op('prefs','general',{reserve:l.prefs.reserve||0,showAgenda:!l.prefs.showAgenda})],'Preferência de agenda atualizada'))refresh();return;}
 try{run(k,id);}catch(e){bad(e.message||'Não foi possível concluir a ação.');}
});
document.addEventListener('change',async e=>{
 const t=e.target;if(t.id==='sc196-type')editorFields();
 if(t.dataset.sc196Month&&K.month(t.value)){categoryMonth=t.value;refresh();}
 if(t.id==='sc196-review-account'){sourceAccount=t.value;refresh();}
 if(t.id==='sc196-ledger-filter'){filter=t.value;refresh();}
 if(t.id==='sc196-import-account'){staged=null;const file=$('sc196-file');if(file)file.value='';if($('sc196-import-result'))$('sc196-import-result').textContent='Selecione o arquivo da nova conta.';}
 if(t.id==='sc196-file'&&t.files?.[0]){const scope=lastScope,account=u('sc196-import-account'),file=t.files[0];staged=null;if(file.size>2000000){bad('Use um extrato de até 2 MB.');return;}
  try{const raw=await file.text();if(t.isConnected&&lastScope===scope&&t.files?.[0]===file&&account===u('sc196-import-account'))readImport(raw,account);}catch(ex){bad(ex.message);}}
});
document.addEventListener('submit',e=>{
 if(e.target.id==='sc196-search'){e.preventDefault();query=u('sc196-search-value');refresh();}
 if(e.target.id==='sc196-sim'){e.preventDefault();const n=K.cents(u('sc196-sim-value'));if(n===null||n<0){bad('Digite um valor válido, como 150,00.');return;}sim=n;sourceAccount=u('sc196-sim-account');refresh();}
});
window.SC196UI={wrap,dueHTML,mode:()=>tab,agendaPreference:()=>button(table().prefs.showAgenda?'Ocultar em Hoje':'Mostrar vencimentos em Hoje','agenda-pref')};
})();
