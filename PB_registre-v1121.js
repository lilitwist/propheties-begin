/* PB 11.2.1 — Registre personnel : correction des liens Apparence. Les données, formulaires, validations et permissions restent natifs. */
(function(){
'use strict';
const VERSION='11.2.1', EDIT='/profile?mode=editprofile';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!=null)n.textContent=t;return n};
const url=(v,local=false)=>{try{if(!v)return null;const u=new URL(String(v).trim(),location.origin);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&(!local||u.origin===location.origin)?u:null}catch{return null}};
const me=()=>window._userdata||{}, uid=()=>String(me().user_id||'').match(/^[1-9]\d*$/)?.[0]||null;
const labelOf=row=>row.querySelector('dt')?.textContent.trim()||'';
function sectionFor(label){
 const n=norm(label);
 if(/^(agedupersonnage|age|sexedupersonnage|sexe|couleurdedialogue|iconedupersonnage|carnet|carnetdebord|descriptiondupersonnage|presentationdupersonnage|descriptionrp|rang|clan)$/.test(n))return 'personnage';
 if(/^(creditsavatar|creditavatar|creditsdelavatar|creditdelavatar|signature)$/.test(n))return 'apparence';
 return 'joueur'; // Les champs personnalisés inconnus restent accessibles, jamais supprimés.
}
function menuKey(a){
 const raw=a.getAttribute('href');if(!raw||raw.trim().startsWith('#'))return '';
 const u=url(raw,true);if(!u)return '';
 const name=norm(a.textContent), p=norm(u.searchParams.get('page_profil')), mode=norm(u.searchParams.get('mode'));
 if(/watch|watched|subscriptions/.test(p)||/sujetssurveilles|sujetssuivis|topicsbeingwatched|watchtopics/.test(name))return 'watch';
 if(/favou?rites|bookmark/.test(p)||/favoris|favou?rites|bookmarks/.test(name))return 'favorites';
 if(/notification/.test(p)||/notification/.test(name))return 'notifications';
 if(/signature/.test(p)||/signature/.test(name))return 'signature';
 if(/avatar/.test(p)||/avatar/.test(name))return 'avatar';
 if(/preferences/.test(p)||/preferences/.test(name))return 'preferences';
 if(/information|profilefields/.test(p)||/informations|information/.test(name)||(mode==='editprofile'&&!p))return 'information';
 return '';
}
function ownProfileLink(){
 const root=document.querySelector('#pb-profile-view');if(!root||!uid()||location.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]!==uid())return;
 function attach(){const actions=root.querySelector('.pf-actions');if(!actions||actions.querySelector('.pr11-edit-own'))return false;const a=el('a','pf-action pr11-edit-own','⚙ Espace personnel');a.href=EDIT+'#personnage';actions.append(a);return true;}
 if(!attach()){const observer=new MutationObserver(()=>{if(attach())observer.disconnect()});observer.observe(root,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),10000);}
}
function start(){
 ownProfileLink();
 const root=document.querySelector('#pb-registre');if(!root||root.dataset.pr11Ready)return;
 const q=s=>root.querySelector(s), mode=root.dataset.pr11Mode, params=new URLSearchParams(location.search);
 // profile_add_body sert aussi à l'inscription. Aucun changement de comportement pour les visiteurs.
 const logged=!!uid()||me().session_logged_in===1||me().session_logged_in===true||me().session_logged_in==='1';
 if(!logged||/register|signup|registration/i.test(params.get('mode')||''))return;
 const nativeMenu=q('.pr11-native-menu'), form=q('#ucp'), fields=q('.pr11-profilefields'), fieldsTitle=q('.pr11-fields-title');
 const info=!!q('.pr11-accountinfo')&&!!form&&!q('.pr11-native-password'), password=!!q('.pr11-native-password'), pref=!!q('.pr11-native-preferences'), avatarPage=!!q('.pr11-native-avatar');
 if(mode==='formulaire'&&!info&&!password&&!pref&&!avatarPage)return;
 if(mode==='formulaire'&&info&&!nativeMenu&&params.get('mode')!=='editprofile')return;
 const nav=q('.pr11-navigation'), heading=q('.pr11-heading'), body=q('.pr11-content');
 if(!nav||!heading||!body)return;
 const links={};
 if(nativeMenu){
  [...nativeMenu.querySelectorAll('a[href]')].forEach(a=>{const key=menuKey(a),href=url(a.getAttribute('href'),true);if(key&&href&&!links[key])links[key]=href.href;});
  // Les onglets natifs restent dans la page, y compris les onglets non reconnus.
  const details=el('details','pr11-native-details'), summary=el('summary','','Autres onglets Forumactif');
  details.append(summary);while(nativeMenu.firstChild)details.append(nativeMenu.firstChild);nativeMenu.append(details);
 }
 // L'adresse canonique évite qu'un onglet actif (href="#") renvoie vers Avatar ou Signature.
 const information=url(EDIT,true).href;
 const hashLink=key=>information+'#'+key;
 // Ne retenir un lien natif Apparence que si sa destination correspond vraiment à la rubrique.
 // Les deux pages sont activées sur PB Test ; les routes conventionnelles servent de secours.
 function appearanceHref(key,page){
  const u=url(links[key],true);
  const target=norm(u?.searchParams.get('page_profil'));
  return u&&u.pathname==='/profile'&&u.searchParams.get('mode')==='editprofile'&&(target===page||key==='avatar'&&target==='avatar')?u.href:url(EDIT+'&page_profil='+page,true).href;
 }
 const avatarHref=appearanceHref('avatar','avatars'), signatureHref=appearanceHref('signature','signature');
 const rows=fields?[...fields.querySelectorAll('fieldset > dl')]:[];
 rows.forEach(row=>row.dataset.pr11Section=sectionFor(labelOf(row)));
 const count=key=>rows.filter(r=>r.dataset.pr11Section===key).length;
 const buttons=new Map();let active='';
 const navdefs=[
  ['personnage','Mon personnage','Identité RP et carnet','♧'],
  ['joueur','Identité joueur','Pronoms et autres comptes','♙'],
  ['apparence','Apparence','Avatar, crédits et signature','▧'],
  ['preferences','Préférences','Visibilité et alertes','⚙'],
  ['suivi','Suivi','Sujets suivis et favoris','☆'],
  ['compte','Mon compte','Connexion et sécurité','⌑']
 ];
 const appearanceSubs=new Map();
 const sub=(items)=>{const box=el('div','pr11-subnav');items.forEach(([text,href,key])=>{if(!href)return;const a=el('a','',text);a.href=href;if(key){a.dataset.pr11Appearance=key;appearanceSubs.set(key,a);}
  // Sur le formulaire d'information, le clic doit fonctionner même si le hash est déjà identique.
  if(key==='credits'&&info)a.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();show('apparence',true);fields?.scrollIntoView?.({block:'nearest'});});
  box.append(a)});return box};
 function destination(k){
  if(k==='personnage'||k==='joueur'||k==='compte')return hashLink(k);
  if(k==='apparence')return hashLink('apparence');
  if(k==='preferences')return links.preferences||null;
  if(k==='suivi')return links.watch||links.favorites||null;
 }
 function localPane(k){return info&&['personnage','joueur','apparence','compte'].includes(k)}
 function show(key,updateHash=false){
  if(!info)return;
  if(!['personnage','joueur','apparence','compte'].includes(key))key=count('personnage')?'personnage':'compte';
  active=key;
  // Masquage visuel uniquement: les contrôles ne sont ni déplacés, ni désactivés.
  for(const child of form.children){
   if(child===fields||child===fieldsTitle){child.hidden=key==='compte'||!count(key);continue;}
   if(child.matches('fieldset.submit-buttons,script,input[type=hidden]'))continue;
   if(child.matches('h1.page-title,div.panel'))child.hidden=key!=='compte';
  }
  rows.forEach(r=>r.hidden=r.dataset.pr11Section!==key);
  if(fieldsTitle&&!fieldsTitle.hidden)fieldsTitle.textContent=navdefs.find(v=>v[0]===key)[1];
  if(appearanceLinks)appearanceLinks.hidden=key!=='apparence';
  if(empty)empty.hidden=key==='compte'||!!count(key);
  if(empty&&!empty.hidden)empty.textContent=key==='apparence'?'Les crédits sont disponibles ici lorsqu’un champ est configuré. Utilise les liens Avatar et Signature pour les autres réglages.':'Aucun champ de profil modifiable dans cette rubrique.';
  mark();
  if(updateHash){try{history.replaceState(null,'','#'+key)}catch(e){}}
  root.dataset.pr11Section=key;
 }
 function mark(){buttons.forEach((b,k)=>{if(k===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  const current=active==='apparence'?(info?'credits':mode==='signature'?'signature':avatarPage||mode==='galerie'?'avatar':null):null;
  appearanceSubs.forEach((a,k)=>{if(k===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 }
 for(const [key,title,desc,icon] of navdefs){
  const href=destination(key), local=localPane(key), already=(key==='apparence'&&(avatarPage||mode==='signature'||mode==='galerie'))||(key==='preferences'&&pref)||(key==='compte'&&password);
  const a=el(local||already||!href?'button':'a','pr11-navitem');if(a.tagName==='BUTTON'){a.type='button';if(local)a.addEventListener('click',()=>show(key,true));else if(!already)a.disabled=true;}else a.href=href;
  const txt=el('span','',title);txt.append(el('small','',desc));a.append(el('span','pr11-navicon',icon),txt);nav.append(a);buttons.set(key,a);
  if(key==='apparence'){const subNav=sub([['Avatar',avatarHref,'avatar'],['Crédits avatar',hashLink('apparence'),'credits'],['Signature',signatureHref,'signature']]);if(subNav.children.length)nav.append(subNav)}
  if(key==='preferences'&&links.notifications)nav.append(sub([['Notifications',links.notifications]]));
  if(key==='suivi'&&(links.watch||links.favorites))nav.append(sub([['Sujets surveillés',links.watch],['Favoris',links.favorites]]));
 }
 const appearanceLinks=info?el('div','pr11-links'):null,empty=info?el('p','pr11-card'):null;
 if(info){
  const action=form.querySelector('fieldset.submit-buttons');
  if(appearanceLinks){for(const [title,href] of [['Modifier l’avatar',avatarHref],['Modifier la signature',signatureHref]])if(href){const a=el('a','pr11-link',title);a.href=href;appearanceLinks.append(a)}form.insertBefore(appearanceLinks,action||null)}
  if(empty)form.insertBefore(empty,action||null);
  const known=location.hash.slice(1);
  show(['personnage','joueur','apparence','compte'].includes(known)?known:count('personnage')?'personnage':'compte');
  window.addEventListener('hashchange',()=>{const key=location.hash.slice(1);if(['personnage','joueur','apparence','compte'].includes(key))show(key)});
  form.addEventListener('invalid',e=>{const row=e.target.closest('dl[data-pr11-section]');if(row)show(row.dataset.pr11Section,true);else show('compte',true)},true);
 }else{active=pref?'preferences':password?'compte':'apparence';root.dataset.pr11Section=active;mark();}
 // Bandeau : uniquement les données réelles du compte connecté et du catalogue validé PB.
 const displayName=String(me().username||form?.querySelector('[name=username]')?.value||'Mon espace personnel').trim();
 const initials=displayName.split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase();
 const crumb=el('nav','pr11-crumb');crumb.setAttribute('aria-label','Fil d’Ariane');
 const home=el('a','','Accueil');home.href='/';crumb.append(home,el('span','','›'),el('span','','Espace personnel'));
 const hero=el('header','pr11-hero'), identity=el('div','pr11-identity'), icon=el('div','pr11-icon',initials||'✦'), titlebox=el('div'), clan=el('span','pr11-clan','');
 clan.hidden=true;titlebox.append(el('span','pr11-eyebrow','Espace personnel'),el('h1','',displayName),clan);identity.append(icon,titlebox);hero.append(identity);
 if(uid()){const a=el('a','pr11-link','Voir mon profil ↗');a.href='/u'+uid();hero.append(a)}
 heading.append(crumb,hero);
 function putImage(target,src,alt){const u=url(src);if(!u)return false;const img=el('img');img.src=u.href;img.alt=alt;img.addEventListener('error',()=>{if(target.contains(img)){target.replaceChildren();if(target===icon)target.textContent=initials||'✦';}},{once:true});target.replaceChildren(img);return true;}
 const nativeAvatar=q('.profil_editavatar dd img[src]'), avatarRaw=String(me().avatar||''), docAvatar=avatarRaw.startsWith('<')?new DOMParser().parseFromString(avatarRaw,'text/html').querySelector('img[src]')?.getAttribute('src'):avatarRaw;
 let avatarSrc=nativeAvatar?.getAttribute('src')||docAvatar,profileIcon='';
 const inputFor=row=>row?.querySelector('dd input[type=text],dd input[type=url],dd input:not([type]),dd input[type=number],dd input[type=color]');
 const iconRow=rows.find(r=>norm(labelOf(r))==='iconedupersonnage');
 const iconInput=inputFor(iconRow);
 function heroIcon(){const v=iconInput?iconInput.value.trim():iconRow?.querySelector('dd img[src]')?.getAttribute('src')||profileIcon;if((v&&/^https?:\/\//i.test(v)&&putImage(icon,v,'Icône du personnage'))||(avatarSrc&&putImage(icon,avatarSrc,'Avatar')))return;icon.textContent=initials||'✦'}
 heroIcon();
 const config=window.PBGroupes;
 if(uid()){
  const id=uid();
  (async()=>{
   let primary=null;
   try{
    const response=await fetch('/u'+id,{credentials:'same-origin',cache:'no-cache'});
    const final=url(response.url||'/u'+id,true);
    if(!response.ok||!final||final.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]!==id)throw Error('Profil indisponible');
    const doc=new DOMParser().parseFromString(await response.text(),'text/html'),profile=doc.querySelector('#pb-profile-view');
    if(profile){
     primary=config?.nativeGroup?.(profile.querySelector('h1.page-title'));
     const get=key=>[...profile.querySelectorAll('.profile_field')].find(r=>norm(r.querySelector('label')?.textContent)===key)?.querySelector('field .field_uneditable,field');
     const ic=get('iconedupersonnage');profileIcon=ic?.querySelector('img[src]')?.getAttribute('src')||ic?.textContent.trim()||'';
     if(!avatarSrc)avatarSrc=profile.querySelector('#user_avatar img[src]')?.getAttribute('src');
     heroIcon();
     const rank=profile.querySelector('#pb-pf-native-rank')?.textContent.trim(),age=get('agedupersonnage')?.textContent.trim();
     const pills=el('div','pr11-pills');
     titlebox.append(pills);if(rank)pills.append(el('span','pr11-clan',rank));if(age&&/^\d+$/.test(age))pills.append(el('span','pr11-clan',age+' lunes'));
    }
   }catch(e){}
   if(config?.resolve){
    try{const res=await config.resolve(id,primary),g=res.group;if(!g)return;const u=url(g.image);if(u)root.style.setProperty('--pr11-art','url("'+u.href.replace(/["\\]/g,'')+'")');if(CSS.supports('color',g.color))root.style.setProperty('--pr11-clan',g.color);clan.textContent=g.name||'';clan.hidden=!g.name;root.dataset.pr11GroupState=res.state;root.dataset.pr11Group=g.name||''}catch(e){root.dataset.pr11GroupState='unverified'}
   }
  })();
 }
 // Aperçus non persistants, sans écrire les valeurs dans les champs natifs.
 if(iconInput){const preview=el('div','pr11-preview');iconRow.querySelector('dd').append(preview);const update=()=>{preview.replaceChildren();const v=iconInput.value.trim();if(/^https?:\/\//i.test(v)&&putImage(preview,v,'Aperçu de l’icône'))preview.append(el('span','','Aperçu de l’icône'));heroIcon()};iconInput.addEventListener('change',update);form.addEventListener('reset',()=>setTimeout(update,0));update()}
 const colorRow=rows.find(r=>norm(labelOf(r))==='couleurdedialogue'),colorInput=inputFor(colorRow);
 if(colorInput){const preview=el('div','pr11-preview'),swatch=el('span','pr11-swatch'),sample=el('span','','« Je suis prêt à partir. »');preview.append(swatch,sample);colorRow.querySelector('dd').append(preview);
  const update=()=>{const v=colorInput.value.trim(),safe=CSS.supports('color',v);swatch.style.backgroundColor=safe?v:'transparent';sample.style.color=safe?v:''};colorInput.addEventListener('input',update);form.addEventListener('reset',()=>setTimeout(update,0));update();
 }
 if(avatarPage&&form){
  const file=form.querySelector('input[type=file][name=avatar]'),remote=[...form.querySelectorAll('input[name=avatarurl],input[name=avatarremoteurl]')];
  const preview=el('div','pr11-preview pr11-large'),area=q('.profil_editavatar');if(area)area.append(preview);
  let objectUrl=null;
  function clean(){if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}preview.replaceChildren();}
  function showAvatar(src){clean();if(putImage(preview,src,'Aperçu de l’avatar'))preview.append(el('span','','Aperçu avant enregistrement'))}
  remote.forEach(input=>input.addEventListener('change',()=>{if(/^https?:\/\//i.test(input.value.trim()))showAvatar(input.value.trim());else clean()}));
  file?.addEventListener('change',()=>{clean();const f=file.files?.[0];if(!f||!/^image\/(?:png|jpeg|gif|webp)$/i.test(f.type))return;objectUrl=URL.createObjectURL(f);const img=el('img');img.src=objectUrl;img.alt='Aperçu de l’avatar';preview.append(img,el('span','','Aperçu avant enregistrement'))});
  form.addEventListener('reset',clean);window.addEventListener('pagehide',clean,{once:true});
 }
 root.dataset.pr11Fields=String(rows.length);root.dataset.pr11NativeLinks=Object.keys(links).join(',');
 root.dataset.pr11Ready=VERSION;heading.hidden=false;nav.hidden=false;
 window.PBRegistre.diagnostic=()=>({version:VERSION,mode,section:root.dataset.pr11Section,group:root.dataset.pr11Group||'',groupState:root.dataset.pr11GroupState||'neutral',fields:rows.length,sections:{personnage:count('personnage'),joueur:count('joueur'),apparence:count('apparence')},nativeLinks:Object.keys(links),appearanceLinks:{avatar:avatarHref,credits:hashLink('apparence'),signature:signatureHref},nativeForm:!!form,signature:mode==='signature',gallery:mode==='galerie'});
}
window.PBRegistre={version:VERSION,diagnostic:()=>({version:VERSION,mode:'hors-registre'})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

