/* PB 16.1.1 — Navigation persistante. Ne déplace ni ne duplique les liens. */
(function(){
'use strict';
if(window.PBNavigationFixe)return;
const VERSION='16.1.1';
let nav,header,space,observer,mutation,raf=0,state='waiting',fixed=false;
let marginTop=0,marginBottom=0,normalLeft=0,normalHeight=0;
const root=document.documentElement;
const px=n=>Math.max(0,Number.isFinite(n)?n:0)+'px';
function prop(el,name,value){if(el.style.getPropertyValue(name)!==value)el.style.setProperty(name,value)}
function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;update()})}
function restore(){
  if(!fixed)return;
  fixed=false;
  nav.classList.remove('pb161-fixed');
  space.hidden=true;
  root.classList.remove('pb161-nav-active');
  root.style.removeProperty('--pb161-scroll');
}
function toolbarBottom(){
  const toolbar=document.querySelector('#fa_toolbar');
  if(!toolbar)return 0;
  const s=getComputedStyle(toolbar),r=toolbar.getBoundingClientRect();
  return s.display!=='none'&&s.visibility!=='hidden'&&['fixed','sticky'].includes(s.position)&&r.width>0&&r.top<=1&&r.bottom>0&&r.height<100?r.bottom:0;
}
function geometry(rect,baseTop){
  const viewport=root.clientWidth;
  const left=Math.max(0,rect.left+normalLeft);
  let width=Math.max(0,Math.min(rect.width-normalLeft,viewport-left));
  let top=baseTop+10,height=34,radius='10px',background='';
  const b=document.getElementById('notiffi_button');
  if(b){
    const s=getComputedStyle(b),r=b.getBoundingClientRect();
    const visible=s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&r.bottom>baseTop&&r.top<baseTop+80&&r.right>left&&r.left<viewport;
    if(visible){
      top=Math.max(baseTop,r.top);
      height=r.height;
      radius=s.borderRadius||radius;
      if(s.backgroundColor&&s.backgroundColor!=='rgba(0, 0, 0, 0)'&&s.backgroundColor!=='transparent')background=s.backgroundColor;
      const available=Math.min(viewport,r.left)-left-8;
      // Sur la même ligne : bord droit à 8 px du bouton, bord gauche inchangé.
      // Si la place manque, privilégier la lisibilité et éviter le chevauchement.
      if(available>=Math.min(480,width*.72))width=available;
      else if(r.left<left+width&&r.right>left)top=Math.max(top,r.bottom+8);
    }
  }
  return {left,width:Math.max(0,width),top,height,radius,background};
}
function update(){
  if(!nav?.isConnected||!header?.isConnected)return;
  const headerRect=header.getBoundingClientRect();
  const baseTop=toolbarBottom();
  if(!fixed){
    const r=nav.getBoundingClientRect(),s=getComputedStyle(nav);
    if(!r.width||!r.height||s.display==='none')return;
    marginTop=parseFloat(s.marginTop)||0;
    marginBottom=parseFloat(s.marginBottom)||0;
    normalLeft=r.left-headerRect.left;
    normalHeight=r.height;
    if(r.top>geometry(headerRect,baseTop).top+.5)return;
    prop(space,'--pb161-space',px(normalHeight+marginTop+marginBottom));
    space.hidden=false;
    nav.classList.add('pb161-fixed');
    fixed=true;
  }else if(space.getBoundingClientRect().top+marginTop>geometry(headerRect,baseTop).top+.5){
    restore();return;
  }
  const g=geometry(headerRect,baseTop);
  // Mesures prises dans le conteneur réel : suit l'ouverture du panneau latéral.
  prop(nav,'--pb161-left',px(g.left));
  prop(nav,'--pb161-width',px(g.width));
  prop(nav,'--pb161-top',px(g.top));
  prop(nav,'--pb161-height',px(g.height));
  prop(nav,'--pb161-radius',g.radius);
  if(g.background)prop(nav,'--pb161-background',g.background);
  else nav.style.removeProperty('--pb161-background');
  const h=nav.getBoundingClientRect().height||normalHeight;
  // Conserver la hauteur native de la réservation : la hauteur réduite
  // du bandeau fixe n'est pas celle de la barre d'origine.
  prop(root,'--pb161-scroll',px(g.top+h+12));
  root.classList.add('pb161-nav-active');
}
function init(){
  if(state!=='waiting')return;
  if(document.body?.id!=='blanktheme'){state='not-applicable';return}
  header=document.getElementById('page-header');
  nav=header?.querySelector(':scope > ul.navbar');
  if(!nav){state='native-fallback';return}
  if(getComputedStyle(document.body).getPropertyValue('--pb161-version').trim()!==VERSION){state='css-missing';return}
  space=document.createElement('div');space.className='pb161-nav-space';
  space.hidden=true;space.setAttribute('aria-hidden','true');
  nav.before(space);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  if('ResizeObserver' in window){
    observer=new ResizeObserver(schedule);
    observer.observe(header);observer.observe(nav);
    const sidebar=document.getElementById('pb-sidebar');
    if(sidebar)observer.observe(sidebar);
    const notiffi=document.getElementById('notiffi_button');
    if(notiffi)observer.observe(notiffi);
  }
  mutation=new MutationObserver(schedule);
  mutation.observe(document.body,{attributes:true,attributeFilter:['class','data-color-scheme']});
  mutation.observe(root,{attributes:true,attributeFilter:['data-color-scheme']});
  window.addEventListener('pageshow',schedule);
  state='ready';schedule();
}
window.PBNavigationFixe={version:VERSION,diagnostic(){return {version:VERSION,state,
  CSS:document.body?getComputedStyle(document.body).getPropertyValue('--pb161-version').trim():null,
  fixed,links:nav?.querySelectorAll('a.mainmenu').length||0,
  width:nav?Math.round(nav.getBoundingClientRect().width):null,
  top:nav?Math.round(nav.getBoundingClientRect().top):null,
  height:nav?Math.round(nav.getBoundingClientRect().height):null}}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
