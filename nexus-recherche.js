// Recherche NEXUS « Que cherchez-vous à faire ? » (25/10/2026, décision de
// Frédéric) : l'index et la logique, extraits de NEXUS-App-v1.html pour que
// l'Accueil et Ma Progression utilisent la MÊME source (aucune copie).
// Le HTML du champ reste dans chaque page ; ce module ne fait que le câbler.
(function (root) {
  // PULSE-03a : l'index vient du registre canonique (nexus-navigation.js, chargé avant ce script). Registre absent : index vide, la page le dit.
  const PAGES_INDEX = (root.NexusNavigation) ? root.NexusNavigation.indexRecherche() : [];

  function normaliserRecherche(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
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

    const visibles = PAGES_INDEX.filter(p => {
      // Pointage désactivé pour tout le site (16/08/2026, demande de
      // Frédéric) : disparaît entièrement de la recherche, pour tous les
      // rôles — contrairement au cas "non requis pour le manager" plus bas
      // (pointageDesactive), qui laisse l'entrée visible mais grisée.
      if (p.href === 'NEXUS-Pointage-v1.html' && !pointageActif) return false;
      // Inventaire masqué pour un renfort (03/08/2026, demande de Frédéric) :
      // même logique que la mini-carte d'accueil — un renfort n'a pas de
      // comptage d'ouverture/clôture à faire, il ne doit donc pas non plus
      // le retrouver via la recherche.
      if (p.href === 'NEXUS-Inventaire-v1.html' && roleDuJour === 'renfort') return false;
      if (p.role === 'all') return true;
      if (p.role === 'manager') return estNiveauManager;
      if (p.role === 'createur') return !!employee.est_createur;
      return false;
    });

    function rendre(requete) {
      const q = normaliserRecherche(requete);
      if (!q) { resultats.innerHTML = ''; resultats.classList.remove('open'); return; }
      const matches = visibles.filter(p => normaliserRecherche(`${p.label} ${p.desc}`).includes(q)).slice(0, 8);
      if (!matches.length) {
        resultats.innerHTML = `<div class="recherche-vide">Aucune page ne correspond à « ${requete} ».</div>`;
        resultats.classList.add('open');
        return;
      }
      resultats.innerHTML = matches.map(p => {
        // Pointage garde son cas particulier même trouvé par la
        // recherche : non requis pour le poste manager par défaut.
        const pointageDesactive = p.href === 'NEXUS-Pointage-v1.html' && estNiveauManager && !pointageRequisManager;
        const forfaitVerrouille = p.forfait === 'professional' && !forfaitProfessional;
        const briefVerrouille = (p.href === 'NEXUS-Brief-v1.html' && briefNexusInclus === false);
        const desc = pointageDesactive ? 'Non requis pour votre poste — activable dans Paramètres Station' : p.desc;
        const badges = `${forfaitVerrouille ? ' <span class="nav-badge badge-premium">Professional</span>' : ''}${briefVerrouille ? ' <span class="nav-badge badge-soon">Non inclus</span>' : ''}${p.danger ? ' <span class="nav-badge badge-danger">⚠ Irréversible</span>' : ''}`;
        if (pointageDesactive) {
          return `<div class="recherche-item disabled"><div class="recherche-item-body"><div class="recherche-item-titre">${p.label}</div><div class="recherche-item-desc">${desc}</div></div></div>`;
        }
        return `<a class="recherche-item" href="${p.href}" data-forfait-verrouille="${forfaitVerrouille}" data-brief-verrouille="${briefVerrouille}" data-forfait-page="${p.href}">
          <div class="recherche-item-body">
            <div class="recherche-item-titre">${p.label}${badges}</div>
            <div class="recherche-item-desc">${desc}</div>
          </div>
          <div class="recherche-item-arrow">›</div>
        </a>`;
      }).join('');
      resultats.classList.add('open');

      resultats.querySelectorAll('a.recherche-item[data-forfait-verrouille="true"]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          afficherToastForfait(el.getAttribute('data-forfait-page'));
        });
      });
      resultats.querySelectorAll('a.recherche-item[data-brief-verrouille="true"]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          let toast = document.getElementById('forfaitToast');
          if (!toast) {
            toast = document.createElement('div');
            toast.id = 'forfaitToast';
            toast.className = 'forfait-toast';
            document.body.appendChild(toast);
          }
          toast.textContent = "💎 Brief NEXUS n'est pas inclus pour votre site — contactez votre créateur NEXUS pour l'activer.";
          toast.classList.add('visible');
          clearTimeout(toast._timeout);
          toast._timeout = setTimeout(() => toast.classList.remove('visible'), 4000);
        });
      });
    }

    input.addEventListener('input', () => rendre(input.value));
  }

  root.NexusRecherche = { PAGES_INDEX, normaliserRecherche, initRechercheNexus, exempleRecherche };
})(typeof window !== 'undefined' ? window : globalThis);
