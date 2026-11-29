/* NEXUS Mesure Reveal (V0), instrument de mesure du chargement perçu.
   Il ne modifie jamais la page : il observe seulement (PerformanceObserver, MutationObserver, une boucle requestAnimationFrame).
   Il tourne tel quel sur l'arbre « production » comme sur une branche : collé dans la console, injecté par un banc, ou chargé par la galerie.
     var m = NexusMesure.demarrer({ indicateur: '#s-ind' });   // à lancer au début du chargement, ou au rejeu
     ... plus tard ...
     m.rapport();                                              // objet de relevés, durées en ms depuis le départ
   Relevés : structure (premier squelette ou premier rendu visible), chiffre (premier chiffre utile), complete (dernière section posée),
   fin_animations et allongement (ce que le mouvement ajoute après la page complète), cls (décalage de mise en page),
   taches_longues, indicateur (indicateur révélé et fini de compter), sections (état de chacune).
   Définitions. structure : au chargement, premier rendu (FCP) compté depuis la fin de réception du HTML (responseEnd), donc sans le temps de réponse du serveur ; structure_brut_ms garde le FCP depuis le début de la navigation ; au rejeu, première image portant un squelette, depuis t0 (à passer AVANT de reconstruire la page).
   indicateur : l'indicateur est prêt ET ses compteurs ont fini, il ne peut donc pas précéder la dernière image de son propre mouvement ; coherent=false si indicateur_ms dépasse fin_animations_ms.
   Un rejeu = une instance neuve (arreter() puis demarrer()) : aucun état ne passe d'une mesure à l'autre.
   Sans section .nsk-sec (arbre production d'avant Skeleton), seuls structure, cls et tâches longues sont fiables. */
