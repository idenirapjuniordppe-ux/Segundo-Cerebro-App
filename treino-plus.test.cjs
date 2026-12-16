'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),K=require('./sc-treino'),P=require('./sc-treino-plus');
const day='2026-12-05',id='1'.repeat(32);const T=P.normalize('tpl',{name:'A',items:[{type:'strength',name:'Supino',rest:'90',sets:'3',reps:'8',warm:'1'}]});
function conf(kind,value,deleted=false,key=id,at=1){return [P.prefix+key,JSON.stringify({kind,id:key,value,at,deleted})];}
test('ficha não vira sessão; concluir preserva apenas dados realizados e vínculo do plano',()=>{
 const d=P.makeDraft(T,{id,plan:'2'.repeat(32),date:day,time:1000});
 assert.equal(P.plannedSets(T),4);assert.throws(()=>P.completedDraft(d,day,2000),/Conclua/);
 d.items[0].series[0]={status:'done',reps:10,kg:20,tag:'warmup'};d.items[0].series[1]={status:'done',reps:8,kg:30,tag:'work'};
 d.items[0].series[2].status='skip';const s=P.completedDraft(d,day,121000);
 assert.equal(s.planId,'2'.repeat(32));assert.equal(s.planned.total,4);assert.equal(s.minutes,2);assert.equal(P.finishCount(s),2);assert.equal(s.items[0].sets[0].tag,'warmup');
});
test('modelo separa cardio e mantém parciais com a duração informada',()=>{
 const t=P.normalize('tpl',{name:'Cardio',items:[{name:'Corrida',type:'cardio',sport:'corrida',rest:'0'}]});
 const d=P.makeDraft(t,{id,date:day,time:0});d.items[0].series[0]={status:'done',minutes:'12',km:'2',laps:[{minutes:5.5,km:1},{minutes:6.5,km:1}]};
 const s=P.completedDraft(d,day,720000);assert.deepEqual(s.items[0],{name:'Corrida',type:'cardio',sport:'corrida',minutes:12,km:2,laps:[{minutes:5.5,km:1},{minutes:6.5,km:1}]});
});
test('recorde compara repetições iguais, agrupa apelidos e ignora aquecimento e variações',()=>{
 const st=P.state(Object.fromEntries([conf('alias',{from:'supino',to:'supino barra',name:'Supino barra',type:'strength'})]));
 const ss=[{id:'a',date:day,items:[{type:'strength',name:'Supino barra',sets:[{reps:8,kg:30},{reps:8,kg:90,tag:'warmup'},{reps:3,kg:55}]}]},
 {id:'b',date:'2026-11-30',items:[{type:'strength',name:'Supino',sets:[{reps:8,kg:27.5},{reps:8,kg:50,tag:'drop'}]}]},
 {id:'c',date:'2026-11-29',items:[{type:'strength',name:'Supino halteres',sets:[{reps:8,kg:40}]}]}];
 const groups=P.recordList(st,ss);assert.equal(groups.length,2);const x=P.compare(groups.find(x=>x.key==='supino barra'),8);
 assert.deepEqual([x.best,x.last.kg,x.previous.kg],[30,30,27.5]);assert.equal(P.compare(groups.find(x=>x.key==='supino barra'),3).best,55);
});
test('renomear não modifica histórico original e agenda não cria registro realizado',()=>{
 const id2='2'.repeat(32);
 const st=P.state(Object.fromEntries([conf('tpl',T),conf('plan',{tpl:id,date:day,time:'18:00',status:'scheduled'},false,id2)]));
 assert.equal(st.tpl.size,1);assert.equal(st.plan.get(id2).status,'scheduled');assert.equal(K.decode({},day).sessions.length,0);
 assert.throws(()=>P.normalize('plan',{tpl:id,date:day,time:'24:00',status:'scheduled'}),/horário/);
});
test('revisão semanal distingue modalidades e não conta arquivados',()=>{
 const s=[{date:'2026-12-01',items:[{name:'Caminhada',type:'cardio',minutes:21,km:3.5}]},{date:'2026-12-03',items:[{name:'Corrida',type:'cardio',minutes:28,km:5}]},{date:day,items:[{type:'strength'}]},{date:day,archived:true,items:[{type:'cardio',minutes:99,km:55}]}];
 const w=P.week(s,day);assert.equal(w.start,'2026-11-30');assert.equal(w.end,'2026-12-06');assert.equal(w.count,3);assert.equal(w.km,8.5);assert.equal(w.cardioMinutes,49);assert.equal(w.by.corrida.count,1);
});
test('TCX usa as voltas; GPX calcula sem guardar coordenadas; duplicidade vem antes de gravar',()=>{
 const parser=new (new JSDOM('').window.DOMParser)();
 const a=P.fromXML('<TrainingCenterDatabase xmlns="urn:tcx"><Activities><Activity Sport="Running"><Id>2026-12-05T14:00:00Z</Id><Lap StartTime="2026-12-05T14:00:00Z"><TotalTimeSeconds>330</TotalTimeSeconds><DistanceMeters>1000</DistanceMeters></Lap></Activity></Activities></TrainingCenterDatabase>',parser)[0];
 assert.deepEqual([a.date,a.items[0].sport,a.items[0].minutes,a.items[0].km,a.items[0].laps.length],[day,'corrida',5.5,1,1]);
 assert.equal(P.duplicate(a,[a]),true);
 const g=P.fromXML('<gpx xmlns="urn:gpx"><trk><name>Bike</name><type>cycling</type><trkseg><trkpt lat="0" lon="0"><time>2026-12-05T15:00:00Z</time></trkpt><trkpt lat="0" lon="0.009"><time>2026-12-05T15:04:00Z</time></trkpt></trkseg></trk></gpx>',parser)[0];
 assert.equal(g.items[0].sport,'bike');assert.equal(g.items[0].minutes,4);assert(g.items[0].km>.99);assert(!JSON.stringify(g).includes('trkpt'));
 assert.throws(()=>P.fromXML('<!DOCTYPE gpx><gpx/>',parser),/inválido/);
});
test('PDF extrai ficha de musculação em formatos compactos e com detalhes em linha separada',()=>{
 const a=P.fromPDFText('Ficha A\nSupino reto 3x12 30 kg\nRemada baixa\n4 séries de 10 repetições\nDesenvolvimento 3 × 8', 'Ficha de superiores.pdf');
 assert.equal(a.name,'Ficha de superiores');
 assert.deepEqual(a.items.map(x=>[x.name,x.sets,x.reps,x.kg||'']),[['Supino reto',3,12,30],['Remada baixa',4,10,''],['Desenvolvimento',3,8,'']]);
 assert.equal(P.normalize('tpl',a).items.length,3);
});
test('PDF não inventa exercícios quando o arquivo não contém texto estruturado',()=>{
 assert.throws(()=>P.fromPDFText('Ficha de treino\nAcademia\nAluno: João','Ficha.pdf'),/texto selecionável/);
 assert.throws(()=>P.fromPDFText('Supino 0x12','Ficha.pdf'),/séries/);
});
test('CSV neutraliza conteúdo de fórmula e inclui informação de arquivo',()=>{
 const s=K.clean({title:'=cmd',date:day,items:[{type:'strength',name:'Supino',sets:[{reps:8,kg:30}]}]},day);
 assert.match(P.csv([{...s,archived:true}]),/"'=cmd"/);assert.match(P.csv([{...s,archived:true}]),/"Sim"/);
});
test('exercícios extras e novas séries não alteram dados anteriores nem o total original da ficha',()=>{
 const d=P.makeDraft(T,{id,date:day,time:1000});d.items[0].series[1]={status:'done',reps:'8',kg:'30',tag:'work'};
 const a=P.addExercise(d,{type:'strength',name:'Remada',sets:1,reps:1,warm:0,rest:60});
 assert.equal(a.focus,1);assert.equal(a.items.length,2);assert.equal(d.items.length,1);
 assert.equal(a.items[0].series[1].kg,'30');
 const b=P.addSet(a,1);assert.equal(b.items[1].series.length,2);assert.equal(b.items[1].series[0].status,'todo');
 b.items[1].series[0]={status:'done',reps:'9',kg:'22,5',tag:'work'};
 const s=P.completedDraft(b,day,121000);assert.equal(s.planned.total,4);
 assert.deepEqual(s.items.map(x=>[x.name,x.sets.length,x.sets[0].kg]),[['Supino',1,30],['Remada',1,22.5]]);
});

