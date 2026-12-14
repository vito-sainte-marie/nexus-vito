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
  global.NexusCycle = { LIBELLE, RANG, etatSignal, etatRappel, etatCaisse, etatDecision, jourDeStation, traitesDuJour };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusCycle;
})(typeof window !== 'undefined' ? window : globalThis);
