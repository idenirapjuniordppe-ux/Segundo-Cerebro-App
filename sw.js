/* 2º Cérebro Studio 9.0 — cache isolado da interface; NUNCA armazena respostas Google. */
const VERSION='2026-11-20d';
const REVISION='2026-12-05d';
const CACHE='segundo-cerebro-2026-11-21c-botoes-premium-dashboard-fiel-20261122b-20261203d-habitos-dia-financas-20261205a-treino-exercicios-20261205d-'+encodeURIComponent(self.registration.scope);
const PREFIX='segundo-cerebro-';
const ESSENCIAIS=['./hero-neural-11-21.webp','./hero-minimal-11-21.webp','./hero-glass-11-21.webp','./hero-executive-11-21.webp','./hero-editorial-11-21.webp','./aura-coral-mesa.webp','./lavanda-luminaria.webp','./wallpaper-neural-11-21.webp','./wallpaper-minimal-11-21.webp','./wallpaper-glass-11-21.webp','./wallpaper-executive-11-21.webp','./wallpaper-editorial-11-21.webp','./index.html','./sc-botoes-compactos.css?v=2026-11-21c','./sc-botoes-compactos.js?v=2026-11-21c','./sc-aura-dashboard.css?v=2026-12-04b','./sc-aura-dashboard.js?v=2026-12-05c','./sc-automacoes.js?v=2026-11-30a','./sc-drive-projetos.js?v=2026-11-20d','./pwa-transport.js?v=2026-11-25b','./pwa-install.js?v=2026-11-22b','./sc-registros-planner.js?v=2026-11-30a','./sc-contexto.js?v=2026-12-03d','./sc-captura-agenda.js?v=2026-12-03c','./sc-financas.css?v=2026-12-05a','./sc-financas.js?v=2026-12-05a','./sc-financas-ui.js?v=2026-12-05a','./sc-treino.css?v=2026-12-05b','./sc-treino.js?v=2026-12-05c','./sc-treino-ui.js?v=2026-12-05d','./sc-treino-plus.css?v=2026-12-05c','./sc-treino-plus.js?v=2026-12-05d','./sc-treino-plus-ui.js?v=2026-12-05d'];
const OPCIONAIS=['./offline.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./segundo-cerebro-fundo.webp','./fundo-minimal.webp','./fundo-glass.webp','./fundo-executive.webp','./fundo-editorial.webp'];
self.addEventListener('install',event=>{event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(const path of ESSENCIAIS){
  const response=await fetch(new Request(new URL(path,self.registration.scope),{cache:'no-store'}));
  if(!response.ok)throw new Error('Shell indisponível');
  if(path==='./index.html'&&!((await response.clone().text()).includes('window.SC_SHELL_REVISION = "'+REVISION+'"')))throw new Error('Shell ainda não publicado nesta versão');
  await cache.put(path,response);
 } // sem app shell funcional, manter SW anterior
 await Promise.all(OPCIONAIS.map(async path=>{try{await cache.add(path);}catch(e){console.warn('[SW] recurso opcional:',path);}}));
 // Ativa após validar o cache. A página decide quando é seguro recarregar.
 await self.skipWaiting();
})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
 const keys=await caches.keys();
 // GitHub Pages pode hospedar vários aplicativos no mesmo domínio.
 // Excluir somente caches antigos com respostas pertencentes ao escopo atual.
 await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(async k=>{
   try{
     const antigo=await caches.open(k), recursos=await antigo.keys();
     if(recursos.length && recursos.every(r=>r.url.startsWith(self.registration.scope))) await caches.delete(k);
   }catch(e){console.warn('[SW] cache antigo preservado:',k);}
 }));
 await self.clients.claim();
})());});
self.addEventListener('message',e=>{if(e.data?.type==='SC_SHELL_VERSION'){e.ports?.[0]?.postMessage({version:VERSION,revision:REVISION});return}if(e.data&&['SKIP_WAITING','SC55_ACTIVATE_APPROVED','SC73_ACTIVATE_APPROVED','SC74_ACTIVATE_APPROVED','SC75_ACTIVATE_APPROVED'].includes(e.data.type))self.skipWaiting();});
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET')return;
 const url=new URL(r.url);if(url.origin!==self.location.origin)return;
 if(r.mode==='navigate'){
  const start=new URL('./',self.registration.scope);
  if(url.pathname!==start.pathname&&url.pathname!==start.pathname+'index.html')return;
  event.respondWith((async()=>{try{
    const response=await fetch(new Request(r,{cache:'no-store'}));
    if(response.status>=500)throw new Error('Hospedagem temporariamente indisponível');
    if(response.ok && response.url && new URL(response.url).origin===self.location.origin && new URL(response.url).pathname===url.pathname && (response.headers.get('Content-Type')||'').includes('text/html')){const cache=await caches.open(CACHE);if((await response.clone().text()).includes('window.SC_SHELL_REVISION = "'+REVISION+'"'))cache.put('./index.html',response.clone()).catch(()=>{});}
    return response;
   }catch(e){const cache=await caches.open(CACHE);return (await cache.match('./index.html'))||(await cache.match('./offline.html'))||Response.error();}})());return;
 }
 if(!/\.(?:html|webmanifest|png|webp|css|js|svg)$/i.test(url.pathname))return;
 event.respondWith((async()=>{
   const cache=await caches.open(CACHE);const cached=await cache.match(r);if(cached)return cached;
   const response=await fetch(r);if(response.ok&&response.type==='basic'){
      cache.put(r,response.clone()).catch(()=>{});
   }
   return response;
 })());
});





