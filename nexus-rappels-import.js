// NEXUS — page Paramètres > Rappels sur la table `rappels` (décision du gérant du 13/12/2026, lot 3).
// Fonctions pures : aucune lecture, aucune écriture, aucune horloge implicite (le jour est un paramètre, au format AAAA-MM-JJ).
//
// 1. Importation unique des rappels manuels qui vivaient dans le localStorage de l'appareil
//    (clé nexus_rappels_manuels : {titre, date, heure, frequence}). La table ne sait ni répéter ni dater à l'heure :
//    un rappel récurrent devient UN rappel ponctuel, à sa prochaine échéance (annoncé à l'écran).
// 2. Prochaine passation de commande fournisseurs, lue dans la table.
(function (global) {
  'use strict';

  const TEXTE_PASSATION = 'Passation de commande fournisseurs';
  const FREQUENCES = ['une_fois', 'journalier', 'hebdomadaire', 'mensuel', 'annuel'];
  const LIBELLE_FREQUENCE = { journalier: 'tous les jours', hebdomadaire: 'toutes les semaines', mensuel: 'tous les mois', annuel: 'tous les ans' };

  const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
  function parse(iso) { const m = ISO.exec(String(iso || '')); return m ? { a: +m[1], m: +m[2], j: +m[3] } : null; }
  function iso(a, m, j) { return a + '-' + String(m).padStart(2, '0') + '-' + String(j).padStart(2, '0'); }
  function dernierJour(a, m) { return new Date(Date.UTC(a, m, 0)).getUTCDate(); }   // m de 1 à 12
  function jourSemaine(p) { return new Date(Date.UTC(p.a, p.m - 1, p.j)).getUTCDay(); }
  function ajouter(p, n) { const d = new Date(Date.UTC(p.a, p.m - 1, p.j + n)); return { a: d.getUTCFullYear(), m: d.getUTCMonth() + 1, j: d.getUTCDate() }; }

  // Prochaine échéance (>= jour) d'un rappel qui commence à `debut`. null si débutant invalide ou si
  // un rappel « une fois » est déjà passé.
  function prochaineEcheance(frequence, debut, jour) {
    const d = parse(debut), t = parse(jour);
    if (!d || !t) return null;
    if (iso(d.a, d.m, d.j) >= iso(t.a, t.m, t.j)) return iso(d.a, d.m, d.j);   // pas encore commencé (ou commence aujourd'hui)
    switch (frequence) {
      case 'journalier': return iso(t.a, t.m, t.j);
      case 'hebdomadaire': { const ecart = (jourSemaine(d) - jourSemaine(t) + 7) % 7; const r = ajouter(t, ecart); return iso(r.a, r.m, r.j); }
      case 'mensuel': {
        let a = t.a, m = t.m;
        for (let i = 0; i < 2; i++) {
          const j = Math.min(d.j, dernierJour(a, m));   // le 31 d'un mois court tombe le dernier jour
          if (iso(a, m, j) >= iso(t.a, t.m, t.j)) return iso(a, m, j);
          m += 1; if (m > 12) { m = 1; a += 1; }
        }
        return null;
      }
      case 'annuel': {
        for (let a = t.a; a <= t.a + 1; a++) {
          const j = Math.min(d.j, dernierJour(a, d.m));   // le 29 février d'une année non bissextile tombe le 28
          if (iso(a, d.m, j) >= iso(t.a, t.m, t.j)) return iso(a, d.m, j);
        }
        return null;
      }
      default: return null;   // une_fois (ou valeur inconnue) déjà passé
    }
  }

  // manuels : contenu du localStorage ; existants : lignes de la table [{texte, date_echeance}] ; jour : AAAA-MM-JJ.
  // Rend { aCreer: [{texte, date_echeance, recurrent, frequence}], dejaPresents, passes, invalides }.
  function planImportRappels(manuels, existants, jour) {
    const plan = { aCreer: [], dejaPresents: 0, passes: 0, invalides: 0 };
    if (!Array.isArray(manuels)) return plan;
    const vus = new Set((existants || []).map(function (e) { return (e.texte || '') + '|' + (e.date_echeance || ''); }));
    manuels.forEach(function (r) {
      const texte = r && typeof r.titre === 'string' ? r.titre.trim() : '';
      if (!texte || !parse(r.date)) { plan.invalides++; return; }
      const frequence = FREQUENCES.indexOf(r.frequence) >= 0 ? r.frequence : 'une_fois';
      const echeance = prochaineEcheance(frequence, r.date, jour);
      if (!echeance) { plan.passes++; return; }
      const cle = texte + '|' + echeance;
      if (vus.has(cle)) { plan.dejaPresents++; return; }
      vus.add(cle);
      plan.aCreer.push({ texte: texte, date_echeance: echeance, recurrent: frequence !== 'une_fois', frequence: frequence });
    });
    return plan;
  }

  // Lit la valeur brute du localStorage sans jamais lever : [] si vide ou illisible.
  function lireManuels(brut) {
    try { const v = JSON.parse(brut || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }

  // Prochaine passation : première ligne non faite, à la date >= jour. null si aucune date n'est enregistrée.
  function prochainePassation(lignes, jour) {
    const l = (lignes || []).filter(function (r) { return r.texte === TEXTE_PASSATION && r.fait !== true && r.date_echeance && r.date_echeance >= jour; })
      .sort(function (a, b) { return a.date_echeance < b.date_echeance ? -1 : 1; });
    return l[0] || null;
  }
  function passationsAVenir(lignes, jour) {
    return (lignes || []).filter(function (r) { return r.texte === TEXTE_PASSATION && r.date_echeance && r.date_echeance >= jour; })
      .sort(function (a, b) { return a.date_echeance < b.date_echeance ? -1 : 1; });
  }
  function joursEntre(jour, cible) {
    const a = parse(jour), b = parse(cible);
    return Math.round((Date.UTC(b.a, b.m - 1, b.j) - Date.UTC(a.a, a.m - 1, a.j)) / 86400000);
  }

  const API = { TEXTE_PASSATION, LIBELLE_FREQUENCE, prochaineEcheance, planImportRappels, lireManuels, prochainePassation, passationsAVenir, joursEntre };
  global.NexusRappelsImport = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
