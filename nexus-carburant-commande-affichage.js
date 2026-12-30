/* NEXUS Carburants : affichage de la carte « Prochaine commande » (DIR-4, fiche docs/conception/dir4-prochaine-commande-fiche.md).
 *
 * Fonctions PURES : aucune lecture, aucune écriture, aucune horloge, aucun accès au DOM. Elles ne reçoivent que des champs déjà
 * calculés par le moteur (nexus-carburant-commande-moteur.js) ou déjà lus par le chargeur, et les traduisent en textes.
 * Aucune règle de calcul n'est ajoutée ici : pas de volume, pas de date de livraison, pas de marge recalculée.
 * Les textes sont ceux validés par le gérant (Guardian, 8205968440). Global : NexusCarburantCommandeAffichage.
 */
(function (global) {
  'use strict';

  var TEXTE_ERREUR_LECTURE = 'Impossible de lire les commandes en cours. Réessayez.';
  var TEXTE_CONFIRMATION_A_VERIFIER = 'Confirmation fournisseur à vérifier';
  var TEXTE_DATE_A_PRECISER = 'Livraison : date à préciser';
  var TEXTE_MARGE_SUSPENDUE = 'Marge non affichée : calcul suspendu.';
  var TEXTE_MARGE_NON_CALCULABLE = 'Marge non calculable';
  var TEXTE_MARGE_CONFORTABLE = 'marge confortable';
  var PLAFOND_MARGE_JOURS = 30;
  var NOMS = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  function nom(cle) { return NOMS[cle] || String(cle || '').toUpperCase(); }
  function sansEspaceInsecable(t) { return String(t).replace(/[\u202f\u00a0]/g, ' '); }
  function litres(n) { return sansEspaceInsecable(Math.round(Number(n)).toLocaleString('fr-FR')) + ' L'; }
  function dateUTC(iso) { return new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); }
  function jjmm(iso) { var s = String(iso).slice(0, 10); return s.slice(8, 10) + '/' + s.slice(5, 7); }
  function dateLongue(iso) { var d = dateUTC(iso), j = d.getUTCDate(); return (j === 1 ? '1er' : String(j)) + ' ' + MOIS[d.getUTCMonth()]; }
  function dateAvecJour(iso) { return JOURS[dateUTC(iso).getUTCDay()] + ' ' + dateLongue(iso); }
  var dateAvecJourLongue = dateAvecJour;
  function virgule(n, decimales) { return Number(n).toFixed(decimales).replace('.', ','); }

  // Heure locale « 10:15 » et date « 29/12 » d'un instant ISO, dans un fuseau (par défaut Europe/Paris).
  function heureEtDate(isoInstant, fuseau) {
    var d = new Date(isoInstant);
    if (isNaN(d.getTime())) return null;
    var f = new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau || 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return { date: p.day + '/' + p.month, heure: p.hour + ':' + p.minute };
  }

  function estConfirmee(statut) { return statut === 'confirmee_fournisseur'; }

  // ---------- Commande en cours : une ligne ----------
  // cmd : { carburant, volumeL, livraisonPrevueLe, statut, confirmeeLe }. maintenantISO : date du jour (AAAA-MM-JJ).
  function ligneCommande(cmd, opts) {
    opts = opts || {};
    var aujourdhui = String(opts.maintenantISO || '').slice(0, 10);
    var livraison, passee = false, hors = false;
    if (!cmd.livraisonPrevueLe) {
      livraison = TEXTE_DATE_A_PRECISER;
    } else if (typeof opts.horsCalendrier === 'function' && String(cmd.livraisonPrevueLe).slice(0, 10) >= aujourdhui && opts.horsCalendrier(String(cmd.livraisonPrevueLe).slice(0, 10)) === true) {
      // Version 8 : date de livraison un jour sans livraison possible (férié, fermeture, jour hors tournée). Le calendrier vient du moteur.
      hors = true;
      livraison = 'Livraison prévue le ' + dateLongue(cmd.livraisonPrevueLe) + ', hors calendrier. Date à vérifier auprès du fournisseur.';
    } else if (aujourdhui && String(cmd.livraisonPrevueLe).slice(0, 10) < aujourdhui) {
      // Q9 : la livraison est passée et rien n'a été enregistré. Jamais « non livrée » : l'absence d'enregistrement ne prouve rien.
      // COMMANDE-ECHUE (Q7) : dans le bloc « Commande en cours », l'état de la commande est « Réception à vérifier ».
      passee = true;
      livraison = 'Livraison prévue le ' + jjmm(cmd.livraisonPrevueLe) + ' · Réception à vérifier';
    } else if (opts.receptionAVerifier === true && aujourdhui && String(cmd.livraisonPrevueLe).slice(0, 10) === aujourdhui) {
      // Livraison du jour passée l'heure limite (20:00, heure de la station) sans réception : même état.
      passee = true;
      livraison = "Livraison prévue aujourd'hui · Réception à vérifier";
    } else {
      livraison = 'Livraison prévue ' + dateAvecJour(cmd.livraisonPrevueLe);
    }
    var confirmation;
    if (estConfirmee(cmd.statut)) {
      var hd = cmd.confirmeeLe ? heureEtDate(cmd.confirmeeLe, opts.fuseau) : null;
      confirmation = 'Confirmée par le fournisseur' + (hd ? ' le ' + hd.date + ' à ' + hd.heure : '');
    } else {
      // Q2 : tout statut autre que confirmee_fournisseur, même si la commande est validée dans NEXUS.
      confirmation = TEXTE_CONFIRMATION_A_VERIFIER;
    }
    return {
      carburant: cmd.carburant,
      titre: 'Commande en cours · ' + litres(cmd.volumeL) + ' de ' + nom(cmd.carburant),
      horsCalendrier: hors,
      volumes: nom(cmd.carburant) + ' ' + litres(cmd.volumeL),
      livraison: livraison,
      livraisonPassee: passee,
      origine: cmd.statut === 'hors_nexus' ? 'Commande passée hors NEXUS' : 'Commande validée dans NEXUS',
      confirmation: confirmation,
      confirmee: estConfirmee(cmd.statut),
    };
  }

  // Q13 : ce que le calcul fait de la commande retenue, lu dans commandeEnCoursComptee. « prévus le » (jamais l ancien verbe d arrivée).
  function phraseCommandeComptee(cc, cle, livraisonScenarioISO) {
    if (!cc) return '';
    var n = nom(cle);
    // Version 8 : la date prévue de la commande est dans sa ligne « Livraison prévue », jamais redite ici.
    if (cc.motif === 'comptee') return 'Ces ' + litres(cc.volumeL) + ' sont comptés pour la livraison du ' + dateLongue(livraisonScenarioISO) + '.';
    if (cc.motif === 'livraison_apres_scenario') return 'Ces ' + litres(cc.volumeL) + ' ne sont pas comptés pour la livraison du ' + dateLongue(livraisonScenarioISO) + '.';
    // COMMANDE-ECHUE : commande échue sans réception, litres NON comptés (motif lu dans le moteur, jamais une comparaison de dates ici).
    if (cc.motif === 'reception_a_verifier') return 'Ces ' + litres(cc.volumeL) + ' ne sont pas comptés dans le stock prévu. Vérifiez la réception avant de commander.';
    if (cc.motif === 'date_inconnue') return 'Commande de ' + litres(cc.volumeL) + ' de ' + n + " sans date de livraison : elle n'est pas comptée dans le calcul. Indiquez sa date de livraison prévue.";
    return '';
  }

  // Réception partielle (Q6) : la commande reste ouverte pour le SOLDE seul. Texte exact de la fiche, sans nouvelle date supposée.
  // c : ligne de commande { carburant, volumeL (solde), volumeCommandeL, recuL, livraisonPrevueLe }.
  function partielleDe(c, fuseau) {
    if (!c || c.recuL == null || !(Number(c.recuL) > 0) || c.volumeCommandeL == null) return null;
    var h = c.recuLe ? heureEtDate(c.recuLe, fuseau) : null;
    return 'Reçu' + (h ? ' le ' + h.date : '') + ' : ' + litres(c.recuL) + ' sur ' + litres(c.volumeCommandeL) + '. Reste ' + litres(c.volumeL)
      + (c.livraisonPrevueLe ? ' prévus le ' + jjmm(c.livraisonPrevueLe) : '') + ' : réception à vérifier. Le reste n\'est pas compté.';
  }

  // Phrases sur l'ordre entre la réception du jour et le jaugeage utilisé (fiche, section 4), lues dans ce que la couche données a MESURÉ
  // (ev.receptionsOrdre, ev.jaugeageMesureLe, ev.receptionNonRapprochee). Aucun calcul ici : seulement des textes. fuseau : fuseau de la station.
  function phrasesReception(ev, fuseau) {
    if (!ev) return [];
    var out = [], hd = function (iso) { return iso ? heureEtDate(iso, fuseau) : null; };
    var jaug = hd(ev.jaugeageMesureLe);
    (ev.receptionsOrdre || []).forEach(function (r) {
      var h = hd(r.heureFin);
      if (r.ordre === 'avant' && h && jaug) out.push('Réception enregistrée le ' + h.date + ' à ' + h.heure + ' : ' + litres(r.litres) + '. Le jaugeage de ' + jaug.heure + ' les contient déjà : ils sont comptés une fois.');
      else if (r.ordre === 'apres' && h && jaug) out.push('Réception enregistrée le ' + h.date + ' à ' + h.heure + ' : ' + litres(r.litres) + ', après le jaugeage de ' + jaug.heure + '. Ils sont ajoutés une fois au stock estimé.');
      else if (r.ordre === 'inconnu') out.push('Heure du jaugeage approximative : volume reçu estimé, à vérifier.');
    });
    var nr = ev.receptionNonRapprochee;
    if (nr && nr.etat === 'non_rapprochee') out.push('Commande du ' + jjmm(nr.commandeLe) + ' non rapprochée de la réception du ' + jjmm(nr.receptionLe) + ' : les litres sont comptés une seule fois.');
    if (nr && nr.etat === 'a_verifier') out.push('Commande du ' + jjmm(nr.commandeLe) + ' et réception du ' + jjmm(nr.receptionLe) + ' : rapprochement à vérifier. Les litres sont comptés une seule fois.');
    return out;
  }

  // ---------- Bloc « Commande en cours » ----------
  // lecture : { ok, lignes: [cmd, ...] } (la plus récente d'abord). comptees : { carburant: commandeEnCoursComptee }.
  // livraisonsScenario : { carburant: livraisonISO du scénario }.
  function blocCommandes(args) {
    var lecture = args.lecture;
    // Q6 : une lecture en échec n'est jamais « aucune commande ».
    if (!lecture || lecture.ok === false) return { etat: 'erreur', texte: TEXTE_ERREUR_LECTURE, lignes: [] };
    var cmds = lecture.lignes || [];
    if (!cmds.length) return { etat: 'vide', texte: null, lignes: [] };
    var vus = {};
    var lignes = cmds.map(function (c) {
      var premiere = !vus[c.carburant]; vus[c.carburant] = true;
      var cc = args.comptees && args.comptees[c.carburant];
      var verif = !!(premiere && cc && cc.motif === 'reception_a_verifier');
      var l = ligneCommande(c, { maintenantISO: args.maintenantISO, fuseau: args.fuseau, horsCalendrier: args.horsCalendrier, receptionAVerifier: verif });
      var partielle = partielleDe(c, args.fuseau);
      if (partielle) l.partielle = partielle;
      if (premiere) {
        l.phrase = phraseCommandeComptee(cc, c.carburant, args.livraisonsScenario && args.livraisonsScenario[c.carburant]);
        l.marque = cc && cc.livraisonPrevueLe ? 'Comptée pour les livraisons à partir du ' + dateLongue(cc.livraisonPrevueLe) : null;
        l.comptee = true;
        // Version 8 : une commande échue que le moteur compte est dite par UNE alerte (livraisonsPasseesComptees) ; ni phrase ni « Comptée pour » en doublon.
        l.echueComptee = !!(l.livraisonPassee && cc && cc.comptee === true);
        if (l.echueComptee) { l.phrase = ''; l.marque = null; }
        // COMMANDE-ECHUE : la commande échue sans réception reste VISIBLE dans son bloc (« Livraison prévue le 28/12 · Réception à vérifier ») ;
        // l'alerte unique dit le fait et l'action, la mention « n'inclut pas » vit dans l'alerte : ni phrase ni « Comptée pour » en doublon.
        l.aVerifier = verif;
        if (verif) { l.phrase = ''; l.marque = null; l.comptee = false; }
      } else {
        l.phrase = '';
        l.marque = 'Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant.';
        l.comptee = false;
      }
      return l;
    });
    return { etat: 'liste', texte: null, lignes: lignes };
  }

  // Q6 : « Rien à faire » et une consigne présentée comme fiable sont interdits si la lecture des commandes a échoué,
  // et quand un carburant est suspendu (Q4). Retourne true seulement si le badge « Rien à faire » peut s'afficher.
  // Commande COMPTEE dont la livraison est passée sans réception enregistrée (Guardian, 8206854319) : le moteur ne sait pas si le camion est venu.
  // Affichage seulement : la carte n'affiche ni « Rien à faire » ni consigne fiable, et écrit la cause. Livraison du jour même : pas concernée ; commande non comptée : pas concernée.
  // commandes : { carburant: { livraisonPrevueLe } } ; comptees : { carburant: commandeEnCoursComptee }.
  function livraisonsPasseesComptees(args) {
    var auj = String(args.maintenantISO || '').slice(0, 10), out = [];
    Object.keys(args.comptees || {}).sort().forEach(function (cle) {
      var cc = args.comptees[cle], cmd = args.commandes && args.commandes[cle];
      var date = cmd && cmd.livraisonPrevueLe ? String(cmd.livraisonPrevueLe).slice(0, 10) : null;
      // COMMANDE-ECHUE : une commande échue sans réception n'est plus comptée (motif lu dans le moteur) ; elle déclenche la même alerte, qui
      // peut aussi tomber le jour même (passé 20:00, heure de la station). Texte demandé par le gérant : le camion est à vérifier, jamais « non livré ».
      var verif = !!(cc && cc.motif === 'reception_a_verifier');
      if (!cc || !(cc.comptee === true || verif) || !date || !auj || (!verif && date >= auj)) return;
      if (verif) {
        out.push({ carburant: cle, dateISO: date,
          texte: nom(cle) + ' · ' + litres(cc.volumeL) + ' prévus le ' + jjmm(date) + '. Vérifiez si le camion est passé avant de commander à nouveau.',
          inclut: "Le calcul n'inclut pas ces " + litres(cc.volumeL) + '.' });
        return;
      }
      out.push({ carburant: cle, dateISO: date,
        texte: nom(cle) + ' · ' + litres(cc.volumeL) + ' prévus le ' + jjmm(date) + '. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau.',
        inclut: 'Le calcul inclut ces ' + litres(cc.volumeL) + '.' });
    });
    return out;
  }

  function rienAFaireAutorise(args) {
    if (args.lectureCommandesOk === false) return false;
    if (args.livraisonsPasseesComptees && args.livraisonsPasseesComptees.length) return false;
    if (args.niveauxConfiance && args.niveauxConfiance.some(function (n) { return n === 'non_calculable'; })) return false;
    if (args.etatConfirmation === 'calcul_impossible') return false;
    return true;
  }

  // ---------- Marge en jours (section 4.4) ----------
  function margeAffichee(args) {
    if (args.etat === 'non_calculable' || args.niveauConfiance === 'non_calculable' || args.etatConfirmation === 'calcul_impossible') {
      return { type: 'masquee', texte: TEXTE_MARGE_SUSPENDUE };
    }
    var m = args.margeJours;
    if (typeof m !== 'number' || !isFinite(m)) return { type: 'non_calculable', texte: TEXTE_MARGE_NON_CALCULABLE };
    if (m > PLAFOND_MARGE_JOURS) return { type: 'confortable', texte: TEXTE_MARGE_CONFORTABLE };
    return { type: 'nombre', texte: virgule(m, 1) + ' j' };
  }

  // ---------- Relevé corrigé : deux heures (section 4.5) ----------
  // versions : [{ typeVersion, mesureLe, creeLe }] ; volumeL ; mesureCouranteLe : mesure_le de la ligne courante.
  function ligneReleve(args) {
    var n = nom(args.carburant), vol = litres(args.volumeL), fuseau = args.fuseau;
    var versions = (args.versions || []).slice().sort(function (a, b) { return new Date(a.creeLe) - new Date(b.creeLe); });
    var corrections = versions.filter(function (v) { return v.typeVersion === 'correction_manager'; });
    var fmt = function (iso) { var hd = heureEtDate(iso, fuseau); return hd ? hd.date + ' à ' + hd.heure : null; };
    if (!corrections.length) {
      var t = fmt(args.mesureCouranteLe);
      return 'Jaugeage ' + n + (t ? ' ' + t : '') + ' : ' + vol;
    }
    var derniere = corrections[corrections.length - 1];
    var initiale = versions.filter(function (v) { return v.typeVersion === 'saisie_initiale'; })[0];
    var tCorr = fmt(derniere.creeLe);
    var tMesure = initiale && initiale.mesureLe ? fmt(initiale.mesureLe) : null;
    // Pas de version 1 : aucune heure de mesure inventée.
    if (!tMesure) return 'Jaugeage ' + n + ' corrigé le ' + tCorr + ' : ' + vol;
    return 'Jaugeage ' + n + ' mesuré le ' + tMesure + ', corrigé le ' + tCorr + ' : ' + vol;
  }

  // ---------- Consigne unique et deux cas (sections 4.3 et 4.7) ----------
  // c : { volumeL, dateEffective, joursAvantBesoin, etat } lus dans le moteur ; maintenantISO ; heureLimite (cutoff_heure).
  function heureCourte(h) { return String(h || "").replace(/^0/, "").replace(/:00$/, " h").replace(":", " h "); }
  function consigne(c, maintenantISO, heureLimite, ajouterJours, formaterDate) {
    var heureTxt = heureCourte(heureLimite), dateAvecJour = formaterDate || dateAvecJourLongue;
    if (c.volumeL != null && c.volumeL > 0) {
      return { texte: 'Commander ' + litres(c.volumeL) + ' ' + dateAvecJour(c.dateEffective) + ' avant ' + heureTxt + '.', echeance: c.dateEffective, rien: false };
    }
    var d = ajouterJours(maintenantISO, c.joursAvantBesoin);
    return { texte: "Rien à commander aujourd'hui. Prochaine commande probable : " + dateAvecJour(d) + ' avant ' + heureTxt + '.', echeance: d, rien: true };
  }
  // Q14 : le second calcul est fait pour toute commande non confirmée ; les deux cas ne s'affichent que si l'état ou la consigne diffère.
  function deuxCas(args) {
    var a = consigne(args.avec, args.maintenantISO, args.heureLimite, args.ajouterJours);
    if (!args.sans) return { deuxCas: false, consigne: a, mention: TEXTE_CONFIRMATION_A_VERIFIER + '.' };
    var b = consigne(args.sans, args.maintenantISO, args.heureLimite, args.ajouterJours);
    var diffère = a.texte !== b.texte || args.avec.etat !== args.sans.etat;
    if (!diffère) return { deuxCas: false, consigne: a, mention: TEXTE_CONFIRMATION_A_VERIFIER + '.' };
    var ligneA = { cle: 'avec', repere: 'Avec la livraison', texte: a.texte, echeance: a.echeance };
    var ligneB = { cle: 'sans', repere: 'Sans la livraison', texte: b.texte, echeance: b.echeance };
    var lignes = ligneB.echeance < ligneA.echeance ? [ligneB, ligneA] : [ligneA, ligneB];
    var verifier = ligneA.echeance !== ligneB.echeance
      ? 'Vérifiez la livraison auprès du fournisseur avant ' + dateAvecJour(lignes[0].echeance) + ' à ' + heureCourte(args.heureLimite) + '.' : null;
    return {
      deuxCas: true, titre: 'Deux cas, une seule commande à passer', lignes: lignes, verifier: verifier,
      cloture: "Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s'applique.",
    };
  }

  // COMMANDE-ECHUE (décision 2 du gérant) : deux résultats pour une commande échue sans réception, seulement quand la décision change.
  // « sans » = le camion n'est pas passé (le calcul courant, qui n'inclut pas les litres) ; « avec » = le camion est passé (second appel du moteur, livraison forcée à aujourd'hui).
  // Chaque ligne commence TOUJOURS par « Si le camion… » : c'est une hypothèse, jamais une consigne. Aucune valeur n'est inventée ici : volumes, dates et états viennent du moteur.
  function minuscule1(t) { return String(t).charAt(0).toLowerCase() + String(t).slice(1); }
  function deuxCasEchue(args) {
    if (!args.avec || !args.sans) return { deuxCas: false };
    var pas = consigne(args.sans, args.maintenantISO, args.heureLimite, args.ajouterJours, args.formaterDate);
    var passe = consigne(args.avec, args.maintenantISO, args.heureLimite, args.ajouterJours, args.formaterDate);
    var diffère = pas.texte !== passe.texte || args.avec.etat !== args.sans.etat;
    if (!diffère) return { deuxCas: false };
    return {
      deuxCas: true, titre: 'Deux cas, selon la réception du ' + jjmm(args.dateReceptionISO),
      lignes: [
        { cle: 'sans', texte: "Si le camion n'est pas passé : " + minuscule1(pas.texte) },
        { cle: 'avec', texte: 'Si le camion est passé : ' + minuscule1(passe.texte) },
      ],
      cloture: "Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s'applique.",
    };
  }

  global.NexusCarburantCommandeAffichage = {
    TEXTE_ERREUR_LECTURE: TEXTE_ERREUR_LECTURE, TEXTE_CONFIRMATION_A_VERIFIER: TEXTE_CONFIRMATION_A_VERIFIER,
    TEXTE_MARGE_SUSPENDUE: TEXTE_MARGE_SUSPENDUE, PLAFOND_MARGE_JOURS: PLAFOND_MARGE_JOURS,
    ligneCommande: ligneCommande, phraseCommandeComptee: phraseCommandeComptee, blocCommandes: blocCommandes,
    rienAFaireAutorise: rienAFaireAutorise, livraisonsPasseesComptees: livraisonsPasseesComptees, margeAffichee: margeAffichee, ligneReleve: ligneReleve,
    consigne: consigne, deuxCas: deuxCas, deuxCasEchue: deuxCasEchue, phrasesReception: phrasesReception, estConfirmee: estConfirmee, litres: litres, dateLongue: dateLongue,
  };
})(typeof window !== 'undefined' ? window : globalThis);
