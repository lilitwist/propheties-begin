/* IDs PB Test : vérifier sur le forum définitif. Ordre = priorité si plusieurs groupes RP. */
(function(){
 const base='https://lilitwist.github.io/propheties-begin/images/bandeaux/';
 const rows=[ [3,'Clan du Tonnerre','#BBE000','tonnerre'],[4,'Clan de la Rivière','#008EC2','riviere'],[5,'Clan du Vent','#0DBD00','vent'],[6,"Clan de l'Ombre",'#B0B0B0','ombre'],[7,'Solitaire','#FE67D6','solitaire'],[8,'Domestique','#FCA0FD','domestique'] ];
 const groups=rows.map(([id,name,color,key])=>({id,name,color,key,image:base+key+'.svg'}));
 const neutral={id:0,name:'',color:'#91a58a',key:'neutre',image:base+'neutre.svg'};
 const cache=new Map();
 function memberId(a){try{const u=new URL(a.getAttribute('href'),location.origin);return u.origin===location.origin?u.pathname.match(/^\/u(\d+)(?:$|\/|-)/)?.[1]:null;}catch(e){return null;}}
 async function roster(g){
  if(cache.has(g.id))return cache.get(g.id);
  const promise=(async()=>{
   const ids=new Set(),visited=new Set(),queue=['/g'+g.id];
   while(queue.length && visited.size<80){
    const path=queue.shift(),u=new URL(path,location.origin);if(visited.has(u.href))continue;visited.add(u.href);
    const r=await fetch(u,{credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);
    const doc=new DOMParser().parseFromString(await r.text(),'text/html');
    // Exclure navigation, modérateur du groupe, sidebar et footer : uniquement lignes de membres.
    const tables=[...doc.querySelectorAll('table')].filter(t=>t.querySelector('a[href^="/u"]') && /membre|nom d.utilisateur|username|pseudo/i.test(t.querySelector('thead')?.textContent||t.querySelector('tr')?.textContent||''));
    let links=[...doc.querySelectorAll('#pb-native-group-members a[href],.group_members a[href],.group-members a[href],.memberlist_row a[href],.memberlist-row a[href]')];
    tables.forEach(t=>links.push(...t.querySelectorAll('tbody tr a[href],tr td a[href]')));
    if(!links.length && !tables.length && !doc.querySelector('#pb-native-group-members,.group_members,.group-members')) throw Error('Liste native non reconnue');
    links.forEach(a=>{const id=memberId(a);if(id)ids.add(id);});
    doc.querySelectorAll('a[href]').forEach(a=>{try{const v=new URL(a.getAttribute('href'),location.origin);if(v.origin===location.origin && (new RegExp('^/g'+g.id+'(?:-|p|$)').test(v.pathname)|| (v.pathname==='/groupcp'&&v.searchParams.get('g')===String(g.id))) && (v.searchParams.has('start')||/p\d+/.test(v.pathname))&&!visited.has(v.href))queue.push(v.href);}catch(e){}});
   }
   if(queue.some(x=>!visited.has(new URL(x,location.origin).href)))throw Error('Pagination incomplète');
   return ids;
  })();cache.set(g.id,promise);return promise;
 }
 async function resolve(id){if(!id)return {group:neutral,state:'no-id'};const results=await Promise.allSettled(groups.map(roster));const matches=groups.filter((g,i)=>results[i].status==='fulfilled'&&results[i].value.has(String(id)));return {group:matches[0]||neutral,state:matches.length>1?'multiple':matches.length?'matched':results.some(r=>r.status==='rejected')?'unverified':'none',matches:matches.map(g=>g.id)};}
 window.PBGroupes={groups,neutral,resolve,roster};
})();
