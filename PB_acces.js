/* PB 14.2.1 — accès visiteurs, modèle A. Présentation exclusivement. */
(function(){
'use strict';
const VERSION='14.2.1',path=location.pathname.replace(/\/$/,'')||'/',params=new URLSearchParams(location.search);
if(window.PBAcces)return;
let state='waiting',attempts=0,mode='',root=null,reason='';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const field=(f,selector)=>f.querySelector(selector);
const user=f=>field(f,'input[name="username"]:not([type="hidden"])');
const mail=f=>field(f,'input[name="email"]:not([type="hidden"]),input[type="email"]');
const pass=f=>field(f,'input[type="password"],input[name="password"]:not([type="hidden"]),input[name="new_password"]:not([type="hidden"])');
const forms=()=>Array.from(document.forms);
const action=f=>{try{return new URL(f.getAttribute('action')||location.href,location.href).pathname.replace(/\/$/,'')}catch{return ''}};
const describe=e=>e?e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().replace(/\s+/g,'.'):''):null;
window.PBAcces={version:VERSION,diagnostic:()=>({version:VERSION,state,mode,attempts,reason,root:describe(root),CSS:root?getComputedStyle(root).getPropertyValue('--pb14-version').trim():null,password:!!document.querySelector('form#panel-password'),magic:!!document.querySelector('form#panel-magic'),nativeForm:!!root&&(root.matches('form')||!!root.querySelector('form')),nativeRules:mode==='rules'&&!!root?.querySelector('input[type="checkbox"]')})};
const el=(tag,cls,s)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(s)n.textContent=s;return n};
function safe(e){
  if(!e||!e.matches('div,section,article,form')||e.matches('body,html,#wrap,#wrapper,#page-body,#content-container,#main,#main-content,header,footer,nav,aside')||e.closest('header,footer,nav,aside')||e.querySelector('form[action^="/search"],#panel-password form,nav[role="navigation"]'))return false;
  return true;
}
function common(a,b){if(!b)return a.closest('.panel')||a;let p=a.parentElement;while(p&&!p.contains(b))p=p.parentElement;return p}
function nearestNativePanel(anchor){const panel=anchor.closest('.panel');if(panel&&safe(panel))return panel;return null}
function selectFormRoot(f){
  const outer=f.closest('.panel');
  if(outer&&safe(outer))return outer;
  // Form itself can contain several native panels, including submit / captcha.
  return safe(f)?f:null;
}
function resolve(){
  const reset=document.querySelector('form[data-pb-access-template="14.2"]');
  if(reset){mode='recover';return selectFormRoot(reset)}
  if(path==='/login'){
    mode='login';
    const a=document.querySelector('form#panel-password'),b=document.querySelector('form#panel-magic');
    if(!a){reason='Formulaire panel-password absent';return null}
    if(b){const shared=common(a,b);const panel=shared?.closest('.panel');if(panel&&panel.contains(a)&&panel.contains(b)&&safe(panel))return panel;if(safe(shared)&&!Array.from(shared.querySelectorAll('form')).some(f=>f!==a&&f!==b))return shared;reason='Conteneur commun non identifié';return null}
    return selectFormRoot(a);
  }
  if(path==='/register'){
    const f=forms().find(f=>action(f)!=='/search'&&user(f)&&mail(f)&&pass(f));
    if(f){mode='register';return selectFormRoot(f)}
    if(params.get('step')&&params.get('step')!=='1'){mode='register';reason='Étape native sans formulaire reconnu (confirmation possible)';return null}
    mode='rules';
    // Conditions d'utilisation : ne jamais modifier les consentements ni les liens.
    const panels=Array.from(document.querySelectorAll('.panel')).filter(p=>safe(p));
    const rulePanel=panels.find(p=>p.querySelectorAll('input[type="checkbox"]').length>=2&&/conditions d.utilisation|regles de confidentialite|reglement/.test(norm(p.textContent)));
    if(rulePanel)return rulePanel;
    const h=Array.from(document.querySelectorAll('h1,h2,h3')).find(h=>/reglement|conditions d.utilisation|enregistrement|s.enregistrer/.test(norm(h.textContent))&&nearestNativePanel(h));
    const panel=h&&nearestNativePanel(h);
    if(panel&&/confidentialite|cookies|reglement/.test(norm(panel.textContent)))return panel;
    reason='Bloc de règlement non reconnu';return null;
  }
  if(['/sendpassword','/send_password','/password'].includes(path)||(path==='/profile'&&/send.?pass|sendpassword|forgot/.test(norm(params.get('mode'))))){
    mode='recover';const f=forms().find(f=>action(f)!=='/search'&&user(f)&&mail(f)&&!pass(f));return f?selectFormRoot(f):null;
  }
  state='excluded';return null;
}
const info={
 login:['Retrouve ton territoire.','Les clans poursuivent leurs chroniques. Rejoins les autres rôlistes pour écrire la suite de ton histoire.'],
 rules:['Une nouvelle histoire.','Découvre le monde de Propheties Begin et prépare ta première aventure.'],
 register:['Une nouvelle histoire.','Ton compte sera la porte d’entrée vers les territoires et les chroniques.'],
 recover:['Retrouve le chemin.','Les chemins des clans ne sont jamais bien loin.']
};
function apply(target){
  if(!safe(target)||target.dataset.pbAccess===VERSION)return false;
  const [title,subtitle]=info[mode],aside=el('aside','pb14-landscape'),brand=el('div','pb14-brand','Propheties Begin'),text=el('div','pb14-landscape-copy'),h=el('h2','pb14-land-title',title),p=el('p','',subtitle),signature=el('div','pb14-signature','Au fil des lunes');
  const nav=el('nav','pb14-access-nav');nav.setAttribute('aria-label','Accès au compte');
  for(const [key,href,label] of [['login','/login','Connexion'],['rules','/register','Inscription']]){
    const a=el('a','',label);a.href=href;if(mode===key||(key==='rules'&&mode==='register'))a.setAttribute('aria-current','page');nav.append(a);
  }
  text.append(h,p,signature);aside.append(brand,text);
  target.insertBefore(nav,target.firstChild);target.insertBefore(aside,target.firstChild);
  if(mode==='login'){
    const content=target.querySelector('.inner > .content');
    const title=content?.querySelector(':scope > .h3');
    if(title&&!content.querySelector('.pb14-intro')){
      title.classList.add('pb14-native-title');
      const intro=el('p','pb14-intro','Accède à ton compte et retrouve tes personnages.');
      title.after(intro);
    }
    // Le bloc natif d’inscription est un lien simple, sans formulaire : le conserver dans la carte.
    const sibling=target.nextElementSibling;
    if(content&&sibling?.matches('.panel')&&!sibling.querySelector('form,input,button,select,textarea')&&sibling.querySelectorAll('a').length===1){
      const link=sibling.querySelector('a');
      try{if(new URL(link.href,location.href).origin===location.origin&&new URL(link.href,location.href).pathname==='/register'){sibling.classList.add('pb14-register-foot');content.append(sibling)}}catch{}
    }
  }
  target.classList.add('pb14-gateway','pb14-'+mode);
  // Marquer seulement les lignes de champs natives authentifiées. Pas de lecture des valeurs.
  if(mode!=='rules'){
    for(const input of target.querySelectorAll('input[name="username"]:not([type="hidden"]),input[name="email"]:not([type="hidden"]),input[type="email"],input[type="password"],input[name="password"]:not([type="hidden"]),input[name="password_confirm"]:not([type="hidden"])')){
      const row=input.closest('dl');if(row&&target.contains(row))row.classList.add('pb14-field');
    }
  }
  target.dataset.pbAccess=VERSION;return true;
}
function boot(){attempts++;try{
  const candidate=resolve();
  if(candidate&&apply(candidate)){root=candidate;state='ready';reason='';return}
  if(state==='excluded')return;
  if(attempts<60){setTimeout(boot,250);return}
  state='native-fallback';if(!reason)reason='Aucun bloc compatible';
}catch(e){state='native-fallback';reason=String(e?.message||e);console.warn('[PB Accès 14.2]',reason)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
