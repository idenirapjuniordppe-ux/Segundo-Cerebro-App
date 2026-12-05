'use strict';
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');

const scope='https://example.test/app/';
const worker=readFileSync('sw.js','utf8');

function navigate(path,fetch,saved=true){
  const handlers={};
  const cached=new Response('App salvo');
  runInNewContext(worker,{
    self:{registration:{scope},location:new URL(scope),addEventListener:(name,fn)=>{handlers[name]=fn;}},
    caches:{open:async()=>({match:async key=>saved&&key===scope+'index.html'?cached:undefined})},
    URL,Request:class extends Request{constructor(r,options){super(r.url,options);}},Response,fetch
  });
  let response;
  const request={url:new URL(path,scope).href,method:'GET',mode:'navigate'};
  handlers.fetch({request,respondWith:value=>{response=value;}});
  return response;
}

test('reabertura prioritária do cache não depende da rede',async()=>{
  const result=await navigate('index.html',()=>assert.fail('não deveria acessar o servidor'));
  assert.equal(await result.text(),'App salvo');
});

test('erro 404 continua visível e páginas fora da entrada seguem pelo navegador',async()=>{
  const result=await navigate('',async()=>new Response('Página ausente',{status:404}),false);
  assert.equal(result.status,404);
  assert.equal(navigate('outra-pagina',async()=>new Response('Indisponível',{status:503})),undefined);
});

test('sem cache a entrada aceita a resposta de rede sem gravar um HTML não validado',async()=>{
  const result=await navigate('',async()=>new Response('Recuperado'),false);
  assert.equal(await result.text(),'Recuperado');
});

function installation(html, active=false){
 const handlers={},writes=[],reads=[];
 let activated=false;
 runInNewContext(worker,{
  self:{registration:{scope,active},location:new URL(scope),addEventListener:(name,fn)=>{handlers[name]=fn;},skipWaiting:async()=>{activated=true;}},
  caches:{open:async()=>({put:async path=>{writes.push(path);}})},URL,Request,Response,
  fetch:async r=>{reads.push(r.url);return new Response(r.url.endsWith('/index.html')?html:'asset');},
 });
 let result;handlers.install({waitUntil:p=>{result=p;}});
 return {result,reads,writes,activated:()=>activated};
}
test('instala apenas o núcleo, sem antecipar ferramentas ou temas inativos',async()=>{
 const i=installation('window.SC_SHELL_REVISION = "2026-12-05h";');
 await i.result;
 assert.equal(i.reads.length,16);
 assert.equal(i.writes.length,16);
 assert(i.activated());
 assert(!i.reads.some(url=>/sc-(?:treino|financas)|wallpaper-|hero-/.test(url)));
});
test('a próxima versão não toma controle de uma sessão ativa sem autorização',async()=>{
 const i=installation('window.SC_SHELL_REVISION = "2026-12-05h";',true);
 await i.result;
 assert.equal(i.activated(),false);
});
test('publicação incompleta não grava HTML de outra revisão nem assume o controle',async()=>{
 const i=installation('window.SC_SHELL_REVISION = "antiga";',true);
 await assert.rejects(i.result,/ainda não foi publicada/);
 assert.equal(i.writes.length,0);
 assert.equal(i.activated(),false);
});
