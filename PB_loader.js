/* Prophecies Begin — chargeur central, phase 18.4 */
(function () {
  'use strict';
  if (window.PBLoadScope) return;
  const base = 'https://lilitwist.github.io/propheties-begin/';
  const css = [
    '01-blank-theme.css','02-variables.css','03-navigation.css','04-accueil.css',
    '05-categories.css','06-qeel.css','08-sujets.css','09-messages.css',
    '10-profils.css','11-miniprofils.css','12-membres.css','13-messagerie.css',
    '14-registre.css','15-suivi.css','16-groupes.css','17-redaction.css',
    '17-redaction-finitions.css','18-acces.css','19-utilitaires.css',
    '20-finitions.css','21-navigation-fixe.css','22-chatbox.css'
  ];
  // L'API des groupes doit exister avant l'initialisation des autres modules.
  const js = [
    'PB_groupes.js','PB_sujets.js','PB_navigation-laterale.js','PB_accueil.js',
    'PB_qeel.js','PB_categories.js','PB_persistance-navigation.js',
    'PB_messages.js','PB_profils.js','PB_miniprofils.js','PB_membres.js',
    'PB_messagerie.js','PB_registre.js','PB_clans.js','PB_redaction.js',
    'PB_redaction-finitions.js','PB_acces.js','PB_utilitaires.js','PB_finitions.js',
    'PB_navigation-fixe.js','PB_chatbox.js'
  ];
  const guideJS = ['guidebook-content.js','PB_atlas_guidebook.js','PB_guidebook.js'];
  const state = { version: null, source: 'waiting', scopes: {}, resources: {} };
  const assets = new Map(), scopes = new Map();
  const ready = new Promise(resolve => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', resolve, {once:true});
    } else resolve();
  });
  const version = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(base + 'version.json?check=' + Date.now(),
        {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const data = await response.json();
      if (typeof data.version !== 'string' || !/^[\w.-]{1,80}$/.test(data.version)) {
        throw Error('Version invalide');
      }
      state.version = data.version;
      state.source = 'version.json';
    } catch (error) {
      state.version = 'fallback-' + Date.now();
      state.source = 'fallback';
      console.warn('[PB Loader] version.json indisponible : chargement sans cache.', error);
    } finally { clearTimeout(timer); }
    return state.version;
  })();

  function asset(name, v, anchor) {
    if (assets.has(name)) return assets.get(name);
    const promise = new Promise(resolve => {
      const isCSS = name.endsWith('.css');
      const el = document.createElement(isCSS ? 'link' : 'script');
      const url = base + name + '?v=' + encodeURIComponent(v);
      const duplicate = [...document.querySelectorAll('link[href],script[src]')].find(node => {
        try {
          const u = new URL(node.href || node.src, location.href);
          return u.origin + u.pathname === base + name;
        } catch { return false; }
      });
      if (duplicate) {
        state.resources[name] = 'legacy';
        console.warn('[PB Loader] Ancien lien à retirer : ' + name);
        resolve(false);
        return;
      }
      state.resources[name] = 'loading';
      el.dataset.pbResource = name;
      el.onload = () => { state.resources[name] = 'ready'; resolve(true); };
      el.onerror = () => {
        state.resources[name] = 'error';
        console.error('[PB Loader] Ressource inaccessible : ' + url);
        resolve(false);
      };
      if (isCSS) {
        el.rel = 'stylesheet'; el.href = url;
        if (anchor && anchor.parentNode === document.head) {
          document.head.insertBefore(el, anchor);
        } else document.head.appendChild(el);
      } else {
        // Les téléchargements peuvent être parallèles ; l'exécution reste ordonnée.
        el.async = false; el.src = url;
        document.head.appendChild(el);
      }
    });
    assets.set(name, promise);
    return promise;
  }

  function loadScope(scope, anchor) {
    if (scopes.has(scope)) return scopes.get(scope);
    if (!['forum','guidebook'].includes(scope)) return Promise.resolve(false);
    state.scopes[scope] = 'loading';
    const task = (async () => {
      const v = await version;
      if (scope === 'guidebook' && scopes.has('forum')) await scopes.get('forum');
      const styles = scope === 'forum' ? css : ['02-variables.css','07-guidebook.css'];
      const scripts = scope === 'forum' ? js : guideJS;
      const styleResults = await Promise.all(styles.map(name => asset(name,v,anchor)));
      await ready;
      // La configuration doit être disponible avant l'initialisation des modules.
      const configResults = scope === 'forum' ? [await asset('PB_config.js',v,anchor)] : [];
      const scriptResults = await Promise.all(scripts.map(name => asset(name,v,anchor)));
      const ok = [...styleResults,...configResults,...scriptResults].every(Boolean) && (scope !== "forum" || window.PBConfig?.schema === 1);
      state.scopes[scope] = ok ? 'ready' : 'check';
      return ok;
    })().catch(error => {
      state.scopes[scope] = 'error';
      console.error('[PB Loader]', error);
      return false;
    });
    scopes.set(scope, task);
    return task;
  }
  window.PBLoader = {
    diagnostic() {
      const values = Object.values(state.resources);
      return {
        version: state.version, source: state.source,
        forum: state.scopes.forum || 'not-requested',
        guidebook: state.scopes.guidebook || 'not-requested',
        config: window.PBConfig?.schema === 1 ? 'ready' : (state.scopes.forum ? 'fallback' : 'not-requested'),
        loaded: values.filter(x => x === 'ready').length,
        pending: values.filter(x => x === 'loading').length,
        errors: values.filter(x => x === 'error').length,
        legacy: values.filter(x => x === 'legacy').length
      };
    },
    resources() { return {...state.resources}; }
  };
  window.PBLoadScope = loadScope;
  const queue = window.PBLoadQueue || [];
  // Priorité au socle commun, même si les deux amorces sont déjà en file.
  queue.sort((a,b) => Number(b.scope === 'forum') - Number(a.scope === 'forum'));
  queue.forEach(item => loadScope(item.scope,item.anchor));
  queue.length = 0;
})();
