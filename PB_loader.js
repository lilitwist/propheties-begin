/* Prophecies Begin — chargeur central, phase 19.2 */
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
    'PB_requetes.js','PB_groupes.js','PB_sujets.js','PB_navigation-laterale.js','PB_accueil.js',
    'PB_qeel.js','PB_categories.js','PB_persistance-navigation.js',
    'PB_messages.js','PB_profils.js','PB_miniprofils.js','PB_membres.js',
    'PB_messagerie.js','PB_registre.js','PB_clans.js','PB_redaction.js',
    'PB_redaction-finitions.js','PB_acces.js','PB_utilitaires.js','PB_finitions.js',
    'PB_navigation-fixe.js','PB_chatbox.js'
  ];
  // PB19_3_SELECT — sélection après DOMContentLoaded, sans modifier les modules.
  // Les modules sans règle restent toujours chargés (y compris les futurs modules).
  function selectForumScripts() {
    const path = location.pathname.replace(/\/$/, '') || '/';
    const params = new URLSearchParams(location.search);
    const has = selector => Boolean(document.querySelector(selector));
    const route = pattern => pattern.test(path);
    const all = params.get('pb-load') === 'all';
    const profile = () => has('#pb-profile-view') || route(/^\/u\d+(?:[-/]|$)/);
    const writing = () => route(/^\/post(?:\.php)?$/) || has('form[data-pb-writing-template]');
    const rules = {
      'PB_sujets.js': () => has('#pb-forum-view') || route(/^\/f\d+(?:[-/]|$)/),
      'PB_accueil.js': () => has('#pb-pa') || route(/^\/(?:forum)?$/),
      'PB_qeel.js': () => has('#pbqeel') || route(/^\/(?:forum)?$/),
      'PB_categories.js': () => has('.pbcat') || route(/^\/(?:forum)?$/) || route(/^\/c\d+(?:[-/]|$)/),
      'PB_messages.js': () => has('#pb-topic-view') || route(/^\/t\d+(?:[-/]|$)/),
      'PB_profils.js': () => profile(),
      'PB_membres.js': () => has('#pb-member-view') || route(/^\/memberlist(?:\.php)?$/),
      'PB_messagerie.js': () => has('#pb-mail-list,#pb-mail-read,#pb-mail-compose-marker') || route(/^\/privmsg(?:\.php)?$/),
      'PB_registre.js': () => profile() || has('#pb-registre') || route(/^\/profile(?:\.php)?$/) ||
        (route(/^\/search(?:\.php)?$/) && ['watchsearch','favouritesearch'].includes(params.get('search_id'))),
      'PB_clans.js': () => has('#pb-group-view,#pb-group-directory') || route(/^\/g\d+(?:[-/]|$)/) || route(/^\/(?:groups|groupcp)(?:\.php)?$/),
      'PB_redaction.js': () => writing(),
      'PB_redaction-finitions.js': () => writing(),
      'PB_acces.js': () => has('form[data-pb-access-template],form#panel-password,form#panel-magic') ||
        route(/^\/(?:login|register|sendpassword|send_password|password|profile)(?:\.php)?$/),
      'PB_chatbox.js': () => has('#frame_chatbox') || route(/^\/(?:forum)?$/) || (location.hash === '#pb-chatbox-full' || params.get('pb-chatbox') === 'full')
    };
    // Au moindre problème de détection, comportement historique intégral.
    let selected = js;
    let strategy = all ? 'all' : 'conditional';
    if (!all) {
      try { selected = js.filter(name => !rules[name] || rules[name]()); }
      catch (error) {
        strategy = 'fallback-all';
        console.warn('[PB Loader] Détection de page impossible : tous les modules sont chargés.', error);
      }
    }
    state.selection = {strategy, selected:[...selected], skipped:js.filter(name => !selected.includes(name))};
    return selected;
  }

  const guideJS = ['guidebook-content.js','PB_atlas_guidebook.js','PB_guidebook.js'];
  const state = { version: null, source: 'waiting', scopes: {}, resources: {}, bundle: 'not-requested' };
  let manifest = {};
  const validVersion = v => typeof v === 'string' && /^[\w.-]{1,80}$/.test(v);
  function acceptManifest(data) {
    if (!data || !validVersion(data.version)) throw Error('Version invalide');
    manifest = data;
    state.version = data.version;
  }
  function reveal() {
    if (typeof window.PBReveal === 'function') window.PBReveal();
  }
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
      const data = window.PBManifestRequest
        ? await window.PBManifestRequest
        : await fetch(base + 'version.json', {cache:'no-cache', signal:controller.signal})
          .then(response => { if (!response.ok) throw Error('HTTP ' + response.status); return response.json(); });
      acceptManifest(data);
      state.source = 'version.json';
      try { sessionStorage.setItem('pb-manifest-192', JSON.stringify(data)); } catch {}
    } catch (error) {
      // Un manifeste précédent ne sert qu'en cas d'échec réseau.
      try {
        acceptManifest(JSON.parse(sessionStorage.getItem('pb-manifest-192')));
        state.source = 'cached-fallback';
      } catch {
        manifest = {};
        state.version = 'fallback-' + Date.now();
        state.source = 'fallback';
      }
      console.warn('[PB Loader] version.json indisponible : mode de secours.', error);
    } finally { clearTimeout(timer); }
    return state.version;
  })();

  function asset(name, v, anchor) {
    if (assets.has(name)) return assets.get(name);
    const promise = new Promise(resolve => {
      const isCSS = name.endsWith('.css');
      const el = document.createElement(isCSS ? 'link' : 'script');
      const key = manifest.assets?.[name];
      const url = base + name + '?v=' + encodeURIComponent(validVersion(key) ? key : v);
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
      let settled = false;
      const timer = setTimeout(() => { if (isCSS) el.remove(); finish(false); }, 12000);
      function finish(ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        state.resources[name] = ok ? 'ready' : 'error';
        resolve(ok);
      }
      el.onload = () => finish(true);
      el.onerror = () => {
        finish(false);
        console.error('[PB Loader] Ressource inaccessible : ' + url);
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
      let styleResults;
      if (scope === 'forum') {
        // Un seul CSS, construit à partir des sources, dans le même ordre.
        const hasLegacyCSS = [...document.querySelectorAll('link[href]')].some(node => {
          try { const u = new URL(node.href, location.href); return css.some(name => u.origin + u.pathname === base + name); }
          catch { return false; }
        });
        if (manifest.bundle === 'PB_forum.css' && validVersion(manifest.assets?.['PB_forum.css']) && !hasLegacyCSS) {
          const loaded = await asset('PB_forum.css',v,anchor);
          state.bundle = loaded ? 'ready' : 'fallback';
          styleResults = loaded ? [true] : await Promise.all(css.map(name => asset(name,v,anchor)));
        } else {
          state.bundle = 'individual';
          styleResults = await Promise.all(css.map(name => asset(name,v,anchor)));
        }
      } else {
        const styles = state.bundle === 'ready' ? ['07-guidebook.css'] : ['02-variables.css','07-guidebook.css'];
        styleResults = await Promise.all(styles.map(name => asset(name,v,anchor)));
      }
      await ready;

if (styleResults.every(Boolean) && (scope === "guidebook" || !scopes.has("guidebook"))) {
  reveal();
}

// Toutes les dépendances gardent leur ordre d'exécution. La configuration
      // est insérée en premier, mais téléchargée en parallèle des modules.
      const scripts = scope === 'forum' ? selectForumScripts() : guideJS;
      const names = scope === 'forum' ? ['PB_config.js', ...scripts] : scripts;
      const scriptResults = await Promise.all(names.map(name => asset(name,v,anchor)));
      const ok = [...styleResults,...scriptResults].every(Boolean) && (scope !== "forum" || window.PBConfig?.schema === 1);
      state.scopes[scope] = ok ? 'ready' : 'check';
      return ok;
    })().catch(error => {
      state.scopes[scope] = 'error';
      console.error('[PB Loader]', error);
      return false;
    });
    function maybeReveal() {
      if (!Object.values(state.scopes).includes('loading')) reveal();
    }
    task.then(maybeReveal, maybeReveal);
    scopes.set(scope, task);
    return task;
  }
  window.PBLoader = {
    diagnostic() {
      const values = Object.values(state.resources);
      return {
        version: state.version, source: state.source, bundle: state.bundle,
        forum: state.scopes.forum || 'not-requested',
        guidebook: state.scopes.guidebook || 'not-requested',
        config: window.PBConfig?.schema === 1 ? 'ready' : (state.scopes.forum ? 'fallback' : 'not-requested'),
        strategy: state.selection?.strategy || 'not-requested',
        modulesSelected: state.selection?.selected.length ?? 0,
        modulesSkipped: state.selection?.skipped.length ?? 0,
        loaded: values.filter(x => x === 'ready').length,
        pending: values.filter(x => x === 'loading').length,
        errors: values.filter(x => x === 'error').length,
        legacy: values.filter(x => x === 'legacy').length
      };
    },
    resources() { return {...state.resources}; },
    modules() { return state.selection ? {strategy:state.selection.strategy, selected:[...state.selection.selected], skipped:[...state.selection.skipped]} : null; }
  };
  window.PBLoadScope = loadScope;
  const queue = window.PBLoadQueue || [];
  // Priorité au socle commun, même si les deux amorces sont déjà en file.
  queue.sort((a,b) => Number(b.scope === 'forum') - Number(a.scope === 'forum'));
  queue.forEach(item => loadScope(item.scope,item.anchor));
  queue.length = 0;
})();
