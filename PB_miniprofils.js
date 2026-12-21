/* PB 8.4.5 — mini-profil immersif, données Chroniques 7.7.1. */
(function(){
'use strict';
const VERSION='8.4.5';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const clean=s=>String(s||'').trim();
const present=s=>!!clean(s)&&!/^[-–—]+$|^non renseign[eé]$|^aucun$/i.test(clean(s));
function url(raw,local=false){
 try{let s=clean(raw);if(!s)return null;if(/^www\./i.test(s))s='https://'+s;
  if(!/^(https?:\/\/|\/[^/]|\/\/)/i.test(s))return null;
  const u=new URL(s,location.origin);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u:null;
 }catch{return null;}
}
function profileLink(raw){const u=url(raw,true);return u&&/^\/u\d+(?:$|[/-])/.test(u.pathname)?u:null;}
function readPost(post,anchor){
 const href=profileLink(anchor.getAttribute('href'));if(!href)return null;
 const fields=new Map();
 post.querySelectorAll('.post_profile .user_field').forEach(row=>{
  const label=norm(row.querySelector('.field_label')?.textContent);
  const content=row.querySelector('.field_content');if(label&&content)fields.set(label,content);
 });
 const get=(...labels)=>labels.map(k=>fields.get(norm(k))).find(Boolean);
 const value=(...labels)=>clean(get(...labels)?.textContent);
 const name=clean(post.querySelector('.pm-name')?.textContent)||clean(post.querySelector('.post_pseudo')?.textContent);
 if(!name)return null;
 let age=value('Âge du personnage','Âge');if(/^\d+$/.test(age))age+=' lunes';
 const rank=clean(post.querySelector('.post_rank')?.textContent)||post.querySelector('.post_rank img')?.alt||post.querySelector('.pm-chips .pm-chip')?.textContent||'';
 const clan=clean(post.querySelector('.pm-clan-value')?.textContent);
 const art=(post.style.getPropertyValue('--pm-art')||'').trim();
 const color=(post.style.getPropertyValue('--pm-clan')||'var(--pb-clan-neutral)').trim();
 const avatar=url(post.querySelector('.post_avatar img[src]')?.getAttribute('src')||post.querySelector('.pm-photo img[src]')?.getAttribute('src'));
 const carnet=get('Carnet','Carnet de bord'),nativeCarnet=[...post.querySelectorAll('.pm-overlay a[href]')].find(a=>norm(a.textContent)==='carnetdebord');
 const carnetUrl=url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent)||url(nativeCarnet?.getAttribute('href'));
 const mp=url(post.querySelector('.post_contact a[href*="privmsg"]')?.getAttribute('href'),true)||url(post.querySelector('.pm-overlay a[href*="privmsg"]')?.getAttribute('href'),true);
 return {name,href,age,rank,clan,art,color,avatar,carnetUrl,mp,sex:value('Sexe du personnage','Sexe'),pronouns:value('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),availability:value('Disponibilité RP'),credit:value('Crédits avatar','Crédit avatar')};
}
let dialog,stage,previousFocus,observer,activePost,activeAnchor,externalRequest;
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
 dialog.addEventListener('close',()=>{externalRequest?.abort();externalRequest=null;observer?.disconnect();observer=null;activePost=null;activeAnchor=null;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
 document.body.append(dialog);
}
function render(data, targetStage=stage, targetDialog=dialog){
 const card=el('article','pb-mini-card'),photo=el('div','pb-mini-photo'),content=el('div','pb-mini-content');
 card.style.setProperty('--mini-clan',CSS.supports('color',data.color)?data.color:'var(--pb-clan-neutral)');
 // L'image du groupe est celle déjà appliquée à Chroniques, jamais une seconde configuration.
 const match=data.art.match(/^url\(["']?(https?:\/\/[^"')]+)["']?\)$/i);
 if(match){const image=url(match[1]);if(image)card.style.setProperty('--mini-art','url("'+image.href.replace(/["\\]/g,'')+'")');}
 if(data.avatar){
  const img=el('img');img.src=data.avatar.href;img.alt='Avatar de '+data.name;img.addEventListener('error',()=>{photo.replaceChildren(el('span','pb-mini-initials',data.name.slice(0,2).toUpperCase()));},{once:true});photo.append(img);
 }else photo.append(el('span','pb-mini-initials',data.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()||'✦'));
 if(present(data.clan))content.append(el('small','pb-mini-clan',data.clan));
 const title=el('h2','pb-mini-name',data.name);if(targetDialog===dialog)title.id='pb-mini-name';content.append(title);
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
 content.append(links);card.append(photo,content);targetStage.replaceChildren(card);
 targetDialog.dataset.pbMiniGroup=data.groupKey||activePost?.dataset.pmGroup||'neutre';
 targetDialog.dataset.pbMiniUser=data.href.pathname.match(/^\/u(\d+)/)?.[1]||'';
}
function open(post,anchor,trigger){
 const data=readPost(post,anchor);if(!data)return false;
 ensureDialog();if(typeof dialog.showModal!=='function')return false;
 externalRequest?.abort();externalRequest=null;
 previousFocus=anchor;activePost=post;activeAnchor=anchor;
 dialog.dataset.pbMiniTrigger=trigger;
 if(trigger==='avatar'){
  const photo=anchor.closest('.pm-photo'),toggle=photo?.querySelector('.pm-access');
  if(toggle){photo.classList.remove('pm-open');toggle.setAttribute('aria-expanded','false');previousFocus=toggle;}
 }
 render(data);if(!dialog.open)dialog.showModal();
 observer?.disconnect();
 observer=new MutationObserver(()=>{if(dialog.open&&activePost&&activeAnchor){const d=readPost(activePost,activeAnchor);if(d)render(d);}});
 observer.observe(post,{attributes:true,attributeFilter:['style','data-pm-group','data-pm-group-state']});
 dialog.querySelector('.pb-mini-close').focus({preventScroll:true});
 return true;
}
function handle(e){
 // Capture au niveau window : avant les gestionnaires du popup natif, y compris ceux du document.
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const anchor=e.target.closest?.('a[href]');if(!anchor)return;
 const href=profileLink(anchor.getAttribute('href'));if(!href)return;
 if(anchor.matches('#pb-mini-dialog a[data-pb-mini-profile-link], .wombat-aside.pb-mini-native a[data-pb-mini-profile-link]')){
  e.preventDefault();e.stopImmediatePropagation();
  if(dialog?.open)dialog.close();location.assign(href.href);return;
 }
 const post=anchor.closest('#pb-topic-view .post_row.pm-enhanced');
 if(!post||post.id==='0')return;
 const trigger=anchor.closest('.pm-name')?'pseudo':
  anchor.closest('.pm-overlay')&&norm(anchor.textContent)==='voirleprofil'?'avatar':null;
 if(!trigger||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 try{if(open(post,anchor,trigger)){e.preventDefault();e.stopImmediatePropagation();}}catch(err){console.warn('PB Mini-profils : retour au lien natif',err);if(dialog?.open)dialog.close();}
}

/* Wombat (QEEL, listes et autres déclencheurs natifs) :
   le popup d'origine reste responsable de son ouverture/fermeture.
   On ne lit que les champs déjà rendus et autorisés par Forumactif. */
const nativeCards=new WeakMap(), activeNativeRoots=new Set();
let nativeWatcher=null,lastNativeTrigger=null;
// Le champ Forumactif contient souvent la valeur affichée ET un éditeur masqué.
const nativeValue=s=>{const t=clean(s);return present(t)&&!/^[-–—\s]*aucun(?:e)?[-–—\s]*$/i.test(t)?t:'';};
function nativeField(row){
 const field=row?.querySelector('field');if(!field)return null;
 return field.querySelector('.field_uneditable')||field;
}
function readNativeValue(field){
 if(!field)return '';
 const select=[...field.querySelectorAll('select')];
 const choices=[...field.querySelectorAll('input[type="radio"],input[type="checkbox"]')];
 // Ne jamais lire textContent d'un select : il inclut toutes les options.
 const values=[];
 for(const control of select){
  for(const opt of control.selectedOptions||[])if(!opt.disabled&&opt.value!=='')values.push(nativeValue(opt.textContent));
 }
 for(const control of choices)if(control.checked){
  const label=control.labels?.[0]||control.closest('label');
  const fallback=/^\d+$|^on$/i.test(control.value)?'':control.value;
  values.push(nativeValue(label?.textContent||fallback));
 }
 // Les contrôles d'édition ne doivent pas polluer la valeur publique.
 const copy=field.cloneNode(true);
 // Les libellés de choix ne sont pas eux-mêmes la valeur du champ.
 for(const control of copy.querySelectorAll('input[type="radio"],input[type="checkbox"]')){
  const enclosing=control.closest('label');
  if(enclosing&&copy.contains(enclosing))enclosing.remove();
  if(control.id)for(const label of copy.querySelectorAll('label[for]'))if(label.getAttribute('for')===control.id)label.remove();
 }
 copy.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid,select,input,textarea,button,script,style,[hidden],#opentopics,#alltopics,#allposts').forEach(x=>x.remove());
 const displayed=nativeValue(copy.textContent)||nativeValue(copy.querySelector('img[alt]')?.alt);
 if(displayed)return displayed;
 // Si une valeur publique distincte existe mais est vide, ne pas inventer une valeur.
 if(field.classList.contains('field_uneditable')&&!select.length&&!choices.length)return '';
 return [...new Set(values.filter(Boolean))].join(', ');
}
function nativePortrait(source){
 return url(source?.querySelector('#user_avatar img[src],.profile_avatar img[src]')?.getAttribute('src'));
}
const userId=a=>profileLink(a?.getAttribute('href'))?.pathname.match(/^\/u(\d+)/)?.[1];
async function recoverNativeAvatar(data,signal){
 if(data.avatar)return {avatar:data.avatar,method:'native'};
 const me=window._userdata;
 if(me&&String(me.user_id)===data.id&&typeof me.avatar==='string'){
  const markup=new DOMParser().parseFromString(me.avatar,'text/html');
  const avatar=url(markup.querySelector('img[src]')?.getAttribute('src')||me.avatar);
  if(avatar)return {avatar,method:'active-account'};
 }
 async function read(raw){
  const u=url(raw,true);if(!u||signal.aborted)throw Error('Adresse inaccessible');
  const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache',signal});
  if(!r.ok||!url(r.url||u.href,true))throw Error('Page inaccessible');
  return new DOMParser().parseFromString(await r.text(),'text/html');
 }
 // Même source que le dossier A, avec contrôle de l'identifiant exact.
 try{
  const d=await read('/memberlist?username='+encodeURIComponent(data.name));
  for(const a of d.querySelectorAll('a[href]'))if(userId(a)===data.id){
   const row=a.closest('.md-source-card,.member-card,.memberlist_row,.memberlist-row,.member-row,tr,li');
   if(!row)continue;
   const img=row.querySelector('.md-native-avatar img[src],.member-avatar img[src],.member_avatar img[src],.avatar img[src],.avatar-mini img[src],img.avatar[src]');
   const avatar=url(img?.getAttribute('src'));
   if(avatar)return {avatar,method:'memberlist'};
  }
 }catch{}
 // Repli sur les avatars des messages publics de ce membre uniquement.
 const visited=new Set();
 for(const target of data.searchLinks){
  if(signal.aborted||visited.size>=4)break;
  try{
   const d=await read(target);
   for(const a of d.querySelectorAll('a[href^="/t"]')){
    const u=url(a.getAttribute('href'),true);
    if(!u||!/^\/t\d+/.test(u.pathname)||visited.has(u.pathname))continue;
    if(visited.size>=4||signal.aborted)break;visited.add(u.pathname);
    try{
     const topic=await read(u.href);
     for(const post of topic.querySelectorAll('.post_row')){
      if(![...post.querySelectorAll('.post_pseudo a[href],.post_pseudo[href]')].some(a=>userId(a)===data.id))continue;
      const avatar=url(post.querySelector('.post_avatar img[src]')?.getAttribute('src'));
      if(avatar)return {avatar,method:'message'};
     }
    }catch{}
   }
  }catch{}
 }
 return {avatar:null,method:'unavailable'};
}
function readNative(root){
 const source=root.querySelector(':scope > #wombat');
 const title=source?.querySelector('h1.page-title'), info=source?.querySelector('.user_profile .profile_content');
 if(!title||!info)return null;
 const idLink=info.querySelector('#allposts[href],#opentopics[href],#alltopics[href]');
 const id=url(idLink?.getAttribute('href'),true)?.pathname.match(/^\/(?:spa|sta|st)\/u(\d+)$/)?.[1];
 if(!id)return null;
 const name=clean(title.textContent);if(!name)return null;
 const href=profileLink('/u'+id);if(!href)return null;
 const fields=new Map();
 info.querySelectorAll('.profile_field').forEach(row=>{
  const label=norm(row.querySelector('label')?.textContent);
  const content=nativeField(row);if(label&&content)fields.set(label,content);
 });
 const get=(...names)=>names.map(n=>fields.get(norm(n))).find(Boolean);
 const value=(...names)=>readNativeValue(get(...names));
 let age=value('Âge du personnage','Âge');if(/^\d+$/.test(age))age+=' lunes';
 const avatar=nativePortrait(source);
 const searchLinks=[...info.querySelectorAll('#allposts[href],#opentopics[href],#alltopics[href]')].map(a=>url(a.getAttribute('href'),true)).filter(u=>u?.pathname.match(/^\/(?:spa|sta|st)\/u(\d+)$/)?.[1]===id).map(u=>u.href);
 const carnet=get('Carnet','Carnet de bord');
 const carnetUrl=url(carnet?.querySelector('a[href]')?.getAttribute('href')||readNativeValue(carnet));
 const mp=url(source.querySelector('.profile_contact a[href*="privmsg"]')?.getAttribute('href'),true);
 const cfg=window.PBGroupes;
 const primary=cfg?.nativeGroup?.(title)||cfg?.nativeGroup?.(idLink);
 const color=title.querySelector('.usr_grp_clr')?.style.color||'var(--pb-clan-neutral)';
 return {source,id,primary,name,href,age,avatar,searchLinks,rank:clean(source.querySelector('#pb-pf-native-rank')?.textContent),
  clan:value('Clan','Groupe'),art:'',color,carnetUrl,mp,
  sex:value('Sexe du personnage','Sexe','Genre'),pronouns:value('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),
  availability:value('Disponibilité RP'),credit:value('Crédits avatar','Crédit avatar')};
}
function closeNative(root){
 // Utilise le gestionnaire natif de fermeture existant.
 const overlay=document.querySelector('.wombat-overlay.open');
 if(overlay)overlay.click();
}
function resetNative(root){
 const entry=nativeCards.get(root);
 if(!entry)return;
 root.classList.remove('pb-mini-native');
 entry.controller.abort();
 delete root.dataset.pbMiniAvatar;
 entry.stage.remove();entry.close.remove();
 if(entry.oldRole===null)root.removeAttribute('role');else root.setAttribute('role',entry.oldRole);
 if(entry.oldLabel===null)root.removeAttribute('aria-label');else root.setAttribute('aria-label',entry.oldLabel);
 if(entry.oldModal===null)root.removeAttribute('aria-modal');else root.setAttribute('aria-modal',entry.oldModal);
 nativeCards.delete(root);activeNativeRoots.delete(root);
 if(entry.trigger?.isConnected && !document.querySelector('.wombat-aside.open')){
  entry.trigger.focus({preventScroll:true});
 }
}
function adaptNative(root){
 if(!root.classList.contains('open')){resetNative(root);return;}
 const data=readNative(root);
 const previous=nativeCards.get(root);
 if(previous&&previous.source===data?.source&&previous.id===data?.id)return;
 if(previous)resetNative(root);
 if(!data)return;
 const nativeStage=el('div','pb-mini-stage'),close=el('button','pb-mini-close','×');
 close.type='button';close.title='Fermer';close.setAttribute('aria-label','Fermer le mini-profil');
 close.addEventListener('click',()=>closeNative(root));
 const trigger=lastNativeTrigger&&profileLink(lastNativeTrigger.getAttribute('href'))?.pathname.match(/^\/u(\d+)/)?.[1]===data.id?lastNativeTrigger:null;
 const entry={source:data.source,id:data.id,data,controller:new AbortController(),stage:nativeStage,close,trigger,oldRole:root.getAttribute('role'),oldLabel:root.getAttribute('aria-label'),oldModal:root.getAttribute('aria-modal')};
 try{
  render(data,nativeStage,root);
  // Ne masquer la source native qu'après construction et chargement du CSS.
  root.append(nativeStage,close);
  root.classList.add('pb-mini-native');
  if(getComputedStyle(root).getPropertyValue('--mini-version').trim()!==VERSION){
   root.classList.remove('pb-mini-native');nativeStage.remove();close.remove();return;
  }
  nativeCards.set(root,entry);activeNativeRoots.add(root);
  root.setAttribute('role','dialog');root.setAttribute('aria-label','Mini-profil de '+data.name);root.setAttribute('aria-modal','true');
  root.dataset.pbMiniTrigger='wombat';
  close.focus({preventScroll:true});
  const current=()=>nativeCards.get(root)===entry&&root.classList.contains('open')&&root.querySelector(':scope > #wombat')===entry.source&&url(entry.source.querySelector('.profile_content :is(#allposts,#opentopics,#alltopics)[href]')?.getAttribute('href'),true)?.pathname.match(/^\/(?:spa|sta|st)\/u(\d+)$/)?.[1]===entry.id;
  const refresh=patch=>{
   if(!current())return;
   const focused=document.activeElement, links=[...nativeStage.querySelectorAll('a[href]')];
   const focusIndex=links.indexOf(focused);
   entry.data={...entry.data,...patch};
   render(entry.data,nativeStage,root);
   if(focusIndex>=0)nativeStage.querySelectorAll('a[href]')[focusIndex]?.focus({preventScroll:true});
  };
  root.dataset.pbMiniAvatar=data.avatar?'native':'pending';
  recoverNativeAvatar(data,entry.controller.signal).then(result=>{
   if(!current())return;
   root.dataset.pbMiniAvatar=result.method;
   if(result.avatar&&!entry.data.avatar)refresh({avatar:result.avatar});
  }).catch(()=>{if(current())root.dataset.pbMiniAvatar='unavailable';});
  const cfg=window.PBGroupes;
  if(cfg?.resolve){
   Promise.resolve(cfg.resolve(data.id,data.primary)).then(res=>{
    if(!current())return;
    const g=res?.group;if(!g)return;
    const image=url(g.image);
    refresh({clan:g.name||entry.data.clan,color:g.color||entry.data.color,groupKey:g.key,art:image?'url("'+image.href.replace(/["\\]/g,'')+'")':''});
   }).catch(()=>{});
  }
 }catch(err){
  if(nativeCards.get(root)===entry)resetNative(root);
  else{root.classList.remove('pb-mini-native');nativeStage.remove();close.remove();}
  console.warn('PB Mini-profils : popup natif conservé',err);
 }
}
function watchNative(){
 // Le filtrage évite de relancer le rendu sur les mutations sans rapport.
 let scheduled=false;
 const update=()=>{scheduled=false;for(const root of activeNativeRoots)if(!root.isConnected)resetNative(root);document.querySelectorAll('.wombat-aside').forEach(adaptNative);};
 nativeWatcher=new MutationObserver(records=>{
  const related=records.some(r=>{
   if(r.type==='attributes')return r.target.matches?.('.wombat-aside');
   return r.target.closest?.('.wombat-aside')||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('.wombat-aside')||n.querySelector?.('.wombat-aside')));
  });
  if(related&&!scheduled){scheduled=true;requestAnimationFrame(update);}
 });
 nativeWatcher.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
 window.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');
  if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&a&&profileLink(a.getAttribute('href'))&&!a.closest('#pb-mini-dialog,.wombat-aside'))lastNativeTrigger=a;
 },true);
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||dialog?.open)return;
  const root=document.querySelector('.wombat-aside.open.pb-mini-native');
  if(!root)return;
  if(e.key==='Escape'){e.preventDefault();closeNative(root);return;}
  if(e.key==='Tab'){
   const controls=[...root.querySelectorAll('.pb-mini-stage a[href],.pb-mini-close')].filter(el=>el.getClientRects().length);
   if(!controls.length)return;
   const current=controls.indexOf(document.activeElement);
   if(current<0||(e.shiftKey&&current===0)||(!e.shiftKey&&current===controls.length-1)){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus();}
  }
 });
 update();
}
/* Pont explicite pour la Chatbox (document séparé). Même lecteur de profil,
   même carte : aucun nouveau template et aucun HTML distant injecté. */
async function openUser(rawId,triggerElement){
 const id=String(rawId??'');if(!/^[1-9]\d{0,14}$/.test(id))return false;
 if(document.body?.id!=='blanktheme'||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return false;
 const href=profileLink('/u'+id);if(!href)return false;
 ensureDialog();
 if(getComputedStyle(dialog).getPropertyValue('--mini-version').trim()!==VERSION)return false;
 externalRequest?.abort();const controller=new AbortController();externalRequest=controller;
 observer?.disconnect();observer=null;activePost=null;activeAnchor=null;
 previousFocus=triggerElement?.isConnected?triggerElement:document.activeElement;
 const current=()=>externalRequest===controller&&!controller.signal.aborted&&dialog.open;
 dialog.dataset.pbMiniTrigger='chatbox';dialog.dataset.pbMiniUser=id;dialog.dataset.pbMiniGroup='neutre';dialog.dataset.pbMiniAvatar='pending';
 const status=(text,error=false)=>{
  const panel=el('div','pb-mini-status-panel');
  const h=el('h2','pb-mini-name','Mini-profil');h.id='pb-mini-name';
  const p=el('p','',text);p.setAttribute('role','status');
  panel.append(h,p);if(error)panel.append(action('Profil complet ↗',href,true));
  stage.replaceChildren(panel);
 };
 status('Chargement du profil…');
 if(!dialog.open)dialog.showModal();
 dialog.querySelector('.pb-mini-close').focus({preventScroll:true});
 try{
  const response=await (window.PBRequetes?.get || window.fetch.bind(window))(href.href,{credentials:'same-origin',cache:'no-cache',signal:controller.signal});
  if(!response.ok||!profileLink(response.url||href.href))throw Error('Profil inaccessible');
  const doc=new DOMParser().parseFromString(await response.text(),'text/html');
  const source=doc.querySelector('#wombat');const data=source?.parentElement?readNative(source.parentElement):null;
  if(!data||data.id!==id)throw Error('Profil non reconnu');
  if(!current())return false;
  let latest=data;
  const refresh=patch=>{
   if(!current())return;
   const focused=document.activeElement,links=[...stage.querySelectorAll('a[href]')],index=links.indexOf(focused);
   latest={...latest,...patch};render(latest);
   if(index>=0)stage.querySelectorAll('a[href]')[index]?.focus({preventScroll:true});
  };
  render(latest);dialog.dataset.pbMiniAvatar=data.avatar?'native':'pending';
  recoverNativeAvatar(data,controller.signal).then(result=>{
   if(!current())return;dialog.dataset.pbMiniAvatar=result.method;
   if(result.avatar&&!latest.avatar)refresh({avatar:result.avatar});
  }).catch(()=>{if(current())dialog.dataset.pbMiniAvatar='unavailable';});
  const cfg=window.PBGroupes;
  if(cfg?.resolve)Promise.resolve(cfg.resolve(id,data.primary)).then(res=>{
   if(!current()||!res?.group)return;
   const g=res.group,image=url(g.image);
   refresh({clan:g.name||latest.clan,color:g.color||latest.color,groupKey:g.key,art:image?'url("'+image.href.replace(/["\\]/g,'')+'")':''});
  }).catch(()=>{});
  return true;
 }catch(err){
  if(current()){dialog.dataset.pbMiniAvatar='unavailable';status('Le mini-profil ne peut pas être chargé. Le profil complet reste accessible.',true);}
  return false;
 }
}
function start(){if(document.documentElement.dataset.pbMiniVersion||document.body?.id!=='blanktheme')return;
 document.documentElement.dataset.pbMiniVersion=VERSION;
 window.addEventListener('click',handle,true);
 watchNative();
}
window.PBMiniProfils={version:VERSION,openUser,diagnostic(){const m=document.querySelector('#pb-mini-dialog[open],.wombat-aside.open.pb-mini-native');return {version:VERSION,active:document.documentElement.dataset.pbMiniVersion,CSS:m?getComputedStyle(m).getPropertyValue('--mini-version').trim():null,window:!!m,trigger:m?.dataset.pbMiniTrigger,group:m?.dataset.pbMiniGroup,avatarSource:m?.dataset.pbMiniAvatar,nativeOpen:!!document.querySelector('.wombat-aside.open')};}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
