/* Accueil du pompiste en service (lot ACCUEIL-EN-SERVICE-20261030).
 *
 * Module PUR : il reçoit des faits déjà lus par l'Accueil et rend un modèle de
 * vue puis du HTML. Il ne lit rien, n'écrit rien, ne décide d'aucune étape :
 * le bouton principal pointe vers le lien du fil que l'Accueil lui donne
 * (`filLien`, issu de NexusFilDebutQuart.urlRepriseSelonFaits, inchangé).
 */
(function (root) {
  'use strict';

  const URL_RECEPTION = 'NEXUS-Carburant-Reception-v1.html';
  const URL_MISSIONS = 'NEXUS-Missions-v1.html';
  const URL_PROGRESSION = 'NEXUS-Progression-v1.html';
  const URL_PRISE_DE_POSTE = 'NEXUS-Prise-De-Poste-v1.html';
  const URL_POINTAGE = 'NEXUS-Pointage-v1.html';
  // Contrôle produits (page technique NEXUS-Controle-Catalogue-v1.html) : second accès du renfort en service. Le droit est celui du serveur (catalogue_droit, niveau signaler).
  const URL_CONTROLE_PRODUITS = 'NEXUS-Controle-Catalogue-v1.html';
  const LIBELLE_CONTROLE_PRODUITS = 'Contrôle produits';
  const DELAI_FERMETURE_MIN = 45;
  const IMAGES_POSTE = {
    pompiste: 'assets/postes/poste-pompiste.webp?v=e40da5c9',
    caissiere: 'assets/postes/poste-caissiere.webp?v=78f52dcb',
    renfort: 'assets/postes/poste-renfort.webp?v=3ee33e46',
  };
  const STATUTS_COMMANDE_ATTENDUE = ['validee', 'modifiee', 'confirmee_fournisseur', 'hors_nexus'];
  const LIBELLE_CARBURANT = { sp95: 'SP95', sp98: 'SP98', go: 'GO', gnr: 'GNR' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Les trois étapes sont toujours nommées. Une étape sans objet pour ce site
  // (jaugeage désactivé, par exemple) compte comme faite et le dit.
  function etapesOuverture(f) {
    const def = [
      { code: 'jaugeage', libelle: 'Jaugeage Veeder-Root', applicable: !!f.jaugeageApplicable, fait: !!f.jaugeageFait },
      { code: 'index', libelle: 'Relevé des index', applicable: !!f.indexApplicable, fait: !!f.indexFait },
      { code: 'inventaire', libelle: 'Inventaire zone piste', applicable: !!f.inventaireApplicable, fait: !!(f.inventaireFait || f.inventaireOuvertureFaite) },
    ];
    return def.map((e) => ({
      code: e.code,
      libelle: e.libelle,
      etat: !e.applicable ? 'sans_objet' : e.fait ? 'fait' : 'a_faire',
    }));
  }

  // Une commande attendue AUJOURD'HUI (date de la station), dans un statut où
  // la livraison est réellement attendue. Rend les carburants concernés.
  function livraisonAttendue(commandes, dateLocale) {
    const trouves = [];
    (commandes || []).forEach((c) => {
      if (!c || c.livraison_prevue_le !== dateLocale) return;
      if (STATUTS_COMMANDE_ATTENDUE.indexOf(c.statut) === -1) return;
      Object.keys(c.carburants || {}).forEach((k) => {
        const l = c.carburants[k];
        if (l && l.volumeL != null && Number(l.volumeL) > 0 && trouves.indexOf(k) === -1) trouves.push(k);
      });
    });
    return trouves.map((k) => LIBELLE_CARBURANT[k] || String(k).toUpperCase());
  }

  function listeCarburants(libelles) {
    if (libelles.length <= 1) return libelles.join('');
    return libelles.slice(0, -1).join(', ') + ' et ' + libelles[libelles.length - 1];
  }

  function heureLocale(iso, fuseau) {
    if (!iso) return null;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    const p = new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau || undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    const h = (p.find((x) => x.type === 'hour') || {}).value;
    const m = (p.find((x) => x.type === 'minute') || {}).value;
    return h && m ? h + ' h ' + m : null;
  }

  // Index de fin et inventaire de clôture peuvent se faire dans l'un ou l'autre ordre : la plage va de la plus petite à la plus grande heure.
  function bornes(a, b) {
    const ok = [a, b].filter((x) => x && !isNaN(new Date(x).getTime()));
    return ok.sort((x, y) => new Date(x) - new Date(y)).concat([null, null]).slice(0, 2);
  }

  function libelleQuart(q) {
    return q === 'matin' ? 'Quart du matin' : q === 'soir' ? 'Quart du soir' : '';
  }

  // Minutes depuis minuit -> « 13 h 15 ». L'heure vient de la station (finMinutes), jamais d'une constante ici.
  function heureDeMinutes(min) {
    return String(Math.floor(min / 60)).padStart(2, '0') + ' h ' + String(min % 60).padStart(2, '0');
  }

  // Deux bornes connues -> « de → à » ; une seule -> cette borne ; aucune -> null (la ligne est omise, jamais estimée).
  function plage(de, a) {
    const l = [de, a].filter(Boolean);
    return l.length ? l.join(' → ') : null;
  }

  // Variante caissière en service (lot INVENTAIRE-CAISSE-RENFORT, décision de Frédéric du 03/11 13:44 : à toutes les caissières) :
  // même carte de poste, même habillage, une carte « Ma caisse ». Le bouton diffère : la pilote (`piloteCaisse === true`) va au fil
  // (lien de l'Accueil, NexusFilCaisse.lienEntree) ; toute autre caissière va là où mène aujourd'hui sa prochaine action
  // (`inventaireLien`, donné par l'Accueil), sans fil. Aucun lien n'est recalculé ici ; aucun bloc piste.
  function modeleCaisse(f) {
    const fait = !!(f.inventaireOuvertureFaite || f.inventaireFait);
    const pilote = f.piloteCaisse === true;
    // Étape Clôture (étape 3 du fil) : pilote, fermeture due, clôture pas encore faite. L'entrée est alors faite ou non ; le lien du fil donne la prochaine étape.
    const fermetureAFaire = pilote && f.fermetureCaisseDue === true && !f.inventaireFait;
    const fermetureEnCours = fermetureAFaire && fait;
    const bouton = pilote
      ? (f.filCaisseLien ? { libelle: fermetureEnCours ? 'Commencer la clôture →' : 'Commencer l’inventaire →', href: f.filCaisseLien } : null)
      : (!fait && f.inventaireLien ? { libelle: 'Commencer l’inventaire →', href: f.inventaireLien } : null);
    const m = f.missions || { total: 0, faites: 0 };
    return {
      variante: 'caisse',
      mode: 'ouverture',
      prenom: f.prenom || '',
      poste: { libelle: 'Caisse', quart: libelleQuart(f.quart), depuis: heureLocale(f.heureDebut, f.fuseau), fin: f.finMinutes != null ? heureDeMinutes(Number(f.finMinutes)) : null, image: IMAGES_POSTE.caissiere },
      etapes: [{ code: 'comptage', libelle: 'Comptage d’entrée', etat: fait ? 'fait' : 'a_faire' }]
        .concat(fermetureAFaire ? [{ code: 'cloture', libelle: 'Clôture', etat: 'a_faire' }] : []),
      faites: fait ? 1 : 0, total: fermetureAFaire ? 2 : 1, filTermine: fait && !fermetureAFaire,
      bouton,
      reception: null, finQuart: null, fermeture: null, termine: null,
      incoherent: (!fait || fermetureAFaire) && !bouton,
      missions: null,
      raccourcis: { missions: { restantes: Math.max(0, m.total - m.faites), total: m.total }, fdj: f.fdjApplicable === true, fdjFait: f.fdjFait === true, datesCourtes: f.datesCourtesApplicable === true },
      points: Number(f.points) || 0,
    };
  }

  // Variante renfort en service : même entête que la caissière (carte de poste, pied « Changer de poste » / « Se déconnecter »),
  // sans comptage ni inventaire. Dates courtes y est toujours ouvert pour le poste du jour (décision du pilote) ; Missions suit.
  function modeleRenfort(f) {
    const m = f.missions || { total: 0, faites: 0 };
    return {
      variante: 'renfort',
      mode: 'ouverture',
      prenom: f.prenom || '',
      poste: { libelle: 'Renfort', quart: libelleQuart(f.quart), depuis: heureLocale(f.heureDebut, f.fuseau), fin: f.finMinutes != null ? heureDeMinutes(Number(f.finMinutes)) : null, image: IMAGES_POSTE.renfort },
      etapes: [], faites: 0, total: 0, filTermine: true,
      bouton: f.datesCourtesApplicable === true ? { libelle: 'Relever les dates courtes', href: 'NEXUS-Dates-Courtes-Releve-v1.html' } : null,
      reception: null, finQuart: null, fermeture: null, termine: null, incoherent: false, missions: null,
      raccourcis: { missions: { restantes: Math.max(0, m.total - m.faites), total: m.total }, fdj: false, fdjFait: false, datesCourtes: false, controleProduits: { libelle: LIBELLE_CONTROLE_PRODUITS, href: URL_CONTROLE_PRODUITS } },
      points: Number(f.points) || 0,
    };
  }

  // f : faits de l'Accueil. Rend null quand le mode ne s'applique pas.
  function iconeControleProduits() {
    const reg = root && root.NexusIcones;
    return reg && reg.img ? reg.img('mod-controle-catalogue', 24, { decoratif: true }) : '';
  }
  function iconeReception() {
    const reg = root && root.NexusIcones;
    return reg && reg.img ? reg.img('mod-reception-carburant', 24, { decoratif: true }) : '';
  }

  function modele(f) {
    if (f && f.enService && !f.consultationExterne && f.roleDuJour === 'caissiere') return modeleCaisse(f);
    if (f && f.enService && !f.consultationExterne && f.roleDuJour === 'renfort') return modeleRenfort(f);
    if (!f || !f.enService || f.consultationExterne || f.roleDuJour !== 'pompiste') return null;
    const etapes = etapesOuverture(f);
    // Lot 3 mobile : rang et total ne comptent pas les étapes « sans objet » (même total que l'Accueil).
    const comptees = etapes.filter((e) => e.etat !== 'sans_objet');
    const faites = comptees.filter((e) => e.etat === 'fait').length;
    const prochaine = etapes.find((e) => e.etat === 'a_faire') || null;
    const filTermine = !prochaine;
    const livraison = f.receptionApplicable ? livraisonAttendue(f.commandes, f.dateLocale) : null;
    const m = f.missions || { total: 0, faites: 0 };
    // Fermeture de la piste (lot FERMETURE-PISTE-20261031). Fin du quart lue par l'Accueil dans station_config.horaires
    // (finMinutes) ; sans elle, aucune fermeture n'est proposée. Le lien du fil est donné par l'Accueil, jamais recalculé ici.
    const maintenant = Number(f.maintenantMinutes);
    const debut = Number(f.finMinutes) - DELAI_FERMETURE_MIN;
    const fermetureOuverte = f.finMinutes != null && maintenant >= debut;
    const stepsFermeture = [
      { libelle: 'Index de fin de quart', fait: !f.finIndexApplicable || !!f.finIndexFait },
      // Quart clos par le serveur sans le comptage de cet employé : état explicite, avec un lien de clôture tardive, jamais « fait ».
      f.clotureServeurSansComptage
        ? { libelle: 'Inventaire de clôture non fait : quart clos automatiquement' + (f.clotureServeurSansComptage.heure ? ' à ' + f.clotureServeurSansComptage.heure : ''), fait: false, nonFait: true }
        : { libelle: 'Inventaire de clôture zone piste', fait: !!f.clotureInventaireFait },
    ];
    const fermetureFaites = stepsFermeture.filter((e) => e.fait).length;
    const fermetureFaite = fermetureFaites === stepsFermeture.length;
    const avecFermeture = f.finMinutes != null;
    const ecranFermeture = filTermine && fermetureOuverte && !fermetureFaite;
    const ecranTermine = avecFermeture && filTermine && fermetureFaite;
    const mode = ecranTermine ? 'termine' : ecranFermeture ? 'fermeture' : (avecFermeture && filTermine) ? 'ouverture_reduite' : 'ouverture';
    const rc = f.recap || {};
    const heureOuvertureFin = heureLocale(rc.ouvertureA, f.fuseau);
    return {
      mode,
      fermeture: avecFermeture ? {
        avant: heureDeMinutes(Number(f.finMinutes)),
        proposeeA: heureDeMinutes(debut),
        faites: fermetureFaites, total: stepsFermeture.length,
        etapes: stepsFermeture,
        // La barre se remplit de gauche à droite selon le nombre d'étapes faites, quel que soit l'ordre où elles le sont.
        segments: stepsFermeture.map((e, i) => i < fermetureFaites),
        // Quart clos par le serveur : le lien vers la clôture d'inventaire reste, libellé « en retard » (comptage tardif accepté).
        href: f.fermetureLien || null,
        tardive: !!f.clotureServeurSansComptage,
        commence: fermetureFaites > 0,
      } : null,
      termine: ecranTermine ? {
        apresMidi: f.quart === 'matin',
        ouverture: plage(heureLocale(rc.ouvertureDe, f.fuseau), heureOuvertureFin),
        // Clôture validée après celle du serveur : l'heure réelle seule, marquée « en retard » (pas une plage avec l'heure du serveur).
        fermeture: rc.fermetureTardive === true && rc.fermetureA && heureLocale(rc.fermetureA, f.fuseau)
          ? heureLocale(rc.fermetureA, f.fuseau) + ' (en retard)'
          : plage(heureLocale(bornes(rc.fermetureDe, rc.fermetureA)[0], f.fuseau), heureLocale(bornes(rc.fermetureDe, rc.fermetureA)[1], f.fuseau)),
        missions: m.total > 0 ? m.faites + ' sur ' + m.total : null,
        missionsToutes: m.total > 0 && m.faites >= m.total,
        // Le pointage de départ n'existe que si la station l'active ; sinon la sortie est la déconnexion.
        pointageActif: f.pointageActif === true,
      } : null,
      ouvertureFaiteA: heureOuvertureFin,
      prenom: f.prenom || '',
      poste: { libelle: f.libelleRole || 'Pompiste', quart: libelleQuart(f.quart), depuis: heureLocale(f.heureDebut, f.fuseau), fin: avecFermeture ? heureDeMinutes(Number(f.finMinutes)) : null, image: IMAGES_POSTE.pompiste },
      etapes, faites, total: comptees.length, filTermine,
      // Le bouton ne pointe que vers le fil de l'Accueil, jamais vers une étape recalculée ici.
      bouton: (!filTermine && f.filLien) ? { libelle: 'Continuer : ' + prochaine.libelle, href: f.filLien } : null,
      reception: f.receptionApplicable ? { href: URL_RECEPTION, livraison: livraison && livraison.length ? livraison : null } : null,
      // Fin de quart : une fois le fil terminé, tant que le relevé de fin n'est pas final. Cible donnée par l'Accueil.
      finQuart: (!avecFermeture && filTermine && f.finQuartLien && !f.finQuartFait) ? { libelle: 'Fin de quart : relevé des index', href: f.finQuartLien } : null,
      // Une étape à faire sans bouton est une impasse : l'Accueil doit toujours fournir filLien.
      incoherent: !filTermine && !f.filLien,
      missions: filTermine ? { restantes: Math.max(0, m.total - m.faites), total: m.total } : null,
      points: Number(f.points) || 0,
    };
  }

  function html(v) {
    if (!v) return '';
    const p = v.poste;
    const sousLigne = [[p.quart, p.fin ? 'fin à ' + p.fin : ''].filter(Boolean).join(' · '), p.depuis ? 'En service depuis ' + p.depuis : ''].filter(Boolean);
    const carte = '<div class="ap-poste" id="apPoste"><div class="ap-poste-texte"><div class="ap-poste-nom">' + esc(p.libelle) + '</div>'
      + sousLigne.map((l) => '<div class="ap-poste-sous">' + esc(l) + '</div>').join('')
      + '</div><div class="ap-poste-image" style="background-image:url(\'' + esc(p.image) + '\')"></div></div>';
    const lignes = v.etapes.map((e) => {
      const marque = e.etat === 'a_faire' ? '○' : '✓';
      const note = e.etat === 'sans_objet' ? ' <span class="ap-sans-objet">sans objet</span>' : '';
      return '<li class="ap-etape ap-' + e.etat + '"><span class="ap-marque" aria-hidden="true">' + marque + '</span>' + esc(e.libelle) + note + '</li>';
    }).join('');
    const segments = v.etapes.filter((e) => e.etat !== 'sans_objet').map((e) => '<i class="' + (e.etat === 'a_faire' ? '' : 'ap-plein') + '"></i>').join('');
    let out = '';
    if (v.variante === 'caisse' || v.variante === 'renfort') {
      out += '<div class="ap-salut"><h1 class="ap-h1">Bonjour ' + esc(v.prenom) + '</h1></div>' + carte;
      if (v.variante === 'caisse') {
        out += '<section class="ap-fil" id="apFil"><div class="ap-fil-titre">Comptage Boutique</div>'
          + '<div class="ap-fil-compte">' + v.faites + ' sur ' + v.total + '</div><div class="ap-segments">' + segments + '</div><ul class="ap-etapes">' + lignes + '</ul>'
          + (v.bouton ? '<a class="ap-bouton ap-bouton-caisse" id="apBoutonPrincipal" href="' + esc(v.bouton.href) + '">' + esc(v.bouton.libelle) + '</a>' : '')
          + '</section>';
      } else if (v.bouton) {
        out += '<a class="ap-bouton ap-bouton-caisse ap-bouton-seul" id="apBoutonPrincipal" href="' + esc(v.bouton.href) + '">' + esc(v.bouton.libelle) + '</a>';
      }
      // Renfort en service seulement : second accès, sous « Relever les dates courtes » (bouton secondaire, 52 px de haut).
      if (v.raccourcis.controleProduits) out += '<a class="ap-bouton ap-secondaire ap-bouton-controle" id="apControleProduits" href="' + esc(v.raccourcis.controleProduits.href) + '"><span class="ap-camion">' + iconeControleProduits() + '</span>' + esc(v.raccourcis.controleProduits.libelle) + '</a>';
      // Ordre : fil, FDJ, Dates courtes (si le droit est ouvert), Missions.
      // FDJ pas encore compté : vrai bouton secondaire (contour), sans concurrencer celui du fil. Compté : simple ligne pour consulter.
      if (v.raccourcis.fdj) {
        out += v.raccourcis.fdjFait
          ? '<a class="ap-lien-discret" id="apFdj" href="NEXUS-FDJ-v1.html">✓ FDJ comptée</a>'
          : '<a class="ap-bouton ap-secondaire ap-bouton-fdj" id="apFdj" href="NEXUS-FDJ-v1.html">FDJ · Il est temps de compter vos jeux de grattage</a>';
      }
      // Message FDJ de la prise de poste (plus d'écran intermédiaire) : une ligne discrète, même texte.
      if (v.messageFdj && v.messageFdj.texte) out += '<p class="ap-lien-discret" id="apMessageFdj" style="text-decoration:none;">' + esc(v.messageFdj.texte) + '</p>';
      if (v.raccourcis.datesCourtes) out += '<a class="ap-lien-discret" id="apDatesCourtes" href="NEXUS-Dates-Courtes-Releve-v1.html">Dates courtes</a>';
      const r = v.raccourcis.missions.restantes;
      out += '<section class="ap-missions" id="apMissions"><div class="ap-fil-titre">Missions du jour</div><div class="ap-missions-sous">'
        + (r > 0 ? r + ' mission' + (r > 1 ? 's' : '') + ' à faire · <a href="' + URL_MISSIONS + '" id="apVoirMissions" class="ap-voir">Voir</a>' : (v.raccourcis.missions.total ? 'Toutes les missions sont faites' : 'Aucune mission aujourd’hui'))
        + '</div></section>';
      out += '<a class="ap-progression" id="apProgression" href="' + URL_PROGRESSION + '"><span>Ma progression · +' + v.points + ' point' + (v.points > 1 ? 's' : '') + ' aujourd’hui</span><span>Mes séries ›</span></a>';
      out += '<div class="ap-pied"><a href="' + URL_PRISE_DE_POSTE + '" id="apChangerPoste">Changer de poste</a><a href="#" id="apLogout">Se déconnecter</a></div>';
      return out;
    }
    if (v.mode === 'termine') {
      const t = v.termine;
      // Une coche n'est posée que sur ce qui est fait : « 0 sur N » et zéro point restent sans coche.
      const rec = [['Ouverture', t.ouverture, true], ['Fermeture', t.fermeture, true], ['Missions', t.missions, t.missionsToutes]].filter((x) => x[1]);
      const ligne = (texte, fait) => '<li class="ap-etape ' + (fait ? 'ap-fait' : 'ap-a_faire') + '"><span class="ap-marque" aria-hidden="true">' + (fait ? '✓' : '○') + '</span>' + texte + '</li>';
      out += '<div class="ap-salut"><h1 class="ap-h1" id="apTermine">Quart terminé. Merci ' + esc(v.prenom) + '</h1>'
        + (t.apresMidi ? '<div class="ap-poste-sous">La piste est prête pour le quart du soir</div>' : '') + '</div>' + carte;
      out += '<section class="ap-fil" id="apRecap"><ul class="ap-etapes">'
        + rec.map((x) => ligne(esc(x[0]) + ' · ' + esc(x[1]), x[2])).join('')
        + ligne('+' + v.points + ' point' + (v.points > 1 ? 's' : '') + ' aujourd’hui', v.points > 0) + '</ul>'
        + (t.pointageActif
          ? '<a class="ap-bouton" id="apBoutonDepart" href="' + URL_POINTAGE + '">Pointer mon départ</a>'
          : '<a class="ap-bouton" id="apTerminerService" href="#">Terminer mon service</a>'
            + '<div class="ap-poste-sous" id="apTerminerErreur" hidden>Service non clos</div>')
        + '</section>';
      out += '<a class="ap-lien-discret" id="apResterEncore" href="' + URL_MISSIONS + '">Je reste encore : voir les missions</a>';
      out += '<a class="ap-progression" id="apProgression" href="' + URL_PROGRESSION + '"><span>Ma progression · +' + v.points + ' point' + (v.points > 1 ? 's' : '') + ' aujourd’hui</span><span>Mes séries ›</span></a>';
      out += '<div class="ap-pied"><a href="' + URL_PRISE_DE_POSTE + '" id="apChangerPoste">Changer de poste</a>' + (t.pointageActif ? '<a href="#" id="apLogout">Se déconnecter</a>' : '') + '</div>';
      return out;
    }
    out += '<div class="ap-salut"><h1 class="ap-h1">Bonjour ' + esc(v.prenom) + '</h1></div>';
    out += carte;
    if (v.mode === 'fermeture') {
      const fe = v.fermeture;
      out += '<section class="ap-fil" id="apFermeture"><div class="ap-fil-titre">Fermeture de la piste · avant ' + esc(fe.avant) + '</div>'
        + '<div class="ap-fil-compte">' + fe.faites + ' sur ' + fe.total + '</div><div class="ap-segments">'
        + fe.segments.map((x) => '<i class="' + (x ? 'ap-plein' : '') + '"></i>').join('') + '</div>'
        + '<ul class="ap-etapes" id="apEtapesFermeture">' + fe.etapes.map((e) => '<li class="ap-etape ' + (e.fait ? 'ap-fait' : 'ap-a_faire') + (e.nonFait ? ' ap-non-fait' : '') + '"><span class="ap-marque" aria-hidden="true">' + (e.fait ? '✓' : e.nonFait ? '!' : '○') + '</span>' + esc(e.libelle) + '</li>').join('') + '</ul>'
        + (fe.href ? '<a class="ap-bouton" id="apBoutonFermeture" href="' + esc(fe.href) + '">' + (fe.tardive ? 'Faire ma clôture (en retard)' : fe.commence ? 'Continuer la fermeture' : 'Commencer la fermeture') + '</a>' : '')
        + '<div class="ap-fil-resume">' + (v.ouvertureFaiteA ? '✓ Ouverture faite à ' + esc(v.ouvertureFaiteA) : '✓ Ouverture faite') + '</div>'
        + (v.missions && v.missions.restantes > 0 ? '<div class="ap-fil-resume">' + v.missions.restantes + ' mission' + (v.missions.restantes > 1 ? 's' : '') + ' restante' + (v.missions.restantes > 1 ? 's' : '') + ' · <a href="' + URL_MISSIONS + '" id="apVoirMissions" class="ap-voir">Voir</a></div>' : '')
        + '</section>';
    } else if (v.mode === 'ouverture_reduite') {
      out += '<section class="ap-fil" id="apFil"><div class="ap-fil-titre">✓ Ouverture de la piste terminée</div>'
        + '<div class="ap-fil-resume">Fermeture proposée à partir de ' + esc(v.fermeture.proposeeA) + '</div></section>';
    } else {
      out += '<section class="ap-fil" id="apFil"><div class="ap-fil-titre">' + (v.filTermine ? 'Ouverture de la piste terminée' : 'Ouverture de la piste')
        + '</div><div class="ap-fil-compte">' + v.faites + ' sur ' + v.total + '</div><div class="ap-segments">' + segments + '</div><ul class="ap-etapes">' + lignes + '</ul>'
        + (v.bouton ? '<a class="ap-bouton" id="apBoutonPrincipal" href="' + esc(v.bouton.href) + '">' + esc(v.bouton.libelle) + '</a>' : '')
        + '</section>';
    }
    if (v.reception) {
      const l = v.reception.livraison;
      out += '<a class="ap-reception' + (l ? ' ap-attendue' : '') + '" id="apReception" href="' + esc(v.reception.href) + '"><span class="ap-camion">' + iconeReception() + '</span><span><b>Réception carburant</b><br><span class="ap-reception-sous">'
        + (l ? 'Livraison prévue aujourd’hui · ' + esc(listeCarburants(l)) : 'Un camion arrive ? Commencez ici') + '</span></span></a>';
    }
    // Bouton secondaire (encadré) sous les missions : « Commencer les missions » reste le seul bouton principal.
    if (v.mode === 'ouverture_reduite' && v.fermeture.href) {
      out += '<a class="ap-lien-discret" id="apFermerMaintenant" href="' + esc(v.fermeture.href) + '">Fermer la piste maintenant</a>';
    }
    if (v.finQuart) {
      out += '<a class="ap-bouton ap-secondaire" id="apFinQuart" href="' + esc(v.finQuart.href) + '">' + esc(v.finQuart.libelle) + '</a>';
    }
    // Lot 3 mobile : la mission n'apparaît que dans le fil ; ce lien reste toujours visible en bas de l'Accueil du pompiste.
    out += '<a class="ap-lien-discret" id="apMesMissions" href="' + URL_MISSIONS + '">Mes missions</a>';
    out += '<a class="ap-progression" id="apProgression" href="' + URL_PROGRESSION + '"><span>Ma progression · +' + v.points + ' point' + (v.points > 1 ? 's' : '') + ' aujourd’hui</span><span>Mes séries ›</span></a>';
    out += '<div class="ap-pied"><a href="' + URL_PRISE_DE_POSTE + '" id="apChangerPoste">Changer de poste</a><a href="#" id="apLogout">Se déconnecter</a></div>';
    return out;
  }

  // Le message FDJ confié par la prise de poste : lu UNE fois (effacé), pour cet employé, pas périmé (4 h).
  const CLE_MESSAGE_FDJ = 'nexus_message_fdj_prise_de_poste';
  function consommerMessageFdj(stockage, employeeId, maintenant) {
    try {
      const brut = stockage.getItem(CLE_MESSAGE_FDJ);
      if (!brut) return null;
      stockage.removeItem(CLE_MESSAGE_FDJ);
      const m = JSON.parse(brut);
      if (!m || !m.texte || String(m.employee) !== String(employeeId)) return null;
      if (!(maintenant - Number(m.t) < 4 * 3600 * 1000)) return null;
      return { texte: String(m.texte), ton: m.ton === 'conflit' ? 'conflit' : 'info' };
    } catch (e) { return null; }
  }

  const api = { consommerMessageFdj, CLE_MESSAGE_FDJ, etapesOuverture, livraisonAttendue, heureLocale, heureDeMinutes, DELAI_FERMETURE_MIN, modele, html, STATUTS_COMMANDE_ATTENDUE, URL_RECEPTION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NexusAccueilPiste = api;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null));
