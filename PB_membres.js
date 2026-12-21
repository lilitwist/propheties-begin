/* PB 9.2 — Annuaire : galerie native, profil simple 8.3.3, groupes 7.7.1. */
(function(){
'use strict';
const VERSION='9.2', root=document.getElementById('pb-member-view');
if(!root)return;
const Q=s=>root.querySelector(s), norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''), clean=s=>String(s??'').trim();
const present=s=>!!clean(s)&&!/^[-–—]+$|^non renseign[eé]$|^aucun$/i.test(clean(s));
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
function url(raw,local=false,base=location.origin){
 try{let s=clean(raw);if(!s)return null;if(/^www\./i.test(s))s='https://'+s;if(!/^(https?:\/\/|\/[^/]|\/\/)/i.test(s))return null;const u=new URL(s,base);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u:null;}catch{return null;}
}
const idOf=u=>u?.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]||null;
const config=window.PBGroupes;
const neutral=config?.neutral||{key:'neutre',name:'',color:'var(--pb-clan-neutral)',image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg'};
const groupFor=p=>config?.groups?.find(g=>g.id===Number(p?.id))||null;
function memberFrom(row,base=location.href){
 const nameNode=row.querySelector('.md-native-name');
 const links=[...(nameNode?.querySelectorAll('a[href]')||[])],href=links.map(a=>url(a.getAttribute('href'),true,base)).find(idOf);
 const id=idOf(href),name=clean(nameNode?.textContent);if(!id||!name)return null;
 const primary=config?.nativeGroup?.(nameNode)||null,group=groupFor(primary)||neutral;
 return {id,name,href,primary,group:{...group,color:primary?.color||group.color},groupState:primary?'native':'pending',
 avatar:url(row.querySelector('.md-native-avatar img[src]')?.getAttribute('src'),false,base),
 mp:url(row.querySelector('.md-native-contact a[href*="privmsg"]')?.getAttribute('href'),true,base),
 carnetUrl:null,rank:'',age:'',sex:'',pronouns:'',availability:'',credit:'',state:'pending'};
}
const rowsFrom=(doc,base)=>[...doc.querySelectorAll('#pb-member-view .md-source-card')].map(r=>memberFrom(r,base)).filter(Boolean);
const records=new Map(), ready=new Map();
let members=[],columns=5,page=1,collected=false,complete=false,collecting=true,filtering=false,hydrating=0,allRequested=false;
const grid=Q('#md-list'),pages=Q('#md-pages'),progress=Q('#md-progress'),selects=['#md-clan','#md-rank','#md-sex','#md-availability'];
const native=Q('#md-native'),nativePages=Q('#md-native-pagination');
function add(list){for(const m of list)if(!records.has(m.id))records.set(m.id,m);members=[...records.values()];}
async function read(u){
 const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
 const final=url(r.url||u.href,true);if(!final)throw Error('Redirection hors forum');
 return {doc:new DOMParser().parseFromString(await r.text(),'text/html'),base:final.href};
}
function listUrl(raw,base){
 let u;
 try{u=new URL(raw,base);}catch{return null;}
 if(u.origin!==location.origin||!/^\/memberlist\/?$/.test(u.pathname))return null;
 u.hash='';u.searchParams.sort();return u;
}
function pagination(doc,base){return [...doc.querySelectorAll('#md-native-pagination a[href]')].map(a=>listUrl(a.getAttribute('href'),base)).filter(Boolean);}
const offset=u=>Number(u.searchParams.get('start')||0)||0;
async function collect(){
 const current=listUrl(location.href,location.href);if(!current){collected=true;collecting=false;render();return;}
 const startList=[...records.values()],seen=new Set([current.href]),pending=pagination(document,location.href),chunks=[{order:offset(current),list:startList}];
 try{
  if(nativePages.querySelector('a[href]')&&!pending.length)throw Error('Liens de pagination non reconnus');
  while(pending.length){
   const u=pending.shift();if(seen.has(u.href))continue;
   if(seen.size>=80)throw Error('Limite de 80 pages atteinte');
   seen.add(u.href);const {doc,base}=await read(u);
   if(!doc.querySelector('#pb-member-view #md-native'))throw Error('Page de membres inaccessible');
   chunks.push({order:offset(u),list:rowsFrom(doc,base)});pending.push(...pagination(doc,base).filter(x=>!seen.has(x.href)));
  }
  complete=true;
 }catch(e){console.warn('PB Membres — pagination native conservée',e);}
 if(complete){
  records.clear();chunks.sort((a,b)=>a.order-b.order).forEach(c=>add(c.list));
  nativePages.hidden=true;
 }else{members=[...records.values()];nativePages.hidden=false;}
 collecting=false;collected=true;root.dataset.mdCollection=complete?'complete':'partial';
 rebuildOptions();render();if(allRequested)loadAll();
}
function fieldRows(doc){
 const result=new Map();
 doc.querySelectorAll('#pb-profile-view .profile_content .profile_field').forEach(row=>{
  const label=norm(row.querySelector('label')?.textContent),field=row.querySelector('field .field_uneditable')||row.querySelector('field');
  if(!label||!field)return;const copy=field.cloneNode(true);copy.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid,#opentopics,#alltopics,#allposts,script,style').forEach(n=>n.remove());result.set(label,copy);
 });return result;
}
function readProfile(doc,m,base){
 const profile=doc.querySelector('#pb-profile-view');if(!profile)throw Error('Profil simple non accessible');
 const fields=fieldRows(doc),get=(...labels)=>labels.map(k=>fields.get(norm(k))).find(Boolean);
 const val=(...labels)=>{const n=get(...labels),s=clean(n?.textContent)||clean(n?.querySelector('img')?.alt);return present(s)?s:'';};
 let age=val('Âge du personnage','Âge');if(/^\d+$/.test(age))age+=' lunes';
 const rank=profile.querySelector('#pb-pf-native-rank'),carnet=get('Carnet','Carnet de bord');
 return {rank:clean(rank?.textContent)||clean(rank?.querySelector('img')?.alt),
 age,sex:val('Sexe du personnage','Sexe'),availability:val('Disponibilité RP'),pronouns:val('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),credit:val('Crédits avatar','Crédit avatar'),
 primary:config?.nativeGroup?.(profile.querySelector('h1.page-title'))||m.primary,
 avatar:m.avatar||url(profile.querySelector('#user_avatar img[src]')?.getAttribute('src'),false,base),
 carnetUrl:url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent,false,base),
 mp:m.mp||url(profile.querySelector('.profile_contact a[href*="privmsg"]')?.getAttribute('href'),true,base)};
}
const queue=[];let running=0;
function request(m){
 if(ready.has(m.id))return ready.get(m.id);
 let settle;const p=new Promise(r=>settle=r);ready.set(m.id,p);queue.push({m,settle});pump();return p;
}
function pump(){
 while(running<4&&queue.length){const {m,settle}=queue.shift();running++;hydrating++;updateProgress();
  (async()=>{
   try{const {doc,base}=await read(m.href);if(idOf(url(base,true))!==m.id)throw Error('Profil redirigé');const d=readProfile(doc,m,base);Object.assign(m,d);m.state='loaded';}
   catch(e){m.state='unavailable';}
   try{if(config?.resolve){const resolved=await config.resolve(m.id,m.primary);m.group=resolved.group||neutral;m.groupState=resolved.state;}
    else m.groupState='unverified';
   }catch{m.groupState='unverified';}
  })().finally(()=>{running--;hydrating--;settle(m);updateCard(m);rebuildOptions();updateProgress();pump();});
 }
}
function loadAll(){allRequested=true;if(collecting){updateProgress();return;}if(filtering)return;filtering=true;Promise.all(members.map(request)).then(()=>{filtering=false;rebuildOptions();render();});updateProgress();}
function updateProgress(){
 const n=members.filter(m=>m.state!=='pending').length;
 progress.textContent=collecting?'Chargement de la liste complète…':filtering?'Chargement des champs : '+n+'/'+members.length:hydrating?'Chargement des profils…':!complete?'Pagination native conservée : filtres de cette page uniquement.':members.some(m=>m.state==='unavailable')?'Certains champs ne sont pas accessibles.':'';
 root.dataset.mdProfiles=String(n);
}
function options(select,values){
 const value=select.value,old=[...select.options].slice(1).map(o=>o.value).join('|'),next=values.join('|');if(old===next)return;
 const first=select.options[0];select.replaceChildren(first,...values.map(v=>{const o=el('option','',v);o.value=v;return o;}));if(values.includes(value))select.value=value;
}
function rebuildOptions(){
 const unique=a=>[...new Set(a.filter(present))].sort((a,b)=>a.localeCompare(b,'fr'));
 options(Q('#md-clan'),unique([...(config?.groups||[]).map(g=>g.name),...members.map(m=>m.group?.name)]));
 options(Q('#md-rank'),unique(members.map(m=>m.rank)));
 options(Q('#md-sex'),unique(members.map(m=>m.sex)));
 options(Q('#md-availability'),unique(members.map(m=>m.availability)));
}
function link(label,href,cls='md-action'){
 const a=el(href?'a':'span',cls,label);if(href)a.href=href.href;else{a.setAttribute('aria-disabled','true');a.title='Non renseigné ou non accessible';}return a;
}
function image(target,m){
 target.replaceChildren();if(m.avatar){const img=el('img');img.src=m.avatar.href;img.alt='Avatar de '+m.name;img.loading='lazy';img.addEventListener('error',()=>{target.replaceChildren(el('span','md-initials',m.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()));},{once:true});target.append(img);}
 else target.append(el('span','md-initials',m.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()));
}
function paint(card,m){
 card.style.setProperty('--clan',CSS.supports('color',m.group?.color||'')?m.group.color:neutral.color);card.dataset.mdState=m.state;card.dataset.mdGroup=m.group?.key||'neutre';card.dataset.mdGroupState=m.groupState;
 const overlay=card.querySelector('.md-portrait-overlay');overlay.textContent=m.group?.name||((m.groupState==='none')?'Sans clan':'—');overlay.title=overlay.textContent;
 const meta=card.querySelector('.md-card-meta');meta.replaceChildren();if(present(m.rank))meta.append(el('span','',m.rank));if(present(m.age)||present(m.sex))meta.append(el('small','',[m.age,m.sex].filter(present).join(' · ')));
 if(!meta.children.length)meta.append(el('small','',m.state==='pending'?'Chargement…':'—'));
 const status=card.querySelector('.md-status');status.textContent=present(m.availability)?m.availability:'RP non renseigné';status.dataset.status=!present(m.availability)?'unknown':/indisponible|non disponible|ferm[ée]/i.test(m.availability)?'closed':/demande|pause/i.test(m.availability)?'limited':/disponible/i.test(m.availability)?'available':'unknown';
 if(card.dataset.mdAvatar!==String(m.avatar?.href||'')){card.dataset.mdAvatar=m.avatar?.href||'';image(card.querySelector('.md-photo'),m);}
 const actions=card.querySelector('.md-actions');actions.replaceChildren(link('Profil ↗',m.href),link('▤ Carnet',m.carnetUrl),link('✉ MP',m.mp));actions.firstElementChild.dataset.mdFull='true';
}
function card(m){
 const c=el('article','md-card');c.dataset.mdId=m.id;const photo=link('',m.href,'md-photo');photo.dataset.mdMini=m.id;photo.setAttribute('aria-label','Mini-profil de '+m.name);
 const overlay=el('span','md-portrait-overlay'),copy=el('div','md-card-copy'),name=el('div','md-card-name'),a=link(m.name,m.href,'md-name');a.dataset.mdMini=m.id;name.append(a);
 copy.append(name,el('div','md-card-meta'),el('span','md-status'),el('div','md-actions'));c.append(photo,overlay,copy);paint(c,m);return c;
}
function updateCard(m){const c=grid.querySelector('[data-md-id="'+m.id+'"]');if(c)paint(c,m);}
function fit(){const w=root.clientWidth;if(!w)return;const next=Math.max(1,Math.min(5,Math.floor((w+9)/159)));if(next!==columns){const offset=(page-1)*columns*5;columns=next;page=Math.floor(offset/(5*columns))+1;}}
function render(){
 fit();const values=selects.map(s=>Q(s).value),list=members.filter(m=>values.every((v,i)=>!v||v===[m.group?.name,m.rank,m.sex,m.availability][i]));
 const size=columns*5,max=Math.max(1,Math.ceil(list.length/size));page=Math.min(page,max);const shown=list.slice((page-1)*size,page*size);
 grid.style.setProperty('--md-columns',columns);grid.replaceChildren(...(shown.length?shown.map(card):[el('div','md-empty',filtering?'Chargement des champs de profil…':'Aucun personnage ne correspond à ces filtres.')]));
 Q('#md-results').textContent=list.length+' personnage'+(list.length===1?'':'s')+' sur '+members.length+(filtering?' · résultats provisoires':'');
 Q('#md-total').textContent=String(members.length);Q('.md-total').hidden=false;
 pages.replaceChildren();if(max>1){let indices=[...new Set([1,page-2,page-1,page,page+1,page+2,max].filter(i=>i>=1&&i<=max))].sort((a,b)=>a-b);for(const n of indices){const b=el('button','',String(n));b.type='button';b.dataset.mdPage=String(n);if(n===page)b.setAttribute('aria-current','page');pages.append(b);}}
 updateProgress();shown.forEach(request);
}

// Le même balisage que le mini-profil 8.4.2 (son CSS reste intact).
let dialog,stage,previousFocus,activeMember;
function addFact(grid,label,value){
 if(!present(value))return;
 const f=el('div','pb-mini-fact');f.append(el('small','',label),el('strong','',value));grid.append(f);
}
function action(label,href,primary=false){
 const a=el('a',primary?'pb-mini-action pb-mini-primary':'pb-mini-action',label);a.href=href.href;
 if(primary)a.dataset.pbMiniProfileLink='true';return a;
}
function ensureDialog(){
 if(dialog)return;
 dialog=el('dialog','pb-mini-dialog');dialog.id='pb-mini-dialog';dialog.setAttribute('aria-labelledby','pb-mini-name');dialog.dataset.pbMiniVersion=VERSION;
 stage=el('div','pb-mini-stage');dialog.append(stage);
 const close=el('button','pb-mini-close','×');close.type='button';close.title='Fermer';close.setAttribute('aria-label','Fermer le mini-profil');dialog.append(close);
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>{activeMember=null;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
 document.body.append(dialog);
}
function renderMini(data){
 const card=el('article','pb-mini-card'),photo=el('div','pb-mini-photo'),content=el('div','pb-mini-content');
 card.style.setProperty('--mini-clan',CSS.supports('color',data.color)?data.color:'var(--pb-clan-neutral)');
 // L'image du groupe est celle déjà appliquée à Chroniques, jamais une seconde configuration.
 const match=data.art.match(/^url\(["']?(https?:\/\/[^"')]+)["']?\)$/i);
 if(match){const image=url(match[1]);if(image)card.style.setProperty('--mini-art','url("'+image.href.replace(/["\\]/g,'')+'")');}
 if(data.avatar){
  const img=el('img');img.src=data.avatar.href;img.alt='Avatar de '+data.name;img.addEventListener('error',()=>{photo.replaceChildren(el('span','pb-mini-initials',data.name.slice(0,2).toUpperCase()));},{once:true});photo.append(img);
 }else photo.append(el('span','pb-mini-initials',data.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()||'✦'));
 if(present(data.clan))content.append(el('small','pb-mini-clan',data.clan));
 const title=el('h2','pb-mini-name',data.name);title.id='pb-mini-name';content.append(title);
 if(present(data.rank))content.append(el('p','pb-mini-rank',data.rank));
 const facts=el('div','pb-mini-facts');
 addFact(facts,'Âge',data.age);addFact(facts,'Sexe',data.sex);addFact(facts,'Pronoms',data.pronouns);addFact(facts,'Clan',data.clan);
 if(facts.children.length)content.append(facts);
 if(present(data.availability)){
  const status=el('div','pb-mini-availability',data.availability);status.dataset.status=/demande|pause|indisponible|non disponible|ferm[ée]/i.test(data.availability)?'limited':/disponible/i.test(data.availability)?'open':'neutral';content.append(status);
 }
 if(present(data.credit))content.append(el('p','pb-mini-credit','Crédits avatar : '+data.credit));
 const links=el('div','pb-mini-actions');links.append(action('Profil complet ↗',data.href,true));
 if(data.carnetUrl)links.append(action('▤ Carnet',data.carnetUrl));
 if(data.mp)links.append(action('✉ MP',data.mp));
 content.append(links);card.append(photo,content);stage.replaceChildren(card);
 dialog.dataset.pbMiniGroup=activeMember?.group?.key||'neutre';
 dialog.dataset.pbMiniUser=data.href.pathname.match(/^\/u(\d+)/)?.[1]||'';
}

function miniData(m){return {...m,clan:m.group?.name||'',color:m.group?.color||neutral.color,art:'url("'+(m.group?.image||neutral.image)+'")'};}
function openMini(m,focus){
 ensureDialog();if(typeof dialog.showModal!=='function')return false;
 activeMember=m;previousFocus=focus;dialog.dataset.pbMiniTrigger='annuaire';renderMini(miniData(m));if(!dialog.open)dialog.showModal();
 dialog.querySelector('.pb-mini-close').focus({preventScroll:true});
 request(m).then(()=>{if(dialog.open&&activeMember===m)renderMini(miniData(m));});return true;
}
window.addEventListener('click',e=>{
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.('a[href]');if(!a)return;
 if(a.matches('#pb-member-view a[data-md-full],#pb-mini-dialog a[data-pb-mini-profile-link]')){
  const h=url(a.getAttribute('href'),true);if(!idOf(h))return;e.preventDefault();e.stopImmediatePropagation();if(dialog?.open)dialog.close();location.assign(h.href);return;
 }
 if(!a.matches('#pb-member-view a[data-md-mini]'))return;
 const m=records.get(a.dataset.mdMini);if(!m)return;
 try{if(openMini(m,a)){e.preventDefault();e.stopImmediatePropagation();}}catch(e){console.warn('PB Membres — ouverture du profil natif',e);}
},true);
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.mdPage){page=Number(b.dataset.mdPage);render();Q('.md-statusbar').scrollIntoView({block:'start',behavior:'smooth'});}
 if(b.id==='md-reset'){selects.forEach(s=>Q(s).value='');page=1;render();}
});
root.addEventListener('focusin',e=>{if(selects.some(s=>e.target.matches(s)))loadAll();});
root.addEventListener('change',e=>{if(selects.some(s=>e.target.matches(s))){page=1;render();loadAll();}});
add(rowsFrom(document,location.href));
if(native.querySelector('.md-source-card')&&!members.length){console.warn('PB Membres — liens natifs non reconnus');return;}
root.dataset.mdReady=VERSION;root.dataset.mdCollection='loading';
native.hidden=true;grid.hidden=false;pages.hidden=false;Q('.md-filters').hidden=false;Q('.md-statusbar').hidden=false;
rebuildOptions();render();collect();
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{const old=columns;fit();if(old!==columns)render();});observer.observe(root);}
else window.addEventListener('resize',()=>{const old=columns;fit();if(old!==columns)render();});
window.PBMembres={version:VERSION,diagnostic:()=>({members:members.length,columns,rows:5,collection:root.dataset.mdCollection,profiles:members.filter(m=>m.state==='loaded').length,unavailable:members.filter(m=>m.state==='unavailable').length,groups:members.map(m=>({name:m.name,group:m.group?.name||'',state:m.groupState,profile:m.state}))})};
})();
