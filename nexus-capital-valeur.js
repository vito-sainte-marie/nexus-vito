// NEXUS : nexus-capital-valeur.js
// Capital NEXUS (refonte du 26/12/2026, fiche docs/conception/capital-refonte-fiche.md, maquette docs/conception/maquettes/capital-refonte-2026-12-26.html).
// Logique PURE de la page : aucune lecture de base, aucun accès au DOM, aucun appel réseau. La page lit les décisions et appelle ce module
// pour tout le reste, de sorte que chaque règle (aucune somme de natures, jour et mois de la station, échappement) soit éprouvée sur le code réel.
//
// Option C (arbitrage du gérant, 26/12/2026) : aucun total unique. Chaque levier garde son montant, sa nature et ses décisions ; les montants
// de natures différentes ne sont JAMAIS additionnés. Le regroupement par nature est celui de NexusImpactNatures.ventiler (le même que le Brief) :
// ce module ne refait aucune somme de montants, il lit les lignes que `ventiler` rend.
//
// Un calcul, une voix (référentiel 12.4) : le jour de la station vient de nexus-auth.js (nexusJourDansFuseau), le mois de nexus-journal-jour.js
// (moisDuJour, moisPrecedent, libelleMois). Ce module n'a aucune règle de fuseau ni de calendrier.
(function (global) {
  'use strict';

  function dep(nom) {
    if (global[nom]) return global[nom];
    if (typeof require === 'function') {
      try { return require(nom === 'NexusJournalJour' ? './nexus-journal-jour.js' : './nexus-impact-natures.js'); } catch (e) { /* repli ci-dessous */ }
    }
    throw new Error(nom + ' est requis avant nexus-capital-valeur.js');
  }
  function J() { return dep('NexusJournalJour'); }
  function N() { return dep('NexusImpactNatures'); }

  // Les quatre leviers. `moteur` et `id` (la règle de journal_decisions.rule_id) sont ce que NexusImpactNatures.nature lit pour ranger un montant ;
  // `cleNature` est la nature attendue : une épreuve vérifie que ventiler range bien chaque règle sous cette clé. « estimés » partout, sauf la baisse.
  var LEVIERS = [
    { id: 'R4-RENFORT-A', moteur: 'produits', cleNature: 'ca_a_securiser', libelle: 'Renforts', nature: 'estimés', titre: 'Renfort appliqué' },
    { id: 'R3-HAUSSE', moteur: 'produits', cleNature: 'hausse_ca', libelle: 'Opportunités saisies', nature: 'estimés', titre: 'Opportunité saisie' },
    { id: 'R2-BAISSE', moteur: 'produits', cleNature: 'perte', libelle: 'Baisses traitées', nature: 'baisse constatée', titre: 'Baisse traitée' },
    { id: 'R5-MARGE-ECART', moteur: 'marge', cleNature: 'marge_recuperable', libelle: 'Écarts de marge', nature: 'estimés', titre: 'Écart de marge corrigé' }
  ];
  function levierDe(id) { for (var i = 0; i < LEVIERS.length; i++) if (LEVIERS[i].id === id) return LEVIERS[i]; return null; }

  var JOURS_REGISTRE = 10;      // fiche Q2 : les dix derniers jours de la station qui ont des décisions, puis « Afficher plus »
  var MOIS_MAX = 120;           // l'axe des courbes ne dépasse pas dix ans

  function esc(s) { return J().esc(s); }
  function eur(n) { return J().entierFr(n) + ' €'; }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  // Une ligne de ventiler pour un levier : { total, nb }. Seules les lignes de la nature du levier comptent, jamais une autre.
  function ligneDe(lev, decisions) {
    var lignes = N().ventiler(decisions.map(function (d) { return { moteur: lev.moteur, ruleId: lev.id, impact_eur: d.impact_eur }; }));
    for (var i = 0; i < lignes.length; i++) if (lignes[i].cle === lev.cleNature) return { total: lignes[i].total, nb: lignes[i].nb };
    return { total: 0, nb: 0 };
  }

  // ---------------------------------------------------------------- analyse
  // rows : lignes de journal_decisions { rule_id, article, recommandation, categorie, impact_eur, created_at }.
  // o = { fuseau, aujourdhui ('AAAA-MM-JJ' de la station), jourDansFuseau }.
  // Seules entrent les décisions des quatre leviers dont le montant est chiffré (> 0) : ce sont celles que ventiler range. Les autres lignes
  // (exclusions manuelles, rythme Tempo, montant nul, autres règles) restent lisibles au Journal ; elles n'ont aucun montant à montrer ici.
  // Une décision dont l'instant est illisible n'est comptée nulle part et est COMPTÉE À PART (sansDate) : jamais ignorée en silence.
  function analyser(rows, o) {
    var j = J(), courant = j.moisDuJour(o.aujourdhui);
    var datees = [], sansDate = 0;
    (rows || []).forEach(function (d, i) {
      var lev = levierDe(d && d.rule_id);
      if (!lev || !(d.impact_eur > 0)) return;
      var t = new Date(d.created_at), jour = isNaN(t.getTime()) ? null : o.jourDansFuseau(t, o.fuseau);
      if (!jour) { sansDate++; return; }
      datees.push({ d: d, lev: lev, jour: jour, mois: j.moisDuJour(jour), t: t.getTime(), i: i });
    });

    // Axe des mois : du plus ancien mois de décision au mois courant de la station (ou au plus récent, si une décision le dépasse).
    var fin = courant, debut = courant;
    datees.forEach(function (x) { if (x.mois < debut) debut = x.mois; if (x.mois > fin) fin = x.mois; });
    var axe = [], m = fin;
    while (m && axe.length < MOIS_MAX) { axe.unshift(m); if (m <= debut) break; m = j.moisPrecedent(m); }

    var leviers = LEVIERS.map(function (lev) {
      var siennes = datees.filter(function (x) { return x.lev === lev; });
      var total = ligneDe(lev, siennes.map(function (x) { return x.d; }));
      var ceMois = ligneDe(lev, siennes.filter(function (x) { return x.mois === courant; }).map(function (x) { return x.d; }));
      var cumul = 0, cumuls = axe.map(function (mois, k) {
        // Le premier point reprend tout ce qui précède l'axe (axe plafonné) : la courbe finit toujours sur le montant du levier.
        var dansLeMois = siennes.filter(function (x) { return k === 0 ? x.mois <= mois : x.mois === mois; }).map(function (x) { return x.d; });
        cumul += ligneDe(lev, dansLeMois).total;
        return cumul;
      });
      return { id: lev.id, libelle: lev.libelle, nature: lev.nature, total: total.total, nb: total.nb, moisTotal: ceMois.total, moisNb: ceMois.nb, cumuls: cumuls };
    });

    // Registre : du plus récent au plus ancien (instant), jamais trié par le texte `date`. À instant égal, la ligne lue en dernier est la plus récente.
    var tri = datees.slice().sort(function (a, b) { return b.t - a.t || b.i - a.i; });
    var registre = tri.map(function (x) {
      return { levier: x.lev.id, jour: x.jour, heure: j.heureStation(x.d.created_at, o.fuseau), titre: x.lev.titre, sujet: nomDecision(x.d),
        valeur: x.lev.id === 'R2-BAISSE' ? 'baisse constatée ' + eur(x.d.impact_eur) : eur(x.d.impact_eur) + ' estimés' };
    });
    return {
      leviers: leviers, axe: axe, mois: courant, aujourdhui: o.aujourdhui, registre: registre, sansDate: sansDate,
      // « Toutes » est un nombre de décisions, jamais un montant.
      nbToutes: leviers.reduce(function (s, l) { return s + l.nb; }, 0),
      nbToutesMois: leviers.reduce(function (s, l) { return s + l.moisNb; }, 0)
    };
  }
  function nomDecision(d) {
    var a = d.article && String(d.article).trim(), r = d.recommandation && String(d.recommandation).trim(), c = d.categorie && String(d.categorie).trim();
    return a || (r ? r.slice(0, 90) : '') || c || 'Décision validée';
  }
  function levierModele(modele, id) { for (var i = 0; i < modele.leviers.length; i++) if (modele.leviers[i].id === id) return modele.leviers[i]; return null; }

  // ---------------------------------------------------------------- rendu (chaînes HTML ; tout champ venu de la base est échappé ICI)
  function htmlLeviers(modele, filtre) {
    var tout = '<button type="button" class="puce tout" data-filtre="tout" aria-pressed="' + (filtre === 'tout' ? 'true' : 'false') + '">'
      + '<span class="lb">Toutes</span><span class="n">' + modele.nbToutes + '</span><span class="m">décisions</span>'
      + '<span class="mm">Ce mois-ci : ' + pluriel(modele.nbToutesMois, 'décision') + '</span></button>';
    return '<div class="lev"><div class="lib">Valeur estimée par levier, depuis le début</div><div class="puces" role="group" aria-label="Leviers de valeur">' + tout
      + modele.leviers.map(function (l) {
        return '<button type="button" class="puce" data-filtre="' + esc(l.id) + '" aria-pressed="' + (filtre === l.id ? 'true' : 'false') + '">'
          + '<span class="lb">' + esc(l.libelle) + '</span><span class="n">' + eur(l.total) + '</span>'
          + '<span class="m">' + esc(l.nature) + ' · ' + pluriel(l.nb, 'décision') + '</span>'
          + '<span class="mm">Ce mois-ci : ' + eur(l.moisTotal) + '</span></button>';
      }).join('')
      + '</div><div class="note">Les montants sont des estimations de natures différentes : ils ne s\'additionnent pas.</div></div>';
  }

  // Courbe d'un levier : viewBox 300 x 80, échelle propre au levier (aucune comparaison d'euros entre natures), valeur cumulée au bout de la ligne.
  function htmlCourbe(modele, l, bulle) {
    var ax = modele.axe, j = J();
    var titre = '<div class="mlb">' + esc(l.libelle) + '</div>';
    if (!l.nb) return '<div class="mini" data-levier="' + esc(l.id) + '">' + titre + '<div class="vide">Aucune valeur à tracer pour ce levier</div></div>';
    var fin = '<div class="fin" data-fin="' + Math.round(l.total) + '"><b>' + eur(l.total) + '</b><span>' + esc(l.nature) + '</span></div>';
    if (ax.length < 2) return '<div class="mini" data-levier="' + esc(l.id) + '">' + titre + '<div class="trace">' + fin + '</div><div class="vide">Historique trop court pour tracer une courbe</div></div>';
    var max = Math.max.apply(null, l.cumuls.concat([1])), pas = 300 / (ax.length - 1);
    var pts = l.cumuls.map(function (v, k) { return { x: (k * pas).toFixed(1), y: (75 - (v / max) * 70).toFixed(1) }; });
    var a = j.libelleMois(ax[0]), z = j.libelleMois(ax[ax.length - 1]), deuxAns = a.annee !== z.annee;
    var ouverte = !!(bulle && bulle.levier === l.id && bulle.texte);
    var svg = '<svg viewBox="0 0 300 80" role="group" tabindex="0" data-trace="' + esc(l.id) + '" aria-label="' + esc(l.libelle + ' : valeur estimée cumulée par mois, de ' + a.long + ' à ' + z.long + '. Flèches gauche et droite pour parcourir les mois.') + '">'
      + '<polyline points="' + pts.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"/>'
      + pts.map(function (p, k) {
        return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (k === pts.length - 1 ? 4 : 2.5) + '" data-i="' + k + '"' + (ouverte && bulle.index === k ? ' class="on"' : '') + '/>';
      }).join('') + '</svg>';
    return '<div class="mini" data-levier="' + esc(l.id) + '">' + titre + '<div class="trace">' + fin + svg
      + '<div class="tip" data-tip="' + esc(l.id) + '" role="status"' + (ouverte ? '>' + esc(bulle.texte) : ' hidden>') + '</div></div>'
      + '<div class="ax"><span>' + esc(deuxAns ? a.court + ' ' + a.annee : a.court) + '</span><span>' + esc(deuxAns ? z.court + ' ' + z.annee : z.court) + '</span></div></div>';
  }
  function htmlCourbes(modele, filtre, bulle) {
    var liste = filtre === 'tout' ? modele.leviers : modele.leviers.filter(function (l) { return l.id === filtre; });
    return '<div class="courbes"><div class="lib">Valeur estimée cumulée par levier, par mois de la station</div><div class="grille' + (filtre === 'tout' ? '' : ' seul') + '">'
      + liste.map(function (l) { return htmlCourbe(modele, l, bulle); }).join('') + '</div></div>';
  }

  // Info-bulle d'un mois : mois, valeur cumulée, nature. Vide si aucun point n'est ouvert pour ce levier.
  function texteInfobulle(modele, id, index) {
    var l = levierModele(modele, id);
    if (!l || index == null || index < 0 || index >= modele.axe.length) return '';
    return J().libelleMois(modele.axe[index]).long + ' : ' + eur(l.cumuls[index]) + ' ' + l.nature;
  }
  // Automate de l'info-bulle : état { levier, index } ou null (fermée). Elle ne reste JAMAIS ouverte quand le focus part ou qu'on touche ailleurs.
  // evt : { type: 'focus'|'fleche'|'debut'|'fin'|'echap'|'perte'|'toucher'|'ailleurs', levier, index, delta, nb }
  function infobulleSuivante(etat, evt) {
    var n = evt.nb || 0;
    switch (evt.type) {
      case 'focus': return n ? { levier: evt.levier, index: n - 1 } : null;
      case 'fleche': {
        if (!etat || etat.levier !== evt.levier) return n ? { levier: evt.levier, index: n - 1 } : null;
        return { levier: evt.levier, index: Math.max(0, Math.min(n - 1, etat.index + evt.delta)) };
      }
      case 'debut': return n ? { levier: evt.levier, index: 0 } : null;
      case 'fin': return n ? { levier: evt.levier, index: n - 1 } : null;
      case 'echap': return null;
      case 'perte': return etat && etat.levier === evt.levier ? null : etat;
      case 'toucher':
        if (etat && etat.levier === evt.levier && etat.index === evt.index) return null; // un second toucher sur le même point la ferme
        return { levier: evt.levier, index: Math.max(0, Math.min(n - 1, evt.index)) };
      case 'ailleurs': return null;
      default: return etat;
    }
  }

  function htmlOpportunites(opp) {
    var tete = '<div class="opp"><div class="lib">Opportunités en attente</div>';
    if (!opp || opp.ok !== true) return tete + '<div class="nd-b"><b>Source indisponible :</b> opportunités. Rechargez la page.</div></div>';
    return tete + '<div class="gros2" data-nb="' + opp.nb + '">' + opp.nb + '</div><p>' + (opp.nb > 1 ? 'recommandations' : 'recommandation') + ' en attente'
      + (opp.nb > 0 ? ', potentiel estimé ' + eur(opp.potentiel) : '') + '</p><a class="lien" href="NEXUS-Produits-v1.html">Voir dans Produits</a></div>';
  }

  // Registre : les JOURS_REGISTRE derniers jours de la station qui ont des décisions, groupés par jour de station ; « Afficher plus » ajoute dix jours.
  function htmlRegistre(modele, filtre, nbJours) {
    var j = J(), lev = filtre === 'tout' ? null : levierModele(modele, filtre);
    var lignes = modele.registre.filter(function (r) { return filtre === 'tout' || r.levier === filtre; });
    var ordre = (lev ? lev.libelle + ', du' : 'Du') + ' plus récent au plus ancien';
    if (!lignes.length) return '<div class="reg"><div class="lib">Registre des décisions</div><div class="chrono"><div class="vide"><b>Aucune décision ' + esc(lev ? lev.libelle : '') + ' pour l\'instant</b></div></div></div>';
    var jours = [];
    lignes.forEach(function (r) { if (jours.indexOf(r.jour) === -1) jours.push(r.jour); });
    var gardes = jours.slice(0, nbJours || JOURS_REGISTRE), html = '';
    gardes.forEach(function (jour) {
      var rel = j.libelleRelatif(modele.aujourdhui, jour), lj = j.libelleJour(jour);
      var proche = rel === 'Aujourd\'hui' || rel === 'Hier';
      html += '<div class="jr">' + esc(proche ? rel : lj.long) + (proche ? '<small>' + esc(lj.long.charAt(0).toLowerCase() + lj.long.slice(1)) + '</small>' : '') + '</div>';
      lignes.filter(function (r) { return r.jour === jour; }).forEach(function (r) {
        html += '<div class="ev" data-levier="' + esc(r.levier) + '"><span class="h">' + esc(r.heure) + '</span><span class="f">' + esc(r.titre) + ' : <b>' + esc(r.sujet) + '</b></span><span class="v">' + esc(r.valeur) + '</span></div>';
      });
    });
    return '<div class="reg"><div class="lib">Registre des décisions</div><div class="ordre">' + esc(ordre) + '</div><div class="chrono">' + html + '</div>'
      + (jours.length > gardes.length ? '<button type="button" class="plus" data-plus="1">Afficher plus</button>' : '') + '</div>';
  }

  // Avis du conseiller NEXUS : en valeur estimée, sans classement des natures ni cause. La catégorie des opportunités vient de la base : échappée.
  function htmlConseiller(opp) {
    var t = 'Vos décisions validées portent sur quatre leviers, présentés séparément : leurs montants sont des estimations de natures différentes et ne s\'additionnent pas.';
    var txt = esc(t);
    if (opp && opp.ok === true && opp.nb > 0) {
      txt += esc(' Opportunités en attente : ' + opp.nb + ', pour un potentiel estimé de ' + eur(opp.potentiel)) + (opp.topCategorie ? ', surtout dans la catégorie ' + esc(opp.topCategorie) : '') + '.';
    }
    return '<div class="bloc" data-bloc="conseiller"><div class="lib">L\'avis du conseiller NEXUS</div><p>' + txt + '</p></div>';
  }
  var LIEN_JOURNAL = '<div class="bloc" data-bloc="journal"><div class="lib">Voir le détail de chaque décision</div><p>Le Journal NEXUS liste toutes vos décisions validées, avec leur contexte complet.</p><a class="lien" href="NEXUS-Journal-v1.html">Ouvrir le Journal NEXUS</a></div>';
  var AIDE = '<details class="aide"><summary>Comment lire ce Capital</summary><p>Chaque montant est une estimation faite au moment où la décision a été validée. Ce n\'est pas un chiffre d\'affaires vérifié après coup. Les quatre leviers ne sont pas de même nature (chiffre d\'affaires, baisse constatée, marge) : NEXUS ne les additionne pas.</p></details>';
  var VIDE = '<div class="chrono"><div class="vide"><b>Aucune décision validée pour l\'instant</b>Validez vos premières recommandations dans Cockpit, Produits ou Nexus Marge+ : leur valeur estimée apparaîtra ici.</div></div>';
  function htmlSansDate(n) {
    return n ? '<div class="nd-b"><b>Données incomplètes :</b> ' + pluriel(n, 'décision') + ' sans date lisible ' + (n > 1 ? 'ne sont pas comptées' : 'n\'est pas comptée') + '.</div>' : '';
  }
  function htmlSquelette() { return '<div class="sk l" style="height:150px"></div><div class="sk l"></div><div class="sk l"></div><div class="sk l"></div><div class="sk l" style="height:232px"></div>'; }
  function htmlDecisionsIndisponibles() { return '<div class="nd-b"><b>Source indisponible :</b> décisions. Rechargez la page. Aucun montant n\'est affiché.</div>'; }

  var API = {
    LEVIERS: LEVIERS, JOURS_REGISTRE: JOURS_REGISTRE, analyser: analyser, ligneDe: ligneDe,
    htmlLeviers: htmlLeviers, htmlCourbes: htmlCourbes, htmlOpportunites: htmlOpportunites, htmlRegistre: htmlRegistre, htmlConseiller: htmlConseiller,
    htmlSansDate: htmlSansDate, htmlSquelette: htmlSquelette, htmlDecisionsIndisponibles: htmlDecisionsIndisponibles,
    texteInfobulle: texteInfobulle, infobulleSuivante: infobulleSuivante,
    LIEN_JOURNAL: LIEN_JOURNAL, AIDE: AIDE, VIDE: VIDE
  };
  global.NexusCapitalValeur = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
