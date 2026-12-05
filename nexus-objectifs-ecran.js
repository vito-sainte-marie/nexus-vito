// ------------------------------------------------------------
// NEXUS — Écran « Objectifs de la station » (lot E du Brief v4, étape 3 ; fiche acceptée par Guardian, 7421876713).
//
// Présentation seule : aucun calcul ici, tout vient de NexusObjectifsMoteur ; le réalisé vient des voix existantes (Tempo pour les litres
// et le CA FDJ, audits de caisse pour le CA boutique TTC). La marge brute n'a pas de réalisé branché tant que le gérant n'a pas tranché
// sa fiabilité : la carte le dit. Écritures : uniquement les fonctions SQL du système d'objectifs (#394).
// Les accès sont refusés côté base (RLS et fonctions) ; la garde de page (accesPage) évite seulement d'afficher un écran vide.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const M = () => global.NexusObjectifsMoteur;
  const INDICATEURS = ['CARB-VOL-TOT', 'COM-CA', 'MAR-BRUTE', 'FDJ-VOLUME'];
  const SOURCES = {
    'CARB-VOL-TOT': { serie: 'litres', decimales: 0, unite: 'L', titre: 'Volume carburant', source: 'Litres de piste sur les jours complets (Tempo).' },
    'COM-CA': { serie: 'boutique', decimales: 2, unite: 'EUR TTC', titre: 'CA boutique TTC', source: 'Ventes boutique TTC des audits de caisse, jours complets.' },
    'MAR-BRUTE': { serie: 'marge', mensuel: true, decimales: 2, unite: 'EUR', titre: 'Marge brute boutique', source: 'Résultat officiel de la station, mois par mois (même voix que la carte Marge). Un mois partiel compte pour ses jours couverts ; un mois sans résultat n\'est pas compté à zéro.' },
    'FDJ-VOLUME': { serie: 'fdj', decimales: 2, unite: 'EUR', titre: 'CA FDJ', source: 'Ventes FDJ en euros sur les jours complets (Tempo).' },
  };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const DROITS = { lire: 'Lire', proposer: 'Proposer', valider: 'Valider' };

  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function decaler(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function nombre(v, dec) { return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }).format(v); }
  function valeurAvecUnite(v, src) { return nombre(v, src.decimales) + ' ' + (src.unite === 'EUR TTC' ? '€ TTC' : (src.unite === 'EUR' ? '€' : src.unite)); }

  // La page est réservée au manager et au gérant (même garde que les écrans de gestion). Les autres rôles ne voient rien.
  function accesPage(employe) { return !!employe && (employe.role === 'manager' || employe.role === 'gerant'); }

  // ---------- construction de la vue (pur) ----------
  // entree : { catalogue, objectifs, droits: { lire, proposer, valider }, series: { litres, boutique, fdj : [{date, valeur}] }, aujourdhui }
  function construireVue(entree) {
    const Mo = M();
    const aujourdhui = entree.aujourdhui;
    const anneeCourante = +aujourdhui.slice(0, 4);
    const annee = entree.annee || anneeCourante; // Lot S2 : sélecteur d'année (année en cours ou suivante)
    const aVenir = annee > anneeCourante;
    const veille = decaler(aujourdhui, -1);
    const jourCourant = !aVenir && +veille.slice(0, 4) === annee ? veille : null;
    const debutAnnee = annee + '-01-01', finAnnee = annee + '-12-31';
    const joursFermes = Mo.normaliserJoursFermes(entree.joursFermes);
    const renseigne = Array.isArray(entree.joursFermes) && (entree.joursFermes.length === 0 || joursFermes.length > 0); // une liste entièrement invalide n'est pas un calendrier déclaré // liste vide = « ouverte tous les jours » déclarée par la station (Guardian 7440110117)
    const methodeJours = joursFermes.length ? 'comptés sur les jours d\'ouverture de la station, hors ' + Mo.listeEnLettres(joursFermes)
      : (renseigne ? 'comptés sur les jours d\'ouverture de la station : ouverte tous les jours (paramètre de la station)' : 'comptés au calendrier faute de calendrier d\'ouverture renseigné pour la station');
    const libelleCalendrier = joursFermes.length ? Mo.libelleJoursFermes(joursFermes) + ' (paramètre de la station)'
      : (renseigne ? 'Ouverte tous les jours (paramètre de la station)' : 'Au calendrier, jours d\'ouverture non renseignés');
    const joursOuverts = Mo.joursOuvertsEntre(annee + '-01-01', annee + '-12-31', joursFermes);
    const cartes = INDICATEURS.map((id) => {
      const src = SOURCES[id];
      const cat = (entree.catalogue || []).find((c) => c.indicateur_id === id) || null;
      const carte = { id, aVenir, titre: src.titre, unite: src.unite, decimales: src.decimales, source: src.source, aFiabiliser: !cat || cat.classe !== 'disponible', catalogue: !!cat };
      const lignes = (entree.objectifs || []).filter((o) => o.indicateur_id === id);
      const officiel = lignes.find((o) => o.statut === 'officiel' && o.horizon === 'annee' && String(o.periode_debut) === debutAnnee) || null;
      carte.propositions = lignes.filter((o) => o.statut === 'propose').map((o) => ({
        id: o.id, horizon: o.horizon, periode_debut: o.periode_debut, cible: Number(o.cible), motif: o.motif || null, proposePar: o.propose_par || null,
        mention: Mo.mentionOrigine(o.origine, o.statut) || (o.origine === 'gerant' ? 'Proposé par le gérant, en attente de validation' : 'En attente de validation'),
      }));
      carte.cible = officiel ? Number(officiel.cible) : null;
      carte.revisions = Mo.historiqueRevisions(lignes.filter((o) => o.horizon === 'annee' && String(o.periode_debut) === debutAnnee).map((o) => Object.assign({}, o, { cible: Number(o.cible) })));
      // réalisé : une seule voix par grandeur, jamais un zéro quand la mesure manque
      const serie = src.serie ? (entree.series || {})[src.serie] : null;
      let realise = null, joursMesures = 0, hist = [], joursEcoules = jourCourant ? Mo.joursEntre(debutAnnee, jourCourant) : 0;
      if (src.mensuel && serie && jourCourant) {
        // Résultat officiel mensuel (euros) : pas de série journalière. Mois de l'année mesurés ou partiels = réalisé ; mois complets = historique de saison.
        const mesures = serie.filter((m) => m && (m.etat === 'mesure' || m.etat === 'partiel') && Number.isFinite(m.marge) && m.mois <= veille.slice(0, 7));
        const annuels = mesures.filter((m) => m.mois.slice(0, 4) === String(annee));
        joursMesures = annuels.reduce((s, m) => s + (Number(m.joursCouverts) || 0), 0);
        if (annuels.length) realise = annuels.reduce((s, m) => s + m.marge, 0);
        mesures.forEach((m) => { if (m.etat === 'mesure' && m.joursCouverts >= m.joursDuMois && m.joursDuMois > 0) hist.push({ mois: +m.mois.slice(5, 7), valeur: m.marge }); });
      } else if (serie && jourCourant) {
        const mesures = serie.filter((j) => j && Number.isFinite(j.valeur) && j.date <= veille);
        const annuels = mesures.filter((j) => j.date >= debutAnnee);
        joursMesures = annuels.length;
        if (joursMesures) realise = annuels.reduce((s, j) => s + j.valeur, 0);
        const parMois = {};
        mesures.forEach((j) => { const k = j.date.slice(0, 7); const x = parMois[k] || (parMois[k] = { n: 0, somme: 0 }); x.n += 1; x.somme += j.valeur; });
        Object.keys(parMois).forEach((k) => { const a = +k.slice(0, 4), m = +k.slice(5, 7); if (parMois[k].n === Mo.joursDuMois(a, m)) hist.push({ mois: m, valeur: parMois[k].somme }); });
      }
      carte.methodeJours = methodeJours;
      carte.realise = realise; carte.joursMesures = joursMesures; carte.joursEcoules = joursEcoules;
      carte.reparti = carte.cible != null ? Mo.repartirParSaisonnalite(hist, carte.cible, src.decimales) : { etat: 'sans_objectif' };
      carte.trajectoire = carte.cible != null && realise != null && jourCourant ? Mo.trajectoire(carte.reparti, annee, jourCourant, realise, carte.cible) : { etat: 'indisponible' };
      carte.projection = carte.cible != null && realise != null && jourCourant
        ? Mo.projeter({ cible: carte.cible, realise, periodeDebut: debutAnnee, periodeFin: finAnnee, jourCourant, joursMesures, joursOuvertsRestants: Mo.joursOuvertsEntre(decaler(jourCourant, 1), finAnnee, joursFermes) })
        : { etat: 'trop_tot' };
      carte.phrase = Mo.phraseSituation({ cible: carte.cible, realise, trajectoire: carte.trajectoire, projection: carte.projection });
      carte.tauxPct = carte.cible > 0 && realise != null ? Math.round(realise * 100 / carte.cible) : null;
      carte.reperePct = carte.cible > 0 && carte.trajectoire.etat === 'ok' ? Math.round(carte.trajectoire.attendu * 100 / carte.cible) : null;
      return carte;
    });
    const B = global.NexusObjectifsBouton;
    const noms = {}; (entree.employes || []).forEach((e) => { noms[e.id] = e.nom; });
    const historique = (entree.objectifs || []).filter((o) => o && INDICATEURS.indexOf(o.indicateur_id) >= 0).map((o) => ({
      indicateur: o.indicateur_id, horizon: o.horizon, periode_debut: String(o.periode_debut || '').slice(0, 10), version: o.version, cible: Number(o.cible), statut: o.statut,
      date: String(o.valide_le || o.propose_le || '').slice(0, 10), auteur: noms[o.propose_par] || null, motif: o.motif || null,
    })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return { annee, anneeCourante, aVenir, jourCourant, cartes, droits: entree.droits || {}, habilitations: entree.habilitations || [], employes: entree.employes || [], erreurs: entree.erreurs || {},
      utilisateurId: entree.utilisateurId || null, joursFermes, joursOuverts, libelleCalendrier,
      puce: B ? B.etatPuce(entree.objectifs, aujourdhui) : null, historique };
  }

  // ---------- rendu (gabarit HTML ; classes et jetons de la page, aucune couleur en dur) ----------
  // Montants en unités entières (litre, centime) pour l'écart et l'effort par jour d'ouverture : aucun calcul en flottant sur un montant (lot S2).
  function enUnites(v, dec) { const S = global.NexusObjectifsSimulation; if (!S || v == null) return null; const r = S.lireDecimal(String(v), dec); return r.ok ? r.unites : null; }
  function formaterUnites(u, dec) {
    if (u == null) return '';
    const neg = u < 0, a = String(Math.abs(u)).padStart(dec + 1, '0');
    const ent = a.slice(0, a.length - dec), frac = dec ? a.slice(a.length - dec) : '';
    return (neg ? '−' : '') + new Intl.NumberFormat('fr-FR').format(Number(ent)) + (dec ? ',' + frac : '');
  }
  function parJour(ecartU, jours) { const S = global.NexusObjectifsSimulation; if (ecartU == null || !S || !(jours > 0)) return null; return ecartU < 0 ? -S.diviser(-ecartU, jours) : S.diviser(ecartU, jours); }
  const unite = (src) => (src.unite === 'EUR TTC' ? '€ TTC' : (src.unite === 'EUR' ? '€' : src.unite));

  // Une ligne par grandeur : objectif officiel, réalisé à date, taux de réalisation (barre et repère de trajectoire), écart, reste, projection.
  function rendreLigne(c) {
    const src = SOURCES[c.id];
    const badge = c.aFiabiliser ? (global.NexusBadgeEtat ? global.NexusBadgeEtat.gravite('a-verifier', { libelle: 'À fiabiliser' }) : '<span class="ob-etat" data-etat="a-fiabiliser">À fiabiliser</span>') : '';
    const cible = c.cible == null ? '<span class="ob-nul">Aucun objectif officiel</span>' : '<b class="ob-mono">' + esc(valeurAvecUnite(c.cible, src)) + '</b>';
    let realise;
    if (c.aVenir) realise = '<span class="ob-nul">Année à venir</span>';
    else if (c.realise == null) realise = '<span class="ob-nul">Non mesuré</span>';
    else realise = '<span class="ob-mono">' + esc(valeurAvecUnite(c.realise, src)) + '</span><span class="ob-lib">' + c.joursMesures + ' jours mesurés sur ' + c.joursEcoules + (c.joursMesures < c.joursEcoules ? '. Réalisé partiel, pas un cumul de l\'année complète.' : '.') + '</span>';
    const taux = c.tauxPct == null ? '<span class="ob-nul">Non calculable</span>'
      : '<div class="ob-barre" role="img" aria-label="' + c.tauxPct + ' % de l\'objectif réalisé' + (c.reperePct != null ? ', trajectoire attendue ' + c.reperePct + ' %' : '') + '"><span class="ob-rempli" style="width:' + Math.max(0, Math.min(100, c.tauxPct)) + '%"></span>' +
        (c.reperePct != null ? '<span class="ob-repere" style="left:' + Math.max(0, Math.min(100, c.reperePct)) + '%"></span>' : '') + '</div><span class="ob-mono">' + c.tauxPct + ' %</span>' + (c.reperePct != null ? '<span class="ob-lib">trajectoire ' + c.reperePct + ' %</span>' : '');
    const ecart = c.trajectoire.etat === 'ok' ? '<span class="ob-mono">' + esc(formaterUnites(enUnites(c.trajectoire.ecart.toFixed(c.decimales), c.decimales), c.decimales)) + ' ' + esc(unite(src)) + '</span><span class="ob-lib">' + (c.trajectoire.lecture === 'en_retard_sur_la_trajectoire' ? 'en retard' : 'en avance ou à la trajectoire') + '</span>' : '<span class="ob-nul">Indisponible</span>';
    const reste = c.trajectoire.etat === 'ok' ? '<span class="ob-mono">' + esc(valeurAvecUnite(c.trajectoire.reste_a_realiser, src)) + '</span>' : '<span class="ob-nul">Indisponible</span>';
    const proj = '<span data-situation="trajectoire" class="ob-lib">' + esc(c.phrase.trajectoire) + '</span>' + (c.phrase.projection ? '<span data-situation="projection">' + esc(c.phrase.projection) + '</span>' : '') +
      (c.projection.etat !== 'trop_tot' ? '<span class="ob-lib">Prévision à ce rythme, fin d\'année : <span class="ob-mono">' + esc(valeurAvecUnite(c.projection.projete, src)) + '</span></span>' : '');
    // S2.1 réserve 2 : sans objectif officiel, la phrase unique est au-dessus du tableau ; seules les colonnes de la grandeur mesurée restent renseignées.
    if (c.cible == null) return '<tr class="ob-ligne-grandeur" data-indicateur="' + esc(c.id) + '" data-sans-objectif="1"><th scope="row">' + esc(c.titre) + (badge ? ' ' + badge : '') + '</th>' +
      '<td data-col="objectif"></td><td data-col="realise">' + realise + '</td><td data-col="taux"></td><td data-col="ecart"></td><td data-col="reste"></td><td data-col="projection"></td></tr>';
    return '<tr class="ob-ligne-grandeur" data-indicateur="' + esc(c.id) + '"><th scope="row">' + esc(c.titre) + (badge ? ' ' + badge : '') + '</th>' +
      '<td data-col="objectif">' + cible + '</td><td data-col="realise">' + realise + '</td><td data-col="taux">' + taux + '</td><td data-col="ecart">' + ecart + '</td><td data-col="reste">' + reste + '</td><td data-col="projection">' + proj + '</td></tr>';
  }

  // Niveau 3 d'une grandeur : répartition, révisions, source et méthode (aucune donnée supprimée, elle descend ici).
  function rendreDetails(c) {
    const src = SOURCES[c.id];
    let repart = '';
    if (c.cible != null) {
      if (c.reparti.etat === 'ok') {
        repart = '<table class="ob-table"><caption>Répartition de la cible selon la saison</caption><thead><tr><th>Mois</th><th>Cible</th></tr></thead><tbody>' +
          c.reparti.mois.map((m) => '<tr><td>' + MOIS[m.mois - 1] + '</td><td class="ob-mono">' + esc(nombre(m.cible, c.decimales)) + '</td></tr>').join('') +
          '</tbody></table><p class="ob-note">Trimestres : ' + c.reparti.trimestres.map((t) => 'T' + t.trimestre + ' ' + esc(nombre(t.cible, c.decimales))).join(' · ') + '. Total : ' + esc(nombre(c.reparti.annee, c.decimales)) + '.</p>';
      } else repart = '<p class="ob-note">' + esc(c.reparti.message || 'Pas assez de recul pour répartir la cible selon la saison.') + '</p>';
    }
    const rev = c.revisions.revisions.length
      ? '<h4>Révisions</h4><ul class="ob-liste">' + c.revisions.revisions.map((r) => '<li>' + esc(nombre(r.ancienne_cible, c.decimales)) + ' → ' + esc(nombre(r.nouvelle_cible, c.decimales)) +
        (r.sens === 'a_la_baisse' ? ' (objectif revu à la baisse)' : (r.sens === 'a_la_hausse' ? ' (objectif relevé)' : '')) + (r.date_effet ? ', le ' + esc(String(r.date_effet).slice(0, 10)) : '') + (r.motif ? ', motif : ' + esc(r.motif) : '') + '</li>').join('') + '</ul>' : '';
    return '<details class="ob-details" data-indicateur="' + esc(c.id) + '"><summary>Détails de ' + esc(c.titre) + ' : répartition, révisions et source</summary>' + repart + rev +
      '<p class="ob-note">Méthode de la prévision : réalisé divisé par les jours mesurés, appliqué aux jours restants de l\'année, ' + esc(c.methodeJours) + '. Elle n\'est donnée qu\'à partir de la moitié de l\'année et de dix jours mesurés.</p>' +
      '<p class="ob-note">Source du réalisé : ' + esc(src.source) + (c.aFiabiliser ? ' Cette grandeur reste à fiabiliser : l\'objectif peut être posé sous arbitrage consigné.' : '') + '</p></details>';
  }

  // Propositions ouvertes : bandeau ambre et tableau « proposé / référence / écart / par jour d'ouverture ».
  // Valider : droit de valider et jamais l'auteur de la proposition (la base le refuse aussi). Refuser : motif obligatoire.
  function rendrePropositions(vue) {
    const lignes = [];
    vue.cartes.forEach((c) => c.propositions.forEach((p) => lignes.push({ c, p })));
    if (!lignes.length) return '';
    const Mo = M();
    const corps = lignes.map(({ c, p }) => {
      const src = SOURCES[c.id];
      const an = +String(p.periode_debut).slice(0, 4);
      const refU = c.cible != null && an === vue.annee ? enUnites(c.cible, c.decimales) : null;
      const propU = enUnites(p.cible, c.decimales);
      const ecU = refU != null && propU != null ? propU - refU : null;
      const jo = an === vue.annee ? vue.joursOuverts : Mo.joursOuvertsEntre(an + '-01-01', an + '-12-31', vue.joursFermes);
      const pj = parJour(ecU, jo);
      const auteur = vue.utilisateurId && p.proposePar === vue.utilisateurId;
      const actions = !vue.droits.valider ? '' : (auteur ? '<span class="ob-lib">Vous l\'avez proposée : un autre compte doit la valider.</span>'
        : '<button type="button" class="ob-btn" data-action="valider" data-id="' + esc(p.id) + '">Valider</button> ') +
        '<form class="ob-form ob-refus" data-form="refuser" data-id="' + esc(p.id) + '"><label>Motif du refus<input type="text" name="motif" maxlength="300" required></label><button type="submit" class="ob-btn ob-btn-sec">Refuser</button></form>';
      return '<tr data-proposition="' + esc(p.id) + '"><th scope="row">' + esc(c.titre) + '</th><td>' + esc(p.horizon) + ' ' + esc(String(p.periode_debut).slice(0, 10)) + '</td>' +
        '<td class="ob-mono">' + esc(valeurAvecUnite(p.cible, src)) + '</td><td class="ob-mono">' + (refU != null ? esc(valeurAvecUnite(c.cible, src)) : 'aucune') + '</td>' +
        '<td class="ob-mono">' + (ecU != null ? esc(formaterUnites(ecU, c.decimales)) : 'sans référence') + '</td><td class="ob-mono">' + (pj != null ? esc(formaterUnites(pj, c.decimales)) : 'sans référence') + '</td>' +
        '<td><span class="ob-mention">' + esc(p.mention) + '</span>' + (p.motif ? '<span class="ob-lib">Motif : ' + esc(p.motif) + '</span>' : '') + '</td><td>' + actions + '</td></tr>';
    }).join('');
    return '<section class="ob-bandeau" aria-label="Propositions à valider" data-ton="ambre"><h3>Proposition à valider</h3>' +
      '<div class="ob-defil"><table class="ob-table"><thead><tr><th>Grandeur</th><th>Période</th><th>Proposé</th><th>Référence</th><th>Écart</th><th>Par jour d\'ouverture</th><th>Origine</th><th>Décision</th></tr></thead><tbody>' + corps + '</tbody></table></div></section>';
  }

  // Sélecteur d'année : année en cours ou suivante.
  function rendreAnnee(vue, id) {
    return '<label class="ob-annee">Année <select id="' + esc(id) + '" data-annee-choix>' + [vue.anneeCourante, vue.anneeCourante + 1].map((a) => '<option value="' + a + '"' + (a === vue.annee ? ' selected' : '') + '>' + a + (a === vue.anneeCourante ? ' (en cours)' : ' (suivante)') + '</option>').join('') + '</select></label>';
  }

  // Onglet Historique : versions et décisions, lecture seule, filtre par grandeur (le filtre se fait sans réseau, dans la page).
  const STATUTS = { officiel: 'Validé', propose: 'Proposé', retire: 'Refusé ou retiré', remplace: 'Remplacé' };
  function rendreHistorique(vue, filtre) {
    if (!vue.droits.lire) return '<div class="ob-vide" data-etat="sans-droit"><p>Vous n\'avez pas le droit de lire les objectifs de cette station.</p></div>';
    const lignes = vue.historique.filter((h) => !filtre || h.indicateur === filtre);
    const options = '<option value="">Toutes les grandeurs</option>' + INDICATEURS.map((id) => '<option value="' + id + '"' + (filtre === id ? ' selected' : '') + '>' + esc(SOURCES[id].titre) + '</option>').join('');
    const corps = lignes.length ? lignes.map((h) => { const src = SOURCES[h.indicateur]; return '<tr data-historique="' + esc(h.indicateur) + '"><td>' + esc(h.date || '') + '</td><th scope="row">' + esc(src.titre) + '</th><td>' + esc(h.horizon) + ' ' + esc(h.periode_debut) + '</td><td class="ob-mono">' + esc(h.version) + '</td><td class="ob-mono">' + esc(valeurAvecUnite(h.cible, src)) + '</td><td>' + esc(STATUTS[h.statut] || h.statut) + '</td><td>' + esc(h.auteur || 'non lisible') + '</td><td>' + esc(h.motif || '') + '</td></tr>'; }).join('')
      : '<tr><td colspan="8">Aucune version enregistrée pour cette sélection.</td></tr>';
    return '<section class="ob-bloc" aria-label="Historique des objectifs"><label class="ob-annee">Grandeur <select id="filtreHistorique" data-filtre-historique>' + options + '</select></label>' +
      '<div class="ob-defil"><table class="ob-table"><caption>Versions et décisions, de la plus récente à la plus ancienne</caption><thead><tr><th>Date</th><th>Grandeur</th><th>Période</th><th>Version</th><th>Cible</th><th>Décision</th><th>Auteur</th><th>Motif</th></tr></thead><tbody>' + corps + '</tbody></table></div></section>';
  }

  function rendreProposer(vue) {
    if (!vue.droits.proposer) return '';
    return '<section class="ob-bloc" aria-label="Proposer un objectif"><h3>Proposer un objectif</h3><form class="ob-form" data-form="proposer">' +
      '<label>Grandeur<select name="indicateur">' + INDICATEURS.map((id) => '<option value="' + id + '">' + esc(SOURCES[id].titre) + '</option>').join('') + '</select></label>' +
      '<label>Horizon<select name="horizon"><option value="annee">Année</option><option value="trimestre">Trimestre</option><option value="mois">Mois</option></select></label>' +
      '<label>Début de période<input type="date" name="debut" value="' + vue.annee + '-01-01" required></label>' +
      '<label>Cible<input type="number" name="cible" min="0" step="any" required></label>' +
      '<label>Motif<input type="text" name="motif" maxlength="300"></label>' +
      '<button type="submit" class="ob-btn">Proposer</button></form><p class="ob-note">Le premier jour de la période doit être un 1er de mois (1er janvier, avril, juillet ou octobre pour un trimestre). La proposition doit ensuite être validée par un autre compte.</p></section>';
  }
  function rendreDroits(vue) {
    if (!vue.droits.valider) return '';
    const lignes = vue.employes.map((e) => '<tr><td>' + esc(e.nom) + '</td><td>' + esc(e.role) + '</td>' + Object.keys(DROITS).map((d) => {
      const a = vue.habilitations.some((h) => h.employe_id === e.id && h.droit === d && !h.revoque_le);
      return '<td>' + (a ? 'Oui <button type="button" class="ob-btn ob-btn-sec" data-action="revoquer" data-employe="' + esc(e.id) + '" data-droit="' + d + '">Retirer</button>'
        : 'Non <button type="button" class="ob-btn" data-action="accorder" data-employe="' + esc(e.id) + '" data-droit="' + d + '">Accorder</button>') + '</td>';
    }).join('') + '</tr>').join('');
    return '<details class="ob-bloc"><summary>Droits sur les objectifs</summary><table class="ob-table"><thead><tr><th>Compte</th><th>Rôle</th>' + Object.keys(DROITS).map((d) => '<th>' + DROITS[d] + '</th>').join('') + '</tr></thead><tbody>' + lignes + '</tbody></table>' +
      '<p class="ob-note">Seuls un manager ou un gérant de la station peuvent recevoir un droit.</p></details>';
  }
  function rendre(vue) {
    if (!vue.droits.lire) return '<div class="ob-vide" data-etat="sans-droit"><p>Vous n\'avez pas le droit de lire les objectifs de cette station.</p></div>';
    const erreurs = Object.keys(vue.erreurs).filter((k) => vue.erreurs[k]);
    const alerte = erreurs.length ? '<p class="ob-alerte" role="status">Lecture incomplète : ' + esc(erreurs.join(', ')) + '. Les grandeurs concernées s\'affichent « non mesuré », jamais à zéro.</p>' : '';
    const sansObjectif = vue.cartes.every((c) => c.cible == null) && !vue.cartes.some((c) => c.propositions.length);
    const vide = sansObjectif ? '<p class="ob-vide" data-etat="aucun-objectif">Aucun objectif officiel n\'est posé pour ' + vue.annee + '. <a href="#simuler" data-onglet="simuler">Simuler mes objectifs</a></p>' : '';
    return alerte + rendreAnnee(vue, 'anneeObjectifs') + '<p class="ob-lib" data-calendrier>' + esc(vue.libelleCalendrier) + ' : ' + vue.joursOuverts + ' jours d\'ouverture en ' + vue.annee + '.</p>' + vide + rendrePropositions(vue) +
      '<div class="ob-defil"><table class="ob-tableau"><caption class="ob-sr">Objectifs ' + vue.annee + ' : une ligne par grandeur</caption><thead><tr><th scope="col">Grandeur</th><th scope="col">Objectif officiel</th><th scope="col">Réalisé à date</th><th scope="col">Taux de réalisation</th><th scope="col">Écart à la trajectoire</th><th scope="col">Reste à réaliser</th><th scope="col">Projection</th></tr></thead><tbody>' +
      vue.cartes.map((c) => rendreLigne(c)).join('') + '</tbody></table></div>' + vue.cartes.map((c) => rendreDetails(c)).join('') +
      '<p class="ob-note">Le taux de marge se règle dans <a href="NEXUS-Produits-v1.html">Produits</a>. Trois notions restent séparées : l\'objectif (où je veux aller), la prévision (où j\'arrive à ce rythme) et le potentiel (ce que je pourrais gagner, présenté dans le Brief).</p>' +
      rendreProposer(vue) + rendreDroits(vue);
  }
  const SQUELETTE = '<div class="ob-squelette nsk-sec" data-state="loading" aria-busy="true">' + [1, 2, 3, 4].map(() => '<div class="nsk" style="height:44px;margin-top:10px"></div>').join('') + '</div>';

  // ---------- lecture (lecture seule) et actions ----------
  async function toutesLesLignes(fabrique) {
    let toutes = [], de = 0;
    for (;;) {
      const { data, error } = await fabrique().range(de, de + 999);
      if (error) return { data: null, error };
      toutes = toutes.concat(data || []);
      if (!data || data.length < 1000) break;
      de += 1000;
    }
    return { data: toutes, error: null };
  }
  async function charger(client, site, fuseau, T) {
    const aujourdhui = T.dateStationISO(fuseau);
    if (!aujourdhui) return { indetermine: true };
    const debut = (+aujourdhui.slice(0, 4) - 2) + '-01-01', fin = decaler(aujourdhui, -1);
    const droitsLus = await Promise.all(Object.keys(DROITS).map((d) => client.rpc('objectif_habilite', { p_site: site, p_droit: d }).then((r) => !r.error && r.data === true, () => false)));
    const droits = {}; Object.keys(DROITS).forEach((d, i) => { droits[d] = droitsLus[i]; });
    if (!droits.lire) return { aujourdhui, droits, catalogue: [], objectifs: [], series: {}, habilitations: [], employes: [], erreurs: {} };
    const Marge = global.NexusMargeOfficielle;
    const [cat, obj, audits, fdj, marge, hab, emp, cfg] = await Promise.all([
      client.from('objectif_catalogue').select('*').in('indicateur_id', INDICATEURS),
      client.from('station_objectifs').select('*').eq('site', site).in('indicateur_id', INDICATEURS),
      toutesLesLignes(() => client.from('audits_caisse').select('date, quart, litrage_gazole, litrage_sp95, litrage_gnr, vente_boutique').eq('site', site).gte('date', debut).lte('date', fin).order('date', { ascending: true })),
      toutesLesLignes(() => client.from('view_fdj_daily_summary').select('date, nb_quarts_controles, ca_grattage, caisse_tirages').eq('site', site).gte('date', debut).lte('date', fin).order('date', { ascending: true })),
      Marge && Marge.chargerSerie ? Marge.chargerSerie(client, { nbMois: 24, fin: aujourdhui }).catch(() => null) : Promise.resolve(null),
      droits.valider ? client.from('objectif_habilitation').select('employe_id, droit, revoque_le').eq('site', site) : Promise.resolve({ data: [], error: null }),
      droits.valider ? client.from('employees').select('id, nom, role').eq('site_id', site).eq('actif', true).in('role', ['manager', 'gerant']) : Promise.resolve({ data: [], error: null }),
      client.from('station_config').select('jours_fermes').eq('site', site).maybeSingle().then((r) => r, () => ({ data: null, error: true })),
    ]);
    return {
      aujourdhui, droits, joursFermes: cfg && !cfg.error && cfg.data ? cfg.data.jours_fermes : null, catalogue: cat.error ? [] : cat.data, objectifs: obj.error ? [] : obj.data,
      series: { litres: audits.error ? [] : T.joursLitresCompletsPiste(audits.data), boutique: audits.error ? [] : T.joursBoutiqueCompletsAudits(audits.data), fdj: fdj.error ? [] : T.joursCaFdjComplets(fdj.data), marge: marge || [] },
      habilitations: hab.error ? [] : hab.data, employes: emp.error ? [] : emp.data,
      erreurs: { catalogue: !!cat.error, objectifs: !!obj.error, audits: !!audits.error, fdj: !!fdj.error, marge: !marge },
    };
  }
  // Une action = un appel de fonction SQL existant, rien d'autre. Rend { ok } ou { ok:false, message } sans interpréter l'erreur.
  async function agir(client, site, action, p) {
    let r;
    if (action === 'proposer') r = await client.rpc('proposer_objectif', { p_site: site, p_indicateur: p.indicateur, p_horizon: p.horizon, p_debut: p.debut, p_cible: /^\d+(\.\d+)?$/.test(String(p.cible)) ? String(p.cible) : Number(p.cible), p_origine: 'gerant', p_motif: p.motif || null });
    else if (action === 'valider') r = await client.rpc('valider_objectif', { p_id: p.id, p_arbitrage: p.arbitrage || null });
    else if (action === 'retirer') r = await client.rpc('retirer_objectif', { p_id: p.id, p_motif: p.motif || 'Retiré depuis l\'écran des objectifs' });
    else if (action === 'accorder') r = await client.rpc('accorder_droit_objectif', { p_site: site, p_employe: p.employe, p_droit: p.droit });
    else if (action === 'revoquer') r = await client.rpc('revoquer_droit_objectif', { p_site: site, p_employe: p.employe, p_droit: p.droit });
    else return { ok: false, message: 'Action inconnue.' };
    return r.error ? { ok: false, message: r.error.message || 'Refusé.' } : { ok: true };
  }

  global.NexusObjectifsEcran = { INDICATEURS, SOURCES, accesPage, construireVue, rendre, rendreLigne, rendreDetails, rendrePropositions, rendreHistorique, rendreAnnee, enUnites, formaterUnites, SQUELETTE, charger, agir };
})(typeof window !== 'undefined' ? window : globalThis);
