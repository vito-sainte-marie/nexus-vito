// NEXUS Carburants : « Jours en baisse » (lot CARBURANT-JOURS-EN-BAISSE, fiche docs/conception/carburant-jours-en-baisse-fiche.md).
//
// Calcul PUR : aucune lecture, aucune écriture, aucune date du jour implicite. Un seul calcul, une seule voix (référentiel 12.4) :
// la page de Pilotage et les épreuves appellent cette fonction, jamais une copie.
//
// Ce que fait la fonction, pour chaque jour de la période choisie (journée en cours exclue) et chaque carburant actif de la station :
//   - compare les litres vendus à la MÉDIANE du même jour de la semaine sur les 8 semaines précédentes (au moins 4 jours comparables) ;
//   - un jour comparable est un jour complet (tous les quarts attendus, litrage renseigné), ni férié, ni fermé, ni jour exceptionnel
//     au sens de Tempo (joursExceptionnels, médiane et MAD) ;
//   - un férié est comparé aux fériés passés connus du site (au moins 2), jamais à un jour ordinaire ;
//   - un jour de vacances est signalé, la référence et le verdict ne changent pas ;
//   - un jour fermé n'est jamais « en baisse » et n'entre dans aucune référence ;
//   - un jour incomplet n'a ni écart ni verdict (« quart manquant ») ; une donnée absente n'est jamais lue comme zéro ;
//   - pas de verdict quand les semaines de référence varient trop (dispersion MAD / médiane supérieure à la moitié du seuil) ;
//   - seuil de baisse réglable par station (20 % par défaut) ; aucune cause, aucune urgence.
//
// Les outils de Tempo (joursExceptionnels, FENETRE_SEMAINES, OCCURRENCES_MIN_JOUR) sont INJECTÉS : window.NexusTempo sur la page,
// le vrai module dans les épreuves. La médiane est locale : celles de Tempo (medianeTab) et du moteur de commande (median) ne sont pas
// exportées, et les exporter ferait changer le ?v= de seize pages (Tempo) ou toucherait le moteur du lot COMMANDE-CARBURANT-PONTS.
// Une épreuve compare cette médiane à celle de Tempo.
(function (global) {
  'use strict';

  const SEUIL_DEFAUT_PCT = 20;          // A7 : défaut, à confirmer sur l'historique réel de chaque station
  const SEUIL_MIN_PCT = 5;
  const SEUIL_MAX_PCT = 60;
  const FERIES_COMPARABLES_MIN = 2;     // A2
  const CLES_CARBURANT = ['go', 'sp95', 'gnr'];

  function jourSemaine(dateISO) {
    const [a, m, j] = dateISO.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, j)).getUTCDay();
  }
  function decaler(dateISO, nb) {
    const [a, m, j] = dateISO.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, j + nb)).toISOString().slice(0, 10);
  }
  function mediane(valeurs) {
    const t = valeurs.slice().sort((x, y) => x - y), n = t.length;
    return n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2;
  }

  // Seuil valide : nombre entre 5 et 60. Tout le reste (null, texte, hors plage) retombe sur le défaut, sans bruit :
  // une colonne absente ou illisible ne doit jamais casser la vue.
  function seuilEffectif(valeur) {
    const v = valeur === null || valeur === undefined || valeur === '' ? NaN : Number(valeur);
    if (Number.isFinite(v) && v >= SEUIL_MIN_PCT && v <= SEUIL_MAX_PCT) return { pct: v, parDefaut: false };
    return { pct: SEUIL_DEFAUT_PCT, parDefaut: true };
  }

  function ensembleDates(x) {
    if (!x) return new Set();
    if (x instanceof Set) return x;
    if (Array.isArray(x)) return new Set(x.map(e => (typeof e === 'string' ? e : e.date)));
    return new Set(Object.keys(x));
  }
  function tableDates(x) {   // date -> libellé ou objet
    const m = new Map();
    if (!x) return m;
    if (x instanceof Map) return x;
    if (Array.isArray(x)) x.forEach(e => { if (typeof e === 'string') m.set(e, true); else if (e && e.date) m.set(e.date, e.libelle || e); });
    else Object.keys(x).forEach(k => m.set(k, x[k]));
    return m;
  }

  // entree : {
  //   jours            : [{ date, ventes:{go,sp95,gnr}, qualite:'complete'|'partielle'|'suspicion_duplication', quartsManquants:[], litrageAbsent:[] }]
  //                      qualifiés par NexusCarburantsQualification.qualifierJourVentes (historique + période) ; un jour sans ligne n'y figure pas
  //   debut, fin       : période choisie (ISO) ; aujourdhui : date de la station (ISO), jamais jugée
  //   carburantsActifs : ['go','sp95','gnr'] actifs de la station
  //   seuilPct         : colonne station_config.seuil_baisse_carburant_pct (null = 20)
  //   joursFeries      : dates fériées connues du site ; joursVacances : date -> libellé
  //   joursFermes      : entrée FACULTATIVE (absente : aucun jour fermé) date -> { motif, auteur } ; aujourd'hui dérivée de station_config.jours_fermes,
  //                      demain fusionnée avec les fermetures exceptionnelles de la station (lot COMMANDE-CARBURANT-PONTS)
  //   outils           : { Tempo } avec joursExceptionnels, FENETRE_SEMAINES, OCCURRENCES_MIN_JOUR
  // }
  function calculerJoursEnBaisse(entree) {
    const e = entree || {};
    const T = e.outils && e.outils.Tempo;
    if (!T || typeof T.joursExceptionnels !== 'function' || !T.FENETRE_SEMAINES || !T.OCCURRENCES_MIN_JOUR) {
      return { erreur: 'outils_absents', lignes: [], resume: null };
    }
    const FENETRE = T.FENETRE_SEMAINES, MIN_REF = T.OCCURRENCES_MIN_JOUR;
    const seuil = seuilEffectif(e.seuilPct);
    const seuilFrac = seuil.pct / 100;
    const actifs = (e.carburantsActifs || []).filter(c => CLES_CARBURANT.indexOf(c) >= 0);
    const parDate = new Map();
    (e.jours || []).forEach(j => { if (j && j.date) parDate.set(j.date, j); });
    const feries = ensembleDates(e.joursFeries), vacances = tableDates(e.joursVacances), fermes = tableDates(e.joursFermes);
    const dernier = e.aujourdhui ? (decaler(e.aujourdhui, -1) < e.fin ? decaler(e.aujourdhui, -1) : e.fin) : e.fin;

    const valeur = (d, cle) => {
      const j = parDate.get(d);
      if (!j || j.qualite !== 'complete' || fermes.has(d)) return null;
      const v = j.ventes ? j.ventes[cle] : null;
      return v === null || v === undefined ? null : Number(v);
    };

    function referenceOrdinaire(d, cle) {
      const cand = [];
      for (let k = 1; k <= FENETRE; k++) {
        const dd = decaler(d, -7 * k);
        if (feries.has(dd)) continue;   // un jour fermé est écarté par valeur()
        const v = valeur(dd, cle);
        if (v !== null) cand.push({ date: dd, valeur: v });
      }
      const exc = new Set(T.joursExceptionnels(cand).map(x => x.date));
      const retenus = cand.filter(x => !exc.has(x.date));
      return { retenus, ecartes: cand.filter(x => exc.has(x.date)).map(x => x.date), candidats: cand.length };
    }
    function referenceFerie(d, cle) {
      const retenus = [];
      feries.forEach(dd => { if (dd < d) { const v = valeur(dd, cle); if (v !== null) retenus.push({ date: dd, valeur: v }); } });
      retenus.sort((a, b) => (a.date < b.date ? -1 : 1));
      return { retenus, ecartes: [], candidats: retenus.length };
    }

    function evaluerCarburant(d, cle, estFerie) {
      const j = parDate.get(d);
      const vendu = j.ventes ? j.ventes[cle] : null;
      const base = { cle, vendu: vendu === undefined ? null : vendu, reference: null, ecartL: null, ecartPct: null, nbReference: 0, datesReference: [], ecartes: [], zeroEnregistre: false };
      if (vendu === null || vendu === undefined) return Object.assign(base, { etat: 'litrage_absent' });
      const ref = estFerie ? referenceFerie(d, cle) : referenceOrdinaire(d, cle);
      base.nbReference = ref.retenus.length; base.datesReference = ref.retenus.map(x => x.date); base.ecartes = ref.ecartes;
      if (estFerie) { if (ref.retenus.length < FERIES_COMPARABLES_MIN) return Object.assign(base, { etat: 'ferie_sans_comparable' }); }
      else if (ref.retenus.length < MIN_REF) return Object.assign(base, { etat: 'reference_insuffisante' });
      const valeurs = ref.retenus.map(x => x.valeur);
      const med = mediane(valeurs);
      base.reference = med;
      if (!(med > 0)) return Object.assign(base, { etat: 'sans_vente' });
      if (!estFerie) {
        const mad = mediane(valeurs.map(v => Math.abs(v - med)));
        base.dispersion = mad / med;
        if (base.dispersion > seuilFrac / 2) return Object.assign(base, { etat: 'dispersion' });
      }
      base.ecartL = Number(vendu) - med;
      base.ecartPct = base.ecartL / med * 100;
      base.zeroEnregistre = Number(vendu) === 0;
      return Object.assign(base, { etat: base.ecartPct <= -seuil.pct ? 'baisse' : 'compare' });
    }

    const lignes = [];
    if (e.debut && e.fin) {
      for (let d = e.debut; d <= dernier; d = decaler(d, 1)) {
        const estFerie = feries.has(d);
        const ligne = {
          date: d, jourSemaine: jourSemaine(d), ferie: estFerie,
          vacances: vacances.has(d) ? (typeof vacances.get(d) === 'string' ? vacances.get(d) : 'Vacances scolaires') : null,
          ferme: fermes.has(d) ? (typeof fermes.get(d) === 'object' && fermes.get(d) ? fermes.get(d) : {}) : null,
          carburants: [], etat: null, quartsManquants: [],
        };
        const j = parDate.get(d);
        if (ligne.ferme) ligne.etat = 'ferme';
        else if (!j) ligne.etat = 'aucune_donnee';
        else if (j.qualite === 'suspicion_duplication') ligne.etat = 'donnee_non_fiable';
        else if (j.qualite !== 'complete') { ligne.etat = 'quart_manquant'; ligne.quartsManquants = (j.quartsManquants || []).slice(); }
        else {
          ligne.carburants = actifs.map(cle => evaluerCarburant(d, cle, estFerie));
          const c = ligne.carburants;
          if (c.some(x => x.etat === 'baisse')) ligne.etat = 'baisse';
          else if (c.some(x => x.etat === 'compare')) ligne.etat = 'normal';
          else if (c.length && c.every(x => x.etat === 'litrage_absent')) ligne.etat = 'litrage_absent';
          else if (estFerie && c.some(x => x.etat === 'ferie_sans_comparable')) ligne.etat = 'ferie_sans_comparable';
          else ligne.etat = 'donnees_insuffisantes';
        }
        lignes.push(ligne);
      }
    }
    const n = etat => lignes.filter(l => l.etat === etat).length;
    const enBaisse = n('baisse'), compares = enBaisse + n('normal');
    return {
      erreur: null, debut: e.debut, fin: dernier, seuilPct: seuil.pct, seuilParDefaut: seuil.parDefaut,
      carburantsActifs: actifs, fenetreSemaines: FENETRE, referenceMin: MIN_REF, feriesMin: FERIES_COMPARABLES_MIN,
      lignes,
      resume: { jours: lignes.length, enBaisse, compares, sansComparaison: lignes.length - compares },
    };
  }

  const API = { calculerJoursEnBaisse, seuilEffectif, mediane, SEUIL_DEFAUT_PCT, SEUIL_MIN_PCT, SEUIL_MAX_PCT, FERIES_COMPARABLES_MIN, CLES_CARBURANT };
  global.NexusCarburantJoursBaisse = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
