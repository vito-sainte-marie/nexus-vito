// CARBURANT-JAUGEAGE-JOUR-FERME (fiche #782, option a retenue par le gérant) : un jour « Jour non travaillé » sans relevé reprend le niveau du
// relevé du lendemain matin. VALEUR DÉRIVÉE : rien n'est enregistré, aucune table n'est écrite, aucun moteur n'est modifié.
//
// Règles (fiche, sections 2 et 3) :
//   - on ne dérive que pour un jour non travaillé : motif « ferie » de station_fermetures (libellé « Jour non travaillé ») OU date récurrente
//     MM-JJ de station_config.jours_fermes. UNE seule fonction lit ces deux sources : chargerJoursNonTravailles ;
//   - garde : des ventes (audits_caisse) ou une livraison (visite de réception) enregistrées ce jour-là, ou un jour ouvert sans relevé entre ce
//     jour et le relevé suivant : rien n'est dérivé, l'écran le dit ;
//   - au-delà de 31 jours, le jour reste en attente (une fermeture ne se pose pas plus loin) ;
//   - point zéro certifié entre ce jour et le relevé suivant : rien n'est dérivé ;
//   - niveau repris carburant par carburant : un relevé incomplet ne dérive que les carburants renseignés ;
//   - l'écart ne se montre QUE le lendemain (carte du relevé) ; le jour fermé porte « aucune vente ce jour », sans écart ni statut.
// Les fonctions pures sont testées sans réseau ; la lecture se fait par le client Supabase de la page, avec REPLI SILENCIEUX (erreur = aucune
// dérivation, comportement actuel conservé). Aucune écriture : ce fichier n'appelle ni insert, ni update, ni upsert, ni rpc, ni delete.
(function (global) {
  'use strict';
  const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon'];   // même liste que nexus-carburant-marge-donnees.js (STATUTS_VISITE_EXCLUS), nexus-carburant-donnees.js (l. 236, 1623), nexus-reception-donnees.js (l. 243, 264), nexus-carburants-p0-fixes.js (l. 154), nexus-carburant-jour-ferme.js et nexus-prix-du-mois.js

  const FENETRE_JOURS = 31;
  const FUSEAU_REPLI = 'America/Martinique';
  const NOMS = { go: 'Gazole', sp95: 'Sans plomb 95', gnr: 'GNR' };
  const CLES = ['go', 'sp95', 'gnr'];

  // ---------- Dates (ISO AAAA-MM-JJ, calcul en UTC : jamais l'horloge ni le fuseau de l'appareil) ----------
  function decaler(iso, n) {
    const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function ecartJours(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  function jjmm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }

  // ---------- Source de fermeture (pures) ----------

  // Développe les fermetures de station_fermetures qui sont des « Jour non travaillé » (motif ferie), ACTIVES (aucune ligne qui les annule),
  // sur [de, a]. Ajout seul : une ligne dont annule_de désigne une autre l'annule.
  function joursDeStationFermetures(lignes, de, a) {
    const rows = Array.isArray(lignes) ? lignes : [];
    const annulees = new Set(rows.filter(r => r && r.annule_de).map(r => r.annule_de));
    const out = {};
    for (const r of rows) {
      if (!r || r.annule_de || annulees.has(r.id) || r.motif !== 'ferie' || !r.date_debut || !r.date_fin) continue;
      for (let d = r.date_debut, i = 0; d <= r.date_fin && i < 40; d = decaler(d, 1), i++) {
        if (d >= de && d <= a) out[d] = { source: 'station_fermetures', motif: 'ferie' };
      }
    }
    return out;
  }
  // jours_fermes : dates récurrentes « MM-JJ » de station_config. Une date de la liste vaut chaque année.
  function joursDeRecurrence(liste, de, a) {
    const out = {};
    if (!Array.isArray(liste) || !liste.length) return out;
    const set = new Set(liste.filter(x => typeof x === 'string'));
    for (let d = de, i = 0; d <= a && i < 400; d = decaler(d, 1), i++) {
      if (set.has(d.slice(5))) out[d] = { source: 'jours_fermes', motif: 'ferie' };
    }
    return out;
  }
  // Fusion des deux sources en UNE table de jours non travaillés (la fermeture explicite prime pour l'indication de source).
  function joursNonTravailles(lignesFermetures, joursFermesConfig, de, a) {
    return Object.assign({}, joursDeRecurrence(joursFermesConfig, de, a), joursDeStationFermetures(lignesFermetures, de, a));
  }

  // ---------- Règle de dérivation (pure) ----------

  function niveauxDuReleve(releve) {
    const go = (releve && releve.stock_reel_go_cuve1 != null && releve.stock_reel_go_cuve2 != null)
      ? Number(releve.stock_reel_go_cuve1) + Number(releve.stock_reel_go_cuve2) : null;
    const v = c => (releve && releve['stock_reel_' + c] != null && isFinite(Number(releve['stock_reel_' + c]))) ? Number(releve['stock_reel_' + c]) : null;
    return { go: (go != null && isFinite(go)) ? go : null, sp95: v('sp95'), gnr: v('gnr') };
  }
  function instantReleve(releve) { return (releve && (releve.mesure_le || releve.created_at)) || null; }

  // entree : { jours: [dates sans relevé à examiner], aujourdhuiISO, fermes: {date: ...}, ventesParJour: {date: litres}, livraisonsParJour: {date: n},
  //            relevesApres: [relevés triés par date croissante, tous postérieurs au premier jour examiné], pointsZero: [dates] }
  // Résultat : { [date]: { etat, ... } } avec etat parmi non_ferme, refus_activite, hors_delai, attente_releve, point_zero, derive.
  function deriverJours(entree) {
    const fermes = entree.fermes || {}, ventes = entree.ventesParJour || {}, livr = entree.livraisonsParJour || {};
    const releves = (entree.relevesApres || []).filter(r => r && r.date).slice().sort((x, y) => (x.date < y.date ? -1 : 1));
    const pz = entree.pointsZero || [];
    const activite = d => (Number(ventes[d]) > 0) || (Number(livr[d]) > 0);
    const res = {};
    (entree.jours || []).forEach(date => {
      if (!fermes[date]) { res[date] = { etat: 'non_ferme' }; return; }
      if (activite(date)) { res[date] = { etat: 'refus_activite', ventes: Number(ventes[date]) > 0, livraison: Number(livr[date]) > 0 }; return; }
      if (ecartJours(date, entree.aujourdhuiISO) > FENETRE_JOURS) { res[date] = { etat: 'hors_delai' }; return; }
      const suivant = releves.find(r => r.date > date) || null;
      if (!suivant) { res[date] = { etat: 'attente_releve', cause: 'releve_absent' }; return; }
      // Chaque jour de [date, relevé suivant[ doit être non travaillé et sans activité : sinon le relevé suivant contient des ventes d'un autre jour.
      for (let d = date; d < suivant.date; d = decaler(d, 1)) {
        if (!fermes[d]) { res[date] = { etat: 'attente_releve', cause: 'jour_ouvert_sans_releve', jour: d }; return; }
        if (activite(d)) { res[date] = { etat: d === date ? 'refus_activite' : 'attente_releve', cause: 'activite', jour: d }; return; }
      }
      if (pz.some(p => p >= date && p <= suivant.date)) { res[date] = { etat: 'point_zero' }; return; }
      const niveaux = niveauxDuReleve(suivant);
      const manquants = CLES.filter(c => niveaux[c] == null);
      if (manquants.length === CLES.length) { res[date] = { etat: 'attente_releve', cause: 'releve_incomplet' }; return; }
      res[date] = { etat: 'derive', niveaux, manquants, ventesJourL: 0, source: fermes[date].source, releve: { date: suivant.date, instant: instantReleve(suivant) } };
    });
    return res;
  }

  // ---------- Textes exacts de la fiche ----------

  function heureStation(instantISO, fuseau) {
    if (!instantISO) return '';
    const d = new Date(instantISO); if (isNaN(d.getTime())) return '';
    try {
      const f = new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau || FUSEAU_REPLI, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
      const p = {}; f.formatToParts(d).forEach(x => { p[x.type] = x.value; });
      return p.day + '/' + p.month + ' à ' + p.hour + ':' + p.minute;
    } catch (e) { return ''; }
  }
  function texteBandeau(r, fuseau) {
    if (!r) return '';
    if (r.etat === 'derive') {
      const quand = heureStation(r.releve.instant, fuseau) || jjmm(r.releve.date);
      return 'Jour non travaillé : niveau repris du relevé du ' + quand;
    }
    if (r.etat === 'attente_releve') return 'Jour non travaillé : le niveau sera repris du prochain relevé, pas encore saisi.';
    return '';
  }
  function texteRefus(date) {
    return 'Ventes ou livraison enregistrées un jour non travaillé : le niveau du ' + jjmm(date) + ' n\'est pas repris. Saisissez le jaugeage du ' + jjmm(date) + ' ou corrigez la fermeture.';
  }
  const TEXTE_AUCUNE_VENTE = 'aucune vente ce jour';

  function echapper(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function litres(n) { return Math.round(n).toLocaleString('fr-FR') + ' L'; }

  // Carte HTML du jour fermé (Pilotage et fiche du jour) : bandeau, puis par carburant « Niveau » et « Ventes du jour : aucune vente ce jour ».
  // JAMAIS de ligne « Écart » ni de statut : l'écart se lit une seule fois, sur le relevé du lendemain.
  function htmlCarteDerivee(date, r, fuseau) {
    let h = '<div class="jf-carte" data-jour-ferme="' + echapper(date) + '"><div class="jf-bandeau"><b>' + echapper(texteBandeau(r, fuseau)) + '.</b> Rien n\'est enregistré pour le ' + jjmm(date) + '.</div>';
    CLES.forEach(c => {
      const n = r.niveaux[c];
      h += '<div class="jf-carb"><span class="jf-nom">' + NOMS[c] + '</span>'
        + '<span class="jf-lbl">Niveau</span><span class="jf-val">' + (n == null ? 'non repris : relevé incomplet' : litres(n)) + '</span>'
        + '<span class="jf-lbl">Ventes du jour</span><span class="jf-val">' + TEXTE_AUCUNE_VENTE + '</span></div>';
    });
    return h + '</div>';
  }
  function htmlRefus(date) { return '<div class="jf-refus" role="alert" data-jour-ferme-refus="' + echapper(date) + '"><b>' + echapper(texteRefus(date)) + '</b></div>'; }

  const CSS = '.jf-carte{background:var(--panel-raised,var(--panel)); border:1px solid var(--hairline); border-radius:12px; padding:12px; margin:10px 0;}'
    + '.jf-bandeau{font-size:12.5px; line-height:1.45; margin-bottom:8px; color:var(--text);}'
    + '.jf-carb{display:grid; grid-template-columns:1fr auto; gap:2px 12px; border-top:1px solid var(--hairline); padding:6px 0; font-size:12.5px;}'
    + '.jf-nom{grid-column:1 / -1; font-weight:600; color:var(--text);}'
    + '.jf-lbl{color:var(--text-mid);} .jf-val{font-variant-numeric:tabular-nums; font-weight:600; text-align:right; color:var(--text);}'
    + '.jf-refus{background:var(--amber-dim,transparent); border:1px solid var(--amber); border-radius:10px; padding:10px 12px; margin:10px 0; font-size:12.5px; color:var(--amber);}';
  function poserStyle(doc) {
    if (!doc || doc.getElementById('nexus-jour-ferme-css')) return;
    const s = doc.createElement('style'); s.id = 'nexus-jour-ferme-css'; s.textContent = CSS; doc.head.appendChild(s);
  }

  // ---------- Lecture (UNE seule fonction lit les deux sources de fermeture) ----------

  async function chargerJoursNonTravailles(client, siteId, de, a) {
    const vide = { jours: {}, fuseau: null };
    try {
      const [fer, cfg] = await Promise.all([
        client.from('station_fermetures').select('id, date_debut, date_fin, motif, annule_de').eq('site', siteId),
        client.from('station_config').select('jours_fermes,fuseau_horaire').eq('site', siteId).maybeSingle(),
      ]);
      let lignes = (fer && !fer.error && Array.isArray(fer.data)) ? fer.data : [];
      let cfgData = (cfg && !cfg.error && cfg.data) ? cfg.data : null;
      if (!cfgData) {   // colonne jours_fermes absente ou lecture refusée : le fuseau seul, aucune récurrence
        const repli = await client.from('station_config').select('fuseau_horaire').eq('site', siteId).maybeSingle();
        cfgData = (repli && !repli.error && repli.data) ? repli.data : {};
      }
      return { jours: joursNonTravailles(lignes, cfgData.jours_fermes, de, a), fuseau: cfgData.fuseau_horaire || null };
    } catch (e) { return vide; }
  }

  // Dérivation complète pour des jours sans relevé. Retourne { resultats, fuseau } ; erreur = { resultats: {}, fuseau: null } (repli : rien dérivé).
  async function chargerDerivation(client, siteId, jours, aujourdhuiISO) {
    const repli = { resultats: {}, fuseau: null };
    try {
      const liste = (jours || []).slice().sort();
      if (!liste.length) return repli;
      const debut = liste[0];
      const fin = decaler(aujourdhuiISO, 0);
      const f = await chargerJoursNonTravailles(client, siteId, debut, fin);
      // Rien à lire de plus si aucun des jours examinés n'est non travaillé.
      if (!liste.some(d => f.jours[d])) return { resultats: {}, fuseau: f.fuseau };
      const [rel, aud, vis, pz] = await Promise.all([
        client.from('carburant_releves').select('date,mesure_le,created_at,stock_reel_go_cuve1,stock_reel_go_cuve2,stock_reel_sp95,stock_reel_gnr')
          .eq('site', siteId).gt('date', decaler(debut, -1)).order('date', { ascending: true }).limit(60),
        client.from('audits_caisse').select('date,litrage_gazole,litrage_sp95,litrage_gnr').eq('site', siteId).gte('date', debut).lte('date', fin).limit(2000),
        // STATUT-RECEPTIONS-LECTEURS : une visite en_cours ou annulee_doublon n'est pas une réception (elle ne crée pas de jour de réception).
        STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites').select('date_visite').eq('site', siteId).gte('date_visite', debut).lte('date_visite', fin)).limit(500),
        client.from('carburant_stock_references').select('date').eq('site', siteId).eq('type', 'initialisation').gte('date', debut).limit(50),
      ]);
      if ([rel, aud, vis].some(x => !x || x.error)) return { resultats: {}, fuseau: f.fuseau };   // lecture en échec : aucune dérivation
      const ventesParJour = {};
      (aud.data || []).forEach(l => {
        const s = (Number(l.litrage_gazole) || 0) + (Number(l.litrage_sp95) || 0) + (Number(l.litrage_gnr) || 0);
        ventesParJour[l.date] = (ventesParJour[l.date] || 0) + s;
      });
      const livraisonsParJour = {};
      (vis.data || []).forEach(v => { livraisonsParJour[v.date_visite] = (livraisonsParJour[v.date_visite] || 0) + 1; });
      // Les jours intermédiaires (entre un jour examiné et le relevé suivant) peuvent dépasser la liste : leurs fermetures sont déjà lues jusqu'à aujourd'hui.
      const resultats = deriverJours({
        jours: liste, aujourdhuiISO, fermes: f.jours, ventesParJour, livraisonsParJour,
        relevesApres: rel.data || [], pointsZero: (pz && !pz.error && pz.data ? pz.data : []).map(x => x.date),
      });
      return { resultats, fuseau: f.fuseau };
    } catch (e) { return repli; }
  }

  global.NexusCarburantJourFerme = {
    FENETRE_JOURS, TEXTE_AUCUNE_VENTE,
    joursDeStationFermetures, joursDeRecurrence, joursNonTravailles, deriverJours,
    texteBandeau, texteRefus, htmlCarteDerivee, htmlRefus, poserStyle,
    chargerJoursNonTravailles, chargerDerivation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusCarburantJourFerme;
})(typeof window !== 'undefined' ? window : globalThis);
