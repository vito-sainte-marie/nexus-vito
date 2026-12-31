// PRIX-DU-MOIS-HISTORISES, lot A (#788, fiche a33cdcae, décisions du gérant Q1 à Q10).
// Un seul écrivain et un seul lecteur du prix du mois, pour la carte de Pulse et pour Paramètres Station.
//
// ÉCRIT : une ligne par carburant dans carburant_tarifs_achat (un seul insert), puis, en parallèle pendant la
// transition (Q3), station_config.prix_carburants. Rien n'est jamais mis à jour ni supprimé dans l'historique.
// LU : chargerPrixALaDate, le tarif actif de chaque carburant à une date, par resoudreTarifActifParmi (moteur
// carburant) : aucune seconde règle de départage.
//
// Règles décidées (fiche, section 9) :
//   Q1  le prix d'achat est obligatoire pour enregistrer le mois ; l'enregistrement « vente seulement » n'existe que
//       tant que TRANSITION.venteSeule vaut vrai (retrait : passer l'indicateur à faux, puis supprimer le mode) ;
//   Q2  source_type = saisie_manager, source_reference = prix-du-mois:AAAA-MM ;
//   Q3  station_config.prix_carburants écrite en parallèle tant que TRANSITION.ecrireStationConfig vaut vrai ;
//   Q4  un mois non saisi ne donne jamais de repli silencieux : duMois vaut faux, l'appelant le dit ;
//   Q5  avertissement au-delà de 15 % de variation sur un prix, ou vente inférieure à l'achat ; confirmation requise ;
//   Q8  « N réceptions de ce mois gardent le prix précédent » : lecture seule, aucune revalorisation ;
//   Q9  un seul fournisseur : un prix par carburant et par date d'effet, aucune colonne fournisseur ;
//   Q10 fuseau de la station absent : l'enregistrement est REFUSÉ avec un message, jamais l'heure de l'appareil.
//
// Pureté : ce fichier ne lit ni l'horloge ni le fuseau de l'appareil. L'instant, le fuseau, le client de base et la
// fonction « jour dans un fuseau » (nexusJourDansFuseau, nexus-auth.js) sont fournis par l'appelant.
(function (global) {
  'use strict';

  const CLES = ['sp95', 'go', 'gnr'];
  // Les champs de la carte s'appellent sp, go, gnr ; la base dit sp95 (contrainte CHECK de la table).
  const CLE_BASE = { sp: 'sp95', go: 'go', gnr: 'gnr' };
  const CLES_CARTE = ['sp', 'go', 'gnr'];
  const NOM = { sp: 'Sans plomb (SP)', go: 'Gasoil (GO)', gnr: 'Gasoil non routier (GNR)' };
  const SEUIL_VARIATION = 0.15;
  const SEUIL_VARIATION_PCT = 15;
  const PRIX_MAX = 5;
  const LIMITE_LECTURE = 600;
  const SOURCE_TYPE = 'saisie_manager';
  const LOT_IDS = 100;
  const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon'];   // même liste que nexus-carburant-marge-donnees.js (STATUTS_VISITE_EXCLUS), nexus-carburant-donnees.js (l. 236, 1623), nexus-reception-donnees.js (l. 243, 264), nexus-carburants-p0-fixes.js (l. 154), nexus-carburant-jour-ferme.js et nexus-prix-du-mois.js

  // Transition (Q1, Q3). Un seul endroit à changer pour clore le parallèle.
  const TRANSITION = { venteSeule: true, ecrireStationConfig: true };

  const MOTIFS = {
    vide: 'Renseignez ce prix.',
    format: 'Écrivez un nombre, par exemple 1,712.',
    decimales_vente: 'Trois décimales au plus, par exemple 1,712.',
    decimales_achat: 'Cinq décimales au plus, par exemple 1,92108.',
    zero: 'Le prix doit être supérieur à zéro.',
    trop_grand: 'Ce prix dépasse 5,000 €/L : vérifiez la saisie.',
  };
  const MSG_FUSEAU = "Enregistrement impossible : le fuseau horaire de la station n'est pas connu. Le mois ne peut pas être déterminé sans lui. Prévenez NEXUS.";
  const MSG_INSTANT = "Enregistrement impossible : l'heure du moment n'est pas exploitable.";

  // Décimales permises : le prix d'ACHAT garde le prix en gros du fournisseur (cent-millième, ex. 1,92108), stocké SANS arrondi ;
  // le prix de VENTE reste au millième (affichage pompe). Comparaisons au cent-millionième entier : exactes, sans erreur flottante.
  const DECIMALES = { vente: 3, achat: 5 };
  const entier8 = (x) => Math.round(Number(x) * 1e8);

  // Lecture stricte d'un prix saisi (jamais parseFloat : « 1,45abc » n'est pas un prix).
  function lirePrix(texte, champ) {
    const max = DECIMALES[champ === 'achat' ? 'achat' : 'vente'];
    const t = texte == null ? '' : String(texte).trim();
    if (!t) return { ok: false, motif: 'vide', message: MOTIFS.vide };
    if (!/^\d{1,2}([.,]\d+)?$/.test(t)) return { ok: false, motif: 'format', message: MOTIFS.format };
    if (!new RegExp('^\\d{1,2}([.,]\\d{1,' + max + '})?$').test(t)) return { ok: false, motif: 'decimales', message: champ === 'achat' ? MOTIFS.decimales_achat : MOTIFS.decimales_vente };
    const v = Number(t.replace(',', '.'));
    if (!(v > 0)) return { ok: false, motif: 'zero', message: MOTIFS.zero };
    if (v > PRIX_MAX) return { ok: false, motif: 'trop_grand', message: MOTIFS.trop_grand };
    return { ok: true, valeur: v };
  }

  // Le mois de la STATION (AAAA-MM) à un instant. null quand le fuseau manque ou que l'instant est invalide :
  // jamais l'heure de l'appareil, jamais UTC. `jourDansFuseau` = nexusJourDansFuseau (nexus-auth.js).
  function moisDeLaStation(instant, fuseau, jourDansFuseau) {
    if (!fuseau || typeof jourDansFuseau !== 'function') return null;
    const jour = jourDansFuseau(instant, fuseau);
    return typeof jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour.slice(0, 7) : null;
  }
  function jourDeLaStation(instant, fuseau, jourDansFuseau) {
    if (!fuseau || typeof jourDansFuseau !== 'function') return null;
    const jour = jourDansFuseau(instant, fuseau);
    return typeof jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour : null;
  }
  // PRIX-DU-MOIS-TRANSITION : pendant la transition (TRANSITION.ecrireStationConfig), les prix saisis AVANT l'historique sont dans
  // station_config.prix_carburants (champ `mois`). Vrai quand ce champ est le mois de la STATION (jour fourni par jourDeLaStation, la même
  // fonction que la saisie) ET que les trois prix de vente sont présents : la carte ne réclame alors pas de saisie. Lecture seule, aucune règle de calcul.
  function prixEnregistresAvantHistorique(prixConfig, jour) {
    if (!TRANSITION.ecrireStationConfig || typeof jour !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) return false;
    if (!prixConfig || typeof prixConfig !== 'object' || prixConfig.mois !== jour.slice(0, 7)) return false;
    return CLES_CARTE.every((k) => { const v = prixConfig[k]; return v != null && v !== '' && isFinite(Number(v)) && Number(v) > 0; });
  }
  // « Rappel du 1er du mois » n'a de sens que le 1er du mois de la station.
  function estPremierDuMois(jour) { return typeof jour === 'string' && /^\d{4}-\d{2}-01$/.test(jour); }
  function moisSuivant(mois) {
    const a = Number(mois.slice(0, 4)), m = Number(mois.slice(5, 7));
    return m === 12 ? (a + 1) + '-01' : a + '-' + String(m + 1).padStart(2, '0');
  }

  // textes : { sp: { vente, achat }, go: {...}, gnr: {...} } (chaînes saisies).
  // actifs : { sp95, go, gnr } rendus par chargerPrixALaDate (ou null).
  // mode : 'complet' (vente et achat) ou 'vente_seule' (transition).
  function evaluerSaisie(textes, actifs, mode) {
    const venteSeule = mode === 'vente_seule';
    const erreurs = [];
    const valeurs = {};
    CLES_CARTE.forEach((c) => {
      const t = (textes && textes[c]) || {};
      const champs = venteSeule ? ['vente'] : ['vente', 'achat'];
      champs.forEach((champ) => {
        const r = lirePrix(t[champ], champ);
        if (!r.ok) erreurs.push({ carburant: c, champ, motif: r.motif, message: NOM[c] + ' : ' + r.message.charAt(0).toLowerCase() + r.message.slice(1) });
        else { valeurs[c] = valeurs[c] || {}; valeurs[c][champ] = r.valeur; }
      });
    });
    const avertissements = [];
    if (!erreurs.length) {
      CLES_CARTE.forEach((c) => {
        const v = valeurs[c];
        const actif = actifs && actifs[CLE_BASE[c]];
        ['vente', 'achat'].forEach((champ) => {
          if (v[champ] == null || !actif) return;
          const ancien = champ === 'vente' ? actif.vente : actif.achat;
          if (!(ancien > 0)) return;
          // Millièmes entiers : « plus de 15 % » est exact, sans erreur d'arrondi flottant à la frontière.
          const n = entier8(v[champ]), o = entier8(ancien);
          if (Math.abs(n - o) * 100 > SEUIL_VARIATION_PCT * o) {
            avertissements.push({ carburant: c, champ, type: 'variation', message: NOM[c] + ' : le prix de ' + (champ === 'vente' ? 'vente' : "l'achat") + ' varie de plus de 15 % par rapport au tarif actif (' + formaterPrix(ancien, champ) + ' à ' + formaterPrix(v[champ], champ) + ' €/L).' });
          }
        });
        if (v.achat != null && entier8(v.vente) < entier8(v.achat)) {
          avertissements.push({ carburant: c, champ: 'vente', type: 'vente_sous_achat', message: NOM[c] + " : le prix de vente (" + formaterPrix(v.vente) + ") est inférieur au prix d'achat (" + formaterPrix(v.achat, 'achat') + ') €/L.' });
        }
      });
    }
    return { erreurs, valeurs, avertissements };
  }

  // Vente : trois décimales. Achat : toutes les décimales saisies jusqu'à cinq, au moins trois (1,712 ; 1,92108).
  function formaterPrix(x, champ) {
    let t = Number(x).toFixed(champ === 'achat' ? 5 : 3);
    if (champ === 'achat') t = t.replace(/0{1,2}$/, '');
    return t.replace('.', ',');
  }

  // Les lignes à ajouter à l'historique. La première saisie du mois écrit les trois carburants ; une correction
  // n'écrit que ceux dont un prix a changé par rapport au tarif actif du mois (fiche, 2.3).
  function lignesAEcrire(valeurs, actifs, mois, siteId, employeId) {
    const lignes = [];
    CLES_CARTE.forEach((c) => {
      const v = valeurs[c];
      const actif = actifs && actifs[CLE_BASE[c]];
      const inchange = actif && actif.duMois && actif.vente != null && actif.achat != null
        && entier8(actif.vente) === entier8(v.vente) && entier8(actif.achat) === entier8(v.achat);
      if (inchange) return;
      lignes.push({
        site: siteId,
        carburant: CLE_BASE[c],
        date_effet: mois + '-01',
        date_fin: null,
        prix_achat_par_litre: v.achat,
        prix_vente_par_litre: v.vente,
        source_type: SOURCE_TYPE,
        source_reference: 'prix-du-mois:' + mois,
        created_by: employeId || null,
      });
    });
    return lignes;
  }

  function moteurDe(deps) {
    const m = (deps && deps.moteur) || global.NexusCarburantMoteur;
    if (!m || typeof m.resoudreTarifActifParmi !== 'function') throw new Error('prix_du_mois : moteur carburant absent');
    return m;
  }

  // Le tarif actif de chaque carburant à une date (jour de la station). Rend { sp95, go, gnr }, chacun
  // { vente, achat, dateEffet, sourceType, id, duMois } ou null. duMois : la date d'effet tombe dans le mois de la
  // date demandée. Lève une erreur si la lecture échoue : une absence n'est jamais confondue avec une panne.
  async function chargerPrixALaDate(client, siteId, dateISO, deps) {
    if (!client || !siteId || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateISO || ''))) throw new Error('prix_du_mois : site ou date invalide');
    const moteur = moteurDe(deps);
    const { data, error } = await client.from('carburant_tarifs_achat')
      .select('id, carburant, date_effet, created_at, prix_achat_par_litre, prix_vente_par_litre, source_type')
      .eq('site', siteId).in('carburant', CLES).lte('date_effet', dateISO)
      .order('date_effet', { ascending: false }).order('created_at', { ascending: false })
      .limit(LIMITE_LECTURE);
    if (error) throw new Error('prix_du_mois : lecture des tarifs impossible');
    const lignes = data || [];
    const sortie = {};
    CLES.forEach((cle) => {
      const t = moteur.resoudreTarifActifParmi(lignes.filter((l) => l.carburant === cle), dateISO);
      sortie[cle] = t ? {
        id: t.id,
        vente: t.prix_vente_par_litre == null ? null : Number(t.prix_vente_par_litre),
        achat: t.prix_achat_par_litre == null ? null : Number(t.prix_achat_par_litre),
        dateEffet: t.date_effet,
        sourceType: t.source_type || null,
        duMois: String(t.date_effet).slice(0, 7) === dateISO.slice(0, 7),
      } : null;
    });
    return sortie;
  }

  // Q8 (a) : nombre de réceptions du mois dont le coût vient d'un tarif d'un autre mois. Lecture seule.
  async function compterReceptionsAuPrixPrecedent(client, siteId, mois) {
    const debut = mois + '-01', fin = moisSuivant(mois) + '-01';
    // STATUT-RECEPTIONS-LECTEURS : une visite en_cours ou annulee_doublon n'est pas une réception : elle n'entre pas dans le décompte.
    const v = await STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites').select('id').eq('site', siteId).gte('date_visite', debut).lt('date_visite', fin));
    if (v.error) throw new Error('prix_du_mois : lecture des réceptions impossible');
    const visites = (v.data || []).map((x) => x.id);
    if (!visites.length) return 0;
    const t = await client.from('carburant_tarifs_achat').select('id').eq('site', siteId).gte('date_effet', debut).lt('date_effet', fin);
    if (t.error) throw new Error('prix_du_mois : lecture des tarifs du mois impossible');
    const duMois = new Set((t.data || []).map((x) => x.id));
    let compte = 0;
    for (let i = 0; i < visites.length; i += LOT_IDS) {
      const l = await client.from('carburant_reception_visite_lignes').select('id, prix_achat_source_id, prix_achat_override')
        .eq('site', siteId).in('visite_id', visites.slice(i, i + LOT_IDS));
      if (l.error) throw new Error('prix_du_mois : lecture des lignes de réception impossible');
      (l.data || []).forEach((x) => { if (!x.prix_achat_override && x.prix_achat_source_id && !duMois.has(x.prix_achat_source_id)) compte++; });
    }
    return compte;
  }

  // Le geste d'enregistrement. ctx : { client, siteId, employeId, instant, fuseau, jourDansFuseau, textes, mode,
  //   confirme, moteur }. Rend toujours un objet { statut, message, ... } : jamais d'exception pour un cas métier.
  // statut : refus_fuseau | refus_instant | erreurs | confirmation | echec_lecture | echec_historique |
  //          echec_config | ok
  // Cause technique réelle (message, code, hint) ajoutée au message montré au manager : un signalement par capture d'écran suffit à diagnostiquer
  // (anomalie terrain du 01/10/2026). Jamais le mot « undefined » ; à défaut de message, le code.
  function detailErreur(err) {
    if (!err) return '';
    const parts = [];
    if (err.message) parts.push(String(err.message));
    if (err.code && !(err.message && String(err.message).indexOf(String(err.code)) !== -1)) parts.push('code ' + err.code);
    if (err.hint) parts.push(String(err.hint));
    return parts.length ? ' Détail : ' + parts.join(' ; ') : '';
  }

  async function enregistrerPrixDuMois(ctx) {
    const mode = ctx.mode === 'vente_seule' && TRANSITION.venteSeule ? 'vente_seule' : 'complet';
    if (Object.prototype.toString.call(ctx.instant) !== '[object Date]' || isNaN(ctx.instant.getTime())) return { statut: 'refus_instant', message: MSG_INSTANT };
    const jour = jourDeLaStation(ctx.instant, ctx.fuseau, ctx.jourDansFuseau);
    if (!jour) return { statut: 'refus_fuseau', message: MSG_FUSEAU };
    const mois = jour.slice(0, 7);

    let actifs = null;
    try { actifs = await chargerPrixALaDate(ctx.client, ctx.siteId, jour, ctx); }
    catch (e) { return { statut: 'echec_lecture', mois, message: 'Les tarifs en vigueur ne peuvent pas être lus : rien n\'est enregistré. Réessayez.' + detailErreur(e) }; }

    const ev = evaluerSaisie(ctx.textes, actifs, mode);
    if (ev.erreurs.length) return { statut: 'erreurs', mois, erreurs: ev.erreurs, message: ev.erreurs.length === 1 ? ev.erreurs[0].message : 'Corrigez les ' + ev.erreurs.length + ' champs signalés : rien n\'est enregistré.' };
    if (ev.avertissements.length && !ctx.confirme) return { statut: 'confirmation', mois, avertissements: ev.avertissements, message: 'Vérifiez ces prix avant de confirmer.' };

    let lignesEcrites = 0;
    if (mode === 'complet') {
      const lignes = lignesAEcrire(ev.valeurs, actifs, mois, ctx.siteId, ctx.employeId);
      if (lignes.length) {
        const r = await ctx.client.from('carburant_tarifs_achat').insert(lignes).select();
        if (r.error) return { statut: 'echec_historique', mois, message: "L'historique des prix n'a pas été enregistré : rien n'est modifié. Réessayez." + detailErreur(r.error) };
        lignesEcrites = lignes.length;
      }
    }
    if (TRANSITION.ecrireStationConfig) {
      const prix = { mois, sp: ev.valeurs.sp.vente, go: ev.valeurs.go.vente, gnr: ev.valeurs.gnr.vente, maj_le: ctx.instant.toISOString() };
      const r = await ctx.client.from('station_config').upsert(
        { site: ctx.siteId, prix_carburants: prix, updated_at: ctx.instant.toISOString() },
        { onConflict: 'site' }
      );
      // La lecture partagée de la page (NexusStationConfig) ne doit pas resservir les anciens prix après l'écriture.
      if (typeof NexusStationConfig !== 'undefined' && NexusStationConfig && NexusStationConfig.invalider) NexusStationConfig.invalider(ctx.siteId);
      if (r.error) return { statut: 'echec_config', mois, lignesEcrites, historiqueMisAJour: lignesEcrites > 0 || mode === 'complet', message: mode === 'complet' ? "Les prix sont dans l'historique, mais pas dans la configuration de la station. Appuyez de nouveau sur Enregistrer pour terminer." + detailErreur(r.error) : 'Les prix de vente n\'ont pas été enregistrés. Réessayez.' + detailErreur(r.error) };
    }
    let receptions = null;
    if (mode === 'complet') { try { receptions = await compterReceptionsAuPrixPrecedent(ctx.client, ctx.siteId, mois); } catch (e) { receptions = null; } }
    return {
      statut: 'ok', mois, mode, lignesEcrites,
      historiqueMisAJour: mode === 'complet',
      receptionsPrixPrecedent: receptions,
      message: mode === 'complet' ? 'Prix enregistrés pour ce mois.' : "Prix de vente enregistrés. L'historique n'est pas mis à jour.",
    };
  }

  const API = {
    CLES, CLES_CARTE, CLE_BASE, NOM, SEUIL_VARIATION, PRIX_MAX, SOURCE_TYPE, TRANSITION, MSG_FUSEAU,
    lirePrix, DECIMALES, moisDeLaStation, jourDeLaStation, moisSuivant, prixEnregistresAvantHistorique, estPremierDuMois, evaluerSaisie, lignesAEcrire, formaterPrix,
    chargerPrixALaDate, compterReceptionsAuPrixPrecedent, enregistrerPrixDuMois,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.NexusPrixDuMois = API;
})(typeof window !== 'undefined' ? window : globalThis);
