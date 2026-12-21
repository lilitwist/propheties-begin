/* PB 16.2.7 — Chatbox native, modèle C et actions sur les pseudos. */
(function(){
'use strict';
if(window.PBChatbox)return;
const VERSION='16.2.7';
const CSS='https://lilitwist.github.io/propheties-begin/22-chatbox-interne.css?v=20261221-154719-b5c8c7';
const FULL_URL='/#pb-chatbox-full';
const fullMode=window.location.hash==='#pb-chatbox-full'||new URLSearchParams(window.location.search).get('pb-chatbox')==='full';
const themeHex=(name,fallback)=>normalizeColor(getComputedStyle(document.documentElement).getPropertyValue('--pb-'+name))||fallback;
const defaultInk=()=>themeHex('light-ink','#293b33');
const OLD={forest:'#194d32',river:'#19466e',violet:'#57336e',earth:'#7f301e',rose:'#76284c',gold:'#61410a'};
const LEVELS=[0,51,102,153,204,255];
const hex=rgb=>'#'+rgb.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function hueKey(h){
 const [r,g,b]=rgb(h),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
 if(!d)return [-1,max,0];
 let hue=max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
 return [(hue+6)%6,(max+min)/2,d];
}
const COLORS=LEVELS.flatMap(r=>LEVELS.flatMap(g=>LEVELS.map(b=>hex([r,g,b])))).sort((a,b)=>{
 const x=hueKey(a),y=hueKey(b);return x[0]-y[0]||x[1]-y[1]||y[2]-x[2];
});
function normalizeColor(raw){
 const s=String(raw||'').trim().toLowerCase();
 if(/^#[0-9a-f]{6}$/.test(s))return s;
 if(/^#[0-9a-f]{3}$/.test(s))return '#'+[...s.slice(1)].map(c=>c+c).join('');
 const m=s.match(/^rgb\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)$/);
 if(m&&m.slice(1).every(v=>Number(v)<=255))return '#'+m.slice(1).map(v=>(+v).toString(16).padStart(2,'0')).join('');
 return '';
}
function choice(raw){
 if(raw==='default'||!raw)return 'default';
 return normalizeColor(OLD[raw]||raw)||'default';
}
function luminance(h){return rgb(h).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);}
function ratio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
const memo=new Map();
function readable(h,bg){
 const key=h+bg;if(memo.has(key))return memo.get(key);
 if(ratio(h,bg)>=4.5)return h;
 const original=rgb(h),end=ratio('#ffffff',bg)>ratio('#000000',bg)?255:0;
 let result=end===255?'#ffffff':'#000000';
 for(let i=1;i<=100;i++){const c=hex(original.map(x=>x+(end-x)*i/100));if(ratio(c,bg)>=4.5){result=c;break;}}
 if(memo.size>2048)memo.clear();memo.set(key,result);return result;
}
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
 function readChoice(){try{return choice(window.localStorage.getItem(colorKey)||selectedColor);}catch(e){return selectedColor;}}
 selectedColor=readChoice();
 let palettePanel=null,paletteTrigger=null,gridButtons=[],previewBox=null,hexField=null,defaultButton=null;
 function closePalette(focus=false){
  if(palettePanel)palettePanel.hidden=true;
  if(paletteTrigger){paletteTrigger.setAttribute('aria-expanded','false');if(focus&&paletteTrigger.isConnected)paletteTrigger.focus({preventScroll:true});}
 }
 function setChoice(value){
  selectedColor=choice(value);
  try{window.localStorage.setItem(colorKey,selectedColor);}catch(e){}
  refreshTheme();
 }
 function placePalette(){
  if(!palettePanel||!paletteTrigger)return;
  const r=paletteTrigger.getBoundingClientRect(),w=palettePanel.offsetWidth,h=palettePanel.offsetHeight;
  const x=Math.max(6,Math.min(r.left,win.innerWidth-w-6));
  const y=Math.max(6,Math.min(r.top-h-6>=6?r.top-h-6:r.bottom+6,win.innerHeight-h-6));
  palettePanel.style.left=x+'px';palettePanel.style.top=y+'px';
 }
 function togglePalette(){
  if(!palettePanel.hidden){closePalette(true);return;}
  palettePanel.hidden=false;paletteTrigger.setAttribute('aria-expanded','true');placePalette();
  const active=gridButtons.find(b=>b.dataset.pbCbChoice===selectedColor)||gridButtons[0];
  gridButtons.forEach(b=>b.tabIndex=b===active?0:-1);
  active?.focus({preventScroll:true});
 }
 function buildPalette(){
  palettePanel=doc.createElement('div');palettePanel.id='pb-cb-color-picker';palettePanel.hidden=true;
  palettePanel.setAttribute('role','dialog');palettePanel.setAttribute('aria-label','Palette de couleurs');
  const head=doc.createElement('div');head.className='pb-cb-color-head';
  previewBox=doc.createElement('span');previewBox.className='pb-cb-color-preview';previewBox.setAttribute('aria-hidden','true');
  hexField=doc.createElement('input');hexField.type='text';hexField.readOnly=true;hexField.setAttribute('aria-label','Code hexadécimal sélectionné');
  const closeButton=doc.createElement('button');closeButton.type='button';closeButton.className='pb-cb-color-close';closeButton.textContent='×';closeButton.setAttribute('aria-label','Fermer la palette');
  on(closeButton,'click',()=>closePalette(true));head.append(previewBox,hexField,closeButton);
  const grid=doc.createElement('div');grid.className='pb-cb-color-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label','216 couleurs');
  gridButtons=COLORS.map((value,i)=>{
   const b=doc.createElement('button');b.type='button';b.className='pb-cb-color-cell';
   b.dataset.pbCbChoice=value;b.title=value.toUpperCase();b.setAttribute('aria-label','Couleur '+value.toUpperCase());
   b.setAttribute('aria-pressed','false');b.tabIndex=i? -1:0;b.style.backgroundColor=value;
   on(b,'click',()=>{setChoice(value);closePalette(true);});
   on(b,'keydown',e=>{
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-18,ArrowDown:18}[e.key];
    if(d===undefined&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?COLORS.length-1:Math.max(0,Math.min(COLORS.length-1,i+d));
    gridButtons.forEach((v,j)=>v.tabIndex=j===n?0:-1);gridButtons[n].focus();
   });grid.append(b);return b;
  });
  defaultButton=doc.createElement('button');defaultButton.type='button';defaultButton.className='pb-cb-color-default';defaultButton.textContent='Couleur par défaut';
  on(defaultButton,'click',()=>{setChoice('default');closePalette(true);});
  palettePanel.append(head,grid,defaultButton);doc.body.append(palettePanel);
 }
 function configurePalette(){
  const form=doc.querySelector('#chatbox_messenger_form'),nativeColor=doc.querySelector('input[name="scolor"]');
  paletteReady=!!(form&&nativeColor);
  if(!paletteReady){closePalette();return;}
  if(paletteTrigger?.isConnected)return;
  closePalette();if(!palettePanel)buildPalette();
  paletteTrigger=doc.createElement('button');paletteTrigger.type='button';paletteTrigger.className='pb-cb-palette-trigger';
  paletteTrigger.setAttribute('aria-haspopup','dialog');paletteTrigger.setAttribute('aria-controls',palettePanel.id);paletteTrigger.setAttribute('aria-expanded','false');
  paletteTrigger.title='Sélectionner la couleur d’écriture';
  const swatch=doc.createElement('span');swatch.className='pb-cb-current-color';
  const label=doc.createElement('span');label.textContent='Couleur';
  paletteTrigger.append(swatch,label);on(paletteTrigger,'click',togglePalette);
  const toolbar=form.querySelector('.right-box:not(.style-buttons)');
  if(toolbar)toolbar.classList.add('pb-cb-format-row');
  (toolbar||form).append(paletteTrigger);
 }
 function markColors(row){
  for(const span of row.querySelectorAll('.user-msg .msg > span')){
   const h=normalizeColor(span.style.color);
   if(!h||h===defaultInk()||h===themeHex('dark-ink','#e7e9df')||h==='#293b33'||h==='#e7e9df'){delete span.dataset.pbCbColor;continue;}
   if(span.dataset.pbCbColor===h)continue;
   span.dataset.pbCbColor=h;
   span.style.setProperty('--pb-cb-other-light',readable(h,themeHex('light-soft','#e1e4d9')));
   span.style.setProperty('--pb-cb-other-dark',readable(h,themeHex('dark-soft','#303f36')));
   span.style.setProperty('--pb-cb-own-light',readable(h,themeHex('light-accent','#3f594b')));
   span.style.setProperty('--pb-cb-own-dark',readable(h,themeHex('dark-accent','#a9c5a5')));
  }
 }
 refreshTheme=()=>{
  theme=scheme();doc.documentElement.setAttribute('data-color-scheme',theme);
  // PB 18.2.1 : l'iframe utilise les valeurs actives du forum, pas une palette autonome.
  const sourcePalette=getComputedStyle(document.documentElement);
  const targetPalette=doc.documentElement.style;
  const paletteKeys=['light','dark'].flatMap(mode=>
    ['bg','surface','soft','ink','muted','accent','line','deep-soft'].map(key=>'--pb-'+mode+'-'+key)
  ).concat(['--pb-success','--pb-success-bright','--pb-danger']);
  for(const key of paletteKeys){
    const value=sourcePalette.getPropertyValue(key).trim();
    if(value&&targetPalette.getPropertyValue(key).trim()!==value)targetPalette.setProperty(key,value);
  }
  // Contraste des pseudos natifs, uniquement quand une couleur inline est présente.
  for(const el of doc.querySelectorAll(SELECTOR)){
    if(el.closest('#chatbox > p.pb-cb-own'))continue;
    const raw=el.style.color||el.querySelector('[style*="color"]')?.style.color||el.closest('.user')?.style.color;
    const native=normalizeColor(raw);
    if(!native){el.style.removeProperty('--pb-cb-name-readable');continue;}
    const bg=themeHex(theme+'-soft','');
    if(bg)el.style.setProperty('--pb-cb-name-readable',readable(native,bg));
  }

  const value=selectedColor==='default'?defaultInk():selectedColor;
  const color=doc.querySelector('input[name="scolor"]');
  if(color&&color.value!==value)color.value=value;
  const preview=doc.querySelector('#divcolor-preview');if(preview)preview.style.backgroundColor=value;
  const swatch=paletteTrigger?.querySelector('.pb-cb-current-color');if(swatch)swatch.style.backgroundColor=selectedColor==='default'&&theme==='dark'?themeHex('dark-ink','#e7e9df'):value;
  if(previewBox)previewBox.style.backgroundColor=value;
  if(hexField)hexField.value=value.toUpperCase();
  gridButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pbCbChoice===selectedColor)));
  if(defaultButton)defaultButton.setAttribute('aria-pressed',String(selectedColor==='default'));
  const input=doc.querySelector('#chatbox_messenger_form input#message');
  if(input)input.style.setProperty('--pb-cb-compose-color',selectedColor==='default'?'var(--cb-ink)':readable(value,theme==='dark'?themeHex('dark-soft','#303f36'):themeHex('light-soft','#e1e4d9')));
 };
 on(window,'storage',e=>{if(e.key===colorKey){selectedColor=choice(e.newValue);refreshTheme();}});
 on(doc,'click',e=>{if(!palettePanel?.hidden&&!palettePanel?.contains(e.target)&&!paletteTrigger?.contains(e.target))closePalette();},{capture:true});
 on(doc,'keydown',e=>{if(e.key==='Escape'&&palettePanel&&!palettePanel.hidden){e.preventDefault();e.stopImmediatePropagation();closePalette(true);}},{capture:true});
 on(win,'resize',()=>closePalette());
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
 dismiss=()=>{close();closePalette();};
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
 dispose=()=>{ctrl.abort();observer.disconnect();if(queued)win.cancelAnimationFrame(queued);clearTimeout(timeout);menu.remove();palettePanel?.remove();};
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
window.PBChatbox={version:VERSION,diagnostic(){return {version:VERSION,mode:fullMode?'full':'embedded',state,CSS:cssState,theme,frame:!!activeDoc,frameElement:!!frame,frameOrigin,frameTag:frame?.tagName||null,containers:document.querySelectorAll('#frame_chatbox').length,account:!!account(),pseudos:pseudoCount,ownMessages:ownCount,palette:paletteReady,alignment:activeDoc?activeDoc.defaultView.getComputedStyle(activeDoc.documentElement).getPropertyValue('--pb-cb-alignment').trim():null,writingColor:selectedColor,miniProfileAPI:typeof window.PBMiniProfils?.openUser==='function'};}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
