(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SC197=api;})(typeof window==='object'?window:globalThis,function(){
'use strict';
const prefix='sc197_evt_';
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const add=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
function number(s,min,max,int=false){
 const x=String(s??'').trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,3})?$/.test(x))return null;
 const n=Number(x);return Number.isFinite(n)&&n>=min&&n<=max&&(!int||Number.isInteger(n))?n:null;
}
const maxReps='Max';
function repetitions(value){
 if(/^(?:max\.?|maximo|amrap)$/.test(norm(value)))return maxReps;
 const single=number(value,1,500,true);
 if(single!==null)return single;
 const x=String(value??'').trim().match(/^(\d{1,3})\s*[-‐‑‒–—−]\s*(\d{1,3})$/u);
 if(!x)return null;
 const lo=Number(x[1]),hi=Number(x[2]);
 if(lo<1||hi>500||lo>hi)return null;
 return lo===hi?lo:lo+'-'+hi;
}
function repBounds(value){
 const r=repetitions(value);
 return r===null||r===maxReps?null:typeof r==='number'?[r,r]:r.split('-').map(Number);
}
function seriesCount(value,max=24){
 const x=String(value??'').trim().match(/^(\d{1,2})\s*[x×]?$/i);
 const n=x?Number(x[1]):0;
 return n>=1&&n<=max?n:null;
}
function seriesBlocks(sets){
 const out=[];
 const token=v=>{const n=number(v,0,99999);return n===null?String(v??'').trim():String(n);};
 for(let i=0;i<sets.length;i++){
  const z=sets[i],tag=z.tag||'work',key=JSON.stringify([tag,repetitions(z.reps)??token(z.reps),token(z.kg)]);
  const last=out.at(-1);
  if(last?.key===key){last.qty++;last.end++;}
  else out.push({key,start:i,end:i+1,qty:1,reps:z.reps??'',kg:z.kg??'',tag});
 }
 return out;
}
function expandBlocks(blocks){
 const out=[];
 for(const b of blocks){
  const n=seriesCount(b.qty);
  if(n===null||out.length+n>24)throw Error('Informe de 1 a 24 séries por exercício, somando os blocos.');
  for(let i=0;i<n;i++)out.push({reps:b.reps,kg:b.kg,tag:b.tag});
 }
 return out;
}
const noteLimit=300;
const exerciseNote=value=>typeof value==='string'?value.replace(/\r\n?/g,'\n').trim().slice(0,noteLimit):'';
function entry(e){
 const name=String(e?.name||'').trim().slice(0,90);
 if(!name)throw Error('Informe o nome de cada exercício.');
 const note=exerciseNote(e.note),optional=note?{note}:{};
 if(e.type==='cardio'){
  const minutes=number(e.minutes,0.01,1440),raw=String(e.km??'').trim(),km=raw?number(raw,.001,1000):null;
  if(minutes===null||raw&&km===null)throw Error('Informe um tempo válido de cardio; distância em km é opcional.');
  const sport=['corrida','caminhada','bike','outro'].includes(e.sport)?e.sport:undefined;
  const laps=Array.isArray(e.laps)?e.laps.slice(0,100).filter(l=>Number.isFinite(l?.minutes)&&l.minutes>0&&l.minutes<=1440&&(l.km==null||Number.isFinite(l.km)&&l.km>0&&l.km<=1000)).map(l=>({minutes:l.minutes,km:l.km??null})):[];
  return {type:'cardio',name,minutes,km,...optional,...(sport?{sport}:{}),...(laps.length?{laps}:{})};
 }
 if(e.type!=='strength'||!Array.isArray(e.sets)||!e.sets.length||e.sets.length>24)throw Error('Inclua de 1 a 24 séries por exercício.');
 const sets=e.sets.map(s=>{
  const reps=repetitions(s.reps),raw=String(s.kg??'').trim(),kg=raw?number(raw,0,2000):null;
  if(reps===null)throw Error(name+': nas repetições, use um número, uma faixa (6-8) ou Max.');
  if(raw&&kg===null)throw Error(name+': informe um peso válido em kg ou deixe em branco.');
  return {reps,kg,...(['warmup','drop'].includes(s.tag)?{tag:s.tag}:{})};
 });
 return {type:'strength',name,sets,...optional};
}
function clean(s,today){
 const title=String(s?.title||'').trim().slice(0,100),date=s?.date,duration=String(s?.minutes??'').trim(),effort=String(s?.effort??'').trim();
 const minutes=duration?number(duration,.01,1440):null,rpe=effort?number(effort,1,10,true):null;
 if(!title||!iso(date)||date>today)throw Error('Informe um nome e uma data até hoje.');
 if(duration&&minutes===null||effort&&rpe===null)throw Error('Confira a duração e a percepção de esforço (1 a 10).');
 if(!Array.isArray(s.items)||s.items.length<1||s.items.length>40)throw Error('Informe de 1 a 40 exercícios.');
 const out={title,date,minutes,effort:rpe,notes:String(s.notes??'').trim().slice(0,1500),items:s.items.map(entry)};
 if(typeof s.planId==='string'&&/^[a-f0-9]{32}$/.test(s.planId))out.planId=s.planId;
 if(typeof s.fingerprint==='string'&&s.fingerprint.length<150)out.fingerprint=s.fingerprint;
 if(s.planned&&Number.isInteger(s.planned.total)&&s.planned.total>0&&s.planned.total<=960)out.planned={total:s.planned.total,template:String(s.planned.template||'').slice(0,100)};
 return out;
}
function decode(cfg={},today){
 const groups=new Map();
 for(const [key,json] of Object.entries(cfg)){if(!key.startsWith(prefix))continue;let e;try{e=JSON.parse(json);}catch(_){continue;}
  if(!e||!Number.isSafeInteger(e.at)||!e.id||!/^[a-f0-9]{32}$/.test(e.id)||typeof e.base!=='string'||e.base&&!e.base.startsWith(prefix))continue;
  let session;try{session=clean(e.session,today);}catch(_){continue;}
  if(!groups.has(e.id))groups.set(e.id,[]);
  groups.get(e.id).push({key,base:e.base,at:e.at,archived:e.archived===true,session});
 }
 const sessions=[],conflicts=[];
 for(const [id,g] of groups){g.sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));let last=null,count=0;
  while(count<g.length){const n=g.find(x=>x.base===(last?.key||''));if(!n||n.key===last?.key)break;last=n;count++;}
  if(last)sessions.push({...last.session,id,rev:last.key,archived:last.archived,updated:last.at});
  if(count<g.length)conflicts.push({id,count:g.length-count});
 }
 sessions.sort((a,b)=>b.date.localeCompare(a.date)||b.updated-a.updated||a.id.localeCompare(b.id));
 return {sessions,conflicts};
}
function key(e){return e.type+':'+norm(e.name);}
function tracks(sessions){
 const all=new Map();
 for(const s of sessions.filter(s=>!s.archived))for(const e of s.items){
  const k=key(e);if(!all.has(k))all.set(k,{id:k,type:e.type,name:e.name,sessions:new Map()});
  const t=all.get(k);
  if(!t.sessions.has(s.id))t.sessions.set(s.id,{id:s.id,date:s.date,title:s.title,entries:[]});
  t.sessions.get(s.id).entries.push(e);
 }
 return [...all.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(t=>{
  const points=[...t.sessions.values()].map(s=>{
   if(t.type==='cardio'){
    const minutes=s.entries.reduce((n,e)=>n+e.minutes,0);
    const km=s.entries.every(e=>e.km!=null)?s.entries.reduce((n,e)=>n+e.km,0):null;
    return {date:s.date,id:s.id,title:s.title,minutes,km,pace:km?minutes/km:null};
   }
   const sets=s.entries.flatMap(e=>e.sets).filter(z=>(z.tag||'work')==='work');
   const loaded=sets.filter(x=>x.kg!==null);
   const sum=(rows,weighted)=>rows.reduce(([a,b],x)=>{
    const [l,h]=repBounds(x.reps)||[0,0],kg=weighted?x.kg:1;
    return [a+l*kg,b+h*kg];
   },[0,0]);
   const repsUnknown=sets.some(z=>z.reps===maxReps);
   const volumeUnknown=loaded.some(z=>z.reps===maxReps&&z.kg>0);
   const [repMin,repMax]=repsUnknown?[null,null]:sum(sets,false);
   const [volMin,volMax]=loaded.length&&!volumeUnknown?sum(loaded,true):[null,null];
   return {date:s.date,id:s.id,title:s.title,sets:sets.length,reps:repMin===repMax?repMin:null,
    ...(repsUnknown?{repsUnknown:true}:{}),...(volumeUnknown?{volumeUnknown:true}:{}),
    ...(repMin!==repMax?{repsRange:[repMin,repMax]}:{}),
    top:loaded.length?Math.max(...loaded.map(x=>x.kg)):null,volume:volMin===volMax?volMin:null,
    ...(volMin!==volMax?{volumeRange:[volMin,volMax]}:{})};
  });
  return {id:t.id,type:t.type,name:t.name,points};
 });
}
function stats(all,today){
 const active=all.filter(s=>!s.archived),start=add(today,-6),w28=add(today,-27);
 const week=active.filter(s=>s.date>=start&&s.date<=today);
 const last28=active.filter(s=>s.date>=w28&&s.date<=today);
 const blocks=[...Array(4)].map((_,i)=>{
  const end=add(today,(i-3)*7),from=add(end,-6);
  return {from,end,count:active.filter(x=>x.date>=from&&x.date<=end).length};
 });
 return {last7:week.length,last28:last28.length,minutes:last28.reduce((n,s)=>n+(s.minutes??0),0),blocks};
}
const repsLabel=r=>r===maxReps?maxReps:r+' rep.';
return {prefix,iso,add,norm,number,maxReps,repsLabel,repetitions,repBounds,seriesCount,seriesBlocks,expandBlocks,noteLimit,exerciseNote,clean,decode,tracks,stats};
});
