// ------------------------------------------------------------
// NEXUS — Moteur des objectifs et du potentiel (lot E du Brief v4, fiche #392 § 16 ; décisions du gérant 04/12/2026).
//
// Module pur : aucun accès au DOM, au réseau ni à l'horloge (les dates arrivent en paramètre, au format AAAA-MM-JJ, jour de la station).
// Il ne recalcule aucune grandeur : le réalisé vient des voix existantes (Tempo, résultat officiel, audits de caisse) et arrive déjà mesuré.
//
// Règles tenues ici, chacune prouvée par test et par mutant :
//  1. Répartition par la saisonnalité réelle, jamais cible annuelle / 12. Mois, trimestres et année se réconcilient exactement
//     (plus grands restes, en plus petite unité entière). Sans une année de recul, la réponse est « pas assez de recul ».
//  2. Trajectoire à la date : même saisonnalité, pas une droite. Reste à réaliser = cible − réalisé.
//  3. Projection « atteint / pas atteint à ce rythme » seulement à partir de la moitié de la période et avec assez de jours mesurés,
//     sur les jours d'ouverture restants. Une donnée absente n'est jamais une vente à zéro. Sinon : « trop tôt pour dire ».
//  4. Historique des révisions : objectif initial, nouvelle cible, date d'effet, auteur, motif ; une cible revue à la baisse
//     est distinguée d'une meilleure performance.
//  5. Potentiel : jamais d'addition de natures différentes ; un même gain (même article ou même cause) compté une seule fois
//     même s'il est vu par deux moteurs ; potentiel estimé toujours séparé du gain réalisé.
//  6. Proposition de NEXUS : marquée comme telle tant qu'un humain ne l'a pas validée.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const MOIS_MINIMUM_RECUL = 12;
  const JOURS_MESURES_MINIMUM = 10;

  // ---------- dates ----------
  function analyserJour(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const a = +m[1], mo = +m[2], j = +m[3];
    const d = new Date(Date.UTC(a, mo - 1, j));
    if (d.getUTCFullYear() !== a || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== j) return null;
    return { annee: a, mois: mo, jour: j, t: d.getTime() };
  }
  function joursEntre(debut, fin) { // inclusif
    const a = analyserJour(debut), b = analyserJour(fin);
    if (!a || !b || b.t < a.t) return 0;
    return Math.round((b.t - a.t) / 86400000) + 1;
  }
  function joursDuMois(annee, mois) { return new Date(Date.UTC(annee, mois, 0)).getUTCDate(); }
  const pad = (n) => (n < 10 ? '0' : '') + n;

  // ---------- 1. répartition par la saisonnalité ----------
  // historique : [{ mois: 1..12, valeur: nombre >= 0 }] (une ligne par mois civil observé ; plusieurs années du même mois : moyenne).
  // cible : nombre (unité entière de la grandeur) ; decimales : 0 pour des litres, 2 pour des euros.
  // options (facultatif, Lot S1) : { entiers: true, fixes: { mois: entier } } rend la répartition exacte en entiers par repartirEntiers, avec mois ajustés conservés.
  function repartirParSaisonnalite(historique, cible, decimales, options) {
    const dec = decimales == null ? 0 : decimales;
    const facteur = Math.pow(10, dec);
    if (typeof cible !== 'number' || !isFinite(cible) || cible < 0) return { etat: 'cible_invalide' };
    const somme = new Array(13).fill(0), nb = new Array(13).fill(0);
    (historique || []).forEach((h) => {
      if (!h || !(h.mois >= 1 && h.mois <= 12) || typeof h.valeur !== 'number' || !isFinite(h.valeur) || h.valeur < 0) return;
      somme[h.mois] += h.valeur; nb[h.mois] += 1;
    });
    const manquants = [];
    for (let m = 1; m <= 12; m++) if (!nb[m]) manquants.push(m);
    if (manquants.length > 12 - MOIS_MINIMUM_RECUL) {
      return { etat: 'pas_assez_de_recul', mois_manquants: manquants, message: 'Pas assez de recul : il faut au moins un exemplaire de chacun des douze mois pour répartir la cible selon la saison.' };
    }
    const moyenne = []; let total = 0;
    for (let m = 1; m <= 12; m++) { moyenne[m] = nb[m] ? somme[m] / nb[m] : 0; total += moyenne[m]; }
    if (!(total > 0)) return { etat: 'pas_assez_de_recul', mois_manquants: [], message: 'Pas assez de recul : l\'historique est à zéro, la saison ne peut pas être lue.' };
    if (options && options.entiers) {
      const poidsE = []; for (let m = 1; m <= 12; m++) poidsE.push(nb[m] ? Math.round(somme[m] / nb[m]) : 0);
      if (!Number.isSafeInteger(cible) || !poidsE.every(Number.isSafeInteger)) return { etat: 'cible_invalide' };
      return repartirEntiers(poidsE, cible, options.fixes);
    }
    const cibleUnites = Math.round(cible * facteur);
    const brut = [], base = []; let attribue = 0;
    for (let m = 1; m <= 12; m++) { brut[m] = cibleUnites * moyenne[m] / total; base[m] = Math.floor(brut[m]); attribue += base[m]; }
    let reste = cibleUnites - attribue;
    const ordre = []; for (let m = 1; m <= 12; m++) ordre.push(m);
    ordre.sort((a, b) => (brut[b] - base[b]) - (brut[a] - base[a]) || a - b);
    for (let i = 0; i < reste; i++) base[ordre[i]] += 1;
    const mois = []; for (let m = 1; m <= 12; m++) mois.push({ mois: m, cible: base[m] / facteur, part: moyenne[m] / total });
    const trimestres = [1, 2, 3, 4].map((q) => ({ trimestre: q, cible: (base[3 * q - 2] + base[3 * q - 1] + base[3 * q]) / facteur }));
    const annee = base.slice(1).reduce((s, v) => s + v, 0) / facteur;
    return { etat: 'ok', mois, trimestres, annee, source: 'saisonnalite_reelle' };
  }

  // Répartition en entiers exacts (Lot S1, Guardian 7439757031). UNE seule règle de répartition dans NEXUS : plus grands restes,
  // poids = saison lue sur le mois. Mois « fixés » (ajustés à la main) : conservés tels quels ; les mois libres se partagent le reste.
  // poids : 12 entiers >= 0 (mois 1..12) ; total : entier >= 0 ; fixes : { mois: entier >= 0 }. Aucun flottant sur les montants : BigInt.
  // États : ok | ecart (tous les mois fixés, somme différente de l'année) | depassement (fixés au-delà de l'année : libres à zéro, jamais négatifs).
  function repartirEntiers(poids, total, fixes) {
    const fx = fixes || {};
    const estFixe = (m) => Object.prototype.hasOwnProperty.call(fx, m);
    const T = BigInt(total);
    let sommeFixes = 0n, nbFixes = 0;
    for (let m = 1; m <= 12; m++) if (estFixe(m)) { sommeFixes += BigInt(fx[m]); nbFixes += 1; }
    const valeurs = new Array(13).fill(0n);
    for (let m = 1; m <= 12; m++) if (estFixe(m)) valeurs[m] = BigInt(fx[m]);
    let etat = 'ok';
    if (nbFixes === 12) etat = sommeFixes === T ? 'ok' : 'ecart';
    else if (sommeFixes > T) etat = 'depassement';
    else {
      const libres = []; for (let m = 1; m <= 12; m++) if (!estFixe(m)) libres.push(m);
      let W = 0n; libres.forEach((m) => { W += BigInt(poids[m - 1]); });
      // Aucun poids de saison sur les mois libres : la saison ne justifie aucune répartition (revue Guardian 7440110117). Pas de partage à parts égales :
      // « pas assez de recul » pour ces mois, saisie manuelle. Les mois fixés restent tels quels.
      if (W === 0n) {
        const fixesSeuls = []; for (let m = 1; m <= 12; m++) if (estFixe(m)) fixesSeuls.push({ mois: m, cible: Number(valeurs[m]), part: 0, ajuste: true });
        return { etat: 'pas_assez_de_recul', mois: fixesSeuls, trimestres: [], annee: Number(sommeFixes), somme: Number(sommeFixes), ecart: null, mois_libres_sans_saison: libres, source: 'saisonnalite_reelle' };
      }
      const w = {}; libres.forEach((m) => { w[m] = BigInt(poids[m - 1]); });
      const reste = T - sommeFixes;
      const rests = []; let attribue = 0n;
      libres.forEach((m) => { const brut = reste * w[m]; valeurs[m] = brut / W; rests.push({ m, r: brut % W }); attribue += valeurs[m]; });
      rests.sort((x, y) => (x.r === y.r ? x.m - y.m : (x.r > y.r ? -1 : 1)));
      let restant = reste - attribue; // < nombre de mois libres
      for (let i = 0; restant > 0n; i++, restant--) valeurs[rests[i].m] += 1n;
    }
    const sommePoids = poids.reduce((s, v) => s + v, 0);
    const mois = []; for (let m = 1; m <= 12; m++) mois.push({ mois: m, cible: Number(valeurs[m]), part: sommePoids > 0 ? poids[m - 1] / sommePoids : 0, ajuste: estFixe(m) });
    const trimestres = [1, 2, 3, 4].map((q) => ({ trimestre: q, cible: mois[3 * q - 3].cible + mois[3 * q - 2].cible + mois[3 * q - 1].cible }));
    const annee = mois.reduce((s, x) => s + x.cible, 0);
    return { etat, mois, trimestres, annee, somme: annee, ecart: annee - total, source: 'saisonnalite_reelle' };
  }

  // ---------- 2. trajectoire à la date ----------
  // repartition : résultat « ok » ci-dessus pour l'année civile ; annee : l'année ; jourCourant : AAAA-MM-JJ (dernier jour clos).
  // Dans un mois, la cible est étalée au prorata des jours (la saison joue entre les mois, pas à l'intérieur).
  function cibleAttendueADate(repartition, annee, jourCourant) {
    if (!repartition || repartition.etat !== 'ok') return null;
    const c = analyserJour(jourCourant);
    if (!c || c.annee !== annee) return null;
    let cumul = 0;
    for (let m = 1; m < c.mois; m++) cumul += repartition.mois[m - 1].cible;
    cumul += repartition.mois[c.mois - 1].cible * c.jour / joursDuMois(annee, c.mois);
    return cumul;
  }
  function trajectoire(repartition, annee, jourCourant, realise, cible) {
    const attendu = cibleAttendueADate(repartition, annee, jourCourant);
    if (attendu == null || typeof realise !== 'number' || !isFinite(realise)) return { etat: 'indisponible' };
    return {
      etat: 'ok', attendu, realise, ecart: realise - attendu, reste_a_realiser: Math.max(0, cible - realise),
      lecture: realise >= attendu ? 'en_avance_ou_a_la_trajectoire' : 'en_retard_sur_la_trajectoire',
    };
  }


  // ---------- 2b. jours d'ouverture (Guardian 7438439589) ----------
  // La station est ouverte tous les jours sauf les dates récurrentes listées (« MM-JJ »). Le 29 février est accepté (jour et mois valides),
  // une date n'est jamais comptée deux fois, une entrée invalide est écartée. Pas de liste : le calendrier complet.
  const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function jourFermeValide(mmjj) {
    const m = /^(\d{2})-(\d{2})$/.exec(String(mmjj == null ? '' : mmjj));
    if (!m) return false;
    const mo = +m[1], j = +m[2];
    if (mo < 1 || mo > 12 || j < 1) return false;
    return j <= new Date(Date.UTC(2024, mo, 0)).getUTCDate(); // 2024 est bissextile : 02-29 passe, 02-30 non
  }
  function normaliserJoursFermes(liste) {
    if (!Array.isArray(liste)) return [];
    const vus = {}, sortie = [];
    liste.forEach((x) => { if (jourFermeValide(x) && !vus[x]) { vus[x] = true; sortie.push(x); } });
    return sortie;
  }
  // Jours d'ouverture entre deux dates incluses : les jours du calendrier moins ceux dont « MM-JJ » est exclu (chacun une seule fois).
  function joursOuvertsEntre(debut, fin, joursFermes) {
    const a = analyserJour(debut), b = analyserJour(fin);
    if (!a || !b || b.t < a.t) return 0;
    const exclus = {}; normaliserJoursFermes(joursFermes).forEach((x) => { exclus[x] = true; });
    let n = 0;
    for (let t = a.t; t <= b.t; t += 86400000) {
      const d = new Date(t);
      if (!exclus[pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate())]) n++;
    }
    return n;
  }
  function jourEnLettres(mmjj) { const j = +mmjj.slice(3, 5); return (j === 1 ? '1er' : String(j)) + ' ' + NOMS_MOIS[+mmjj.slice(0, 2) - 1]; }
  function libelleJoursFermes(liste) {
    const l = normaliserJoursFermes(liste);
    return l.length ? 'Ouverte tous les jours sauf : ' + l.map(jourEnLettres).join(', ') : 'Ouverte tous les jours';
  }
  function listeEnLettres(liste) {
    const l = normaliserJoursFermes(liste).map(jourEnLettres);
    return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
  }

  // ---------- 3. projection prudente ----------
  // p : { cible, realise, periodeDebut, periodeFin, jourCourant, joursMesures, joursOuvertsRestants }
  // joursMesures : nombre de jours de la période où la grandeur a été réellement mesurée (un jour sans mesure n'est pas un zéro).
  function projeter(p) {
    const total = joursEntre(p.periodeDebut, p.periodeFin);
    const ecoules = joursEntre(p.periodeDebut, p.jourCourant);
    if (!total || !ecoules) return { etat: 'trop_tot', raison: 'periode_invalide', message: 'Trop tôt pour dire.' };
    if (ecoules * 2 < total) return { etat: 'trop_tot', raison: 'moins_de_la_moitie', message: 'Trop tôt pour dire : la moitié de la période n\'est pas écoulée.' };
    if (!(p.joursMesures >= JOURS_MESURES_MINIMUM)) return { etat: 'trop_tot', raison: 'jours_mesures_insuffisants', message: 'Trop tôt pour dire : trop peu de jours mesurés.' };
    if (typeof p.realise !== 'number' || !isFinite(p.realise)) return { etat: 'trop_tot', raison: 'realise_absent', message: 'Trop tôt pour dire : réalisé non mesuré.' };
    const rythme = p.realise / p.joursMesures;
    const projete = p.realise + rythme * Math.max(0, p.joursOuvertsRestants || 0);
    return {
      etat: projete >= p.cible ? 'atteint_a_ce_rythme' : 'pas_atteint_a_ce_rythme',
      projete, rythme_par_jour_mesure: rythme,
      message: projete >= p.cible ? 'Objectif atteint à ce rythme.' : 'Objectif pas atteint à ce rythme.',
    };
  }

  // ---------- 3 bis. phrase de situation (la seule source des libellés de l'écran) ----------
  // Rend deux phrases : la position à la date (trajectoire de la saison) et la lecture à ce rythme (projection).
  function phraseSituation(p) {
    if (!p || typeof p.cible !== 'number' || !isFinite(p.cible)) return { etat: 'sans_objectif', trajectoire: 'Aucun objectif officiel posé pour cette période.', projection: '' };
    if (typeof p.realise !== 'number' || !isFinite(p.realise)) return { etat: 'non_mesure', trajectoire: 'Réalisé non mesuré : rien à comparer à l\'objectif.', projection: '' };
    const t = p.trajectoire, j = p.projection;
    let trajectoire;
    if (!t || t.etat !== 'ok') trajectoire = 'Pas assez de recul pour comparer à la saison.';
    else trajectoire = t.lecture === 'en_avance_ou_a_la_trajectoire' ? 'En avance sur la trajectoire de la saison.' : 'En retard sur la trajectoire de la saison.';
    let projection;
    if (!j || j.etat === 'trop_tot') projection = 'Trop tôt pour dire si l\'objectif sera atteint.';
    else projection = j.etat === 'atteint_a_ce_rythme' ? 'Objectif atteint à ce rythme.' : 'Objectif pas atteint à ce rythme.';
    return { etat: 'ok', trajectoire, projection };
  }

  // ---------- 4. historique des révisions ----------
  // lignes : lignes de station_objectifs d'un même indicateur et d'un même horizon/période, avec id, remplace_id, cible, statut,
  // valide_par / propose_par, valide_le, motif. Retourne la chaîne du premier objectif officiel au courant.
  function historiqueRevisions(lignes) {
    const parId = {}; (lignes || []).forEach((l) => { parId[l.id] = l; });
    const officielles = (lignes || []).filter((l) => l.statut === 'officiel' || l.statut === 'remplace' || l.statut === 'retire');
    const racines = officielles.filter((l) => !l.remplace_id || !parId[l.remplace_id]);
    if (!racines.length) return { initial: null, revisions: [], courant: null };
    const suivant = {}; officielles.forEach((l) => { if (l.remplace_id) suivant[l.remplace_id] = l; });
    let cur = racines.sort((a, b) => String(a.valide_le || a.propose_le).localeCompare(String(b.valide_le || b.propose_le)))[0];
    const initial = cur; const revisions = []; const vus = {};
    while (suivant[cur.id] && !vus[cur.id]) {
      vus[cur.id] = true;
      const n = suivant[cur.id];
      revisions.push({
        ancienne_cible: cur.cible, nouvelle_cible: n.cible, date_effet: n.date_effet || n.valide_le || n.propose_le || null,
        auteur: n.valide_par || n.propose_par || null, motif: n.motif || null,
        sens: n.cible < cur.cible ? 'a_la_baisse' : (n.cible > cur.cible ? 'a_la_hausse' : 'inchangee'),
      });
      cur = n;
    }
    return { initial: { cible: initial.cible }, revisions, courant: { cible: cur.cible, statut: cur.statut } };
  }
  // Une meilleure performance n'est pas un objectif abaissé : le dire séparément.
  function lireEcartAuxObjectifs(realise, cibleInitiale, cibleCourante) {
    if (![realise, cibleInitiale, cibleCourante].every((v) => typeof v === 'number' && isFinite(v))) return { etat: 'indisponible' };
    const objectifRevuABaisse = cibleCourante < cibleInitiale;
    return {
      etat: 'ok',
      atteint_courant: realise >= cibleCourante,
      atteint_initial: realise >= cibleInitiale,
      objectif_revu_a_la_baisse: objectifRevuABaisse,
      lecture: realise >= cibleCourante && realise < cibleInitiale && objectifRevuABaisse
        ? 'atteint_apres_revision_a_la_baisse'
        : (realise >= cibleCourante ? 'atteint' : 'non_atteint'),
    };
  }

  // ---------- 5. potentiel ----------
  // gains : [{ moteur, cle, nature, montant, unite, statut: 'estime' | 'realise' }]
  // priorite : ordre des moteurs ; si deux moteurs voient la même clé (article ou cause) pour la même nature, le premier de la liste l'emporte.
  function potentiel(gains, priorite) {
    const ordre = priorite || [];
    const rang = (m) => { const i = ordre.indexOf(m); return i < 0 ? ordre.length : i; };
    const choisis = {}; const doublons = [];
    (gains || []).forEach((g) => {
      if (!g || typeof g.montant !== 'number' || !isFinite(g.montant) || !g.nature || !g.cle) return;
      const k = g.nature + '\u0000' + g.statut + '\u0000' + g.cle;
      const ex = choisis[k];
      if (!ex) { choisis[k] = g; return; }
      if (rang(g.moteur) < rang(ex.moteur)) { doublons.push(ex); choisis[k] = g; } else doublons.push(g);
    });
    const parNature = {};
    Object.keys(choisis).forEach((k) => {
      const g = choisis[k];
      const n = parNature[g.nature] || (parNature[g.nature] = { nature: g.nature, unite: g.unite || null, estime: 0, realise: 0, lignes: [] });
      if (g.statut === 'realise') n.realise += g.montant; else n.estime += g.montant;
      n.lignes.push(g);
    });
    return { par_nature: Object.keys(parNature).sort().map((k) => parNature[k]), doublons_ecartes: doublons, total_toutes_natures: null };
  }

  // ---------- 6. mention de l'origine ----------
  function mentionOrigine(origine, statut) {
    if (origine === 'proposition_nexus' && statut !== 'officiel') return 'Proposition de NEXUS, pas encore validée';
    if (origine === 'proposition_nexus') return 'Proposition de NEXUS, validée';
    return null;
  }

  global.NexusObjectifsMoteur = {
    MOIS_MINIMUM_RECUL, JOURS_MESURES_MINIMUM, joursEntre, joursDuMois, repartirEntiers, jourFermeValide, normaliserJoursFermes, joursOuvertsEntre, libelleJoursFermes, listeEnLettres, repartirParSaisonnalite, cibleAttendueADate, trajectoire,
    projeter, phraseSituation, historiqueRevisions, lireEcartAuxObjectifs, potentiel, mentionOrigine,
  };
})(typeof window !== 'undefined' ? window : globalThis);
