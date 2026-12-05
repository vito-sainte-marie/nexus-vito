// ------------------------------------------------------------
// NEXUS : moteur de simulation des objectifs (Brief v4, lot S1, Guardian 7439757031, GO du gérant du 05/12/2026).
//
// Module PUR : aucun accès au DOM, au réseau, à l'horloge ni au stockage. Il s'appuie sur nexus-objectifs-moteur.js et ne duplique
// aucun de ses calculs : la répartition par la saison est UNE règle (repartirParSaisonnalite / repartirEntiers) et les jours
// d'ouverture viennent de joursOuvertsEntre. Rien n'est enregistré en V1 : une simulation est un objet complet, versionné et
// sérialisable sans perte, que Tempo pourra enregistrer plus tard sans refonte.
//
// Unités entières PARTOUT : le litre pour le carburant, le centime pour les euros. Aucun calcul en flottant sur un montant :
// les produits et divisions passent par BigInt, avec un arrondi à la demi-unité vers l'extérieur (symétrique pour les négatifs).
// Une saisie est lue comme une chaîne décimale (jamais par parseFloat) et refusée si elle a plus de décimales que l'unité.
//
// Deux modes par grandeur : « pct » (cible = référence x (1 + pct), arrondie à l'unité) et « cible » (valeur saisie conservée
// exactement, jamais reconvertie depuis un pourcentage). Le pourcentage s'écrit au plus avec deux décimales (centièmes de pour cent).
//
// SOURCE DU RAPPORT TTC / HT (règle 9, proposée à Guardian) : pour chaque mois civil COMPLET, le TTC est la somme des ventes boutique
// des jours complets de Tempo (NexusTempo.joursBoutiqueCompletsAudits, la même source que l'objectif officiel COM-CA) et le HT est
// `ca_commercial_ht` du résultat officiel de la station (NexusMargeOfficielle, état « mesuré », jours couverts = jours du mois).
// Le rapport est la somme des TTC sur la somme des HT de ces mois, au moins MOIS_MINIMUM_RAPPORT mois ; sinon la marge reste
// « non chiffrée ». Le taux de marque est marge brute / CA HT sur les mêmes mois (convention de Produits), ou saisi. Il ne touche
// jamais `tarif_seuils`.
// ------------------------------------------------------------
(function (global) {
  const VERSION_MOTEUR = 'S1.0';
  const VERSION_OBJET = 1;
  const MOIS_MINIMUM_RAPPORT = 3;
  const BORNE_UNITES = 10000000000000; // 10^13 unités : très au-delà de toute station, très en deçà de 2^53
  const BORNE_POURCENT_BP = 1000000; // 10 000 %

  // grandeur -> unité de calcul. `decimales` : chiffres après la virgule dans la saisie (0 litre, 2 euros ; l'unité entière est le centime).
  const GRANDEURS = {
    'CARB-VOL-TOT': { id: 'CARB-VOL-TOT', titre: 'Volume carburant', unite: 'L', decimales: 0 },
    'COM-CA': { id: 'COM-CA', titre: 'CA boutique TTC', unite: 'EUR', decimales: 2 },
    'FDJ-VOLUME': { id: 'FDJ-VOLUME', titre: 'CA FDJ (jeux, sans commission)', unite: 'EUR', decimales: 2 },
  };
  const IDS = Object.keys(GRANDEURS);
  const MODES_REFERENCE = ['cloture_estimee', 'glissant12', 'saisie'];

  const Mo = () => global.NexusObjectifsMoteur;

  // ---------- arithmétique entière ----------
  // a / b arrondi à l'entier le plus proche, demi vers l'extérieur ; b > 0 ; a et b entiers (Number sûrs ou BigInt).
  function diviser(a, b) {
    const A = BigInt(a), B = BigInt(b);
    if (B <= 0n) throw new Error('diviseur nul ou négatif');
    const neg = A < 0n, abs = neg ? -A : A;
    const q = (2n * abs + B) / (2n * B);
    return Number(neg ? -q : q);
  }
  const sur = (n) => Number.isSafeInteger(n);

  // ---------- lecture des saisies ----------
  // Chaîne décimale -> entier d'unités (decimales = chiffres de l'unité). Rend { ok, unites } ou { ok:false, raison }.
  function lireDecimal(saisie, decimales) {
    if (saisie === null || saisie === undefined) return { ok: false, raison: 'vide' };
    let t = typeof saisie === 'number' ? (Number.isFinite(saisie) ? String(saisie) : '') : String(saisie);
    t = t.replace(/[\s  ]/g, '').replace(',', '.');
    if (!t) return { ok: false, raison: 'vide' };
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(t);
    if (!m) return { ok: false, raison: 'format' };
    const frac = m[3] || '';
    if (frac.length > decimales) return { ok: false, raison: 'trop_de_decimales' };
    const entier = m[2].replace(/^0+(?=\d)/, '');
    if ((entier + frac).length > 15) return { ok: false, raison: 'trop_grand' };
    const unites = (m[1] === '-' ? -1 : 1) * Number(entier + frac.padEnd(decimales, '0'));
    if (!sur(unites) || Math.abs(unites) > BORNE_UNITES) return { ok: false, raison: 'trop_grand' };
    return { ok: true, unites: unites === 0 ? 0 : unites };
  }
  // Pourcentage -> centièmes de pour cent (entier). « 5 » -> 500, « -2,5 » -> -250. Au plus deux décimales.
  function lirePourcent(saisie) {
    const r = lireDecimal(typeof saisie === 'string' ? saisie.replace('%', '') : saisie, 2);
    if (!r.ok) return r;
    if (Math.abs(r.unites) > BORNE_POURCENT_BP) return { ok: false, raison: 'trop_grand' };
    return { ok: true, bp: r.unites };
  }

  // ---------- cible depuis un pourcentage ----------
  // cible = référence x (10000 + bp) / 10000, arrondie à l'unité. Refus : baisse de 100 % ou plus, cible nulle.
  function cibleDepuisPourcent(referenceAnnuelle, bp) {
    if (!sur(bp)) return { ok: false, raison: 'format' };
    if (bp <= -10000) return { ok: false, raison: 'baisse_totale' };
    if (!sur(referenceAnnuelle) || referenceAnnuelle <= 0) return { ok: false, raison: 'reference_inconnue' };
    const cible = diviser(BigInt(referenceAnnuelle) * BigInt(10000 + bp), 10000);
    if (!(cible >= 1)) return { ok: false, raison: 'cible_nulle' };
    return { ok: true, cible };
  }
  function pourcentDepuisCible(referenceAnnuelle, cible) {
    if (!sur(referenceAnnuelle) || referenceAnnuelle <= 0 || !sur(cible)) return null;
    return diviser((BigInt(cible) - BigInt(referenceAnnuelle)) * 10000n, referenceAnnuelle);
  }

  const MESSAGES = {
    vide: 'Saisie vide.', format: 'Valeur illisible : des chiffres, une virgule ou un point.',
    trop_de_decimales: 'Trop de décimales pour cette unité.', trop_grand: 'Valeur trop grande.',
    baisse_totale: 'Une baisse de 100 % ou plus donnerait un objectif nul : refusée.', cible_nulle: 'L\'objectif doit rester supérieur à zéro.',
    reference_inconnue: 'La référence des douze mois n\'est pas connue : saisissez la cible ou les douze mois.', negatif: 'Un objectif ne peut pas être négatif.',
    nul: 'Un objectif ne peut pas être nul.', grandeur_inconnue: 'Grandeur inconnue.', mois_invalide: 'Mois invalide (1 à 12).', incomplet: 'Les douze mois ne sont pas tous renseignés.',
    somme_nulle: 'La somme des mois doit être supérieure à zéro.', reference_invalide: 'Référence invalide.',
  };
  const refus = (sim, raison) => ({ ok: false, raison, message: MESSAGES[raison] || raison, simulation: sim });

  // ---------- calendrier ----------
  // Jours d'ouverture par mois et par an depuis station_config.jours_fermes (même règle que l'écran Objectifs). renseigne = false sans valeur.
  function calendrier(annee, joursFermes) {
    const M = Mo();
    const fermes = M.normaliserJoursFermes(joursFermes);
    const mois = [];
    for (let m = 1; m <= 12; m++) {
      const pad = (n) => (n < 10 ? '0' : '') + n;
      mois.push(M.joursOuvertsEntre(annee + '-' + pad(m) + '-01', annee + '-' + pad(m) + '-' + pad(M.joursDuMois(annee, m)), fermes));
    }
    return { annee, renseigne: Array.isArray(joursFermes), joursFermes: fermes, mois, annuel: mois.reduce((s, v) => s + v, 0) };
  }

  // ---------- référence ----------
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function normaliserReference(ref, g) {
    const r = ref || {};
    const mois = []; for (let i = 0; i < 12; i++) { const v = r.mois && r.mois[i]; mois.push(sur(v) && v >= 0 ? v : null); }
    const c = r.couverture || {};
    const connus = mois.filter((v) => v !== null).length;
    // annuelle : valeur annuelle de référence portée à part (estimation de clôture lue par `projeter`, ou saisie). Le profil de saison, lui, vient des seuls mois connus.
    // Sans valeur portée, la référence annuelle est la somme des douze mois quand ils sont tous connus.
    const annuelle = sur(r.annuelle) && r.annuelle >= 0 ? r.annuelle : null;
    return {
      mode: MODES_REFERENCE.indexOf(r.mode) >= 0 ? r.mode : 'cloture_estimee', saisie: r.mode === 'saisie' || r.saisie === true, estime: r.estime === true, annuelle, mois,
      couverture: {
        source: c.source == null ? null : String(c.source), debut: c.debut == null ? null : String(c.debut), fin: c.fin == null ? null : String(c.fin),
        joursMesures: sur(c.joursMesures) ? c.joursMesures : null, joursEcoules: sur(c.joursEcoules) ? c.joursEcoules : null,
        moisConnus: connus, methode: c.methode == null ? null : String(c.methode),
      },
    };
  }
  const referenceAnnuelle = (ref) => (ref.annuelle !== null ? ref.annuelle : (ref.mois.every((v) => v !== null) ? ref.mois.reduce((s, v) => s + v, 0) : null));

  // ---------- marge brute boutique simulée ----------
  // moisOfficiels : [{ mois, complet, ttc, ht, marge }] en centimes ; seuls les mois complets entrent. tauxMarqueBp : saisi, sinon mesuré.
  function calculerMarge(cibleTtc, marge) {
    const m = marge || {};
    const mois = (m.moisOfficiels || []).filter((x) => x && x.complet === true && sur(x.ttc) && sur(x.ht) && x.ttc > 0 && x.ht > 0);
    const base = { etat: 'non_chiffree', raison: null, cible: null, rapport: { ttc: null, ht: null, mois: mois.map((x) => x.mois), nombre: mois.length, minimum: MOIS_MINIMUM_RAPPORT }, tauxMarqueBp: null, tauxSaisi: false };
    if (!sur(cibleTtc) || cibleTtc <= 0) return Object.assign(base, { raison: 'cible_absente' });
    if (mois.length < MOIS_MINIMUM_RAPPORT) return Object.assign(base, { raison: 'rapport_non_mesurable' });
    const ttc = mois.reduce((s, x) => s + x.ttc, 0), ht = mois.reduce((s, x) => s + x.ht, 0);
    base.rapport.ttc = ttc; base.rapport.ht = ht;
    let taux = null;
    if (sur(m.tauxMarqueBp) && m.tauxMarqueBp > 0 && m.tauxMarqueBp < 10000) { taux = m.tauxMarqueBp; base.tauxSaisi = true; }
    else {
      const margeSomme = mois.reduce((s, x) => (sur(x.marge) ? s + x.marge : NaN), 0);
      if (Number.isFinite(margeSomme) && margeSomme > 0) taux = diviser(BigInt(margeSomme) * 10000n, ht);
    }
    if (taux === null || !(taux > 0)) return Object.assign(base, { raison: 'taux_de_marque_inconnu' });
    base.tauxMarqueBp = taux;
    // CA HT = TTC x HT / TTC mesurés ; marge = CA HT x taux de marque.
    base.cible = diviser(BigInt(cibleTtc) * BigInt(ht) * BigInt(taux), BigInt(ttc) * 10000n);
    base.etat = 'chiffree';
    return base;
  }

  // ---------- calcul d'une grandeur ----------
  function calculerGrandeur(sim, id, cal) {
    const g = GRANDEURS[id];
    const ref = sim.reference[id], reg = sim.reglages[id], aj = sim.ajustes[id] || {};
    const refAnn = referenceAnnuelle(ref);
    const cleAjustes = Object.keys(aj).map(Number).sort((a, b) => a - b);
    // objectif annuel
    let cible = null, raisonCible = null;
    if (reg.mode === 'cible') { cible = sur(reg.cibleSaisie) && reg.cibleSaisie > 0 ? reg.cibleSaisie : null; if (cible === null) raisonCible = 'cible_absente'; }
    else if (refAnn === null) raisonCible = 'reference_inconnue';
    else { const r = cibleDepuisPourcent(refAnn, reg.pctBp); if (r.ok) cible = r.cible; else raisonCible = r.raison; }
    const pctBp = reg.mode === 'pct' ? reg.pctBp : (cible !== null ? pourcentDepuisCible(refAnn, cible) : null);
    // répartition
    const recul = ref.couverture.moisConnus === 12 && ref.mois.some((v) => v > 0);
    let rep;
    if (!recul) {
      const n = cleAjustes.length;
      const mois = cleAjustes.map((m) => ({ mois: m, cible: aj[m], ajuste: true }));
      const somme = mois.reduce((s, x) => s + x.cible, 0);
      let etat = n === 0 ? 'pas_assez_de_recul' : n < 12 ? 'incomplet' : (cible !== null && somme === cible ? 'ok' : 'ecart');
      rep = { etat, mois, trimestres: n === 12 ? [1, 2, 3, 4].map((q) => ({ trimestre: q, cible: aj[3 * q - 2] + aj[3 * q - 1] + aj[3 * q] })) : [], somme, ecartAnnee: n === 12 && cible !== null ? somme - cible : null, propose: false,
        message: n === 0 ? 'Pas assez de recul : aucune répartition proposée. Saisissez les douze mois.' : null };
    } else if (cible === null) {
      rep = { etat: 'cible_absente', mois: [], trimestres: [], somme: null, ecartAnnee: null, propose: false, message: 'Pas d\'objectif annuel : rien à répartir.' };
    } else {
      const hist = ref.mois.map((v, i) => ({ mois: i + 1, valeur: v }));
      const fixes = {}; cleAjustes.forEach((m) => { fixes[m] = aj[m]; });
      const r = Mo().repartirParSaisonnalite(hist, cible, 0, { entiers: true, fixes });
      if (r.etat === 'pas_assez_de_recul') {
        rep = { etat: 'pas_assez_de_recul', mois: r.mois.map((x) => ({ mois: x.mois, cible: x.cible, ajuste: true })), trimestres: [], somme: r.somme, ecartAnnee: null, propose: false,
          message: 'Pas assez de recul pour les mois libres : la saison ne dit rien sur eux. Saisissez-les.' };
      } else rep = { etat: r.etat, mois: r.mois.map((x) => ({ mois: x.mois, cible: x.cible, ajuste: x.ajuste })), trimestres: r.trimestres, somme: r.somme, ecartAnnee: r.ecart, propose: true, message: null };
    }
    // effort par jour d'ouverture de l'année cible
    const ecartRef = refAnn !== null && cible !== null ? cible - refAnn : null;
    const effort = { ecartAnnuel: ecartRef, joursOuverts: cal.annuel, parJour: ecartRef !== null && cal.annuel > 0 ? (ecartRef < 0 ? -diviser(-ecartRef, cal.annuel) : diviser(ecartRef, cal.annuel)) : null };
    return {
      id, titre: g.titre, unite: g.unite, decimales: g.decimales,
      reference: { mode: ref.mode, saisie: ref.saisie, estime: ref.estime, annuelle: refAnn, mois: ref.mois.slice(), couverture: clone(ref.couverture), moisSur12: ref.couverture.moisConnus + ' mois connus sur 12' },
      objectif: { mode: reg.mode, cible, raison: raisonCible, pctBp },
      repartition: rep, effort,
    };
  }

  function calculer(sim) {
    const cal = calendrier(sim.anneeCible, sim.calendrier.joursFermes);
    const grandeurs = {};
    IDS.forEach((id) => { grandeurs[id] = calculerGrandeur(sim, id, cal); });
    const boutique = grandeurs['COM-CA'].objectif.cible;
    return { grandeurs, calendrier: cal, marge_boutique: calculerMarge(boutique, sim.marge), marge_carburants: null };
  }
  const avecResultats = (sim) => { const s = clone(sim); s.resultats = calculer(s); return s; };

  // ---------- création ----------
  // entree : { station, anneeCible, reference: { [id]: { mode, saisie, mois[12], couverture } }, joursFermes, marge: { moisOfficiels, tauxMarqueBp } }
  function creer(entree) {
    const e = entree || {};
    const sim = {
      version: VERSION_OBJET, moteur: VERSION_MOTEUR, station: e.station == null ? null : String(e.station), anneeCible: e.anneeCible,
      calendrier: { joursFermes: Array.isArray(e.joursFermes) ? Mo().normaliserJoursFermes(e.joursFermes) : null },
      reference: {}, reglages: {}, ajustes: {},
      marge: { moisOfficiels: ((e.marge && e.marge.moisOfficiels) || []).map((x) => ({ mois: x.mois, complet: x.complet === true, ttc: sur(x.ttc) ? x.ttc : null, ht: sur(x.ht) ? x.ht : null, marge: sur(x.marge) ? x.marge : null })), tauxMarqueBp: e.marge && sur(e.marge.tauxMarqueBp) ? e.marge.tauxMarqueBp : null },
      marge_carburants: null,
    };
    IDS.forEach((id) => {
      sim.reference[id] = normaliserReference(e.reference && e.reference[id], GRANDEURS[id]);
      sim.reglages[id] = { mode: 'pct', pctBp: 0, cibleSaisie: null };
      sim.ajustes[id] = {};
    });
    return avecResultats(sim);
  }

  // ---------- gestes (purs : chacun rend une NOUVELLE simulation, l'entrée n'est jamais modifiée) ----------
  function modifier(sim, id, f) {
    if (!GRANDEURS[id]) return refus(sim, 'grandeur_inconnue');
    const s = clone(sim); delete s.resultats;
    const r = f(s);
    if (r) return refus(sim, r);
    return { ok: true, simulation: avecResultats(s) };
  }
  function reglerPourcent(sim, id, saisie) {
    return modifier(sim, id, (s) => {
      const p = lirePourcent(saisie); if (!p.ok) return p.raison;
      if (p.bp <= -10000) return 'baisse_totale';
      const refAnn = referenceAnnuelle(s.reference[id]);
      if (refAnn !== null) { const c = cibleDepuisPourcent(refAnn, p.bp); if (!c.ok) return c.raison; }
      s.reglages[id].mode = 'pct'; s.reglages[id].pctBp = p.bp; return null;
    });
  }
  function reglerCible(sim, id, saisie) {
    return modifier(sim, id, (s) => {
      const r = lireDecimal(saisie, GRANDEURS[id].decimales); if (!r.ok) return r.raison;
      if (r.unites < 0) return 'negatif'; if (r.unites === 0) return 'nul';
      s.reglages[id].mode = 'cible'; s.reglages[id].cibleSaisie = r.unites; return null;
    });
  }
  function ajusterMois(sim, id, mois, saisie) {
    return modifier(sim, id, (s) => {
      if (!(Number.isInteger(mois) && mois >= 1 && mois <= 12)) return 'mois_invalide';
      const r = lireDecimal(saisie, GRANDEURS[id].decimales); if (!r.ok) return r.raison;
      if (r.unites < 0) return 'negatif';
      s.ajustes[id][mois] = r.unites; return null;
    });
  }
  function retirerAjustement(sim, id, mois) {
    return modifier(sim, id, (s) => { if (!(Number.isInteger(mois) && mois >= 1 && mois <= 12)) return 'mois_invalide'; delete s.ajustes[id][mois]; return null; });
  }
  function annulerAjustements(sim, id) { return modifier(sim, id, (s) => { s.ajustes[id] = {}; return null; }); }
  // Seuls gestes de rééquilibrage : aucun ne se fait seul. « Prendre la somme des mois comme objectif annuel » (somme > 0, douze mois présents).
  function prendreSommeCommeObjectif(sim, id) {
    if (!GRANDEURS[id]) return refus(sim, 'grandeur_inconnue');
    const rep = sim.resultats.grandeurs[id].repartition;
    if (!rep.mois || rep.mois.length !== 12) return refus(sim, 'incomplet');
    const somme = rep.mois.reduce((s, x) => s + x.cible, 0);
    if (!(somme > 0)) return refus(sim, 'somme_nulle');
    return modifier(sim, id, (s) => { s.reglages[id].mode = 'cible'; s.reglages[id].cibleSaisie = somme; return null; });
  }
  function changerReference(sim, id, ref) {
    return modifier(sim, id, (s) => { if (!ref || typeof ref !== 'object') return 'reference_invalide'; s.reference[id] = normaliserReference(ref, GRANDEURS[id]); return null; });
  }
  function reglerMarge(sim, marge) {
    const s = clone(sim); delete s.resultats;
    s.marge = creer({ marge }).marge;
    return { ok: true, simulation: avecResultats(s) };
  }

  // ---------- trois scénarios indépendants, dans la même session ----------
  function scenarios(sim) { return ['A', 'B', 'C'].map((nom) => ({ nom, simulation: clone(sim) })); }
  // Applique un geste au seul scénario nommé ; les autres sont rendus tels quels (mêmes objets, non modifiés).
  function surScenario(liste, nom, geste) {
    const i = liste.findIndex((x) => x.nom === nom);
    if (i < 0) return { ok: false, raison: 'scenario_inconnu', message: 'Scénario inconnu.', scenarios: liste };
    const r = geste(liste[i].simulation);
    if (!r.ok) return Object.assign({}, r, { scenarios: liste });
    return { ok: true, scenarios: liste.map((x, j) => (j === i ? { nom: x.nom, simulation: r.simulation } : x)) };
  }

  // ---------- contrôle avant proposition (règle 7) ----------
  function controler(sim) {
    const controles = [];
    IDS.forEach((id) => {
      const r = sim.resultats.grandeurs[id], rep = r.repartition, g = GRANDEURS[id];
      const complet = rep.mois.length === 12;
      const moisSomme = complet ? rep.mois.reduce((s, x) => s + x.cible, 0) : null;
      const trimSomme = complet && rep.trimestres.length === 4 ? rep.trimestres.reduce((s, x) => s + x.cible, 0) : null;
      const ajout = (code, ok, libelle) => controles.push({ grandeur: id, titre: g.titre, code, ok, libelle });
      ajout('reference_connue', r.reference.annuelle !== null, r.reference.annuelle !== null ? 'La référence des douze mois est connue.' : 'La référence des douze mois n\'est pas connue (' + r.reference.moisSur12 + ').');
      ajout('cible_positive', r.objectif.cible !== null && r.objectif.cible > 0, r.objectif.cible !== null && r.objectif.cible > 0 ? 'L\'objectif annuel est supérieur à zéro.' : 'L\'objectif annuel est absent ou nul.');
      ajout('aucun_mois_negatif', complet && rep.mois.every((x) => x.cible >= 0), complet ? (rep.mois.every((x) => x.cible >= 0) ? 'Aucun mois négatif.' : 'Un mois est négatif.') : 'Les douze mois ne sont pas tous établis.');
      const egal = complet && trimSomme !== null && moisSomme === trimSomme && r.objectif.cible !== null && moisSomme === r.objectif.cible;
      ajout('mois_trimestres_annee', egal, egal ? 'Les douze mois, les quatre trimestres et l\'année donnent le même total.' : 'Les douze mois, les quatre trimestres et l\'année ne donnent pas le même total' + (rep.etat === 'depassement' ? ' (mois ajustés au-delà de l\'année).' : rep.etat === 'ecart' ? ' (écart entre les mois et l\'objectif annuel).' : '.'));
    });
    return { ok: controles.every((c) => c.ok), controles };
  }

  // ---------- sérialisation sans perte ----------
  function serialiser(sim) { return JSON.stringify(sim); }
  function lire(texte) {
    let s; try { s = JSON.parse(texte); } catch (e) { return { ok: false, raison: 'illisible' }; }
    if (!s || s.version !== VERSION_OBJET || !s.reference || !s.reglages) return { ok: false, raison: 'version_inconnue' };
    return { ok: true, simulation: s };
  }

  global.NexusObjectifsSimulation = {
    VERSION_MOTEUR, VERSION_OBJET, MOIS_MINIMUM_RAPPORT, GRANDEURS, IDS, MESSAGES,
    diviser, lireDecimal, lirePourcent, cibleDepuisPourcent, pourcentDepuisCible, calendrier,
    creer, calculer, reglerPourcent, reglerCible, ajusterMois, retirerAjustement, annulerAjustements, prendreSommeCommeObjectif, changerReference, reglerMarge,
    scenarios, surScenario, controler, serialiser, lire,
  };
})(typeof window !== 'undefined' ? window : globalThis);
