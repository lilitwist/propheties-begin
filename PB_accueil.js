(function(){var config={guide:'/h3-guidebook',guests:'',news:[{date:'Lune 56',title:'Arrivée à Demetaura',text:'Un nouveau territoire, de nouveaux horizons et des histoires à inventer.',image:'',url:''},{date:'Archives',title:'Début du voyage',text:'Retrouvez les premières étapes de la traversée des clans.',image:'',url:''},{date:'Événement RP',title:'RP Assemblée',text:'Les clans se retrouvent : découvrez les échanges et les événements.',image:'',url:''}],staff:[{name:'Aube',role:'Admin',image:'',url:''},{name:'Brume',role:'Admin',image:'',url:''},{name:'Sauge',role:'Modo',image:'',url:''},{name:'Écorce',role:'Modo',image:'',url:''}],wanted:[{name:'Baie de Sureau',role:'À adopter',image:'',url:''},{name:'Diva',role:'À adopter',image:'',url:''},{name:'Bond de Lièvre',role:'À adopter',image:'',url:''},{name:'Bel Oiseau',role:'À adopter',image:'',url:''}],tops:[{name:'Top 1',url:''},{name:'Top 2',url:''},{name:'Top 3',url:''},{name:'Top 4',url:''}],partners:[{name:'Partenaire 1',url:''},{name:'Partenaire 2',url:''},{name:'Partenaire 3',url:''},{name:'Partenaire 4',url:''}]};var arts=[['var(--pb-art-high)','var(--pb-light-accent)'],['var(--pb-dark-accent)','var(--pb-light-muted)'],['var(--pb-art-high)','var(--pb-dark-line)'],['var(--pb-art-high)','var(--pb-dark-line)'],['var(--pb-clan-neutral)','var(--pb-dark-line)']];function landscape(i,j){let[a,b]=arts[(i+j)%arts.length];return`<svg viewBox="0 0 340 190"preserveAspectRatio="xMidYMid slice"aria-hidden="true"><rect width="340"height="190"fill="${a}"/><circle cx="${70+j*45}"cy="44"r="24"fill="var(--pb-light-soft)"opacity=".8"/><path d="M0 126L60 45 110 112 185 40 270 110 340 65V190H0Z"fill="${b}"opacity=".55"/><path d="M0 151Q85 79 175 139T340 115V190H0Z"fill="${b}"/><path d="M0 170Q100 135 180 170T340 146V190H0Z"fill="var(--pb-light-ink)"opacity=".65"/><g fill="var(--pb-light-ink)"opacity=".8"><path d="M22 65L0 145H44ZM62 95L42 160H82ZM310 70L278 165H340Z"/></g></svg>`}function catPortrait(i){let colors=['var(--pb-art-high)','var(--pb-clan-neutral)','var(--pb-art-high)','var(--pb-art-high)'];return`<svg viewBox="0 0 100 120"preserveAspectRatio="xMidYMid slice"aria-hidden="true"><defs><linearGradient id="cp${i}"x2="0"y2="1"><stop stop-color="${colors[i%4]}"/><stop offset="1"stop-color="var(--pb-art-low)"/></linearGradient></defs><rect width="100"height="120"fill="url(#cp${i})"/><circle cx="74"cy="26"r="17"fill="var(--pb-light-bg)"opacity=".55"/><path d="M0 94L20 65 34 88 60 59 100 92V120H0"fill="var(--pb-art-low)"opacity=".6"/><path d="M17 120Q15 92 33 82L25 37 48 53Q60 49 69 55L86 35 81 79Q91 95 78 120Z"fill="var(--pb-light-ink)"/><path d="M39 79l12 3m13 0 11-4"stroke="var(--pb-art-moon)"stroke-width="2"stroke-linecap="round"/><path d="M55 92l5 3 5-3"fill="none"stroke="var(--pb-dark-accent)"/></svg>`}function init(){var root=document.getElementById('pb-pa');if(!root||root.dataset.ready)return;root.dataset.ready='1';function el(id){return document.getElementById('pb-pa-'+id)}function safe(url){if(!url)return'';try{var u=new URL(url,location.origin);return/^https?:$/.test(u.protocol)?u.href:''}catch(e){return''}}function go(url){var dest=safe(url);if(dest)location.href=dest;else alert('Lien à configurer dans PB - Page accueil.')}function art(holder,url,fallback){holder.replaceChildren();var src=safe(url);if(src){var img=document.createElement('img');img.src=src;img.alt='';holder.appendChild(img)}else holder.innerHTML=fallback}var active=0;function select(i){if(!config.news.length)return;active=(i+config.news.length)%config.news.length;var n=config.news[active];el('ed-date').textContent=n.date;el('ed-title').textContent=n.title;el('ed-desc').textContent=n.text;el('ed-count').textContent=(active+1)+' / '+config.news.length;art(el('ed-land'),n.image,landscape(active%arts.length,active%arts.length));el('ed-read').disabled=!safe(n.url);el('announcements').replaceChildren();config.news.forEach(function(item,j){var b=document.createElement('button');b.type='button';b.textContent=('0'+(j+1)).slice(-2)+' · '+item.title;b.setAttribute('aria-pressed',String(j===active));b.onclick=function(){select(j)};el('announcements').appendChild(b)})}el('ed-read').onclick=function(){go(config.news[active].url)};el('ed-prev').onclick=function(){select(active-1)};el('ed-next').onclick=function(){select(active+1)};select(0);function portraits(id,items,offset){var parent=el(id);items.forEach(function(item,i){var b=document.createElement('button');b.type='button';b.title=item.name+' · '+item.role;var a=document.createElement('span');a.className='pbpa-avatar';art(a,item.image,catPortrait(i+offset));var name=document.createElement('strong');name.textContent=item.name;var role=document.createElement('small');role.textContent=item.role;b.append(a,name,role);b.onclick=function(){go(item.url)};parent.appendChild(b)})}portraits('staff',config.staff,0);portraits('predefs',config.wanted,4);['tops','partners'].forEach(function(k){config[k].forEach(function(item){var b=document.createElement('button');b.type='button';b.textContent=item.name;b.onclick=function(){go(item.url)};el(k).appendChild(b)})});root.querySelectorAll('[data-pa-link]').forEach(function(b){b.onclick=function(){var k=b.dataset.paLink;if(k==='staff'||k==='predefs'){el(k+'-panel').scrollIntoView({behavior:'smooth',block:'center'});return}if(k==='profile'){var u=window._userdata||{};go(Number(u.user_id)>0?'/u'+Number(u.user_id):'/profile?mode=editprofile');return}go(({guide:config.guide,guests:config.guests,recent:'/search?search_id=activetopics',members:'/memberlist'})[k])}})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();
/* ============================================================
   PB — CORRECTIF 18.3.1
   Synchronisation des illustrations de la page d'accueil
   avec les variables de 02-variables.css
   ============================================================ */

(function () {
  'use strict';

  if (window.PBAccueilImages) return;

  window.PBAccueilImages = true;

  const pending = new WeakMap();

  function getImage(variable) {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(variable)
      .trim();

    const match = value.match(/^url\(["']?(.*?)["']?\)$/);

    if (!match) return '';

    try {
      const url = new URL(match[1], location.href);
      return /^https?:$/.test(url.protocol) ? url.href : '';
    } catch (e) {
      return '';
    }
  }

  function updateImage(holder, variable, isCurrent) {
    if (!holder) return;

    const url = getImage(variable);

    if (!url) {
      pending.delete(holder);
      return;
    }

    const existing = holder.querySelector('img');

    if (existing && existing.src === url) return;
    if (pending.get(holder) === url) return;

    pending.set(holder, url);

    const image = new Image();

    image.alt = '';
    image.style.cssText =
      'width:100%;height:100%;object-fit:cover;display:block;';

    image.onload = function () {
      if (pending.get(holder) !== url) return;

      pending.delete(holder);

      if (!holder.isConnected) return;
      if (getImage(variable) !== url) return;
      if (isCurrent && !isCurrent()) return;

      holder.replaceChildren(image);
    };

    image.onerror = function () {
      console.warn('PB — Illustration inaccessible : ' + variable);
    };

    image.src = url;
  }

  function activeNews() {
    const buttons = Array.from(
      document.querySelectorAll('#pb-pa-announcements button')
    );

    const index = buttons.findIndex(
      button => button.getAttribute('aria-pressed') === 'true'
    );

    return index >= 0 ? index + 1 : 1;
  }

  function synchronise() {

    /* Portraits des prédéfinis */

    document.querySelectorAll(
      '#pb-pa-predefs .pbpa-avatar'
    ).forEach(function (portrait, i) {
      updateImage(
        portrait,
        '--pb-image-pa-predef-' + (i + 1)
      );
    });

    /* Portraits du staff */

    document.querySelectorAll(
      '#pb-pa-staff .pbpa-avatar'
    ).forEach(function (portrait, i) {
      updateImage(
        portrait,
        '--pb-image-pa-staff-' + (i + 1)
      );
    });

    /* Illustrations des nouveautés */

    const index = activeNews();

    updateImage(
      document.getElementById('pb-pa-ed-land'),
      '--pb-image-pa-news-' + index,
      () => activeNews() === index
    );
  }

  function init() {
    const root = document.getElementById('pb-pa');

    if (!root) return;

    let scheduled = false;

    function schedule() {
      if (scheduled) return;

      scheduled = true;

      requestAnimationFrame(function () {
        scheduled = false;
        synchronise();
      });
    }

    synchronise();

    new MutationObserver(schedule).observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-pressed']
    });

    window.addEventListener('load', schedule, {
      once: true
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();