// Cockpit, lot 3b : l'état d'une action, LU sur des colonnes qui existent déjà (fiche docs/conception/cockpit/fiche-lot-3.md ; Guardian 7711862050 et 7712423019).
// Module pur : aucune lecture, aucune écriture, aucune horloge implicite (le jour de la station est un paramètre). Il ne crée aucun état : une colonne vide donne « aucun état ».
//   - signaux de risque (`nexus_risk_signals`) : `statut` / `statut_risque` / `resolu_le` -> Résolu ; `action_declaree_le` -> Converti en action ; `statut_risque = 'en_traitement'` -> Pris en charge.
//     Pas de « Vu » : aucune colonne ne le porte. `sous_surveillance` seul n'est pas un des quatre états : aucune pastille.
//   - rappels : `fait` / `fait_le` -> Résolu.   - écarts de caisse : `commentaire_le` -> Résolu.
//   - décision notée (`journal_decisions`) : une ligne existe -> Pris en charge, jamais Résolu ; l'évolution observée est une mesure, elle ne change pas l'état.
// Rien n'écrit `displayed_at` ni `acknowledged_at` : ils ne sont pas lus ici.
(function (global) {
  'use strict';
  const LIBELLE = { pris: 'Pris en charge', converti: 'Converti en action', resolu: 'Résolu' };
  const RANG = { pris: 1, converti: 2, resolu: 3 };
  const etat = (code, le) => ({ code, libelle: LIBELLE[code], le: le || null });

  function etatSignal(s) {
    if (!s) return null;
    if (s.statut === 'resolu' || s.statut_risque === 'resolu' || s.resolu_le) return etat('resolu', s.resolu_le);
    if (s.action_declaree_le) return etat('converti', s.action_declaree_le);
    if (s.statut_risque === 'en_traitement') return etat('pris', null);
    return null;
  }
  function etatRappel(r) { return r && (r.fait === true || r.fait_le) ? etat('resolu', r.fait_le) : null; }
  function etatCaisse(c) { return c && c.commentaire_le ? etat('resolu', c.commentaire_le) : null; }
  function etatDecision(d) { return d && d.candidate_id ? etat('pris', d.created_at || d.date) : null; }

  // Jour (AAAA-MM-JJ) d'un instant dans le fuseau de la station ; null si l'un des deux manque ou est illisible.
  function jourDeStation(instant, fuseau) {
    if (!instant || !fuseau) return null;
    const t = new Date(instant); if (isNaN(t.getTime())) return null;
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t); } catch (e) { return null; }
  }
  // « Traité aujourd'hui » : exactement les éléments résolus dont l'instant de résolution tombe dans le JOUR DE LA STATION (pas la veille, pas le jour UTC).
  // `jour` ou `fuseau` inconnu : null (rien n'est compté, rien n'est inventé).
  function traitesDuJour(entrees, jour, fuseau) {
    if (!jour || !fuseau) return null;
    const e = entrees || {}, out = [];
    (e.signaux || []).forEach(s => { const et = etatSignal(s); if (et && et.code === 'resolu' && jourDeStation(et.le, fuseau) === jour) out.push({ source: 'risque', id: String(s.id), libelle: s.type_signal ? String(s.type_signal) : 'Signal de risque', sujet: s, le: et.le }); });
    (e.rappels || []).forEach(r => { const et = etatRappel(r); if (et && et.le && jourDeStation(et.le, fuseau) === jour) out.push({ source: 'rappel', id: String(r.id), libelle: r.texte || 'Rappel', sujet: r, le: et.le }); });
    return out.sort((a, b) => String(b.le).localeCompare(String(a.le)) || a.id.localeCompare(b.id));
  }

  // ---- Lot 4a (A5, Guardian 7714151986) : l'état d'une DÉCISION notée, d'après la mesure de son résultat. Rien n'est écrit, rien n'est lu : tout est paramètre.
  // Quatre états : « À réexaminer » (évolution mesurée <= SEUIL_REEXAMEN, le SEUIL_BAISSE du moteur, -30 %), « Favorable » (positive ou nulle), « En observation » (entre les deux),
  // « En attente de mesure » (la décision a une référence mais aucune période comparable n'existe encore, ou l'article n'y figure pas). Une décision sans CA de référence ni période n'est pas
  // mesurable : elle n'est dans aucun état (jamais un état inventé). Le compteur de Suivre est le nombre de décisions « À réexaminer ».
  // Ancienneté (proposition 4a) : une mesure est « ancienne » quand la période qui la porte a fini il y a plus de ANCIENNETE_MESURE_JOURS jours (la fraîcheur que le moteur de tendances
  // exige d'une paire de périodes : NexusPeriodes.FRAICHEUR_MAX_JOURS). Elle est alors dite telle, jamais présentée comme la situation actuelle. Le jour de la station inconnu : pas de jugement.
  const SEUIL_REEXAMEN = -0.30;
  // Recette 15/12 (arbitrage 7734807966, constante mutualisée) : la valeur 21 est écrite à UN SEUL endroit, nexus-periodes.js (FRAICHEUR_MAX_JOURS), lue ici à l'appel et jamais recopiée. Module absent : aucune valeur, donc aucun jugement d'ancienneté.
  const ancienneteMax = () => { const K = global.NexusPeriodes; return K && typeof K.FRAICHEUR_MAX_JOURS === 'number' ? K.FRAICHEUR_MAX_JOURS : null; };
  const ECART_DUREE_MAX = 0.2; // même tolérance que l'ancien bouclage : durée de la période de résultat à 20 % près de la période de référence
  const LIBELLE_MESURE = { reexaminer: 'À réexaminer', favorable: 'Favorable', observation: 'En observation', attente: 'En attente de mesure' };
  const jours = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null; };
  const joursEntre = (debut, fin) => { const a = jours(debut), b = jours(fin); return a === null || b === null ? null : Math.round(b - a) + 1; };
  // decisions : lignes de journal_decisions ; periodes : [{debut, fin, duree}] ; caParCle : { 'debut|fin|categorie|article': CA } ; aujourdhui : AAAA-MM-JJ du jour de la station.
  function mesurerDecisions(decisions, periodes, caParCle, aujourdhui, seuil) {
    const limite = seuil != null ? seuil : SEUIL_REEXAMEN;
    const ps = (periodes || []).slice().sort((a, b) => String(a.debut).localeCompare(String(b.debut)));
    const out = [];
    (decisions || []).forEach(d => {
      if (!d || d.ca_reference == null || !d.periode_reference_fin || !d.periode_reference_debut) return;
      const dureeRef = joursEntre(d.periode_reference_debut, d.periode_reference_fin);
      const p = dureeRef === null ? null : ps.find(x => String(x.debut) > String(d.periode_reference_fin) && Math.max(x.duree, dureeRef) > 0 && Math.abs(x.duree - dureeRef) / Math.max(x.duree, dureeRef) <= ECART_DUREE_MAX);
      const caApres = p ? (caParCle || {})[`${p.debut}|${p.fin}|${d.categorie || ''}|${d.article}`] : undefined;
      if (!p || caApres == null || !(Number(d.ca_reference) > 0)) { out.push({ decision: d, etat: 'attente', periodeResultat: null, caApres: null, evolution: null, ancienne: false }); return; }
      const evolution = (caApres - d.ca_reference) / d.ca_reference;
      const age = aujourdhui ? (jours(aujourdhui) - jours(p.fin)) : null;
      out.push({ decision: d, etat: evolution <= limite ? 'reexaminer' : evolution >= 0 ? 'favorable' : 'observation', periodeResultat: p, caApres, evolution, ancienne: age !== null && ancienneteMax() !== null && age > ancienneteMax() });
    });
    return out;
  }
  // Identifiants de candidat dont une décision attend encore sa mesure : l'article reste écarté tant que c'est vrai, et seulement tant que c'est vrai.
  const estAReexaminer = (m) => !!m && m.etat === 'reexaminer';
  const candidatsEnAttente = (mesures) => new Set((mesures || []).filter(m => m.etat === 'attente').map(m => m.decision.candidate_id));
  const ddmm = (iso) => String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7);
  const phraseMesure = (m) => m && m.periodeResultat ? `Mesurée sur la période du ${ddmm(m.periodeResultat.debut)} au ${ddmm(m.periodeResultat.fin)}${m.ancienne ? ' (mesure ancienne : à vérifier sur la période actuelle)' : ''}.` : 'Pas encore de période comparable.';
  global.NexusCycle = { estAReexaminer, mesurerDecisions, candidatsEnAttente, phraseMesure, LIBELLE_MESURE, SEUIL_REEXAMEN, get ANCIENNETE_MESURE_JOURS() { return ancienneteMax(); }, LIBELLE, RANG, etatSignal, etatRappel, etatCaisse, etatDecision, jourDeStation, traitesDuJour };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusCycle;
})(typeof window !== 'undefined' ? window : globalThis);
