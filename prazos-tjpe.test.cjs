'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs');
const html=readFileSync(__dirname+'/index.html','utf8');
const source=html.split('/* — prazos em dias úteis (CPC arts. 219, 220, 224) — */')[1].split('/* — revisão espaçada')[0];

function setup(config={}){
 const data={config};
 const pad=n=>String(n).padStart(2,'0'),date=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12);};
 const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const sum=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return iso(d);};
 const h=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const keys={ 'pz-data':'2026-12-07','pz-n':'1','pz-tipo':'uteis','pz-perfil':'tjpe','pz-fer':'','pz-susp':'Sim','pz-desc':'' };
 const out={innerHTML:'',set textContent(v){this.innerHTML=v;}},messages=[];
 const api=new Function('D','iso','deISO','somaDias','pad2','DIAS','val','marcado','el','h','C','toast',
  source+'; return {calcularPrazo,semExpediente,mostrarPrazo};')(
  data,iso,date,sum,pad,['domingo','segunda','terça','quarta','quinta','sexta','sábado'],
  id=>keys[id],()=>false,()=>out,h,()=>'',x=>messages.push(x));
 return {...api,data,keys,out,messages};
}
const tjpe={perfil:'tjpe'};
test('TJPE não conta o Dia da Justiça de 08/12 e deixa o calendário geral separado',()=>{
 const a=setup();
 assert.equal(a.calcularPrazo('2026-12-07',1,'uteis',false,tjpe).fim,'2026-12-09');
 assert.equal(a.calcularPrazo('2026-12-07',1,'uteis',false,{perfil:'geral'}).fim,'2026-12-08');
 assert.equal(a.calcularPrazo('2026-12-07',1,'uteis',false).fim,'2026-12-08');
 const dje=a.calcularPrazo('2026-12-07',1,'uteis',true,tjpe);
 assert.equal(dje.pub,'2026-12-09');
 assert.equal(dje.fim,'2026-12-10');
 assert.match(a.semExpediente('2027-12-08',tjpe),/Dia da Justiça/);
});
test('TJPE observa os Corpus Christi transferidos sem também excluir a data original',()=>{
 const a=setup();
 for(const [origem,destino] of [['2026-06-04','2026-06-22'],['2027-05-27','2027-05-28']]){
  assert.equal(a.semExpediente(origem,tjpe),'');
  assert.match(a.semExpediente(destino,tjpe),/Corpus Christi \(transferido\)/);
  assert.match(a.semExpediente(origem,{perfil:'geral'}),/Corpus Christi/);
 }
 assert.equal(a.calcularPrazo('2027-05-26',1,'uteis',false,tjpe).fim,'2027-05-27');
 assert.equal(a.calcularPrazo('2027-05-27',1,'uteis',false,tjpe).fim,'2027-05-31');
 assert.equal(a.semExpediente('2027-07-16',tjpe),'','feriado municipal de Recife não deve valer para todo o estado');
 assert.match(a.semExpediente('2027-11-01',tjpe),/Expediente suspenso/);
});
test('datas manuais são preservadas; coincidência com a origem transferida tem aviso',()=>{
 const a=setup({feriados:'27/05/2027 Feriado de teste'});
 const r=a.calcularPrazo('2027-05-26',1,'uteis',false,tjpe);
 assert.equal(r.fim,'2027-05-31');
 assert.deepEqual(r.datasManuais,[{origem:'2027-05-27',destino:'2027-05-28'}]);
 Object.assign(a.keys,{'pz-data':'2027-05-26','pz-fer':a.data.config.feriados});
 a.mostrarPrazo();
 assert.match(a.out.innerHTML,/Mantive o feriado que você informou para 27\/05/);
 assert.match(a.out.innerHTML,/Corpus Christi para 28\/05/);
 assert.equal(a.data.config.feriados,'27/05/2027 Feriado de teste');
});
test('resultado TJPE informa anos faltantes e não permite criar tarefa com essa estimativa',()=>{
 const a=setup();
 const r=a.calcularPrazo('2027-12-31',1,'uteis',false,tjpe);
 assert.deepEqual(r.semCobertura,[2028]);
 a.keys['pz-data']='2027-12-31';
 a.mostrarPrazo();
 assert.match(a.out.innerHTML,/Sem calendário TJPE cadastrado para 2028/);
 assert.doesNotMatch(a.out.innerHTML,/Criar tarefa/);
 assert.match(a.out.innerHTML,/ato_n-1502-2026-pdf/);
});
test('calcular usa alterações do formulário sem modificar preferências persistidas',()=>{
 const a=setup({prazo_suspensao:'Sim',feriados:''});
 a.keys['pz-fer']='09/12/2026 Suspensão local <b>';
 a.keys['pz-susp']='Não';
 a.mostrarPrazo();
 assert.match(a.out.innerHTML,/10\/12\/2026/);
 assert.match(a.out.innerHTML,/Suspensão local &lt;b&gt;/);
 assert.deepEqual(a.data.config,{prazo_suspensao:'Sim',feriados:''});
 a.keys['pz-n']='366';
 a.mostrarPrazo();
 assert.equal(a.out.innerHTML,'');
 assert.match(a.messages.at(-1),/prazo de 1 a 365 dias/);
});
test('dias corridos respeitam a suspensão marcada em todos os dias do intervalo',()=>{
 const a=setup();
 const r=a.calcularPrazo('2026-12-19',1,'corridos',false,tjpe);
 assert.equal(r.fim,'2027-01-21');
 assert.equal(r.puladas.length,32);
 assert.equal(r.puladas[0][0],'2026-12-20');
 assert.equal(r.puladas.at(-1)[0],'2027-01-20');
});