test('substituir exercício preserva séries já realizadas e transfere apenas as pendentes',()=>{
 const d=P.makeDraft(T,{id,date:day,time:1000});
 d.items[0].series[0]={tag:'warmup',status:'done',reps:'10',kg:'20'};
 d.items[0].series[1]={tag:'work',status:'done',reps:'8',kg:'30'};
 d.items[0].series[2]={tag:'work',status:'todo',reps:'8',kg:'30'};
 d.items[0].series[3]={tag:'work',status:'todo',reps:'8',kg:'30'};
 const n=P.replaceExercise(d,0,{name:'Supino com halteres',reps:'10',kg:'16',rest:75});
 assert.equal(d.items[0].name,'Supino');
 assert.deepEqual(n.items.map(x=>[x.name,x.series.length]),[['Supino',2],['Supino com halteres',2]]);
 assert.deepEqual(n.items[0].series.map(x=>[x.status,x.kg]),[['done','20'],['done','30']]);
 assert(n.items[1].series.every(x=>x.status==='todo'&&x.reps==='10'&&x.kg==='16'));
 assert.equal(n.originalPlanned,4);
 const saved=P.completedDraft(n,day,121000);
 assert.deepEqual(saved.items.map(x=>[x.name,x.sets.length]),[['Supino',2]]);
 const allDone={...n,items:n.items.map(x=>({...x,series:x.series.map(z=>({...z,status:'done'}))}))};
 assert.deepEqual(P.completedDraft(allDone,day,121000).items.map(x=>x.name),['Supino','Supino com halteres']);
});
test('4x e 4× criam um lote independente e respeitam o limite sem inclusão parcial',()=>{
 const d=P.makeDraft(T,{id,date:day,time:1000});
 d.items[0].series[1]={status:'done',reps:'8',kg:'30',tag:'work'};
 const b=P.addSet(d,0,'4x');
 assert.deepEqual(['4','4x','4×','4 X','0','25','4x8'].map(v=>K.seriesCount(v)),[4,4,4,4,null,null,null]);
 assert.equal(b.items[0].series.length,8);assert.equal(d.items[0].series.length,4);
 assert.deepEqual(b.items[0].series[1],{status:'done',reps:'8',kg:'30',tag:'work'});
 assert(b.items[0].series.slice(-4).every(s=>s.status==='todo'&&s.reps===''));
 assert.equal(b.originalPlanned,4);
 assert.throws(()=>P.addSet(b,0,'20×'),/Restam 16/);
 assert.equal(P.normalize('tpl',{name:'A',items:[{name:'Supino',type:'strength',sets:'4×',reps:8,warm:0,rest:60}]}).items[0].sets,4);
});

