/* PB 8.4.3 — mini-profil immersif, données Chroniques 7.7.1. */
(function(){
'use strict';
const VERSION='8.4.3';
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
 const color=(post.style.getPropertyValue('--pm-clan')||'#91a58a').trim();
 const avatar=url(post.querySelector('.post_avatar img[src]')?.getAttribute('src')||post.querySelector('.pm-photo img[src]')?.getAttribute('src'));
 const carnet=get('Carnet','Carnet de bord'),nativeCarnet=[...post.querySelectorAll('.pm-overlay a[href]')].find(a=>norm(a.textContent)==='carnetdebord');
 const carnetUrl=url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent)||url(nativeCarnet?.getAttribute('href'));
 const mp=url(post.querySelector('.post_contact a[href*="privmsg"]')?.getAttribute('href'),true)||url(post.querySelector('.pm-overlay a[href*="privmsg"]')?.getAttribute('href'),true);
 return {name,href,age,rank,clan,art,color,avatar,carnetUrl,mp,sex:value('Sexe du personnage','Sexe'),pronouns:value('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),availability:value('Disponibilité RP'),credit:value('Crédits avatar','Crédit avatar')};
}
let dialog,stage,previousFocus,observer,activePost,activeAnchor;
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
 dialog.addEventListener('close',()=>{observer?.disconnect();observer=null;activePost=null;activeAnchor=null;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
 document.body.append(dialog);
}
function render(data, targetStage=stage, targetDialog=dialog){
 const card=el('article','pb-mini-card'),photo=el('div','pb-mini-photo'),content=el('div','pb-mini-content');
 card.style.setProperty('--mini-clan',CSS.supports('color',data.color)?data.color:'#91a58a');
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
  const content=row.querySelector('field');if(label&&content)fields.set(label,content);
 });
 const get=(...names)=>names.map(n=>fields.get(norm(n))).find(Boolean);
 const value=(...names)=>{const f=get(...names);return clean(f?.textContent)||clean(f?.querySelector('img[alt]')?.alt);};
 let age=value('Âge du personnage','Âge');if(/^\d+$/.test(age))age+=' lunes';
 const icon=get('Icône du personnage','Icone du personnage');
 const avatar=url(source.querySelector('#user_avatar img[src]')?.getAttribute('src')||icon?.querySelector('img[src]')?.getAttribute('src'));
 const carnet=get('Carnet','Carnet de bord');
 const carnetUrl=url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent);
 const mp=url(source.querySelector('.profile_contact a[href*="privmsg"]')?.getAttribute('href'),true);
 const cfg=window.PBGroupes;
 const primary=cfg?.nativeGroup?.(title)||cfg?.nativeGroup?.(idLink);
 const color=title.querySelector('.usr_grp_clr')?.style.color||'#91a58a';
 return {source,id,primary,name,href,age,avatar,rank:clean(source.querySelector('#pb-pf-native-rank')?.textContent),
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
 const entry={source:data.source,id:data.id,stage:nativeStage,close,trigger,oldRole:root.getAttribute('role'),oldLabel:root.getAttribute('aria-label'),oldModal:root.getAttribute('aria-modal')};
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
  const cfg=window.PBGroupes;
  if(cfg?.resolve){
   Promise.resolve(cfg.resolve(data.id,data.primary)).then(res=>{
    if(nativeCards.get(root)!==entry||!root.classList.contains('open'))return;
    const g=res?.group;if(!g)return;
    const image=url(g.image);
    render({...data,clan:g.name||data.clan,color:g.color||data.color,groupKey:g.key,art:image?'url("'+image.href.replace(/["\\]/g,'')+'")':''},nativeStage,root);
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
function start(){if(document.documentElement.dataset.pbMiniVersion||document.body?.id!=='blanktheme')return;
 document.documentElement.dataset.pbMiniVersion=VERSION;
 window.addEventListener('click',handle,true);
 watchNative();
}
window.PBMiniProfils={version:VERSION,diagnostic(){const m=document.querySelector('#pb-mini-dialog[open],.wombat-aside.open.pb-mini-native');return {version:VERSION,active:document.documentElement.dataset.pbMiniVersion,CSS:m?getComputedStyle(m).getPropertyValue('--mini-version').trim():null,window:!!m,trigger:m?.dataset.pbMiniTrigger,group:m?.dataset.pbMiniGroup,nativeOpen:!!document.querySelector('.wombat-aside.open')};}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
