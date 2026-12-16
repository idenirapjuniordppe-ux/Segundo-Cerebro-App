(function(root,f){const api=f(typeof module==='object'&&module.exports?require('./sc-treino'):root.SC197);if(typeof module==='object'&&module.exports)module.exports=api;else root.SC198=api;})(typeof window==='object'?window:globalThis,function(K){
'use strict';
const prefix='sc198_evt_',idOk=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const types=['strength','cardio'],sports=['corrida','caminhada','bike','outro'],setTags=['work','warmup','drop'];
const kinds=['tpl','plan','alias','goal'];
function title(x,max=90){return String(x??'').trim().slice(0,max);}
function goalVal(x){return K.number(x,0,28,true);}
function normalize(kind,v){
 if(kind==='tpl'){
  const name=title(v?.name),notes=title(v?.notes,1000);
  if(!name||!Array.isArray(v?.items)||!v.items.length||v.items.length>30)throw Error('Informe uma ficha e até 30 exercícios.');
  const items=v.items.map(x=>{
   const name=title(x.name),type=types.includes(x.type)?x.type:'',rest=K.number(x.rest,0,900,true);
   const count=K.seriesCount(x.sets,16),reps=K.repetitions(x.reps),warm=K.number(x.warm??0,0,5,true);
   if(!name||!type||rest===null||type==='strength'&&(!count||!reps||warm===null))throw Error('Confira nomes, séries, repetições, aquecimento e descanso (0 a 900 s).');
   const note=K.exerciseNote(x.note),optional=note?{note}:{};
   if(type==='cardio')return {name,type,rest,...optional,sport:sports.includes(x.sport)?x.sport:'outro'};
   const raw=String(x.kg??'').trim(),kg=raw?K.number(raw,0,2000):null;
   if(raw&&kg===null)throw Error('Informe um peso válido ou deixe em branco.');
   return {name,type,sets:count,reps,rest,warm,...optional,...(kg==null?{}:{kg})};
  });
  return {name,notes,items};
 }
 if(kind==='plan'){
  if(!K.iso(v?.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)||!idOk(v.tpl)||!['scheduled','skipped'].includes(v.status))throw Error('Escolha ficha, data e horário válidos.');
  return {date:v.date,time:v.time,tpl:v.tpl,status:v.status};
 }
 if(kind==='alias'){
  const from=K.norm(v?.from),to=K.norm(v?.to),name=title(v?.name);
  if(!from||!to||from===to||!name||!types.includes(v?.type))throw Error('Informe dois nomes distintos do mesmo exercício.');
  return {from,to,name,type:v.type};
 }
 if(kind==='goal'){
  const count=goalVal(v?.count);if(count===null)throw Error('Informe de 0 a 28 sessões por semana.');return {count};
 }
 throw Error('Tipo inválido.');
}
function state(config={}){
 const result=Object.fromEntries(kinds.map(k=>[k,new Map()]));
 const ev=[];
 for(const [k,s] of Object.entries(config))if(k.startsWith(prefix)){try{const v=JSON.parse(s);if(idOk(v.id)&&kinds.includes(v.kind)&&Number.isSafeInteger(v.at)){
  ev.push({...v,value:v.deleted?null:normalize(v.kind,v.value),key:k});}}catch(_){}}
 ev.sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));
 for(const v of ev){if(v.deleted)result[v.kind].delete(v.id);else result[v.kind].set(v.id,{...v.value,id:v.id,rev:v.key});}
 return result;
}
function aliasFor(st,type,name){
 let key=K.norm(name);const seen=new Set();
 for(let i=0;i<25;i++){if(seen.has(key))break;seen.add(key);const map=[...st.alias.values()].filter(v=>v.type===type&&v.from===key).at(-1);if(!map)return {key,name};key=map.to;name=map.name;}
 return {key,name};
}
function recordList(st,sessions){
 const map=new Map();
 for(const s of sessions.filter(v=>!v.archived))for(const x of s.items){
  if(x.type!=='strength')continue;const a=aliasFor(st,x.type,x.name);
  if(!map.has(a.key))map.set(a.key,{key:a.key,name:a.name,points:[]});const t=map.get(a.key);
  for(const z of x.sets)if((z.tag??'work')==='work'&&z.kg!==null&&Number.isInteger(z.reps))t.points.push({kg:z.kg,reps:z.reps,id:s.id,date:s.date,title:s.title,updated:s.updated||0});
 }
 return [...map.values()].filter(t=>t.points.length).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
function compare(track,reps){
 const vals=track.points.filter(z=>z.reps===reps).sort((a,b)=>b.date.localeCompare(a.date)||b.updated-a.updated||b.kg-a.kg);
 const seen=new Set();const unique=vals.filter(z=>{if(seen.has(z.id))return false;seen.add(z.id);return true;});
 return {last:unique[0]||null,previous:unique[1]||null,best:vals.length?Math.max(...vals.map(x=>x.kg)):null,points:unique};
}
function plannedSets(tpl){return tpl.items.reduce((n,x)=>n+(x.type==='strength'?x.sets+x.warm:1),0);}
function makeDraft(tpl,{id,plan='',time,date}){
 return {id,template:tpl.name,plan,date,started:time,pausedAt:0,pausedTotal:0,deadline:0,notes:tpl.notes||'',originalPlanned:plannedSets(tpl),items:tpl.items.map(x=>({...x,
  series:x.type==='cardio'?[{tag:'work',status:'todo',minutes:'',km:'',laps:[]}]:Array.from({length:x.sets+x.warm},(_,i)=>({tag:i<x.warm?'warmup':'work',status:'todo',reps:i<x.warm?'':String(x.reps),kg:i<x.warm||x.kg==null?'':String(x.kg)}))}))};
}
function addExercise(d,input){
 if(d.items.length>=40)throw Error('Até 40 exercícios por sessão.');
 const item=normalize('tpl',{name:'Exercício adicional',items:[input]}).items[0];
 const planned=d.originalPlanned??d.items.reduce((n,x)=>n+x.series.length,0);
 const extra=item.type==='cardio'?{...item,series:[{tag:'work',status:'todo',minutes:'',km:'',laps:[]}]}:
  {...item,series:Array.from({length:item.sets},()=>({tag:'work',status:'todo',reps:'',kg:''}))};
 return {...d,originalPlanned:planned,focus:d.items.length,items:[...d.items,extra]};
}
function replaceExercise(d,i,input){
 const old=d.items[i];if(!old||!['strength','cardio'].includes(old.type))throw Error('Exercício não encontrado.');
 const name=title(input?.name);if(!name)throw Error('Informe o nome do exercício substituto.');
 const closed=old.series.filter(x=>x.status!=='todo'),pending=old.series.filter(x=>x.status==='todo');
 let next;
 if(old.type==='strength'){
  const reps=K.repetitions(input?.reps),raw=String(input?.kg??'').trim(),kg=raw?K.number(raw,0,2000):null,rest=K.number(input?.rest??old.rest,0,900,true);
  if(!reps||raw&&kg===null||rest===null)throw Error('Confira repetições, carga e descanso do novo exercício.');
  const count=pending.length||old.series.length||1;
  next={name,type:'strength',sets:count,reps,rest,warm:0,...(kg==null?{}:{kg}),series:Array.from({length:count},(_,j)=>({tag:pending[j]?.tag||'work',status:'todo',reps:String(reps),kg:kg==null?'':String(kg)}))};
 }else{
  const rest=K.number(input?.rest??old.rest,0,900,true);if(rest===null)throw Error('Informe descanso entre 0 e 900 segundos.');
  const sport=sports.includes(input?.sport)?input.sport:'outro';
  next={name,type:'cardio',sport,rest,series:[{tag:'work',status:'todo',minutes:'',km:'',laps:[]}]};
 }
 const items=d.items.slice();items.splice(i,1,...(closed.length?[{...old,series:closed},next]:[next]));
 const extraPlan=!pending.length?next.series.length:0;
 return {...d,originalPlanned:(d.originalPlanned??d.items.reduce((n,x)=>n+x.series.length,0))+extraPlan,focus:i+(closed.length?1:0),items};
}
function addSet(d,i,quantity=1){
 const item=d.items[i],count=K.seriesCount(quantity);
 if(!item||item.type!=='strength')throw Error('Escolha um exercício de força.');
 if(count===null)throw Error('Informe de 1 a 24 séries. Ex.: 4×.');
 if(item.series.length+count>24)throw Error('Limite de 24 séries por exercício. Restam '+(24-item.series.length)+' vagas.');
 const planned=d.originalPlanned??d.items.reduce((n,x)=>n+x.series.length,0);
 const newRows=Array.from({length:count},()=>({tag:'work',status:'todo',reps:'',kg:''}));
 return {...d,originalPlanned:planned,focus:i,items:d.items.map((x,j)=>i===j?{...x,series:[...x.series,...newRows]}:x)};
}
function resizeBlock(d,i,start,end,quantity){
 const x=d.items[i],count=K.seriesCount(quantity);
 if(!x||x.type!=='strength'||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>x.series.length||count===null)throw Error('Informe de 1 a 24 séries neste bloco.');
 const old=x.series.slice(start,end),locked=old.filter(y=>y.status!=='todo').length;
 if(count<locked)throw Error('O bloco já tem '+locked+' série(s) concluídas ou puladas. Reabra antes de reduzir.');
 if(x.series.length-old.length+count>24)throw Error('Limite de 24 séries por exercício.');
 const next=old.slice();
 for(let j=next.length-1;j>=0&&next.length>count;j--)if(next[j].status==='todo')next.splice(j,1);
 while(next.length<count)next.push({...old.find(y=>y.status==='todo')||old[0],status:'todo'});
 const originalPlanned=d.originalPlanned??d.items.reduce((n,item)=>n+item.series.length,0);
 return {...d,originalPlanned,focus:i,items:d.items.map((item,j)=>j===i?{...x,series:[...x.series.slice(0,start),...next,...x.series.slice(end)]}:item)};
}
function validSeries(x,s){
 if(x.type==='cardio')return K.number(s.minutes,.01,1440)!==null&&(!String(s.km??'').trim()||K.number(s.km,.001,1000)!==null);
 return K.repetitions(s.reps)!==null&&(!String(s.kg??'').trim()||K.number(s.kg,0,2000)!==null);
}
function completedDraft(d,day,now){
 const items=d.items.map(x=>{
  const f=x.series.filter(z=>z.status==='done'&&validSeries(x,z));if(!f.length)return null;
  if(x.type==='cardio'){
   const minutes=f.reduce((a,b)=>a+Number(String(b.minutes).replace(',','.')),0);
   const km=f.every(z=>z.km!=='')?f.reduce((a,b)=>a+Number(String(b.km).replace(',','.')),0):null;
   return {name:x.name,type:'cardio',sport:x.sport,note:x.note,minutes:Number(minutes.toFixed(3)),km:km===null?null:Number(km.toFixed(3)),laps:f.flatMap(s=>s.laps||[])};
  }
  return {name:x.name,type:'strength',note:x.note,sets:f.map(s=>({reps:s.reps,kg:s.kg,tag:s.tag}))};
 }).filter(Boolean);
 if(!items.length)throw Error('Conclua pelo menos uma série ou um cardio para finalizar o treino.');
 const seconds=Math.max(0,(d.pausedAt||now)-d.started-d.pausedTotal)/1000;
 const mins=Math.max(.01,Math.min(1440,Math.round(seconds/60*100)/100));
 return K.clean({title:d.template,date:d.date,minutes:mins,notes:d.notes,items,planId:d.plan,planned:{template:d.template,total:d.originalPlanned??d.items.reduce((n,x)=>n+x.series.length,0)}},day);
}
function finishCount(s){return s.items.reduce((n,x)=>n+(x.type==='strength'?x.sets.length:1),0);}
function week(sessions,endDay){
 const at=new Date(endDay+'T00:00:00Z'),shift=(at.getUTCDay()+6)%7,start=K.add(endDay,-shift),end=K.add(start,6);
 const visible=sessions.filter(s=>!s.archived&&s.date>=start&&s.date<=end);
 const days=Array.from({length:7},(_,i)=>({date:K.add(start,i),count:0}));const by=Object.fromEntries(sports.map(s=>[s,{minutes:0,km:0,count:0}]));
 for(const session of visible){
  days.find(x=>x.date===session.date).count++;
  for(const e of session.items.filter(x=>x.type==='cardio')){
   const sport=e.sport||(/corr|run/i.test(K.norm(e.name))?'corrida':/cam|walk/i.test(K.norm(e.name))?'caminhada':/bic|bike|cicl/i.test(K.norm(e.name))?'bike':'outro');
   const t=by[sport];t.minutes+=e.minutes;t.km+=e.km??0;t.count++;
  }
 }
 return {start,end,days,by,count:visible.length,cardioMinutes:Object.values(by).reduce((a,b)=>a+b.minutes,0),km:Object.values(by).reduce((a,b)=>a+b.km,0)};
}
function calcDistance(a,b){
 const rad=v=>v*Math.PI/180,d1=rad(b.lat-a.lat),d2=rad(b.lon-a.lon),m=Math.sin(d1/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(d2/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,m))));
}
function localDay(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fromXML(raw,parser){
 if(typeof raw!=='string'||raw.length>1800000||/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Arquivo inválido ou maior que 1,8 MB.');
 const xml=parser.parseFromString(raw,'application/xml');
 const children=(el,n)=>Array.from(el.getElementsByTagNameNS('*',n)),first=(el,n)=>children(el,n)[0]?.textContent?.trim()||'';
 if(children(xml,'parsererror').length)throw Error('Arquivo GPX ou TCX inválido.');
 const kind=xml.documentElement?.localName?.toLowerCase();if(!['gpx','trainingcenterdatabase'].includes(kind))throw Error('Escolha um GPX ou TCX.');
 const round=(n,f=1000)=>Math.round(n*f)/f;
 const getSport=x=>/run|corr/i.test(x)?'corrida':/walk|cam/i.test(x)?'caminhada':/bike|bik|cicl|cycl/i.test(x)?'bike':'outro';
 const rows=kind==='gpx'?children(xml,'trk'):children(xml,'Activity');if(!rows.length||rows.length>30)throw Error('O arquivo deve ter de 1 a 30 atividades.');
 return rows.map(r=>{
  const sport=getSport(kind==='gpx'?first(r,'type'):r.getAttribute('Sport')||''),name=title(first(r,'name')||(sport==='outro'?'Cardio importado':sport[0].toUpperCase()+sport.slice(1)));
  let time=Infinity,seconds=0,km=0,laps=[];
  if(kind==='trainingcenterdatabase'){
   time=Date.parse(first(r,'Id'));
   for(const l of children(r,'Lap')){const start=Date.parse(l.getAttribute('StartTime')||'');if(Number.isFinite(start))time=Number.isFinite(time)?Math.min(time,start):start;
    const t=Number(first(l,'TotalTimeSeconds')),m=Number(first(l,'DistanceMeters'))/1000;
    if(t>0&&t<=86400&&m>=0&&m<=1000){seconds+=t;km+=m;laps.push({minutes:round(t/60),km:m>0?round(m):null});}}
  }else{
   for(const seg of children(r,'trkseg')){let prior=null;
    for(const p of children(seg,'trkpt')){const lat=Number(p.getAttribute('lat')),lon=Number(p.getAttribute('lon')),at=Date.parse(first(p,'time'));
     if(!p.hasAttribute('lat')||!p.hasAttribute('lon')||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180){prior=null;continue;}
     if(Number.isFinite(at)){time=Math.min(time,at);if(prior&&Number.isFinite(prior.at)&&at>prior.at)seconds+=(at-prior.at)/1000;}
     if(prior)km+=calcDistance(prior,{lat,lon});prior={lat,lon,at};
    }
   }
  }
  if(!Number.isFinite(time)||!Number.isFinite(seconds)||seconds<1||seconds>86400||km>1000)throw Error('Uma atividade não tem data/duração válida. Confira o arquivo.');
  const date=localDay(new Date(time)),minutes=round(seconds/60),distance=km>0?round(km):null;
  return {title:name,date,minutes,items:[{name,type:'cardio',sport,minutes,km:distance||null,laps:laps.slice(0,100)}],fingerprint:['cardio',date,Math.round(seconds),distance||0].join(':')};
 });
}
function fromPDFText(raw,filename='Ficha importada'){
 if(typeof raw!=='string'||raw.length>250000)throw Error('O texto extraído do PDF é inválido ou muito extenso.');
 const lines=raw.replace(/\u00a0/g,' ').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
 const cleanName=x=>String(x||'').replace(/[|•·]+/g,' ').replace(/\s+/g,' ').replace(/^[-–—:;,\s]+|[-–—:;,\s]+$/g,'').trim().slice(0,90);
 const parse=line=>{
  let m=line.match(/(\d{1,2})\s*[x×]\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?|max|máx(?:imo)?)/i);
  if(!m)m=line.match(/(\d{1,2})\s*s[eé]ries?\s*(?:de|[:x×-])?\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?|max|máx(?:imo)?)/i);
  if(!m){
   const a=line.match(/s[eé]ries?\s*[:=-]?\s*(\d{1,2})/i),b=line.match(/(?:reps?|repeti(?:ção|ções))\s*[:=-]?\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?|max|máx(?:imo)?)/i);
   if(a&&b){m=[a[0]+' '+b[0],a[1],b[1]];m.index=a.index;}
  }
  if(!m)return null;
  const sets=Number(m[1]),reps=String(m[2]).replace(/\s+/g,'').replace('–','-').replace(/^máx(?:imo)?$/i,'Max');
  const kgMatch=line.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?)/i);
  let name=line.replace(m[0],' ').replace(/\b(?:s[eé]ries?|reps?|repeti(?:ção|ções))\b/ig,' ').replace(/\d+(?:[.,]\d+)?\s*(?:kg|quilos?)/ig,' ').replace(/[|•·]+/g,' ').replace(/\s+/g,' ');
  if(Number.isInteger(m.index)&&m.index>=0)name=line.slice(0,m.index)+' '+line.slice(m.index+m[0].length);
  name=name.replace(/\d+(?:[.,]\d+)?\s*(?:kg|quilos?)/ig,' ').replace(/\b(?:s[eé]ries?|reps?|repeti(?:ção|ções))\b/ig,' ');
  return {name:cleanName(name),sets,reps,kg:kgMatch?kgMatch[1].replace(',','.'):''};
 };
 const items=[];let pending='';
 for(const line of lines){
  if(/^(?:p[aá]gina\s+)?\d+(?:\s*\/\s*\d+)?$/i.test(line))continue;
  const found=parse(line);
  if(found){
   const name=found.name||pending;pending='';
   if(name)items.push({name,type:'strength',sets:found.sets,reps:found.reps,kg:found.kg,rest:90,warm:0});
   continue;
  }
  if(line.length<=90&&!/^(?:ficha|treino|academia|instrutor|aluno|data|descanso|observa[cç][oõ]es?|s[eé]ries?|repeti[cç][oõ]es?|exerc[ií]cios?)\b/i.test(line)&&!/^\d/.test(line))pending=cleanName(line);
 }
 if(!items.length)throw Error('Não encontrei exercícios em texto selecionável neste PDF. Se ele for digitalizado como imagem, será necessário aplicar OCR antes da importação.');
 if(items.length>30)throw Error('Encontrei mais de 30 exercícios. Divida a ficha em PDFs menores.');
 const base=String(filename||'Ficha importada').replace(/\.pdf$/i,'').replace(/[_]+/g,' ').trim();
 const name=base.length>90?'Ficha importada':base;
 return normalize('tpl',{name:name||'Ficha importada',notes:'Importada de PDF. Confira os exercícios, séries, repetições e cargas antes de salvar.',items});
}
function duplicate(s,sessions){
 const x=s.items[0];return sessions.some(o=>!o.archived&&o.date===s.date&&(o.fingerprint&&o.fingerprint===s.fingerprint||o.items.some(y=>y.type==='cardio'&&Math.abs(y.minutes-x.minutes)<=.5&&
 ((y.km==null&&x.km==null)||(y.km!=null&&x.km!=null&&Math.abs(y.km-x.km)<=.03)))));
}
function csv(sessions){
 const safe=v=>'"'+String(v??'').replace(/^\s*[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';
 const rows=[['Data','Treino','Tipo','Exercício','Série','Categoria da série','Repetições','Carga (kg)','Duração (min)','Distância (km)','Arquivado','Observação do exercício']];
 for(const s of sessions)for(const e of s.items){if(e.type==='cardio')rows.push([s.date,s.title,e.sport||'cardio',e.name,'','','','',e.minutes,e.km,s.archived?'Sim':'Não',e.note]);else e.sets.forEach((x,i)=>rows.push([s.date,s.title,'força',e.name,i+1,x.tag==='warmup'?'aquecimento':x.tag==='drop'?'redução':'trabalho',x.reps,x.kg,'','',s.archived?'Sim':'Não',e.note]));}
 return '\ufeff'+rows.map(r=>r.map(safe).join(';')).join('\r\n');
}
return {prefix,normalize,state,aliasFor,recordList,compare,plannedSets,makeDraft,addExercise,replaceExercise,addSet,resizeBlock,validSeries,completedDraft,finishCount,week,fromXML,fromPDFText,duplicate,csv,sports,setTags};
});
