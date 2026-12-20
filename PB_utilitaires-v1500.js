/* PB 15.0 — Décoration progressive des pages secondaires ModernBB.
 * Ne déplace, ne remplace ni ne soumet aucun élément natif. */
(function () {
  'use strict';
  if (window.PBUtilitaires) return;
  const VERSION = '15.0';
  const ATTR = 'data-pb15';
  let state = 'waiting', mode = 'none', roots = [];
  const path = location.pathname.replace(/\/$/, '') || '/';
  const search = /^\/search(?:\.php)?$/.test(path);
  const contact = /^\/contact(?:\.php)?$/.test(path);
  const moderation = /^\/modcp(?:\.php)?$/.test(path);
  const actionPath = form => {
    try {
      const url = new URL(form.getAttribute('action') || location.href, location.href);
      return url.origin === location.origin ? url.pathname : '';
    } catch (_) { return ''; }
  };
  function mark(el, type) {
    if (!el || roots.some(r => r.el === el)) return;
    el.setAttribute(ATTR, type);
    roots.push({el, type});
  }
  function init() {
    if (state !== 'waiting') return;
    const main = document.getElementById('main-content');
    if (!main) { state = 'native-fallback'; return; }
    // Ne jamais appliquer la mise en page utilitaire à une connexion imposée.
    if (main.querySelector('#panel-password, #panel-magic, .login-tabbed')) {
      state = 'native-fallback'; mode = 'login'; return;
    }
    const messages = Array.from(main.children).filter(el => el.matches('.panel.msgdie-panel'));
    for (const el of messages) mark(el, 'message');
    if (messages.length) mode = 'message';
    if (search) {
      const form = main.querySelector('form[name="searchform"]');
      if (form && form.querySelector('[name="search_keywords"]') && /^\/search(?:\.php)?$/.test(actionPath(form))) {
        mark(form, 'search');
        const title = Array.from(main.children).find(el=>el.matches('h1.page-title'));
        mark(title, 'title');
        mode = 'search';
      }
      const result = Array.from(main.children).find(el => el.matches('.container') &&
        el.querySelector('h1.page-title') &&
        el.querySelector('.topicslist_row, .post_search'));
      if (result) { mark(result, 'results'); mode = 'results'; }
    }
    if (contact) {
      const form = main.querySelector('form#form_contact');
      if (form && form.querySelector('textarea[name="message"]') &&
          /^\/contact(?:\.php)?$/.test(actionPath(form))) {
        const panel = form.closest('.panel');
        if (panel && main.contains(panel)) {
          mark(panel, 'contact');
          mark(Array.from(main.children).find(el=>el.matches('h1.page-title')), 'title');
          mode = 'contact';
        }
      }
    }
    if (moderation && !messages.length) {
      // DOM authentifié non observé : aucun changement de structure, même si
      // un formulaire est reconnu. Sinon le natif reste entièrement intact.
      const forms = Array.from(main.querySelectorAll('form')).filter(f =>
        /^\/modcp(?:\.php)?$/.test(actionPath(f)) && f.querySelector('input, select, textarea'));
      for (const f of forms) mark(f, 'moderation');
      if (forms.length) mode = 'moderation';
    }
    state = roots.length ? 'ready' : (search || contact || moderation ? 'native-fallback' : 'not-applicable');
  }
  window.PBUtilitaires = {
    version: VERSION,
    diagnostic() {
      return {
        version: VERSION, state, mode,
        CSS: roots.length ? getComputedStyle(roots[0].el).getPropertyValue('--pb15-version').trim() : null,
        blocs: roots.map(r => r.type).join(', '),
        nativeForms: roots.reduce((count,r)=> count + (r.el.matches('form') ? 1 : r.el.querySelectorAll('form').length),0),
        resultats: roots.reduce((count,r)=>count+r.el.querySelectorAll('.topicslist_row,.post_search').length,0)
      };
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
