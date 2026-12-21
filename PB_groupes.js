/* PB 7.7.1 — groupes RP natifs de Forumactif, catalogue et listes de membres */
(function(){
 'use strict';
 const base='https://lilitwist.github.io/propheties-begin/images/bandeaux/';
 // Identifiants RP validés sur PB Test. Aucun groupe administratif dans cette liste.
 const rows=[
  [3,'Clan du Tonnerre','var(--pb-clan-tonnerre)','tonnerre','/g3-clan-du-tonnerre'],
  [4,'Clan de la Rivière','var(--pb-clan-riviere)','riviere','/g4-clan-de-la-riviere'],
  [5,'Clan du Vent','var(--pb-clan-vent)','vent','/g5-clan-du-vent'],
  [6,"Clan de l'Ombre",'var(--pb-clan-ombre)','ombre','/g6-clan-de-l-ombre'],
  [7,'Solitaire','var(--pb-clan-solitaire)','solitaire','/g7-solitaire'],
  [8,'Domestique','var(--pb-clan-domestique)','domestique','/g8-domestique']
 ];
 const groups=rows.map(([id,name,color,key,path])=>({id,name,color,key,path,image:base+key+'.svg'}));
 const neutral={id:0,name:'',color:'var(--pb-clan-neutral)',key:'neutre',image:base+'neutre.svg'};
 const cache=new Map();
 let catalogPromise;
 const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 function local(href,baseUrl=location.origin){try{const u=new URL(href,baseUrl);return u.origin===location.origin?u:null;}catch(e){return null;}}
 function memberId(a,baseUrl){const u=local(a.getAttribute('href'),baseUrl);return u?.pathname.match(/^\/u(\d+)(?:$|\/|-)/)?.[1]||null;}
 function groupId(u){return u?.pathname.match(/^\/g(\d+)(?:$|-|p\d+)/)?.[1]||(u?.pathname==='/groupcp'?u.searchParams.get('g'):null);}
 function readColor(node){const color=node?.style?.color;return color&&CSS.supports('color',color)?color:null;}
 async function readPage(path){const u=local(path);if(!u)throw Error('Adresse externe');
  const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
  const final=local(r.url||u.href);if(!final)throw Error('Redirection externe');
  return {doc:new DOMParser().parseFromString(await r.text(),'text/html'),url:final.href};
 }
 function catalog(){
  if(!catalogPromise)catalogPromise=(async()=>{
   try{
    const {doc,url}=await readPage('/');
    // La légende native du QEEL porte le vrai nom, la vraie URL et la couleur du groupe.
    const found=new Map();
    doc.querySelectorAll('a.usr_grp_clr[href],a.gensmall[href]').forEach(a=>{
     const u=local(a.getAttribute('href'),url),id=groupId(u);
     if(!id||!groups.some(g=>String(g.id)===id))return;
     found.set(id,{path:u.pathname+u.search,name:a.textContent.trim(),color:readColor(a)});
    });
    groups.forEach(g=>{const f=found.get(String(g.id));if(f){g.path=f.path;if(f.name)g.name=f.name;if(f.color)g.color=f.color;}});
   }catch(e){console.warn('PB Groupes : légende non accessible, adresses de secours utilisées.',e);}
   return groups;
  })();
  return catalogPromise;
 }
 function nativeGroup(pseudo){
  if(!pseudo)return null;
  for(const node of [pseudo,...pseudo.querySelectorAll('[class]')]){
   for(const cls of node.classList){
    const id=cls.match(/^group-(\d+)$/)?.[1];
    if(id&&groups.some(g=>String(g.id)===id))return {id:Number(id),color:readColor(node)};
   }
  }
  return null;
 }
 async function roster(g){
  await catalog();
  if(cache.has(g.id))return cache.get(g.id);
  const promise=(async()=>{
   const ids=new Set(),moderators=new Set(),visited=new Set(),queue=[g.path];
   while(queue.length&&visited.size<80){
    const path=queue.shift(),u=local(path);if(!u||visited.has(u.href))continue;visited.add(u.href);
    const {doc,url}=await readPage(u.href);
    // Tableau ModernBB confirmé sur PB Test. Les modérateurs sont dans une section distincte.
    const tables=[...doc.querySelectorAll('table')].filter(t=>/nomdutilisateur|username|pseudo/.test(norm(t.querySelector('thead')?.textContent||t.querySelector('tr')?.textContent))&&/membresdugroupe|groupmembers/.test(norm(t.textContent)));
    const explicit=doc.querySelector('#pb-native-group-members,.group_members,.group-members');
    if(!tables.length&&!explicit)throw Error('Liste native non reconnue : '+g.path);
    for(const t of tables){
     let section='members';
     for(const row of t.querySelectorAll('tbody tr')){
      const txt=norm(row.textContent);
      if(!row.querySelector('a[href]')){
       if(/moderateurdugroupe|groupmoderator/.test(txt))section='moderators';
       else if(/membresdugroupe|groupmembers/.test(txt))section='members';
       else if(/membresenattente|pendingmembers|adhesionsenattente/.test(txt))section='pending';
      }
      if(section==='pending')continue;
      row.querySelectorAll('a[href]').forEach(a=>{const id=memberId(a,url);if(id)(section==='moderators'?moderators:ids).add(id);});
     }
    }
    if(!tables.length&&explicit)explicit.querySelectorAll('a[href]').forEach(a=>{const id=memberId(a,url);if(id)ids.add(id);});
    doc.querySelectorAll('a[href]').forEach(a=>{
     const v=local(a.getAttribute('href'),url);
     if(v&&groupId(v)===String(g.id)&&(v.searchParams.has('start')||/p\d+(?:-|$)/.test(v.pathname))&&!visited.has(v.href))queue.push(v.href);
    });
   }
   if(queue.some(x=>!visited.has(local(x)?.href)))throw Error('Pagination incomplète');
   return {ids,moderators};
  })();
  cache.set(g.id,promise);return promise;
 }
 async function resolve(id,primary){
  // Sur le forum, le pseudo natif porte notamment group-4 et style=color:#008EC2.
  // Une couleur déjà fournie par Forumactif suffit, même sans lien de profil
  // (visiteur déconnecté). Pas de requête de liste lorsque ce groupe est connu.
  const native=primary&&groups.find(g=>g.id===Number(primary.id));
  if(native&&primary.color)return {group:{...native,color:primary.color},state:'native',matches:[native.id]};
  if(native){await catalog();return {group:{...native},state:'native',matches:[native.id]};}
  if(!id)return {group:neutral,state:'no-id',matches:[]};
  await catalog();
  const results=await Promise.allSettled(groups.map(roster));
  const matches=groups.filter((g,i)=>results[i].status==='fulfilled'&&results[i].value.ids.has(String(id)));
  const mods=groups.filter((g,i)=>results[i].status==='fulfilled'&&results[i].value.moderators.has(String(id)));
  const incomplete=results.some(r=>r.status==='rejected');
  if(matches.length)return {group:matches[0],state:incomplete?'matched-partial':matches.length>1?'multiple':'matched',matches:matches.map(g=>g.id)};
  // Ne pas rattacher arbitrairement un administrateur qui modère plusieurs clans.
  if(mods.length===1&&!incomplete)return {group:mods[0],state:'moderator',matches:[mods[0].id]};
  return {group:neutral,state:incomplete?'unverified':mods.length>1?'ambiguous-moderator':'none',matches:mods.map(g=>g.id)};
 }
 window.PBGroupes={version:'7.7.1',groups,neutral,catalog,nativeGroup,resolve,roster};
})();
