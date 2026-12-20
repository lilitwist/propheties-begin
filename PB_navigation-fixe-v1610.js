/* PB 16.1 — Navigation persistante. Ne déplace ni ne duplique les liens. */
(function(){
'use strict';
if(window.PBNavigationFixe)return;
const VERSION='16.1';
let nav,header,space,observer,mutation,raf=0,state='waiting',fixed=false;
let marginTop=0,marginBottom=0,normalLeft=0,normalWidth=0,normalHeight=0;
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
  let left=Math.max(0,rect.left+normalLeft);
  let width=Math.min(rect.width-normalLeft,document.documentElement.clientWidth-left);
  let top=baseTop;
  const b=document.getElementById('notiffi_button');
  if(b){
    const s=getComputedStyle(b),r=b.getBoundingClientRect();
    if(s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&r.left<left+width&&r.right>left&&r.top<top+Math.max(normalHeight,44)&&r.bottom>top){
      // Laisse le bouton Notifications libre. Sur une fenêtre étroite,
      // la barre reste entière, immédiatement sous le bouton.
      const available=r.left-left-8;
      if(available>=Math.min(480,width*.72))width=Math.min(width,available);
      else top=Math.max(top,r.bottom+4);
    }
  }
  return {left,width:Math.max(0,width),top};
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
    normalWidth=r.width;
    normalHeight=r.height;
    if(r.top>baseTop+.5)return;
    prop(space,'--pb161-space',px(normalHeight+marginTop+marginBottom));
    space.hidden=false;
    nav.classList.add('pb161-fixed');
    fixed=true;
  }else if(space.getBoundingClientRect().top+marginTop>baseTop+.5){
    restore();return;
  }
  const g=geometry(headerRect,baseTop);
  // Mesures prises dans le conteneur réel : suit l'ouverture du panneau latéral.
  prop(nav,'--pb161-left',px(g.left));
  prop(nav,'--pb161-width',px(g.width));
  prop(nav,'--pb161-top',px(g.top));
  const h=nav.getBoundingClientRect().height||normalHeight;
  // La place normale est préservée lorsque le bouton Notifications réduit
  // la largeur du bandeau fixé. Si le header change de largeur, on ajuste.
  if(Math.abs(headerRect.width-normalWidth)>2&&Math.abs(g.width-headerRect.width)<2){
    normalHeight=h;
    normalWidth=headerRect.width;
    prop(space,'--pb161-space',px(normalHeight+marginTop+marginBottom));
  }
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
  mutation.observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('pageshow',schedule);
  state='ready';schedule();
}
window.PBNavigationFixe={version:VERSION,diagnostic(){return {version:VERSION,state,
  CSS:document.body?getComputedStyle(document.body).getPropertyValue('--pb161-version').trim():null,
  fixed,links:nav?.querySelectorAll('a.mainmenu').length||0,
  width:nav?Math.round(nav.getBoundingClientRect().width):null,
  top:nav?Math.round(nav.getBoundingClientRect().top):null}}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
