// NEXUS Carburants : « Jours en baisse », lecture des données et rendu de la carte (lot CARBURANT-JOURS-EN-BAISSE).
// Le calcul est dans nexus-carburant-jours-baisse.js (pur). Ici : lectures de la station (jamais d'écriture), mise en forme, interaction.
//
// Lectures, toutes filtrées par site :
//   - audits_caisse (date, quart, litrages) sur [début − 365 jours, fin] : 8 semaines pour les jours ordinaires, l'année pour retrouver
//     au moins deux fériés passés ; lues par pages de 1 000 lignes (limite du serveur) ;
//   - station_config : horaires (quarts attendus), fuseau_horaire, jours_fermes ; PUIS, dans une lecture séparée, le seuil
//     seuil_baisse_carburant_pct. Colonne absente (migration pas encore appliquée) : la lecture échoue, le seuil retombe sur 20 %,
//     la page ne casse pas ;
//   - inventaire_calendrier_site (fériés et vacances du site) ; lecture impossible : la carte le dit.
// Aucune donnée réelle, aucun nom de station ni de carburant en dur : les noms viennent de la page (NOM_CARBURANT).
(function (global) {
  'use strict';

  const JOURS_COURTS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  const JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const REMONTEE_JOURS = 365;
  const PAGE = 1000;

  function decaler(dateISO, nb) {
    const [a, m, j] = dateISO.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, j + nb)).toISOString().slice(0, 10);
  }
  const echapper = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nombreFr = v => Math.round(v).toLocaleString('fr-FR');
  const litres = v => nombreFr(v) + ' L';
  const signe = v => (v > 0 ? '+' : (v < 0 ? '\u2212' : ''));
  const ecartL = v => signe(v) + nombreFr(Math.abs(v)) + ' L';
  const ecartP = v => signe(Math.round(v)) + nombreFr(Math.abs(v)) + ' %';
  const pluriel = (n, s, p) => (n > 1 ? p : s);

  function dateCourte(iso) {
    const [a, m, j] = iso.split('-').map(Number);
    const js = new Date(Date.UTC(a, m - 1, j)).getUTCDay();
    return JOURS_COURTS[js].charAt(0).toUpperCase() + JOURS_COURTS[js].slice(1) + ' ' + j + ' ' + MOIS_COURTS[m - 1];
  }
  function dateJJMM(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }

  // ---------- Lecture ----------

  // jours_fermes : dates récurrentes « MM-JJ » (station_config.jours_fermes). Jamais déduit d'un litrage nul.
  function fermesDepuisRecurrence(liste, de, a) {
    const out = {};
    if (!Array.isArray(liste) || !liste.length) return out;
    const set = new Set(liste);
    for (let d = de; d <= a; d = decaler(d, 1)) {
      if (set.has(d.slice(5))) out[d] = { motif: 'Fermeture déclarée dans les paramètres de la station', auteur: null };
    }
    return out;
  }

  async function lireAudits(client, siteId, de, a) {
    const lignes = [];
    for (let debutPage = 0; ; debutPage += PAGE) {
      const r = await client.from('audits_caisse').select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr')
        .eq('site', siteId).gte('date', de).lte('date', a)
        .order('date', { ascending: true }).order('quart', { ascending: true }).range(debutPage, debutPage + PAGE - 1);
      if (r.error) return { erreur: r.error, lignes: [] };
      const data = r.data || [];
      data.forEach(l => lignes.push(l));
      if (data.length < PAGE) break;
    }
    return { erreur: null, lignes };
  }

  async function chargerDonnees(client, siteId, debut, fin, deps) {
    const Q = deps.Qualification;
    const de = decaler(debut, -REMONTEE_JOURS);
    const [audits, cfgComplet, seuilLu, cal] = await Promise.all([
      lireAudits(client, siteId, de, fin),
      Promise.resolve(client.from('station_config').select('horaires,fuseau_horaire,jours_fermes').eq('site', siteId).maybeSingle()),
      Promise.resolve(client.from('station_config').select('seuil_baisse_carburant_pct').eq('site', siteId).maybeSingle()),
      Promise.resolve(client.from('inventaire_calendrier_site').select('date,type,libelle').eq('site', siteId).gte('date', de).lte('date', fin).in('type', ['ferie', 'vacances'])),
    ]);
    if (audits.erreur) return { erreur: audits.erreur };
    let cfg = cfgComplet && !cfgComplet.error && cfgComplet.data ? cfgComplet.data : null;
    if (!cfg) {   // jours_fermes absent ou lecture refusée : on relit les horaires seuls, sans fermeture connue
      const repli = await Promise.resolve(client.from('station_config').select('horaires,fuseau_horaire').eq('site', siteId).maybeSingle());
      cfg = repli && !repli.error && repli.data ? repli.data : {};
    }
    const seuilPct = seuilLu && !seuilLu.error && seuilLu.data ? seuilLu.data.seuil_baisse_carburant_pct : null;   // colonne absente : null, défaut de 20 %
    const quarts = Q.quartsAttendusDepuisHoraires(cfg.horaires || {});
    const parDate = {};
    audits.lignes.forEach(l => { (parDate[l.date] = parDate[l.date] || []).push(l); });
    const jours = Object.keys(parDate).sort().map(d => Object.assign({ date: d }, Q.qualifierJourVentes(parDate[d], quarts)));
    const lignesCal = cal && !cal.error && Array.isArray(cal.data) ? cal.data : null;
    const joursFeries = (lignesCal || []).filter(l => l.type === 'ferie').map(l => String(l.date).slice(0, 10));
    const joursVacances = {};
    (lignesCal || []).filter(l => l.type === 'vacances').forEach(l => { joursVacances[String(l.date).slice(0, 10)] = l.libelle || 'Vacances scolaires'; });
    return {
      erreur: null, jours, seuilPct, joursFeries, joursVacances, calendrierLu: !!lignesCal,
      joursFermes: fermesDepuisRecurrence(cfg.jours_fermes, de, fin), fuseau: cfg.fuseau_horaire || null,
    };
  }

  // ---------- Rendu ----------

  function raisonCarburant(c, res, noms) {
    switch (c.etat) {
      case 'reference_insuffisante': return 'Référence insuffisante : ' + c.nbReference + ' jour' + pluriel(c.nbReference, '', 's') + ' comparable' + pluriel(c.nbReference, '', 's') + ', ' + res.referenceMin + ' sont nécessaires';
      case 'dispersion': return 'Variations habituelles trop larges pour conclure';
      case 'sans_vente': return 'Aucune vente sur la période de référence';
      case 'litrage_absent': return 'Litrage non renseigné';
      case 'ferie_sans_comparable': return 'Pas de férié comparable : ' + c.nbReference + ' férié' + pluriel(c.nbReference, '', 's') + ' passé' + pluriel(c.nbReference, '', 's') + ' connu' + pluriel(c.nbReference, '', 's') + ', ' + res.feriesMin + ' sont nécessaires';
      default: return '';
    }
  }

  function textesLigne(l, res, noms) {
    const nom = cle => (noms && noms[cle]) || cle;
    switch (l.etat) {
      case 'baisse': {
        const bas = l.carburants.filter(c => c.etat === 'baisse');
        return {
          titre: 'En baisse : ' + bas.map(c => nom(c.cle)).join(', '),
          sous: bas.length === 1 ? ecartL(bas[0].ecartL) + ', ' + ecartP(bas[0].ecartPct) + ' sous l\u2019habituel'
            : bas.map(c => c.cle.toUpperCase() + ' ' + ecartL(c.ecartL) + ' (' + ecartP(c.ecartPct) + ')').join(' ; '),
        };
      }
      case 'normal': return { titre: 'Dans l\u2019habituel', sous: '' };
      case 'quart_manquant': return { titre: 'Quart manquant', sous: (l.quartsManquants.length > 1 ? 'Quarts ' : 'Quart ') + l.quartsManquants.join(', ') + ' non renseigné' + pluriel(l.quartsManquants.length, '', 's') + ' : pas de comparaison pour ce jour' };
      case 'donnee_non_fiable': return { titre: 'Donnée non fiable', sous: 'Les quarts portent exactement les mêmes litrages : à vérifier avant toute comparaison' };
      case 'litrage_absent': return { titre: 'Litrage non renseigné', sous: 'Aucun carburant n\u2019a de litrage sur tous les quarts : pas de comparaison' };
      case 'ferme': return { titre: 'Fermé', sous: (l.ferme && l.ferme.motif ? l.ferme.motif : 'Fermeture déclarée pour la station') + (l.ferme && l.ferme.auteur ? ' (' + l.ferme.auteur + ')' : '') };
      case 'aucune_donnee': return { titre: 'Aucune donnée', sous: 'Aucun quart enregistré, jour non déclaré fermé' };
      case 'ferie_sans_comparable': { const c = l.carburants.find(x => x.etat === 'ferie_sans_comparable'); return { titre: 'Jour férié : pas de férié comparable', sous: raisonCarburant(c, res, noms).replace(/^Pas de férié comparable : /, '').replace(/^./, m => m.toUpperCase()) }; }
      default: {
        const c = l.carburants.find(x => x.etat !== 'litrage_absent') || l.carburants[0];
        return { titre: 'Données insuffisantes', sous: c ? raisonCarburant(c, res, noms) : 'Aucun carburant actif' };
      }
    }
  }

  function detailHTML(l, res, noms) {
    const nom = cle => (noms && noms[cle]) || cle;
    const court = cle => cle === 'go' ? 'GO' : (cle === 'sp95' ? 'SP95' : 'GNR');
    let h = '<div class="jb-detail">';
    if (l.carburants.length) {
      h += '<table class="jb-table"><thead><tr><th>Carburant</th><th>Vendu</th><th>Habituel</th><th>Écart</th></tr></thead><tbody>';
      l.carburants.forEach(c => {
        const comparable = c.etat === 'baisse' || c.etat === 'compare';
        if (comparable) {
          h += '<tr><th scope="row" title="' + echapper(nom(c.cle)) + '">' + court(c.cle) + '</th><td>' + litres(c.vendu) + '</td><td>' + litres(c.reference) + '</td><td>' + ecartL(c.ecartL) + ' <span class="kpi-evol ' + (c.etat === 'baisse' ? 'baisse' : 'stable') + '">' + ecartP(c.ecartPct) + '</span></td></tr>';
        } else {
          h += '<tr><th scope="row" title="' + echapper(nom(c.cle)) + '">' + court(c.cle) + '</th><td>' + (c.vendu == null ? '\u2014' : litres(c.vendu)) + '</td><td colspan="2" class="jb-nc">' + echapper(raisonCarburant(c, res, noms)) + '</td></tr>';
        }
      });
      h += '</tbody></table>';
      if (l.carburants.some(c => c.zeroEnregistre)) h += '<p class="jb-note">0 L enregistré : le champ a pu rester vide à la saisie, NEXUS ne peut pas le savoir.</p>';
      const ref = l.carburants.find(c => c.datesReference.length);
      if (ref) {
        const ex = ref.ecartes.length;
        h += '<p class="jb-note">' + (l.ferie
          ? 'Médiane des ' + ref.nbReference + ' fériés passés connus.'
          : 'Médiane des ' + res.fenetreSemaines + ' derniers ' + JOURS_LONGS[l.jourSemaine] + 's comparables (' + ref.nbReference + ' retenus' + (ex ? ', ' + ex + ' jour' + pluriel(ex, '', 's') + ' exceptionnel' + pluriel(ex, '', 's') + ' écarté' + pluriel(ex, '', 's') : '') + ').')
          + ' Jours : ' + ref.datesReference.slice().reverse().map(dateJJMM).join(', ') + '.</p>';
      }
    } else {
      h += '<div class="controle-vide">' + echapper(textesLigne(l, res, noms).sous) + '</div>';
    }
    return h + '</div>';
  }

  // Motifs du regroupement : un par état de jour, dans un ordre fixe ; la somme des motifs est toujours le nombre de jours regroupés.
  const MOTIFS = [
    ['aucune_donnee', n => n + ' sans donnée'],
    ['quart_manquant', n => n + ' quart' + pluriel(n, '', 's') + ' manquant' + pluriel(n, '', 's')],
    ['ferme', n => n + ' fermé' + pluriel(n, '', 's')],
    ['ferie_sans_comparable', n => n + ' férié' + pluriel(n, '', 's') + ' sans référence'],
    ['donnees_insuffisantes', n => n + ' avec données insuffisantes'],
    ['donnee_non_fiable', n => n + ' non fiable' + pluriel(n, '', 's')],
    ['litrage_absent', n => n + ' sans litrage'],
  ];
  function motifsDe(lignes) {
    const compte = {}; lignes.forEach(l => { compte[l.etat] = (compte[l.etat] || 0) + 1; });
    const connus = MOTIFS.map(m => m[0]);
    const parts = MOTIFS.filter(m => compte[m[0]]).map(m => m[1](compte[m[0]]));
    const autres = Object.keys(compte).filter(k => connus.indexOf(k) < 0).reduce((t, k) => t + compte[k], 0);
    if (autres) parts.push(autres + ' autre' + pluriel(autres, '', 's'));
    return parts.join(', ');
  }
  function groupeHTML(indices, res, item) {
    const n = indices.length;
    return '<li class="jb-groupe"><button type="button" class="jb-grp-btn" aria-expanded="false" aria-controls="jbGroupeCorps">'
      + '<span class="jb-etat"><strong>' + n + ' jour' + pluriel(n, '', 's') + ' sans comparaison</strong><span class="jb-sous">' + echapper(motifsDe(indices.map(i => res.lignes[i]))) + '</span></span>'
      + '<span class="jb-fleche" aria-hidden="true">\u203A</span></button>'
      + '<div class="jb-groupe-corps" id="jbGroupeCorps" hidden><ul class="jb-liste jb-liste-groupe">' + indices.map(item).join('') + '</ul></div></li>';
  }

  function rendreCarte(res, noms, options) {
    const o = options || {};
    if (!res || res.erreur) return '<div class="controle-vide">' + (o.messageErreur || 'Lecture impossible, réessayez dans un instant.') + '</div>';
    if (!res.lignes.length) return '<div class="controle-vide">Aucun jour clos sur cette période : la journée en cours n\u2019est jamais comparée.</div>';
    const r = res.resume;
    let h = '<div class="jb-resume"><strong>' + r.enBaisse + ' jour' + pluriel(r.enBaisse, '', 's') + ' en baisse sur ' + r.jours + '</strong><span>' + r.compares + ' jour' + pluriel(r.compares, '', 's') + ' comparé' + pluriel(r.compares, '', 's') + ', ' + r.sansComparaison + ' sans comparaison</span></div>';
    // Ordre de lecture (28/12/2026, recette de Guardian) : les jours en baisse d'abord, puis les jours dans l'habituel, du plus récent au plus ancien ;
    // tous les autres jours (aucune donnée, quart manquant, fermé, férié sans référence, données insuffisantes ou non fiables) tiennent dans UNE ligne repliable.
    // Rien ne change au calcul ni aux états : la vue ne fait que classer des lignes déjà calculées, chacune gardant son index dans res.lignes.
    const indices = res.lignes.map((l, i) => i).reverse();
    const enBaisse = indices.filter(i => res.lignes[i].etat === 'baisse');
    const compares = indices.filter(i => res.lignes[i].etat === 'normal');
    const sansComparaison = indices.filter(i => res.lignes[i].etat !== 'baisse' && res.lignes[i].etat !== 'normal');
    const item = i => {
      const l = res.lignes[i], t = textesLigne(l, res, noms);
      const tags = (l.ferie ? '<span class="badge jb-badge">Jour férié</span>' : '') + (l.vacances ? '<span class="badge jb-badge">' + echapper(l.vacances) + '</span>' : '');
      return '<li class="jb-jour' + (l.etat === 'baisse' ? ' baisse' : '') + '" data-i="' + i + '"><button type="button" class="jb-btn" aria-expanded="false">'
        + '<span class="jb-date">' + dateCourte(l.date) + '</span>'
        + '<span class="jb-etat">' + echapper(t.titre) + tags + (t.sous ? '<span class="jb-sous">' + echapper(t.sous) + '</span>' : '') + '</span>'
        + '<span class="jb-fleche" aria-hidden="true">\u203A</span></button>'
        + '<div class="jb-inline" hidden>' + detailHTML(l, res, noms) + '</div></li>';
    };
    h += '<div class="jb-grille"><ul class="jb-liste">';
    enBaisse.concat(compares).forEach(i => { h += item(i); });
    if (sansComparaison.length) h += groupeHTML(sansComparaison, res, item);
    h += '</ul><div class="jb-panneau"><div class="jb-panneau-titre">Détail du jour</div><div class="jb-panneau-corps"><p class="controle-vide">Touchez un jour pour voir le litrage, l\u2019habituel et l\u2019écart par carburant.</p></div></div></div>';
    h += '<p class="section-note jb-pied">Seuil de baisse : ' + String(res.seuilPct).replace('.', ',') + ' %' + (res.seuilParDefaut ? ' (valeur par défaut, réglable dans les paramètres de la station)' : '') + '. NEXUS ne propose aucune cause. Un jour sans comparaison n\u2019est ni en baisse ni à zéro : il dit pourquoi.'
      + (o.calendrierLu === false ? ' Calendrier du site illisible : les jours fériés et de vacances ne sont pas distingués.' : '') + '</p>';
    return h;
  }

  // Un seul écouteur par zone, posé une fois. La page rappelle `monter` à chaque changement de période sur la MÊME zone : un écouteur posé à chaque appel
  // gardait le `res` de sa propre fois, et au clic les anciens cherchaient l'index d'un jour dans une liste qui n'est plus celle affichée
  // (« reading 'jourSemaine' », une exception par appel antérieur). L'écouteur lit donc toujours le résultat COURANT de la zone.
  function brancher(racine, res, noms) {
    racine._jbCourant = { res, noms };
    if (racine._jbBranche) return;
    racine._jbBranche = true;
    racine.addEventListener('click', ev => {
      const res = racine._jbCourant.res, noms = racine._jbCourant.noms;
      const g = ev.target.closest && ev.target.closest('.jb-grp-btn');
      if (g && racine.contains(g)) {
        const ouvertG = g.getAttribute('aria-expanded') === 'true';
        g.setAttribute('aria-expanded', ouvertG ? 'false' : 'true');
        g.parentNode.querySelector('.jb-groupe-corps').hidden = ouvertG;
        return;
      }
      const b = ev.target.closest && ev.target.closest('.jb-btn');
      if (!b || !racine.contains(b)) return;
      const li = b.parentNode, l = res.lignes[+li.getAttribute('data-i')];
      if (!l) return;   // ligne introuvable : rien à ouvrir, aucune exception
      const panneau = racine.querySelector('.jb-panneau');
      const large = panneau && getComputedStyle(panneau).display !== 'none';
      const ouvert = b.getAttribute('aria-expanded') === 'true';
      racine.querySelectorAll('.jb-btn').forEach(x => x.setAttribute('aria-expanded', 'false'));
      racine.querySelectorAll('.jb-inline').forEach(x => { x.hidden = true; });
      if (large) {
        b.setAttribute('aria-expanded', 'true');
        racine.querySelector('.jb-panneau-titre').textContent = JOURS_LONGS[l.jourSemaine].charAt(0).toUpperCase() + JOURS_LONGS[l.jourSemaine].slice(1) + ' ' + dateCourte(l.date).split(' ').slice(1).join(' ');
        racine.querySelector('.jb-panneau-corps').innerHTML = detailHTML(l, res, noms);
      } else if (!ouvert) {
        b.setAttribute('aria-expanded', 'true');
        li.querySelector('.jb-inline').hidden = false;
      }
    });
  }

  let jeton = 0;
  // deps : { client, siteId, zone (élément), sousTitre (élément), debut, fin, aujourdhui, carburantsActifs, noms, Tempo, Qualification, Moteur }
  async function monter(deps) {
    const mon = ++jeton;
    const zone = deps.zone;
    zone.innerHTML = '<div class="loading">Calcul en cours…</div>';
    try {
      const donnees = await chargerDonnees(deps.client, deps.siteId, deps.debut, deps.fin, deps);
      if (mon !== jeton) return null;
      if (donnees.erreur) { zone.innerHTML = rendreCarte({ erreur: donnees.erreur }, deps.noms); return null; }
      const fuseauToday = donnees.fuseau && deps.Tempo && deps.Tempo.dateStationISO ? deps.Tempo.dateStationISO(donnees.fuseau, deps.maintenant || new Date()) : null;
      const res = deps.Moteur.calculerJoursEnBaisse({
        jours: donnees.jours, debut: deps.debut, fin: deps.fin, aujourdhui: fuseauToday || deps.aujourdhui,
        carburantsActifs: deps.carburantsActifs, seuilPct: donnees.seuilPct,
        joursFeries: donnees.joursFeries, joursVacances: donnees.joursVacances, joursFermes: donnees.joursFermes,
        outils: { Tempo: deps.Tempo },
      });
      zone.innerHTML = rendreCarte(res, deps.noms, { calendrierLu: donnees.calendrierLu });
      if (deps.sousTitre && !res.erreur) deps.sousTitre.textContent = 'Comparés aux mêmes jours de semaine des ' + res.fenetreSemaines + ' dernières semaines (médiane), seuil ' + String(res.seuilPct).replace('.', ',') + ' %';
      if (!res.erreur) brancher(zone, res, deps.noms);
      return res;
    } catch (e) {
      if (mon === jeton) zone.innerHTML = rendreCarte({ erreur: e }, deps.noms);
      console.error('Jours en baisse :', e);
      return null;
    }
  }

  // La qualification vit dans nexus-carburants-p0-fixes.js, injecté après le chargement de la page : on l'attend (8 s au plus).
  function attendreQualification(delaiMs) {
    return new Promise(resolve => {
      const fin = Date.now() + (delaiMs || 8000);
      (function essai() {
        if (global.NexusCarburantsQualification) return resolve(global.NexusCarburantsQualification);
        if (Date.now() > fin) return resolve(null);
        setTimeout(essai, 50);
      })();
    });
  }

  const API = { monter, chargerDonnees, rendreCarte, motifsDe, fermesDepuisRecurrence, attendreQualification, dateCourte, REMONTEE_JOURS };
  global.NexusCarburantJoursBaisseVue = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
