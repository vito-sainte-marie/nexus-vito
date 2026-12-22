// NEXUS — Relevés piste : logique pure (aucun accès réseau, aucun DOM).
// Carnet d'aide au relevé et à la recopie ; Decenium reste la référence.
// Lot FAST-TRACK-POMPISTE-RELEVES-PISTE-20261016 — Test uniquement.
(function (root) {
  'use strict';

  const SEUIL_ECART_INDICATIF_L = 4000; // provisoire, non validé (arbitrage restant)
  const MOMENTS = ['debut_q1', 'fin_q1', 'debut_q2', 'fin_q2'];
  // Arbitrage du 17/10/2026 : début = référence validée + confirmation (aucune
  // recopie, Decenium renseigne le début) ; fin = saisie complète + recopie.
  const MOMENTS_DEBUT = ['debut_q1', 'debut_q2'];
  const MOMENTS_FIN = ['fin_q1', 'fin_q2'];
  const estDebut = m => MOMENTS_DEBUT.indexOf(m) >= 0;
  const estFin = m => MOMENTS_FIN.indexOf(m) >= 0;
  const QUART_DU_MOMENT = { debut_q1: 'Q1', fin_q1: 'Q1', debut_q2: 'Q2', fin_q2: 'Q2' };
  // Habilitation : le pompiste n'accède qu'aux deux moments de son quart réel.
  // quartReel : 'Q1' | 'Q2' | autre/null (aucune habilitation).
  // quartReel accepte les libellés de `shifts.quart` ('matin' = Q1, 'soir' = Q2).
  function normaliserQuart(q) {
    const v = String(q == null ? '' : q).toLowerCase();
    if (v === 'q1' || v === 'matin') return 'Q1';
    if (v === 'q2' || v === 'soir') return 'Q2';
    return null;
  }
  // quartsReels : liste (ou valeur) des quarts affectés ce jour ; vide = aucun accès.
  // role : manager/gérant voient tous les moments (affichage ; la RLS reste l'autorité).
  function momentsHabilites(quartsReels, role) {
    if (role === 'manager' || role === 'gerant') return MOMENTS.slice();
    const qs = [].concat(quartsReels == null ? [] : quartsReels).map(normaliserQuart).filter(Boolean);
    return MOMENTS.filter(m => qs.indexOf(QUART_DU_MOMENT[m]) >= 0);
  }
  // Relevé d'index de DÉBUT du quart réellement occupé (accueil pompiste).
  // quart : 'matin'/'Q1' → debut_q1, 'soir'/'Q2' → debut_q2, sinon null.
  function momentDebutDuQuart(quart) {
    const q = normaliserQuart(quart);
    return q === 'Q1' ? 'debut_q1' : q === 'Q2' ? 'debut_q2' : null;
  }
  // Relevé d'index de FIN du quart réellement occupé : 'matin'/'Q1' → fin_q1, 'soir'/'Q2' → fin_q2, sinon null.
  function momentFinDuQuart(quart) {
    const q = normaliserQuart(quart);
    return q === 'Q1' ? 'fin_q1' : q === 'Q2' ? 'fin_q2' : null;
  }
  // L'index de début est FAIT uniquement si une ligne du bon site, du bon jour
  // et du bon moment est au statut `final`. Un brouillon, ou un relevé d'un
  // autre site/jour/moment, ne compte pas. L'auteur n'est pas exigé : le relevé
  // final d'un collègue du même quart suffit (pas de double saisie).
  function indexDebutFait(releves, cible) {
    if (!cible || !cible.site || !cible.date || !cible.moment) return false;
    return (releves || []).some(r => r && r.site === cible.site && r.date === cible.date
      && r.moment === cible.moment && r.statut === 'final');
  }
  // Moment du quart auquel on est : début tant que rien n'est final, sinon fin.
  // Tolérance de nuit (0 conforme, +1 toléré, +2..+9 à justifier, >=+10
  // alerte prioritaire, <0 diminution) : unité d'index à confirmer (compteur).
  const TOLERANCE_NUIT_MAX = 1, SEUIL_ALERTE_PRIORITAIRE = 10;
  function classerEcartNuit(ecart) {
    if (ecart == null || !Number.isFinite(Number(ecart))) return { code: null, ecart: null };
    const e = Number(ecart);
    let code;
    if (e < 0) code = 'diminution';
    else if (e === 0) code = 'conforme';
    else if (e <= TOLERANCE_NUIT_MAX) code = 'toleree';
    else if (e < SEUIL_ALERTE_PRIORITAIRE) code = 'a_justifier';
    else code = 'alerte_prioritaire';
    return { code, ecart: e };
  }
  // Référence ancienne : le dernier relevé validé date d'avant la veille (début de Q1) ou d'avant le jour (début de Q2).
  // Les compteurs ont tourné depuis : le contrôle rapide sur 2 chiffres n'a plus de sens, on saisit les 7 chiffres.
  function veilleDe(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || '')); if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] - 1)).toISOString().slice(0, 10);
  }
  function referenceAncienne(dateRef, date, moment) {
    if (!dateRef || !date) return false;
    if (moment === 'debut_q1') { const v = veilleDe(date); return !!v && String(dateRef) < v; }
    if (moment === 'debut_q2') return String(dateRef) < String(date);
    return false;
  }
  // « jeudi soir (05/11) » : jour, moment de la référence (fin de Q2 = soir, fin de Q1 = matin) et jj/mm.
  function libelleReference(dateRef, momentRef) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateRef || '')); if (!m) return '';
    const jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const j = jours[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
    const qui = momentRef === 'fin_q2' ? ' soir' : momentRef === 'fin_q1' ? ' matin' : '';
    return `${j}${qui} (${m[3]}/${m[2]})`;
  }
  // Référence de début de quart. reference : sept chiffres validés ou null.
  // saisie : ce que le pompiste a tapé (2 chiffres, ou 7 si complet).
  // Retour : { statut, valeurSept, ecart, ok } ; jamais une preuve absolue
  // d'identité des 7 chiffres (le contrôle partiel ne contrôle que 2 chiffres).
  function evaluerDebut(reference, saisie) {
    const s = String(saisie == null ? '' : saisie).replace(/\D/g, '');
    if (!estSeptChiffres(reference)) {
      return estSeptChiffres(s)
        ? { statut: 'indisponible', valeurSept: s, ok: true }
        : { statut: 'indisponible', valeurSept: null, ok: false, raison: 'SEPT_CHIFFRES_REQUIS' };
    }
    if (s.length === 2) {
      return s === reference.slice(-2)
        ? { statut: 'confirmee_deux_chiffres', valeurSept: reference, ok: true }
        : { statut: 'saisie_complete', valeurSept: null, ok: false, raison: 'DEUX_CHIFFRES_DIFFERENTS' };
    }
    if (estSeptChiffres(s)) return { statut: 'saisie_complete', valeurSept: s, ok: true };
    return { statut: 'saisie_complete', valeurSept: null, ok: false, raison: 'SAISIE_INCOMPLETE' };
  }

  // ---- Propre au site pilote (dette multisite, lot C3) : ces trois constantes décrivent SES pompes et SA fenêtre
  // Decenium. Un autre site n'a ni la pompe 5, ni la ligne « 1 GNR ». MULTISITE lot P : la page lit la configuration (station_pompes, via nexus-pompes-configuration.js) ; ces constantes ne sont plus que la valeur par défaut des fonctions pures et la référence de l'épreuve d'équivalence du site pilote.
  // Disposition physique des Tokheim : de gauche à droite. La pompe 5 ne porte que le GNR (un seul pistolet).
  const ORDRE_PHYSIQUE = {
    1: ['GO', 'SP'], 2: ['SP', 'GO'], 3: ['GO', 'SP'], 4: ['SP', 'GO'], 5: ['GNR'],
  };
  const POMPES = [1, 2, 3, 4, 5];
  const CLE_GNR = '5-GNR';
  // Ordre de la fenêtre « Volumes Carburant » de Decenium : 1 SP, 1 GO, 1 GNR, 2 SP, 2 GO, 3 SP, 3 GO, 4 SP, 4 GO.
  // Le GNR vient donc en TROISIÈME position, après les deux lignes de la pompe 1 (et non en dernier).
  const ORDRE_DECENIUM = ['1-SP', '1-GO', CLE_GNR, '2-SP', '2-GO', '3-SP', '3-GO', '4-SP', '4-GO'];
  // Ligne Decenium qui reçoit un compteur dont la pompe physique n'est pas celle de la ligne (pompe 5 → « 1 GNR »).
  const LIGNE_DECENIUM = { [CLE_GNR]: '1 GNR' };

  // Disposition du site pilote, en constantes : valeur par défaut des fonctions ci-dessous quand l'appelant ne passe pas la configuration
  // de sa station (MULTISITE lot P). La page, elle, passe TOUJOURS la disposition lue de station_pompes (nexus-pompes-configuration.js).
  // Même forme que NexusPompesConfiguration.disposition : POMPES, ORDRE_PHYSIQUE, ORDRE_DECENIUM, LIGNE_DECENIUM, CHIFFRES, CLE_GNR.
  const CHIFFRES_PILOTE = {};
  POMPES.forEach(p => ORDRE_PHYSIQUE[p].forEach(pr => { CHIFFRES_PILOTE[`${p}-${pr}`] = `${p}-${pr}` === CLE_GNR ? 7 : 6; }));
  const DISPOSITION_PILOTE = { POMPES, ORDRE_PHYSIQUE, ORDRE_DECENIUM, LIGNE_DECENIUM, CHIFFRES: CHIFFRES_PILOTE, CLE_GNR };

  // Ordre de recopie Decenium (voir ORDRE_DECENIUM).
  function ordreRecopieDecenium(disp) {
    return (disp || DISPOSITION_PILOTE).ORDRE_DECENIUM.map(k => { const [p, produit] = k.split('-'); return { pompe: Number(p), produit }; });
  }
  // Libellé d'une ligne de recopie qui n'a pas la même pompe dans Decenium ; null pour les lignes ordinaires.
  function libelleRecopie(ligne, disp) {
    const l = ligne && (disp || DISPOSITION_PILOTE).LIGNE_DECENIUM[`${ligne.pompe}-${ligne.produit}`];
    return l ? `Pompe ${ligne.pompe} · ${ligne.produit} → Decenium ligne ${l}` : null;
  }
  // Le quart est complet côté recopie quand TOUTES les lignes de l'ordre Decenium (GNR compris) sont recopiées.
  function recopieComplete(valeursServeur, disp) {
    return ordreRecopieDecenium(disp).every(l => { const v = valeursServeur && valeursServeur[`${l.pompe}-${l.produit}`]; return !!(v && v.recopiee); });
  }
  // Référence du GNR : la dernière fin de quart qui porte une valeur GNR valide. Aucune constante : sans fin de quart GNR
  // enregistrée, il n'y a pas de référence et le premier relevé se saisit en entier.
  // relevés : [{ date, moment, cree_le, valeurs: [{ pompe, produit, valeur_sept_chiffres }] }], dans n'importe quel ordre.
  function referenceGnr(releves, cleGnr) {
    const pompeGnr = Number(String(cleGnr || CLE_GNR).split('-')[0]);
    let meilleur = null;
    (releves || []).forEach(r => {
      if (!r || MOMENTS_FIN.indexOf(r.moment) < 0) return;
      const v = (r.valeurs || []).filter(x => x && Number(x.pompe) === pompeGnr && x.produit === 'GNR')
        .map(x => String(x.valeur_sept_chiffres == null ? '' : x.valeur_sept_chiffres).trim()).filter(estSeptChiffres)[0];
      if (!v) return;
      const cle = [String(r.date || ''), r.moment === 'fin_q2' ? '2' : '1', String(r.cree_le || '')].join('|');
      if (!meilleur || cle > meilleur.cle) meilleur = { cle, valeur: v, date: r.date, moment: r.moment };
    });
    return meilleur ? { valeur: meilleur.valeur, date: meilleur.date, moment: meilleur.moment } : null;
  }
  const PHRASE_PREMIER_RELEVE_GNR = 'Premier relevé du GNR : il n\'y a pas encore de référence. Saisissez les 7 chiffres lus sur le compteur.';

  function nettoyerSaisie(s) {
    return String(s == null ? '' : s).replace(/\D/g, '').slice(0, 7);
  }
  function estSeptChiffres(s) { return /^[0-9]{7}$/.test(String(s)); }

  // Conversion contrôlée 7 → 6 chiffres : on retire le chiffre de gauche.
  // sansPerte = ce chiffre est 0 (sinon la valeur Decenium est tronquée et le
  // dit à l'écran).
  // `cle` (ex. '5-GNR') : la ligne « 1 GNR » de Decenium porte les SEPT chiffres (capture du gérant), SP et GO en portent six.
  // Pour le GNR la valeur de recopie est donc la valeur lue, sans aucune troncature (rien n'est perdu).
  // MULTISITE lot P : le nombre de chiffres de la ligne vient de la configuration (disp.CHIFFRES), jamais du produit. 7 : valeur lue, sans
  // troncature ; moins : on retire les chiffres de gauche, et la troncature est sans perte quand ils valent tous 0.
  function convertirSeptVersSix(sept, cle, disp) {
    if (!estSeptChiffres(sept)) return null;
    const chiffres = Number(((disp || DISPOSITION_PILOTE).CHIFFRES || {})[cle]) || 6;
    if (chiffres >= 7) return { valeurDecenium: sept, troncatureSansPerte: true, chiffreRetire: null, chiffres: 7 };
    const retires = sept.slice(0, 7 - chiffres);
    return { valeurDecenium: sept.slice(7 - chiffres), troncatureSansPerte: /^0+$/.test(retires), chiffreRetire: retires, chiffres };
  }

  // Contrôle d'un index saisi face au précédent connu (nombre ou null).
  // niveau : 'ok' | 'indicatif' (écart > seuil, non bloquant)
  //        | 'fort' (recul : confirmation justifiée et tracée exigée)
  function controlerIndex(sept, precedent) {
    if (!estSeptChiffres(sept)) return { niveau: 'invalide', ecart: null };
    if (precedent == null || !Number.isFinite(Number(precedent))) return { niveau: 'ok', ecart: null, sansReference: true };
    const ecart = Number(sept) - Number(precedent);
    if (ecart < 0) return { niveau: 'fort', ecart, code: 'INDEX_INFERIEUR' };
    if (ecart > SEUIL_ECART_INDICATIF_L) return { niveau: 'indicatif', ecart, code: 'ECART_ELEVE' };
    return { niveau: 'ok', ecart };
  }

  // Une confirmation d'index en recul exige un motif non vide.
  function confirmationExceptionnelleValide(motif) {
    return typeof motif === 'string' && motif.trim().length >= 3;
  }

  // Comparaison fin Q1 / début Q2, compteur par compteur.
  // a, b : { 'pompe-produit': 'septChiffres' }. Les deux valeurs et auteurs
  // sont conservés par l'appelant ; ici on ne tranche jamais.
  function comparerQ1Q2(finQ1, debutQ2, disp) {
    const d = disp || DISPOSITION_PILOTE, clefs = [];
    d.POMPES.forEach(p => d.ORDRE_PHYSIQUE[p].forEach(pr => clefs.push(`${p}-${pr}`)));
    return clefs.map(k => {
      const a = finQ1 && finQ1[k], b = debutQ2 && debutQ2[k];
      let etat;
      if (!a || !b) etat = 'incomplet';
      else etat = a === b ? 'concordant' : 'divergent';
      return { clef: k, finQ1: a || null, debutQ2: b || null, etat, ecart: (a && b) ? Number(b) - Number(a) : null };
    });
  }

  // Revue des anomalies avant validation finale : une seule liste.
  function revueAnomalies(saisies, precedents, motifs, moment, disp) {
    const d = disp || DISPOSITION_PILOTE, lignes = [];
    d.POMPES.forEach(p => d.ORDRE_PHYSIQUE[p].forEach(pr => {
      const k = `${p}-${pr}`;
      const v = saisies[k];
      if (!v) { lignes.push({ clef: k, code: 'MANQUANT', bloquant: true }); return; }
      if (!estSeptChiffres(v)) { lignes.push({ clef: k, code: 'INVALIDE', bloquant: true }); return; }
      if (moment === 'debut_q1') { // écart de nuit : jamais bloquant
        const n = classerEcartNuit(precedents && precedents[k] != null ? Number(v) - Number(precedents[k]) : null);
        if (n.code && n.code !== 'conforme') lignes.push({ clef: k, code: 'NUIT_' + n.code.toUpperCase(), ecart: n.ecart, nuit: n.code, bloquant: false });
        return;
      }
      const c = controlerIndex(v, precedents ? precedents[k] : null);
      if (c.niveau === 'fort') {
        lignes.push({ clef: k, code: c.code, ecart: c.ecart, bloquant: !confirmationExceptionnelleValide(motifs && motifs[k]) });
      } else if (c.niveau === 'indicatif') {
        lignes.push({ clef: k, code: c.code, ecart: c.ecart, bloquant: false });
      }
    }));
    return { lignes, peutValider: !lignes.some(l => l.bloquant) };
  }

  // Corriger une valeur déjà cochée « recopiée » annule la coche.
  function appliquerCorrection(ligne, nouvelleSept) {
    if (ligne.valeurSept === nouvelleSept) return ligne;
    return Object.assign({}, ligne, { valeurSept: nouvelleSept, recopiee: false });
  }

  // Clés dont la valeur saisie diffère de celle déjà envoyée au serveur
  // (insert-only : seule la RPC tracée peut la changer).
  function ecartsServeur(saisies, valeursServeur) {
    return Object.keys(valeursServeur || {}).filter(k => {
      const s = saisies && saisies[k], v = valeursServeur[k];
      return estSeptChiffres(s) && v && v.valeur_sept_chiffres !== s;
    });
  }

  // Compteurs de pompes différentes qui portent exactement la même valeur
  // saisie : une recopie ou une faute de frappe, jamais bloquant.
  function valeursIdentiques(saisies, disp) {
    const d = disp || DISPOSITION_PILOTE, parValeur = {};
    d.POMPES.forEach(p => d.ORDRE_PHYSIQUE[p].forEach(pr => {
      const k = `${p}-${pr}`, v = saisies && saisies[k];
      if (estSeptChiffres(v)) (parValeur[v] = parValeur[v] || []).push(k);
    }));
    const doublons = {};
    Object.keys(parValeur).forEach(v => {
      const ks = parValeur[v];
      if (new Set(ks.map(k => k.split('-')[0])).size < 2) return;
      ks.forEach(k => { doublons[k] = ks.filter(x => x !== k && x.split('-')[0] !== k.split('-')[0]); });
    });
    return doublons;
  }

  const TEXTE_CONFIRMATION_RECOPIE = 'Je confirme avoir recopié les valeurs dans Decenium.';

  // Cause d'un échec d'envoi de la photo du jaugeage. Même principe que le pointage
  // (erreurDefinitive) : on ne devine pas, on regarde si le serveur a répondu.
  // Pas de réponse (hors ligne, coupure) = 'reseau' ; réponse de refus = 'refus'.
  // Storage ne pose pas de SQLSTATE : il renvoie statusCode (400/401/403) et un message.
  function causePhoto(erreur, enLigne) {
    if (enLigne === false) return { type: 'reseau', message: 'Photo non envoyée : pas de réseau. Réessayez, ou saisissez à la main.' };
    if (!erreur) return { type: 'reseau', message: 'Photo non envoyée. Réessayez, ou saisissez à la main.' };
    const code = String(erreur.statusCode || erreur.status || (erreur.originalError && erreur.originalError.status) || '');
    const texte = String(erreur.message || '').toLowerCase();
    if (/row-level security|violates|not allowed|unauthorized|forbidden/.test(texte) || code === '401' || code === '403') {
      return { type: 'refus', message: 'Photo refusée par NEXUS (ce n\'est pas un problème de réseau). Vous devez avoir un quart en cours aujourd\'hui sur ce site, avec le rôle pompiste. Si c\'est le cas, prévenez votre manager. Vous pouvez saisir les volumes à la main.' };
    }
    if (code === '413' || /too large|payload|exceeded/.test(texte)) {
      return { type: 'refus', message: 'Photo refusée : fichier trop lourd. Reprenez la photo de plus près ou saisissez à la main.' };
    }
    if (code === '415' || /mime|invalid.*type|unsupported/.test(texte)) {
      return { type: 'refus', message: 'Photo refusée : format non accepté (JPEG, PNG, WebP ou HEIC). Reprenez la photo ou saisissez à la main.' };
    }
    if (/^[45]\d\d$/.test(code)) {
      return { type: 'refus', message: 'Photo refusée par le serveur (code ' + code + '). Saisissez à la main et prévenez votre manager.' };
    }
    if (/failed to fetch|load failed|network|timeout|timed out|abort/.test(texte)) {
      return { type: 'reseau', message: 'Photo non envoyée (pas de réseau). Saisissez à la main ou réessayez.' };
    }
    const detail = String((erreur.name ? erreur.name + ' : ' : '') + (erreur.message || erreur.code || '')).slice(0, 140);
    return { type: 'inconnue', message: 'Photo non envoyée : erreur inattendue (' + detail + '). Ce n\'est pas forcément le réseau. Saisissez à la main et prévenez votre manager.' };
  }

  // Extension et type MIME d'une photo, d'après le type déclaré par l'appareil d'abord
  // (Android donne parfois un nom sans extension ou « image » / « 1699999.tmp »),
  // puis l'extension du nom. Seules les extensions admises par la politique Storage
  // (jpg, jpeg, png, webp, heic) sont rendues ; un format inconnu rend null.
  const TYPES_PHOTO = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/pjpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heic' };
  const MIME_PHOTO = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };
  function extensionPhoto(fichier) {
    const type = String((fichier && fichier.type) || '').toLowerCase().split(';')[0].trim();
    const nom = String((fichier && fichier.name) || '');
    const pointe = nom.lastIndexOf('.') >= 0 ? nom.slice(nom.lastIndexOf('.') + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    let ext = TYPES_PHOTO[type] || null;
    if (!ext && MIME_PHOTO[pointe]) ext = pointe === 'jpeg' ? 'jpg' : pointe;
    if (!ext && (type === '' || type === 'application/octet-stream' || type === 'image/*')) ext = 'jpg'; // photo d'appareil sans type : JPEG
    if (!ext) return null;
    return { ext, contentType: MIME_PHOTO[ext] };
  }

  // Pré-contrôle avant l'envoi : l'appel `est_pompiste_du_jour(site)` dit si l'utilisateur a un
  // quart en cours aujourd'hui avec le rôle pompiste. Seul un `false` franc bloque ; une erreur
  // d'appel ne bloque rien (la politique Storage reste l'autorité, ce contrôle ne fait que nommer la cause).
  function precontrolePompiste(reponse) {
    if (reponse && !reponse.error && reponse.data === false) {
      return { ok: false, message: 'Photo non envoyée : aucun quart en cours aujourd\'hui sur ce site avec le rôle pompiste pour votre compte. Ouvrez votre quart, ou prévenez votre manager. Vous pouvez saisir les volumes à la main.' };
    }
    return { ok: true };
  }

  const api = {
    MOMENTS_DEBUT, MOMENTS_FIN, estDebut, estFin, QUART_DU_MOMENT, normaliserQuart, momentsHabilites,
    momentDebutDuQuart, momentFinDuQuart, indexDebutFait,
    TOLERANCE_NUIT_MAX, SEUIL_ALERTE_PRIORITAIRE, classerEcartNuit, evaluerDebut, veilleDe, referenceAncienne, libelleReference,
    SEUIL_ECART_INDICATIF_L, MOMENTS, ORDRE_PHYSIQUE, POMPES, CLE_GNR, ORDRE_DECENIUM, LIGNE_DECENIUM, DISPOSITION_PILOTE,
    ordreRecopieDecenium, libelleRecopie, recopieComplete, referenceGnr, PHRASE_PREMIER_RELEVE_GNR, nettoyerSaisie, estSeptChiffres, convertirSeptVersSix,
    controlerIndex, confirmationExceptionnelleValide, comparerQ1Q2, revueAnomalies,
    appliquerCorrection, ecartsServeur, valeursIdentiques, TEXTE_CONFIRMATION_RECOPIE, causePhoto, extensionPhoto, precontrolePompiste,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NexusRelevesPiste = api;
})(typeof window !== 'undefined' ? window : globalThis);
