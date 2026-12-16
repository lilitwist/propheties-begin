/* PB 8.4.2 — mini-profil immersif, données Chroniques 7.7.1. */
(function(){
'use strict';
const VERSION='8.4.2';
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
function render(data){
 const card=el('article','pb-mini-card'),photo=el('div','pb-mini-photo'),content=el('div','pb-mini-content');
 card.style.setProperty('--mini-clan',CSS.supports('color',data.color)?data.color:'#91a58a');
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
 dialog.dataset.pbMiniGroup=activePost?.dataset.pmGroup||'neutre';
 dialog.dataset.pbMiniUser=data.href.pathname.match(/^\/u(\d+)/)?.[1]||'';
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
 if(anchor.matches('#pb-mini-dialog a[data-pb-mini-profile-link]')){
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
function start(){if(!document.querySelector('#pb-topic-view')||document.documentElement.dataset.pbMiniVersion)return;
 document.documentElement.dataset.pbMiniVersion=VERSION;
 window.addEventListener('click',handle,true);
}
window.PBMiniProfils={version:VERSION};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
