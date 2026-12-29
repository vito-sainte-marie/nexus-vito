/* NEXUS Reveal (V0), le mouvement qui révèle une donnée sans jamais la retarder.
   Trois outils : Count (compteur), Motion (apparition d'une section, barres), Transition (ancienne valeur vers la nouvelle).
   Déclenché par l'événement nsk-ready de nexus-skeleton.js. Une seule boucle requestAnimationFrame, 24 compteurs au plus,
   opacity et transform seulement. Le chiffre officiel est toujours dans le DOM pour les lecteurs d'écran ; le compteur
   part de 90 % de la valeur et ne dure jamais plus de 450 ms (jeton --m-d-count, référentiel v1.2). Quelle que soit l'heure d'arrivée, compteur, barre et jauge se révèlent toujours.
   Balisage : <span data-count="1234.5" data-dec="1">1 234,5</span> (la valeur officielle est dans data-count, sans unité ; le marqueur doit déjà porter le chiffre formaté
   au premier rendu, sinon il se remplit à nsk-ready et décale le texte voisin : c'est la cause du seul décalage mesuré en V0).
   Socle REV-A (29/12/2026, option B) : les comportements marqués « socle » ci-dessous ne s'activent que si la racine porte l'attribut
   data-reveal-socle. Sans lui (page gelée : Anomalies du catalogue), le code garde exactement son comportement d'avant. */
