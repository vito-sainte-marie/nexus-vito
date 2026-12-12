// ------------------------------------------------------------
// NEXUS — Lecture mensuelle commune (RP-1a, #409, fiche 7657516776, décisions du gérant relayées en 7657623023).
//
// UNE voix : ce module lit les résultats OFFICIELS déjà publiés par le serveur (resultats_lire_courant, moteur « produits »),
// un appel par mois civil, et calcule l'ÉVOLUTION une seule fois. Le Brief et le rapport de direction lisent ce même chiffre ;
// aucun consommateur ne le recalcule. Aucun repli sur les lignes de `products`, aucune interpolation, jamais un zéro par défaut :
// une valeur absente reste « non mesuré » avec sa raison.
//
// Règle d'évolution (décision du gérant, 12/12/2026) :
//  - écart entre deux résultats officiels de mois civils ; aucun mois partiel contre un mois complet ;
//  - mois partiel : « non comparable : mois partiel », sauf sur la MOYENNE PAR JOUR COUVERT, libellée comme telle ;
//  - un taux (%) s'écrit en points d'écart, jamais en pourcentage d'un pourcentage ;
//  - comparaison avec l'année précédente : « donnée insuffisante » tant que le mois N-1 n'a pas de résultat officiel.
// Seule lecture réseau : resultats_lire_courant. Aucune écriture.
// ------------------------------------------------------------
(function (global) {
  const CLE_MOIS = /^(\d{4})-(0[1-9]|1[0-2])$/;

  // Mois civils de `debut` à `fin` inclus, du plus ancien au plus récent (AAAA-MM).
  function moisDe(debut, fin) {
    const a = CLE_MOIS.exec(debut || ''), b = CLE_MOIS.exec(fin || '');
    if (!a || !b) return [];
    let y = +a[1], m = +a[2];
    const yf = +b[1], mf = +b[2], r = [];
    while ((y < yf || (y === yf && m <= mf)) && r.length < 120) {
      r.push(y + '-' + String(m).padStart(2, '0'));
      m++; if (m === 13) { m = 1; y++; }
    }
    return r;
  }

  function moisPrecedentAnnee(mois) {
    const m = CLE_MOIS.exec(mois || '');
    return m ? (+m[1] - 1) + '-' + m[2] : null;
  }

  function libelleMois(iso, court) {
    const m = CLE_MOIS.exec(iso || '');
    if (!m) return '';
    return new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString('fr-FR', { month: court ? 'short' : 'long', year: court ? '2-digit' : 'numeric', timeZone: 'UTC' });
  }

  // Une réponse { mois, data, error } → { mois, etat, lignes, joursCouverts, joursDuMois }.
  // etat : 'ok' (résultat publié) | 'refuse' (droit) | 'indisponible' (panne) | 'attente' (aucun résultat publié).
  function lireReponse(r) {
    if (!r) return { mois: null, etat: 'indisponible', lignes: [] };
    if (r.error) {
      const refus = r.error.code === '42501' || /42501/.test(String(r.error.message || ''));
      return { mois: r.mois, etat: refus ? 'refuse' : 'indisponible', lignes: [] };
    }
    if (!r.data || !Array.isArray(r.data.lignes)) return { mois: r.mois, etat: 'attente', lignes: [] };
    const lignes = r.data.lignes;
    const station = (nom) => { const l = lignes.find(x => x.dimension === '@station' && x.indicateur === nom); return l && l.valeur !== null && l.valeur !== undefined ? Number(l.valeur) : null; };
    return {
      mois: r.mois, etat: 'ok', lignes,
      joursCouverts: station('jours_couverts'), joursDuMois: station('jours_du_mois'),
      chevauchement: (station('chevauchements_imports') || 0) > 0,
      publieLe: r.data.publie_le || null
    };
  }

  // Cellule d'un indicateur pour un mois : { valeur, etat, partiel, joursCouverts, joursDuMois, raison }.
  // etat : 'mesure' | 'partiel' | 'non_mesure'. Une valeur absente ne devient jamais zéro.
  function cellule(lecture, indicateur, dimension, unite) {
    const base = { valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: lecture ? lecture.joursCouverts : null, joursDuMois: lecture ? lecture.joursDuMois : null, raison: null, unite: unite || null };
    if (!lecture || lecture.etat !== 'ok') {
      base.raison = !lecture ? 'aucune lecture'
        : lecture.etat === 'refuse' ? 'lecture réservée aux managers et au gérant'
        : lecture.etat === 'attente' ? 'aucun résultat officiel publié pour ce mois'
        : 'résultat officiel indisponible';
      return base;
    }
    const l = lecture.lignes.find(x => x.indicateur === indicateur && x.dimension === dimension);
    if (!l) { base.raison = 'indicateur non publié pour ce mois'; return base; }
    if (l.valeur === null || l.valeur === undefined || l.etat === 'non_mesure') {
      base.raison = lecture.chevauchement ? 'imports qui se chevauchent : aucune somme' : 'aucune ligne mesurable ce mois';
      return base;
    }
    base.valeur = Number(l.valeur);
    base.unite = l.unite || unite || null;
    base.etat = l.etat === 'partiel' ? 'partiel' : 'mesure';
    const couvertureIncomplete = lecture.joursCouverts !== null && lecture.joursDuMois !== null && lecture.joursCouverts < lecture.joursDuMois;
    base.partiel = base.etat === 'partiel' || couvertureIncomplete;
    base.couvertureIncomplete = couvertureIncomplete;
    return base;
  }

  // ÉVOLUTION, calculée ici et nulle part ailleurs. a = mois de référence, b = mois comparé (b plus récent).
  // Renvoie { etat: 'mesure' | 'non_comparable' | 'non_calculable', unite: '%' | 'pt', base, valeur, motif }.
  function evolution(a, b) {
    const non = (etat, motif) => ({ etat, valeur: null, unite: null, base: null, motif });
    if (!a || !b || a.valeur === null || b.valeur === null) return non('non_calculable', 'une des deux valeurs n\'est pas mesurée');
    const taux = a.unite === '%' || b.unite === '%';
    const complet = !a.partiel && !b.partiel;
    if (taux) {
      // Un taux est un rapport : il se compare en points d'écart ; il reste libellé « partiel » si un mois l'est.
      return { etat: 'mesure', valeur: arrondi1(b.valeur - a.valeur), unite: 'pt', base: complet ? 'total' : 'partiel', motif: complet ? null : 'au moins un des deux mois est partiel' };
    }
    if (complet) {
      if (a.valeur === 0) return non('non_calculable', 'le mois de référence vaut zéro');
      return { etat: 'mesure', valeur: arrondi1((b.valeur - a.valeur) / Math.abs(a.valeur) * 100), unite: '%', base: 'total', motif: null };
    }
    // Au moins un mois partiel : jamais un total contre un total. Seule la moyenne par jour couvert est comparable.
    const ja = jours(a), jb = jours(b);
    if (ja && jb) {
      const ma = a.valeur / ja, mb = b.valeur / jb;
      if (ma === 0) return non('non_calculable', 'le mois de référence vaut zéro');
      return { etat: 'mesure', valeur: arrondi1((mb - ma) / Math.abs(ma) * 100), unite: '%', base: 'moyenne_par_jour', motif: 'moyenne par jour couvert' };
    }
    return non('non_comparable', 'mois partiel');
  }
  function jours(c) {
    if (c.joursCouverts !== null && c.joursCouverts !== undefined && c.joursCouverts > 0) return c.joursCouverts;
    return c.partiel ? null : (c.joursDuMois || null);
  }
  function arrondi1(v) { return Math.round(v * 10) / 10; }

  // Comparaison avec l'année précédente : seulement si le mois N-1 est lui-même un résultat officiel mesuré.
  function evolutionN1(serie, mois) {
    const prec = moisPrecedentAnnee(mois);
    const b = serie.find(c => c.mois === mois), a = serie.find(c => c.mois === prec);
    if (!a || !b || a.valeur === null) return { etat: 'donnee_insuffisante', valeur: null, unite: null, base: null, motif: 'aucun résultat officiel pour ' + (prec || 'l\'année précédente') };
    return evolution(a, b);
  }

  // Catalogue des lignes du rapport qui viennent du moteur « produits ». Les lignes sans source officielle sont listées avec
  // leur raison : elles sont écrites « non mesuré », jamais remplacées par un calcul propre au rapport.
  const LIGNES_BOUTIQUE = [
    { id: 'ca_ht_boutique', libelle: 'CA HT boutique', indicateur: 'ca_commercial_ht', dimension: '@station', unite: '€' },
    { id: 'taux_marge', libelle: 'Taux de marge boutique', indicateur: 'taux_marge', dimension: '@station', unite: '%' },
    { id: 'articles_vendus', libelle: 'Articles vendus', indicateur: 'articles_vendus', dimension: '@station', unite: 'articles' }
  ];
  const LIGNES_SANS_SOURCE = [
    { id: 'transactions', libelle: 'Nombre de transactions', raison: 'aucune source officielle : l\'export de tickets de Decenium n\'est pas encore importé' },
    { id: 'panier_moyen', libelle: 'Panier moyen HT', raison: 'dépend du nombre de transactions' },
    { id: 'achats_compte', libelle: 'Bons clients en compte (piste)', raison: 'aucun résultat mensuel publié pour le moment' }
  ];

  // lectures : [{ mois, data, error }] (ordre indifférent). Rend, par ligne, la série mensuelle + l'évolution commune.
  function construire(reponses, options) {
    const lectures = (Array.isArray(reponses) ? reponses : []).filter(Boolean).map(lireReponse).filter(l => l.mois).sort((x, y) => (x.mois < y.mois ? -1 : 1));
    const moisListe = lectures.map(l => l.mois);
    const parMois = {}; lectures.forEach(l => { parMois[l.mois] = l; });
    const lignes = LIGNES_BOUTIQUE.map(def => ligne(def, lectures));

    // Dimensions ouvertes (taux de TVA, catégories) : découvertes dans les lignes publiées, jamais déclarées à l'avance.
    const decouvertes = (prefixe, indicateur, unite) => {
      const dims = new Set();
      lectures.forEach(l => (l.lignes || []).forEach(x => { if (x.indicateur === indicateur && String(x.dimension).startsWith(prefixe)) dims.add(x.dimension); }));
      return Array.from(dims);
    };
    const tva = decouvertes('tva:', 'ca_ht_par_taux_tva').sort((a, b) => ordreTaux(a) - ordreTaux(b))
      .map(d => ligne({ id: d, libelle: libelleTva(d), indicateur: 'ca_ht_par_taux_tva', dimension: d, unite: '€' }, lectures));
    const categories = decouvertes('categorie:', 'ca_ht_par_categorie')
      .map(d => ligne({ id: d, libelle: d.slice('categorie:'.length), indicateur: 'ca_ht_par_categorie', dimension: d, unite: '€' }, lectures))
      .sort((a, b) => (dernierComplet(b) - dernierComplet(a)) || (a.libelle < b.libelle ? -1 : 1));
    const totalTva = ligne({ id: 'ca_ht_total_tva', libelle: 'Total HT', indicateur: 'ca_ht_total_tva', dimension: '@station', unite: '€' }, lectures);

    return {
      mois: moisListe,
      lectures: lectures.map(l => ({ mois: l.mois, etat: l.etat, joursCouverts: l.joursCouverts, joursDuMois: l.joursDuMois, publieLe: l.publieLe })),
      boutique: lignes,
      sansSource: LIGNES_SANS_SOURCE.map(d => ({ id: d.id, libelle: d.libelle, raison: d.raison, mois: moisListe.map(m => ({ mois: m, valeur: null, etat: 'non_mesure', raison: d.raison })), evolution: { etat: 'non_calculable', valeur: null, unite: null, base: null, motif: d.raison } })),
      tva, totalTva, categories,
      accesRefuse: lectures.some(l => l.etat === 'refuse'),
      moisPartiels: lectures.filter(l => l.etat === 'ok' && l.joursCouverts !== null && l.joursDuMois !== null && l.joursCouverts < l.joursDuMois).map(l => l.mois)
    };
  }

  function ligne(def, lectures) {
    const serie = lectures.map(l => Object.assign({ mois: l.mois }, cellule(l, def.indicateur, def.dimension, def.unite)));
    // Colonne « Évolution » : dernier mois COMPLET contre le mois complet qui le précède (jamais un partiel contre un complet).
    const completes = serie.filter(c => c.valeur !== null && !c.partiel);
    const ev = completes.length >= 2
      ? Object.assign(evolution(completes[completes.length - 2], completes[completes.length - 1]), { de: completes[completes.length - 2].mois, a: completes[completes.length - 1].mois })
      : { etat: 'donnee_insuffisante', valeur: null, unite: null, base: null, motif: 'moins de deux mois complets' };
    return { id: def.id, libelle: def.libelle, unite: def.unite, mois: serie, evolution: ev, n1: serie.length ? evolutionN1(serie, serie[serie.length - 1].mois) : null };
  }
  function dernierComplet(l) { const c = l.mois.filter(x => x.valeur !== null && !x.partiel); return c.length ? c[c.length - 1].valeur : -Infinity; }
  function ordreTaux(d) { const n = parseFloat(String(d).slice(4)); return Number.isFinite(n) ? n : 1e9; }
  function libelleTva(d) {
    const t = String(d).slice(4);
    return t === 'inconnu' ? 'Taux de TVA non renseigné' : 'TVA ' + String(parseFloat(t)).replace('.', ',') + ' %';
  }

  // Phrase d'évolution, la même pour le Brief et pour le PDF.
  function phraseEvolution(ev) {
    if (!ev) return '';
    if (ev.etat === 'mesure') {
      const signe = ev.valeur > 0 ? '+' : ev.valeur < 0 ? '−' : '';
      const nombre = String(Math.abs(ev.valeur)).replace('.', ',');
      const texte = signe + nombre + (ev.unite === 'pt' ? ' pt' : ' %');
      return ev.base === 'moyenne_par_jour' ? texte + ' (moyenne par jour couvert)' : ev.base === 'partiel' ? texte + ' (mois partiel)' : texte;
    }
    if (ev.etat === 'non_comparable') return 'non comparable : mois partiel';
    if (ev.etat === 'donnee_insuffisante') return 'donnée insuffisante';
    return 'non mesuré';
  }

  // Seule lecture réseau : un mois civil, moteur « produits ». Une panne devient une erreur portée par la réponse.
  function lireMois(client, m) {
    return Promise.resolve().then(() => client.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: m }))
      .then(r => ({ mois: m, data: r.data, error: r.error }), e => ({ mois: m, data: null, error: { message: String(e && e.message || e) } }));
  }

  async function charger(client, options) {
    const o = options || {};
    if (!client) return construire([], o);
    const liste = moisDe(o.debut || '2026-07', o.fin);
    const reponses = await Promise.all(liste.map(m => lireMois(client, m)));
    return construire(reponses, o);
  }

  global.NexusRapportMensuel = { moisDe, moisPrecedentAnnee, libelleMois, lireReponse, cellule, evolution, evolutionN1, construire, phraseEvolution, charger, LIGNES_BOUTIQUE, LIGNES_SANS_SOURCE };
})(typeof window !== 'undefined' ? window : globalThis);
