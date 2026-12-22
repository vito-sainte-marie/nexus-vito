// Section « Enseigne » de Paramètres station (MULTISITE lot E : station_config.enseigne). Même gabarit que nexus-parametres-station-cuves.js :
// ce module porte tout de la section (lecture, rendu, enregistrement) ; la page ne fait que le monter. Tout le texte vient de nexus-vocabulaire-enseigne.js.
//
// Règles :
//   - liste fermée (le lexique, identique au CHECK de la colonne) plus « Aucune enseigne » (null) : une valeur hors liste n'est jamais écrite ;
//   - choisir est local : rien n'est écrit avant « Enregistrer l'enseigne » ; aucun bouton d'écriture tant que la valeur n'a pas changé ;
//   - l'écriture ne cite que enseigne (et site, updated_at) : chaque réglage garde son écrivain ;
//   - aucun repli : une lecture en échec n'est pas « aucune enseigne » (message, aucun formulaire) ;
//   - une erreur d'écriture n'est jamais un succès, et ce qui est affiché après une écriture est ce que la base a retenu (relecture) ;
//   - sans droit d'écriture, la section se lit sans bouton ; l'aperçu ne montre que la photo réelle de l'enseigne choisie.
(function (global) {
  'use strict';
  const V = function () { return global.NexusVocabEnseigne; };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const cles = function (o) { return Object.keys((o && o.enseignes) || V().enseignes); };
  const liste = function (o) { return (o && o.enseignes) || V().enseignes; };

  // '' = aucune enseigne ; une clé de la liste ; null = valeur illisible (hors liste).
  function normaliser(v, permises) {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'string' ? v.trim().toLowerCase() : null;
    if (s === '') return '';
    return s !== null && permises.indexOf(s) !== -1 ? s : null;
  }

  // etat : { lu, choix, ro, enCours, erreur, reussi, illisible, nuit, enseignes? }
  function html(etat) {
    const L = V(), E = liste(etat), permises = Object.keys(E);
    let h = '<div class="section-label">' + esc(L.titre) + '</div>';
    if (etat.illisible) return h + '<div class="note" role="alert" style="color:var(--amber)">' + esc(L.illisible) + '</div>';
    h += '<div class="tr-title">' + esc(L.question) + '</div>';
    if (etat.lu === '' ) h += '<div class="note" role="status">' + esc(L.videDit) + '</div>';
    if (etat.reussi && !etat.erreur) h += '<div class="note" role="status">' + esc(L.enregistre) + '</div>';
    if (etat.erreur) h += '<div class="note" role="alert" style="color:var(--amber)">' + esc(L.erreurEcriture) + '</div>';
    const actif = etat.ro ? etat.lu : etat.choix;
    if (etat.ro) {
      h += '<div class="note">' + esc(actif ? E[actif].libelle : L.aucune) + '</div>';
    } else {
      h += '<div class="role-chip-row" role="group" aria-label="' + esc(L.question) + '" style="flex-wrap:wrap">'
        + permises.map(function (k) { return '<button type="button" class="role-chip' + (actif === k ? ' actif' : '') + '" data-act="choisir" data-valeur="' + esc(k) + '" aria-pressed="' + (actif === k) + '">' + esc(E[k].libelle) + '</button>'; }).join('')
        + '<button type="button" class="role-chip' + (actif === '' ? ' actif' : '') + '" data-act="choisir" data-valeur="" aria-pressed="' + (actif === '') + '">' + esc(L.aucune) + '</button></div>';
    }
    if (actif) {
      const src = E[actif].photo + (etat.nuit ? '-nuit' : '') + '-800.webp';
      h += '<div class="tr-title">' + esc(L.apercuTitre(E[actif].libelle)) + '</div><div class="note">' + esc(L.apercuNote) + '</div>'
        + '<img src="' + esc(src) + '" alt="' + esc(L.apercuTitre(E[actif].libelle)) + '" width="800" height="400" loading="lazy" style="max-width:100%;height:auto;border-radius:12px" onerror="this.remove()">'
        + '<div class="note">' + esc(L.bandeauNote) + '</div>';
    }
    if (etat.ro) return h + '<div class="note">' + esc(L.lectureSeule) + '</div>';
    if (etat.choix !== etat.lu) {
      h += '<button type="button" class="btn btn-primary" data-act="enregistrer"' + (etat.enCours ? ' disabled' : '') + '>' + esc(etat.enCours ? L.enCours : (etat.erreur ? L.reessayer : L.enregistrer)) + '</button>';
    }
    return h;
  }

  async function lire(client, siteId, permises) {
    try {
      const r = await client.from('station_config').select('enseigne').eq('site', siteId).maybeSingle();
      if (!r || r.error) return { ok: false };
      const v = normaliser(r.data ? r.data.enseigne : null, permises);
      return v === null ? { ok: false } : { ok: true, lu: v };   // valeur hors liste : on ne la devine pas
    } catch (e) { return { ok: false }; }
  }
  // Écriture : la colonne enseigne seule ('' devient null : aucune enseigne). Rend { ok }.
  async function ecrire(client, siteId, choix, permises) {
    if (choix !== '' && permises.indexOf(choix) === -1) return { ok: false };
    try {
      const r = await client.from('station_config').upsert({ site: siteId, enseigne: choix === '' ? null : choix, updated_at: new Date().toISOString() }, { onConflict: 'site' });
      if (r && r.error) { console.error('enseigne non enregistrée :', r.error); return { ok: false }; }
      return { ok: true };
    } catch (e) { console.error('enseigne non enregistrée :', e); return { ok: false }; }
  }

  // o : { zone, client, siteId, droitEcriture, enseignes? (liste fermée, défaut = lexique), themeNuit? (fonction) }
  async function monter(o) {
    const L = V(), zone = o.zone, permises = cles(o);
    const nuit = function () { try { return o.themeNuit ? !!o.themeNuit() : global.document.documentElement.getAttribute('data-theme') !== 'jour'; } catch (e) { return true; } };
    const etat = { lu: null, choix: null, ro: !o.droitEcriture, enCours: false, erreur: false, reussi: false, illisible: false, nuit: nuit(), enseignes: o.enseignes };
    const rendre = function () { etat.nuit = nuit(); zone.innerHTML = html(etat); };
    zone.innerHTML = '<div class="section-label">' + esc(L.titre) + '</div><div class="note">…</div>';
    const l0 = await lire(o.client, o.siteId, permises);
    if (!l0.ok) { etat.illisible = true; rendre(); return { etat: etat }; }
    etat.lu = l0.lu; etat.choix = l0.lu; rendre();
    const sauver = async function () {
      if (etat.enCours || etat.ro || etat.choix === etat.lu || etat.choix === null) return;
      etat.enCours = true; etat.erreur = false; etat.reussi = false; rendre();
      const w = await ecrire(o.client, o.siteId, etat.choix, permises);
      if (!w.ok) { etat.enCours = false; etat.erreur = true; rendre(); return; }
      const rel = await lire(o.client, o.siteId, permises);   // ce qui est affiché est ce que la base a retenu
      etat.enCours = false;
      if (!rel.ok || rel.lu !== etat.choix) { etat.erreur = true; if (rel.ok) { etat.lu = rel.lu; etat.choix = rel.lu; } rendre(); return; }
      etat.lu = rel.lu; etat.reussi = true;
      if (global.NexusStationConfig && global.NexusStationConfig.invalider) global.NexusStationConfig.invalider(o.siteId);
      rendre();
    };
    zone.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b || etat.ro || etat.illisible || etat.enCours) return;
      const act = b.getAttribute('data-act');
      if (act === 'choisir') { const v = b.getAttribute('data-valeur'); if (v === '' || permises.indexOf(v) !== -1) { etat.choix = v; etat.erreur = false; etat.reussi = false; rendre(); } }
      else if (act === 'enregistrer') sauver();
    });
    return { etat: etat, sauver: sauver };
  }

  const api = { normaliser: normaliser, html: html, lire: lire, ecrire: ecrire, monter: monter };
  global.NexusParametresEnseigne = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
