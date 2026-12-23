// nexus-dates-courtes-rapprochements.js : suggestions de rapprochement dans le relevé Dates courtes et traitement par la gestion
// (fiche docs/conception/dates-courtes-rapprochements-fiche.md, lots P et G ; décisions de Guardian 7997357806, 7997696152, 7998185160).
// Module d'ADAPTATION : fonctions pures, aucun accès au DOM, aucun client Supabase créé ici. Les noms de la table et des fonctions du lot M
// (migration écrite par l'agent des données) sont réunis dans RPC et TABLE ci-dessous, et nulle part ailleurs : si le lot M les nomme autrement,
// on ne corrige que ces constantes et la forme des arguments (argsProposer, argsConfirmer, argsRefuser).
// Les règles de suggestion (préfixe fabricant, seuil, limite de 5) sont celles du SERVEUR (controle_catalogue_identifier, une seule voix) :
// ce module ne calcule aucune suggestion ; il décide seulement QUAND demander et quoi faire de la réponse.
// Les textes sont dans LEXIQUE, rédigés pour être relus par Guardian (liste rendue dans le corps de la PR).
(function (global) {
  'use strict';

  // À AJUSTER sur le lot M dès que ses noms exacts sont connus (fiche, section 5).
  const RPC = {
    proposer: 'dates_courtes_proposer_rapprochement',
    confirmer: 'dates_courtes_confirmer_rapprochement',
    refuser: 'dates_courtes_refuser_rapprochement',
  };
  const TABLE = 'dates_courtes_rapprochements';
  const COLONNES = 'id,releve_id,ean_releve,ean_propose,libelle_propose,prefixe_commun,propose_le,statut';
  const OP_FILE = 'rapprochement';          // opération de la file locale du relevé (derrière le relevé, jamais devant)
  const MOTIF_MIN = 3, MOTIF_MAX = 500;     // décision de Guardian 7997696152
  const SUGGESTIONS_MAX = 5;                // limite posée par le serveur, reprise ici seulement pour l'affichage
  const ESSAIS_MAX = 3;                     // une proposition qui échoue sans code lisible est abandonnée au 3e essai, jamais bloquante

  const LEXIQUE = {
    employe: {
      etiquette: 'C’est peut-être…',
      proposee: 'Article proposé',
      changer: 'Changer',
      titreBoite: 'Est-ce l’un de ces articles ?',
      aideBoite: 'Votre relevé est enregistré tel quel. Un responsable décidera du rapprochement.',
      aucun: 'Aucun de ces articles',
      fermer: 'Fermer',
      autres: function (n) { return 'Voir les ' + n + ' autres'; },
    },
    gestion: {
      titre: 'Rapprochements proposés',
      vide: 'Aucun rapprochement proposé sur cette tournée.',
      aide: 'Un employé a relevé un code inconnu du catalogue et pense à un autre article. Confirmer rattache ce code à l’article pour toute la station.',
      codeReleve: 'Code relevé',
      articlePropose: 'Article proposé',
      relu: 'Relu dans le catalogue',
      nonRelu: 'Libellé non relu : vérifiez l’article avant de confirmer.',
      ecart: 'Le libellé relu diffère de celui que l’employé a vu.',
      confirmer: 'Confirmer le rapprochement',
      refuser: 'Refuser',
      motifLibelle: 'Motif du refus (3 à 500 caractères)',
      confirmerRefus: 'Confirmer le refus',
      annuler: 'Annuler',
      refusSansMotif: 'Écrivez un motif d’au moins 3 caractères pour refuser.',
      motifTrop: 'Le motif ne doit pas dépasser 500 caractères.',
      confirme: 'Rapprochement confirmé.',
      refuse: 'Refus enregistré.',
      erreurChargement: 'Les rapprochements n’ont pas pu être lus. Vos relevés ne sont pas touchés.',
      reessayer: 'Réessayer',
      generique: 'L’opération n’a pas abouti. Rien n’a été perdu, vous pouvez recommencer.',
      // Réponses du lot M (#722) rendues EN DONNÉES : confirme / refuse, ou deja_confirme / deja_refuse (rejeu ou décision d'un autre).
      parStatut: {
        confirme: 'Rapprochement confirmé.',
        refuse: 'Refus enregistré.',
        deja_confirme: 'Ce rapprochement est déjà confirmé.',
        deja_refuse: 'Ce rapprochement est déjà refusé.',
      },
      parCode: {
        deja_confirme: 'Ce rapprochement est déjà confirmé.',
        deja_refuse: 'Ce rapprochement est déjà refusé.',
        deja_traite: 'Ce rapprochement a déjà été traité.',
        releve_annule: 'Le relevé a été annulé : il n’y a plus rien à rapprocher.',
        deja_rattache: 'Ce code est déjà rattaché à un article.',
        deja_rattache_autrement: 'Ce code est déjà rattaché à un autre article. Vérifiez le rattachement avant de décider.',
        introuvable: 'Cette proposition n’existe plus.',
        droit_refuse: 'Votre accès ne permet pas de décider de ce rapprochement.',
        motif_requis: 'Écrivez un motif d’au moins 3 caractères pour refuser.',
      },
    },
  };

  // ---------- Côté relevé ----------

  // Forme exigée pour interroger le catalogue : GTIN-14 en 0 (EAN-13, UPC-A ramené à 14 chiffres), hors EAN-8 (six zéros de tête).
  // Le serveur reste seul juge du préfixe et du seuil (un UPC en 0000… ne donne rien, fiche section 4).
  function formeEan(g14) {
    const g = String(g14 == null ? '' : g14);
    return /^0\d{13}$/.test(g) && !/^000000/.test(g);
  }
  // Quand demander : la recherche du code a rendu 0 ligne, le code a la forme EAN, aucun refus de droit déjà vu dans la session.
  function peutSuggerer(o) {
    o = o || {};
    if (o.droitRefuse === true) return false;
    if (o.lignes !== 0) return false;
    return formeEan(o.g14);
  }
  // Issue d'un appel de NexusControleCatalogue.chercherProduits. Un refus de droit se fige pour la session ; toute autre erreur est muette.
  function issueRecherche(res) {
    if (res && res.ok) return { suggestions: suggestionsDe(res), figer: false };
    return { suggestions: [], figer: !!(res && res.code === 'droit_refuse') };
  }
  function suggestionsDe(res) {
    const l = res && Array.isArray(res.suggestions) ? res.suggestions : [];
    return l.filter(function (s) { return s && s.ean && s.libelle; }).slice(0, SUGGESTIONS_MAX);
  }
  function treize(code) { const d = String(code == null ? '' : code).replace(/\D/g, ''); return d.length > 13 ? d.slice(-13) : d; }
  // Nombre de chiffres de tête communs, sur la forme à 13 chiffres. Valeur INDICATIVE transmise avec la proposition : le serveur la contrôle (7 à 13).
  function prefixeCommun(a, b) {
    const x = treize(a), y = treize(b);
    let n = 0;
    while (n < x.length && n < y.length && x[n] === y[n]) n++;
    return n;
  }
  // Élément de la file locale, posé DERRIÈRE le relevé. cleReleve est la clé d'idempotence du relevé, identique à celle envoyée à l'enregistrement.
  function elementFile(o) {
    return {
      cle: o.cle, op: OP_FILE, etat: 'attente', libelle: '', date: '', qte: null, raison: '', essais: 0,
      donnees: {
        tournee_id: o.tournee, cle_releve: o.cleReleve, ean_propose: o.proposition.ean,
        libelle_propose: String(o.proposition.libelle || '').slice(0, 200), prefixe: prefixeCommun(o.eanReleve, o.proposition.ean),
      },
    };
  }
  function argsProposer(item) {
    const d = item.donnees || {};
    return { p_cle_releve: d.cle_releve, p_ean_propose: d.ean_propose, p_libelle: d.libelle_propose, p_prefixe: d.prefixe };
  }
  function codeErreur(err) {
    const m = /^([a-z_]+)\s*:\s*([\s\S]*)$/.exec((err && err.message) || '');
    return m ? { code: m[1], texte: m[2] } : null;
  }
  // Que faire d'une proposition dont l'envoi a échoué. 'garder' seulement si la connexion manque (non_authentifie, ou erreur sans code lisible
  // sous le plafond d'essais) ; tout refus du serveur est retiré SANS message : le relevé est déjà enregistré, la proposition est facultative.
  function issueEnvoi(err, essais) {
    const c = codeErreur(err);
    if (c) return c.code === 'non_authentifie' ? 'garder' : 'retirer';
    return (essais || 0) + 1 >= ESSAIS_MAX ? 'retirer' : 'garder';
  }
  function estRapprochement(item) { return !!item && item.op === OP_FILE; }

  // ---------- Côté gestion ----------

  function motifValide(m) {
    const t = String(m == null ? '' : m).replace(/\s+/g, ' ').trim();
    if (t.length < MOTIF_MIN) return { ok: false, code: 'motif_requis', texte: LEXIQUE.gestion.refusSansMotif };
    if (t.length > MOTIF_MAX) return { ok: false, code: 'motif_trop_long', texte: LEXIQUE.gestion.motifTrop };
    return { ok: true, motif: t };
  }
  // Lecture d'une réponse réussie du serveur : { ok, sortie, texte }. confirme et refuse sont des décisions prises ici ; deja_* sont des décisions
  // déjà posées (la proposition sort de la liste, sans second appel). Un statut inconnu n'est jamais pris pour un succès.
  function issueDecision(data) {
    const st = data && data.statut, t = LEXIQUE.gestion.parStatut;
    if (st === 'confirme' || st === 'refuse') return { ok: true, sortie: true, texte: t[st] };
    if (st === 'deja_confirme' || st === 'deja_refuse') return { ok: false, sortie: true, texte: t[st] };
    return { ok: false, sortie: false, texte: LEXIQUE.gestion.generique };
  }
  // Erreurs après lesquelles la proposition n'a plus d'objet (elle sort) ; deja_rattache_autrement laisse la ligne en attente, donc elle reste.
  const ERREURS_QUI_FERMENT = ['releve_annule', 'introuvable', 'deja_rattache'];
  function erreurFerme(err) { const c = codeErreur(err); return !!c && ERREURS_QUI_FERMENT.indexOf(c.code) >= 0; }
  function argsConfirmer(id) { return { p_id: id }; }
  function argsRefuser(id, motif) { return { p_id: id, p_motif: motif }; }
  function messageErreur(err) {
    const c = codeErreur(err);
    if (c && LEXIQUE.gestion.parCode[c.code]) return LEXIQUE.gestion.parCode[c.code];
    return LEXIQUE.gestion.generique;
  }
  // Propositions à montrer pour une tournée : en attente, sur un relevé de cette tournée encore actif, dont le code n'est pas déjà rattaché.
  // releveIds : ids des relevés actifs de la tournée ; rattaches : codes (ean) ayant un rattachement actif. Tout ce qui sort ici reste décidé par le serveur.
  function propositionsPourTournee(props, releveIds, rattaches) {
    const ids = new Set(releveIds || []), rat = new Set(rattaches || []);
    return (Array.isArray(props) ? props : []).filter(function (p) {
      return p && p.statut === 'propose' && ids.has(p.releve_id) && !rat.has(p.ean_releve);
    });
  }
  // Compare le libellé que l'employé a vu au libellé relu par le serveur (même clé ean) ; aucun score, égalité de texte normalisé seulement.
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function relecture(proposition, resultat) {
    if (!resultat || !resultat.ok) return { etat: 'non_relu' };
    const a = (resultat.articles || []).filter(function (x) { return x.ean === proposition.ean_propose; })[0];
    if (!a) return { etat: 'non_relu' };
    return { etat: norm(a.libelle) === norm(proposition.libelle_propose) ? 'identique' : 'ecart', libelle: a.libelle };
  }

  global.NexusDatesCourtesRapprochements = {
    RPC: RPC, TABLE: TABLE, COLONNES: COLONNES, OP_FILE: OP_FILE, MOTIF_MIN: MOTIF_MIN, MOTIF_MAX: MOTIF_MAX, SUGGESTIONS_MAX: SUGGESTIONS_MAX, ESSAIS_MAX: ESSAIS_MAX, LEXIQUE: LEXIQUE,
    formeEan: formeEan, peutSuggerer: peutSuggerer, issueRecherche: issueRecherche, suggestionsDe: suggestionsDe, prefixeCommun: prefixeCommun,
    elementFile: elementFile, argsProposer: argsProposer, issueEnvoi: issueEnvoi, estRapprochement: estRapprochement, codeErreur: codeErreur,
    motifValide: motifValide, issueDecision: issueDecision, erreurFerme: erreurFerme, argsConfirmer: argsConfirmer, argsRefuser: argsRefuser, messageErreur: messageErreur,
    propositionsPourTournee: propositionsPourTournee, relecture: relecture,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusDatesCourtesRapprochements;
})(typeof window !== 'undefined' ? window : globalThis);
