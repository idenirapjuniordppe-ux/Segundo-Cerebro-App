/* Carrega ferramentas em segundo plano somente se a tela atual depende delas. */
(function(){
'use strict';
const assets={
 financas:{css:['./sc-financas.css?v=2026-12-05a'],js:['./sc-financas.js?v=2026-12-05a','./sc-financas-ui.js?v=2026-12-05a']},
 treino:{css:['./sc-treino.css?v=2026-12-07c','./sc-treino-plus.css?v=2026-12-05c'],js:['./sc-treino.js?v=2026-12-07c','./sc-treino-ui.js?v=2026-12-07c','./sc-treino-plus.js?v=2026-12-07c','./sc-treino-plus-ui.js?v=2026-12-07c']}
};
const labels={financas:'Finanças',treino:'Treino'},files=new Map(),pending=new Map(),loaded=new Set(),failed=new Set();
function ready(key){return loaded.has(key);}
function get(path,css){
 if(files.has(path))return files.get(path);
 const node=document.createElement(css?'link':'script');
 const p=new Promise((resolve,reject)=>{
  let timer;
  const finish=ok=>{
   clearTimeout(timer);node.onload=node.onerror=null;
   if(ok)resolve();else{node.remove();reject(new Error('Recurso indisponível'));}
  };
  node.onload=()=>finish(true);node.onerror=()=>finish(false);
  if(css){node.rel='stylesheet';node.href=path;}else node.src=path;
  timer=setTimeout(()=>finish(false),18000);
  (css?document.body:document.head).append(node);
 }).catch(err=>{files.delete(path);throw err;});
 files.set(path,p);return p;
}
function load(key){
 if(ready(key))return Promise.resolve();
 if(pending.has(key))return pending.get(key);
 const {css,js}=assets[key];
 failed.delete(key);
 const run=(async()=>{
  // Se ainda não há cópia offline, não espere o timeout de vários arquivos.
  if(navigator.onLine===false&&navigator.serviceWorker?.controller&&window.caches){
   const missing=await Promise.all([...css,...js].filter(path=>!files.has(path)).map(path=>caches.match(path).then(x=>!x,()=>false)));
   if(missing.some(Boolean))throw new Error('Ferramenta ainda não disponível offline');
  }
  // CSS em paralelo; a lógica e a interface rodam na ordem de dependência.
  const scripts=js.reduce((p,path)=>p.then(()=>get(path,false)),Promise.resolve());
  const results=await Promise.allSettled([...css.map(path=>get(path,true)),scripts]);
  if(results.some(x=>x.status==='rejected'))throw new Error('Recurso indisponível');
  if(key==='financas'?!window.SC196UI:!window.SC197UI||!window.SC198UI)throw new Error('Ferramenta incompleta');
  loaded.add(key);
 })().catch(err=>{failed.add(key);throw err;}).finally(()=>pending.delete(key));
 pending.set(key,run);
 return run;
}
function placeholder(key){
 return '<div data-sc-fast="'+key+'"><p class="sc126-empty" role="status">Carregando '+labels[key]+'…</p></div>';
}
const bound=new WeakSet();
function mount(key,holder,done){
  if(!holder||bound.has(holder))return;
  bound.add(holder);
  const start=()=>{
   holder.setAttribute('aria-busy','true');
   holder.innerHTML='<p class="sc126-empty" role="status">Carregando '+labels[key]+'…</p>';
   load(key).then(()=>{if(holder.isConnected)done();},()=>{
    if(!holder.isConnected)return;
    holder.removeAttribute('aria-busy');
    holder.innerHTML='<p class="sc126-empty" role="status">Não foi possível abrir '+labels[key]+'. Se estiver offline e for o primeiro acesso, conecte-se e tente novamente.</p><button type="button" class="btn btn-s">Tentar novamente</button>';
    holder.querySelector('button').onclick=start;
   });
  };
  start();
}
const watch=new Set();
function context(){
 if(typeof D==='undefined'||!['hoje','agenda'].includes(vistaAtual))return;
 const cfg=D.config||{};
 let draft=false;
 try{const scope=window.sc166Escopo;draft=!!(scope&&localStorage.getItem('sc198_draft:'+scope));}catch(_){}
 const keys=Object.keys(cfg);
 function use(key,wanted,render){
  if(!wanted||ready(key)||watch.has(key)||failed.has(key))return;
  watch.add(key);
  load(key).then(render,()=>{}).finally(()=>watch.delete(key));
 }
 use('treino',draft||keys.some(k=>k.startsWith('sc198_evt_')),()=>{
  if(vistaAtual==='hoje')window.SC190Dashboard?.render();
  if(vistaAtual==='agenda')window.SC148?.refresh();
 });
 use('financas',vistaAtual==='hoje'&&keys.some(k=>k.startsWith('sc196_evt_')&&/"showAgenda"\s*:\s*true/.test(cfg[k])),()=>{
  if(vistaAtual==='hoje')window.SC190Dashboard?.render();
 });
}
window.addEventListener('online',()=>{failed.clear();context();});
window.SCFast={ready,placeholder,mount,context};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',context,{once:true});else context();
})();