test('séries iguais formam um bloco compacto que preserva ordem, acréscimos e cargas diferentes',()=>{
 const base=[{reps:10,kg:30},{reps:'10',kg:'30,0'},{reps:10,kg:30},{reps:10,kg:30},{reps:8,kg:32.5}];
 const g=K.seriesBlocks(base);
 assert.deepEqual(g.map(x=>[x.start,x.end,x.qty]),[[0,4,4],[4,5,1]]);
 assert.equal(K.clean({title:'A',date:day,items:[{name:'Supino',type:'strength',sets:K.expandBlocks([{qty:'4×',reps:10,kg:30}])}]},day).items[0].sets.length,4);
 assert.throws(()=>K.expandBlocks([{qty:24},{qty:1}]),/24 séries/);
});
test('alterar quantidade de bloco ao vivo preserva séries concluídas',()=>{
 const d=P.makeDraft(T,{id,date:day,time:1000});
 d.items[0].series[1]={tag:'work',status:'done',reps:'8',kg:'30'};
 d.items[0].series[2]={tag:'work',status:'todo',reps:'8',kg:'30'};
 d.items[0].series[3]={tag:'work',status:'todo',reps:'8',kg:'30'};
 const n=P.resizeBlock(d,0,1,4,'4×');
 assert.equal(n.items[0].series.length,5);assert.equal(n.originalPlanned,4);
 assert.equal(n.items[0].series[1].status,'done');assert.equal(n.items[0].series[4].kg,'30');
 const m=P.resizeBlock(n,0,1,5,1);assert.equal(m.items[0].series.length,2);assert.equal(m.items[0].series[1].status,'done');
});
test('6-8 é salvo como faixa, sem inventar repetições ou recorde exato',()=>{
 const result=K.clean({title:'Treino A',date:day,items:[{type:'strength',name:'Afundo Smith',sets:K.expandBlocks([{qty:'3',reps:'6-8',kg:'40'}])}]},day);
 const ex=result.items[0];
 assert.deepEqual(ex.sets,[{reps:'6-8',kg:40},{reps:'6-8',kg:40},{reps:'6-8',kg:40}]);
 assert.equal(K.seriesBlocks(ex.sets)[0].qty,3);
 const points=K.tracks([{...result,id,archived:false}])[0].points[0];
 assert.deepEqual([points.reps,points.repsRange,points.volume,points.volumeRange,points.top],[null,[18,24],null,[720,960],40]);
 assert.equal(P.recordList(P.state(),[{...result,id,archived:false}]).length,0);
 assert.match(P.csv([result]),/"6-8"/);
 assert.deepEqual(['6–8','6 — 8','6-8','8-8','8-6','6-0','6-501','6 a','8,0'].map(K.repetitions),['6-8','6-8','6-8',8,null,null,null,null,8]);
 const t=P.normalize('tpl',{name:'Ficha A',items:[{name:'Afundo Smith',type:'strength',sets:3,reps:'6-8',kg:40,warm:0,rest:60}]});
 const d=P.makeDraft(t,{id,date:day,time:1000});
 assert.equal(d.items[0].series[0].reps,'6-8');
 d.items[0].series.forEach(x=>x.status='done');
 assert.equal(P.completedDraft(d,day,61000).items[0].sets[0].reps,'6-8');
});

