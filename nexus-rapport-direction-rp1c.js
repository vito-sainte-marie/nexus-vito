// ------------------------------------------------------------
// NEXUS — Rapport de direction, RP-1c : conclusion, pistes, plan d'actions, projection (fiche rapport-direction-fiche-rp1c.md,
// arbitrages de Guardian sur #409, 7671381495).
//
// Module PUR : aucun accès au DOM, au réseau ni à l'horloge. Il ne calcule rien et n'écrit aucune phrase : il CLASSE des champs que
// les moteurs ont déjà produits et que l'écran du Brief affiche (brief.synthese, lectureDirecteur, decisions, risquesQualifies, vue des
// objectifs). Chaque ligne sortie porte son champ source (`source`), et la liste complète est rendue dans `provenance`.
//   - Horizons du plan : ceux du moteur (quandAgir pour les décisions, urgence pour les risques). Aucune échéance inventée.
//   - Aucune phrase n'est écrite deux fois : une phrase déjà retenue est écartée des blocs suivants.
//   - Sans droit de lecture des objectifs (ou sans objectif posé, fuseau indéterminé, lecture en échec) : ni projection ni potentiel,
//     et aucune mention.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const H1 = 'Aujourd\'hui et sous 48 heures', H2 = 'Cette semaine', H3 = 'Dès que possible';
  const HORIZONS = [H1, H2, H3];
  // quandAgir (Brief) -> rubrique. Les mots sont ceux du moteur ; on ne regroupe que les deux premiers.
  const HORIZON_DE_QUAND = { 'Aujourd\'hui': H1, 'Dans les 48 heures': H1, 'Cette semaine': H2, 'Dès que possible': H3 };
  // urgence d'un risque (NexusRisques.classifierUrgence) -> rubrique.
  const HORIZON_DE_URGENCE = { immediate: H1, moyenne: H2, faible: H3 };

  const PHRASE_AUCUNE_DECISION = 'Rien ne nécessite une décision du dirigeant sur cette période.'; // phrase de l'écran quand brief.decisions est vide
  const norm = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().toLowerCase();

  // opts : { brief, objectifs (NexusBriefObjectifs.texteDuBloc ou null), t (texte -> texte propre au PDF),
  //          nomMoteur (clé -> nom public), genereLe }
  function construire(opts) {
    const o = opts || {};
    const brief = o.brief || {};
    const T = typeof o.t === 'function' ? o.t : (x) => x;
    const nomMoteur = typeof o.nomMoteur === 'function' ? o.nomMoteur : (x) => x;
    const provenance = [];
    const deja = new Set();
    // Phrases déjà imprimées plus haut dans le rapport (Situation opérationnelle) : jamais réimprimées ici.
    (Array.isArray(o.dejaImprimees) ? o.dejaImprimees : []).forEach((t) => { const k = norm(t); if (k) deja.add(k); });
    // Retient une phrase : propre, non vide, jamais déjà imprimée. Retourne le texte à imprimer, ou null.
    function retenir(texte, source) {
      const propre = T(texte);
      if (propre === null || propre === undefined) return null;
      const s = String(propre).trim();
      if (!s) return null;
      const k = norm(s);
      if (deja.has(k)) return null;
      deja.add(k);
      provenance.push({ texte: s, source });
      return s;
    }

    // ---- Conclusion : le verdict et la lecture du directeur, tels que le Brief les écrit.
    const conclusion = [];
    const verdict = retenir(brief.synthese, 'brief.synthese');
    if (verdict) conclusion.push({ texte: verdict, source: 'brief.synthese' });
    const lecture = retenir(brief.lectureDirecteur, 'brief.lectureDirecteur');
    if (lecture) conclusion.push({ texte: lecture, source: 'brief.lectureDirecteur' });

    const decisions = Array.isArray(brief.decisions) ? brief.decisions : [];
    const risques = Array.isArray(brief.risquesQualifies) ? brief.risquesQualifies : [];

    // ---- Plan d'actions : classé par horizon. Le texte de l'action est celui de la décision (ceQueJeRecommande).
    const plan = HORIZONS.map((h) => ({ horizon: h, actions: [], risques: [] }));
    const rubrique = (h) => plan.find((x) => x.horizon === h);
    decisions.forEach((p, i) => {
      const h = HORIZON_DE_QUAND[p && p.quandAgir];
      const texte = h ? retenir(p.ceQueJeRecommande, 'brief.decisions[' + i + '].ceQueJeRecommande') : null;
      if (texte) rubrique(h).actions.push({ texte, source: 'brief.decisions[' + i + '].ceQueJeRecommande', moteur: nomMoteur(p.moteur) || null });
    });
    const sansMesure = [];
    risques.forEach((r, i) => {
      if (!r || r.statut === 'resolu') return;
      const base = 'brief.risquesQualifies[' + i + ']';
      const [entete, ...reste] = String(r.phrase || '').split('\n');
      const sansMesureRecente = r.statut === 'non_evalue' || r.nonActualise === true;
      if (!sansMesureRecente && !HORIZON_DE_URGENCE[r.urgence]) {
        provenance.push({ texte: '', source: base + ' : écarté, urgence absente' }); // visible au contrôle, jamais imprimé
        return;
      }
      const item = {
        entete: retenir(entete, base + '.phrase'),
        motif: retenir(reste.join(' '), base + '.phrase'),
        action: r.actionRecommandee ? retenir(r.actionRecommandee, base + '.actionRecommandee') : null,
        statut: r.labelStatut || null,
      };
      if (!item.entete && !item.motif && !item.action) return;
      if (sansMesureRecente) { sansMesure.push(item); return; }
      const h = HORIZON_DE_URGENCE[r.urgence];
      if (h) rubrique(h).risques.push(item);
    });

    // ---- Pistes : ce que le moteur observe et pourquoi cela compte (jamais l'action, déjà dans le plan).
    const pistes = [];
    decisions.forEach((p, i) => {
      if (!p) return;
      const base = 'brief.decisions[' + i + ']';
      const piste = {
        moteur: nomMoteur(p.moteur) || null,
        observe: retenir(p.ceQueJObserve, base + '.ceQueJObserve'),
        compte: retenir(p.pourquoiCelaCompte, base + '.pourquoiCelaCompte'),
        // La réserve par défaut de l'écran (« Aucune réserve identifiée ») n'est pas imprimée : elle n'apprend rien.
        manque: p.limites ? retenir(p.ceQuiManquePourConfirmer, base + '.ceQuiManquePourConfirmer') : null,
        confiance: p.niveauDeConfiance || null,
      };
      if (piste.observe || piste.compte || piste.manque) pistes.push(piste);
    });

    // ---- Projection et potentiel : seulement avec un objectif lisible (NexusBriefObjectifs.texteDuBloc).
    let projection = null;
    const ob = o.objectifs;
    if (ob && ob.lisible && Array.isArray(ob.lignes) && ob.lignes.length) {
      const lignes = ob.lignes.map((c) => {
        const base = 'objectifs.cartes[' + c.id + ']';
        const valeur = retenir(c.valeur, base + '.realise, cible, phrase.trajectoire');
        const prevision = retenir(c.prevision, base + '.projection, phrase.projection');
        return { titre: c.titre, valeur, prevision, aFiabiliser: !!c.aFiabiliser, source: base };
      }).filter((l) => l.valeur || l.prevision);
      if (lignes.length) {
        projection = { annee: ob.annee, lignes };
        const pt = ob.potentiel && ob.potentiel.texte ? retenir(ob.potentiel.texte, 'objectifs.potentiel') : null;
        if (pt) projection.potentiel = { texte: pt, source: 'objectifs.potentiel' };
      }
    }

    let aucuneDecision = null;
    if (!decisions.length) { aucuneDecision = PHRASE_AUCUNE_DECISION; provenance.push({ texte: aucuneDecision, source: 'brief.decisions (vide) : phrase de l\'écran' }); }
    // Sans objectif lisible mais avec un potentiel estimé : le potentiel seul, avec sa réserve (l'écran l'affiche aussi).
    let potentielSeul = null;
    if (!projection && ob && ob.potentiel && ob.potentiel.present) {
      const pt = retenir(ob.potentiel.texte, 'objectifs.potentiel');
      if (pt) potentielSeul = { texte: pt, source: 'objectifs.potentiel' };
    }
    const vide = !conclusion.length && !pistes.length;
    return { aucuneDecision, conclusion, pistes, plan, sansMesure, projection, potentielSeul, vide, genereLe: o.genereLe || '', provenance, HORIZONS };
  }

  global.NexusRapportDirectionRp1c = { construire, HORIZONS, HORIZON_DE_QUAND, HORIZON_DE_URGENCE };
})(typeof window !== 'undefined' ? window : globalThis);
