/* PB 19.4 — lectures partagées, mémoire de la page uniquement. */
(function(){
  'use strict';
  if(window.PBRequetes)return;
  const MAX=4, TTL=20000, MAX_ENTRIES=16, MAX_BYTES=4*1024*1024, MAX_ITEM=512*1024;
  const native=(input,init)=>window.fetch(input,init);
  const disabled=new URLSearchParams(location.search).get('pb-network')==='native';
  const flights=new Map(), cache=new Map(), queue=[];
  let active=0, bytes=0, lastAccount=null, epoch=0;
  const stats={calls:0,network:0,joined:0,cacheHits:0,bypass:0,failed:0,aborted:0,peak:0};
  const abort=()=>new DOMException('Lecture annulée','AbortError');
  function identity(){
    const d=window._userdata;
    if(!d)return null;
    const id=String(d.user_id??'');
    if(/^\d+$/.test(id)&&Number(id)>0)return 'user:'+id;
    if([false,0,'0'].includes(d.session_logged_in))return 'guest';
    return null;
  }
  function drop(key){const v=cache.get(key);if(v){bytes-=v.size;cache.delete(key)}}
  function prune(){for(const [k,v] of cache)if(v.until<=Date.now())drop(k)}
  function reset(){
    epoch++;
    cache.clear();bytes=0;
    for(const f of [...flights.values()]){f.controller.abort();settle(f,abort())}
    flights.clear();
  }
  function sync(){
    const account=identity();
    if(account!==lastAccount){reset();lastAccount=account}
    return account;
  }
  function classify(input,init){
    // Pas de Request arbitraire, de POST, de headers particuliers ni de réécriture d'URL.
    if(typeof input!=='string'&&!(input instanceof URL))return null;
    if(!init||init.credentials!=='same-origin'||Object.keys(init).some(k=>!['credentials','cache','signal'].includes(k)))return null;
    if(init.cache!==undefined&&init.cache!=='no-cache')return null;
    let u;try{u=new URL(input,location.href)}catch{return null}
    if(u.origin!==location.origin||u.username||u.password||u.hash)return null;
    const p=u.pathname, params=[...u.searchParams.keys()];
    if(/^\/u\d+\/?$/.test(p)&&!u.search)return {u,kind:'profile',id:p.match(/\d+/)[0]};
    if(/^\/memberlist\/?$/.test(p)&&params.every(k=>['username','start','mode','order','sort','submit'].includes(k)))return {u,kind:'list'};
    if(/^\/g\d+(?:p\d+)?(?:-[^/]+)?\/?$/.test(p)&&params.every(k=>k==='start'))return {u,kind:'group'};
    if(p==='/groupcp'&&/^\d+$/.test(u.searchParams.get('g')||'')&&params.every(k=>['g','start'].includes(k)))return {u,kind:'group'};
    return null;
  }
  function restore(v){
    const r=new Response(v.empty?null:v.body,{status:v.status,statusText:v.statusText,headers:v.headers});
    Object.defineProperties(r,{url:{value:v.url},redirected:{value:v.redirected},type:{value:v.type}});
    return r;
  }
  function remember(key,v,lifetime){
    prune();drop(key);
    const until=Date.now()+lifetime;
    cache.set(key,{...v,until,size:v.body.byteLength});bytes+=v.body.byteLength;
    setTimeout(()=>{if(cache.get(key)?.until===until)drop(key)},lifetime);
    while(cache.size>MAX_ENTRIES||bytes>MAX_BYTES)drop(cache.keys().next().value);
  }
  function eligible(f,v){
    if(f.kind!=='profile'||f.account==='user:'+f.id||v.status!==200||v.redirected||v.url!==f.u.href||v.body.byteLength>MAX_ITEM)return false;
    const headers=new Headers(v.headers);
    if(!/text\/html/i.test(headers.get('content-type')||'')||/no-store|no-cache/i.test(headers.get('cache-control')||'')||headers.get('vary')==='*')return false;
    // Un écran de connexion ou une erreur HTTP 200 ne doit jamais être conservé.
    const html=new TextDecoder().decode(v.body);
    if(!/\bid\s*=\s*["'](?:pb-profile-view|wombat)["']/i.test(html))return 0;
    // Un délai explicite du serveur est requis ; ne jamais prolonger sa fraîcheur.
    const maxAge=headers.get('cache-control')?.match(/(?:^|,)\s*max-age=(\d+)/i);
    if(!maxAge)return 0;
    const age=Number(headers.get('age')||0);
    const date=Date.parse(headers.get('date')||'');
    const elapsed=Math.max(Number.isFinite(age)?age*1000:0,Number.isFinite(date)?Date.now()-date:0,0);
    return Math.max(0,Math.min(TTL,Number(maxAge[1])*1000-elapsed));
  }
  function release(f){
    if(flights.get(f.key)===f)flights.delete(f.key);
  }
  function settle(f,error,value){
    release(f);
    for(const c of [...f.clients]){
      c.detach();
      if(error)c.reject(error);else {
        try{c.resolve(restore(value))}catch(e){c.reject(e)}
      }
    }
  }
  function subscribe(f,signal){
    return new Promise((resolve,reject)=>{
      const c={resolve,reject,detach(){f.clients.delete(c);signal?.removeEventListener('abort',cancel)}};
      function cancel(){
        c.detach();stats.aborted++;reject(signal?.reason||abort());
        if(!f.clients.size){release(f);f.controller.abort();pump()}
      }
      f.clients.add(c);
      if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});
    });
  }
  async function run(f){
    let timer;
    try{
      stats.network++;
      timer=setTimeout(()=>f.controller.abort(),25000);
      const r=await native(f.u.href,{...f.init,signal:f.controller.signal});
      const body=await r.arrayBuffer();
      if(f.controller.signal.aborted||f.epoch!==epoch||identity()!==f.account)throw abort();
      const v={body,status:r.status,statusText:r.statusText,headers:[...r.headers],url:r.url,redirected:r.redirected,type:r.type,empty:[204,205,304].includes(r.status)};
      const lifetime=eligible(f,v);
      if(lifetime>0)remember(f.key,v,lifetime);
      settle(f,null,v);
    }catch(e){if(!f.controller.signal.aborted)stats.failed++;settle(f,e)}
    finally{clearTimeout(timer);active--;pump()}
  }
  function pump(){
    while(active<MAX&&queue.length){
      const f=queue.shift();
      if(!f.clients.size||f.controller.signal.aborted){settle(f,abort());continue}
      active++;stats.peak=Math.max(stats.peak,active);run(f);
    }
  }
  function get(input,init){
    stats.calls++;
    const account=sync(), c=disabled?null:classify(input,init);
    if(!c||!account){stats.bypass++;return native(input,init)}
    const signal=init.signal;
    if(signal?.aborted)return Promise.reject(signal.reason||abort());
    // Les deux politiques de cache HTTP ne sont pas assimilées.
    const key=account+'|'+(init.cache||'default')+'|'+c.u.href;
    prune();
    const stored=cache.get(key);
    if(stored){stats.cacheHits++;return Promise.resolve(restore(stored))}
    let f=flights.get(key);
    if(f&&!f.controller.signal.aborted){stats.joined++;return subscribe(f,signal)}
    f={...c,key,account,epoch,init:{credentials:init.credentials,...(init.cache?{cache:init.cache}:{})},controller:new AbortController(),clients:new Set()};
    flights.set(key,f);queue.push(f);
    const promise=subscribe(f,signal);pump();return promise;
  }
  // Aucun stockage persistant. Purge lors d'un départ, y compris via bfcache.
  window.addEventListener('pagehide',reset);
  window.PBRequetes={version:'19.4.0',get,clear:reset,diagnostic(){
    sync();prune();
    return {version:'19.4.0',strategy:disabled?'native':'shared',...stats,active,queued:queue.filter(f=>f.clients.size&&!f.controller.signal.aborted).length,cached:cache.size,cacheBytes:bytes,limit:MAX};
  }};
})();