test('CSV inclui observações de força e cardio junto às linhas existentes sem alterar as faixas',()=>{
 const s=K.clean({title:'Treino A',date:day,items:[
  {type:'strength',name:'Afundo Smith',sets:[{reps:'6-8',kg:40},{reps:'6-8',kg:40}],note:'Pausa no fundo; ritmo "lento"\nSem impulso'},
  {type:'cardio',name:'Corrida',sport:'corrida',minutes:12,km:2,note:'=1+1'},
  {type:'strength',name:'Flexão',sets:[{reps:10}]}
 ]},day);
 const rows=P.csv([s]).split('\r\n');
 assert.equal(rows.length,5);
 assert.match(rows[0],/;"Arquivado";"Observação do exercício"$/);
 for(const [i,row] of rows.slice(1,3).entries()){
  assert.match(row,new RegExp('"Afundo Smith";"'+(i+1)+'";"trabalho";"6-8";"40"'));
  assert.match(row,/;"Não";"Pausa no fundo; ritmo ""lento""\nSem impulso"$/);
 }
 assert.match(rows[3],/;"Corrida";.*;"12";"2";"Não";"'=1\+1"$/);
 assert.match(rows[4],/;"Flexão";.*;"Não";""$/);
});

test('Max é preservado em ficha, treino ao vivo, histórico e CSV sem inventar número',()=>{
 const t=P.normalize('tpl',{name:'Ficha B',items:[{name:'Stiff',type:'strength',sets:3,reps:'Max',kg:70,warm:0,rest:60}]});
 assert.equal(t.items[0].reps,'Max');
 const d=P.makeDraft(t,{id,date:day,time:1000});
 for(const z of d.items[0].series){assert(P.validSeries(d.items[0],z));z.status='done';}
 const s={...P.completedDraft(d,day,61000),id};
 assert.deepEqual(s.items[0].sets.map(x=>[x.reps,x.kg]),Array(3).fill(['Max',70]));
 assert.equal(K.seriesBlocks(s.items[0].sets).length,1);
 assert.equal(K.repBounds('Max'),null);
 assert.deepEqual(['Max','MÁX.','máximo','AMRAP','máx 10'].map(K.repetitions),['Max','Max','Max','Max',null]);
 const p=K.tracks([s])[0].points[0];
 assert.deepEqual([p.sets,p.top,p.reps,p.volume,p.repsUnknown,p.volumeUnknown],[3,70,null,null,true,true]);
 assert.equal(P.recordList(P.state(),[s]).length,0);
 assert.match(P.csv([s]),/"Stiff";"3";"trabalho";"Max";"70"/);
 const mixed={...s,items:[{...s.items[0],sets:[{reps:'Max',kg:null},{reps:10,kg:20}]}]};
 const q=K.tracks([mixed])[0].points[0];
 assert.equal(q.reps,null);assert.equal(q.volume,200);
});
