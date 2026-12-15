// Dates courtes : les trois alertes de Cockpit (lot 2d de la fiche docs/conception/cockpit/fiche-lot-2.md ; décisions du gérant relayées par Guardian, 409 7704567128 et 7704501357 ;
// demande docs/handoff/en-attente/DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214-request-1.md, section 2 ; règle des 7 jours : docs/dates-courtes/CDC-v4.md, l. 38 à 42).
// UNE seule fonction, en LECTURE SEULE, qui rend des candidats déjà normalisés du moteur `dates_courtes`. Aucune alerte dans Pulse ni dans Brief : seul Cockpit charge ce module.
//
// Sources, toutes filtrées par le site du compte :
//   - RPC `dates_courtes_prevention_pertes()` (existante, SECURITY DEFINER) : elle ne prend aucun site en argument, elle le dérive de `auth.uid()` (table `employees`) et refuse hors gestion
//     (`dates_courtes_gestion()`, erreur `droit_refuse`) ; aucune migration dans ce lot. Elle rend, par produit, `jours_restants`, `age_jours` du relevé, `date_limite` et `dernier_releve`.
//     FUSEAU : le RPC calcule `jours_restants` avec le fuseau America/Martinique écrit en dur dans sa définition (20261122120000_dates_courtes_lot5.sql, l. 140). Accepté pour ce seul incrément
//     (Guardian 7710307698) ; la fonction légère du lot 2e lira `sites.timezone`, condition d'une deuxième station.
//   - table `dates_courtes_tournees`, lecture sous RLS (`lecture_meme_site`), filtrée par le site du compte : dernière tournée TERMINÉE = `terminee_le` renseigné et état différent de `ANNULEE`.
//
// Règles (bords : 14 et 15 jours) :
//   - périmés : `jours_restants` < 0. Groupe Agir, palier P2, jamais une urgence. Relevé du produit de plus de 7 jours (`age_jours` > 7, ou inconnu) : « présence à vérifier », jamais une demande de retrait.
//   - date limite proche : 0 <= `jours_restants` <= 14, périmés exclus. Groupe Organiser. Même règle des 7 jours pour le libellé.
//   - contrôle ancien : aucune tournée terminée depuis 15 jours ou plus (âge >= 15 jours, jour de la station). Groupe Organiser. Aucune tournée terminée du tout : « Aucun contrôle enregistré ».
// Le rappel daté avant les passations de commande n'est PAS codé (le gérant n'a pas répondu).
(function (global) {
  'use strict';

  const SEUIL_PROCHE_JOURS = 14, SEUIL_CONTROLE_JOURS = 15, SEUIL_RELEVE_JOURS = 7;
  const CIBLE = 'NEXUS-Dates-Courtes-v1.html';
  const LIEN = { perimes: CIBLE + '?filtre=perimes', j14: CIBLE + '?filtre=14j' };   // la page lit `filtre` (lot 2d)
  const frJour = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : null; };
  const pluriel = (n, un, plus) => (n > 1 ? plus : un);
  const cle = (l) => String(l.cle_article || l.ean || l.libelle || '');
  const distincts = (lignes) => new Set(lignes.map(cle)).size;
  const releveAncien = (l) => !(typeof l.age_jours === 'number' && l.age_jours <= SEUIL_RELEVE_JOURS); // âge inconnu : jamais une demande de retrait
  const jours = (l) => (typeof l.jours_restants === 'number' ? l.jours_restants : Number(l.jours_restants));
  function ageJours(iso, aujourdhui) {
    const a = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/), b = String(aujourdhui || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return (a && b) ? Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000) : null;
  }
  const base = (id, rule, rang, extra) => Object.assign({ candidate_id: id, ruleId: rule, rang, moteur: 'dates_courtes', etat: '🟡 À VÉRIFIER', impact_eur: 0, article: null, categorie: null, impactAttendu: null,
    cible: CIBLE, validable: false, urgence: 'Aujourd’hui', nature: 'Vérifier', limites: 'Lecture seule : NEXUS ne retire rien et ne décide rien à votre place.' }, extra);

  // Incrément 5 du lot moteur (fiche #613, arbitrage A7, Guardian 7746653120 et 7746772201) : entrées `sources` des trois alertes, calculées ici. `date_donnee`
  // recopie la partie jour (AAAA-MM-JJ) de la valeur lue, celle que `frJour` et `ageJours` lisent déjà (aucune conversion de fuseau, jamais reconstruite depuis
  // le texte) ; null si elle manque. La date de lecture reste nulle ici : seul le chargeur `chargerAlertesDatesCourtes` la recopie, et il marque `non_lue`
  // l'entrée complémentaire des tournées quand leur lecture a échoué. Aucun seuil ni aucune règle ne change : la fraîcheur du contrôle reformule le verdict existant.
  const jourDe = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : null; };
  const entree = (cle, source, nature, dateDonnee, fraicheur, referentiel) => ({ cle, source, nature, date_donnee: jourDe(dateDonnee), date_lecture: null,
    disponibilite: 'lue', fraicheur, referentiel });
  const sourcesReleve = (rpc, derniereTourneeLe) => [
    entree('releve_dates', 'dates_courtes_prevention_pertes', 'determinante', rpc && rpc.dernier_releve, null, null),   // A1 : pas de fraîcheur par défaut
    entree('tournees', 'dates_courtes_tournees', 'complementaire', derniereTourneeLe, null, null),
  ];
  // `ancienne` seulement quand l'âge a vraiment été calculé (date de tournée et jour de la station connus, âge >= 15) ; sinon, « Aucun contrôle enregistré »
  // compris : `inconnue`, jamais `ancienne` devinée.
  const sourcesControle = (derniereTourneeLe, age) => [entree('tournees', 'dates_courtes_tournees', 'determinante', age !== null ? derniereTourneeLe : null,
    age !== null && age >= SEUIL_CONTROLE_JOURS ? 'ancienne' : 'inconnue', { nom: 'SEUIL_CONTROLE_JOURS', jours: SEUIL_CONTROLE_JOURS })];

  // Calcul pur des trois candidats à partir de la réponse du RPC, de la dernière tournée terminée et du jour de la station.
  function calculerAlertes(rpc, derniereTourneeLe, aujourdhui) {
    const liste = (rpc && Array.isArray(rpc.liste)) ? rpc.liste : [];
    const releveLe = frJour(rpc && rpc.dernier_releve);
    const source = 'Source : relevé Dates courtes' + (releveLe ? ' du ' + releveLe : ' (date non connue)') + '.';
    const out = [];
    const perimes = liste.filter((l) => jours(l) < 0);
    if (perimes.length) {
      const n = distincts(perimes), aRetirer = distincts(perimes.filter((l) => !releveAncien(l)));
      const verifierSeul = aRetirer === 0;
      out.push(base('DATES-COURTES-PERIMES', 'DC-PERIMES', 0, {
        decision: verifierSeul ? `${n} produit${pluriel(n, '', 's')} périmé${pluriel(n, '', 's')} : présence à vérifier.` : `${n} produit${pluriel(n, '', 's')} périmé${pluriel(n, '', 's')} à retirer ou vérifier.`,
        pourquoi: verifierSeul
          ? `Date limite dépassée dans le dernier relevé, mais ${pluriel(n, 'ce relevé a', 'ces relevés ont')} plus de 7 jours : la présence en rayon est à vérifier avant tout retrait.`
          : `Date limite dépassée dans le dernier relevé${aRetirer < n ? ` (${aRetirer} relevé${pluriel(aRetirer, '', 's')} de 7 jours ou moins : à retirer ; les autres, plus anciens : présence à vérifier)` : ' de 7 jours ou moins : à retirer'}.`,
        preuve: source, cible: LIEN.perimes, libelleAction: 'Voir la liste des produits périmés', urgence: 'Aujourd’hui', nature: verifierSeul ? 'Vérifier' : 'Retirer',
        sources: sourcesReleve(rpc, derniereTourneeLe),
      }));
    }
    const proches = liste.filter((l) => jours(l) >= 0 && jours(l) <= SEUIL_PROCHE_JOURS);
    if (proches.length) {
      const n = distincts(proches), plusProche = proches.map((l) => String(l.date_limite || '').slice(0, 10)).filter(Boolean).sort()[0];
      const tousAnciens = proches.every(releveAncien);
      out.push(base('DATES-COURTES-PROCHES', 'DC-ECHEANCE-14J', 1, {
        decision: `${n} produit${pluriel(n, ' arrive', 's arrivent')} à date limite d’ici ${SEUIL_PROCHE_JOURS} jours.`,
        pourquoi: `Date limite dans les ${SEUIL_PROCHE_JOURS} prochains jours, produits déjà périmés exclus${plusProche ? ` ; la plus proche le ${frJour(plusProche)}` : ''}.${tousAnciens ? ' Le relevé a plus de 7 jours : présence à vérifier.' : ''}`,
        preuve: source, cible: LIEN.j14, libelleAction: 'Voir les produits à date limite proche', urgence: 'Cette semaine', nature: 'Vérifier',
        sources: sourcesReleve(rpc, derniereTourneeLe),
      }));
    }
    const age = derniereTourneeLe ? ageJours(derniereTourneeLe, aujourdhui) : null;
    if (!derniereTourneeLe || (age !== null && age >= SEUIL_CONTROLE_JOURS)) {
      out.push(base('DATES-COURTES-CONTROLE', 'DC-CONTROLE-ANCIEN', 2, {
        decision: derniereTourneeLe ? `Contrôle des dates courtes à faire. Dernier contrôle des dates courtes le ${frJour(derniereTourneeLe)} : à refaire.` : 'Contrôle des dates courtes à faire. Aucun contrôle enregistré : à faire.',
        pourquoi: derniereTourneeLe ? `Aucune tournée terminée depuis ${age} jours (seuil : 15 jours, à la cadence des passations de commande fournisseurs).` : 'Aucune tournée terminée n’est enregistrée pour cette station.',
        preuve: derniereTourneeLe ? `Dernière tournée terminée le ${frJour(derniereTourneeLe)}.` : null, libelleAction: 'Lancer un contrôle des dates courtes', urgence: 'Cette semaine', nature: 'Contrôler',
        sources: sourcesControle(derniereTourneeLe, age),
      }));
    }
    return out;
  }

  const erreur = (source, e) => { const x = new Error('Lecture impossible : ' + source + (e && e.message ? ' (' + e.message + ')' : '')); x.source = source; x.cause = e; return x; };

  // UNE fonction de lecture. Rend un tableau de candidats ; `.incomplet` vaut true si une des deux lectures a échoué (l'appelant nomme alors « Dates courtes non lues »,
  // les alertes que l'autre lecture a permis de calculer sont conservées). `droit_refuse` (compte hors gestion) : aucune alerte et aucune panne nommée, ce compte n'a pas accès à Dates courtes.
  async function chargerAlertesDatesCourtes(client, siteId, opts) {
    // Lot moteur, incrément 1 : l'enveloppe pose les dates de lecture rapportées par la lecture dans `lus` ; le corps de la lecture est inchangé (une panne double lève toujours).
    const lus = { dates_courtes_prevention_pertes: null, dates_courtes_tournees: null };
    const alertes = await lireAlertesDatesCourtes(client, siteId, opts, lus);
    return Object.defineProperty(alertes, 'dates_lecture', { value: Object.freeze(Object.assign({}, lus)), enumerable: false, configurable: true, writable: false });
  }
  async function lireAlertesDatesCourtes(client, siteId, opts, lus) {
    if (global.NexusSiteRequis && global.NexusSiteRequis.exiger) global.NexusSiteRequis.exiger(siteId, 'chargerAlertesDatesCourtes');
    // Lot moteur, incrément 1 (fiche #613, A2) : date de lecture de CHAQUE source, prise à la fin réelle de sa lecture (ISO ; null si elle a échoué), posée sur le tableau rendu
    // en propriété NON ÉNUMÉRABLE `dates_lecture` : invisible à JSON, Object.keys et aux comparaisons profondes ; elle ne touche ni le filtrage ni les alertes.
    const finLecture = (cle) => (v) => { if (v && !v.error) lus[cle] = new Date().toISOString(); return v; };
    const [rpc, tournee] = await Promise.allSettled([
      Promise.resolve(client.rpc('dates_courtes_prevention_pertes')).then(finLecture('dates_courtes_prevention_pertes')),
      Promise.resolve(client.from('dates_courtes_tournees').select('etat, terminee_le').eq('site', siteId).neq('etat', 'ANNULEE').not('terminee_le', 'is', null).order('terminee_le', { ascending: false }).limit(1)).then(finLecture('dates_courtes_tournees')),
    ]);
    const rpcOk = rpc.status === 'fulfilled' && !rpc.value.error, tourOk = tournee.status === 'fulfilled' && !tournee.value.error;
    const refus = rpc.status === 'fulfilled' && rpc.value.error && /droit_refuse/.test(rpc.value.error.message || '');
    if (refus) return [];
    if (!rpcOk) console.error('Alertes Dates courtes : RPC dates_courtes_prevention_pertes :', rpc.status === 'fulfilled' ? rpc.value.error : rpc.reason);
    if (!tourOk) console.error('Alertes Dates courtes : tournées :', tournee.status === 'fulfilled' ? tournee.value.error : tournee.reason);
    if (!rpcOk && !tourOk) throw erreur('dates_courtes', rpc.status === 'fulfilled' ? rpc.value.error : rpc.reason);
    const jour = tourOk ? await global.nexusAujourdhuiStation(siteId) : null;
    const derniere = tourOk && tournee.value.data && tournee.value.data[0] ? tournee.value.data[0].terminee_le : null;
    let alertes = calculerAlertes(rpcOk ? rpc.value.data : null, derniere, jour);
    if (!tourOk || jour === null) alertes = alertes.filter((a) => a.ruleId !== 'DC-CONTROLE-ANCIEN'); // sans tournées ou sans jour de station, jamais un contrôle « ancien » deviné
    alertes.incomplet = !rpcOk || !tourOk || jour === null;
    // Incrément 5 du lot moteur : chaque entrée `sources` reçoit la date de lecture de SA source (null si elle a échoué) ; tournées non lues : `non_lue`.
    alertes.forEach((a) => (a.sources || []).forEach((s) => {
      s.date_lecture = lus[s.source] !== undefined ? lus[s.source] : null;
      if (s.source === 'dates_courtes_tournees' && !tourOk) s.disponibilite = 'non_lue';
    }));
    return alertes;
  }

  global.NexusDatesCourtesDonnees = { chargerAlertesDatesCourtes, calculerAlertes, SEUIL_PROCHE_JOURS, SEUIL_CONTROLE_JOURS, SEUIL_RELEVE_JOURS };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusDatesCourtesDonnees;
})(typeof window !== 'undefined' ? window : globalThis);
