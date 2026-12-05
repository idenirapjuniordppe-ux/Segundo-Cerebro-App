'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),K=require('./sc-financas');
const day='2026-12-05';
const A={id:'principal',name:'Conta principal',initial:145000,start:'2026-11-01'},B={id:'carteira',name:'Carteira',initial:40000,start:'2026-11-01'};
const C={id:'jade',name:'Jade',account:'principal',close:11,due:18};
const find=(l,id)=>l.accounts.find(a=>a.id===id);
const op=(kind,value)=>({kind,id:value.id,value});
const build=(extra=[],old=[],ops=[])=>K.ledger({sc196_evt_a:JSON.stringify({at:1,ops:[op('accounts',A),op('accounts',B),op('cards',C),...extra.map(t=>op('tx',t)),...ops]})},old,day);
const tx=(id,type,amount,date,status='planned',rest={})=>({id,type,amount,date,status,account:'principal',category:'Casa',name:id,...(status==='posted'?{posted:date}:{}),...rest});
test('respeita o saldo antigo e nunca regrava os registros legados',()=>{
 const old=[{id:'a',data:day,descricao:'Compra',tipo:'despesa',valor_centavos:'120',status:'pago'}];const original=JSON.stringify(old);
 const l=K.ledger({sc147_account:JSON.stringify({initial:45000,date:'2026-12-01'}),sc146_budgets:JSON.stringify({'2026-12':{'Sem categoria':1000}})},old,day);
 assert.equal(K.balance(l,l.accounts[0]),44880);assert.equal(l.transactions[0].id,'legacy:a');assert.equal(K.budgets(l,'2026-12')[0].left,880);assert.equal(JSON.stringify(old),original);
 assert.equal(K.projection(K.ledger({},old,day),14).opening,null);
});
test('parcelas mantêm centavos e a compra depois do fechamento vai à fatura seguinte',()=>{
 const p=K.parcels(C,'2026-11-12',24001,3,'p','Cadeira','Casa');
 assert.deepEqual(p.map(x=>[x.period,x.amount]),[['2026-12',8001],['2027-01',8000],['2027-02',8000]]);
 assert.equal(K.cardPeriod({...C,close:27,due:2},'2026-12-05'),'2027-01');
 assert.equal(K.cardPeriod({...C,close:31,due:31},'2027-02-28'),'2027-03');
 assert.equal(K.shiftDay('2028-01-31',1),'2028-02-29');assert.equal(K.iso('2027-02-29'),false);
});
test('pagamento parcial reduz caixa e fatura, mas não repete a despesa no orçamento',()=>{
 const buy=K.parcels(C,day,24000,3,'b','Cadeira','Casa');
 const pay=tx('pay','payment',3000,day,'posted',{card:C.id,period:'2026-12'});
 const l=build([...buy,pay]);
 assert.equal(K.invoice(l,C,'2026-12').remaining,5000);assert.equal(K.balance(l,find(l,'principal')),142000);
 assert.equal(K.budgets(l,'2026-12')[0].spent,8000);assert.equal(K.budgets(l,'2027-01')[0].held,8000);
 assert.equal(K.obligations(l,'2026-12-20',false).filter(t=>t.virtual)[0].amount,5000);
});
test('estorno não cria entrada no caixa; juros de cartão entram uma vez no orçamento',()=>{
 const p=K.parcels(C,day,8000,1,'b','Compra','Casa');
 const r=K.parcels(C,day,1000,1,'r','Estorno','Casa','refund');
 const z=K.parcels(C,day,100,1,'z','Juros','Casa','creditfee');
 const l=build([...p,...r,...z]);assert.equal(K.invoice(l,C,'2026-12').remaining,7100);assert.equal(K.balance(l,find(l,'principal')),145000);assert.equal(K.budgets(l,'2026-12')[0].spent,7100);
});
test('previsão e saldo livre separam contas e entram em risco sem previsão de receita',()=>{
 const l=build([tx('aluguel','expense',125000,'2026-12-08'),tx('energia','expense',15000,'2026-12-10'),tx('entrada','income',40000,'2026-12-12','planned',{account:'carteira'}),tx('deb','debt',55000,'2026-12-15','planned',{principal:40000}),...K.parcels(C,day,18000,1,'b','Compra','Casa')],[],[op('prefs',{id:'general',reserve:20000})]);
 assert.equal(K.projection(l,14).lowest.value,12000);assert.equal(K.projection(l,14,false).lowest.value,-28000);assert.equal(K.projection(l,14).min.principal.value,-68000);
 assert.equal(K.free(l).free,25000);assert.equal(K.projection(l,14,false,{amount:15000,account:'principal'}).lowest.value,-43000);
 assert.equal(K.balance(l,find(l,'principal')),145000);
});
test('transferência é neutra no total e permite conferir as duas pontas',()=>{
 const a=tx('tr','transfer',20000,day,'posted',{to:'carteira'});
 const l=build([a],[],[op('links',{id:'import-a',account:'principal',ref:'neg-1',tx:a.id})]);
 assert.equal(K.balance(l,find(l,'principal')),125000);assert.equal(K.balance(l,find(l,'carteira')),60000);assert.deepEqual(K.budgets(l,'2026-12'),[]);
 assert.equal(K.suggest(l,{ref:'neg-1',date:day,name:'tr',amount:-20000},'principal').kind,'known');
 assert.equal(K.suggest(l,{ref:'pos-1',date:day,name:'tr',amount:20000},'carteira').kind,'match');
});
test('previsto anterior a hoje entra na previsão hoje e baixa usa data efetiva',()=>{
 const l=build([tx('vencida','expense',100,'2026-12-01'),tx('paga','expense',200,'2026-12-01','posted',{posted:'2026-12-04'})]);
 assert.equal(K.balance(l,find(l,'principal'),'2026-12-03'),145000);
 assert.equal(K.balance(l,find(l,'principal'),'2026-12-04'),144800);
 assert.equal(K.projection(l,14).lowest.value,184700);
});
test('importa OFX e CSV com aspas, valores brasileiros e identificação de duplicidade',()=>{
 const csv=K.statement('Data;Descrição;Valor;Movimento\r\n04/12/2026;"Padaria; Centro";"26,50";despesa\r\n2026-12-05;X;123,00;Transferência');
 assert.deepEqual(csv[0],{date:'2026-12-04',name:'Padaria; Centro',amount:-2650,ref:''});
 assert.equal(csv[1].amount,null);
 assert.deepEqual(K.statement('<STMTTRN><DTPOSTED>20261204120000[-3:BRT]<TRNAMT>-26.50<FITID>sample<NAME>Padaria</STMTTRN>'),[{date:'2026-12-04',name:'Padaria',amount:-2650,ref:'sample'}]);
 const t=tx('p','expense',2650,'2026-12-04','posted',{name:'Padaria'});
 assert.equal(K.suggest(build([t]),{name:'Padaria',date:'2026-12-04',amount:-2650,ref:'sample'},'principal').kind,'match');
 assert.equal(K.suggest(build([t]),{name:'Padaria Recife',date:'2026-12-05',amount:-2650,ref:''},'principal').kind,'review');
});
test('captura é um rascunho; recupera categoria conhecida e não altera saldos',()=>{
 const initial=build(K.parcels(C,day,1500,1,'b','Cadeira','Equipamentos'));
 const x=K.capture(initial,'Cadeira de R$ 240 em 3x no Jade',day);
 assert.deepEqual(x,{name:'Cadeira',amount:24000,count:3,card:'jade',category:'Equipamentos',date:day,type:'charge'});
 assert.equal(initial.transactions.length,1);assert.equal(K.capture(initial,'Testar sem valor',day),null);
});
test('config só confirma evento financeiro devolvido integralmente pelo servidor',()=>{
 const html=require('node:fs').readFileSync('index.html','utf8');
 const code=html.slice(html.indexOf('function sc194Confirmou'),html.indexOf('var sc194UltimaConfirmacao'));
 const confirmed=new Function(code+';return sc194Confirmou')();
 const cmd={tipo:'SALVAR_CONFIG',dados:{sc196_evt_check:'{"at":1}'}};
 assert.equal(confirmed(cmd,{config:{}}),false);
 assert.equal(confirmed(cmd,{config:{sc196_evt_check:'{"at":2}'}}),false);
 assert.equal(confirmed(cmd,{config:cmd.dados}),true);
 assert.equal(confirmed({tipo:'SALVAR_CONFIG',dados:{outra:'1'}},{config:{}}),true);
});
