// NEXUS — rôle habituel, rôle du jour, permissions (05/09/2026).
//
// Trois notions que NEXUS confondait implicitement, et que l'audit A11 a
// séparées :
//
//   rôle habituel  = employees.role  — ce que l'employé EST administrativement
//   rôle du jour   = shifts.role     — ce qu'il FAIT aujourd'hui
//   permissions    = dérivées de la FICHE, jamais du rôle du jour
//
// Le cas révélateur : Employé Test B, caissier sur sa fiche, pompiste pour le
// service du jour. L'Accueil et Missions disaient « pompiste » ; le Cockpit
// affichait « CAISSIER » ; et l'Inventaire, en cas de panne réseau, retombait
// sur la fiche et faisait compter la BOUTIQUE à un pompiste.
//
// Ces tests gardent la séparation. Ils ne vérifient pas des libellés : ils
// exécutent les fonctions extraites des écrans.
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const RACINE = __dirname;
let ok = 0;
function verifier(libelle, condition) {
  console.log(`${condition ? 'OK  ' : 'ÉCHEC'} — ${libelle}`);
  assert.ok(condition, libelle);
  ok++;
}
const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const sansCommentaires = s => s.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

// Extrait une fonction nommée d'un écran, accolades équilibrées.
function extraire(source, nom) {
  const debut = source.indexOf(`async function ${nom}(`) >= 0
    ? source.indexOf(`async function ${nom}(`)
    : source.indexOf(`function ${nom}(`);
  assert.ok(debut !== -1, `fonction ${nom} introuvable`);
  let i = source.indexOf('{', debut), p = 1, j = i + 1;
  while (p > 0 && j < source.length) { if (source[j] === '{') p++; else if (source[j] === '}') p--; j++; }
  return source.slice(debut, j);
}

// ── 1. L'Inventaire n'invente jamais le poste du jour ────────────────────
const INV = lire('NEXUS-Inventaire-v1.html');
const INV_CODE = sansCommentaires(INV);

// S-4 (05/09/2026) : `chargerRoleDuJour` ne lit plus `shifts` lui-même — il
// délègue à la primitive unique `nexusServiceCourant` (nexus-auth.js). Le
// bac à sable injecte donc la primitive, et non plus une chaîne Supabase.
//
// Les garanties A11 vérifiées ci-dessous sont INCHANGÉES : c'est
// l'implémentation qui a bougé, pas le contrat. La fiche employé ne doit
// jamais servir de repli au poste du jour.
async function resoudreRole(reponseService) {
  const contexte = {
    nexusServiceCourant: async () => reponseService,
    employeeCourant: { id: 'emp-1', role: 'caissier', site_id: 'site-1' },  // fiche : caissier
    dateISO: () => '2026-09-05',
    console: { error: () => {}, info: () => {} },
  };
  const src = extraire(INV, 'chargerRoleDuJour');
  const fn = new Function('nexusServiceCourant', 'employeeCourant', 'dateISO', 'console',
    `${src}; return chargerRoleDuJour();`);
  return fn(contexte.nexusServiceCourant, contexte.employeeCourant, contexte.dateISO, contexte.console);
}

// Les trois réponses possibles de la primitive.
const erreurReseau = { erreur: true };
const aucunService = { aucun: true };
const servicePompiste = { service: { id: 's-1', role: 'pompiste', quart: 'matin', site_id: 'site-1' } };

