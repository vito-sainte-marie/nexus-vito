// ------------------------------------------------------------
// NEXUS — Marge de la station : lecture partagée du RÉSULTAT OFFICIEL (lot A0 du Brief v4, #392 / #409).
//
// Une seule voix (Brief v4 § 18, arbitrage D de S2-BOUTIQUE) : le taux de marge de la station est le résultat publié par le
// serveur (resultats_lire_courant, moteur « produits », dimension « @station »), mois civil, partiel avec jours couverts,
// produits d'appel inclus. Ce fichier est LA source partagée que lisent le Brief, l'Accueil, la boussole et l'Indice Marge
// du Radar : aucun écran ne recalcule la marge de la station à partir de `products`, aucun repli.
//
// La règle de lecture (arbitrage A1 : mois le plus récent MESURÉ, états attente / refusé / indisponible / non mesuré) vit ICI, une seule fois :
// NexusTempo la délègue (carte Boutique de Tempo v2). Ce module ne dépend d'aucun autre moteur.
//
// Seule lecture réseau : resultats_lire_courant. Aucune écriture.
// ------------------------------------------------------------
(function (global) {
  const NB_MOIS = 3;

    // Carte Boutique (S2-Boutique, #409) : le résultat OFFICIEL de la station, lu sur le serveur (resultats_lire_courant, moteur
  // « produits », dimension « @station »). Aucun calcul de marge ici, aucun repli sur les lignes de products : sans résultat
  // publié, la carte dit l'état (attente, droit refusé, indisponible), elle ne recalcule pas.
  // Arbitrage A1 : le mois affiché est le plus récent mois MESURÉ parmi les mois demandés ; un mois incomplet est « partiel » et
  // dit « N jours sur M » ; un mois à imports qui se chevauchent n'est pas mesuré et est signalé, jamais sommé.
  // Les produits d'appel sont inclus depuis MP-C2.
  function moisRecents(finISO, n) {
    const m = /^(\d{4})-(\d{2})/.exec(finISO || '');
    if (!m) return [];
    let y = +m[1], mo = +m[2];
    const r = [];
    for (let i = 0; i < n; i++) { r.push(y + '-' + String(mo).padStart(2, '0')); mo--; if (mo === 0) { mo = 12; y--; } }
    return r;
  }
  // reponses : [{ mois: 'AAAA-MM', data: <jsonb de resultats_lire_courant> | null, error: { code } | null }], du plus récent au plus ancien.
  function carteBoutiqueOfficielle(reponses) {
    const liste = Array.isArray(reponses) ? reponses : [];
    if (!liste.length) return { etat: 'indisponible' };
    const refus = liste.find(r => r && r.error && (r.error.code === '42501' || /42501/.test(String(r.error.message || ''))));
    if (refus) return { etat: 'refuse' };
    let erreur = false, nonMesure = null;
    for (const r of liste) {
      if (!r) continue;
      if (r.error) { erreur = true; continue; }
      if (!r.data || !Array.isArray(r.data.lignes)) continue;
      const L = {};
      r.data.lignes.filter(l => l.dimension === '@station').forEach(l => { L[l.indicateur] = l; });
      const v = k => (L[k] && L[k].valeur !== null && L[k].valeur !== undefined ? Number(L[k].valeur) : null);
      const mesure = k => L[k] && (L[k].etat === 'mesure' || L[k].etat === 'partiel') && v(k) !== null;
      if (!mesure('marge_estimee_pmp') || !mesure('ca_commercial_ht')) {
        if (!nonMesure && L.marge_estimee_pmp && L.marge_estimee_pmp.etat === 'non_mesure') {
          nonMesure = { mois: r.mois, chevauchement: (v('chevauchements_imports') || 0) > 0 };
        }
        continue;
      }
      const jc = v('jours_couverts'), jm = v('jours_du_mois');
      // Deux causes distinctes d'un résultat « partiel » : couverture incomplète du mois, ou lignes sans marge dans un mois couvert.
      const couvertureIncomplete = jc !== null && jm !== null && jc < jm;
      const lignesSansMarge = v('lignes_sans_marge') || 0;
      const [y, mo] = r.mois.split('-').map(Number);
      const dernier = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      return {
        etat: 'ok', mois: r.mois, couvertureIncomplete, lignesSansMarge,
        debut: r.mois + '-01', fin: r.mois + '-' + String(dernier).padStart(2, '0'),
        marge: v('marge_estimee_pmp'), ca: v('ca_commercial_ht'), taux: v('taux_marge') === null ? null : v('taux_marge') / 100,
        joursCouverts: jc, joursDuMois: jm, aQualifier: v('lignes_a_qualifier') || 0,
        moisNonMesure: nonMesure, generation: r.data.generation, publieLe: r.data.publie_le
      };
    }
    if (erreur) return { etat: 'indisponible' };
    return nonMesure ? { etat: 'non_mesure', moisNonMesure: nonMesure } : { etat: 'attente' };
  }


  // Série mensuelle (Brief v4, lot C, § 18.3, décision Q15 du 04/12) : UNE lecture par mois civil, interprétée par la même
  // fonction que la carte Marge (carteBoutiqueOfficielle sur un seul mois). Aucun second calcul de marge, aucune interpolation :
  // un mois sans résultat officiel mesuré reste « non mesuré ». Rend du plus ancien au plus récent.
  // reponses : mêmes éléments que carteBoutiqueOfficielle ({ mois, data, error }).
  function serieMensuelle(reponses) {
    return (Array.isArray(reponses) ? reponses : []).filter(Boolean).map(r => {
      const c = carteBoutiqueOfficielle([r]);
      if (c.etat === 'ok') return { mois: r.mois, etat: c.couvertureIncomplete || c.lignesSansMarge > 0 ? 'partiel' : 'mesure', taux: c.taux, joursCouverts: c.joursCouverts, joursDuMois: c.joursDuMois, lignesSansMarge: c.lignesSansMarge, marge: c.marge, ca: c.ca };
      return { mois: r.mois, etat: c.etat === 'refuse' ? 'refuse' : c.etat === 'indisponible' ? 'indisponible' : 'non_mesure', taux: null, joursCouverts: null, joursDuMois: null, lignesSansMarge: 0 };
    }).sort((x, y) => (x.mois < y.mois ? -1 : 1));
  }

  // Lit les `nbMois` derniers mois civils (le mois de `fin` compris), un appel par mois, et rend la série. Jamais d'exception.
  async function chargerSerie(client, options) {
    const nb = (options && options.nbMois) || 6;
    const fin = (options && options.fin) || jourStation(options && options.fuseau);
    if (!client) return [];
    const reponses = await Promise.all(moisRecents(fin, nb).map(m => lireMois(client, m)));
    return serieMensuelle(reponses);
  }

  function jourStation(fuseau) {
    try { return new Date().toLocaleDateString('en-CA', fuseau ? { timeZone: fuseau } : { timeZone: 'UTC' }); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }

  // Seule lecture réseau du module : un mois civil, moteur « produits ». Une panne devient une erreur portée par la réponse, jamais une exception.
  function lireMois(client, m) {
    return Promise.resolve().then(() => client.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: m }))
      .then(r => ({ mois: m, data: r.data, error: r.error }), e => ({ mois: m, data: null, error: { message: String(e && e.message || e) } }));
  }

  // Lit les trois derniers mois civils (le plus récent d'abord) et rend la carte officielle de NexusTempo.
  // Jamais d'exception : une lecture en échec devient l'état « indisponible » (jamais un calcul de remplacement).
  async function charger(client, options) {
    if (!client) return { etat: 'indisponible' };
    const fin = (options && options.fin) || jourStation(options && options.fuseau);
    try {
      const reponses = await Promise.all(moisRecents(fin, NB_MOIS).map(m => lireMois(client, m)));
      return carteBoutiqueOfficielle(reponses);
    } catch (e) { return { etat: 'indisponible' }; }
  }

  function libelleMois(iso) {
    const m = /^(\d{4})-(\d{2})/.exec(iso || '');
    if (!m) return '';
    return new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  // Taux de marge (0..1) ou null : seul un résultat « ok » porteur d'un taux est un chiffre.
  function taux(carte) {
    return carte && carte.etat === 'ok' && carte.taux !== null && carte.taux !== undefined && Number.isFinite(carte.taux) ? carte.taux : null;
  }

  // Phrase d'état quand il n'y a pas de chiffre : chaque état se dit, aucun n'est confondu avec « zéro ».
  function phraseEtat(carte) {
    const e = carte && carte.etat;
    if (e === 'attente') return "Résultat officiel de la marge non publié pour les trois derniers mois.";
    if (e === 'refuse') return "Marge réservée aux managers et au gérant.";
    if (e === 'non_mesure') return carte.moisNonMesure && carte.moisNonMesure.chevauchement
      ? "Marge du mois non mesurée : des imports se chevauchent."
      : "Marge du mois non mesurée : aucune ligne de vente mesurable.";
    return "Résultat officiel de la marge indisponible.";
  }

  // Mention de période quand il y a un chiffre : mois civil, « partiel » et « N jours sur M » si la couverture est incomplète.
  function phrasePeriode(carte) {
    if (!carte || carte.etat !== 'ok') return '';
    const mois = libelleMois(carte.mois);
    if (carte.couvertureIncomplete && carte.joursCouverts !== null && carte.joursDuMois !== null) {
      return mois + ', partiel : ' + carte.joursCouverts + ' jours sur ' + carte.joursDuMois;
    }
    return mois + (carte.lignesSansMarge > 0 ? ', partiel : lignes sans marge' : '');
  }

  global.NexusMargeOfficielle = { moisRecents, carteBoutiqueOfficielle, serieMensuelle, chargerSerie, charger, taux, phraseEtat, phrasePeriode, libelleMois };
})(typeof window !== 'undefined' ? window : globalThis);
