// DIR-1 : « Le Brief ne modifie pas le diagnostic ». Fiche : docs/conception/dir1-brief-lecture-seule-fiche.md (sections 4 et 5).
// Moteur du bandeau des signaux et de la mise à jour manuelle. Fonctions pures, horloge et fuseau INJECTÉS : aucune ne lit l'heure de l'appareil
// ni la base. Le Brief affiche ce que ce module décide ; il ne recalcule rien (Article 11).
//
// Règles (fiche, section 4) :
//  - le bandeau ne donne que la date et l'heure de la dernière observation enregistrée, jamais un verdict « à jour » ;
//  - « Ancien » se juge PAR CARTE : plus d'un jour de station, compté dans le fuseau du site (jamais l'heure de l'appareil, jamais l'UTC) ;
//  - « Signaux mis à jour le … » n'est annoncé que si l'appel a réussi ET que le Brief a relu des observations enregistrées, non vides,
//    sans erreur, dont la dernière est postérieure au début du clic ;
//  - un seul appel à la fois : un double clic ne fait qu'un appel.
(function (global) {
  'use strict';

  // Écart d'horloge toléré entre l'appareil (début du clic) et la base (horodatage de l'observation).
  const MARGE_HORLOGE_MS = 120000;

  const TEXTES = {
    aucun: "Aucun signal enregistré pour cette station pour l'instant.",
    illisible: "Les signaux enregistrés n'ont pas pu être lus. Le Brief n'en affiche aucun plutôt que d'en recalculer.",
    employe: 'Seul un manager ou le gérant peut mettre à jour les signaux.',
    enCours: 'Mise à jour en cours…',
    echecAppel: "La mise à jour n'a pas abouti.",
    echecRelecture: "La mise à jour n'a pas pu être confirmée : les signaux enregistrés n'ont pas été relus. Réessayez.",
    boutonMaj: 'Mettre à jour les signaux',
    boutonReessayer: 'Réessayer',
    sansDate: 'Dernière observation enregistrée : date non lisible.',
  };

  function enDate(x) {
    if (x === null || x === undefined || x === '') return null;
    const d = x instanceof Date ? x : new Date(x);
    return isNaN(d.getTime()) ? null : d;
  }
  function parties(instant, fuseau) {
    const d = enDate(instant);
    if (!d || !fuseau) return null;
    try {
      return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(d).reduce((a, p) => { a[p.type] = p.value; return a; }, {});
    } catch (e) { return null; } // fuseau inconnu : indéterminé, jamais une valeur devinée
  }
  // « 28/12 à 06 h 10 »
  function formaterDateHeure(instant, fuseau) {
    const p = parties(instant, fuseau);
    return p ? `${p.day}/${p.month} à ${p.hour} h ${p.minute}` : null;
  }
  // « 21/12 »
  function formaterJour(instant, fuseau) {
    const p = parties(instant, fuseau);
    return p ? `${p.day}/${p.month}` : null;
  }
  function derniereObservation(signaux) {
    let max = null;
    (signaux || []).forEach(s => {
      const d = enDate(s && s.derniere_detection_le);
      if (d && (!max || d.getTime() > max.getTime())) max = d;
    });
    return max;
  }
  function numeroDeJour(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null;
  }
  // Ancien : plus d'un jour de station entre le jour de la dernière observation DE CE SIGNAL et aujourd'hui, dans le fuseau du site.
  // true / false, ou null quand le fuseau (ou la date) est illisible : aucun verdict.
  // ctx : { maintenant: Date, fuseau, jourDansFuseau(instant, fuseau) -> 'AAAA-MM-JJ' | null } (jourDansFuseau = nexusJourDansFuseau de nexus-auth.js)
  function estAncien(signal, ctx) {
    const c = ctx || {};
    const obs = enDate(signal && signal.derniere_detection_le);
    if (!obs || !c.fuseau || typeof c.jourDansFuseau !== 'function') return null;
    const a = numeroDeJour(c.jourDansFuseau(obs, c.fuseau));
    const b = numeroDeJour(c.jourDansFuseau(c.maintenant, c.fuseau));
    if (a === null || b === null) return null;
    return (b - a) > 1;
  }

  // Décrit le bandeau. entree : { lectureOk, signaux (tous les signaux lus), affiches (signaux montrés en cartes), maintenant, fuseau,
  // jourDansFuseau, peutMettreAJour }
  // Rend { type: 'illisible'|'aucun'|'presents', niveau: 'ok'|'att'|'rouge', texte, note, bouton: null|'maj'|'reessayer', anciens: [cle_signal] }
  function decrireBandeau(entree) {
    const e = entree || {};
    if (!e.lectureOk) return { type: 'illisible', niveau: 'rouge', texte: TEXTES.illisible, note: null, bouton: 'reessayer', anciens: [] };
    const signaux = e.signaux || [];
    if (!signaux.length) {
      return { type: 'aucun', niveau: 'att', texte: TEXTES.aucun, note: e.peutMettreAJour ? null : TEXTES.employe, bouton: e.peutMettreAJour ? 'maj' : null, anciens: [] };
    }
    const anciens = (e.affiches || []).filter(s => estAncien(s, e) === true).map(s => s.cle_signal);
    const quand = formaterDateHeure(derniereObservation(signaux), e.fuseau);
    const base = quand ? `Dernière observation enregistrée le ${quand}.` : TEXTES.sansDate;
    if (!anciens.length) {
      return { type: 'presents', niveau: 'ok', texte: base + ' Ouvrir le Brief ne modifie pas les signaux.', note: null, bouton: null, anciens };
    }
    return {
      type: 'presents', niveau: 'att', texte: base + ' Au moins un signal est ancien : voir sa carte.',
      note: e.peutMettreAJour ? null : TEXTES.employe, bouton: e.peutMettreAJour ? 'maj' : null, anciens,
    };
  }

  // Marque d'une carte : { ancien, derniere, phrase }. Rend null si la date est illisible.
  function decrireCarte(signal, ctx) {
    const c = ctx || {};
    const quand = formaterDateHeure(signal && signal.derniere_detection_le, c.fuseau);
    const jour = formaterJour(signal && signal.derniere_detection_le, c.fuseau);
    const ancien = estAncien(signal, c) === true;
    return {
      ancien,
      derniere: quand ? `Dernière observation enregistrée le ${quand}` : null,
      phrase: ancien && jour ? `Pas observé depuis le ${jour}.` : null,
    };
  }

  // Mise à jour manuelle : un seul appel à la fois, succès annoncé seulement après relecture réussie et postérieure.
  // opts : { appel(), relire(), signauxAvant() -> signaux affichés avant le clic, maintenant() -> Date, fuseau, margeMs? }
  // Rend { declencher(), enCours() }. declencher() rend toujours une promesse { issue, texte, signaux? } ;
  // issue : 'succes' | 'echec_appel' | 'echec_relecture'.
  function creerMiseAJour(opts) {
    const o = opts || {};
    const marge = typeof o.margeMs === 'number' ? o.margeMs : MARGE_HORLOGE_MS;
    let vol = null;
    async function executer() {
      const debut = enDate(o.maintenant());
      const avant = derniereObservation(typeof o.signauxAvant === 'function' ? o.signauxAvant() : []);
      try { await o.appel(); }
      catch (e) { return { issue: 'echec_appel', texte: TEXTES.echecAppel, avant }; } // la relecture n'est pas tentée
      let lus;
      try { lus = await o.relire(); }
      catch (e) { return { issue: 'echec_relecture', texte: TEXTES.echecRelecture, raison: 'erreur', avant }; }
      if (!Array.isArray(lus) || !lus.length) return { issue: 'echec_relecture', texte: TEXTES.echecRelecture, raison: 'vide', avant };
      const apres = derniereObservation(lus);
      const posterieure = apres && debut && apres.getTime() >= debut.getTime() - marge && (!avant || apres.getTime() > avant.getTime());
      if (!posterieure) return { issue: 'echec_relecture', texte: TEXTES.echecRelecture, raison: 'pas_posterieure', avant };
      const quand = formaterDateHeure(apres, o.fuseau);
      return { issue: 'succes', texte: quand ? `Signaux mis à jour le ${quand}.` : 'Signaux mis à jour.', signaux: lus, avant };
    }
    return {
      enCours() { return vol !== null; },
      declencher() {
        if (vol) return vol; // double clic : le même appel, jamais un deuxième
        vol = executer().then(r => { vol = null; return r; }, e => { vol = null; throw e; });
        return vol;
      },
    };
  }

  function echapper(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // Rendu du bandeau. phase : null | { type: 'encours' } | { type: 'succes'|'echec_appel'|'echec_relecture', texte, avant }
  // etat : sortie de decrireBandeau. Le texte de la phase remplace celui de l'état ; en phase d'échec la dernière observation connue est rappelée.
  function rendreBandeauHtml(etat, phase, ctx) {
    const c = ctx || {};
    let niveau = etat.niveau, texte = etat.texte, note = etat.note, bouton = etat.bouton, occupe = false;
    if (phase && phase.type === 'encours') { occupe = true; bouton = 'maj'; }
    else if (phase && phase.type === 'succes') { niveau = 'ok'; texte = phase.texte; note = null; bouton = null; }
    else if (phase && (phase.type === 'echec_appel' || phase.type === 'echec_relecture')) {
      niveau = 'rouge'; note = null;
      if (phase.type === 'echec_appel') {
        const q = formaterDateHeure(phase.avant, c.fuseau);
        texte = phase.texte + (q ? ` La dernière observation enregistrée date du ${q}.` : '');
        bouton = 'maj';
      } else { texte = phase.texte; bouton = 'reessayer'; }
      if (!c.peutMettreAJour && bouton === 'maj') bouton = null;
    }
    let btn = '';
    if (occupe) btn = `<button type="button" class="signaux-btn" data-signaux-action="maj" disabled aria-busy="true">${echapper(TEXTES.enCours)}</button>`;
    else if (bouton === 'maj') btn = `<button type="button" class="signaux-btn" data-signaux-action="maj">${echapper(TEXTES.boutonMaj)}</button>`;
    else if (bouton === 'reessayer') btn = `<button type="button" class="signaux-btn" data-signaux-action="reessayer">${echapper(TEXTES.boutonReessayer)}</button>`;
    return `<div class="signaux-bandeau" data-niveau="${echapper(niveau)}" data-type="${echapper(etat.type)}" role="status" aria-live="polite">`
      + `<span class="signaux-texte">${echapper(texte)}</span>${btn}</div>`
      + (note ? `<p class="signaux-note">${echapper(note)}</p>` : '');
  }

  // Marque HTML d'une carte de risque : date de dernière observation, et pastille + phrase si Ancien.
  function rendreMarqueCarteHtml(carte) {
    if (!carte) return '';
    const date = carte.derniere ? `<span class="signaux-obs">${echapper(carte.derniere)}.</span>` : '';
    const anc = carte.ancien ? `<span class="signaux-ancien">Ancien</span>${carte.phrase ? `<span class="signaux-ancien-txt">${echapper(carte.phrase)}</span>` : ''}` : '';
    return date + anc;
  }

  global.NexusBriefSignauxEtat = {
    MARGE_HORLOGE_MS, TEXTES, formaterDateHeure, formaterJour, derniereObservation, estAncien,
    decrireBandeau, decrireCarte, creerMiseAJour, rendreBandeauHtml, rendreMarqueCarteHtml,
  };
})(typeof window !== 'undefined' ? window : globalThis);