(function (root) {
  'use strict';
  var doc = typeof document !== 'undefined' ? document : null;
  var TERMINAUX = { ready: 1, error: 1, empty: 1, unavailable: 1 };

  function maintenant() { return root.performance.now(); }
  function arrondi(v) { return v == null ? null : Math.round(v * 10) / 10; }

  function demarrer(opt) {
    opt = opt || {};
    var sel = { section: opt.sections || '.nsk-sec', chiffre: opt.chiffre || '[data-count]', structure: opt.structure || '.nsk-sec', indicateur: opt.indicateur || null };
    var rejeu = opt.t0 != null || opt.rejeu === true;
    var t0 = opt.t0 != null ? opt.t0 : (rejeu ? maintenant() : 0);
    var s = { base: 0, structure: null, chiffre: null, termine: {}, fini: {}, complete: null, fin_anim: null, indicateur: null, cls: 0, longues: [], actif: true };
    var obs = [], raf = null;

    function ecart(t) { return t - t0; }

    /* décalage de mise en page et tâches longues : depuis le départ seulement */
    function observer(type, fn) {
      try {
        var o = new root.PerformanceObserver(function (l) { l.getEntries().forEach(fn); });
        o.observe({ type: type, buffered: true }); obs.push(o); return true;
      } catch (e) { return false; }
    }
    var okCls = observer('layout-shift', function (e) { if (!e.hadRecentInput && e.startTime >= t0) s.cls += e.value; });
    var okLong = observer('longtask', function (e) { if (e.startTime >= t0) s.longues.push(e.duration); });

    /* structure : au rechargement de page, le premier rendu du navigateur ; au rejeu, la première image portant un squelette */
    if (!rejeu && root.performance.getEntriesByName) {
      var fcp = root.performance.getEntriesByName('first-contentful-paint')[0];
      var nav = root.performance.getEntriesByType ? root.performance.getEntriesByType('navigation')[0] : null;
      if (nav && nav.responseEnd > 0) s.base = nav.responseEnd;
      if (fcp) s.structure = fcp.startTime;
      else observer('paint', function (e) { if (e.name === 'first-contentful-paint' && s.structure == null) s.structure = e.startTime; });
    }

    function sections() { return [].slice.call(doc.querySelectorAll(sel.section)); }
    function enAttente() { return sections().some(function (e) { var st = e.getAttribute('data-state'); return st === 'wait' || st === 'loading' || st === 'refresh'; }); }
    function compteursEnCours(racine) {
      return [].some.call((racine || doc).querySelectorAll('.m-count'), function (v) {
        var sr = v.parentNode && v.parentNode.querySelector('.m-sr');
        return sr && sr.textContent !== v.textContent;
      });
    }
    function animationsFinies() {
      if (!doc.getAnimations) return true;
      return !doc.getAnimations().some(function (a) {
        if (a.playState !== 'running') return false;
        try { return isFinite(a.effect.getComputedTiming().endTime); } catch (e) { return false; }
      });
    }

    /* états : on note l'instant où chaque section devient terminale */
    function noterEtats(t) {
      sections().forEach(function (e, i) {
        var id = e.id || ('section-' + i), st = e.getAttribute('data-state');
        if (TERMINAUX[st]) { if (!s.termine[id]) s.termine[id] = { t: t, etat: st }; }
        else if (s.termine[id] && (st === 'wait' || st === 'loading')) { delete s.termine[id]; delete s.fini[id]; }
      });
    }

    /* délai entre l'état terminal d'une section (nsk-ready) et sa dernière image animée */
    function noterFins(t) {
      sections().forEach(function (e, i) {
        var id = e.id || ('section-' + i);
        if (!s.termine[id] || s.fini[id] != null) return;
        var anim = e.getAnimations ? e.getAnimations({ subtree: true }).some(function (a) {
          if (a.playState !== 'running') return false;
          try { return isFinite(a.effect.getComputedTiming().endTime); } catch (x) { return false; }
        }) : false;
        if (!anim && !compteursEnCours(e)) s.fini[id] = t;
      });
    }

    function boucle() {
      if (!s.actif) return;
      var t = maintenant();
      if (s.structure == null && rejeu && doc.querySelector(sel.structure)) s.structure = t;
      noterEtats(t);
      noterFins(t);
      if (s.chiffre == null) {
        var pretes = sections().filter(function (e) { return e.getAttribute('data-state') === 'ready' && e.querySelector(sel.chiffre); });
        if (pretes.length) s.chiffre = t;
        else if (!sections().length) {
          var c = [].slice.call(doc.querySelectorAll(sel.chiffre)).filter(function (e) { return /\d/.test(e.textContent); });
          if (c.length) s.chiffre = t;
        }
      }
      var attente = enAttente();
      if (!attente && sections().length && s.complete == null) {
        s.complete = Math.max.apply(null, Object.keys(s.termine).map(function (k) { return s.termine[k].t; }).concat([t0]));
      }
      if (attente && s.complete != null) { s.complete = null; s.fin_anim = null; }
      if (s.complete != null && s.fin_anim == null && animationsFinies() && !compteursEnCours()) s.fin_anim = t;
      if (sel.indicateur && s.indicateur == null) {
        var ind = doc.querySelector(sel.indicateur);
        if (ind && ind.getAttribute('data-state') === 'ready' && !compteursEnCours(ind) && animationsFinies()) s.indicateur = t;
      }
      raf = root.requestAnimationFrame(boucle);
    }
    raf = root.requestAnimationFrame(boucle);

    return {
      arreter: function () { s.actif = false; if (raf) root.cancelAnimationFrame(raf); obs.forEach(function (o) { try { o.disconnect(); } catch (e) { /* rien */ } }); },
      rapport: function () {
        var comp = s.complete != null ? ecart(s.complete) : null, fin = s.fin_anim != null ? ecart(s.fin_anim) : null;
        return {
          structure_ms: arrondi(s.structure != null ? Math.max(0, ecart(s.structure) - s.base) : null),
          structure_brut_ms: arrondi(s.structure != null ? ecart(s.structure) : null),
          chiffre_ms: arrondi(s.chiffre != null ? ecart(s.chiffre) : null),
          complete_ms: arrondi(comp),
          fin_animations_ms: arrondi(fin),
          allongement_ms: arrondi(comp != null && fin != null ? Math.max(0, fin - comp) : null),
          indicateur_ms: arrondi(s.indicateur != null ? ecart(s.indicateur) : null),
          cls: okCls ? Math.round(s.cls * 10000) / 10000 : null,
          taches_longues: okLong ? { n: s.longues.length, ms: arrondi(s.longues.reduce(function (a, b) { return a + b; }, 0)) } : null,
          sections: Object.keys(s.termine).map(function (k) { return { id: k, etat: s.termine[k].etat, ms: arrondi(ecart(s.termine[k].t)), apres_ready_ms: s.fini[k] != null ? arrondi(s.fini[k] - s.termine[k].t) : null }; }),
          terminee: s.complete != null && s.fin_anim != null,
          coherent: !(s.indicateur != null && s.fin_anim != null && ecart(s.indicateur) > ecart(s.fin_anim) + 1)
        };
      }
    };
  }

  root.NexusMesure = { demarrer: demarrer, SEUILS: { structure_ms: 200, apres_ready_ms: 600, indicateur_ms: 1000, allongement_ms: 600, cls: 0, taches_longues: 0 } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NexusMesure;
})(typeof window !== 'undefined' ? window : globalThis);
