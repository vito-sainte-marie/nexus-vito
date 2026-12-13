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
    const ventilation = /^(ca_ht_par_taux_tva|ca_ht_total_tva|ca_ht_par_categorie|ca_ht_sans_categorie|articles_vendus)$/.test(indicateur);
    const SANS_IMPORT = 'aucun import limité à ce mois civil : ventilation non mesurée (réexport mois par mois à demander)';
    if (!lecture || lecture.etat !== 'ok') {
      base.raison = ventilation && lecture && lecture.etat === 'attente' ? SANS_IMPORT
        : !lecture ? 'aucune lecture'
        : lecture.etat === 'refuse' ? 'lecture réservée aux managers et au gérant'
        : lecture.etat === 'attente' ? 'aucun résultat officiel publié pour ce mois'
        : 'résultat officiel indisponible';
      return base;
    }
    const l = lecture.lignes.find(x => x.indicateur === indicateur && x.dimension === dimension);
    if (!l && indicateur === 'ca_ht_par_categorie' && lecture.lignes.some(x => /^ca_ht_/.test(x.indicateur))) {
      // Le mois a des ventes importées ventilées : une catégorie qui n'y figure pas est ABSENTE de ces ventes, ce n'est pas un mois sans résultat.
      base.etat = 'absente'; base.raison = 'catégorie absente des ventes importées du mois'; return base;
    }
    if (!l) { base.raison = ventilation ? SANS_IMPORT : 'indicateur non publié pour ce mois'; return base; }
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

  // Bons clients en compte (piste), RP-1d / RP-1d-bis : le serveur dit « mesure » seulement pour un mois terminé, couvert tous les jours,
  // quarts tous validés ; sinon « partiel ». Ici seule la RAISON est lue, jamais recalculée : « n jours sur N » (jours_piste < jours_du_mois_piste),
  // sinon « n quarts validés sur N », sinon « mois en cours ». Jamais zéro par défaut.
  function celluleBons(lecture) {
    const base = { valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: null, joursDuMois: null, couvertureUnite: 'quarts', raison: null, raisonPartiel: null, unite: '€' };
    if (!lecture || lecture.etat !== 'ok') { base.raison = lecture && lecture.etat === 'refuse' ? 'lecture réservée aux managers et au gérant' : 'aucun résultat officiel publié pour ce mois'; return base; }
    const trouver = ind => (lecture.lignes || []).find(x => x.indicateur === ind && x.dimension === '@station');
    const nombre = l => (l && l.valeur !== null && l.valeur !== undefined ? Number(l.valeur) : null);
    const b = trouver('bons_clients_compte_piste');
    if (!b) { base.raison = 'bons non publiés pour ce mois'; return base; }
    const qv = nombre(trouver('quarts_valides_piste')), q = nombre(trouver('quarts_piste'));
    const jp = nombre(trouver('jours_piste')), jm = nombre(trouver('jours_du_mois_piste'));
    base.joursCouverts = qv; base.joursDuMois = q;
    if (b.valeur === null || b.valeur === undefined || b.etat === 'non_mesure') { base.raison = 'aucun quart piste validé ce mois-ci'; return base; }
    base.valeur = Number(b.valeur); base.etat = b.etat === 'partiel' ? 'partiel' : 'mesure'; base.partiel = base.etat === 'partiel';
    if (base.partiel) {
      if (jp !== null && jm !== null && jp < jm) { base.couvertureUnite = 'jours'; base.joursCouverts = jp; base.joursDuMois = jm; base.raisonPartiel = jp + ' jours sur ' + jm; }
      else if (qv !== null && q !== null && qv < q) base.raisonPartiel = qv + ' quarts validés sur ' + q;
      else { base.joursCouverts = null; base.joursDuMois = null; base.raisonPartiel = 'mois en cours'; }
    }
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
      if (a.valeur === 0) return Object.assign(non('non_calculable', 'le mois de référence vaut zéro'), { referenceZero: true, uniteReference: a.unite || null });
      return { etat: 'mesure', valeur: arrondi1((b.valeur - a.valeur) / Math.abs(a.valeur) * 100), unite: '%', base: 'total', motif: null };
    }
    // Au moins un mois partiel : jamais un total contre un total. Seule la moyenne par jour couvert est comparable.
    const ja = jours(a), jb = jours(b);
    if (ja && jb) {
      const ma = a.valeur / ja, mb = b.valeur / jb;
      if (ma === 0) return Object.assign(non('non_calculable', 'le mois de référence vaut zéro'), { referenceZero: true, uniteReference: a.unite || null });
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
    { id: 'panier_moyen', libelle: 'Panier moyen HT', raison: 'dépend du nombre de transactions' }
  ];

  // lectures : [{ mois, data, error }] (ordre indifférent). Rend, par ligne, la série mensuelle + l'évolution commune.
  function construire(reponses, options) {
    const lectures = (Array.isArray(reponses) ? reponses : []).filter(Boolean).map(lireReponse).filter(l => l.mois).sort((x, y) => (x.mois < y.mois ? -1 : 1));
    const moisListe = lectures.map(l => l.mois);
    const parMois = {}; lectures.forEach(l => { parMois[l.mois] = l; });
    const lignes = LIGNES_BOUTIQUE.map(def => ligne(def, lectures));
    lignes.push(avecEvolution({ id: 'achats_compte', libelle: 'Bons clients en compte (piste)', unite: '€' }, lectures.map(l => Object.assign({ mois: l.mois }, celluleBons(l)))));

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
    const sansCategorie = ligne({ id: 'ca_ht_sans_categorie', libelle: 'CA HT sans catégorie', indicateur: 'ca_ht_sans_categorie', dimension: '@station', unite: '€' }, lectures);
    const afficherSansCategorie = sansCategorie.mois.some(c => c.valeur !== null && c.valeur !== 0);
    const groupe = categories.length ? regrouperAutres(categories, 10) : { tete: [], autres: null, reste: [] };
    const totalTva = ligne({ id: 'ca_ht_total_tva', libelle: 'Total HT', indicateur: 'ca_ht_total_tva', dimension: '@station', unite: '€' }, lectures);

    return {
      mois: moisListe,
      lectures: lectures.map(l => ({ mois: l.mois, etat: l.etat, joursCouverts: l.joursCouverts, joursDuMois: l.joursDuMois, publieLe: l.publieLe })),
      boutique: lignes,
      sansSource: LIGNES_SANS_SOURCE.map(d => ({ id: d.id, libelle: d.libelle, raison: d.raison, mois: moisListe.map(m => ({ mois: m, valeur: null, etat: 'non_mesure', raison: d.raison })), evolution: { etat: 'non_calculable', valeur: null, unite: null, base: null, motif: d.raison } })),
      tva, totalTva, categories, categoriesTop: groupe.tete.concat(groupe.autres ? [groupe.autres] : []).concat(afficherSansCategorie ? [sansCategorie] : []), categoriesAutres: groupe.reste, sansCategorie: afficherSansCategorie ? sansCategorie : null,
      accesRefuse: lectures.some(l => l.etat === 'refuse'),
      moisPartiels: lectures.filter(l => l.etat === 'ok' && l.joursCouverts !== null && l.joursDuMois !== null && l.joursCouverts < l.joursDuMois).map(l => l.mois)
    };
  }

  function ligne(def, lectures) {
    const serie = lectures.map(l => Object.assign({ mois: l.mois }, cellule(l, def.indicateur, def.dimension, def.unite)));
    return avecEvolution({ id: def.id, libelle: def.libelle, unite: def.unite }, serie);
  }
  // Colonne « Évolution » : dernier mois COMPLET contre le mois complet qui le précède (jamais un partiel contre un complet).
  function avecEvolution(base, serie) {
    const completes = serie.filter(c => c.valeur !== null && !c.partiel);
    const ev = completes.length >= 2
      ? Object.assign(evolution(completes[completes.length - 2], completes[completes.length - 1]), { de: completes[completes.length - 2].mois, a: completes[completes.length - 1].mois })
      : { etat: 'donnee_insuffisante', valeur: null, unite: null, base: null, motif: 'moins de deux mois complets' };
    return Object.assign(base, { mois: serie, evolution: ev, n1: serie.length ? evolutionN1(serie, serie[serie.length - 1].mois) : null });
  }

  // Les `n` premières lignes (déjà triées) puis UNE ligne « Autres catégories (k) » = somme des valeurs PUBLIÉES des restantes, mois
  // par mois ; même ordre de lignes sur tous les mois. Le calcul est ici (une seule voix), jamais dans la mise en page.
  function regrouperAutres(lignes, n, libelle) {
    const tete = lignes.slice(0, n), reste = lignes.slice(n);
    if (!reste.length) return { tete: lignes, autres: null, reste: [] };
    const mois = lignes[0].mois.map((c0, i) => {
      const cellules = reste.map(l => l.mois[i]).filter(Boolean);
      const mesurees = cellules.filter(c => c.valeur !== null);
      const absentes = cellules.filter(c => c.etat === 'absente');
      const sansResultat = cellules.length - mesurees.length - absentes.length;
      // Une catégorie absente des ventes du mois vaut zéro dans la somme (le mois a un résultat) ; « partiel » ne vient que d'une cellule partielle
      // ou d'une catégorie sans résultat dans un mois qui en a un. Ce n'est jamais le simple nombre de catégories présentes.
      if (!mesurees.length && !(absentes.length && !sansResultat)) return { mois: c0.mois, valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: c0.joursCouverts, joursDuMois: c0.joursDuMois, raison: c0.raison, unite: '€' };
      const partiel = mesurees.some(c => c.partiel) || (sansResultat > 0 && mesurees.length > 0);
      const ref = mesurees[0] || absentes[0];
      return { mois: c0.mois, valeur: Math.round(mesurees.reduce((a, c) => a + c.valeur, 0) * 100) / 100, etat: partiel ? 'partiel' : 'mesure', partiel, joursCouverts: ref.joursCouverts, joursDuMois: ref.joursDuMois, raison: null, unite: '€' };
    });
    return { tete, autres: avecEvolution({ id: 'autres_categories', libelle: libelle || ('Autres catégories (' + reste.length + ')'), unite: '€' }, mois), reste };
  }
  function dernierComplet(l) { const c = l.mois.filter(x => x.valeur !== null && !x.partiel); return c.length ? c[c.length - 1].valeur : -Infinity; }
  function ordreTaux(d) { const n = parseFloat(String(d).slice(4)); return Number.isFinite(n) ? n : 1e9; }
  function libelleTva(d) {
    const t = String(d).slice(4);
    return t === 'inconnu' ? 'Taux de TVA non renseigné' : 'TVA ' + String(parseFloat(t)).replace('.', ',') + ' %';
  }


  // ---------------------------------------------------------------------------------------------------------------------
  // Carburant par mois civil (litres). Source : litrages captés à la clôture de caisse (audits_caisse), lus par le module
  // carburant ; la SOMME est celle du moteur carburant (sommerVentesPeriode), injectée : aucune règle de somme ici. Le mois est
  // « partiel » tant que tous ses jours ne portent pas un litrage ; le jour en cours n'est jamais compté. L'évolution est la
  // MÊME fonction que pour la boutique. mensuel : [{ mois, lignes: [{ date, litrage_gazole, litrage_sp95, litrage_gnr }], erreur }].
  function joursDuMois(mois) {
    const m = CLE_MOIS.exec(mois || '');
    return m ? new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate() : null;
  }
  const PRODUITS_CARBURANT = [
    { id: 'go', libelle: 'Gazole', champ: 'litrage_gazole' },
    { id: 'sp95', libelle: 'SP95', champ: 'litrage_sp95' },
    { id: 'gnr', libelle: 'GNR', champ: 'litrage_gnr' }
  ];
  function construireCarburant(mensuel, options) {
    const o = options || {};
    const sommer = o.sommer || (global.NexusCarburantMoteur && global.NexusCarburantMoteur.sommerVentesPeriode);
    const liste = (Array.isArray(mensuel) ? mensuel : []).filter(Boolean).slice().sort((x, y) => (x.mois < y.mois ? -1 : 1));
    const parProduit = PRODUITS_CARBURANT.map(pr => ({ id: pr.id, libelle: pr.libelle, unite: 'L', mois: [] }));
    const total = { id: 'total', libelle: 'Total carburant', unite: 'L', mois: [] };
    liste.forEach(m => {
      const jm = joursDuMois(m.mois);
      if (m.erreur || typeof sommer !== 'function') {
        const raison = m.erreur ? 'lecture des litrages indisponible' : 'moteur carburant absent';
        parProduit.concat([total]).forEach(l => l.mois.push({ mois: m.mois, valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: null, joursDuMois: jm, raison, unite: 'L' }));
        return;
      }
      const lignes = Array.isArray(m.lignes) ? m.lignes : [];
      const somme = sommer(lignes);
      const dates = new Set(lignes.filter(l => l && PRODUITS_CARBURANT.some(pr => l[pr.champ] != null)).map(l => String(l.date).slice(0, 10)));
      const jc = dates.size;
      const partiel = jc < jm;
      const cel = valeur => valeur === null || valeur === undefined
        ? { mois: m.mois, valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: jc || null, joursDuMois: jm, raison: 'aucun litrage renseigné ce mois', unite: 'L' }
        : { mois: m.mois, valeur, etat: partiel ? 'partiel' : 'mesure', partiel, joursCouverts: jc, joursDuMois: jm, raison: null, unite: 'L' };
      parProduit.forEach(l => l.mois.push(cel(somme[l.id])));
      const connus = PRODUITS_CARBURANT.map(pr => somme[pr.id]).filter(v => v !== null && v !== undefined);
      total.mois.push(cel(connus.length ? connus.reduce((a, b) => a + b, 0) : null));
    });
    const toutes = parProduit.concat([total]);
    toutes.forEach(l => {
      const completes = l.mois.filter(c => c.valeur !== null && !c.partiel);
      l.evolution = completes.length >= 2
        ? Object.assign(evolution(completes[completes.length - 2], completes[completes.length - 1]), { de: completes[completes.length - 2].mois, a: completes[completes.length - 1].mois })
        : { etat: 'donnee_insuffisante', valeur: null, unite: null, base: null, motif: 'moins de deux mois complets' };
      l.n1 = l.mois.length ? evolutionN1(l.mois, l.mois[l.mois.length - 1].mois) : null;
    });
    return { produits: parProduit, total, mois: liste.map(m => m.mois), margeCarburant: { etat: 'non_disponible', raison: 'étude de la marge carburant (M1 à M6, décision D4) non tranchée' } };
  }

  // Lecture réseau : un appel du module carburant par mois civil, jusqu'à la veille du jour de la station (jour en cours exclu).
  async function chargerCarburant(client, siteId, listeMois, options) {
    const o = options || {};
    const donnees = o.donnees || global.NexusCarburantDonnees;
    const veille = o.veille || null;
    const resultats = await Promise.all((listeMois || []).map(async mois => {
      if (!client || !donnees || typeof donnees.chargerVentesPeriode !== 'function') return { mois, lignes: [], erreur: true };
      const debut = mois + '-01', fin = mois + '-' + String(joursDuMois(mois)).padStart(2, '0');
      const finEff = veille && veille < fin ? veille : fin;
      if (finEff < debut) return { mois, lignes: [], erreur: false };
      try { const r = await donnees.chargerVentesPeriode(client, siteId, debut, finEff); return { mois, lignes: (r && r.lignes) || [], erreur: false }; }
      catch (e) { return { mois, lignes: [], erreur: true }; }
    }));
    return construireCarburant(resultats, o);
  }


  // ---------------------------------------------------------------------------------------------------------------------
  // FDJ par mois civil : CA grattage de la vue officielle view_fdj_monthly_summary (security invoker : la lecture suit les droits de
  // l'utilisateur). Aucun calcul de somme ici ; la vue ne porte pas de jours couverts : un mois est « partiel » quand c'est le mois
  // en cours ou quand des quarts du mois ne sont pas validés, jamais autrement. lignes : [{ mois_debut, ca_grattage, nb_quarts, nb_quarts_valides }].
  function construireFdj(lignes, options) {
    const o = options || {};
    const liste = Array.isArray(lignes) ? lignes : [];
    const moisListe = (o.mois || liste.map(l => String(l.mois_debut).slice(0, 7))).slice().sort();
    const serie = moisListe.map(m => {
      const l = liste.find(x => String(x.mois_debut).slice(0, 7) === m);
      const jm = joursDuMois(m);
      if (o.erreur) return { mois: m, valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: null, joursDuMois: jm, raison: 'lecture FDJ indisponible', unite: '€' };
      if (!l || l.ca_grattage === null || l.ca_grattage === undefined) return { mois: m, valeur: null, etat: 'non_mesure', partiel: false, joursCouverts: null, joursDuMois: jm, raison: 'aucun quart FDJ publié ce mois', unite: '€' };
      const enCours = !!o.moisCourant && m >= o.moisCourant;
      const quartsNonValides = Number(l.nb_quarts_valides) < Number(l.nb_quarts);
      const partiel = enCours || quartsNonValides;
      return { mois: m, valeur: Number(l.ca_grattage), etat: partiel ? 'partiel' : 'mesure', partiel, joursCouverts: null, joursDuMois: jm, raison: null, unite: '€', quartsNonValides, quartsValides: Number(l.nb_quarts_valides), quarts: Number(l.nb_quarts), moisEnCours: enCours };
    });
    return avecEvolution({ id: 'ca_fdj_grattage', libelle: 'CA FDJ grattage', unite: '€' }, serie);
  }
  async function chargerFdj(client, siteId, listeMois, options) {
    const o = options || {};
    const ms = (listeMois || []).slice().sort();
    if (!client || !ms.length) return construireFdj([], { mois: ms, erreur: true, moisCourant: o.moisCourant });
    try {
      const r = await client.from('view_fdj_monthly_summary').select('mois_debut,ca_grattage,nb_quarts,nb_quarts_valides')
        .eq('site', siteId).gte('mois_debut', ms[0] + '-01').lte('mois_debut', ms[ms.length - 1] + '-01');
      if (r.error) return construireFdj([], { mois: ms, erreur: true, moisCourant: o.moisCourant });
      return construireFdj(r.data || [], { mois: ms, moisCourant: o.moisCourant });
    } catch (e) { return construireFdj([], { mois: ms, erreur: true, moisCourant: o.moisCourant }); }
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
    if (ev.etat === 'non_calculable' && ev.referenceZero) return 'non calculable (mois de référence à 0' + (ev.uniteReference ? '\u00a0' + ev.uniteReference : '') + ')';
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

  global.NexusRapportMensuel = { moisDe, moisPrecedentAnnee, libelleMois, lireReponse, cellule, evolution, evolutionN1, construire, phraseEvolution, charger, joursDuMois, construireCarburant, chargerCarburant, construireFdj, chargerFdj, LIGNES_BOUTIQUE, LIGNES_SANS_SOURCE };
})(typeof window !== 'undefined' ? window : globalThis);
