// Section « Territoire » de Paramètres station (MULTISITE lot A, sur le lot T : station_config.territoire).
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 2. Même gabarit que nexus-parametres-station-cuves.js :
// ce module porte tout de la section (lecture, rendu, enregistrement) ; la page ne fait que le monter.
//
// Règles :
//   - liste fermée (lexique, identique à la contrainte de la base) : une valeur hors liste n'est jamais écrite ;
//   - aucun repli : une lecture en échec n'est pas un territoire « non choisi » (message d'erreur, aucun formulaire) ;
//   - premier choix (territoire non choisi) : un seul geste ; CHANGER un territoire déjà choisi : deux temps (confirmer, ou garder l'actuel),
//     parce qu'il modifie des règles ;
//   - l'écriture ne cite que la colonne territoire (et updated_at) : chaque réglage garde son écrivain ;
//   - une erreur d'écriture n'est jamais présentée comme un succès ; l'état affiché est toujours celui relu de la base après une écriture réussie ;
//   - sans droit d'écriture, la section se lit sans bouton.
(function (global) {
  'use strict';
  const V = function () { return global.NexusVocabTerritoire; };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const valeursPermises = function (o) { return Object.keys((o && o.valeurs) || V().valeurs); };
  const libelle = function (v, o) { const l = (o && o.valeurs) || V().valeurs; return l[v] || ''; };

  // Valeur lue : minuscules, espaces de bord retirés ; hors liste = refusée (null), jamais devinée.
  function normaliser(t, permises) { const s = typeof t === 'string' ? t.trim().toLowerCase() : ''; return s && permises.indexOf(s) !== -1 ? s : null; }

  // etat : { lu (valeur enregistrée ou null), choix (valeur sélectionnée ou null), confirmation (bool), ro, enCours, erreur, valeurs? }
  function html(etat) {
    const L = V(), o = etat;
    const permises = valeursPermises(o);
    let h = '<div class="section-label">' + esc(L.titre) + '</div>';
    if (etat.illisible) return h + '<div class="note" role="alert" style="color:var(--amber)">' + esc(L.illisible) + '</div>';
    if (etat.confirmation && etat.lu && etat.choix && etat.choix !== etat.lu) {
      return h + '<div class="tr-title">' + esc(L.changement.titre) + '</div>'
        + '<div class="note">' + esc(L.changement.corps(libelle(etat.lu, o), libelle(etat.choix, o))) + '</div>'
        + '<div class="note">' + esc(L.changement.prevention) + '</div>'
        + (etat.erreur ? '<div class="note" role="alert" style="color:var(--amber)">' + esc(L.erreurEcriture) + '</div>' : '')
        + '<button type="button" class="btn btn-primary" data-act="confirmer"' + (etat.enCours ? ' disabled' : '') + '>' + esc(etat.enCours ? L.enCours : L.changement.confirmer) + '</button>'
        + '<button type="button" class="btn btn-secondary" data-act="garder"' + (etat.enCours ? ' disabled' : '') + '>' + esc(L.changement.garder(libelle(etat.lu, o))) + '</button>';
    }
    h += '<div class="tr-title">' + esc(L.question) + '</div>';
    if (!etat.lu) h += '<div class="note" role="status"><strong>' + esc(L.nonChoisi.badge) + '</strong> ' + esc(L.nonChoisi.motif) + '</div>';
    if (etat.reussi && !etat.erreur) h += '<div class="note" role="status">' + esc(L.enregistre) + '</div>';
    if (etat.erreur) h += '<div class="note" role="alert" style="color:var(--amber)">' + esc(L.erreurEcriture) + '</div>';
    if (etat.ro) {
      h += etat.lu ? '<div class="note">' + esc(libelle(etat.lu, o)) + '</div>' : '';
      return h + '<div class="note">' + esc(L.explication) + '</div><div class="note">' + esc(L.lectureSeule) + '</div>';
    }
    h += '<div class="role-chip-row" role="group" aria-label="' + esc(L.question) + '">'
      + permises.map(function (v) { return '<button type="button" class="role-chip' + (etat.choix === v ? ' actif' : '') + '" data-act="choisir" data-valeur="' + esc(v) + '" aria-pressed="' + (etat.choix === v) + '">' + esc(libelle(v, o)) + '</button>'; }).join('')
      + '</div><div class="note">' + esc(L.explication) + '</div>';
    // Aucun bouton d'écriture tant que la valeur n'a pas changé.
    if (etat.choix && etat.choix !== etat.lu) {
      const suivi = etat.lu ? 'verifier' : 'enregistrer';   // un changement passe d'abord par la confirmation ; un premier choix s'enregistre d'un geste
      h += '<button type="button" class="btn btn-primary" data-act="' + suivi + '"' + (etat.enCours ? ' disabled' : '') + '>' + esc(etat.enCours ? L.enCours : L.enregistrer) + '</button>';
    }
    return h;
  }

  async function lire(client, siteId, permises) {
    try {
      const r = await client.from('station_config').select('territoire').eq('site', siteId).maybeSingle();
      if (!r || r.error) return { ok: false };
      const brut = r.data ? r.data.territoire : null;
      if (brut !== null && brut !== undefined && normaliser(brut, permises) === null) return { ok: false };   // valeur hors liste : on ne la devine pas
      return { ok: true, lu: normaliser(brut, permises) };
    } catch (e) { return { ok: false }; }
  }
  // Écriture : la colonne territoire seule. Rend { ok }.
  async function ecrire(client, siteId, valeur, permises) {
    if (permises.indexOf(valeur) === -1) return { ok: false };
    try {
      const r = await client.from('station_config').upsert({ site: siteId, territoire: valeur, updated_at: new Date().toISOString() }, { onConflict: 'site' });
      if (r && r.error) { console.error('Enregistrement territoire:', r.error); return { ok: false }; }
      return { ok: true };
    } catch (e) { console.error('Enregistrement territoire:', e); return { ok: false }; }
  }

  // o : { zone, client, siteId, droitEcriture, valeurs? (liste fermée, défaut = lexique) }
  async function monter(o) {
    const L = V(), zone = o.zone, permises = valeursPermises(o);
    const etat = { lu: null, choix: null, confirmation: false, reussi: false, ro: !o.droitEcriture, enCours: false, erreur: false, illisible: false, valeurs: o.valeurs };
    const rendre = function () { zone.innerHTML = html(etat); };
    zone.innerHTML = '<div class="section-label">' + esc(L.titre) + '</div><div class="note">…</div>';
    const l0 = await lire(o.client, o.siteId, permises);
    if (!l0.ok) { etat.illisible = true; rendre(); return { etat: etat }; }
    etat.lu = l0.lu; etat.choix = l0.lu; rendre();
    const sauver = async function () {
      if (etat.enCours || etat.ro || !etat.choix) return;
      etat.enCours = true; etat.erreur = false; etat.reussi = false; rendre();
      const w = await ecrire(o.client, o.siteId, etat.choix, permises);
      if (!w.ok) { etat.enCours = false; etat.erreur = true; rendre(); return; }
      const rel = await lire(o.client, o.siteId, permises);   // l'état affiché est celui de la base, pas celui qu'on croit avoir écrit
      etat.enCours = false; etat.confirmation = false;
      if (!rel.ok || rel.lu !== etat.choix) { etat.erreur = true; etat.choix = rel.ok ? rel.lu : etat.lu; if (rel.ok) etat.lu = rel.lu; rendre(); return; }
      etat.lu = rel.lu; etat.reussi = true; rendre();
    };
    zone.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b || etat.ro) return;
      const act = b.getAttribute('data-act');
      if (act === 'choisir') { const v = b.getAttribute('data-valeur'); if (permises.indexOf(v) !== -1) { etat.choix = v; etat.erreur = false; rendre(); } }
      else if (act === 'verifier') { if (etat.lu && etat.choix && etat.choix !== etat.lu) { etat.confirmation = true; etat.erreur = false; rendre(); } }
      else if (act === 'garder') { etat.choix = etat.lu; etat.confirmation = false; etat.erreur = false; rendre(); }
      else if (act === 'confirmer') { if (etat.confirmation) sauver(); }
      else if (act === 'enregistrer') { if (!etat.lu) sauver(); }
    });
    return { etat: etat, sauver: sauver };
  }

  const api = { normaliser: normaliser, html: html, lire: lire, ecrire: ecrire, monter: monter };
  global.NexusParametresTerritoire = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
