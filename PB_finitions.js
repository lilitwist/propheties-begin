/* PB 16.0 — Finitions d'accessibilité, sans modifier la logique métier. */
(function(){
  'use strict';
  if(window.PBFinitions) return;
  const VERSION='16.0';
  let sidebar=null, state='waiting', observer=null;
  const labels=new WeakMap(), keyboard=new WeakSet();
  function setLabel(el,value){
    if(!value) return;
    const before=el.getAttribute('aria-label');
    // Si un autre module fournit un libellé, ne jamais l'écraser.
    if(before!==null && before!==labels.get(el)) return;
    if(el.hasAttribute('aria-labelledby')) return;
    if(before!==value) el.setAttribute('aria-label',value);
    labels.set(el,value);
  }
  function decorate(){
    if(!sidebar) return;
    for(const el of sidebar.querySelectorAll('a[href],button')){
      const title=(el.getAttribute('title')||'').trim();
      const href=el.getAttribute('href');
      let name=title;
      if(href==='#top') name='Haut de page';
      else if(href==='#bottom') name='Bas de page';
      // Les libellés de liens de contenu, favoris personnalisés et profils
      // ne sont pas modifiés. Seulement les commandes de navigation connues.
      if(el.matches('.pb-nav a,.pb-actions a,.pb-actions button,.sidebar_bottom a,.color-scheme-toggle,#pb-map')){
        setLabel(el,name);
      }
    }
    // Switcheroo : le bouton invité est un LI cliquable, constaté sur
    // le forum. Rejouer son clic d'origine, pas sa logique d'authentification.
    for(const el of sidebar.querySelectorAll('li.switcheroo__squircle--button[data-action="open-login"]')){
      if(keyboard.has(el)) continue;
      if(el.hasAttribute('role')||el.hasAttribute('tabindex')||
         el.querySelector('a,button,input,[tabindex]')) continue;
      el.setAttribute('role','button');
      el.setAttribute('tabindex','0');
      setLabel(el,'Associer un personnage');
      keyboard.add(el);
    }
  }
  function keydown(event){
    if(event.defaultPrevented||event.repeat||event.altKey||event.ctrlKey||event.metaKey||
       (event.key!=='Enter'&&event.key!==' ')) return;
    const el=event.target;
    if(!keyboard.has(el)||el.getAttribute('data-action')!=='open-login'||el.getAttribute('aria-disabled')==='true') return;
    event.preventDefault();
    el.click();
  }
  function init(){
    if(state!=='waiting')return;
    if(document.body?.id!=='blanktheme'){state='not-applicable';return;}
    sidebar=document.getElementById('pb-sidebar');
    if(!sidebar){state='native-fallback';return;}
    decorate();
    sidebar.addEventListener('keydown',keydown);
    // L'intitulé de la bascule clair/sombre et certains boutons peuvent
    // être régénérés par les modules précédents. Observation locale,
    // sans surveillance globale, sans lecture des valeurs ni stockage.
    observer=new MutationObserver(decorate);
    observer.observe(sidebar,{subtree:true,childList:true,attributes:true,attributeFilter:['title','aria-labelledby','href','data-action']});
    state='ready';
  }
  window.PBFinitions={
    version:VERSION,
    diagnostic(){
      return {version:VERSION,state,
        CSS:document.body?getComputedStyle(document.body).getPropertyValue('--pb16-version').trim():null,
        sidebar:!!sidebar,
        labelled:sidebar?[...sidebar.querySelectorAll('[aria-label]')].filter(e=>labels.has(e)).length:0,
        keyboardSwitcheroo:sidebar?[...sidebar.querySelectorAll('li.switcheroo__squircle--button')].filter(e=>keyboard.has(e)).length:0,
        reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
