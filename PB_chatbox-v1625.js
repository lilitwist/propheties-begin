/* PB 16.2.5 — Chatbox native, modèle C et actions sur les pseudos. */
(function(){
'use strict';
if(window.PBChatbox)return;
const VERSION='16.2.5';
const CSS='https://lilitwist.github.io/propheties-begin/22-chatbox-interne-v1625.css?v=1625';
const FULL_URL='/#pb-chatbox-full';
const fullMode=window.location.hash==='#pb-chatbox-full'||new URLSearchParams(window.location.search).get('pb-chatbox')==='full';
// Une valeur canonique est envoyée à Forumactif. Les deux nuances de rendu
// préservent la couleur choisie et sa lisibilité sur les différentes bulles.
const PALETTE=[
 {id:'default',name:'Par défaut',value:'#293b33',light:'#293b33',dark:'#e7e9df'},
 {id:'forest',name:'Vert forêt',value:'#194d32',light:'#194d32',dark:'#c1f0c8'},
 {id:'river',name:'Bleu rivière',value:'#19466e',light:'#19466e',dark:'#bce5ff'},
 {id:'violet',name:'Violet bruyère',value:'#57336e',light:'#57336e',dark:'#edccff'},
 {id:'earth',name:'Terracotta',value:'#7f301e',light:'#7f301e',dark:'#ffd4b9'},
 {id:'rose',name:'Rose sauvage',value:'#76284c',light:'#76284c',dark:'#ffcce4'},
 {id:'gold',name:'Ocre doré',value:'#61410a',light:'#61410a',dark:'#ffe6ad'}
];
function normalizeColor(raw){
 const s=String(raw||'').trim().toLowerCase();
 if(/^#[0-9a-f]{6}$/.test(s))return s;
 if(/^#[0-9a-f]{3}$/.test(s))return '#'+[...s.slice(1)].map(c=>c+c).join('');
 const m=s.match(/^rgb\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)$/);
 if(m&&m.slice(1).every(v=>Number(v)<=255))return '#'+m.slice(1).map(v=>(+v).toString(16).padStart(2,'0')).join('');
 return '';
}
function paletteForColor(raw){
 return PALETTE.find(p=>p.value===normalizeColor(raw))||null;
}
function paletteForId(id){return PALETTE.find(p=>p.id===id)||PALETTE[0];}
const SELECTOR='#chatbox .chatbox-username[data-user],#chatbox_members .chatbox-username[data-user]';
let frame,container,activeDoc,dispose=()=>{},refreshTheme=()=>{},dismiss=()=>{};
let frameOrigin='none',selectedColor='default',paletteReady=false;
let state='waiting',cssState='waiting',ownCount=0,pseudoCount=0,theme='light';
function memberId(raw){const s=String(raw??'');return /^[1-9]\d{0,14}$/.test(s)?s:null;}
function account(){return memberId(window._userdata?.user_id);}
function logged(){const n=window._userdata?.session_logged_in;return n===undefined?!!account():n===1||n===true||n==='1';}
function scheme(){
 const v=document.documentElement.getAttribute('data-color-scheme')||document.body?.getAttribute('data-color-scheme');
 return v==='dark'?'dark':v==='light'?'light':window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
}
function configureHeader(doc){
 const header=doc.querySelector('#chatbox_header');if(!header)return;
 const title=header.querySelector('a.chat-title,h2.chatbox-title a');
 if(title){
  title.href=fullMode?'/':FULL_URL;
  title.target=fullMode?'_top':'_blank';
  title.rel='noopener';
  title.title=fullMode?'Retour au forum':'Ouvrir la Chatbox en grand';
  title.dataset.pbCbNavigation='true';
 }
 const heading=header.querySelector('h2.chatbox-title');
 const count=header.querySelector('#nb-users-connected');
 if(heading&&count&&!heading.contains(count))heading.append(count);
 const options=header.querySelector('#chatbox_main_options');
 if(!options)return;
 const archive=options.querySelector('#chatbox_display_archives,[id*="archive"]')||
  [...options.querySelectorAll('a,button')].find(a=>/archives|actualiser/i.test(a.textContent));
 if(archive)(archive.closest('a,button')||archive).classList.add('pb-cb-archives');
 if(!options.querySelector('.pb-cb-expand')){
  const li=doc.createElement('li'),a=doc.createElement('a');
  a.className='pb-cb-expand';a.dataset.pbCbNavigation='true';
  a.href=fullMode?'/':FULL_URL;a.target=fullMode?'_top':'_blank';a.rel='noopener';
  a.textContent=fullMode?'Retour au forum':'Agrandir ↗';
  li.append(a);options.append(li);
 }
}
function attach(){
 let doc;
 try{doc=frame.contentDocument||frame.contentWindow?.document;}catch(e){state='frame-inaccessible';container.classList.remove('pb-cb-loading');return;}
 if(!doc?.body||!doc.querySelector('#chatbox_header'))return;
 if(activeDoc===doc)return;
 dispose();activeDoc=doc;state='ready';cssState='loading';
 const win=doc.defaultView;
 if(!win)return;
 const ctrl=new win.AbortController(),signal=ctrl.signal;
 const on=(el,event,handler,opts={})=>el.addEventListener(event,handler,{...opts,signal});
 doc.documentElement.dataset.pbChatbox=VERSION;
 let link=doc.getElementById('pb-cb-styles');
 if(!link){link=doc.createElement('link');link.id='pb-cb-styles';link.rel='stylesheet';link.href=CSS;}
 const doneCss=ok=>{cssState=ok?'ready':'error';container.classList.remove('pb-cb-loading');};
 on(link,'load',()=>doneCss(true));on(link,'error',()=>doneCss(false));
 if(!link.isConnected)doc.head.append(link);else if(link.sheet)doneCss(true);
 const timeout=setTimeout(()=>{if(cssState==='loading'){cssState='timeout';container.classList.remove('pb-cb-loading');}},6500);
 const colorKey='pb.chatbox.color.v1.'+(account()||'unknown');
 function readChoice(){try{return paletteForId(window.localStorage.getItem(colorKey)||selectedColor).id;}catch(e){return selectedColor;}}
 selectedColor=readChoice();
 function setChoice(id){
  selectedColor=paletteForId(id).id;
  try{window.localStorage.setItem(colorKey,selectedColor);}catch(e){}
  refreshTheme();
 }
 function configurePalette(){
  const form=doc.querySelector('#chatbox_messenger_form');
  const nativeColor=doc.querySelector('input[name="scolor"]');
  paletteReady=!!(form&&nativeColor);
  if(!paletteReady)return;
  if(form.querySelector('.pb-cb-palette'))return;
  const group=doc.createElement('div');group.className='pb-cb-palette';
  group.setAttribute('role','group');group.setAttribute('aria-label','Couleur d’écriture');
  const label=doc.createElement('span');label.className='pb-cb-palette-label';label.textContent='Couleur :';
  group.append(label);
  for(const p of PALETTE){
   const b=doc.createElement('button');b.type='button';b.className='pb-cb-swatch';
   b.dataset.pbCbChoice=p.id;b.title=p.name;b.setAttribute('aria-label',p.name);
   b.setAttribute('aria-pressed','false');
   b.style.setProperty('--swatch-light',p.light);b.style.setProperty('--swatch-dark',p.dark);
   if(p.id==='default')b.textContent='A';
   on(b,'click',()=>setChoice(p.id));group.append(b);
  }
  (form.querySelector('.right-box:not(.style-buttons)')||form).append(group);
 }
 function markColors(row){
  // La couleur native est appliquée au span externe du texte, pas au pseudo.
  // Pas d'inférence par pseudo et pas de réécriture du message.
  for(const span of row.querySelectorAll('.user-msg .msg > span')){
   const p=paletteForColor(span.style.color);
   if(p&&p.id!=='default')span.dataset.pbCbColor=p.id;
   else delete span.dataset.pbCbColor;
  }
 }
 refreshTheme=()=>{
  theme=scheme();
  doc.documentElement.setAttribute('data-color-scheme',theme);
  const p=paletteForId(selectedColor);
  const color=doc.querySelector('input[name="scolor"]');
  if(color&&color.value!==p.value)color.value=p.value;
  const preview=doc.querySelector('#divcolor-preview');
  if(preview)preview.style.backgroundColor=p.value;
  doc.querySelectorAll('.pb-cb-swatch').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pbCbChoice===p.id)));
  const input=doc.querySelector('#chatbox_messenger_form input#message');
  if(input)input.style.setProperty('--pb-cb-compose-color',p.id==='default'?'var(--cb-ink)':theme==='dark'?p.dark:p.light);
 };
 on(window,'storage',e=>{if(e.key===colorKey){selectedColor=paletteForId(e.newValue).id;refreshTheme();}});
 // Les handlers natifs de soumission restent en place, le champ sColor est
 // simplement synchronisé avant qu'ils lisent sa valeur.
 on(doc,'submit',()=>refreshTheme(),{capture:true});
 on(doc,'click',e=>{if(e.target?.closest?.('#chatbox_messenger_form #submit'))refreshTheme();},{capture:true});
 on(doc,'keydown',e=>{if(e.key==='Enter'&&e.target?.matches?.('#chatbox_messenger_form input#message'))refreshTheme();},{capture:true});
 refreshTheme();
 const menu=doc.createElement('div');menu.id='pb-cb-user-menu';menu.hidden=true;
 menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Actions du membre');
 const title=doc.createElement('strong'),profile=doc.createElement('button'),pm=doc.createElement('button');
 profile.type=pm.type='button';profile.textContent='Voir le profil';pm.textContent='Message privé';
 menu.append(title,profile,pm);doc.body.append(menu);
 let current=null,currentId=null;
 function close(focus=false){
  const prev=current;
  if(prev)prev.setAttribute('aria-expanded','false');
  current=null;currentId=null;menu.hidden=true;
  if(focus&&prev?.isConnected)prev.focus({preventScroll:true});
 }
 dismiss=()=>close();
 function open(el){
  const id=memberId(el.getAttribute('data-user'));if(!id)return;
  if(current===el){close(true);return;}
  close();current=el;currentId=id;
  title.textContent=el.textContent.trim()||'Membre';
  el.setAttribute('aria-expanded','true');menu.hidden=false;
  const r=el.getBoundingClientRect(),width=menu.offsetWidth,height=menu.offsetHeight;
  const x=Math.max(8,Math.min(r.left,win.innerWidth-width-8));
  const below=r.bottom+6;
  const y=Math.max(8,Math.min(below+height<=win.innerHeight-8?below:r.top-height-6,win.innerHeight-height-8));
  menu.style.left=x+'px';menu.style.top=y+'px';
  profile.focus({preventScroll:true});
 }
 function target(e){return e.target?.closest?.(SELECTOR);}
 on(doc,'click',e=>{
  if(e.target?.closest?.('[data-pb-cb-navigation]')){
   // Laisse le navigateur suivre le lien thématisé, sans handler natif.
   e.stopImmediatePropagation();return;
  }
  if(menu.contains(e.target))return;
  const el=target(e);
  if(!el||!memberId(el.getAttribute('data-user'))){close();return;}
  e.preventDefault();e.stopImmediatePropagation();open(el);
 },{capture:true});
 on(doc,'keydown',e=>{
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopImmediatePropagation();close(true);return;}
  const el=target(e);if(!el||!memberId(el.getAttribute('data-user'))||!['Enter',' '].includes(e.key))return;
  e.preventDefault();e.stopImmediatePropagation();open(el);
 },{capture:true});
 on(doc,'contextmenu',()=>close(),{capture:true});
 on(doc,'scroll',e=>{if(!menu.contains(e.target))close();},{capture:true});
 on(win,'resize',()=>close());
 on(profile,'click',async ()=>{
  const id=currentId,trigger=current;close();if(!id)return;
  if(typeof window.PBMiniProfils?.openUser==='function'){
   try{
    const task=window.PBMiniProfils.openUser(id,trigger);
    // Une carte ouverte reste sous le contrôle de l'utilisateur, même s'il
    // la ferme pendant le chargement : ne jamais le rediriger ensuite.
    const opened=!!document.querySelector('#pb-mini-dialog[open]');
    const ok=await task;
    if(opened||ok||document.querySelector('#pb-mini-dialog[open]'))return;
   }catch(e){if(document.querySelector('#pb-mini-dialog[open]'))return;}
  }
  window.location.assign('/u'+id);
 });
 on(pm,'click',()=>{const id=currentId;close();if(id)window.location.assign('/privmsg?mode=post&u='+id);});
 function decorate(){
  configureHeader(doc);
  configurePalette();
  const id=account(),names=[...doc.querySelectorAll(SELECTOR)];pseudoCount=0;
  names.forEach(el=>{
   if(!memberId(el.getAttribute('data-user')))return;
   pseudoCount++;
   if(!el.matches('button,a[href]')){el.tabIndex=0;el.setAttribute('role','button');}
   el.setAttribute('aria-haspopup','dialog');el.setAttribute('aria-controls',menu.id);
   if(el!==current)el.setAttribute('aria-expanded','false');
  });
  ownCount=0;
  doc.querySelectorAll('#chatbox > p').forEach(row=>{
   const user=row.querySelector('.user .chatbox-username[data-user],.chatbox-message-username[data-user]');
   const own=!!id&&memberId(user?.getAttribute('data-user'))===id;
   row.classList.toggle('pb-cb-own',own);if(own)ownCount++;
   markColors(row);
  });
  if(current&&(!current.isConnected||memberId(current.getAttribute('data-user'))!==currentId))close();
  const field=doc.querySelector('#chatbox_messenger_form .text-field'),smilies=doc.querySelector('#divsmilies');
  if(field&&smilies&&smilies.parentElement!==field)field.append(smilies);
  refreshTheme();
 }
 let queued=0;
 const observer=new win.MutationObserver(()=>{if(!queued)queued=win.requestAnimationFrame(()=>{queued=0;decorate();});});
 observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-user']});
 decorate();
 dispose=()=>{ctrl.abort();observer.disconnect();if(queued)win.cancelAnimationFrame(queued);clearTimeout(timeout);menu.remove();};
}
function findOrCreateFrame(box){
 const existing=box.querySelector('object,iframe');
 if(existing){frameOrigin='template';return existing;}
 // Forumactif peut supprimer les espaces entre la balise et ses attributs
 // dans le template. Un conteneur vide suffit : création DOM sûre.
 const created=document.createElement('iframe');
 created.title='Chatbox de Propheties Begin';
 created.setAttribute('width','100%');
 created.setAttribute('height','100%');
 created.style.border='0';
 created.src='/chatbox/?page=front&';
 frameOrigin='script';
 box.append(created);
 return created;
}
function start(){
 container=document.getElementById('frame_chatbox');
 if(!container){state='not-present';return;}
 if(!logged()){container.hidden=true;state='guest';return;}
 if(fullMode){
  // Déplacement avant la création du cadre : pas de rechargement du chat actif.
  document.body.append(container);
  document.body.classList.add('pb-cb-full');
  document.title='Chatbox — Propheties Begin';
 }
 frame=findOrCreateFrame(container);
 container.hidden=false;container.classList.add('pb-cb-loading');
 frame.addEventListener('load',attach);
 document.addEventListener('click',()=>dismiss(),true);
 const obs=new MutationObserver(()=>refreshTheme());
 obs.observe(document.documentElement,{attributes:true,attributeFilter:['data-color-scheme']});
 if(document.body)obs.observe(document.body,{attributes:true,attributeFilter:['data-color-scheme']});
 try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>refreshTheme());}catch(e){}
 attach();
 let attempts=0;
 const retry=setInterval(()=>{if(activeDoc||++attempts>35){clearInterval(retry);if(!activeDoc){if(state==='waiting')state='frame-not-ready';container.classList.remove('pb-cb-loading');}return;}attach();},200);
}
window.PBChatbox={version:VERSION,diagnostic(){return {version:VERSION,mode:fullMode?'full':'embedded',state,CSS:cssState,theme,frame:!!activeDoc,frameElement:!!frame,frameOrigin,frameTag:frame?.tagName||null,containers:document.querySelectorAll('#frame_chatbox').length,account:!!account(),pseudos:pseudoCount,ownMessages:ownCount,palette:paletteReady,writingColor:selectedColor,miniProfileAPI:typeof window.PBMiniProfils?.openUser==='function'};}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
