/* NEXUS Diag Perf, module partagé (lot M0).
   Généralise le ?diag=perf du Brief (B0-perf-2) à toute page qui charge ce fichier.
   SANS ?diag=perf dans l'adresse : le module ne fait rien (aucun écouteur, aucun observateur, aucun fetch
   enveloppé, aucun panneau, aucune donnée envoyée, aucune écriture). Il définit seulement NexusDiagPerf.actif = false
   et des fonctions vides, pour que les pages puissent l'appeler sans condition.
   AVEC ?diag=perf : il observe, il n'écrit nulle part ailleurs que dans son panneau et, sur demande, le presse-papiers.
   Il doit être chargé AVANT nexus-auth.js : le client Supabase retient le fetch qui existe à sa création. */
(function (root) {
  'use strict';
  var loc = root.location;
  var ACTIF = !!(loc && /[?&]diag=perf\b/.test(loc.search || ''));

  /* ---------- calculs purs (testables, aucune dépendance au navigateur) ---------- */

  /* Clé de doublon : même méthode, même chemin, mêmes paramètres (ordre des paramètres sans effet). */
  function cle(methode, url) {
    var u = String(url), i = u.indexOf('?'), chemin = i < 0 ? u : u.slice(0, i), q = i < 0 ? '' : u.slice(i + 1);
    chemin = chemin.replace(/^https?:\/\/[^/]+/, '');
    var parts = q ? q.split('&').sort() : [];
    return (methode || 'GET').toUpperCase() + ' ' + chemin + (parts.length ? '?' + parts.join('&') : '');
  }

  /* Vague d'une requête = 1 + la plus haute vague parmi les requêtes déjà terminées quand elle démarre.
     Un groupe lancé ensemble reste une seule vague ; une requête qui attend la fin d'une autre ouvre la suivante. */
  function calculerVagues(reqs) {
    var tri = reqs.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) { return a.r.debut - b.r.debut || a.i - b.i; });
    var vagues = [], max = 0;
    tri.forEach(function (e) {
      var v = 1;
      for (var k = 0; k < vagues.length; k++) {
        var q = vagues[k];
        if (q.fin != null && q.fin <= e.r.debut && q.vague + 1 > v) v = q.vague + 1;
      }
      e.r.vague = v; if (v > max) max = v;
      vagues.push({ fin: e.r.fin, vague: v });
    });
    return max;
  }

  function doublons(reqs) {
    var n = {};
    reqs.forEach(function (r) { n[r.cle] = (n[r.cle] || 0) + 1; });
    var liste = [], total = 0;
    Object.keys(n).forEach(function (k) { if (n[k] > 1) { liste.push({ cle: k, fois: n[k] }); total += n[k] - 1; } });
    liste.sort(function (a, b) { return b.fois - a.fois; });
    return { total: total, liste: liste };
  }

  function synthese(reqs, maintenant, seuilAttente) {
    var seuil = seuilAttente == null ? 8000 : seuilAttente;
    var vagues = calculerVagues(reqs), d = doublons(reqs);
    var longues = reqs.filter(function (r) { return (r.fin != null ? r.fin : maintenant) - r.debut > seuil; })
      .map(function (r) { return { cle: r.cle, ms: Math.round((r.fin != null ? r.fin : maintenant) - r.debut), terminee: r.fin != null }; });
    var par = {};
    reqs.forEach(function (r) { par[r.vague] = (par[r.vague] || 0) + 1; });
    return { requetes: reqs.length, vagues: vagues, parVague: par, doublons: d.total, doublonsDetail: d.liste.slice(0, 30), attentesPlus8s: longues };
  }

  var api = { actif: ACTIF, cle: cle, calculerVagues: calculerVagues, doublons: doublons, synthese: synthese,
    marque: function () {}, joindre: function () {}, rapport: function () { return null; }, copier: function () {}, envelopperClient: function (c) { return c; } };

  if (!ACTIF) { root.NexusDiagPerf = api; if (typeof module !== 'undefined' && module.exports) module.exports = api; return; }

  /* ---------- mode actif ---------- */
  var perf = root.performance, now = function () { return perf.now(); };
  var reqs = [], jointes = {}, sections = [], tachesLongues = [], t0Page = 0;
  try { if (perf.setResourceTimingBufferSize) perf.setResourceTimingBufferSize(2000); } catch (e) {}

  function estBase(url) { return /\/rest\/v1\//.test(url); }
  function nouvelle(methode, url) {
    var r = { cle: cle(methode, url), methode: (methode || 'GET').toUpperCase(), debut: now(), fin: null, statut: null };
    reqs.push(r); return r;
  }

  /* fetch enveloppé : mesure seulement, rien n'est lu ni modifié dans la réponse. */
  var fetch0 = root.fetch;
  if (typeof fetch0 === 'function') {
    root.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || String(input);
      if (!estBase(url)) return fetch0.apply(this, arguments);
      var methode = (init && init.method) || (input && input.method) || 'GET';
      var r = nouvelle(methode, url), p = fetch0.apply(this, arguments);
      p.then(function (rep) { r.fin = now(); r.statut = rep && rep.status; }, function () { r.fin = now(); r.statut = 'erreur'; });
      return p;
    };
  }

  /* Pour un client qui ne passe pas par fetch (banc, faux client) : enveloppe from()/rpc() et compte une requête
     quand la chaîne est attendue. La clé reprend la table et les appels de filtre, dans l'ordre trié. */
  function envelopperClient(client) {
    if (!client || client.__diagPerf) return client;
    function suivre(nom, appels, builder) {
      return new Proxy(builder, {
        get: function (cible, prop) {
          var v = cible[prop];
          if (prop === 'then' && typeof v === 'function') {
            return function (ok, ko) {
              var url = '/rest/v1/' + nom + '?' + appels.join('&'), r = nouvelle('GET', url);
              return v.call(cible, function (x) { r.fin = now(); r.statut = x && x.error ? 'erreur' : 200; return ok ? ok(x) : x; },
                function (e) { r.fin = now(); r.statut = 'erreur'; if (ko) return ko(e); throw e; });
            };
          }
          if (typeof v === 'function') {
            return function () {
              var a = [].slice.call(arguments);
              var res = v.apply(cible, a);
              var trace = appels.concat(String(prop) + '=' + JSON.stringify(a));
              return res && typeof res === 'object' && typeof res.then === 'function' || (res && typeof res.select === 'function') ? suivre(nom, trace, res) : res;
            };
          }
          return v;
        }
      });
    }
    var from0 = client.from && client.from.bind(client), rpc0 = client.rpc && client.rpc.bind(client);
    if (from0) client.from = function (t) { return suivre(t, [], from0(t)); };
    if (rpc0) client.rpc = function (f, args) { return suivre('rpc/' + f, ['args=' + JSON.stringify(args || {})], rpc0(f, args)); };
    client.__diagPerf = true;
    return client;
  }

  /* Tâches longues. */
  try {
    if (root.PerformanceObserver) {
      new root.PerformanceObserver(function (l) {
        l.getEntries().forEach(function (e) { tachesLongues.push({ debut: Math.round(e.startTime), ms: Math.round(e.duration) }); });
      }).observe({ type: 'longtask', buffered: true });
    }
  } catch (e) {}

  /* Sections : transitions de data-state (squelette S1). La première section « remplie » est la première à
     atteindre ready, empty, error ou unavailable ; la dernière est la plus tardive. */
  var FINIS = { ready: 1, empty: 1, error: 1, unavailable: 1 };
  function noterSection(el) {
    var st = el.getAttribute && el.getAttribute('data-state');
    if (!st || !FINIS[st]) return;
    for (var i = 0; i < sections.length; i++) if (sections[i].el === el) { sections[i].fin = now(); sections[i].etat = st; return; }
    sections.push({ el: el, nom: el.getAttribute('aria-label') || el.id || el.className || 'section', fin: now(), etat: st });
  }
  function observerSections() {
    var doc = root.document; if (!doc || !root.MutationObserver) return;
    [].forEach.call(doc.querySelectorAll('[data-state]'), noterSection);
    new root.MutationObserver(function (ms) {
      ms.forEach(function (m) { if (m.target && m.attributeName === 'data-state') noterSection(m.target); });
    }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-state'], subtree: true });
  }

  /* Repli sans squelette : performance.mark('nexus:<nom>') posé par la page, ou NexusDiagPerf.marque('<nom>'). */
  function marque(nom) { try { perf.mark('nexus:' + nom); } catch (e) {} }

  function marquesPage() {
    var out = [];
    try {
      perf.getEntriesByType('mark').forEach(function (m) {
        if (/^(nexus|brief):/.test(m.name) && !/:debut$/.test(m.name)) out.push({ nom: m.name, ms: Math.round(m.startTime) });
      });
    } catch (e) {}
    return out;
  }

  function premierAffichage() {
    try {
      var p = perf.getEntriesByType('paint'), fcp = p.filter(function (e) { return e.name === 'first-contentful-paint'; })[0] || p[0];
      return fcp ? Math.round(fcp.startTime) : null;
    } catch (e) { return null; }
  }

  function rapport() {
    var t = Math.round(now()), s = synthese(reqs, now());
    var fins = sections.map(function (x) { return { nom: String(x.nom).slice(0, 60), ms: Math.round(x.fin), etat: x.etat }; }).sort(function (a, b) { return a.ms - b.ms; });
    var marques = marquesPage();
    var jalons = fins.length ? { source: 'data-state', premiere: fins[0].ms, derniere: fins[fins.length - 1].ms, sections: fins.length }
      : marques.length ? { source: 'marques', premiere: marques[0].ms, derniere: marques[marques.length - 1].ms, sections: marques.length } : { source: 'aucune', premiere: null, derniere: null, sections: 0 };
    var out = {
      page: (loc.pathname || '').split('/').pop(), mesureA: t,
      premierAffichageMs: premierAffichage(),
      requetes: s.requetes, vagues: s.vagues, parVague: s.parVague, doublons: s.doublons, doublonsDetail: s.doublonsDetail,
      premiereSectionMs: jalons.premiere, derniereSectionMs: jalons.derniere, sectionsSource: jalons.source, sections: fins, marques: marques,
      tachesLongues: { nombre: tachesLongues.length, totalMs: tachesLongues.reduce(function (a, b) { return a + b.ms; }, 0),
        maxMs: tachesLongues.reduce(function (a, b) { return Math.max(a, b.ms); }, 0) },
      attentesPlus8s: s.attentesPlus8s,
      detail: reqs.map(function (r) { return { cle: r.cle, debut: Math.round(r.debut), fin: r.fin == null ? null : Math.round(r.fin), vague: r.vague, statut: r.statut }; })
    };
    Object.keys(jointes).forEach(function (k) { out[k] = jointes[k]; });
    return out;
  }

  /* ---------- panneau ---------- */
  var panneau = null;
  function texteCopie() { return JSON.stringify(rapport(), null, 2); }
  function copier() {
    var txt = texteCopie();
    function repli() {
      try { var ta = root.document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; root.document.body.appendChild(ta); ta.select(); root.document.execCommand('copy'); ta.remove(); return true; } catch (e) { return false; }
    }
    var ok = root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText ? root.navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return repli(); }) : Promise.resolve(repli());
    return ok;
  }
  function peindre() {
    if (!panneau) return;
    var r = rapport();
    function v(x, u) { return x == null ? '—' : x + (u || ''); }
    panneau.querySelector('[data-diag=corps]').textContent =
      '1er affichage ' + v(r.premierAffichageMs, ' ms') + ' · requêtes ' + r.requetes + ' · vagues ' + r.vagues + ' · doublons ' + r.doublons +
      ' · 1re section ' + v(r.premiereSectionMs, ' ms') + ' · dernière ' + v(r.derniereSectionMs, ' ms') +
      ' · tâches longues ' + r.tachesLongues.nombre + ' (' + r.tachesLongues.totalMs + ' ms) · attentes > 8 s ' + r.attentesPlus8s.length;
  }
  function monterPanneau() {
    var doc = root.document; if (!doc || !doc.body || panneau) return;
    var st = doc.createElement('style');
    st.textContent = '.ndp{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 16px;' +
      'background:var(--t-panel,#12202b);color:var(--t-text,#e8f1f5);border-top:1px solid var(--t-line,#2a3b47);font:11.5px var(--t-mono,"IBM Plex Mono",monospace)}' +
      '.ndp [data-diag=corps]{flex:1 1 320px;min-width:0;color:var(--t-mid,#9db1bd)}' +
      '.ndp button{min-height:44px;padding:0 14px;border:1px solid var(--t-line,#2a3b47);border-radius:8px;background:var(--t-raised,#1a2a36);color:var(--t-text,#e8f1f5);font:inherit;cursor:pointer}' +
      '@media (max-width:480px){.ndp{padding:6px 12px;font-size:11px}}';
    doc.head.appendChild(st);
    panneau = doc.createElement('div'); panneau.className = 'ndp'; panneau.setAttribute('role', 'region'); panneau.setAttribute('aria-label', 'Mesures de performance');
    panneau.innerHTML = '<span data-diag="corps">Mesure en cours…</span><button type="button" data-diag="copier">Copier les mesures</button>';
    panneau.querySelector('[data-diag=copier]').addEventListener('click', function (e) {
      var b = e.currentTarget; copier().then(function (ok) { b.textContent = ok ? 'Mesures copiées' : 'Copie impossible'; setTimeout(function () { b.textContent = 'Copier les mesures'; }, 2000); });
    });
    doc.body.appendChild(panneau);
    doc.body.style.paddingBottom = Math.max(parseInt(doc.body.style.paddingBottom || '0', 10) || 0, 60) + 'px';
    peindre(); setInterval(peindre, 1000);
  }

  api.marque = marque;
  api.joindre = function (nom, valeur) { jointes[nom] = valeur; };
  api.rapport = rapport;
  api.copier = copier;
  api.envelopperClient = envelopperClient;
  api._reqs = reqs;

  var doc = root.document;
  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { observerSections(); monterPanneau(); });
    else { observerSections(); monterPanneau(); }
  }
  root.NexusDiagPerf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
