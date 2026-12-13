// ------------------------------------------------------------
// NEXUS — Bloc « Objectifs et potentiel » du Brief (lot E du Brief v4, étape 4 ; fiche § 16, décisions du gérant 04/12/2026).
//
// Le Brief consomme, il ne recalcule rien : les objectifs et leur situation viennent de NexusObjectifsEcran (qui s'appuie sur
// NexusObjectifsMoteur), le potentiel vient du moteur d'écarts de marge déjà lu par le Brief (NexusMarge, via Marge+).
// Trois notions séparées : objectif (où je veux aller), prévision (où j'arrive à ce rythme), potentiel (ce que je pourrais gagner).
// Le potentiel est une estimation, jamais un gain réalisé ; un même article n'est compté qu'une fois ; aucune addition de natures.
// Sans droit de lecture des objectifs, la partie « objectifs » n'apparaît pas du tout. Module sans écriture.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGE = 'NEXUS-Objectifs-Station-v1.html';
  const nombre = (v, d) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v);
  const avecUnite = (v, c) => nombre(v, c.decimales) + ' ' + (c.unite === 'EUR TTC' ? '€ TTC' : (c.unite === 'EUR' ? '€' : c.unite));

  // Potentiel : une seule voix aujourd'hui (écarts de marge dans le groupe, Marge+). Passé par le moteur pour la règle du double compte.
  function potentielDepuisMarge(margePlus) {
    const M = global.NexusObjectifsMoteur;
    const lignes = (margePlus && margePlus.ecartsLignes) || [];
    if (!margePlus) return { etat: 'non_mesure' };
    const gains = lignes.map((e) => ({ moteur: 'marge_plus', cle: e.article, nature: 'marge_eur', montant: e.gainPotentiel, unite: 'EUR', statut: 'estime' }));
    const p = M.potentiel(gains, ['marge_plus']);
    const n = p.par_nature.find((x) => x.nature === 'marge_eur');
    return { etat: 'ok', estime: n ? n.estime : 0, realise: n ? n.realise : 0, articles: n ? n.lignes.length : 0, par_nature: p.par_nature };
  }

  function rendre(vue, margePlus) {
    const pot = potentielDepuisMarge(margePlus);
    let objectifs = '';
    if (vue && vue.droits && vue.droits.lire) {
      const avec = vue.cartes.filter((c) => c.cible != null);
      if (!avec.length) {
        objectifs = '<p class="obj-vide">Aucun objectif officiel posé pour ' + esc(vue.annee) + '.' + (vue.droits.proposer ? ' <a href="' + PAGE + '">Poser un objectif</a>.' : '') + '</p>' +
          '<p class="obj-note"><a href="' + PAGE + '">Voir les objectifs de la station</a></p>';
      } else {
        objectifs = '<ul class="obj-liste">' + avec.map((c) =>
          '<li data-objectif="' + esc(c.id) + '"><span class="obj-nom">' + esc(c.titre) + '</span> ' +
          (c.realise == null ? '<span class="obj-chiffre">Non mesuré</span>' : '<span class="obj-chiffre">' + esc(avecUnite(c.realise, c)) + '</span>') +
          ' sur <span class="obj-chiffre">' + esc(avecUnite(c.cible, c)) + '</span> · ' + esc(c.phrase.trajectoire) +
          (c.aFiabiliser ? ' <span class="obj-note">À fiabiliser.</span>' : '') +
          '<span class="obj-prevision" data-notion="prevision">' + (c.projection.etat !== 'trop_tot' ? 'Prévision à ce rythme, fin d\'année : ' + esc(avecUnite(c.projection.projete, c)) + '. ' : '') + esc(c.phrase.projection) + '</span></li>').join('') + '</ul>' +
          '<p class="obj-note"><a href="' + PAGE + '">Voir les objectifs de la station</a></p>';
      }
    }
    const potentiel = pot.etat !== 'ok'
      ? '<p class="obj-vide" data-notion="potentiel">Potentiel non mesuré : la lecture des écarts de marge a échoué ou n\'a pas de période.</p>'
      : pot.articles === 0 ? '<p class="obj-vide" data-notion="potentiel">Aucun écart de marge identifié sur la période analysée.</p>'
      : '<p class="obj-potentiel" data-notion="potentiel">Potentiel estimé : <span class="obj-chiffre">' + esc(nombre(pot.estime, 0)) + ' €</span> de marge sur ' + pot.articles + ' article' + (pot.articles > 1 ? 's' : '') +
        ' si leur marge rejoignait la médiane de leur groupe. Une hypothèse à vérifier, pas un gain : le gain réalisé n\'est pas mesuré ici.</p>';
    return '<div class="obj-bloc">' +
      (objectifs ? '<h3 class="obj-sous" data-notion="objectif">Objectif et prévision</h3>' + objectifs : '') +
      '<h3 class="obj-sous">Potentiel</h3>' + potentiel + '</div>';
  }

  // Le même bloc, en texte (rapport PDF) : mêmes mots que l'écran (rendre), jamais un autre calcul. `lisible` est faux sans droit de
  // lecture, sans objectif officiel posé ou sans vue : le rapport n'en écrit alors rien du tout.
  function texteDuBloc(vue, margePlus) {
    if (!vue || !Array.isArray(vue.cartes)) return { lisible: false, lignes: [], potentiel: null };
    // Comme l'écran : le potentiel se lit même sans droit sur les objectifs ou sans objectif posé ; la partie objectifs, non.
    const pot = potentielDepuisMarge(margePlus);
    const texte = pot.etat !== 'ok' ? 'Potentiel non mesuré : la lecture des écarts de marge a échoué ou n\'a pas de période.'
      : pot.articles === 0 ? 'Aucun écart de marge identifié sur la période analysée.'
      : 'Potentiel estimé : ' + nombre(pot.estime, 0) + ' € de marge sur ' + pot.articles + ' article' + (pot.articles > 1 ? 's' : '') +
        ' si leur marge rejoignait la médiane de leur groupe. Une hypothèse à vérifier, pas un gain : le gain réalisé n\'est pas mesuré ici.';
    const potentiel = { etat: pot.etat, texte, present: pot.etat === 'ok' && pot.articles > 0 };
    const avec = vue.droits && vue.droits.lire ? vue.cartes.filter((c) => c.cible != null) : [];
    if (!avec.length) return { lisible: false, lignes: [], potentiel };
    const lignes = avec.map((c) => ({
      id: c.id, titre: c.titre, aFiabiliser: !!c.aFiabiliser,
      valeur: (c.realise == null ? 'Non mesuré' : avecUnite(c.realise, c)) + ' sur ' + avecUnite(c.cible, c) + ' · ' + c.phrase.trajectoire + (c.aFiabiliser ? ' À fiabiliser.' : ''),
      prevision: (c.projection.etat !== 'trop_tot' ? 'Prévision à ce rythme, fin d\'année : ' + avecUnite(c.projection.projete, c) + '. ' : '') + c.phrase.projection,
    }));
    return { lisible: true, annee: vue.annee, lignes, potentiel };
  }

  // « Sert l'objectif » sur les priorités. Table déclarée, prudente : un moteur n'est rattaché qu'à la grandeur qu'il mesure
  // lui-même (la marge à la marge brute, la FDJ au CA FDJ). Les autres moteurs (caisse, stock, rappels, commande carburant...)
  // n'affichent rien : on ne devine aucun lien. Le libellé n'apparaît que si un objectif officiel de l'année existe
  // pour cette grandeur ET que le lecteur a le droit de lire les objectifs.
  const OBJECTIF_SERVI = { marge: 'MAR-BRUTE', scanner_tarifaire: 'MAR-BRUTE', fdj: 'FDJ-VOLUME', coach: 'FDJ-VOLUME' };
  function objectifServi(moteur, vue) {
    const id = Object.prototype.hasOwnProperty.call(OBJECTIF_SERVI, moteur) ? OBJECTIF_SERVI[moteur] : null;
    if (!id || !vue || !vue.droits || !vue.droits.lire) return null;
    const c = vue.cartes.find((x) => x.id === id);
    return c && c.cible != null ? { id, titre: c.titre } : null;
  }
  // Chaque priorité nomme l'objectif servi, ou dit « Sans objectif lié » (fiche § 16.b). Sans droit de lecture, ou sans aucun
  // objectif officiel posé, rien du tout : le libellé n'aurait pas de sens et ne doit pas trahir l'existence d'objectifs.
  function puceObjectifServi(moteur, vue) {
    if (!vue || !vue.droits || !vue.droits.lire || !vue.cartes.some((c) => c.cible != null)) return '';
    const o = objectifServi(moteur, vue);
    return o ? '<span class="decision-chip" data-objectif-servi="' + esc(o.id) + '">Sert l\'objectif : ' + esc(o.titre) + '</span>'
      : '<span class="decision-chip obj-aucun" data-objectif-servi="aucun">Sans objectif lié</span>';
  }

  // Lecture seule, jamais bloquante : une lecture en échec rend un bloc « non mesuré », jamais un zéro.
  async function charger(client, site, fuseau, T) {
    const E = global.NexusObjectifsEcran;
    const entree = await E.charger(client, site, fuseau, T);
    if (entree.indetermine) return { indetermine: true };
    return { vue: E.construireVue(entree) };
  }

  global.NexusBriefObjectifs = { OBJECTIF_SERVI, objectifServi, puceObjectifServi, potentielDepuisMarge, rendre, texteDuBloc, charger };
})(typeof window !== 'undefined' ? window : globalThis);
