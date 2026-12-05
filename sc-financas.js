(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SC196=api;})(typeof window==='object'?window:globalThis,function(){
'use strict';
const prefix='sc196_evt_', legacy='principal', validId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(x);
const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999999;
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const iso=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
function dateAdd(d,n){const a=new Date(d+'T00:00:00Z');a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10);}
function periodAdd(m,n){const a=new Date(m+'-01T00:00:00Z');a.setUTCMonth(a.getUTCMonth()+n);return a.toISOString().slice(0,7);}
function onDay(m,n){return m+'-'+String(Math.min(n,Number(dateAdd(periodAdd(m,1)+'-01',-1).slice(-2)))).padStart(2,'0');}
function shiftDay(d,i){return onDay(periodAdd(d.slice(0,7),i),Number(d.slice(-2)));}
function cents(raw){let s=String(raw??'').trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');if(s.includes(',')){if(!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(s))return null;s=s.replace(/\./g,'').replace(',','.');}else if(/^-?\d{1,3}(?:\.\d{3})+$/.test(s))s=s.replace(/\./g,'');if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s)*100);return amount(Math.abs(n))?n:null;}
function parseJSON(x,fallback){try{return JSON.parse(x);}catch(_){return fallback;}}
const opTypes=['accounts','cards','tx','budgets','goals','checks','closes','prefs','links'];
const txTypes=['expense','income','transfer','charge','refund','payment','debt','creditfee'];
const statuses=['planned','posted','void'];
function goodTx(t){return t&&validId(t.id)&&txTypes.includes(t.type)&&iso(t.date)&&amount(t.amount)&&t.amount>0&&statuses.includes(t.status)&&
 (t.status!=='posted'||['charge','refund','creditfee'].includes(t.type)||iso(t.posted))&&
 (['charge','refund','creditfee','payment'].includes(t.type)?validId(t.card)&&month(t.period):true)&&
 (['charge','refund','creditfee'].includes(t.type)||validId(t.account))&&
 (t.type!=='transfer'||validId(t.to)&&t.to!==t.account)&&
 (t.type!=='debt'||amount(t.principal)&&t.principal<=t.amount);}
function ledger(config={},old=[],today){
 const state=Object.fromEntries(opTypes.map(k=>[k,new Map()]));
 const events=Object.entries(config).filter(([k])=>k.startsWith(prefix)).map(([key,v])=>({key,...parseJSON(v,{})})).filter(e=>Number.isSafeInteger(e.at)&&Array.isArray(e.ops)&&e.ops.length<=100).sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));
 for(const e of events)for(const op of e.ops){if(!op||!opTypes.includes(op.kind)||!validId(op.id))continue;const map=state[op.kind];if(op.value===null)map.delete(op.id);else if(op.value&&typeof op.value==='object')map.set(op.id,{...op.value,id:op.id,event:e.key});}
 const prefs=state.prefs.get('general')||{};
 const oldBudgets=parseJSON(config.sc146_budgets,{})||{};
 for(const [m,group] of Object.entries(oldBudgets))if(month(m)&&group&&typeof group==='object'){
  for(const [category,limit] of Object.entries(group))if(amount(limit)&&limit>0&&![...state.budgets.values()].some(x=>x.month===m&&norm(x.category)===norm(category)))state.budgets.set('legacy:'+m+':'+category,{month:m,category,limit});
 }
 const prev=parseJSON(config.sc147_account,null);
 const base=state.accounts.get(legacy)||{id:legacy,name:'Conta principal',initial:Number.isSafeInteger(prev?.initial)&&iso(prev?.date)?prev.initial:null,start:iso(prev?.date)?prev.date:today};
 const accounts=[base,...[...state.accounts.values()].filter(x=>x.id!==legacy)].filter(x=>iso(x.start)&&x.start<=today&&typeof x.name==='string'&&(x.initial===null||amount(Math.abs(x.initial))));
 const cards=[...state.cards.values()].filter(x=>accounts.some(a=>a.id===x.account)&&Number.isInteger(x.close)&&x.close>=1&&x.close<=31&&Number.isInteger(x.due)&&x.due>=1&&x.due<=31);
 const migrated=old.filter(x=>x&&x.id&&iso(x.data)&&['receita','despesa'].includes(x.tipo)&&['pendente','pago'].includes(x.status)&&/^\d+$/.test(String(x.valor_centavos))&&amount(Number(x.valor_centavos))).map(x=>({id:'legacy:'+x.id,type:x.tipo==='receita'?'income':'expense',name:x.descricao||'Sem descrição',category:x.categoria||'Sem categoria',date:x.data,posted:x.status==='pago'?x.data:null,amount:Number(x.valor_centavos),status:x.status==='pago'?'posted':'planned',account:legacy,legacy:String(x.id)}));
 return {...state,prefs,accounts,cards,events,today, badLegacy:old.length-migrated.length, transactions:[...migrated,...[...state.tx.values()].filter(goodTx)].filter(t=>t.status!=='void')};
}
function movements(t){
 if(t.type==='transfer')return [[t.account,-t.amount],[t.to,t.amount]];
 if(t.type==='income')return [[t.account,t.amount]];
 if(['expense','debt','payment'].includes(t.type))return [[t.account,-t.amount]];
 return [];
}
function balance(l,a,day=l.today){if(!a||a.initial===null||day<a.start)return null;let n=a.initial;for(const t of l.transactions){if(t.status!=='posted'||!iso(t.posted)||t.posted<a.start||t.posted>day)continue;for(const [id,v] of movements(t))if(id===a.id)n+=v;}return Number.isSafeInteger(n)?n:null;}
function dueDate(c,p){return onDay(p,c.due);}
function cardPeriod(c,d){const m=d.slice(0,7);const firstClose=onDay(m,c.close);const closeM=d>firstClose?periodAdd(m,1):m;return c.due<=c.close?periodAdd(closeM,1):closeM;}
function invoice(l,c,p,at=l.today){
 const rows=l.transactions.filter(x=>x.card===c.id&&x.period===p);
 const charges=rows.filter(x=>['charge','refund','creditfee'].includes(x.type)&&x.status==='posted'),payments=rows.filter(x=>x.type==='payment');
 const billed=charges.reduce((n,x)=>n+x.amount*(x.type==='refund'?-1:1),0);
 const paid=payments.filter(x=>x.status==='posted'&&x.posted<=at).reduce((n,x)=>n+x.amount,0);
 const pending=payments.filter(x=>x.status==='planned').reduce((n,x)=>n+x.amount,0);
 return {p,billed,paid,pending,remaining:Math.max(0,billed-paid),credit:Math.max(0,paid-billed),due:dueDate(c,p),charges,payments};
}
function parcels(c,d,v,count,id,name,category,type='charge'){
 if(!iso(d)||!amount(v)||!Number.isInteger(count)||count<1||count>36||v<count)throw Error('Confira data, valor e quantidade de parcelas (1 a 36).');
 const p=cardPeriod(c,d);return Array.from({length:count},(_,i)=>({id:id+'_'+i,group:id,type,card:c.id,account:c.account,period:periodAdd(p,i),date:d,amount:Math.floor(v/count)+(i<v%count?1:0),status:'posted',name:name+(count>1?' · '+(i+1)+'/'+count:''),category}));
}
function obligations(l,end,includeIncome){
 const opts=l.transactions.filter(t=>t.status==='planned'||(t.status==='posted'&&iso(t.posted)&&t.posted>l.today)).map(t=>({...t,when:t.status==='posted'?t.posted:t.date})).filter(t=>t.when<=end&&(includeIncome||t.type!=='income'));
 for(const c of l.cards){const periods=new Set(l.transactions.filter(t=>t.card===c.id&&month(t.period)).map(t=>t.period));for(const p of periods){const inv=invoice(l,c,p);const awaiting=opts.filter(t=>t.type==='payment'&&t.card===c.id&&t.period===p).reduce((n,t)=>n+t.amount,0);const left=Math.max(0,inv.remaining-awaiting);if(left&&inv.due<=end)opts.push({id:'invoice:'+c.id+':'+p,account:c.account,type:'payment',amount:left,when:inv.due,name:'Fatura · '+c.name,virtual:true});}}
 return opts.filter(t=>!['charge','refund','creditfee'].includes(t.type)).sort((a,b)=>a.when.localeCompare(b.when)||String(a.id).localeCompare(String(b.id)));
}
function projection(l,days=14,includeIncome=true,extra=null){
 const end=dateAdd(l.today,days-1);
 const rows=obligations(l,end,includeIncome);
 if(extra?.amount>0)rows.push({type:'expense',account:extra.account,when:l.today,amount:extra.amount,name:'Simulação'});
 const known=l.accounts.reduce((m,a)=>(m[a.id]=balance(l,a),m),Object.create(null));
 const unknown=Object.values(known).some(x=>x===null)||l.badLegacy>0;
 const total=()=>Object.values(known).reduce((n,x)=>n+(x??0),0);
 const opening=unknown?null:total();
 let first=null;const point=[],min=Object.create(null);for(const a of l.accounts)min[a.id]={value:known[a.id],date:l.today};
 for(let i=0;i<days;i++){const day=dateAdd(l.today,i);for(const t of rows)if((t.when<l.today?l.today:t.when)===day){for(const [id,v] of movements(t))if(known[id]!=null)known[id]+=v;}
  const value=unknown?null:total();if(value!==null&&value<0&&!first)first=day;
  point.push({day,value});for(const a of l.accounts)if(known[a.id]!=null&&known[a.id]<min[a.id].value)min[a.id]={date:day,value:known[a.id]};}
 return {opening,point,end,first,rows,min,lowest:unknown?null:point.reduce((a,b)=>b.value<a.value?b:a)};
}
function free(l){
 const incoming=l.transactions.filter(t=>t.type==='income'&&t.status==='planned'&&t.date>=l.today).sort((a,b)=>a.date.localeCompare(b.date))[0];
 const horizon=incoming?.date||dateAdd(l.today,29);
 const opts=obligations(l,horizon,false).filter(t=>['expense','debt','payment'].includes(t.type));
 const committed=opts.reduce((n,t)=>n+t.amount,0),opening=projection(l,1).opening,reserve=amount(l.prefs.reserve)?l.prefs.reserve:0;
 return {opening,horizon,committed,reserve,free:opening===null?null:opening-committed-reserve,incoming,opts};
}
function budgets(l,m){
 const out=new Map();
 function get(c){if(!out.has(c))out.set(c,{category:c,limit:null,spent:0,held:0});return out.get(c);}
 for(const b of l.budgets.values())if(b.month===m&&amount(b.limit))get(b.category).limit=b.limit;
 for(const x of l.transactions)if(['expense','debt','charge','refund','creditfee'].includes(x.type)&&(x.period||x.date.slice(0,7))===m){
  const c=get(x.category||'Sem categoria');
  const val=x.type==='refund'?-x.amount:x.type==='debt'?x.amount-x.principal:x.amount;
  if(x.status==='posted'&&(!x.posted||x.posted<=l.today)&&(!['charge','creditfee','refund'].includes(x.type)||x.period<=l.today.slice(0,7)))c.spent+=val;else c.held+=val;
 }
 return [...out.values()].map(c=>({...c,left:c.limit===null?null:c.limit-c.spent-c.held})).sort((a,b)=>b.spent+b.held-a.spent-a.held||a.category.localeCompare(b.category));
}
function statement(raw){
 const s=String(raw).replace(/^\ufeff/,'').trim();if(s.length>2000000)throw Error('Use um extrato de até 2 MB.');
 if(/<STMTTRN>/i.test(s)){
  return [...s.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map(([,x])=>{
   const f=k=>x.match(new RegExp('<'+k+'>([^<\r\n]+)','i'))?.[1]?.trim()||'';
   const dt=f('DTPOSTED').slice(0,8),v=f('TRNAMT');
   return {date:dt.slice(0,4)+'-'+dt.slice(4,6)+'-'+dt.slice(6),amount:/^[+-]?\d+(?:\.\d{1,2})?$/.test(v)?Math.round(Number(v)*100):null,name:f('NAME')||f('MEMO')||'Movimento do extrato',ref:f('FITID')};
  });
 }
 const head=s.split(/\r?\n/,1)[0]; const deli=head.includes(';')?';':head.includes('\t')?'\t':',';
 const table=[];let row=[],f='',quote=false;
 for(let i=0;i<=s.length;i++){const c=s[i]??'\n';if(c==='"'){if(quote&&s[i+1]==='"'){f+='"';i++;}else if(quote||!f)quote=!quote;else f+=c;}
  else if(!quote&&(c===deli||c==='\n')){row.push(f.replace(/\r$/,''));f='';if(c==='\n'){if(row.some(x=>x.trim()))table.push(row);row=[];}}else f+=c;}
 if(quote)throw Error('Aspas abertas no arquivo. Confira o CSV.');
 const cols=(table.shift()||[]).map(norm);
 const idx=names=>cols.findIndex(x=>names.includes(x)),d=idx(['data','date','dtposted']),n=idx(['descricao','historico','description','memo','lancamento','nome']),a=idx(['valor','valor (r$)','amount','trnamt']),ty=idx(['movimento','tipo','type']),id=idx(['fitid','id','identificador']);
 if(d<0||n<0||a<0)throw Error('Use cabeçalhos Data, Descrição e Valor. Despesas devem vir negativas ou com Movimento = despesa.');
 return table.map(r=>{let day=r[d]?.trim()||'',v=cents(r[a]),type=norm(r[ty]);const x=day.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);if(x)day=x[3]+'-'+x[2]+'-'+x[1];if(v!==null&&['despesa','saida','debito','debit'].includes(type))v=-Math.abs(v);return {date:day,amount:/transfer|pagamento de fatura|cartao|parcela de divida|tarifa/.test(type)?null:v,name:String(r[n]||'').trim(),ref:r[id]?.trim()||''};});
}
function suggest(l,x,account){
 const exact=x.ref&&[...l.links.values()].find(t=>t.account===account&&t.ref===x.ref);
 if(exact)return {kind:'known'};
 const already=new Set([...l.links.values()].filter(a=>a.account===account).map(a=>a.tx));
 const candidates=l.transactions.filter(t=>movements(t).some(([id,v])=>id===account&&v===x.amount)&&
  (t.date===x.date||t.posted===x.date)&&norm(t.name)===norm(x.name));
 if(candidates.some(t=>already.has(t.id))&&!x.ref) return {kind:'known'};
 if(candidates.length===1&&!already.has(candidates[0].id))return {kind:'match',tx:candidates[0]};
 if(candidates.length)return {kind:'review',matches:candidates.filter(t=>!already.has(t.id))};
 const similar=l.transactions.filter(t=>movements(t).some(([id,v])=>id===account&&v===x.amount)&&
  Math.abs(Date.parse(t.posted||t.date)-Date.parse(x.date))<=2*86400000);
 return similar.length?{kind:'review',matches:similar}:{kind:'new'};
}
function capture(l,text,day){
 const s=String(text).trim();const m=s.match(/R\$\s*(-?[\d.]+(?:,\d{1,2})?)/i);
 if(!m||!(cents(m[1])>0))return null;
 const parts=Number(s.match(/\b(\d{1,2})\s*(?:x\b|vezes\b)/i)?.[1]||1);
 const cards=l.cards.filter(c=>norm(s).includes(norm(c.name)));
 const title=s.slice(0,m.index).replace(/\s*(?:de|por|no valor de)\s*$/i,'').trim()||'Novo lançamento';
 const same=l.transactions.filter(t=>norm(t.name.replace(/\s*·\s*\d+\/\d+$/,''))===norm(title)&&t.category);
 const dates=s.match(/\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/);
 let when=dates?.[1]||(/\bamanh[ãa]\b/i.test(s)?dateAdd(day,1):day);
 if(when.includes('/'))when=when.split('/').reverse().join('-');
 return {name:title,amount:cents(m[1]),count:parts,card:cards.length===1?cards[0].id:'',category:same.at(-1)?.category||'',date:iso(when)?when:day,type:/\b(recebi|receber|receita|sal[aá]rio)\b/i.test(s)?'income':parts>1||cards.length===1||/\bcart[aã]o\b/i.test(s)?'charge':'expense'};
}
return {prefix,legacy,amount,norm,iso,month,dateAdd,periodAdd,onDay,shiftDay,cents,ledger,goodTx,movements,balance,cardPeriod,invoice,parcels,obligations,projection,free,budgets,statement,suggest,capture};
});
