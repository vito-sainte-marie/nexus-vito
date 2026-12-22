// Section « Cuves & capacités carburants » de Paramètres station (MULTISITE, lot C).
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 4.
//
// Ce module porte TOUT de la section : rendu, ajout et retrait d'une cuve, activation d'un produit,
// validation, enregistrement. La page ne fait que le monter (NexusParametresCuves.monter({...})).
//
// Règles :
//   - aucun repli sur des cuves supposées : un site sans configuration voit « Cuves à configurer » ;
//   - une carte par produit DÉCLARÉ, aucune carte pour un produit absent (les produits viennent des
//     pompes déclarées ; tant que le lot P n'existe pas, `produitsDeclares` n'est pas fourni et les produits
//     sont ceux de la configuration enregistrée ; un site sans aucun produit en choisit dans la liste fermée) ;
//   - une cuve qui a des relevés ne se retire pas (`cuveAHistorique`, en cas de doute elle reste) ;
//   - capacité supérieure à zéro ; limite de remplissage (litres) obligatoire, supérieure à zéro et au plus égale à la capacité,
//     jamais devinée à partir de la capacité (la commande carburant calcule sur elle) ; message sous le champ, jamais d'alerte native ;
//   - une cuve déjà enregistrée garde ses autres champs : la configuration est modifiée en place, jamais reconstruite ;
//   - l'écriture ne cite que la colonne cuves_carburants (chaque réglage garde son écrivain) ;
//   - droit d'écrire : sans lui, la section se lit sans bouton.
(function (global) {
  'use strict';

  const ORDRE = ['go', 'sp95', 'gnr'];
  const V = function () { return global.NexusVocabCuves; };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const copie = function (o) { return JSON.parse(JSON.stringify(o || {})); };

  // Les clés de produit qui ont une carte : celles que la station déclare (liste fournie), sinon celles de la configuration.
  function produitsAffiches(config, declares) {
    if (Array.isArray(declares)) return ORDRE.filter(function (c) { return declares.indexOf(c) !== -1; });
    return ORDRE.filter(function (c) { return !!(config && config[c]); });
  }
  function idSuivant(cuves) {
    const pris = {}; cuves.forEach(function (c) { pris[c.id] = 1; });
    let n = cuves.length + 1;
    while (pris['cuve' + n]) n++;
    return 'cuve' + n;
  }
  function ajouterProduit(config, cle) {
    if (!config[cle]) config[cle] = { actif: true, label: V().produits[cle], cuves: [] };
    return config;
  }
  function ajouterCuve(config, cle) {
    const p = config[cle]; if (!p) return config;
    const id = idSuivant(p.cuves);
    p.cuves.push({ id: id, label: 'Cuve ' + (p.cuves.length + 1), capacite: null, limite_remplissage: null });
    return config;
  }
  function retirerCuve(config, cle, id) {
    const p = config[cle]; if (!p) return config;
    p.cuves = p.cuves.filter(function (c) { return c.id !== id; });
    return config;
  }
  // Validation : toute cuve d'un produit actif a une capacité entière supérieure à zéro. Rend les erreurs par cuve.
  function valider(config) {
    const erreurs = [];
    Object.keys(config || {}).forEach(function (cle) {
      const p = config[cle];
      if (!p || p.actif === false) return;
      (p.cuves || []).forEach(function (c) {
        const n = Number(c.capacite);
        if (c.capacite === null || c.capacite === undefined || !Number.isFinite(n) || n <= 0) { erreurs.push({ cle: cle, id: c.id, champ: 'capacite' }); return; }
        const l = c.limite_remplissage === null || c.limite_remplissage === undefined ? NaN : Number(c.limite_remplissage);
        if (!Number.isFinite(l) || l <= 0) erreurs.push({ cle: cle, id: c.id, champ: 'limite', motif: 'absente' });
        else if (l > n) erreurs.push({ cle: cle, id: c.id, champ: 'limite', motif: 'superieure' });
      });
    });
    return erreurs;
  }

  function carteProduit(cle, p, etat) {
    const L = V().parametres;
    const ro = etat.ro, actif = p.actif !== false;
    let h = '<div class="cuves-produit" data-produit="' + cle + '"><div class="section-label">' + esc(p.label || V().produits[cle]) + '</div>'
      + '<div class="tr-title">' + esc(L.question) + '</div>';
    if (ro) {
      h += '<div class="note">' + esc(actif ? '' : L.produitInactif) + '</div>';
    } else {
      h += '<div class="toggle-row"><div class="tr-text"><div class="tr-title">' + esc(L.produitActif) + '</div></div>'
        + '<label class="toggle-switch"><input type="checkbox" class="cuve-actif" data-carb="' + cle + '"' + (actif ? ' checked' : '') + '><span class="toggle-track"></span><span class="toggle-thumb"></span></label></div>';
    }
    if (!actif) { return h + (ro ? '' : '<div class="note">' + esc(L.produitInactif) + '</div>') + '</div>'; }
    if (!p.cuves.length) h += '<div class="note">' + esc(L.aucuneCuve) + '</div>';
    p.cuves.forEach(function (c) {
      const errCap = etat.erreurs.some(function (e) { return e.cle === cle && e.id === c.id && e.champ === 'capacite'; });
      const errLim = etat.erreurs.filter(function (e) { return e.cle === cle && e.id === c.id && e.champ === 'limite'; })[0];
      const err = errCap;
      const cap = c.capacite === null || c.capacite === undefined ? '' : c.capacite;
      const lim = c.limite_remplissage === null || c.limite_remplissage === undefined ? '' : c.limite_remplissage;
      if (ro) {
        h += '<div class="row"><label>' + esc(c.label) + '</label><div class="cuve-lecture">' + esc(Number(cap).toLocaleString('fr-FR')) + ' L</div></div>'
          + '<div class="row"><label>' + esc(L.limite) + '</label><div class="cuve-lecture">' + (lim === '' ? esc(L.limiteAbsente) : esc(Number(lim).toLocaleString('fr-FR')) + ' L') + '</div></div>';
        return;
      }
      const bloquee = etat.historique[cle + '/' + c.id] === true;
      h += '<div class="cuve-ligne" data-cuve="' + esc(c.id) + '">'
        + '<div class="row"><label for="cuveLabel_' + cle + '_' + esc(c.id) + '">' + esc(L.nomCuve) + '</label><input type="text" id="cuveLabel_' + cle + '_' + esc(c.id) + '" value="' + esc(c.label) + '" autocomplete="off"></div>'
        + '<div class="row"><label for="cuve_' + cle + '_' + esc(c.id) + '">' + esc(L.capacite) + '</label><input type="number" inputmode="numeric" min="0" step="100" id="cuve_' + cle + '_' + esc(c.id) + '" value="' + esc(cap) + '" aria-invalid="' + (err ? 'true' : 'false') + '"></div>'
        + '<div class="row"><label for="limite_' + cle + '_' + esc(c.id) + '">' + esc(L.limite) + '</label><input type="number" inputmode="numeric" min="0" step="100" id="limite_' + cle + '_' + esc(c.id) + '" value="' + esc(lim) + '" aria-invalid="' + (errLim ? 'true' : 'false') + '"></div>'
        + '<div class="note">' + esc(L.limiteAide) + '</div>'
        + (errLim ? '<div class="note cuves-erreur" role="alert">' + esc(errLim.motif === 'superieure' ? L.erreurLimiteSuperieure : L.erreurLimite) + '</div>' : '')
        + (err ? '<div class="note cuves-erreur" role="alert">' + esc(L.erreurCapacite) + '</div>' : '')
        + (bloquee ? '<div class="note">' + esc(L.cuveAvecReleves) + '</div>'
          : '<button type="button" class="btn btn-secondary" data-act="retirer" data-carb="' + cle + '" data-cuve="' + esc(c.id) + '">' + esc(L.retirer) + '</button>')
        + '</div>';
    });
    if (p.cuves.length > 1) {
      const total = p.cuves.reduce(function (s, c) { return s + (Number(c.capacite) || 0); }, 0);
      h += '<div class="note">' + esc(L.totalCuves(p.cuves.length, total.toLocaleString('fr-FR'))) + '</div>';
    }
    if (!ro) h += '<button type="button" class="btn btn-secondary" data-act="ajouter-cuve" data-carb="' + cle + '">' + esc(L.ajouterCuve) + '</button>';
    return h + '</div>';
  }

  // Le HTML de la section pour un état donné. Fonction pure : testée sans navigateur.
  function html(etat) {
    const L = V().parametres, A = V().aConfigurer;
    const cles = produitsAffiches(etat.config, etat.declares);
    let h = '<div class="note">' + esc(L.note) + '</div>';
    if (etat.aConfigurer) h += '<div class="cuves-a-configurer" role="status"><div class="tr-title">' + esc(A.titre) + '</div><div class="note">' + esc(A.motif) + '</div></div>';
    if (etat.erreurEnregistrement) h += '<div class="note cuves-erreur" role="alert">' + esc(L.erreurEnregistrement) + '</div>';
    if (!cles.length) {
      // Aucun produit connu. Les produits viendront des pompes ; en attendant, la liste fermée (provisoire, retirée avec le lot P).
      if (etat.declares) h += '<div class="note">' + esc(L.sansProduit) + '</div>';
      else if (!etat.ro) {
        h += '<div class="note">' + esc(V().provisoire.invite) + '</div>'
          + ORDRE.map(function (c) { return '<button type="button" class="btn btn-secondary" data-act="ajouter-produit" data-carb="' + c + '">' + esc(V().provisoire.ajouterProduit) + ' : ' + esc(V().produits[c]) + '</button>'; }).join('');
      }
      return h + (etat.ro ? '<div class="note">' + esc(L.lectureSeule) + '</div>' : '');
    }
    cles.forEach(function (cle) {
      const p = etat.config && etat.config[cle] ? etat.config[cle] : { actif: true, label: V().produits[cle], cuves: [] };
      h += carteProduit(cle, p, etat);
    });
    if (etat.ro) h += '<div class="note">' + esc(L.lectureSeule) + '</div>';
    return h;
  }

  // Lit les champs du formulaire dans la configuration en cours (avant ajout, retrait ou enregistrement).
  function lireDom(zone, config) {
    Object.keys(config).forEach(function (cle) {
      const p = config[cle]; if (!p) return;
      const chk = zone.querySelector('.cuve-actif[data-carb="' + cle + '"]');
      if (chk) p.actif = !!chk.checked;
      (p.cuves || []).forEach(function (c) {
        const lim = zone.querySelector('#limite_' + cle + '_' + c.id);
        if (lim) { const m = parseInt(lim.value, 10); c.limite_remplissage = Number.isFinite(m) ? m : null; }
        const cap = zone.querySelector('#cuve_' + cle + '_' + c.id), lab = zone.querySelector('#cuveLabel_' + cle + '_' + c.id);
        if (cap) { const n = parseInt(cap.value, 10); c.capacite = Number.isFinite(n) ? n : null; }
        if (lab) { const t = String(lab.value || '').trim(); if (t) c.label = t; }
      });
    });
    return config;
  }

  // Écriture : seule la colonne cuves_carburants. Rend { ok } ou { ok:false } : la page affiche le message du lexique.
  async function enregistrer(client, siteId, config) {
    try {
      const r = await client.from('station_config').upsert({ site: siteId, cuves_carburants: config, updated_at: new Date().toISOString() }, { onConflict: 'site' });
      if (r && r.error) { console.error('Enregistrement cuves_carburants:', r.error); return { ok: false }; }
      return { ok: true };
    } catch (e) { console.error('Enregistrement cuves_carburants:', e); return { ok: false }; }
  }

  // Monte la section dans `zone`. `o.client`, `o.siteId`, `o.droitEcriture` (booléen), `o.produitsDeclares` (tableau de clés, option),
  // `o.cuveAHistorique(cle, id)` (promesse de booléen, option), `o.surChangement(config)` (option), `o.bouton`, `o.noteOk`.
  async function monter(o) {
    const zone = o.zone;
    const L = V().parametres;
    const etat = { config: {}, declares: o.produitsDeclares || null, aConfigurer: false, ro: !o.droitEcriture, erreurs: [], historique: {}, erreurEnregistrement: false };
    const rendre = function () {
      zone.innerHTML = html(etat);
      if (o.bouton) o.bouton.style.display = etat.ro ? 'none' : '';
    };
    zone.innerHTML = '<div class="note">' + esc(L.chargement) + '</div>';
    const r = await global.NexusCuvesConfig.charger(o.client, o.siteId);
    etat.config = copie(r.config);
    etat.aConfigurer = r.aConfigurer;
    if (r.erreur) { zone.innerHTML = '<div class="note cuves-erreur" role="alert">' + esc(V().lectureImpossible.motif) + '</div>'; if (o.bouton) o.bouton.style.display = 'none'; return { etat: etat }; }
    // Les cuves déjà enregistrées qui ont des relevés ne se retirent pas ; en cas de doute (erreur de lecture) elles restent.
    if (typeof o.cuveAHistorique === 'function' && !etat.ro) {
      for (const cle of Object.keys(etat.config)) {
        for (const c of ((etat.config[cle] && etat.config[cle].cuves) || [])) {
          let a = true; try { a = await o.cuveAHistorique(cle, c.id); } catch (e) { a = true; }
          if (a !== false) etat.historique[cle + '/' + c.id] = true;
        }
      }
    }
    rendre();
    zone.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b) return;
      lireDom(zone, etat.config);
      const cle = b.getAttribute('data-carb'), act = b.getAttribute('data-act');
      if (act === 'ajouter-produit') { ajouterProduit(etat.config, cle); ajouterCuve(etat.config, cle); }
      else if (act === 'ajouter-cuve') ajouterCuve(etat.config, cle);
      else if (act === 'retirer') retirerCuve(etat.config, cle, b.getAttribute('data-cuve'));
      etat.erreurs = [];
      rendre();
      if (o.surChangement) o.surChangement(etat.config);
    });
    zone.addEventListener('change', function (ev) {
      if (ev.target && ev.target.classList && ev.target.classList.contains('cuve-actif')) {
        lireDom(zone, etat.config); rendre();
        if (o.surChangement) o.surChangement(etat.config);
      }
    });
    zone.addEventListener('input', function () { if (o.surChangement) o.surChangement(lireDom(zone, etat.config)); });
    if (o.bouton) {
      o.bouton.addEventListener('click', async function () {
        if (etat.ro) return;
        lireDom(zone, etat.config);
        etat.erreurs = valider(etat.config); etat.erreurEnregistrement = false;
        if (etat.erreurs.length) { rendre(); return; }
        o.bouton.disabled = true; o.bouton.textContent = L.enCours;
        const res = await enregistrer(o.client, o.siteId, etat.config);
        o.bouton.disabled = false; o.bouton.textContent = L.enregistrer;
        if (!res.ok) { etat.erreurEnregistrement = true; rendre(); return; }
        etat.aConfigurer = !global.NexusCuvesConfig.configurees(etat.config);
        rendre();
        if (o.surChangement) o.surChangement(etat.config);
        if (o.noteOk) { o.noteOk.style.display = 'block'; setTimeout(function () { o.noteOk.style.display = 'none'; }, 3000); }
      });
    }
    return { etat: etat };
  }

  const api = { ORDRE: ORDRE, produitsAffiches: produitsAffiches, idSuivant: idSuivant, ajouterProduit: ajouterProduit, ajouterCuve: ajouterCuve, retirerCuve: retirerCuve, valider: valider, html: html, lireDom: lireDom, enregistrer: enregistrer, monter: monter };
  global.NexusParametresCuves = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
