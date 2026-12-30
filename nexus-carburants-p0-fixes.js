// NEXUS Carburants — correctifs P0 isolés (31/08/2026)
// Branche audit-carburants-p0-20260831 uniquement.
//
// Doctrine :
// - le relevé quotidien reste le jaugeage d'ouverture ;
// - une réception postérieure n'écrase jamais cette ancre ;
// - les quantités BL de Réception alimentent les calculs sans ressaisie ;
// - aucune vente intrajournalière n'est inventée tant qu'Insite360 ne fournit
//   pas de volumes réellement horodatés ;
// - une réception physiquement dupliquée/suspecte bloque la sommation
//   automatique plutôt que d'être corrigée silencieusement ;
// - un carburant non calculable ou à consommation nulle ne sert jamais à
//   compléter automatiquement un camion.
(function (global) {
  'use strict';

  var INSTALLE = false;
  var TIMER = null;

  function dateSuivanteISO(dateISO) {
    var d = new Date(dateISO + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function dateMoinsJoursISO(dateISO, jours) {
    var d = new Date(dateISO + 'T12:00:00');
    d.setDate(d.getDate() - jours);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function n(v) {
    return v == null || v === '' ? null : Number(v);
  }

  function cleMesure(m) {
    return [m.carburant || '', m.cuve_id || '', n(m.jaugeage_avant_l), n(m.jaugeage_apres_l)].join(':');
  }

  function cleLigne(l) {
    return [l.carburant || '', n(l.quantite_bl_l)].join(':');
  }

  function litresIdentiques(a, b) {
    return ['litrage_gazole', 'litrage_sp95', 'litrage_gnr'].every(function (champ) {
      var av = a ? a[champ] : null;
      var bv = b ? b[champ] : null;
      return (av == null && bv == null) || Number(av) === Number(bv);
    });
  }

  // Qualification d'UNE journée de ventes (extraite le 28/12/2026 de chargerHistoriqueVentesQualifie, sans changer ses résultats :
  // la prévision de commande et la vue « Jours en baisse » de Pilotage lisent la MÊME règle, jamais deux copies).
  // Fonctions pures, sans lecture ni écriture ; exposées dès le chargement du fichier (NexusCarburantsQualification),
  // avant même l'installation de la couche P0.
  function quartsAttendusDepuisHoraires(horaires) {
    var quartsAttendus = Object.keys(horaires || {})
      .map(function (k) { var m = /^quart(\d+)$/i.exec(k); return m ? m[1] : null; })
      .filter(Boolean)
      .sort();
    if (!quartsAttendus.length) quartsAttendus = ['1', '2'];
    return quartsAttendus;
  }

  var CHAMPS_LITRAGE = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };

  // lignes : les lignes audits_caisse d'UNE date. Rend { ventes, qualite, quartsAttendus, quartsPresents } (forme historique)
  // plus, en ajout, quartsManquants (quarts attendus sans exactement une ligne) et litrageAbsent (carburants dont un quart
  // attendu n'a pas de litrage, journée par ailleurs complète).
  function qualifierJourVentes(lignes, quartsAttendus) {
    var parQuart = {};
    (lignes || []).forEach(function (l) {
      var q = String(l.quart);
      if (!parQuart[q]) parQuart[q] = [];
      parQuart[q].push(l);
    });
    var couvertureComplete = quartsAttendus.every(function (q) { return parQuart[q] && parQuart[q].length === 1; });
    var lignesAttendues = couvertureComplete ? quartsAttendus.map(function (q) { return parQuart[q][0]; }) : [];
    var suspicionDuplication = couvertureComplete && lignesAttendues.length >= 2
      && lignesAttendues.slice(1).every(function (l) { return litresIdentiques(lignesAttendues[0], l); });
    var ventes = {};
    var litrageAbsent = [];
    Object.keys(CHAMPS_LITRAGE).forEach(function (cle) {
      var champ = CHAMPS_LITRAGE[cle];
      if (!couvertureComplete || suspicionDuplication || lignesAttendues.some(function (l) { return l[champ] == null; })) {
        ventes[cle] = null;
        if (couvertureComplete && !suspicionDuplication) litrageAbsent.push(cle);
      } else {
        ventes[cle] = lignesAttendues.reduce(function (s, l) { return s + Number(l[champ]); }, 0);
      }
    });
    return {
      ventes: ventes,
      qualite: suspicionDuplication ? 'suspicion_duplication' : (couvertureComplete ? 'complete' : 'partielle'),
      quartsAttendus: quartsAttendus.length,
      quartsPresents: (lignes || []).length,
      quartsManquants: quartsAttendus.filter(function (q) { return !parQuart[q] || parQuart[q].length !== 1; }),
      litrageAbsent: litrageAbsent,
    };
  }

  global.NexusCarburantsQualification = {
    quartsAttendusDepuisHoraires: quartsAttendusDepuisHoraires,
    qualifierJourVentes: qualifierJourVentes,
  };

  // Charge les réceptions terminées sur [dateDebutIncluse, dateFinExclue),
  // somme les BL par carburant et détecte une signature physique strictement
  // identique entre deux visites distinctes le même jour. Une telle signature
  // est une EXCEPTION À ARBITRER, jamais une autorisation de doubler le BL.

  // RECEPTION-ECART-DECISION : les décisions du manager sur une ligne à rapprocher (table carburant_reception_decisions, ajout seul).
  // REPLI SILENCIEUX : table ou fonction absente, droit refusé, erreur réseau = aucune décision, donc le drapeau reste levé comme avant.
  async function chargerDecisionsReception(client, visiteIds) {
    try {
      var ids = (visiteIds || []).slice(-50);
      if (!ids.length || !client.rpc) return [];
      var r = await client.rpc('reception_decisions_lire', { p_visites: ids });
      if (!r || r.error || !Array.isArray(r.data)) return [];
      return r.data;
    } catch (e) { return []; }
  }

  // Le drapeau « réception à rapprocher » du moteur de commande n'est levé que par une décision « expliqué : température, BL ou autre ».
  // La règle est UNE fonction pure du moteur de réception (jamais une seconde copie ici) ; moteur absent = comportement d'avant (drapeau levé).
  function ligneGardeLeDrapeauCommande(ligne, decisions) {
    var M = global.NexusReceptionMoteur;
    if (!M || typeof M.ligneGardeLeDrapeau !== 'function') return true;
    return M.ligneGardeLeDrapeau(ligne, M.decisionsDeLaLigne(decisions, ligne.id));
  }

  // COMMANDE-ECHUE (règle de l'heure) : le jaugeage d'ouverture est un stock PHYSIQUE. Une réception terminée AVANT lui y est déjà ; une
  // réception terminée APRÈS lui n'y est pas encore. Fonction pure, deux horodatages déjà en base (carburant_reception_visites.heure_fin,
  // carburant_releves.mesure_le). Heure absente, jaugeage sans instant, ou instant APPROXIMÉ (origine 'manager' : mesure_le = created_at,
  // faute de mieux) : 'inconnu', rien n'est jamais deviné. Instants égaux : la réception est dans le jaugeage ('avant').
  function ordreVisiteJaugeage(heureFinVisite, mesureLeJaugeage, origineJaugeage) {
    var t = Date.parse(heureFinVisite || ''), j = Date.parse(mesureLeJaugeage || '');
    if (!isFinite(t) || !isFinite(j) || origineJaugeage === 'manager') return 'inconnu';
    return t > j ? 'apres' : 'avant';
  }

  async function chargerLivraisonsDocumentaires(client, siteId, dateDebutIncluse, dateFinExclue, ancre) {
    var zero = { go: 0, sp95: 0, gnr: 0 };
    if (!dateDebutIncluse || !dateFinExclue || dateDebutIncluse >= dateFinExclue) {
      return { volumes: zero, ambigus: {}, aRapprocher: {}, visites: [], aDesVisites: false };
    }

    var qVisites = await client.from('carburant_reception_visites')
      .select('id,date_visite,heure_debut,heure_fin,statut')
      .eq('site', siteId)
      .gte('date_visite', dateDebutIncluse)
      .lt('date_visite', dateFinExclue)
      .neq('statut', 'en_cours')
      .neq('statut', 'annulee_doublon')
      .order('date_visite', { ascending: true })
      .order('heure_debut', { ascending: true });
    if (qVisites.error) {
      console.error('P0 — chargement réceptions documentaires:', qVisites.error);
      return { volumes: zero, ambigus: { global: true }, aRapprocher: {}, visites: [], aDesVisites: false, error: qVisites.error };
    }
    var visites = qVisites.data || [];
    if (!visites.length) return { volumes: zero, ambigus: {}, aRapprocher: {}, visites: [], aDesVisites: false };

    var ids = visites.map(function (v) { return v.id; });
    var resultats = await Promise.all([
      client.from('carburant_reception_visite_lignes')
        .select('id,visite_id,carburant,quantite_bl_l,statut')
        .in('visite_id', ids),
      client.from('carburant_reception_mesures')
        .select('visite_id,carburant,cuve_id,jaugeage_avant_l,jaugeage_apres_l')
        .in('visite_id', ids),
      chargerDecisionsReception(client, ids),
    ]);
    var qLignes = resultats[0], qMesures = resultats[1], decisionsReception = resultats[2] || [];
    if (qLignes.error || qMesures.error) {
      console.error('P0 — détail réceptions documentaires:', qLignes.error || qMesures.error);
      return { volumes: zero, ambigus: { global: true }, aRapprocher: {}, visites: visites, aDesVisites: true, error: qLignes.error || qMesures.error };
    }

    var lignes = qLignes.data || [];
    var mesures = qMesures.data || [];
    var lignesParVisite = {}, mesuresParVisite = {};
    ids.forEach(function (id) { lignesParVisite[id] = []; mesuresParVisite[id] = []; });
    lignes.forEach(function (l) { if (lignesParVisite[l.visite_id]) lignesParVisite[l.visite_id].push(l); });
    mesures.forEach(function (m) { if (mesuresParVisite[m.visite_id]) mesuresParVisite[m.visite_id].push(m); });

    var empreintes = {};
    visites.forEach(function (v) {
      var lignesCle = (lignesParVisite[v.id] || []).map(cleLigne).sort().join('|');
      var mesuresCle = (mesuresParVisite[v.id] || []).map(cleMesure).sort().join('|');
      var fp = v.date_visite + '#' + lignesCle + '#' + mesuresCle;
      if (!empreintes[fp]) empreintes[fp] = [];
      empreintes[fp].push(v.id);
    });

    var visitesAmbigues = new Set();
    Object.keys(empreintes).forEach(function (fp) {
      if (empreintes[fp].length > 1) empreintes[fp].forEach(function (id) { visitesAmbigues.add(id); });
    });

    var ambigus = {};
    var aRapprocher = {};
    lignes.forEach(function (l) {
      if (visitesAmbigues.has(l.visite_id) && l.carburant) ambigus[l.carburant] = true;
      if (l.statut === 'a_rapprocher' && l.carburant && ligneGardeLeDrapeauCommande(l, decisionsReception)) aRapprocher[l.carburant] = true;
    });

    // Règle de l'heure : seulement quand l'appelant donne l'ancre (jaugeage utilisé). Sans ancre : comportement d'avant.
    var ordreVisite = {}, dejaDansJaugeageL = {}, ordreInconnu = {}, visitesParCarburant = {};
    if (ancre) {
      visites.forEach(function (v) { ordreVisite[v.id] = ordreVisiteJaugeage(v.heure_fin, ancre.mesureLe, ancre.origine); });
      lignes.forEach(function (l) {
        if (l.carburant && ordreVisite[l.visite_id] === 'inconnu') { ambigus[l.carburant] = true; ordreInconnu[l.carburant] = true; }
      });
    }
    var receptionsParCarburant = {};
    if (ancre) {
      lignes.forEach(function (l) {
        var q = n(l.quantite_bl_l);
        if (!l.carburant || q == null) return;
        var v = visites.filter(function (x) { return x.id === l.visite_id; })[0];
        if (!v) return;
        (receptionsParCarburant[l.carburant] = receptionsParCarburant[l.carburant] || []).push({ visiteId: v.id, dateVisite: v.date_visite, heureFin: v.heure_fin || null, litres: q, ordre: ordreVisite[v.id] });
      });
    }
    var volumes = { go: 0, sp95: 0, gnr: 0 };
    lignes.forEach(function (l) {
      if (!l.carburant || ambigus[l.carburant]) return;
      var qte = n(l.quantite_bl_l);
      if (ancre && ordreVisite[l.visite_id] === 'avant') { if (qte != null) dejaDansJaugeageL[l.carburant] = (dejaDansJaugeageL[l.carburant] || 0) + qte; return; }
      if (qte != null) volumes[l.carburant] = (volumes[l.carburant] || 0) + qte;
      if (ancre && qte != null) {
        var v = visites.filter(function (x) { return x.id === l.visite_id; })[0];
        if (v) (visitesParCarburant[l.carburant] = visitesParCarburant[l.carburant] || []).push({ id: v.id, date_visite: v.date_visite, heure_fin: v.heure_fin || null });
      }
    });

    return {
      volumes: volumes,
      ambigus: ambigus,
      aRapprocher: aRapprocher,
      visites: visites,
      visitesAmbigues: Array.from(visitesAmbigues),
      aDesVisites: true,
      dejaDansJaugeageL: dejaDansJaugeageL,
      ordreInconnu: ordreInconnu,
      visitesParCarburant: visitesParCarburant,
      receptionsParCarburant: receptionsParCarburant,
    };
  }

  // Historique journalier qualifié pour la prévision : une journée n'est
  // exploitable que si tous les quarts configurés existent et si le litrage
  // du carburant est renseigné sur chacun. Un Q1=Q2 strictement identique sur
  // les trois carburants est conservé comme observation, mais exclu du calcul
  // tant que la suspicion de duplication n'est pas arbitrée.
  async function chargerHistoriqueVentesQualifie(client, siteId, dateFinExclusiveISO, joursHistorique) {
    var debutISO = dateMoinsJoursISO(dateFinExclusiveISO, joursHistorique || 180);
    var resultats = await Promise.all([
      (window.NexusStationConfig ? window.NexusStationConfig.colonnes(client, siteId, ['horaires']) : client.from('station_config').select('horaires').eq('site', siteId).maybeSingle()),
      client.from('audits_caisse')
        .select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr')
        .eq('site', siteId).gte('date', debutISO).lt('date', dateFinExclusiveISO),
    ]);
    var qConfig = resultats[0], qVentes = resultats[1];
    if (qVentes.error) {
      console.error('P0 — historique ventes qualifié:', qVentes.error);
      return [];
    }

    var horaires = qConfig && !qConfig.error && qConfig.data ? (qConfig.data.horaires || {}) : {};
    var quartsAttendus = quartsAttendusDepuisHoraires(horaires);

    var parDate = {};
    (qVentes.data || []).forEach(function (l) {
      if (!parDate[l.date]) parDate[l.date] = [];
      parDate[l.date].push(l);
    });

    return Object.keys(parDate).sort().map(function (date) {
      var q = qualifierJourVentes(parDate[date], quartsAttendus);
      return {
        date: date,
        ventes: q.ventes,
        qualite: q.qualite,
        quartsAttendus: q.quartsAttendus,
        quartsPresents: q.quartsPresents,
      };
    });
  }

  function construireEvaluationGlobaleSecurisee(MC, args) {
    var toutes = args.evaluationsParCarburant || {};
    var eligibles = {};
    var caps = {};
    Object.keys(toutes).forEach(function (cle) {
      var ev = toutes[cle];
      var conso = ev ? Number(ev.consommationMoyenneJour) : NaN;
      if (!ev || ev.etat === 'non_calculable' || !Number.isFinite(conso) || conso <= 0) return;
      eligibles[cle] = ev;
      if (args.capacitesDisponiblesL && args.capacitesDisponiblesL[cle] != null) caps[cle] = args.capacitesDisponiblesL[cle];
    });

    var resultat = MC.construireEvaluationGlobale({
      evaluationsParCarburant: eligibles,
      config: args.config,
      capacitesDisponiblesL: caps,
      viserCamionComplet: args.viserCamionComplet,
    });
    resultat.parCarburant = toutes;
    resultat.etatGlobal = MC.determinerEtatGlobal(toutes);
    resultat.carburantsExclusCompletion = Object.keys(toutes).filter(function (c) { return !eligibles[c]; });
    return resultat;
  }

  function installer() {
    if (INSTALLE) return true;
    var NCD = global.NexusCarburantDonnees;
    var CMD = global.NexusCarburantCommandeDonnees;
    var M = global.NexusCarburantMoteur;
    var MC = global.NexusCarburantCommandeMoteur;
    if (!NCD || !CMD || !M || !MC) return false;

    var originalControleJour = NCD.chargerControleJour;
    var originalStockCommande = CMD.chargerStockEtFiabiliteParCarburant;
    var originalEvaluerCommandeSite = CMD.evaluerCommandeCarburantSite;

    // 1) Réception -> relevé : neutralise l'ancien pont destructif.
    // Le stock post-livraison reste disponible via les tables Réception et
    // stockPhysiquePostLivraison(), mais la ligne carburant_releves du matin
    // demeure l'ancre métier.
    NCD.enregistrerReleveDepuisReceptionLivraison = async function (client, siteId, args) {
      var date = args && args.date;
      var releve = date ? await NCD.chargerReleveDuJour(client, siteId, date) : null;
      return {
        ok: true,
        dejaAJour: true,
        pontNeutralise: true,
        releve: releve,
        message: "Réception conservée comme preuve séparée ; relevé d'ouverture inchangé.",
      };
    };

    // 2) Contrôle inter-relevés : la livraison vient directement des BL des
    // réceptions terminées depuis l'ancre précédente. Aucun recopiage dans
    // carburant_releves n'est nécessaire.
    NCD.chargerControleJour = async function (client, siteId, date) {
      var base = await originalControleJour(client, siteId, date);
      if (!base || base.aucunReleve || !base.parCarburant) return base;
      if (base.referenceCertifieeCeJour || base.ancreEstPointZero) return base;

      var dateAncre = base.dateDernierReleve;
      if (!dateAncre) return base;
      var docs = await chargerLivraisonsDocumentaires(client, siteId, dateAncre, date);
      var parCarburant = {};

      Object.keys(base.parCarburant).forEach(function (cle) {
        var r = base.parCarburant[cle];
        if (!r) { parCarburant[cle] = r; return; }
        if (docs.ambigus.global || docs.ambigus[cle]) {
          parCarburant[cle] = Object.assign({}, r, {
            theorique: null,
            ecart: null,
            ecartRatio: null,
            statut: 'Données insuffisantes',
            livraisonDocumentaireAmbigue: true,
            livraisonDocumentaireSource: 'reception_bl',
          });
          return;
        }

        var livraisonLegacy = Number(r.livraison) || 0;
        var livraisonBL = Number(docs.volumes[cle]) || 0;
        if (livraisonLegacy > 0 && livraisonBL > 0) {
          // Deux sources portent un volume de livraison sur la même fenêtre :
          // ne jamais les additionner sans savoir si elles représentent le
          // même camion.
          parCarburant[cle] = Object.assign({}, r, {
            theorique: null,
            ecart: null,
            ecartRatio: null,
            statut: 'Données insuffisantes',
            livraisonDocumentaireAmbigue: true,
            livraisonDocumentaireSource: 'double_source_releve_et_reception',
          });
          return;
        }
        var livraison = livraisonBL > 0 ? livraisonBL : livraisonLegacy;
        var calc = M.calculerCarburant({
          dernierReel: r.dernierReel,
          reelDuJour: r.reelDuJour,
          livraison: livraison,
          mouvement: r.mouvement,
          ventes: r.ventesDepuis,
        });
        parCarburant[cle] = Object.assign({}, r, calc, {
          livraison: livraison,
          livraisonDocumentaireL: livraisonBL,
          livraisonDocumentaireSource: livraisonBL > 0 ? 'reception_bl' : null,
        });
      });

      return Object.assign({}, base, {
        parCarburant: parCarburant,
        livraisonsDocumentaires: docs,
      });
    };

    // 3) Commandes engagées : confirmation fournisseur et commande hors
    // NEXUS restent des commandes réelles jusqu'à livraison/annulation.
    CMD.chargerCommandeEnCoursParCarburant = async function (client, siteId) {
      var q = await client.from('carburant_commandes')
        .select('id,carburants,livraison_prevue_le,statut')
        .eq('site', siteId)
        .in('statut', ['validee', 'modifiee', 'confirmee_fournisseur', 'hors_nexus'])
        .order('proposee_le', { ascending: false });
      if (q.error) {
        console.error('P0 — chargement commandes engagées:', q.error);
        // DIR-4 (Q6) : marqueur non énumérable, la valeur rendue reste {}.
        var vide = {}; Object.defineProperty(vide, '__erreurLecture', { value: true, enumerable: false }); return vide;
      }
      var parCarburant = {};
      (q.data || []).forEach(function (cmd) {
        if (!cmd.carburants) return;
        Object.keys(cmd.carburants).forEach(function (c) {
          if (parCarburant[c]) return;
          var ligne = cmd.carburants[c];
          if (!ligne || ligne.volumeL == null || ligne.cloture === true) return;
          parCarburant[c] = {
            commandeId: cmd.id,
            volumeL: Number(ligne.volumeL),
            livraisonPrevueLe: cmd.livraison_prevue_le,
            statut: cmd.statut,
          };
        });
      });
      return parCarburant;
    };

    // Export utile aux tests/à la future intégration dans le fichier métier.
    CMD.chargerHistoriqueVentesParJourQualifie = function (client, siteId, dateFinExclusiveISO, joursHistorique) {
      return chargerHistoriqueVentesQualifie(client, siteId, dateFinExclusiveISO, joursHistorique);
    };

    // 4) Lecture directe du stock : utile aux écrans qui appellent cette
    // fonction exportée. L'évaluation complète est sécurisée plus bas car la
    // fonction originale l'appelle par référence locale.
    CMD.chargerStockEtFiabiliteParCarburant = async function (client, siteId, dateISO, horaires, fuseau, maintenant) {
      var base = await originalStockCommande(client, siteId, dateISO, horaires, fuseau, maintenant);
      if (!base || base.aucunReleve || !base.parCarburant || !base.sourceAncre || !base.sourceAncre.utiliseAujourdhui) return base;

      var docs = await chargerLivraisonsDocumentaires(client, siteId, dateISO, dateSuivanteISO(dateISO), { mesureLe: base.sourceAncre.mesureLe, origine: base.sourceAncre.origine });
      Object.keys(base.parCarburant).forEach(function (cle) {
        var r = base.parCarburant[cle];
        if (!r) return;
        if (docs.ambigus.global || docs.ambigus[cle]) {
          r.stockAncreCommandeFiable = false;
          r.stockFiable = false;
          r.livraisonDocumentaireAmbigue = true;
          if ((docs.ordreInconnu || {})[cle]) r.livraisonOrdreInconnu = true;
          return;
        }
        var livraison = Number(docs.volumes[cle]) || 0;
        if (livraison <= 0) return;
        if (r.stockAncreCommandeL != null) r.stockAncreCommandeL = Number(r.stockAncreCommandeL) + livraison;
        if (r.stockActuelL != null) r.stockActuelL = Number(r.stockActuelL) + livraison;
        r.livraisonDocumentaireAujourdhuiL = livraison;
        r.livraisonDocumentaireSource = 'reception_bl';
      });
      base.livraisonsDocumentairesAujourdhui = docs;
      base.sourceAncre = Object.assign({}, base.sourceAncre, {
        livraisonDocumentaireAjoutee: true,
        livraisonsDocumentairesL: docs.volumes,
      });
      return base;
    };

    // 5) Évaluation complète : l'implémentation d'origine est d'abord appelée
    // pour conserver tout son contexte/UI. La décision est ensuite recalculée
    // avec une histoire qualifiée, les statuts engagés corrigés et l'ancre
    // ouverture + BL reçus aujourd'hui. Aucun découpage horaire des ventes.
    CMD.evaluerCommandeCarburantSite = async function (client, siteId, options) {
      var base = await originalEvaluerCommandeSite(client, siteId, options);
      if (!base || base.ok === false || !base.parCarburant || !base.config) return base;
      if (!base.sourceAncreCommande) return base;
      var ancreCmd = base.sourceAncreCommande;
      var ancreDuJour = !!ancreCmd.utiliseAujourdhui;
      // Sans jaugeage du jour : l'ancre est le dernier relevé antérieur. Il n'y a rien à corriger sans date ni instant d'ancre.
      if (!ancreDuJour && !(ancreCmd.dateISO && ancreCmd.dateISO < base.dateISO && ancreCmd.mesureLe)) return base;

      var dateISO = base.dateISO;
      var donnees = await Promise.all([
        chargerHistoriqueVentesQualifie(client, siteId, dateISO, 180),
        CMD.chargerJoursFeries(client, siteId),
        CMD.chargerCommandeEnCoursParCarburant(client, siteId),
        chargerLivraisonsDocumentaires(client, siteId, ancreDuJour ? dateISO : ancreCmd.dateISO, dateSuivanteISO(dateISO), { mesureLe: ancreCmd.mesureLe, origine: ancreCmd.origine }),
        CMD.chargerCommandesEnCours ? CMD.chargerCommandesEnCours(client, siteId) : Promise.resolve({ ok: false, lignes: [] }),
      ]);
      var historique = donnees[0], joursFeriesISO = donnees[1], commandes = donnees[2], docsAujourdhui = donnees[3], toutesCommandes = donnees[4];
      if (!ancreDuJour) {
        // Jour sans jaugeage : on ne recalcule que si une réception change le stock (ajoutée) ou si l'ordre est inconnu ; sinon base inchangée.
        var change = Object.keys(base.parCarburant).some(function (k) { return (Number(docsAujourdhui.volumes[k]) || 0) > 0 || (docsAujourdhui.ordreInconnu || {})[k]; });
        if (!change) return base;
      }
      var evaluations = {};
      var capacites = {};

      Object.keys(base.parCarburant).forEach(function (cle) {
        var ancien = base.parCarburant[cle];
        var consommation = MC.moyenneRecente(historique, cle, dateISO, 14).moyenne;
        var commande = commandes[cle] || null;
        var ouverture = ancreDuJour
          ? (ancien.jaugeageOuvertureL != null ? Number(ancien.jaugeageOuvertureL) : null)
          // Sans jaugeage du jour, l'ancre du chargeur est le dernier relevé net des ventes depuis (même formule que lui : jaugeage - ventes).
          : (ancien.jaugeageOuvertureL != null && ancien.ventesDepuisJaugeageL != null ? Number(ancien.jaugeageOuvertureL) - Number(ancien.ventesDepuisJaugeageL) : null);
        var livraisonJour = Number(docsAujourdhui.volumes[cle]) || 0;
        var ambigu = !!(docsAujourdhui.ambigus.global || docsAujourdhui.ambigus[cle]);
        var stockAncre = ouverture != null && !ambigu ? ouverture + livraisonJour : ouverture;
        var ancienStockFiable = ancien.stockFiable !== false && ouverture != null;
        var stockFiable = ancienStockFiable && !ambigu;
        var facteurs = ancien.detailConfiance && ancien.detailConfiance.facteurs ? ancien.detailConfiance.facteurs : {};
        var anomalieExistante = facteurs.aucune_anomalie_majeure === false;
        var anomalieReception = !!docsAujourdhui.aRapprocher[cle];
        var limite = ancien.limiteRemplissageL;

        // Réception enregistrée mais commande restée ouverte (rapprochement en échec) : les litres sont comptés UNE fois, par la réception.
        // La commande due au plus tard aujourd'hui n'est donc pas ajoutée par le moteur ; la carte le dit. Une seule candidate et chronologie
        // sûre : « non rapprochée » ; sinon « à vérifier ». Jamais les mêmes litres sur deux commandes.
        var receptionNonRapprochee = null;
        var volumeCommandeMoteur = commande ? commande.volumeL : 0;
        if (commande && livraisonJour > 0 && !ambigu && commande.livraisonPrevueLe && String(commande.livraisonPrevueLe).slice(0, 10) <= dateISO) {
          var visitesCle = (docsAujourdhui.visitesParCarburant && docsAujourdhui.visitesParCarburant[cle]) || [];
          var pseudo = ((toutesCommandes && toutesCommandes.lignes) || []).filter(function (x) { return x.carburant === cle; }).map(function (x) {
            var cs = {}; cs[cle] = { volumeL: x.volumeL, recus: (x.visitesRecues || []).map(function (id) { return { visiteId: id }; }) }; return { id: x.commandeId, statut: x.statut, proposee_le: x.proposeeLe, carburants: cs };
          });
          var choix = (visitesCle.length === 1 && CMD.choisirRapprochementReception)
            ? CMD.choisirRapprochementReception({ commandes: pseudo, carburant: cle, instantReceptionISO: visitesCle[0].heure_fin, quantiteRecueL: livraisonJour, visiteId: visitesCle[0].id })
            : { etat: 'a_verifier', motif: 'chronologie_incertaine' };
          // Réception déjà portée par la commande (partielle ou rapprochée) : le solde reste une commande échue à vérifier, rien n'est écarté.
          if (choix.etat === 'deja_appliquee') choix = null;
          if (choix) receptionNonRapprochee = {
            etat: choix.etat === 'unique' ? 'non_rapprochee' : 'a_verifier', motif: choix.motif || null,
            commandeLe: commande.livraisonPrevueLe, receptionLe: visitesCle[0] ? visitesCle[0].date_visite : dateISO, receptionHeureFin: visitesCle[0] ? visitesCle[0].heure_fin : null, livraisonL: livraisonJour,
          };
          if (choix) volumeCommandeMoteur = 0;
        }

        var argsRecalcul = {
          carburant: cle,
          maintenantISO: dateISO,
          heureMaintenantHHMM: base.heureMaintenantHHMM,
          config: base.config,
          joursFeriesISO: joursFeriesISO,
          stockActuelL: stockAncre,
          limiteRemplissageL: limite,
          consommationMoyenneJour: consommation,
          historiqueParJour: historique,
          commandeEnCoursVolumeL: volumeCommandeMoteur,
          fuseauStationConnu: base.fuseauStationConnu,
          stockFiable: stockFiable,
          jaugeageOuvertureLe: ancien.jaugeageOuvertureLe,
          ventesDepuisJaugeageL: ancien.ventesDepuisJaugeageL,
          pointZeroExiste: facteurs.point_zero_fiable === true,
          anomalieMajeure: anomalieExistante || anomalieReception || ambigu,
          commandeEnCoursLivraisonPrevueLe: commande ? commande.livraisonPrevueLe : null,
        };
        var recalcul = MC.evaluerCarburant(argsRecalcul);
        // DIR-4 (Q10, Q14) : second calcul du même moteur, sans la commande, seulement si elle n'est pas confirmée par le fournisseur.
        var sansCommande = null;
        if (commande && volumeCommandeMoteur > 0 && commande.statut !== 'confirmee_fournisseur') {
          try { sansCommande = MC.evaluerCarburant(Object.assign({}, argsRecalcul, { commandeEnCoursVolumeL: 0, commandeEnCoursLivraisonPrevueLe: null })); }
          catch (e) { console.error('P0, second calcul sans commande :', e); }
        }

        // COMMANDE-ECHUE (fiche 2.2) : « avec la livraison » = un SECOND appel du même moteur, la livraison forcée à aujourd'hui (le camion arrive
        // après le jaugeage). Jamais une addition ou une soustraction de litres dans la page. Pas d'échéance du jour même pour cet appel.
        var avecLivraison = null;
        if (commande && volumeCommandeMoteur > 0 && recalcul.commandeEnCoursComptee && recalcul.commandeEnCoursComptee.motif === 'reception_a_verifier') {
          try { avecLivraison = MC.evaluerCarburant(Object.assign({}, argsRecalcul, { commandeEnCoursLivraisonPrevueLe: dateISO, fuseauStationConnu: false })); }
          catch (e) { console.error('P0, second calcul avec la livraison :', e); }
        }

        var stockEstimeMaintenant = ancien.stockEstimeMaintenantL;
        if (stockEstimeMaintenant != null && livraisonJour > 0 && !ambigu) stockEstimeMaintenant = Number(stockEstimeMaintenant) + livraisonJour;

        evaluations[cle] = Object.assign({}, ancien, recalcul, {
          limiteRemplissageL: limite,
          commandeEnCours: commande,
          receptionNonRapprochee: receptionNonRapprochee,
          livraisonDejaDansJaugeageL: Number((docsAujourdhui.dejaDansJaugeageL || {})[cle]) || 0,
          livraisonOrdreInconnu: !!(docsAujourdhui.ordreInconnu || {})[cle],
          receptionsOrdre: (docsAujourdhui.receptionsParCarburant || {})[cle] || [],
          jaugeageMesureLe: ancreCmd.mesureLe || null,
          consommationMoyenneJour: consommation,
          stockEstimeMaintenantL: stockEstimeMaintenant,
          stockFiable: stockFiable,
          stockAncreCommandeL: stockAncre,
          livraisonDocumentaireAujourdhuiL: livraisonJour,
          livraisonDocumentaireAmbigue: ambigu,
          qualiteHistoriqueP0: true,
          evaluationSansCommande: sansCommande,
          evaluationAvecLivraison: avecLivraison,
        });

        capacites[cle] = recalcul.scenarioMaintenant && limite != null
          ? MC.capaciteDisponibleLivraison(limite, recalcul.scenarioMaintenant.stockPrevuLivraisonL)
          : null;
      });

      var globalSecurise = construireEvaluationGlobaleSecurisee(MC, {
        evaluationsParCarburant: evaluations,
        config: base.config,
        capacitesDisponiblesL: capacites,
        viserCamionComplet: !base.modeFinDeMois,
      });
      var sansCommandeGlobal = CMD.recommandationSansCommande
        ? CMD.recommandationSansCommande(evaluations, base.config, !base.modeFinDeMois, function (a) { return construireEvaluationGlobaleSecurisee(MC, a); })
        : null;
      // Recommandation « avec la livraison » (seulement quand une commande est échue sans réception) : même construction globale, jamais mêlée à la principale.
      var avecMap = {}, capsAvec = {}, aUnAvec = false;
      Object.keys(evaluations).forEach(function (k) {
        var e = evaluations[k], a = e && e.evaluationAvecLivraison;
        if (a) { aUnAvec = true; avecMap[k] = Object.assign({}, e, a, { consommationMoyenneJour: e.consommationMoyenneJour }); capsAvec[k] = a.capaciteDisponibleL; }
        else { avecMap[k] = e; if (e) capsAvec[k] = e.capaciteDisponibleL; }
      });
      var avecGlobal = null;
      if (aUnAvec) {
        try { avecGlobal = construireEvaluationGlobaleSecurisee(MC, { evaluationsParCarburant: avecMap, config: base.config, capacitesDisponiblesL: capsAvec, viserCamionComplet: !base.modeFinDeMois }); }
        catch (e) { console.error('P0, recommandation avec la livraison :', e); }
      }
      var inclus = globalSecurise.commandeRecommandee ? Object.keys(globalSecurise.commandeRecommandee.volumes || {}) : null;
      var causes = MC.resumerCausesConfirmationCommande(evaluations, inclus);
      var etatConfirmation = MC.etatConfirmationCommande({
        commandeRecommandee: globalSecurise.commandeRecommandee,
        causesAConfirmer: causes,
      });

      // Corrige aussi le journal après l'évaluation historique d'origine.
      Object.keys(evaluations).forEach(function (cle) {
        var ev = evaluations[cle];
        if (!ev || ev.etat === 'non_calculable') return;
        var rec = globalSecurise.commandeRecommandee && globalSecurise.commandeRecommandee.volumes[cle] != null
          ? globalSecurise.commandeRecommandee.volumes[cle] : 0;
        CMD.enregistrerRecommandationCarburant(client, siteId, cle, {
          recommandationL: rec,
          etat: ev.etat,
          ventesPrevuesL: ev.scenarioMaintenant ? ev.scenarioMaintenant.ventesPrevuesL : null,
          stockAncreCommandeL: ev.stockAncreCommandeL,
        }).catch(function (e) { console.error('P0 — journal recommandation corrigé:', e); });
      });

      return Object.assign({}, base, globalSecurise, {
        parCarburant: evaluations,
        commandeRecommandeeSansCommande: sansCommandeGlobal,
        commandeRecommandeeAvecLivraison: avecGlobal ? (avecGlobal.commandeRecommandee || { volumes: {}, total: 0 }) : null,
        lectureCommandesOk: base.lectureCommandesOk !== false && !(commandes && commandes.__erreurLecture),
        causesAConfirmer: causes,
        etatConfirmationCommande: etatConfirmation,
        livraisonsDocumentairesAujourdhui: docsAujourdhui,
        historiqueVentesQualifie: historique,
        sourceAncreCommande: Object.assign({}, base.sourceAncreCommande, {
          doctrine: 'ouverture_plus_bl_sans_decoupage_intrajournalier',
          livraisonsDocumentairesL: docsAujourdhui.volumes,
        }),
      });
    };

    global.NexusCarburantsP0 = {
      actif: true,
      doctrine: 'ouverture_plus_bl_sans_decoupage_intrajournalier',
      chargerLivraisonsDocumentaires: chargerLivraisonsDocumentaires,
      ordreVisiteJaugeage: ordreVisiteJaugeage,
      chargerHistoriqueVentesQualifie: chargerHistoriqueVentesQualifie,
    };
    INSTALLE = true;
    console.info('NEXUS Carburants P0 installé — ouverture préservée, BL raccordés, historique qualifié.');
    return true;
  }

  if (!installer()) {
    TIMER = setInterval(function () {
      if (installer() && TIMER) {
        clearInterval(TIMER);
        TIMER = null;
      }
    }, 20);
    setTimeout(function () {
      if (TIMER) {
        clearInterval(TIMER);
        TIMER = null;
        console.error('NEXUS Carburants P0 non installé : moteurs indisponibles après 15 s.');
      }
    }, 15000);
  }
})(typeof window !== 'undefined' ? window : globalThis);