(function (root) {
  'use strict';
  var D = { REVEAL: 300, COUNT: 450, FADE: 320, MICRO: 180, STAGGER: 60, STAGGER_MAX: 360, DEPART: 0.9, MAX: 24, IMAGE: 17 };
  var doc = typeof document !== 'undefined' ? document : null;

  /* Les durées viennent des jetons --m-* quand la page les porte ; les valeurs ci-dessus ne sont que le repli de test. */
  function jeton(nom, defaut) {
    try {
      var v = root.getComputedStyle(doc.documentElement).getPropertyValue(nom).trim();
      var n = parseFloat(v); return isNaN(n) ? defaut : (/ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n);
    } catch (e) { return defaut; }
  }
  function lire() {
    if (!doc) return;
    D.REVEAL = jeton('--m-d-reveal', D.REVEAL); D.COUNT = jeton('--m-d-count', D.REVEAL); D.FADE = jeton('--m-d-fade', D.FADE);
    D.STAGGER = jeton('--m-stagger', D.STAGGER); D.STAGGER_MAX = jeton('--m-stagger-max', D.STAGGER_MAX);
  }

  /* Option B : les nouveaux comportements ne s'activent que sur une page qui porte <html data-reveal-socle>. */
  function socle() { try { return !!(doc && doc.documentElement && doc.documentElement.hasAttribute && doc.documentElement.hasAttribute('data-reveal-socle')); } catch (e) { return false; } }
  function reduit() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function cache() { return !!(doc && doc.hidden); }
  function maintenant() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  var nf = {};
  function format(v, dec) {
    dec = dec || 0;
    if (!nf[dec]) nf[dec] = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return nf[dec].format(v);
  }
  function depart(finale) { return finale * D.DEPART; }
  function ease(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - Math.pow(1 - t, 3); }
  function valeur(de, a, t) { return de + (a - de) * ease(t); }

  /* ---- boucle unique ---- */
  var actifs = [], raf = null;
  function boucle(ts) {
    raf = null;
    for (var i = actifs.length - 1; i >= 0; i--) {
      var c = actifs[i];
            var t = (ts - c.t0 - c.delai) / c.duree;
      if (t < 0) continue;
      /* un seul mouvement par indicateur : le chiffre et ses barres lisent la même valeur, à la même image */
      if (t >= 1) { poser(c, c.a); actifs.splice(i, 1); } else poser(c, valeur(c.de, c.a, t));
    }
    if (actifs.length) raf = root.requestAnimationFrame(boucle);
  }
  /* Écrit une valeur : le chiffre (s'il y en a un) et la longueur de chaque barre, proportionnelle à ce même chiffre. */
  function poser(c, v) {
    if (c.el) ecrire(c.el, v, c.dec);
    var r = c.a ? v / c.a : 1;
    for (var j = 0; j < c.barres.length; j++) echelle(c.barres[j], r);
  }
  function echelle(b, r) {
    b._mR = r;
    if (b.classList) b.classList.add(b.getAttribute('data-bar') === 'x' ? 'm-bar-x' : 'm-bar');
    b.style.transform = r === 1 ? '' : (b.getAttribute('data-bar') === 'x' ? 'scaleX(' : 'scaleY(') + r + ')';
  }
  function ecrire(el, v, dec) { var s = el._mVis || el; s.textContent = format(v, dec); el._mVal = v; }
  function demarrer() { if (!raf && actifs.length && root.requestAnimationFrame) raf = root.requestAnimationFrame(boucle); }

  /* ---- Count ---- */
  function prepare(el) {
    if (el._mPret) return el;
    var dec = parseInt(el.getAttribute('data-dec') || '0', 10), fin = parseFloat(el.getAttribute('data-count'));
    if (isNaN(fin)) return null;
    el._mDec = dec; el._mFin = fin; el._mPret = true;
    /* Le chiffre officiel reste lisible par les lecteurs d'écran ; la partie animée est masquée. */
    var sr = doc.createElement('span'); sr.className = 'm-sr'; sr.textContent = format(fin, dec);
    var vis = doc.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.className = 'm-count';
    el.textContent = ''; el.appendChild(sr); el.appendChild(vis); el._mVis = vis; el._mSr = sr;
    vis.textContent = format(fin, dec);
    /* Largeur réservée sur le chiffre final : le compteur ne déplace rien. */
    var w = vis.getBoundingClientRect ? vis.getBoundingClientRect().width : 0; if (w) vis.style.minWidth = w + "px";
    return el;
  }

  function fixer(el, fin) { // valeur finale immédiate
    var p = prepare(el); if (!p) return;
    actifs = actifs.filter(function (c) { return c.el !== el; });
    el._mFin = fin; el._mSr.textContent = format(fin, el._mDec); ecrire(el, fin, el._mDec);
    (el._mBarres || []).forEach(function (b) { echelle(b, 1); });
  }

  function compter(el, de, a, opt) {
    opt = opt || {};
    var p = prepare(el); if (!p) return;
    var dec = el._mDec;
    el._mFin = a; el._mSr.textContent = format(a, dec);
    if (opt.barres) el._mBarres = opt.barres;
    if (reduit() || cache() || actifs.length >= D.MAX || de === a) { fixer(el, a); return; }
    actifs = actifs.filter(function (c) { return c.el !== el; });
    lancer(el, de, a, dec, el._mBarres || [], opt);
  }
  /* La fin est calée sur l'instant d'arrivée de la section (opt.fin, en ms performance.now) : le décalage entre indicateurs
     et le départ tardif (observeur) se retranchent de la durée au lieu de s'y ajouter. Budget = REVEAL moins une image,
     pour que la dernière image animée tombe au plus à 450 ms (jeton --m-d-count). */
  function lancer(el, de, a, dec, barres, opt) {
    var debut = maintenant(), duree = Math.min(D.COUNT, opt.duree || D.COUNT);
    if (opt.fin != null) duree = Math.min(duree, Math.max(D.MICRO, opt.fin - debut - (opt.delai || 0)));
    else if (opt.delai) duree = Math.max(240, duree - opt.delai);
    var c = { el: el, de: de, a: a, dec: dec, duree: duree, delai: opt.delai || 0, t0: debut, barres: barres };
    poser(c, de);
    actifs.push(c);
    demarrer();
  }

  var Count = {
    /* révélation : de 90 % vers la valeur officielle */
    reveler: function (el, opt) { var p = prepare(el); if (p) compter(el, depart(el._mFin), el._mFin, opt); },
    fixer: function (el) { var p = prepare(el); if (p) fixer(el, el._mFin); },
    format: format, depart: depart, ease: ease, valeur: valeur
  };

  /* ---- Transition : actualisation, de l'ancienne valeur vers la nouvelle ---- */
  var Transition = {
    vers: function (el, nouvelle) {
      var p = prepare(el); if (!p) return;
      var ancienne = typeof el._mVal === 'number' ? el._mVal : el._mFin;
      /* les barres du chiffre vont de l'ancienne longueur à la nouvelle, avec lui */
      compter(el, ancienne, nouvelle, { duree: D.FADE });
    }
  };

  /* ---- Motion : une révélation par section et par affichage, seulement quand elle est visible ---- */
  var io = null;
  function observeur() {
    if (io || !root.IntersectionObserver) return io;
    io = new root.IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); jouer(e.target); } });
    }, { threshold: 0.15 });
    return io;
  }

  /* Chaque barre ou jauge se rattache au chiffre de son indicateur : <… data-ind> contient le [data-count] et ses [data-bar].
     Une barre sans chiffre a son propre mouvement, avec la même durée, la même courbe et le même départ à 90 %. */
  var memoire = {}; // socle : dernière valeur finale montrée par clé (data-reveal-cle), dans la page seulement
  function jouer(sec) {
    var s = socle();
    var anime = !reduit() && !cache();
    var fin = (sec._mT0 != null ? sec._mT0 : maintenant()) + D.REVEAL - D.IMAGE;
    var barres = [].slice.call(sec.querySelectorAll('[data-bar]')), pris = [];
    var compteurs = [].slice.call(sec.querySelectorAll('[data-count]'));
    var lien = compteurs.map(function (el) {
      var g = el.closest ? el.closest('[data-ind]') : null;
      var mes = g ? barres.filter(function (b) { return g.contains(b); }) : [];
      mes.forEach(function (b) { pris.push(b); });
      return mes;
    });
    var seules = barres.filter(function (b) { return pris.indexOf(b) < 0; });
    /* socle : au-delà de MAX indicateurs (chiffres et barres seules), la décision se prend pour le groupe entier :
       tout est posé à sa valeur finale, aucun n'est animé à moitié. */
    if (s && compteurs.length + seules.length > D.MAX) anime = false;
    /* socle : le délai est plafonné pour que délai + durée ne dépasse jamais le jeton --m-d-count (450 ms) */
    var plafond = s ? Math.max(0, Math.min(D.STAGGER_MAX, D.COUNT - D.MICRO)) : D.STAGGER_MAX;
    var cle = s && sec.getAttribute ? sec.getAttribute('data-reveal-cle') : null;
    var n = 0;
    compteurs.forEach(function (el, i) {
      var delai = Math.min(n++ * D.STAGGER, plafond);
      var p = prepare(el);
      /* socle : un élément recréé sous la même clé ne repart pas de 90 % : même valeur, elle est posée ; autre valeur, départ à l'ancienne */
      var k = cle && p ? cle + ':' + i : null, vue = k != null && typeof memoire[k] === 'number' ? memoire[k] : null;
      if (k != null) memoire[k] = el._mFin;
      if (!anime) { el._mBarres = lien[i]; Count.fixer(el); }
      else if (vue != null) {
        el._mBarres = lien[i];
        if (vue === el._mFin) Count.fixer(el); else compter(el, vue, el._mFin, { delai: delai, barres: lien[i], fin: fin });
      } else Count.reveler(el, { delai: delai, barres: lien[i], fin: fin });
    });
    seules.forEach(function (b) {
      if (!anime) { echelle(b, 1); return; }
      var delai = Math.min(n++ * D.STAGGER, plafond);
      actifs = actifs.filter(function (c) { return c.barres.indexOf(b) < 0 || c.el; });
      lancer(null, D.DEPART, 1, 0, [b], { delai: delai, fin: fin });
    });
  }

  var Motion = {
    section: function (sec) {
      if (!sec || sec._mJoue) return; // une fois par affichage
      sec._mJoue = true;
      sec._mT0 = maintenant();
      // le chiffre officiel est posé tout de suite ; la révélation ne vient qu'une fois la section visible
      [].forEach.call(sec.querySelectorAll('[data-count]'), function (el) { prepare(el); });
      var o = observeur();
      if (!o || cache() || reduit()) jouer(sec); else o.observe(sec);
    },
    /* une actualisation ne rejoue pas la révélation : seules les valeurs qui changent bougent */
    actualiser: function (sec, valeurs) {
      [].forEach.call(sec.querySelectorAll('[data-count]'), function (el, i) {
        if (valeurs && valeurs[i] != null) Transition.vers(el, valeurs[i]);
      });
    }
  };

  function surPret(e) { var s = (e.detail && e.detail.section) || e.target; Motion.section(s); }
  function init() {
    if (!doc || init._fait) return; init._fait = true; lire();
    doc.addEventListener('nsk-ready', surPret);
    ecouterPreference();
  }
  /* socle : si le visiteur passe en mouvement réduit pendant une animation, toutes les valeurs actives sont posées à leur valeur finale tout de suite. */
  function toutFinir() {
    var liste = actifs; actifs = [];
    liste.forEach(function (c) { poser(c, c.a); });
    if (raf != null && root.cancelAnimationFrame) { try { root.cancelAnimationFrame(raf); } catch (e) { /* sans effet */ } }
    raf = null;
  }
  function ecouterPreference() {
    if (!socle() || !root.matchMedia) return;
    try {
      var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
      var f = function (e) { if (e && e.matches !== false) toutFinir(); };
      if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f);
    } catch (e) { /* sans écouteur : l'état est relu à chaque nouvelle révélation */ }
  }
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init(); }

  root.NexusReveal = { D: D, Count: Count, Motion: Motion, Transition: Transition, init: init, format: format, toutFinir: toutFinir };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NexusReveal;
})(typeof window !== 'undefined' ? window : globalThis);
