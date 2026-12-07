'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),K=require('./sc-treino');
const today='2026-12-05',id='11'.repeat(16),id2='22'.repeat(16);
function model(a={}){return {title:'Treino A',date:'2026-12-04',items:[{type:'strength',name:'Supino',sets:[{reps:'10',kg:'12,5'},{reps:'8',kg:'15'},{reps:'5',kg:''}]}],minutes:'45',effort:'7',...a};}
const make=(event,base,s=model(),at=1,key=id,archived=false)=>[K.prefix+event,JSON.stringify({id:key,base:base?K.prefix+base:'',at,session:s,archived})];
test('validação aceita vírgula decimal, peso em branco e cardio sem distância',()=>{
 const r=K.clean(model(),today);
 assert.deepEqual(r.items[0].sets,[{reps:10,kg:12.5},{reps:8,kg:15},{reps:5,kg:null}]);
 assert.deepEqual(K.clean(model({items:[{name:'Elíptico',type:'cardio',minutes:'12,5',km:''}]}),today).items[0],{name:'Elíptico',type:'cardio',minutes:12.5,km:null});
 assert.throws(()=>K.clean(model({date:'2026-12-06'}),today),/data até hoje/);assert.throws(()=>K.clean(model({date:'2026-02-29'}),today),/data até hoje/);
 assert.throws(()=>K.clean(model({effort:'11'}),today),/esforço/);assert.throws(()=>K.clean(model({items:[{type:'strength',name:'X',sets:[{reps:'2,3',kg:'8'}]}]}),today),/repetições/);
});
test('edições e arquivo aplicam a última revisão válida sem destruir o histórico',()=>{
 const cfg=Object.fromEntries([make('first',''),make('second','first',model({title:'Treino corrigido'}),2),make('arch','second',model({title:'Treino corrigido'}),3,id,true)]);
 const a=K.decode(cfg,today);assert.equal(a.sessions[0].archived,true);assert.equal(a.sessions[0].title,'Treino corrigido');assert.equal(K.stats(a.sessions,today).last7,0);assert.equal(K.tracks(a.sessions).length,0);
 Object.assign(cfg,Object.fromEntries([make('revive','arch',model({title:'Treino corrigido'}),4)]));const b=K.decode(cfg,today);assert.equal(b.sessions[0].archived,false);assert.equal(Object.keys(cfg).length,4);
});
test('edições concorrentes ficam contabilizadas sem duplicar sessões; ancestrais independem do relógio',()=>{
 const l=K.decode(Object.fromEntries([make('valid','first',model({title:'Aplicada'}),0),make('first','',model(),20),make('stale','first',model({title:'Concorrente'}),23),make('lost','stale',model(),24)]),today);
 assert.equal(l.sessions[0].title,'Aplicada');assert.equal(l.conflicts[0].count,2);
});
test('força compara carga, repetições e volume; sessões e tipos não são misturados',()=>{
 const s=K.decode(Object.fromEntries([
 make('first',''),make('two','',model({date:'2026-12-05',items:[{type:'strength',name:'SUPINO',sets:[{reps:5,kg:20}]},{type:'cardio',name:'Supino',minutes:10,km:2}]}),2,id2)
 ]),today).sessions;
 const [track]=K.tracks(s).filter(t=>t.type==='strength');
 assert.equal(track.points[0].top,20);assert.equal(track.points[1].top,15);assert.equal(track.points[1].reps,23);assert.equal(track.points[1].volume,245);
 assert.equal(K.tracks(s).filter(t=>t.type==='cardio')[0].points[0].pace,5);
});
test('frequência exclui arquivo e não transforma sessões sem duração em histórico inventado',()=>{
 const last=K.clean(model({date:today,minutes:null}),today);
 const s=[last,{...last,date:'2026-11-20',minutes:25},{...last,date:'2026-11-05',minutes:35},{...last,date:today,minutes:50,archived:true}];
 const b=K.stats(s,today);assert.deepEqual([b.last7,b.last28,b.minutes],[1,2,25]);assert.deepEqual(b.blocks.map(x=>x.count),[0,1,0,1]);
});
test('treino e finanças exigem evento exato na resposta antes de indicar sincronização',()=>{
 const html=require('node:fs').readFileSync('index.html','utf8'),code=html.slice(html.indexOf('function sc194Confirmou'),html.indexOf('var sc194UltimaConfirmacao'));
 const confirm=new Function(code+';return sc194Confirmou')();
 for(const prefix of ['sc196','sc197']){const key=prefix+'_evt_demo',cmd={tipo:'SALVAR_CONFIG',dados:{[key]:'valor'}};assert.equal(confirm(cmd,{}),false);assert.equal(confirm(cmd,{config:{[key]:'outro'}}),false);assert.equal(confirm(cmd,{config:cmd.dados}),true);}
 const loader=require('node:fs').readFileSync('sc-abertura.js','utf8');
 assert.match(loader,/sc-treino-ui\.js\?v=2026-12-07c/);
 assert.doesNotMatch(html,/<script src="\.\/sc-treino/);
});

test('observações são opcionais, independentes por exercício e preservadas ao reler o histórico',()=>{
 const a=model(),saved=model({notes:'Geral',items:[{...a.items[0],note:'  Pegada neutra\r\nControlar descida  '},{type:'cardio',name:'Bike',minutes:10,note:'Leve'},{...a.items[0],note:'  '}]});
 const {sessions:[s]}=K.decode(Object.fromEntries([make('anotado','',saved)]),today);
 assert.equal(s.notes,'Geral');
 assert.deepEqual(s.items.map(x=>x.note),['Pegada neutra\nControlar descida','Leve',undefined]);
 assert.equal(K.exerciseNote('x'.repeat(500)).length,300);
 assert.equal(K.exerciseNote({text:'não é uma nota'}),'');
});
