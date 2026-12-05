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
    const annee = +aujourdhui.slice(0, 4);
    const veille = decaler(aujourdhui, -1);
    const jourCourant = +veille.slice(0, 4) === annee ? veille : null;
    const debutAnnee = annee + '-01-01', finAnnee = annee + '-12-31';
    const joursFermes = Mo.normaliserJoursFermes(entree.joursFermes);
    const methodeJours = joursFermes.length ? 'comptés sur les jours d\'ouverture de la station, hors ' + Mo.listeEnLettres(joursFermes) : 'comptés au calendrier faute de calendrier d\'ouverture renseigné pour la station';
    const cartes = INDICATEURS.map((id) => {
      const src = SOURCES[id];
      const cat = (entree.catalogue || []).find((c) => c.indicateur_id === id) || null;
      const carte = { id, titre: src.titre, unite: src.unite, decimales: src.decimales, source: src.source, aFiabiliser: !cat || cat.classe !== 'disponible', catalogue: !!cat };
      const lignes = (entree.objectifs || []).filter((o) => o.indicateur_id === id);
      const officiel = lignes.find((o) => o.statut === 'officiel' && o.horizon === 'annee' && String(o.periode_debut) === debutAnnee) || null;
      carte.propositions = lignes.filter((o) => o.statut === 'propose').map((o) => ({
        id: o.id, horizon: o.horizon, periode_debut: o.periode_debut, cible: Number(o.cible), motif: o.motif || null,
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
      return carte;
    });
    return { annee, jourCourant, cartes, droits: entree.droits || {}, habilitations: entree.habilitations || [], employes: entree.employes || [], erreurs: entree.erreurs || {} };
  }

  // ---------- rendu (gabarit HTML ; classes et jetons de la page, aucune couleur en dur) ----------
  function rendreCarte(c, droits) {
    const src = SOURCES[c.id];
    const bandeau = c.aFiabiliser ? (global.NexusBadgeEtat ? global.NexusBadgeEtat.gravite('a-verifier', { libelle: 'À fiabiliser' }) : '<span class="ob-etat" data-etat="a-fiabiliser">À fiabiliser</span>') : '';
    const realise = c.realise == null
      ? '<div class="ob-grand ob-nul">' + 'Non mesuré' + '</div>'
      : '<div class="ob-grand">' + esc(valeurAvecUnite(c.realise, src)) + '</div><div class="ob-lib">réalisé depuis le 1er janvier : ' + c.joursMesures + ' jours mesurés sur ' + c.joursEcoules + (c.joursMesures < c.joursEcoules ? '. Réalisé partiel, pas un cumul de l\'année complète.' : '.') + '</div>';
    const cible = c.cible == null ? '<div class="ob-ligne">Objectif annuel : aucun objectif officiel.</div>'
      : '<div class="ob-ligne">Objectif annuel : <b class="ob-mono">' + esc(valeurAvecUnite(c.cible, src)) + '</b></div>';
    const traj = c.trajectoire.etat === 'ok'
      ? '<div class="ob-ligne">Attendu à cette date : <span class="ob-mono">' + esc(valeurAvecUnite(c.trajectoire.attendu, src)) + '</span> · reste à réaliser : <span class="ob-mono">' + esc(valeurAvecUnite(c.trajectoire.reste_a_realiser, src)) + '</span></div>' : '';
    const prev = c.projection.etat !== 'trop_tot' ? '<div class="ob-ligne">Prévision à ce rythme, fin d\'année : <span class="ob-mono">' + esc(valeurAvecUnite(c.projection.projete, src)) + '</span></div>' : '';
    const phrases = '<p class="ob-phrase" data-situation="trajectoire">' + esc(c.phrase.trajectoire) + '</p>' + (c.phrase.projection ? '<p class="ob-phrase" data-situation="projection">' + esc(c.phrase.projection) + '</p>' : '');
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
    const props = c.propositions.length ? '<h4>En attente de validation</h4><ul class="ob-liste">' + c.propositions.map((p) =>
      '<li data-proposition="' + esc(p.id) + '"><span class="ob-mono">' + esc(valeurAvecUnite(p.cible, src)) + '</span> · ' + esc(p.horizon) + ' ' + esc(String(p.periode_debut).slice(0, 10)) + ' · <span class="ob-mention">' + esc(p.mention) + '</span>' +
      (droits.valider ? ' <button type="button" class="ob-btn" data-action="valider" data-id="' + esc(p.id) + '">Valider</button> <button type="button" class="ob-btn ob-btn-sec" data-action="retirer" data-id="' + esc(p.id) + '">Retirer</button>' : '') + '</li>').join('') + '</ul>' : '';
    return '<article class="ob-carte" data-indicateur="' + esc(c.id) + '" aria-label="' + esc(c.titre) + '"><header><h3>' + esc(c.titre) + '</h3>' + bandeau + '</header>' +
      realise + cible + traj + prev + phrases +
      '<details class="ob-details"><summary>Détails, révisions et source</summary>' + repart + rev + props + '<p class="ob-note">Méthode de la prévision : réalisé divisé par les jours mesurés, appliqué aux jours restants de l\'année, ' + esc(c.methodeJours) + '. Elle n\'est donnée qu\'à partir de la moitié de l\'année et de dix jours mesurés.</p><p class="ob-note">Source du réalisé : ' + esc(c.source) + (c.aFiabiliser ? ' Cette grandeur reste à fiabiliser : l\'objectif peut être posé sous arbitrage consigné.' : '') + '</p></details></article>';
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
    return alerte + '<div class="ob-grille">' + vue.cartes.map((c) => rendreCarte(c, vue.droits)).join('') + '</div>' +
      '<p class="ob-note">Le taux de marge se règle dans <a href="NEXUS-Produits-v1.html">Produits</a>. Trois notions restent séparées : l\'objectif (où je veux aller), la prévision (où j\'arrive à ce rythme) et le potentiel (ce que je pourrais gagner, présenté dans le Brief).</p>' +
      rendreProposer(vue) + rendreDroits(vue);
  }
  const SQUELETTE = '<div class="ob-grille nsk-sec" data-state="loading" aria-busy="true">' + [1, 2, 3, 4].map(() => '<div class="ob-carte"><div class="nsk" style="height:96px"></div></div>').join('') + '</div>';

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
    if (action === 'proposer') r = await client.rpc('proposer_objectif', { p_site: site, p_indicateur: p.indicateur, p_horizon: p.horizon, p_debut: p.debut, p_cible: Number(p.cible), p_origine: 'gerant', p_motif: p.motif || null });
    else if (action === 'valider') r = await client.rpc('valider_objectif', { p_id: p.id, p_arbitrage: p.arbitrage || null });
    else if (action === 'retirer') r = await client.rpc('retirer_objectif', { p_id: p.id, p_motif: p.motif || 'Retiré depuis l\'écran des objectifs' });
    else if (action === 'accorder') r = await client.rpc('accorder_droit_objectif', { p_site: site, p_employe: p.employe, p_droit: p.droit });
    else if (action === 'revoquer') r = await client.rpc('revoquer_droit_objectif', { p_site: site, p_employe: p.employe, p_droit: p.droit });
    else return { ok: false, message: 'Action inconnue.' };
    return r.error ? { ok: false, message: r.error.message || 'Refusé.' } : { ok: true };
  }

  global.NexusObjectifsEcran = { INDICATEURS, SOURCES, accesPage, construireVue, rendre, rendreCarte, SQUELETTE, charger, agir };
})(typeof window !== 'undefined' ? window : globalThis);
