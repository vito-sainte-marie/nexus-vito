// Recherche NEXUS « Que cherchez-vous à faire ? » (25/10/2026, décision de
// Frédéric) : l'index et la logique, extraits de NEXUS-App-v1.html pour que
// l'Accueil et Ma Progression utilisent la MÊME source (aucune copie).
// Le HTML du champ reste dans chaque page ; ce module ne fait que le câbler.
(function (root) {
  // PULSE-03a : l'index vient du registre canonique (nexus-navigation.js, chargé avant ce script). Registre absent : index vide, la page le dit.
  const PAGES_INDEX = (root.NexusNavigation) ? root.NexusNavigation.indexRecherche() : [];

  const MOTIF_FORFAIT = 'Disponible avec le forfait Professional';
  function normaliserRecherche(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }


  // PULSE-03a (b) : texte échappé avant toute insertion dans le HTML (le message « aucun résultat » insérait la requête brute).
  function echapperRecherche(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  const motsDe = (t) => normaliserRecherche(t).split(/[^a-z0-9+]+/).filter(Boolean);

  // Classement déterministe, sans IA : 100 libellé ou mot-clé principal exact ; 95 autre mot-clé exact ; 80 début du libellé ou d'un mot-clé ; 70 début d'un mot du libellé ou
  // d'un mot-clé ; 50 mot entier de la description. Plus de sous-chaîne parasite (« ean » ne trouve plus « référence »).
  // Plusieurs mots : chacun doit trouver sa place ; le score est celui du plus faible. Égalité : l'ordre de l'index.
  function scoreEntree(p, jetons, requeteComplete) {
    const libelle = normaliserRecherche(p.label);
    const mots = (p.mots || []).map(normaliserRecherche);
    if (libelle === requeteComplete || mots[0] === requeteComplete) return 100;
    if (mots.indexOf(requeteComplete) !== -1) return 95;
    if (libelle.indexOf(requeteComplete) === 0 || mots.some(m => m.indexOf(requeteComplete) === 0)) return 80;
    const motsLibelle = motsDe(p.label);
    const motsCles = [].concat.apply([], mots.map(motsDe));
    const motsDesc = motsDe(p.desc);
    let pire = 100;
    for (const j of jetons) {
      let sc = 0;
      if (motsLibelle.some(w => w.indexOf(j) === 0) || motsCles.some(w => w.indexOf(j) === 0)) sc = 70;
      else if (j.length >= 3 && motsDesc.indexOf(j) !== -1) sc = 50;
      if (!sc) return 0;
      pire = Math.min(pire, sc);
    }
    return pire;
  }
  function classerRecherche(index, requete, max) {
    const q = normaliserRecherche(requete).trim().replace(/\s+/g, ' ');
    if (!q) return [];
    const jetons = q.split(' ');
    return (index || []).map((p, i) => ({ p, i, sc: scoreEntree(p, jetons, q) }))
      .filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc || a.i - b.i).slice(0, max || 10).map(x => x.p);
  }
  // Habilitations, une seule fonction pour le champ de Pulse et la fenêtre : rôle, créateur, pointage actif, renfort.
  function entreeVisible(p, c) {
    if (p.href === 'NEXUS-Pointage-v1.html' && !c.pointageActif) return false;
    if (p.href === 'NEXUS-Inventaire-v1.html' && c.roleDuJour === 'renfort') return false;
    if (p.role === 'all') return true;
    if (p.role === 'manager') return !!c.estNiveauManager;
    if (p.role === 'createur') return !!(c.employee && c.employee.est_createur);
    if (p.role === 'gerant') return !!(root.NexusNavigation && root.NexusNavigation.estGerantOuCreateur(c.employee));   // SUIVI-PAGES-MENU : même règle que le menu et la page
    return false;
  }
  // État d'une entrée visible : verrouillée par le forfait ou le brief, ou non requise (pointage du manager). Texte du motif inclus.
  function etatEntree(p, c) {
    const pointageDesactive = p.href === 'NEXUS-Pointage-v1.html' && !!c.estNiveauManager && !c.pointageRequisManager;
    const forfaitVerrouille = p.forfait === 'professional' && !c.forfaitProfessional;
    const briefVerrouille = p.href === 'NEXUS-Brief-v1.html' && c.briefNexusInclus === false;
    let motif = '';
    if (pointageDesactive) motif = 'Non requis pour votre poste — activable dans Paramètres Station';
    else if (forfaitVerrouille) motif = MOTIF_FORFAIT;
    else if (briefVerrouille) motif = "Brief NEXUS n'est pas inclus pour votre site — contactez votre créateur NEXUS pour l'activer.";
    return { pointageDesactive, forfaitVerrouille, briefVerrouille, verrouille: !!motif, motif };
  }

  // Chaque exemple affiché doit renvoyer au moins un résultat : sans pointage
  // (page Ma Progression, ou site sans pointage), on ne propose pas d'arriver.
  function exempleRecherche(estNiveauManager, pointageActif) {
    if (estNiveauManager) return 'contrôler une caisse, comprendre ma marge, voir mon stock…';
    return pointageActif
      ? 'pointer mon arrivée, voir mes missions, ma progression…'
      : 'voir mes missions, faire un inventaire…';
  }

  function initRechercheNexus(employee, estNiveauManager, forfaitProfessional, briefNexusInclus, pointageRequisManager, roleDuJour, pointageActif, afficherToastForfait) {
    const input = document.getElementById('rechercheNexusInput');
    const resultats = document.getElementById('rechercheNexusResultats');
    if (!input || !resultats) return;

    // Exemples adaptés au discours de la personne (27/07/2026, demande de
    // Frédéric) : "marge" et "planning" (génération d'équipe) ne
    // signifient rien pour un employé — il cherche plutôt son pointage,
    // ses missions ou sa progression.
    // Reformulation en intention (10/08/2026, refonte "Porte NEXUS") :
    // remplace "Rechercher une page NEXUS (...)" par des exemples de ce
    // que l'utilisateur veut FAIRE, pas des noms de pages — cohérent avec
    // le nouveau label "Que cherchez-vous à faire ?" au-dessus du champ.
    input.placeholder = exempleRecherche(estNiveauManager, pointageActif);

    const contexte = { employee, estNiveauManager, forfaitProfessional, briefNexusInclus, pointageRequisManager, roleDuJour, pointageActif };
    const visibles = PAGES_INDEX.filter(p => entreeVisible(p, contexte));

    function rendre(requete) {
      const q = normaliserRecherche(requete);
      if (!q.trim()) { resultats.innerHTML = ''; resultats.classList.remove('open'); return; }
      const matches = classerRecherche(visibles, requete, 10);
      if (!matches.length) {
        resultats.innerHTML = `<div class="recherche-vide">Aucun module ne correspond à « ${echapperRecherche(requete)} ».</div>`;
        resultats.classList.add('open');
        return;
      }
      resultats.innerHTML = matches.map(p => {
        const e = etatEntree(p, contexte);
        const badges = `${e.forfaitVerrouille ? ' <span class="nav-badge badge-premium">Professional</span>' : ''}${e.briefVerrouille ? ' <span class="nav-badge badge-soon">Non inclus</span>' : ''}${p.danger ? ' <span class="nav-badge badge-danger">⚠ Irréversible</span>' : ''}`;
        const desc = e.verrouille ? e.motif : p.desc;
        // Un module verrouillé (forfait, brief, pointage non requis) reste visible, grisé et sans lien : jamais un clic sans effet.
        if (e.verrouille) {
          return `<div class="recherche-item disabled" aria-disabled="true" data-verrouille="true"><div class="recherche-item-body"><div class="recherche-item-titre">${echapperRecherche(p.label)}${badges}</div><div class="recherche-item-desc">${echapperRecherche(desc)}</div></div></div>`;
        }
        return `<a class="recherche-item" href="${echapperRecherche(p.href)}" data-forfait-page="${echapperRecherche(p.href)}">
          <div class="recherche-item-body">
            <div class="recherche-item-titre">${echapperRecherche(p.label)}${badges}</div>
            <div class="recherche-item-desc">${echapperRecherche(desc)}</div>
          </div>
          <div class="recherche-item-arrow">›</div>
        </a>`;
      }).join('');
      resultats.classList.add('open');
    }

    input.addEventListener('input', () => rendre(input.value));
  }

  root.NexusRecherche = { PAGES_INDEX, normaliserRecherche, initRechercheNexus, exempleRecherche, echapperRecherche, classerRecherche, entreeVisible, etatEntree, MOTIF_FORFAIT };
})(typeof window !== 'undefined' ? window : globalThis);
