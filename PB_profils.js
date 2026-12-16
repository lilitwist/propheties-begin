/* PB 8.2 — Dossier A. Ne touche qu'au template profile_view_body. */
(function(){
'use strict';
const VERSION='8.2';
const RP_FORUM_IDS=[]; // Facultatif : IDs f des forums RP, vide = derniers sujets natifs.
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const safeUrl=(s,local=false)=>{try{if(!s||!String(s).trim())return null;const u=new URL(String(s).trim(),location.origin);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u:null}catch{return null}};
const content=row=>row?.querySelector('field .field_uneditable')||row?.querySelector('field');
const value=row=>{const n=content(row);if(!n)return '';if(n.classList.contains('field_uneditable'))return n.textContent.trim()||n.querySelector('img')?.alt||'';const copy=n.cloneNode(true);copy.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid,#opentopics,#alltopics,#allposts').forEach(x=>x.remove());return copy.textContent.trim()||copy.querySelector('img')?.alt||''};
const isEmpty=v=>!v||/^(?:-|—|non renseign[eé]|aucun)$/i.test(v.trim());
function imageUrl(row){const n=content(row);if(!n)return null;const raw=n.querySelector('img[src]')?.getAttribute('src')||value(row);return /^(https?:\/\/|\/)/i.test(raw)?safeUrl(raw):null;}
function link(label,href){const a=el('a','pf-action',label);a.href=href;return a}
function card(label,cls){const s=el('section','pf-card '+cls);s.append(el('h2','',label));return s}
function button(label,fn,cls='pf-action'){const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b}
function copy(text,b){if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>{const old=b.textContent;b.textContent='Copié !';setTimeout(()=>b.textContent=old,1300)}).catch(()=>window.prompt('Copier',text));else window.prompt('Copier',text)}
function recentRows(doc){
 const seen=new Set(),result=[];
 for(const a of doc.querySelectorAll('.topicslist_row .topictitle')){
  const row=a.closest('.topicslist_row'),u=safeUrl(a.getAttribute('href'),true);if(!u||!/^\/t\d+(?:p\d+)?(?:-|$)/.test(u.pathname)||!a.textContent.trim())continue;
  const topic=u.pathname.match(/^\/t(\d+)/)?.[1];if(seen.has(topic))continue;
  const forum=row.querySelector('.topic-author a[href^="/f"]'),fid=forum?.getAttribute('href')?.match(/^\/f(\d+)/)?.[1];
  if(RP_FORUM_IDS.length&&!RP_FORUM_IDS.includes(Number(fid)))continue;
  seen.add(topic);
  const last=row.querySelector('.topicslist-lastpost'),date=[...(last?.childNodes||[])].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
  result.push({title:a.textContent.trim(),url:u.href,forum:forum?.textContent.trim()||'',date});if(result.length===5)break;
 }
 return result;
}
async function loadRecent(root,target,href){
 if(!href){target.textContent='La liste des sujets n’est pas accessible pour ce profil.';root.dataset.pfTopics='unavailable';return;}
 try{
  const u=safeUrl(href,true);if(!u||!/^\/sta\//.test(u.pathname))throw Error('Lien de recherche non reconnu');
  const r=await fetch(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok||!safeUrl(r.url||u.href,true))throw Error('Recherche inaccessible');
  const doc=new DOMParser().parseFromString(await r.text(),'text/html'),rows=recentRows(doc);
  target.replaceChildren();
  if(!rows.length){
   const heading=doc.querySelector('#main-content h1,.page-title')?.textContent||'';
   const empty=/\b0\s+r[ée]sultat|aucun (?:r[ée]sultat|sujet|message)/i.test(heading);
   target.textContent=empty?'Aucun sujet pour le moment.':RP_FORUM_IDS.length?'Aucun sujet RP trouvé sur cette page de résultats.':'Aucun sujet récupéré. Utilise le lien natif ci-dessous.';
   root.dataset.pfTopics=empty?'empty':'not-found';return;
  }
  rows.forEach(v=>{const a=el('a','pf-rpitem'),left=el('span',''),title=el('strong','',v.title),meta=el('small','',[v.forum,v.date].filter(Boolean).join(' · '));a.href=v.url;left.append(title);if(meta.textContent)left.append(meta);a.append(left,el('span','pf-arrow','↗'));target.append(a)});
  root.dataset.pfTopics='loaded';
 }catch(e){target.textContent='La liste des sujets ne peut pas être récupérée pour le moment.';root.dataset.pfTopics='unavailable';console.warn('PB Profils — sujets',e)}
}
function start(){
 const root=document.querySelector('#pb-profile-view');if(!root||root.dataset.pfReady)return;
 const native=root.querySelector('#wombat'),title=native?.querySelector('h1.page-title'),old=native?.querySelector('.user_profile'),avatar=old?.querySelector('#user_avatar'),info=old?.querySelector('.profile_infos'),source=info?.querySelector('.profile_content'),rank=info?.querySelector('#pb-pf-native-rank');
 if(!native||!title||!old||!avatar||!info||!source||!rank)return;
 const originalParent=new Map();const move=(node,to)=>{if(!node)return; if(!originalParent.has(node))originalParent.set(node,{parent:node.parentNode,next:node.nextSibling});to.append(node)};
 const all=[...source.querySelectorAll('.profile_field')],get=(...labels)=>labels.map(label=>all.find(row=>norm(label)===norm(row.querySelector('label')?.textContent))).find(Boolean);
 const age=get('Âge du personnage','Âge'),sex=get('Sexe du personnage','Sexe','Genre'),icon=get('Icône du personnage','Icone du personnage'),dialogue=get('Couleur de dialogue'),pronouns=get('Pronoms du joueur','Pronoms'),availability=get('Disponibilité RP'),joined=get("Date d’inscription","Date d'inscription"),messages=get('Messages','Nombre de messages'),money=get('Monnaie','Points'),accounts=get('Autres comptes'),credits=get('Crédits avatar','Crédit avatar'),carnet=get('Carnet','Carnet de bord'),last=get('Dernière visite');
 const name=title.textContent.trim(),id=String(root.dataset.pfUser||'').match(/^\d+$/)?.[0]||location.pathname.match(/^\/u(\d+)/)?.[1];
 const groupConfig=window.PBGroupes,primary=groupConfig?.nativeGroup?.(title)||groupConfig?.nativeGroup?.(source.querySelector('#opentopics'));
 const topicLinks=[...source.querySelectorAll('#opentopics,#alltopics,#allposts')],recentLink=topicLinks.find(n=>n.id==='alltopics')?.getAttribute('href');
 const contact=info.querySelector('.profile_contact'),mp=contact?.querySelector('a[href*="privmsg"]'),status=info.querySelector('#pb-pf-native-status'),admin=native.querySelector('.profile_admin');
 const layout=el('div','pf-layout'),head=el('header','pf-identity'),mini=el('div','pf-mini'),nameBox=el('div','pf-name'),groupLabel=el('small','pf-group'),chips=el('div','pf-chips'),rankChip=el('span','pf-chip'),ageChip=el('span','pf-chip'),actions=el('div','pf-actions');
 const grid=el('div','pf-a'),portrait=el('aside','pf-portrait-card'),portraitFrame=el('div','pf-portrait'),char=card('Le personnage','pf-character'),player=card('Le joueur','pf-player'),activity=card(RP_FORUM_IDS.length?'Derniers RP':'Derniers sujets','pf-wide');
 const charFields=el('div','pf-field-grid'),playerFields=el('div','pf-field-grid'),stats=el('div','pf-stats'),other=el('div','pf-more-fields'),groupField=el('div','pf-field'),rankField=el('div','pf-field'),groupValue=el('strong','', '—'),rankValue=el('div','pf-rank-value'),recent=el('div','pf-recent','Récupération des sujets…'),topicBar=el('div','pf-topic-links');
 const crumb=el('nav','pf-crumb');crumb.setAttribute('aria-label','Fil d’Ariane');crumb.append(link('Accueil','/'),el('span','','›'),link('Membres','/memberlist'),el('span','','›'),el('span','','Profil'));
 layout.append(crumb,head,grid);head.append(mini,nameBox,actions);nameBox.append(groupLabel,chips);chips.append(rankChip,ageChip);
 groupField.append(el('small','','Clan'),groupValue);rankField.append(el('small','','Rang'),rankValue);charFields.append(groupField,rankField);char.append(charFields);player.append(playerFields,stats,other);portrait.append(portraitFrame);activity.append(recent,topicBar);grid.append(portrait,char,player,activity);
 const used=new Set();function put(row,target,cls){if(!row||used.has(row))return;used.add(row);if(cls)row.classList.add(cls);move(row,target)}
 try{
  move(title,nameBox);nameBox.insertBefore(title,chips);
  move(avatar,portraitFrame);if(!avatar.querySelector('img'))avatar.append(el('span','pf-initials',name.split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'✦'));
  move(rank,rankValue);
  put(age,charFields);put(sex,charFields);put(dialogue,char,'pf-dialogue-field');put(icon,char,'pf-icon-field');put(carnet,char,'pf-carnet-field');
  put(availability,player,'pf-availability-field');if(availability)player.insertBefore(availability,playerFields);put(pronouns,playerFields);put(joined,playerFields);put(last,playerFields);put(messages,stats,'pf-stat');put(money,stats,'pf-stat');if(!stats.children.length)stats.hidden=true;put(accounts,other,'pf-accounts');put(credits,portrait,'pf-credit');
  all.forEach(row=>put(row,other));source.querySelectorAll('fieldset').forEach(f=>move(f,other));
  if(status){move(status,player);player.insertBefore(status,playerFields);}
  if(contact)move(contact,other);
  if(mp){const u=safeUrl(mp.getAttribute('href'),true);if(u)actions.append(link('✉ MP',u.href))}
  const carnetAction=link('▤ Carnet','#');carnetAction.hidden=true;actions.prepend(carnetAction);
  actions.append(button('↗ Copier le lien',e=>copy(location.origin+location.pathname,e.currentTarget)));
  topicLinks.forEach(a=>move(a,topicBar));
  // Les trois liens natifs ne sont plus dans la valeur du compteur. Retirer seulement leurs séparateurs de présentation.
  if(messages&&topicLinks.length){const f=messages.querySelector('field');if(f)[...f.childNodes].filter(n=>(n.nodeType===3&&/^\s*-?\s*$/.test(n.textContent))||(n.nodeType===1&&n.tagName==='BR')).forEach(n=>n.remove())}
  const copyColor=button('⧉ Copier',e=>{const v=value(dialogue);if(v)copy(v,e.currentTarget)},'pf-copy-color');if(dialogue)char.append(copyColor);
  if(admin)move(admin,layout);
  native.prepend(layout);
  function derived(){
   const a=value(age),r=rank.textContent.trim()||rank.querySelector('img')?.alt||'';
   rankChip.textContent=r;rankChip.hidden=!r;ageChip.textContent=/^\d+$/.test(a)?a+' lunes':a;ageChip.hidden=isEmpty(a);
   if(age)age.classList.toggle('pf-age-number',/^\d+$/.test(a));
   const src=imageUrl(icon)||safeUrl(avatar.querySelector('img[src]')?.getAttribute('src'));
   mini.replaceChildren();
   if(src){const img=el('img');img.src=src.href;img.alt='';img.onerror=()=>mini.replaceChildren(el('span','','✦'));mini.append(img)}else mini.append(el('span','','✦'));
   const cv=content(carnet),raw=cv?.querySelector('a[href]')?.getAttribute('href')||value(carnet),cu=!isEmpty(raw)&&(/^(https?:\/\/|\/[^/])/i.test(raw))?safeUrl(raw):null;
   carnetAction.hidden=!cu;if(cu)carnetAction.href=cu.href;
   if(dialogue){const v=value(dialogue).trim();copyColor.hidden=!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(v);copyColor.style.setProperty('--pf-dialogue-color',copyColor.hidden?'transparent':v)}
  }
  derived();
  const observer=new MutationObserver(derived);[age,icon,dialogue,carnet].filter(Boolean).forEach(f=>observer.observe(f.querySelector('field')||f,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['src','href']}));
  const neutral={key:'neutre',color:'#91a58a',image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg',name:''};
  function apply(g,state){const u=safeUrl(g.image);root.style.setProperty('--pf-clan',g.color);root.style.setProperty('--pf-art',u?'url("'+u.href.replace(/["\\]/g,'')+'")':'none');groupValue.textContent=g.name||'—';groupLabel.textContent=g.name||'';groupLabel.hidden=!g.name;root.dataset.pfGroup=g.key;root.dataset.pfGroupState=state}
  apply(neutral,'pending');
  if(groupConfig?.resolve)groupConfig.resolve(id,primary).then(res=>apply(res.group,res.state)).catch(()=>apply(neutral,'unverified'));else apply(neutral,'config-missing');
  root.dataset.pfReady=VERSION;root.dataset.pfFields=String(all.length);old.hidden=true;
  loadRecent(root,recent,recentLink);
 }catch(e){
  console.warn('PB Profils : retour au profil natif',e);delete root.dataset.pfReady;old.hidden=false;
  [...originalParent.entries()].reverse().forEach(([n,p])=>{if(p.parent)p.parent.insertBefore(n,p.next?.parentNode===p.parent?p.next:null)});layout.remove();
 }
}
window.PBProfils={version:VERSION};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