(async () => {
  const surErreur = await resoudreRole(erreurReseau);
  verifier('erreur réseau : le poste du jour est déclaré INDÉTERMINÉ',
    surErreur.indetermine === 'reseau');
  verifier('erreur réseau : la fiche employé n’est JAMAIS renvoyée',
    surErreur.role === undefined && !JSON.stringify(surErreur).includes('caissier'));

  const sansService = await resoudreRole(aucunService);
  verifier('aucun service : le poste du jour est déclaré INDÉTERMINÉ',
    sansService.indetermine === 'absent');
  verifier('aucun service : aucun rôle opérationnel n’est inventé',
    sansService.role === undefined && !JSON.stringify(sansService).includes('caissier'));

  const avecService = await resoudreRole(servicePompiste);
  verifier('service pompiste : c’est le poste du SERVICE qui est retenu',
    avecService.role === 'pompiste' && !avecService.indetermine);

  // ── 2. Et il bloque proprement plutôt que de continuer ─────────────────
  verifier('un poste indéterminé arrête le workflow au lieu de choisir une zone',
    /if \(resolution\.indetermine\) \{ bloquerFauteDeRoleDuJour\(resolution\.indetermine\); return; \}/.test(INV_CODE));
  const bloc = extraire(INV, 'bloquerFauteDeRoleDuJour');
  verifier('l’arrêt explique ce qui manque', /Poste du jour indéterminé/.test(bloc));
  verifier('l’arrêt distingue panne réseau et absence de prise de poste',
    /connexion au serveur a échoué/.test(bloc) && /Aucune prise de poste/.test(bloc));
  verifier('l’arrêt permet de réessayer', /reessayerRoleDuJour/.test(bloc) && /reload\(\)/.test(bloc));
  // S-4 : la journalisation a suivi la lecture. Elle vit désormais dans la
  // primitive unique — c'est elle qui interroge `shifts`. La garantie est
  // la même : une panne technique se journalise en `error`, jamais en
  // silence, et l'écran la traduit en `indetermine: 'reseau'`.
  const AUTH_CODE = sansCommentaires(lire('nexus-auth.js'));
  verifier('l’erreur technique est journalisée par la primitive',
    /console\.error\('Service courant : lecture impossible/.test(AUTH_CODE));
  verifier('l’écran traduit l’erreur de la primitive en poste indéterminé',
    /r\.erreur/.test(INV_CODE) && /indetermine: 'reseau'/.test(INV_CODE));
  verifier('aucun repli vers la fiche ne subsiste dans la résolution du poste',
    !/return employeeCourant\.role/.test(INV_CODE));

  // ── 3. Cockpit et Brief : le badge décrit l'activité, pas le statut ─────
  for (const f of ['NEXUS-Cockpit-v2.html', 'NEXUS-Brief-v1.html']) {
    const code = sansCommentaires(lire(f));
    // S-4 : `lirePosteDuJour` reçoit désormais l'employé complet — la
    // primitive exige l'employé ET son site — et lit le service réellement
    // actif au lieu de borner à minuit local de l'appareil.
    verifier(`${f} : le badge lit le poste du jour`,
      /manager_role = await lirePosteDuJour\(employee\) \|\| ''/.test(code)
      // B0-perf-4a : le Brief lance la lecture tôt puis l'attend après la garde.
      || (/const lecturePoste = lirePosteDuJour\(employee\)/.test(code)
        && /manager_role = await lecturePoste \|\| ''/.test(code))
      // Cockpit 4b-quater : la lecture part avec les autres, le badge l'attend.
      || (/const pPoste = lirePosteDuJour\(employee\)/.test(code)
        && /manager_role = await pPoste \|\| ''/.test(code)));
    verifier(`${f} : le badge ne lit plus la fiche`,
      !/manager_role = employee\.role/.test(code));
    verifier(`${f} : le badge passe par la primitive unique`,
      /await nexusServiceCourant\(employee\)/.test(code));
    verifier(`${f} : sans service actif, le badge reste vide plutôt qu’inventé`,
      /return r\.service \? r\.service\.role : null/.test(code));
  }

  // ── 4. Les permissions n'ont pas bougé ─────────────────────────────────
  // L'audit A11 a dénombré 57 contrôles applicatifs sur la fiche employé
  // (manager/gerant). Ce lot ne devait en toucher AUCUN.
  //
  // Le 16/09/2026, cette garde a rougi — 54 au lieu de 55 — et elle avait
  // tort. Aucun contrôle n'avait disparu : dans `nexus-auth.js`, deux COPIES
  // de `role === 'manager' || role === 'gerant'` ont cédé la place à un appel
  // à `nexusEstManager`, la règle unique du fichier. Les contrôles sont
  // toujours là ; ils ont changé de FORME. Compter les copies inline était
  // une approximation du vrai invariant : COMBIEN D'ENDROITS décident qu'un
  // employé est manager. Une garde qui ne sait compter qu'une forme punit la
  // factorisation et récompense le copier-coller — c'est exactement ce que
  // `regle-pointage-source-unique` reproche au code qu'elle surveille.
  //
  // Les deux formes sont donc comptées ensemble, et le total reste FIGÉ :
  // un contrôle réellement supprimé le fait baisser. La comptabilité se
  // ferme ligne à ligne :
  //   55  copies inline dénombrées le 05/09
  //   −2  copies converties en appel à la règle unique (nexus-auth.js)
  //   +5  appels à la règle unique : les 2 conversions ci-dessus, plus les
  //       3 points de décision introduits par le volet D du 16/09
  //       (nexus-auth.js : régularisation manager ; Cockpit : deux gardes
  //        d'affichage de la section des services ouverts)
  //   +1 appel introduit le 19/09 par la régularisation d'une réception
  //       passée (NEXUS-Carburant-Reception-v1.html : `peutRegulariser`,
  //       le miroir d'affichage de trg_garde_regularisation_reception)
  //   +1 appel introduit le 08/10 par la saisie des versements de
  //       régularisation (NEXUS-Analyse-Ecarts-v1.html : `EST_MANAGER`,
  //       qui n'offre le bouton qu'aux managers ; le serveur refuse seul)
  //   +1 appel introduit le 11/11 par la page Tempo V2 (NEXUS-Tempo-v2.html :
  //       garde manager/gérant de l'écran, via la règle unique ; la page ne
  //       lit aucune donnée dans le lot V1)
  //   +1 appel introduit le 11/11 par le lot B de Tempo V2
  //       (NEXUS-Tempo-v2-Quarts.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 12/11 par la carte Mois de Tempo V2
  //       (NEXUS-Tempo-v2-Mois.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 12/11 par la carte Jours de Tempo V2
  //       (NEXUS-Tempo-v2-Jours.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 12/11 par la carte Vacances de Tempo V2
  //       (NEXUS-Tempo-v2-Vacances.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 12/11 par la carte Piste et boutique de Tempo V2
  //       (NEXUS-Tempo-v2-PisteBoutique.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 12/11 par la carte Pompistes de Tempo V2
  //       (NEXUS-Tempo-v2-Pompistes.html : même garde manager, même règle unique ;
  //       la page ne fait que lire)
  //   +1 appel introduit le 14/11 par le lot Consulter/Modifier de NEXUS-Campagne-v2.html
  //       (bouton « Modifier » réservé au manager ; même règle unique, la RLS UPDATE reste la barrière)
  //   +1 appel introduit le 14/11 par la page NEXUS-Campagne-v2-Objectifs.html (garde manager/gérant ;
  //       le bloc objectifs a quitté NEXUS-Campagne-v2.html, la RLS d'insertion reste la barrière)
  //   +1 appel introduit le 14/11 par la page NEXUS-Campagne-v2-Ventes.html (garde manager/gérant ;
  //       la page ne publie que par la RPC campagne_ventes_publier, la RLS d'insertion reste la barrière)
  //   = 71 points de décision.
  const RE_SOURCE = /\b(employee|employeCourant|employeeCourant|emp|e)\.role\b(?!_)/;

  // La DÉFINITION de `nexusEstManager` n'est PAS un point de décision : elle
  // est la règle elle-même. La compter reviendrait à dire qu'écrire la règle
  // une fois de plus renforce les permissions.
  const sansLaDefinition = t => {
    const retirer = (src, signature) => {
      const i = src.indexOf(signature);
      if (i === -1) return src;
      const j = src.indexOf('\n}', i);
      return src.slice(0, i) + src.slice(j === -1 ? src.length : j);
    };
    // Re-pin 92 → 93 (CONTROLE-CATALOGUE, CC-4) : +1 point de décision, aucun perdu (visibilité de la tuile « Contrôle catalogue » dans NEXUS-Produits-v1.html : gérant, manager et créateur, même règle que la tuile Optima et que l'accès à la page ; la garde réelle reste le serveur, controle_catalogue_lister et controle_catalogue_changer_statut). Le Produits passe de 2 à 3 points ; aucun autre fichier ne change.
    // Re-pin 91 → 92 (SUIVI-PAGES-MENU, 21/12/2026) : +1 point de décision, aucun perdu (règle d'AFFICHAGE `estGerantOuCreateur` de nexus-navigation.js : l'entrée « Pages consultées » n'est montrée qu'au gérant et au créateur, même condition que la page ; le manager ne la voit pas ; la garde réelle reste la fonction suivi_pages_resume).
    // Re-pin 89 → 91 (SUIVI-PAGES-CONSULTEES, incrément 3) : +2 points de décision, aucun perdu (la garde « gérant ou créateur » de NEXUS-Pages-Consultees-v1.html et celle du lien de Paramètres Station ; le manager y est refusé, la fonction de base le refuse aussi).
    // Re-pin 87 → 89 (MULTISITE-C1, 18/12/2026) : +2 points de décision, aucun perdu (la garde « gérant ou créateur » de NEXUS-Mise-En-Route-v1.html et celle de la carte « Mise en route » de Paramètres Station ; le manager y est refusé).
    // PA-3 (branchement d'Optima) : la règle de NEXUS-Achats-v1.html admet désormais le manager ; même nombre de points (87), la règle reste une seule ligne.
    // Re-pin 86 → 87 (PA-1b, tuile Optima dans Produits) : +1 point de décision, aucun perdu (visibilité de la tuile réservée au gérant et au créateur, NEXUS-Produits-v1.html, même règle que l'accès à la page ; le manager ne la voit pas).
    // Re-pin 84 → 86 (Pilotage des achats, PA-1) : +2 points de décision, aucun perdu (la garde de gestion appelée par la page et la règle pure gérant/créateur, NEXUS-Achats-v1.html) ; le manager y est refusé.
    // Re-pin 75 → 81 : +6 points, aucun perdu (Cockpit-v2 gardé, 5 pages gardées en plus de leur test propre). Idem pour la garde partagée nexusRequireGestion (lot GARDE-GESTION-EMPLOYE-20261124) : sa définition est la règle, pas un point d'appel. Re-pin 82 → 83 : +1, écran de remplacement de périodes d'import (garde nexusRequireGestion, rôle réel du gérant ; le droit est en plus contrôlé dans la fonction SQL). Re-pin 81 → 82 : +1, section Comptes de l'équipe, Paramètres-Station (garde `nexusEstManager(employee)` sur le rôle réel, jamais le rôle du jour).
    return retirer(retirer(t, 'function nexusEstManager('), 'function nexusRequireGestion(');
  };

  const pointsParFichier = {};
  for (const f of fs.readdirSync(RACINE)) {
    if (!/\.(js|html)$/.test(f) || f.startsWith('test_')) continue;
    for (const l of sansLaDefinition(lire(f)).split('\n')) {
      if (l.trim().startsWith('//')) continue;
      const copie = RE_SOURCE.test(l) && /'(manager|gerant)'/.test(l);
      const appel = /nexusEstManager\(|nexusRequireGestion\(/.test(l);
      if (copie || appel) pointsParFichier[f] = (pointsParFichier[f] || 0) + (copie ? 1 : 0) + (appel ? 1 : 0);
    }
  }
  const permissions = Object.values(pointsParFichier).reduce((a, b) => a + b, 0);
  verifier(`les contrôles de permission sur la fiche sont intacts (${permissions}` +
    `${permissions === 93 ? '' : ' — répartition : ' + JSON.stringify(pointsParFichier)})`,
    permissions === 93);
  verifier('les ensembles de rôles autorisés restent sur la fiche employé',
    /ROLES_AUTORISES = new Set\(\['manager', 'gerant'\]\)/.test(lire('nexus-inventaire-transferts-internes.js'))
    && /ROLES = new Set\(\['manager', 'gerant'\]\)/.test(lire('nexus-inventaire-stock-controle-cible-v2.js')));

  // ── 5. Missions et modules restent sur le poste du jour ────────────────
  const MISSIONS = sansCommentaires(lire('NEXUS-Missions-v1.html'));
  const APP = sansCommentaires(lire('NEXUS-App-v1.html'));
  verifier('Missions filtre le catalogue sur le poste du jour',
    /role_required\.includes\(roleDuJour\)/.test(MISSIONS));
  verifier('Missions ne filtre jamais sur la fiche employé',
    !/role_required\.includes\(employee\w*\.role\)/.test(MISSIONS));
  verifier('l’Accueil décide de l’accès aux modules sur le poste du jour',
    /function roleADroitModule\(module, roleDuJour\)/.test(APP));
  // Le comportement, pas le commentaire : hors de la matrice, on ne masque pas.
  const droitModule = extraire(APP, 'roleADroitModule');
  verifier('l’Accueil ne masque rien quand le poste est inconnu',
    /if \(roleDuJour in table\) return table\[roleDuJour\];[\s\S]{0,120}return true;/.test(droitModule));

  // ── 6. Le vocabulaire divergent est assumé, pas corrigé ici ────────────
  verifier('la dette `caissier` / `caissiere` est documentée là où elle mord',
    /dette de vocabulaire/.test(INV));

  console.log(`\n${ok} vérifications passées.`);
})();
