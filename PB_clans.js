/* PB 12.2.1 — Registre du clan, avatars natifs, variante A. Lecture seule : formulaires natifs conservés. */
(function(){
'use strict';
const VERSION='12.2.1', BASE_CSS='12.2';
const clean=s=>String(s??'').trim(),norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const present=s=>!!clean(s)&&!/^[-–—]+$|^non renseign[eé]$|^aucun$/i.test(clean(s));
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!=null)n.textContent=t;return n};
const ranks=['Chef','Lieutenant','Guérisseur','Apprenti guérisseur','Guerrier','Apprenti','Chaton','Reine','Ancien','Solitaire','Domestique','Autre','Non renseigné'];
const plurals=['Chefs','Lieutenants','Guérisseurs','Apprentis guérisseurs','Guerriers','Apprentis','Chatons','Reines','Anciens','Solitaires','Domestiques','Autres rangs','Non renseigné'];
const sexes=['Femelle','Mâle','Autre / non renseigné'];
function role(v){let n=norm(v);if(!present(v))return 'Non renseigné';if(n.includes('apprenti')&&n.includes('gueriss'))return ranks[3];if(n.includes('chef'))return ranks[0];if(n.includes('lieutenant'))return ranks[1];if(n.includes('gueriss'))return ranks[2];if(n.includes('guerrier'))return ranks[4];if(n.includes('apprenti'))return ranks[5];if(n.includes('chaton'))return ranks[6];if(n.includes('reine'))return ranks[7];if(n.includes('ancien'))return ranks[8];if(n.includes('solitaire'))return ranks[9];if(n.includes('domestique'))return ranks[10];return ranks[11]}
function gender(v){const n=norm(v);return /^(femelle|female|femin(in)?|f)$/.test(n)?sexes[0]:/^(male|masculin|m)$/.test(n)?sexes[1]:sexes[2]}
function status(v){const n=norm(v);return !present(v)?'unknown':/indisponible|nondisponible|ferme|complet/.test(n)?'unavailable':/demande|pause|limite/.test(n)?'request':/disponible|ouvert/.test(n)?'available':'unknown'}
function url(raw,local=false,base=location.href){try{let v=clean(raw);if(!v)return null;if(/^www\./i.test(v))v='https://'+v;const u=new URL(v,base);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&(!local||u.origin===location.origin)?u:null}catch{return null}}
const uid=u=>u?.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]||null;
const gid=u=>u?.pathname.match(/^\/g(\d+)(?:$|-|p\d+)/)?.[1]||(u?.pathname==='/groupcp'?u.searchParams.get('g'):null);
const clampColor=(c,fallback='var(--pb-clan-neutral)')=>c&&CSS.supports('color',c)?c:fallback;
const artValue=u=>'url("'+u.href.replace(/["\\]/g,'')+'")';
const pageUrl=u=>{if(u){u.hash='';u.searchParams.sort();}return u};
function pagination(doc,base,id){return [...doc.querySelectorAll('#cg-native-pagination a[href]')].map(a=>pageUrl(url(a.getAttribute('href'),true,base))).filter(u=>gid(u)===id&&u.href!==pageUrl(url(base,true))?.href);}
function rows(doc,base){
 const tbl=doc.querySelector('#cg-native-roster');if(!tbl)throw Error('Tableau natif absent');
 if(tbl.querySelector('.cg-native-hidden'))throw Error('Liste masquée par Forumactif');
 const list=[];
 for(const row of tbl.querySelectorAll('.cg-native-member,.cg-native-moderator')){
  const a=[...row.querySelectorAll('a[href]')].find(a=>uid(url(a.getAttribute('href'),true,base)));if(!a){if(row.classList.contains('cg-native-member'))throw Error('Membre natif non identifié');continue}
  const href=url(a.getAttribute('href'),true,base),id=uid(href),name=clean(a.textContent);if(!name)continue;
  const primary=window.PBGroupes?.nativeGroup?.(a)||null;
  list.push({id,name,href,primary,moderator:row.classList.contains('cg-native-moderator'),avatar:null,mp:url(row.querySelector('a[href*="privmsg"]')?.getAttribute('href'),true,base),rank:'',age:'',sex:'',availability:'',pronouns:'',credit:'',carnetUrl:null,state:'pending'});
 }
 return list;
}
function merge(records,list){for(const m of list){const old=records.get(m.id);if(!old)records.set(m.id,m);else{old.moderator ||= m.moderator;old.mp ||= m.mp;old.primary ||= m.primary;}}}
async function read(u){const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);const final=url(r.url||u.href,true);if(!final)throw Error('Redirection externe');return {doc:new DOMParser().parseFromString(await r.text(),'text/html'),base:final.href,final};}
function readProfile(doc,m,base){
 const p=doc.querySelector('#pb-profile-view');if(!p)throw Error('Profil simple non accessible');
 const fields=new Map();
 p.querySelectorAll('.profile_content .profile_field').forEach(row=>{
  const label=norm(row.querySelector('label')?.textContent),field=row.querySelector('field .field_uneditable')||row.querySelector('field');if(!label||!field)return;
  const copy=field.cloneNode(true);copy.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid,#opentopics,#alltopics,#allposts,script,style').forEach(n=>n.remove());fields.set(label,copy)
 });
 const get=(...labels)=>labels.map(k=>fields.get(norm(k))).find(Boolean);
 const val=(...labels)=>{const n=get(...labels),s=clean(n?.textContent)||clean(n?.querySelector('img')?.alt);return present(s)?s:''};
 let age=val('Âge du personnage','Âge');if(/^\d+$/.test(age))age+=' lunes';
 const r=p.querySelector('#pb-pf-native-rank'),carnet=get('Carnet','Carnet de bord'),rank=clean(r?.textContent)||clean(r?.querySelector('img')?.alt);
 return {rank,age,sex:val('Sexe du personnage','Sexe'),availability:val('Disponibilité RP'),pronouns:val('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),credit:val('Crédits avatar','Crédit avatar'),primary:window.PBGroupes?.nativeGroup?.(p.querySelector('h1.page-title'))||m.primary,avatar:url(p.querySelector('#user_avatar img[src]')?.getAttribute('src'),false,base),carnetUrl:url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent,false,base),mp:m.mp||url(p.querySelector('.profile_contact a[href*="privmsg"]')?.getAttribute('href'),true,base)}
}
// Le profil statique peut ne pas contenir AVATAR_IMG : même source native
// que Dossier A et l'annuaire 9.2, avec contrôle de l'identifiant du compte.
function memberAvatar(doc,m,base){
 for(const row of doc.querySelectorAll('#pb-member-view .md-source-card')){
  const a=[...row.querySelectorAll('.md-native-name a[href]')].find(a=>uid(url(a.getAttribute('href'),true,base))===m.id);
  if(!a)continue;
  const src=row.querySelector('.md-native-avatar img[src]')?.getAttribute('src');
  const u=url(src,false,base);
  if(u)return u;
 }
 return null;
}
async function recoverAvatar(m,skipNative=false){
 if(m.avatar&&!skipNative){m.avatarSource='profile';return m.avatar}
 const me=window._userdata;
 if(me&&String(me.user_id)===m.id&&typeof me.avatar==='string'){
  const pic=new DOMParser().parseFromString(me.avatar,'text/html').querySelector('img[src]')?.getAttribute('src');
  const u=url(pic||(/^(https?:\/\/|\/)/i.test(me.avatar)?me.avatar:null));
  if(u&&(!skipNative||u.href!==m.avatar?.href)){m.avatarSource='active-account';return u}
 }
 try{
  const path=new URL('/memberlist',location.origin);path.searchParams.set('username',m.name);
  const {doc,base,final}=await read(path);
  if(final.pathname.replace(/\/$/,'')==='/memberlist'){
   const u=memberAvatar(doc,m,base);
   if(u&&(!skipNative||u.href!==m.avatar?.href)){m.avatarSource='memberlist';return u}
  }
 }catch(e){console.warn('PB Clans : portrait natif non accessible',m.id)}
 m.avatarSource='unavailable';return null;
}
window.PBClans={version:VERSION,diagnostic:()=>({version:VERSION,mode:'hors-groupe'})};
function start(){
 const root=document.querySelector('#pb-group-view'),directory=document.querySelector('#pb-group-directory');
 if(!root){if(directory)window.PBClans.diagnostic=()=>({version:VERSION,mode:'annuaire-groupes',template:directory.dataset.cgTemplate});return}
 if(root.dataset.cgReady)return;
 const Q=s=>root.querySelector(s),c=window.PBGroupes,neutral=c?.neutral||{key:'neutre',color:'var(--pb-clan-neutral)',image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg'};
 const modern=Q('.cg-modern'),native=Q('#cg-native-management'),info=Q('#cg-native-info'),groupId=gid(url(location.href,true)),title=clean(Q('.cg-native-title')?.textContent);
 if(!groupId||!title||!native||!info||!modern||!Q('#cg-native-roster'))return;
 // Si la feuille n'est pas chargée, préserver l'interface native.
 if(getComputedStyle(root).getPropertyValue('--cg-version').trim()!==BASE_CSS)return;
 const configured=c?.groups?.find(g=>String(g.id)===groupId),group={...neutral,...configured,name:title};
 const source=Q('.cg-native-title'),nativeColor=source.querySelector('[style*="color"]')?.style.color||source.style.color;
 const countText=clean(Q('#cg-native-count')?.textContent),nativeCount=/^\d+$/.test(countText)?Number(countText):null;
 let members=[],collected=false,complete=false,profilesDone=false,loading=true,hidden=!!Q('.cg-native-hidden'),page=1,pageSize=8,dialog,stage,activeMember,previousFocus,miniGroup;
 const grouping=()=>!configured||['solitaire','domestique'].includes(configured.key);
 const records=new Map(),progress=Q('#cg-progress');
 function cover(){root.style.setProperty('--clan',clampColor(group.color));const u=url(group.image);if(u)root.style.setProperty('--cg-art',artValue(u));Q('#cg-title').textContent=title;Q('#cg-description').textContent=clean(Q('#pb-native-group-desc')?.textContent)||'Aucune description renseignée.'}
 function navigation(groups){
  const nav=Q('#cg-groupnav');nav.replaceChildren();for(const g of groups||[]){const h=url(g.path,true);if(!h||gid(h)!==String(g.id))continue;const a=el('a','',g.name);a.href=h.href;a.style.setProperty('--g',clampColor(g.color));if(String(g.id)===groupId)a.setAttribute('aria-current','page');nav.append(a)}
  if(![...nav.children].some(a=>a.hasAttribute('aria-current'))){const a=el('a','',title);a.href=location.href;a.setAttribute('aria-current','page');a.style.setProperty('--g',clampColor(group.color));nav.append(a)}
 }
 function photo(m){const a=el('a','cg-photo');a.href=m.href.href;a.dataset.cgMini=m.id;a.setAttribute('aria-label','Mini-profil de '+m.name);paintImage(a,m);return a}
 function paintImage(a,m){
  const initials=()=>el('span','cg-initials pb-mini-initials',m.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase());
  if(m.avatar){const im=el('img');im.src=m.avatar.href;im.alt='Avatar de '+m.name;im.loading='lazy';im.addEventListener('error',()=>{
   a.replaceChildren(initials());
   if(!m.avatarRetry){m.avatarRetry=true;recoverAvatar(m,true).then(u=>{m.avatar=u;update();if(dialog?.open&&activeMember===m)mini(m,miniGroup||neutral);}).catch(()=>{});}
  },{once:true});a.replaceChildren(im)}else a.replaceChildren(initials())
 }
 function person(m){const a=el('a','cg-person',m.name);a.href=m.href.href;a.dataset.cgMini=m.id;return a}
 function link(t,u,cls){const a=el('a',cls,t);a.href=u.href;return a}
 const unavailable=()=>members.some(m=>m.state!=='loaded'||!present(m.rank));
 function summary(){
  const n=nativeCount??members.length,shown=hidden?'—':String(n)+(complete||nativeCount!==null?'':'+');
  Q('#cg-hero-count').textContent=hidden?'Liste des membres non accessible':shown+' membre'+(n===1?'':'s')+(complete&&profilesDone?' · '+members.filter(m=>status(m.availability)==='available').length+' disponible(s) pour RP':'');
  const box=Q('#cg-summary');box.replaceChildren();
  for(const [k,v] of [['Membres',shown],['Disponibles RP',hidden||!profilesDone?'—':(complete?'':'≥ ')+members.filter(m=>status(m.availability)==='available').length],['Apprentis & chatons',hidden||!profilesDone?'—':(complete?'':'≥ ')+members.filter(m=>[ranks[3],ranks[5],ranks[6]].includes(role(m.rank))).length]]){const d=el('div','cg-stat');d.append(el('strong','',v),el('small','',k));box.append(d)}
 }
 function makeGauge(t,values,kind){
  const total=members.length,box=el('div','cg-gauge'),head=el('div','cg-gaugehead');head.append(el('strong','',t),el('span','',total+' membre'+(total===1?'':'s')));box.append(head);
  const bar=el('div','cg-bar');bar.setAttribute('aria-label',t);const key=el('div','cg-key'),current=Q(kind==='rank'?'#cg-rank':'#cg-sex').value;
  for(const v of values){
   const pct=total?Math.round(v.n*100/total):0,description=v.label+' : '+v.n+' ('+pct+' %)';
   const button=(cls)=>{const b=el('button',cls);b.type='button';b.dataset.cgFilter=kind;b.dataset.value=v.key;b.style.setProperty('--segment',v.color);b.title=description;b.setAttribute('aria-label',description);b.setAttribute('aria-pressed',String(current===v.key));return b};
   if(v.n){const b=button('');b.style.flexGrow=String(v.n);bar.append(b)}
   const b=button('');b.append(el('i'),document.createTextNode(v.label+' '),el('b','',String(v.n)));key.append(b)
  }
  box.append(bar,key);return box
 }
 function gauges(){
  const box=Q('#cg-gauges');box.replaceChildren();
  if(hidden){box.append(el('p','','Effectifs détaillés non accessibles.'));return}
  if(!profilesDone){box.append(el('p','','Chargement des champs de profil…'));return}
  if(!members.length){box.append(el('p','',complete?'Aucun membre dans ce groupe.':'Aucun membre accessible sur cette page.'));return}
  const n=members.length,colors=['var(--pb-rank-1)','var(--pb-rank-2)','var(--pb-rank-3)','var(--pb-rank-4)','var(--pb-rank-5)','var(--pb-rank-6)','var(--pb-rank-7)','var(--pb-rank-8)','var(--pb-rank-9)','var(--pb-rank-10)','var(--pb-rank-11)','var(--pb-rank-12)','var(--pb-rank-13)'];
  const rk=ranks.map((k,i)=>({key:k,label:plurals[i],n:members.filter(m=>role(m.rank)===k).length,color:colors[i]})).filter(x=>x.n>0);
  const sx=sexes.map((k,i)=>({key:k,label:['Femelles','Mâles','Autre / non renseigné'][i],n:members.filter(m=>gender(m.sex)===k).length,color:['var(--pb-sex-1)','var(--pb-sex-2)','var(--pb-sex-3)'][i]}));
  box.append(makeGauge('Répartition par rang',rk,'rank'),makeGauge('Répartition par sexe',sx,'sex'));
  if(!complete)box.append(el('p','','Répartition limitée aux '+n+' membres accessibles.'))
  else if(unavailable()||members.some(m=>!present(m.sex)))box.append(el('p','','Les champs absents figurent dans les catégories non renseignées.'))
 }
 function officers(){
  Q('#cg-officer-card').hidden=grouping()||hidden;
  const box=Q('#cg-officers');box.replaceChildren();if(grouping()||hidden)return;
  for(const r of ranks.slice(0,3)){
   const list=members.filter(m=>role(m.rank)===r);
   if(!list.length){const node=el('div','cg-officer'),txt=el('div');txt.append(el('small','',r),el('strong','',!profilesDone?'Chargement…':!complete||unavailable()?'Non confirmé':'Poste vacant'));node.append(el('span','cg-empty-photo','—'),txt);box.append(node);continue}
   for(const m of list){const node=el('div','cg-officer'),txt=el('div');txt.append(el('small','',m.rank),person(m),el('small','',[m.age,m.sex].filter(present).join(' · ')));node.append(photo(m),txt);box.append(node)}
  }
 }
 function opts(select,first,values){const old=select.value;select.replaceChildren(new Option(first,''),...values.map(([k,label])=>new Option(label,k)));if(values.some(([k])=>k===old))select.value=old}
 function options(){
  opts(Q('#cg-rank'),'Tous les rangs',ranks.filter(k=>members.some(m=>role(m.rank)===k)).map(k=>[k,plurals[ranks.indexOf(k)]]));
  opts(Q('#cg-sex'),'Tous les sexes',sexes.map(k=>[k,k]));
  const avail=[...new Set(members.map(m=>present(m.availability)?m.availability:'Non renseignée'))].sort((a,b)=>a.localeCompare(b,'fr'));opts(Q('#cg-available'),'Toutes disponibilités',avail.map(k=>[k,k]))
 }
 function results(){
  const [query,rank,sx,av,sort]=['#cg-query','#cg-rank','#cg-sex','#cg-available','#cg-sort'].map(k=>Q(k).value);
  let list=members.filter(m=>(!query||norm(m.name).includes(norm(query)))&&(!rank||role(m.rank)===rank)&&(!sx||gender(m.sex)===sx)&&(!av||(m.availability||'Non renseignée')===av));
  const order=(a,b)=>a.name.localeCompare(b.name,'fr'),age=m=>parseInt(m.age)||Infinity;
  return list.sort(sort==='name'?order:sort==='age'?(a,b)=>age(a)-age(b)||order(a,b):(a,b)=>ranks.indexOf(role(a.rank))-ranks.indexOf(role(b.rank))||order(a,b))
 }
 function drawRoster(){
  const box=Q('#cg-list'),list=results(),pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.max(1,Math.min(pages,page));box.replaceChildren();
  Q('#cg-count').textContent=list.length+' résultat'+(list.length!==1?'s':'')+' sur '+members.length+' membre'+(members.length!==1?'s':'');
  Q('#cg-page').textContent='Page '+page+' sur '+pages;Q('#cg-prev').disabled=page===1;Q('#cg-next').disabled=page===pages;
  if(!list.length){box.append(el('p','cg-noresult',loading?'Chargement des membres…':'Aucun membre ne correspond à la liste ou aux filtres.'));return}
  const wrap=el('div','cg-tablewrap'),table=el('table','cg-table'),thead=el('thead'),head=el('tr'),body=el('tbody');for(const t of ['Personnage','Rang','Âge','Sexe','Disponibilité RP','Accès'])head.append(el('th','',t));thead.append(head);
  for(const m of list.slice((page-1)*pageSize,page*pageSize)){
   const tr=el('tr'),who=el('td'),cell=el('div','cg-personcell'),s=el('td'),st=el('span','cg-status',m.availability||'Non renseignée');st.dataset.state=status(m.availability);s.append(st);cell.append(photo(m),person(m));if(m.moderator)cell.append(el('small','','Modérateur'));who.append(cell);
   const actions=el('td'),a=el('div','cg-actions'),full=link('Profil ↗',m.href,'cg-small');full.dataset.cgFull=m.id;a.append(full);if(m.mp)a.append(link('MP',m.mp,'cg-small'));actions.append(a);
   tr.append(who,el('td','',m.rank||'—'),el('td','',m.age||'—'),el('td','',m.sex||'—'),s,actions);body.append(tr)
  }table.append(thead,body);wrap.append(table);box.append(wrap)
 }
 function update(){
  summary();options();gauges();officers();drawRoster();
  const ready=members.filter(m=>m.state==='loaded').length;
  progress.textContent=hidden?'Liste réservée par Forumactif.':loading?'Chargement des membres…':!profilesDone?'Profils : '+ready+'/'+members.length:!complete?'Liste partielle : utiliser la pagination native.':ready<members.length?'Certains profils sont non accessibles.':'';
 }
 function management(){native.open=!complete||hidden;}
 async function collect(){
  try{
   if(hidden){loading=false;collected=true;profilesDone=true;return}
   merge(records,rows(document,location.href));members=[...records.values()];update();
   const current=pageUrl(url(location.href,true)),seen=new Set([current.href]),queue=pagination(document,location.href,groupId);
   if([...root.querySelectorAll('#cg-native-pagination a[href]')].some(a=>gid(url(a.getAttribute('href'),true))!==groupId))throw Error('Pagination non reconnue');
   while(queue.length){const u=queue.shift();if(seen.has(u.href))continue;if(seen.size>=80)throw Error('Pagination > 80 pages');seen.add(u.href);
    const {doc,base,final}=await read(u);if(gid(final)!==groupId||!doc.querySelector('#pb-group-view'))throw Error('Groupe inaccessible ou redirigé');
    merge(records,rows(doc,base));queue.push(...pagination(doc,base,groupId).filter(x=>!seen.has(x.href)));
   }
   members=[...records.values()];
   complete=nativeCount===null||nativeCount===members.length;
   if(!complete)console.warn('PB Clans : compteur natif différent de la liste visible.',nativeCount,members.length);
  }catch(e){members=[...records.values()];console.warn('PB Clans — liste native conservée.',e)}
  finally{loading=false;collected=true;root.dataset.cgCollection=hidden?'hidden':complete?'complete':'partial';management();update()}
  if(hidden)return;
  let index=0;
  await Promise.all(Array.from({length:Math.min(4,members.length)},async()=>{while(index<members.length){const m=members[index++];try{const {doc,base,final}=await read(m.href);if(uid(final)!==m.id)throw Error('Profil redirigé');Object.assign(m,readProfile(doc,m,base));m.state='loaded'}catch(e){m.state='unavailable'}m.avatar=await recoverAvatar(m);progress.textContent='Profils : '+members.filter(x=>x.state!=='pending').length+'/'+members.length}}));
  profilesDone=true;if(dialog?.open&&activeMember)mini(activeMember,miniGroup||neutral);root.dataset.cgProfiles=String(members.filter(m=>m.state==='loaded').length);update();
 }
 function ensureDialog(){
  if(dialog)return;
  dialog=el('dialog','pb-mini-dialog');dialog.id='pb-mini-dialog';dialog.dataset.pbMiniVersion=VERSION;dialog.dataset.pbMiniTrigger='groupe';dialog.setAttribute('aria-labelledby','pb-mini-name');stage=el('div','pb-mini-stage');dialog.append(stage);
  const close=el('button','pb-mini-close','×');close.type='button';close.setAttribute('aria-label','Fermer');dialog.append(close);close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('close',()=>{activeMember=null;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})});document.body.append(dialog)
 }
 function mini(m,g){
  miniGroup=g;
  let card=el('article','pb-mini-card'),photo=el('div','pb-mini-photo'),content=el('div','pb-mini-content');card.style.setProperty('--mini-clan',clampColor(g.color));const u=url(g.image);if(u)card.style.setProperty('--mini-art',artValue(u));paintImage(photo,m);
  const name=el('h2','pb-mini-name',m.name);name.id='pb-mini-name';if(g.name)content.append(el('small','pb-mini-clan',g.name));content.append(name);if(m.rank)content.append(el('p','pb-mini-rank',m.rank));
  const facts=el('div','pb-mini-facts');for(const [k,v] of [['Âge',m.age],['Sexe',m.sex],['Pronoms',m.pronouns],['Clan',g.name]])if(present(v)){const f=el('div','pb-mini-fact');f.append(el('small','',k),el('strong','',v));facts.append(f)}if(facts.children.length)content.append(facts);
  if(present(m.availability)){const node=el('div','pb-mini-availability',m.availability);node.dataset.status=status(m.availability)==='available'?'open':'limited';content.append(node)}
  if(present(m.credit))content.append(el('p','pb-mini-credit','Crédits avatar : '+m.credit));
  const links=el('div','pb-mini-actions'),full=link('Profil complet ↗',m.href,'pb-mini-action pb-mini-primary');full.dataset.cgMiniFull='true';links.append(full);
  if(m.carnetUrl)links.append(link('▤ Carnet',m.carnetUrl,'pb-mini-action'));if(m.mp)links.append(link('✉ MP',m.mp,'pb-mini-action'));content.append(links);card.append(photo,content);stage.replaceChildren(card);dialog.dataset.pbMiniUser=m.id;dialog.dataset.pbMiniGroup=g.key||'neutre'
 }
 function openMini(m,a){
  if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return false;
  ensureDialog();previousFocus=a;activeMember=m;const primary=c?.groups?.find(g=>Number(g.id)===Number(m.primary?.id));mini(m,primary?{...primary,color:m.primary.color||primary.color}:neutral);if(!dialog.open)dialog.showModal();dialog.querySelector('.pb-mini-close').focus({preventScroll:true});
  if(!primary&&c?.resolve)c.resolve(m.id,m.primary).then(r=>{if(dialog.open&&activeMember===m)mini(m,r.group||neutral)}).catch(()=>{});
  return true
 }
 window.addEventListener('click',e=>{
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const a=e.target.closest?.('a[href]');if(!a)return;
  if(a.matches('#pb-group-view a[data-cg-full],#pb-mini-dialog a[data-cg-mini-full]')){const u=url(a.getAttribute('href'),true);if(uid(u)){e.preventDefault();e.stopImmediatePropagation();if(dialog?.open)dialog.close();location.assign(u.href)}return}
  if(!a.matches('#pb-group-view a[data-cg-mini]'))return;const m=records.get(a.dataset.cgMini);if(m)try{if(openMini(m,a)){e.preventDefault();e.stopImmediatePropagation()}}catch(e){console.warn('PB Clans : lien natif conservé',e)}
 },true);
 Q('#cg-query').addEventListener('input',()=>{page=1;drawRoster()});
 for(const s of ['#cg-rank','#cg-sex','#cg-available','#cg-sort'])Q(s).addEventListener('change',()=>{page=1;gauges();drawRoster()});
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='cg-prev'||b.id==='cg-next'){page+=b.id==='cg-prev'?-1:1;drawRoster();return}
  if(b.id==='cg-reset'){['#cg-query','#cg-rank','#cg-sex','#cg-available'].forEach(s=>Q(s).value='');Q('#cg-sort').value='rank';page=1;gauges();drawRoster();return}
  if(b.dataset.cgFilter){const select=Q(b.dataset.cgFilter==='rank'?'#cg-rank':'#cg-sex'),v=b.dataset.value;select.value=select.value===v?'':v;page=1;gauges();drawRoster();Q('#cg-roster').scrollIntoView({block:'start',behavior:'smooth'})}
 });
 // Place the original membership form just under the clan navigation; no inputs are cloned.
 modern.insertBefore(info,Q('.cg-overview'));root.dataset.cgReady=VERSION;modern.hidden=false;
 if(hidden)Q('#cg-roster').hidden=true;
 if(nativeColor)group.color=clampColor(nativeColor,group.color);cover();navigation(c?.groups||[]);update();
 c?.catalog?.().then(list=>{const g=list.find(g=>String(g.id)===groupId);if(g)Object.assign(group,g,{name:title});cover();navigation(list)}).catch(()=>{});
 collect();
 window.PBClans.diagnostic=()=>({version:VERSION,mode:'groupe',id:groupId,name:title,collection:root.dataset.cgCollection||'loading',nativeCount,visible:members.length,moderators:members.filter(m=>m.moderator).length,profiles:members.filter(m=>m.state==='loaded').length,profileFieldsComplete:profilesDone,avatars:members.map(m=>({id:m.id,pseudo:m.name,source:m.avatarSource||'pending',present:!!m.avatar})),description:!!Q('#pb-native-group-desc'),nativeManagement:!!Q('form[name=post]'),membership:!!Q('#cg-native-info form'),miniProfile:!!dialog});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
