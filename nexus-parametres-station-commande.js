// Section « Commande carburant » de Paramètres station (MULTISITE, lot C).
//
// Ce module porte TOUT de la section : rendu, validation, enregistrement. La page ne fait que le monter
// (NexusParametresCommande.monter({...})).
//
// Règles :
//   - le défaut de colonne ne vaut pas confirmation : tant que la clé `confirmee_le` est absente, la section dit « à confirmer »
//     et la commande carburant ne recommande rien (nexus-carburant-commande-donnees-core.js lit la même clé) ;
//   - l'écriture ne cite que la colonne carburant_commande_config ; la configuration est relue juste avant d'écrire et
//     fusionnée : les autres clés (maximum camion, jours de commande, marges…) ne sont jamais écrasées ;
//   - enregistrer pose `confirmee_le`, puis relit la colonne : jamais « confirmé » sans relecture ;
//   - une erreur d'écriture ou de relecture n'est jamais montrée comme un succès ;
//   - droit d'écrire : sans lui, la section se lit sans bouton.
(function (global) {
  'use strict';

  const V = function () { return global.NexusVocabCommande; };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const copie = function (o) { return JSON.parse(JSON.stringify(o || {})); };

  // Confirmée = la clé existe et porte une date lisible. Une clé vide, nulle ou illisible ne confirme rien.
  function confirmee(config) {
    const v = config && config.confirmee_le;
    return typeof v === 'string' && v.trim() !== '' && Number.isFinite(Date.parse(v));
  }

  // Les valeurs affichées : celles de la configuration, sans rien inventer. La réserve normale retombe sur l'ancienne clé
  // `stock_securite_jours` (celle du défaut de colonne) ; la réserve de fin de mois n'a pas d'équivalent : elle reste vide.
  function valeursDe(config) {
    const c = config || {};
    const normal = c.stock_securite_jours_normal != null ? c.stock_securite_jours_normal : c.stock_securite_jours;
    return {
      heure: typeof c.cutoff_heure === 'string' ? c.cutoff_heure : '',
      jours: Array.isArray(c.jours_livraison_iso) ? c.jours_livraison_iso.slice() : [],
      minimum: c.minimum_camion_litres != null ? c.minimum_camion_litres : '',
      compartiments: Array.isArray(c.compartiments_disponibles_litres) ? c.compartiments_disponibles_litres.join(', ') : '',
      reserveNormale: normal != null ? normal : '',
      reserveFinMois: c.stock_securite_jours_fin_mois != null ? c.stock_securite_jours_fin_mois : ''
    };
  }

  // Valide des valeurs saisies (chaînes) : rend { erreurs: [champ], config: valeurs typées } (config absente si erreur).
  function valider(saisie) {
    const erreurs = [];
    const heure = String(saisie.heure === undefined || saisie.heure === null ? '' : saisie.heure).trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) erreurs.push('heure');
    const jours = Array.from(new Set((saisie.jours || []).map(Number))).filter(function (n) { return Number.isInteger(n) && n >= 1 && n <= 7; }).sort(function (a, b) { return a - b; });
    if (!jours.length) erreurs.push('jours');
    const entier = function (t) { const s = String(t === undefined || t === null ? '' : t).trim(); return /^\d+$/.test(s) ? parseInt(s, 10) : NaN; };
    const minimum = entier(saisie.minimum);
    if (!(minimum > 0)) erreurs.push('minimum');
    const morceaux = String(saisie.compartiments === undefined || saisie.compartiments === null ? '' : saisie.compartiments).split(/[\s,;]+/).filter(function (t) { return t !== ''; });
    const compartiments = morceaux.map(entier);
    if (!compartiments.length || compartiments.some(function (n) { return !(n > 0); })) erreurs.push('compartiments');
    const normale = entier(saisie.reserveNormale), finMois = entier(saisie.reserveFinMois);
    if (!(normale >= 1 && normale <= 30)) erreurs.push('reserveNormale');
    if (!(finMois >= 1 && finMois <= 30)) erreurs.push('reserveFinMois');
    if (erreurs.length) return { erreurs: erreurs };
    return { erreurs: [], config: { cutoff_heure: heure, jours_livraison_iso: jours, minimum_camion_litres: minimum, compartiments_disponibles_litres: compartiments, stock_securite_jours_normal: normale, stock_securite_jours_fin_mois: finMois } };
  }

  // Fusionne les cinq réglages dans la configuration LUE : toute autre clé est conservée, `confirmee_le` est posée.
  function fusionner(existante, reglages, maintenantISO) {
    return Object.assign({}, existante || {}, reglages, { confirmee_le: maintenantISO });
  }

  function champ(id, libelle, contenu, erreur, message) {
    return '<div class="row"><label for="' + id + '">' + esc(libelle) + '</label>' + contenu + '</div>'
      + (erreur ? '<div class="note cuves-erreur" role="alert">' + esc(message) + '</div>' : '');
  }

  // Le HTML de la section pour un état donné. Fonction pure : testée sans navigateur.
  function html(etat) {
    const L = V().parametres, J = V().jours;
    const v = etat.valeurs || valeursDe(etat.config);
    const err = function (c) { return (etat.erreurs || []).indexOf(c) !== -1; };
    let h = '<div class="note">' + esc(L.note) + '</div>'
      + '<div class="' + (etat.confirmee ? 'commande-confirmee' : 'commande-a-confirmer') + '" role="status"><div class="tr-title">' + esc(L.question) + '</div>'
      + '<div class="note">' + esc(etat.confirmee ? L.confirmee : L.aConfirmer) + '</div></div>';
    if (etat.erreurEnregistrement) h += '<div class="note cuves-erreur" role="alert">' + esc(etat.erreurEnregistrement === 'relecture' ? L.erreurRelecture : L.erreurEnregistrement) + '</div>';
    if (etat.ro) {
      h += '<div class="row"><label>' + esc(L.heureLimite) + '</label><div class="cuve-lecture">' + esc(v.heure) + '</div></div>'
        + '<div class="row"><label>' + esc(L.joursLivraison) + '</label><div class="cuve-lecture">' + esc(v.jours.map(function (n) { return J[n]; }).join(', ')) + '</div></div>'
        + '<div class="row"><label>' + esc(L.minimumCamion) + '</label><div class="cuve-lecture">' + esc(v.minimum) + '</div></div>'
        + '<div class="row"><label>' + esc(L.compartiments) + '</label><div class="cuve-lecture">' + esc(v.compartiments) + '</div></div>'
        + '<div class="row"><label>' + esc(L.reserveNormale) + '</label><div class="cuve-lecture">' + esc(v.reserveNormale) + '</div></div>'
        + '<div class="row"><label>' + esc(L.reserveFinMois) + '</label><div class="cuve-lecture">' + esc(v.reserveFinMois) + '</div></div>'
        + '<div class="note">' + esc(L.lectureSeule) + '</div>';
      return h;
    }
    h += champ('cmd_heure', L.heureLimite, '<input type="time" id="cmd_heure" value="' + esc(v.heure) + '" aria-invalid="' + (err('heure') ? 'true' : 'false') + '">', err('heure'), L.erreurs.heure);
    h += '<div class="row"><label>' + esc(L.joursLivraison) + '</label><div class="commande-jours">'
      + [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<label class="commande-jour"><input type="checkbox" id="cmd_jour_' + n + '" data-jour="' + n + '"' + (v.jours.indexOf(n) !== -1 ? ' checked' : '') + '> ' + esc(J[n]) + '</label>'; }).join('')
      + '</div></div>' + (err('jours') ? '<div class="note cuves-erreur" role="alert">' + esc(L.erreurs.jours) + '</div>' : '');
    h += champ('cmd_minimum', L.minimumCamion, '<input type="number" inputmode="numeric" min="0" step="100" id="cmd_minimum" value="' + esc(v.minimum) + '" aria-invalid="' + (err('minimum') ? 'true' : 'false') + '">', err('minimum'), L.erreurs.minimum);
    h += champ('cmd_compartiments', L.compartiments, '<input type="text" inputmode="numeric" id="cmd_compartiments" value="' + esc(v.compartiments) + '" autocomplete="off" aria-invalid="' + (err('compartiments') ? 'true' : 'false') + '">', err('compartiments'), L.erreurs.compartiments);
    h += champ('cmd_reserve_normale', L.reserveNormale, '<input type="number" inputmode="numeric" min="1" max="30" step="1" id="cmd_reserve_normale" value="' + esc(v.reserveNormale) + '" aria-invalid="' + (err('reserveNormale') ? 'true' : 'false') + '">', err('reserveNormale'), L.erreurs.reserveNormale);
    h += champ('cmd_reserve_fin_mois', L.reserveFinMois, '<input type="number" inputmode="numeric" min="1" max="30" step="1" id="cmd_reserve_fin_mois" value="' + esc(v.reserveFinMois) + '" aria-invalid="' + (err('reserveFinMois') ? 'true' : 'false') + '">', err('reserveFinMois'), L.erreurs.reserveFinMois);
    return h;
  }

  // Lit les champs du formulaire (chaînes brutes, validées ensuite).
  function lireDom(zone) {
    const val = function (sel) { const e = zone.querySelector(sel); return e ? e.value : ''; };
    const jours = [];
    for (let n = 1; n <= 7; n++) { const e = zone.querySelector('#cmd_jour_' + n); if (e && e.checked) jours.push(n); }
    return { heure: val('#cmd_heure'), jours: jours, minimum: val('#cmd_minimum'), compartiments: val('#cmd_compartiments'), reserveNormale: val('#cmd_reserve_normale'), reserveFinMois: val('#cmd_reserve_fin_mois') };
  }

  async function lire(client, siteId) {
    try {
      const r = await (global.NexusStationConfig
        ? global.NexusStationConfig.colonne(client, siteId, 'carburant_commande_config')
        : client.from('station_config').select('carburant_commande_config').eq('site', siteId).maybeSingle());
      if (r && r.error) { console.error('Lecture carburant_commande_config:', r.error); return { erreur: true }; }
      const brut = r && r.data ? r.data.carburant_commande_config : null;
      return { erreur: false, config: brut && typeof brut === 'object' && !Array.isArray(brut) ? brut : null };
    } catch (e) { console.error('Lecture carburant_commande_config:', e); return { erreur: true }; }
  }

  // Écriture : seule la colonne carburant_commande_config, fusionnée dans la valeur relue juste avant.
  // Rend { ok:true, config } (relu) ou { ok:false, motif: 'ecriture' | 'relecture' }.
  async function enregistrer(client, siteId, reglages, maintenantISO) {
    const avant = await lire(client, siteId);
    if (avant.erreur) return { ok: false, motif: 'ecriture' };
    const fusion = fusionner(avant.config, reglages, maintenantISO);
    try {
      const r = await client.from('station_config').upsert({ site: siteId, carburant_commande_config: fusion, updated_at: maintenantISO }, { onConflict: 'site' });
      if (r && r.error) { console.error('Enregistrement carburant_commande_config:', r.error); return { ok: false, motif: 'ecriture' }; }
    } catch (e) { console.error('Enregistrement carburant_commande_config:', e); return { ok: false, motif: 'ecriture' }; }
    const apres = await lire(client, siteId);
    if (apres.erreur || !apres.config || !confirmee(apres.config)) return { ok: false, motif: 'relecture' };
    return { ok: true, config: apres.config };
  }

  // Monte la section dans `zone`. `o.client`, `o.siteId`, `o.droitEcriture`, `o.bouton`, `o.noteOk`, `o.maintenant` (option : () => ISO).
  async function monter(o) {
    const zone = o.zone, L = V().parametres;
    const etat = { config: {}, valeurs: null, confirmee: false, ro: !o.droitEcriture, erreurs: [], erreurEnregistrement: false };
    const rendre = function () {
      zone.innerHTML = html(etat);
      if (o.bouton) o.bouton.style.display = etat.ro ? 'none' : '';
    };
    zone.innerHTML = '<div class="note">' + esc(L.chargement) + '</div>';
    const r = await lire(o.client, o.siteId);
    if (r.erreur) { zone.innerHTML = '<div class="note cuves-erreur" role="alert">' + esc(V().lectureImpossible.motif) + '</div>'; if (o.bouton) o.bouton.style.display = 'none'; return { etat: etat }; }
    etat.config = copie(r.config);
    etat.confirmee = confirmee(r.config);
    rendre();
    if (o.bouton) {
      o.bouton.addEventListener('click', async function () {
        if (etat.ro) return;
        const saisie = lireDom(zone);
        const v = valider(saisie);
        etat.erreurEnregistrement = false;
        if (v.erreurs.length) { etat.erreurs = v.erreurs; etat.valeurs = saisie; etat.valeurs.jours = saisie.jours; rendre(); return; }
        etat.erreurs = [];
        o.bouton.disabled = true; o.bouton.textContent = L.enCours;
        const maintenant = (o.maintenant ? o.maintenant() : new Date().toISOString());
        const res = await enregistrer(o.client, o.siteId, v.config, maintenant);
        o.bouton.disabled = false; o.bouton.textContent = L.enregistrer;
        if (!res.ok) { etat.erreurEnregistrement = res.motif; etat.valeurs = saisie; rendre(); return; }
        etat.config = copie(res.config); etat.valeurs = null; etat.confirmee = confirmee(res.config);
        rendre();
        if (o.noteOk) { o.noteOk.style.display = 'block'; setTimeout(function () { o.noteOk.style.display = 'none'; }, 3000); }
      });
    }
    return { etat: etat };
  }

  const api = { confirmee: confirmee, valeursDe: valeursDe, valider: valider, fusionner: fusionner, html: html, lireDom: lireDom, lire: lire, enregistrer: enregistrer, monter: monter };
  global.NexusParametresCommande = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
