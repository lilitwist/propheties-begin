/* PB 10.2 — Les correspondances. Aucun chargement de contenu MP en arrière-plan. */
(function(){
'use strict';
const VERSION='10.2',marker=document.getElementById('pb-mail-compose-marker');
let root=document.querySelector('#pb-mail-list,#pb-mail-read');
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const clean=s=>String(s??'').trim(),norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const key=s=>clean(s).normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('fr');
const present=s=>!!clean(s)&&!/^[-–—]+$|^non renseign[eé]$|^aucun$/i.test(clean(s));
let mode=root?.id==='pb-mail-list'?'liste':root?'lecture':'';
if(!root&&marker){
 root=marker.closest('form[name="post"]');if(!root)return;
 mode='redaction';root.classList.add('pb-mail','pb-mail-compose');root.dataset.pm10Template=marker.dataset.pm10Template;
 const nav=el('nav','pm10-crumb'),home=el('a','','Accueil'),back=el('a','','Messagerie privée');home.href='/';back.href='/privmsg?folder=inbox';nav.append(home,document.createTextNode(' › '),back,document.createTextNode(' › Rédaction'));
 const hero=el('header','pm10-hero'),d=el('div');d.append(el('h1','','Les correspondances'),el('p','','Rédiger un courrier'));hero.append(d);root.prepend(nav,hero);
}
if(!root)return;
const Q=s=>root.querySelector(s),config=window.PBGroupes;
const neutral=config?.neutral||{key:'neutre',name:'',color:'var(--pb-clan-neutral)',image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg'};
function url(raw,local=false,base=location.origin){
 try{let s=clean(raw);if(!s)return null;if(/^www\./i.test(s))s='https://'+s;if(!/^(https?:\/\/|\/[^/]|\/\/)/i.test(s))return null;const u=new URL(s,base);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u:null;}catch{return null;}
}
const idOf=u=>u?.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]||null;
const groupFor=p=>config?.groups?.find(g=>g.id===Number(p?.id))||null;
const isProfile=u=>!!idOf(u);
const profileLink=(target,base=location.href)=>[...(target?.querySelectorAll('a[href]')||[])].map(a=>url(a.getAttribute('href'),true,base)).find(isProfile)||null;
const initials=n=>n.split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase()||'✉';
// Lecture strictement limitée à des pages de profil ou à la liste des membres, jamais /privmsg.
async function read(u){
 if(!u||u.origin!==location.origin||(!isProfile(u)&&u.pathname!=='/memberlist'))throw Error('URL non autorisée');
 const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
 const final=url(r.url||u.href,true);if(!final||(!isProfile(final)&&final.pathname!=='/memberlist'))throw Error('Redirection non autorisée');
 return {doc:new DOMParser().parseFromString(await r.text(),'text/html'),base:final.href};
}
const searchCache=new Map(),profileCache=new Map();
async function findMember(name,id){
 const k=key(name)+'|'+(id||'');if(searchCache.has(k))return searchCache.get(k);
 const promise=(async()=>{
  if(!name)return null;
  try{
   const u=new URL('/memberlist',location.origin);u.searchParams.set('username',name);
   const {doc,base}=await read(u),list=[];
   for(const row of doc.querySelectorAll('#pb-member-view .md-source-card,.userlist_profil')){
    const nameNode=row.querySelector('.md-native-name,.userlist_pseudo'),n=clean(nameNode?.textContent),href=profileLink(nameNode,base);
    if(!href||key(n)!==key(name)||(id&&idOf(href)!==String(id)))continue;
    const avatar=url(row.querySelector('.md-native-avatar img[src],.userlist_avatar img[src]')?.getAttribute('src'),false,base);
    const primary=config?.nativeGroup?.(nameNode)||null;
    const mp=url(row.querySelector('.md-native-contact a[href*="privmsg"],.userlist_contact a[href*="privmsg"]')?.getAttribute('href'),true,base);
    list.push({href,avatar,primary,mp});
   }
   const ids=new Set(list.map(m=>idOf(m.href)));return ids.size===1?list[0]:null;
  }catch{return null;}
 })();searchCache.set(k,promise);return promise;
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
function resolveMember(m){
 const cacheKey=idOf(m.href)||key(m.name);if(!cacheKey)return Promise.resolve(m);
 if(profileCache.has(cacheKey))return profileCache.get(cacheKey);
 const promise=(async()=>{
  if(!m.href){const found=await findMember(m.name);if(found)Object.assign(m,found);}
  if(!m.href){m.state='unavailable';return m;}
  m.id=idOf(m.href);
  try{
   const {doc,base}=await read(m.href);
   if(idOf(url(base,true))!==m.id)throw Error('Profil redirigé');
   Object.assign(m,readProfile(doc,m,base));m.state='loaded';
  }catch{m.state='partial';}
  if(!m.avatar){const found=await findMember(m.name,m.id);if(found){m.avatar=found.avatar;m.primary=m.primary||found.primary;m.mp=m.mp||found.mp;}}
  const known=groupFor(m.primary);if(known)m.group={...known,color:m.primary.color||known.color};
  try{if(config?.resolve){const result=await config.resolve(m.id,m.primary);m.group=result.group||neutral;m.groupState=result.state;}}catch{}
  return m;
 })();profileCache.set(cacheKey,promise);return promise;
}
const peers=new Map(),waiting=[];let running=0;
function makePeer(container,nameNode,avatar,nativeContact){
 const name=clean(nameNode?.textContent),href=profileLink(nameNode)||profileLink(nativeContact);
 if(!name)return null;
 const primary=config?.nativeGroup?.(nameNode)||null,g=groupFor(primary)||neutral;
 return {name,href,primary,group:{...g,color:primary?.color||g.color},avatar:url(avatar?.querySelector('img[src]')?.getAttribute('src')),state:'pending',groupState:primary?'native':'pending',mp:null,carnetUrl:null,rank:'',age:'',sex:'',pronouns:'',availability:'',credit:''};
}
function paintPeer(item,m){
 item.peer=m;
 if(item.avatar&&!item.avatar.querySelector('img[src]')){
  item.avatar.replaceChildren(el('span','pm10-initials',initials(m.name)));
  if(m.avatar){const img=el('img');img.src=m.avatar.href;img.alt='Avatar de '+m.name;img.loading='lazy';img.addEventListener('error',()=>{item.avatar.replaceChildren(el('span','pm10-initials',initials(m.name)));},{once:true});item.avatar.replaceChildren(img);}
 }
 if(item.container&&m.group?.color&&CSS.supports('color',m.group.color)){item.container.style.setProperty('--clan',m.group.color);item.container.dataset.pm10Group=m.group.key||'neutre';}
 item.container.dataset.pm10Profile=m.state;
 if(m.href){
  item.avatar?.setAttribute('role','button');item.avatar?.setAttribute('tabindex','0');item.avatar?.setAttribute('data-pm10-mini',item.key);item.avatar?.setAttribute('aria-label','Mini-profil de '+m.name);
  item.nameNode?.setAttribute('data-pm10-mini',item.key);
  if(!item.nameNode.querySelector('a[href]')){item.nameNode.setAttribute('role','button');item.nameNode.tabIndex=0;}
 }
}
function queuePeer(container,nameNode,avatar,nativeContact){
 const m=makePeer(container,nameNode,avatar,nativeContact);if(!m)return;
 const item={key:String(peers.size+1),container,nameNode,avatar,peer:m};
 peers.set(item.key,item);paintPeer(item,m);waiting.push(item);pump();
}
function pump(){
 while(running<4&&waiting.length){const item=waiting.shift();running++;
  resolveMember(item.peer).then(m=>paintPeer(item,m)).catch(()=>{}).finally(()=>{running--;pump();});
 }
}
function folder(){
 const f=new URL(location.href).searchParams.get('folder');return ['inbox','sentbox','outbox','savebox'].includes(f)?f:'inbox';
}
root.querySelectorAll('[data-pm10-folder]').forEach(li=>{if(li.dataset.pm10Folder===folder())li.setAttribute('aria-current','page');});
const notice=Q('#pm10-box-status'),meter=Q('.pm10-meter');
function percent(text){const match=String(text||'').match(/(\d+(?:[.,]\d+)?)\s*%/);if(!match)return null;const p=Number(match[1].replace(',','.'));return Number.isFinite(p)?Math.max(0,Math.min(100,p)):null;}
if(notice&&meter){const p=percent(notice.textContent);if(p!==null){meter.hidden=false;meter.setAttribute('role','progressbar');meter.setAttribute('aria-label','Remplissage de la messagerie');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');meter.setAttribute('aria-valuenow',String(p));meter.querySelector('i').style.width=p+'%';}}
function prepareList(){
 const rows=[...root.querySelectorAll('.pm10-row')],all=Q('#pm10-all'),search=Q('#pm10-search'),count=Q('#pm10-count'),empty=Q('#pm10-no-result');
 all.hidden=false;Q('.pm10-search-label').hidden=false;
 const visible=()=>rows.filter(r=>!r.hidden),checkbox=r=>r.querySelector('.pm10-check');
 function sync(){const shown=visible(),checked=shown.filter(r=>checkbox(r).checked).length;all.checked=!!shown.length&&checked===shown.length;all.indeterminate=checked>0&&checked<shown.length;count.textContent=shown.length+' courrier'+(shown.length===1?'':'s')+' sur cette page'+(checked?' · '+checked+' sélectionné(s)':'');}
 function select(value){visible().forEach(r=>{checkbox(r).checked=value;});sync();}
 all.addEventListener('change',()=>select(all.checked));
 root.querySelectorAll('[data-pm10-select]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();select(a.dataset.pm10Select==='all');}));
 root.addEventListener('change',e=>{if(e.target.matches('.pm10-check'))sync();});
 search.addEventListener('input',()=>{
  const q=key(search.value);rows.forEach(r=>{r.hidden=!!q&&!key(r.querySelector('.pm10-main').textContent).includes(q);if(r.hidden)checkbox(r).checked=false;});
  empty.hidden=!rows.length||visible().length>0;sync();
 });sync();
 rows.forEach(r=>queuePeer(r,r.querySelector('.pm10-sender'),r.querySelector('.pm10-avatar')));
}
function nativeMarker(id){
 const t=Q(id);if(!t)return false;const frag=t.content;
 if(frag.querySelector('img[src],a[href]'))return true;
 const text=clean(frag.textContent);return !!text&&!/^\{[A-Z_]+\}$/.test(text);
}
function prepareRead(){
 const row=Q('.pm10-read'),identity=Q('.pm10-read-identity');
 if(identity)queuePeer(row,identity.querySelector('.pm10-read-name'),identity.querySelector('.pm10-avatar'),identity.querySelector('.pm10-native-contact'));
 const hidden=Q('form input[type="hidden"][name="mark[]"][value]'),p=clean(hidden?.value)||new URL(location.href).searchParams.get('p')||'';
 root.querySelectorAll('[data-pm10-edit]').forEach(a=>{
  const m=a.dataset.pm10Edit,allowed=nativeMarker('#pm10-'+m+'-native');
  if(allowed&&/^\d+$/.test(p)){a.href='/privmsg?mode='+m+'&p='+encodeURIComponent(p);a.hidden=false;}
  else a.closest('li')?.remove();
 });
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
function openMini(item,focus){
 const m=item.peer;if(!m?.href)return false;ensureDialog();if(typeof dialog.showModal!=='function')return false;
 activeMember=m;previousFocus=focus;dialog.dataset.pbMiniTrigger='messagerie';renderMini(miniData(m));if(!dialog.open)dialog.showModal();
 dialog.querySelector('.pb-mini-close').focus({preventScroll:true});
 resolveMember(m).then(data=>{if(dialog.open&&activeMember===m){activeMember=data;renderMini(miniData(data));}});return true;
}
window.addEventListener('click',e=>{
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.('#pb-mini-dialog a[data-pb-mini-profile-link]');
 if(a){const h=url(a.getAttribute('href'),true);if(isProfile(h)){e.preventDefault();e.stopImmediatePropagation();if(dialog?.open)dialog.close();location.assign(h.href);}return;}
 const trigger=e.target.closest?.('[data-pm10-mini]');if(!trigger||!root.contains(trigger))return;
 const item=peers.get(trigger.dataset.pm10Mini);try{if(item&&openMini(item,trigger.querySelector('a[href]')||trigger)){e.preventDefault();e.stopImmediatePropagation();}}catch(err){console.warn('PB Messagerie : lien natif conservé',err);}
},true);
root.addEventListener('keydown',e=>{const t=e.target.closest('[data-pm10-mini]');if(t&&t===e.target&&t.getAttribute('role')==='button'&&['Enter',' '].includes(e.key)){const item=peers.get(t.dataset.pm10Mini);if(item&&openMini(item,t))e.preventDefault();}});
if(mode==='liste')prepareList();
if(mode==='lecture')prepareRead();
root.dataset.pm10Ready=VERSION;
window.PBMessagerie={version:VERSION,diagnostic:()=>({mode,courriers:root.querySelectorAll('.pm10-row').length,profils:[...peers.values()].map(item=>({pseudo:item.peer.name,etat:item.peer.state,groupe:item.peer.group?.name||'',avatar:!!item.peer.avatar})),jauge:!!meter&&!meter.hidden,formulaireNatif:mode==='redaction'&&!!Q('#text_editor_textarea')})};
})();
