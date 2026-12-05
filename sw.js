/* Cache da interface pública. Não armazena respostas do Apps Script nem dados de conta. */
const VERSION='2026-11-20d';
const REVISION='2026-12-05i';
const PREFIX='segundo-cerebro-';
const SUFFIX='-'+encodeURIComponent(self.registration.scope);
const CACHE=PREFIX+'abertura-'+REVISION+SUFFIX;
const ESSENCIAIS=[
 './index.html',
 './sc-botoes-compactos.css?v=2026-11-21c',
 './sc-botoes-compactos.js?v=2026-11-21c',
 './sc-aura-dashboard.css?v=2026-12-04b',
 './sc-aura-dashboard.js?v=2026-12-05c',
 './sc-automacoes.js?v=2026-11-30a',
 './sc-drive-projetos.js?v=2026-11-20d',
 './pwa-transport.js?v=2026-11-25b',
 './pwa-install.js?v=2026-12-05h',
 './sc-registros-planner.js?v=2026-11-30a',
 './sc-contexto.js?v=2026-12-03d',
 './sc-captura-agenda.js?v=2026-12-03c',
 './sc-abertura.js?v=2026-12-05h',
 './brand-96-20261205.png',
 './offline.html',
 './manifest.webmanifest'
];
// Mantém as ferramentas disponíveis offline sem executar seu código na abertura.
const FERRAMENTAS_OFFLINE=[
 './sc-financas.css?v=2026-12-05a',
 './sc-financas.js?v=2026-12-05a',
 './sc-financas-ui.js?v=2026-12-05a',
 './sc-treino.css?v=2026-12-05f',
 './sc-treino.js?v=2026-12-05g',
 './sc-treino-ui.js?v=2026-12-05g',
 './sc-treino-plus.css?v=2026-12-05c',
 './sc-treino-plus.js?v=2026-12-05g',
 './sc-treino-plus-ui.js?v=2026-12-05g',
];
const OPCIONAIS=[
 './icon-192.png',
 './icon-512.png',
 './hero-neural-11-21.webp',
 './hero-minimal-11-21.webp',
 './hero-glass-11-21.webp',
 './hero-executive-11-21.webp',
 './hero-editorial-11-21.webp',
 './aura-coral-mesa.webp',
 './lavanda-luminaria.webp',
 './wallpaper-neural-11-21.webp',
 './wallpaper-minimal-11-21.webp',
 './wallpaper-glass-11-21.webp',
 './wallpaper-executive-11-21.webp',
 './wallpaper-editorial-11-21.webp',
 './segundo-cerebro-fundo.webp',
 './fundo-minimal.webp',
 './fundo-glass.webp',
 './fundo-executive.webp',
 './fundo-editorial.webp',
 './wallpaper-legacy-20261205.webp'
];
const scope=new URL(self.registration.scope);
const absolute=path=>new URL(path,scope).href;
const shell=absolute('./index.html'),offline=absolute('./offline.html');
const pub=new Set([...ESSENCIAIS,...FERRAMENTAS_OFFLINE,...OPCIONAIS].map(absolute));
const owned=async()=> (await caches.keys()).filter(x=>x.startsWith(PREFIX)&&x.endsWith(SUFFIX));
function good(res){return res.ok&&!res.redirected;}
async function getFile(cache,url,options={}){
 if(options.skipCached&&await cache.match(url))return;
 const res=await fetch(new Request(url,{cache:options.fresh?'no-store':'default'}));
 if(!good(res))throw new Error('Arquivo da interface indisponível');
 if(url===shell&&!(await res.clone().text()).includes('window.SC_SHELL_REVISION = "'+REVISION+'"'))throw new Error('A interface ainda não foi publicada nesta versão');
 await cache.put(url,res);
}
async function pool(items,limit,job){
 let next=0;
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
  while(next<items.length)await job(items[next++]);
 }));
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Não ativa um HTML incompleto, nem uma publicação fora de ordem.
 await getFile(cache,shell,{fresh:true});
 await pool(ESSENCIAIS.filter(p=>p!=='./index.html'),5,p=>getFile(cache,absolute(p),{fresh:true}));
 // O worker só fica pronto para uso offline depois de garantir os dois módulos.
 await pool(FERRAMENTAS_OFFLINE,3,p=>getFile(cache,absolute(p),{fresh:true}));
 if(!self.registration.active)await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const previous=(await owned()).filter(k=>k!==CACHE);
 // A aba anterior pode seguir editando durante a troca de controlador.
 await Promise.allSettled(previous.slice(0,-1).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
let warming;
function warm(){
 if(warming)return warming;
 warming=(async()=>{
  const cache=await caches.open(CACHE);
  await pool(OPCIONAIS,3,async p=>{try{await getFile(cache,absolute(p),{skipCached:true});}catch(_){}});
 })().finally(()=>{warming=null;});
 return warming;
}
self.addEventListener('message',e=>{
 if(e.data?.type==='SC_SHELL_VERSION'){e.ports?.[0]?.postMessage({version:VERSION,revision:REVISION});return;}
 if(e.data?.type==='SC_FAST_WARM'){e.waitUntil(warm());return;}
 if(['SKIP_WAITING','SC55_ACTIVATE_APPROVED','SC73_ACTIVATE_APPROVED','SC74_ACTIVATE_APPROVED','SC75_ACTIVATE_APPROVED'].includes(e.data?.type))e.waitUntil(self.skipWaiting());
});
async function navigate(r){
 const cache=await caches.open(CACHE);
 const saved=await cache.match(shell);
 if(saved)return saved;
 try{
  // Recuperação excepcional, por exemplo se o navegador esvaziou o cache.
  const res=await fetch(r);
  if(res.status>=500)throw new Error('Hospedagem indisponível');
  return res;
 }catch(_){return (await cache.match(offline))||Response.error();}
}
async function asset(r,url){
 const cache=await caches.open(CACHE);
 const local=await cache.match(r);
 if(local)return local;
 // Aceita apenas correspondência exata de um recurso estático da versão anterior.
 // Jamais confundir uma consulta ou uma resposta com o shell.
 if(url.searchParams.has('v')||pub.has(url.href)&&/\.(?:webp|png)$/.test(url.pathname)){
  const prev=(await owned()).filter(k=>k!==CACHE).pop();
  if(prev){
   const old=await (await caches.open(prev)).match(r);
   if(old){
    if(pub.has(url.href))try{await cache.put(r,old.clone());}catch(_){}
    return old;
   }
  }
 }
 const res=await fetch(r);
 if(pub.has(url.href)&&good(res)&&res.type==='basic')try{await cache.put(r,res.clone());}catch(_){}
 return res;
}
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET')return;
 const url=new URL(r.url);if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(r.mode==='navigate'){
  if(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)event.respondWith(navigate(r));
  return;
 }
 if(pub.has(url.href)||url.searchParams.has('v')&&/\.(?:js|css)$/.test(url.pathname))event.respondWith(asset(r,url));
});
