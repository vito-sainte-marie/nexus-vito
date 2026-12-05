// ------------------------------------------------------------
// NEXUS : onglet « Simuler » de la page Mes objectifs (Brief v4, lot S2 ; fiche acceptée par Guardian 7440860002).
//
// L'écran ne calcule rien : tout le calcul vient de nexus-objectifs-simulation.js (S1, entiers exacts). Ce module construit les références
// depuis les séries déjà lues à l'ouverture, tient l'état de l'écran (trois scénarios indépendants, en mémoire, rien d'enregistré en V1),
// rend l'onglet et enchaîne les propositions. AUCUNE requête réseau pendant le réglage des curseurs : seule la proposition écrit.
//
// Référence annuelle (règle décidée, Guardian 7440860002) : estimation de clôture = réalisé à date + rythme par jour mesuré x jours d'ouverture
// restants, c'est-à-dire `projeter` du moteur existant sur l'année de référence ; si `projeter` ne la permet pas (moins de la moitié de l'année ou
// moins de dix jours mesurés), la référence est « non disponible » et l'écran propose les douze mois glissants ou une référence saisie.
// Le profil de saison, lui, ne lit que les mois ENTIÈREMENT mesurés ; sous douze mois : « Pas assez de recul », saisie des mois.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const S = () => global.NexusObjectifsSimulation;
  const Mo = () => global.NexusObjectifsMoteur;
  const E = () => global.NexusObjectifsEcran;
  const SERIES = { 'CARB-VOL-TOT': 'litres', 'COM-CA': 'boutique', 'FDJ-VOLUME': 'fdj' };
  const SOURCES = {
    'CARB-VOL-TOT': 'Litres de piste sur les jours complets (Tempo).',
    'COM-CA': 'Ventes boutique TTC des audits de caisse, jours complets.',
    'FDJ-VOLUME': 'Ventes FDJ en euros sur les jours complets (Tempo), sans commission.',
  };
  const MODES = { cloture_estimee: 'Estimation de clôture', glissant12: 'Douze mois glissants', saisie: 'Référence saisie' };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const dec = (id) => S().GRANDEURS[id].decimales;
  // Frontière avec les sources lues en nombres décimaux : une seule conversion en unités entières (litre, centime), ensuite plus aucun flottant.
  function versUnites(v, d) { const x = Number(v); return Number.isFinite(x) ? Math.round(x * Math.pow(10, d)) : null; }
  function unitesVersChaine(u, d) { const a = String(Math.abs(u)).padStart(d + 1, '0'); return (u < 0 ? '-' : '') + a.slice(0, a.length - d) + (d ? '.' + a.slice(a.length - d) : ''); }
  const symbole = (id) => (S().GRANDEURS[id].unite === 'L' ? 'L' : '€');
  const montant = (id, u) => (u == null ? 'non chiffré' : E().formaterUnites(u, dec(id)) + ' ' + symbole(id));

  // ---------- références (pur) ----------
  // jours : [{ date, valeur }] jours complets mesurés ; rend { parMois: { 'AAAA-MM': { n, somme } }, ... }
  function agregerMois(jours, d) {
    const par = {};
    (jours || []).forEach((j) => { if (!j || !Number.isFinite(Number(j.valeur))) return; const k = String(j.date).slice(0, 7); const x = par[k] || (par[k] = { n: 0, somme: 0 }); x.n += 1; x.somme += versUnites(j.valeur, d); });
    return par;
  }
  const moisComplet = (par, k) => { const x = par[k]; return !!x && x.n === Mo().joursDuMois(+k.slice(0, 4), +k.slice(5, 7)); };

  // Rend l'entrée `reference` de S1 pour une grandeur : { mode, estime, annuelle, mois[12], couverture, raison }.
  function referenceGrandeur(id, jours, mode, anneeCible, aujourdhui, joursFermes, saisieTexte) {
    const d = dec(id), Y = anneeCible - 1, anneeCourante = +aujourdhui.slice(0, 4);
    const par = agregerMois(jours, d);
    const veille = new Date(aujourdhui + 'T00:00:00Z'); veille.setUTCDate(veille.getUTCDate() - 1);
    const veilleISO = veille.toISOString().slice(0, 10);
    const enAnnee = (jours || []).filter((j) => String(j.date).slice(0, 4) === String(Y) && j.date <= veilleISO && Number.isFinite(Number(j.valeur)));
    const realiseU = enAnnee.reduce((x, j) => x + versUnites(j.valeur, d), 0);
    const couv = { source: SOURCES[id], debut: Y + '-01-01', fin: Y < anneeCourante ? Y + '-12-31' : veilleISO, joursMesures: enAnnee.length, joursEcoules: Mo().joursEntre(Y + '-01-01', Y < anneeCourante ? Y + '-12-31' : veilleISO), methode: '' };
    const moisAnnee = []; for (let m = 1; m <= 12; m++) { const k = Y + '-' + pad2(m); moisAnnee.push(moisComplet(par, k) ? par[k].somme : null); }
    if (mode === 'glissant12') {
      // douze derniers mois civils entièrement mesurés, consécutifs, se terminant au dernier mois complet
      let fin = anneeCourante + '-' + pad2(+aujourdhui.slice(5, 7)); const cles = [];
      for (let i = 0; i < 40 && cles.length < 12; i++) { const a = +fin.slice(0, 4), m = +fin.slice(5, 7); const k = fin; if (moisComplet(par, k)) cles.push(k); else if (cles.length) break; fin = m === 1 ? (a - 1) + '-12' : a + '-' + pad2(m - 1); }
      if (cles.length < 12) return { mode, estime: false, annuelle: null, mois: new Array(12).fill(null), couverture: Object.assign(couv, { debut: null, fin: null, joursMesures: null, joursEcoules: null, methode: 'Douze mois glissants non disponibles : ' + cles.length + ' mois consécutifs entièrement mesurés sur 12.' }), raison: 'glissant_incomplet' };
      const mois = new Array(12).fill(null); cles.forEach((k) => { mois[+k.slice(5, 7) - 1] = par[k].somme; });
      const total = mois.reduce((x, v) => x + v, 0);
      const ordre = cles.slice().sort();
      return { mode, estime: false, annuelle: total, mois, couverture: Object.assign(couv, { debut: ordre[0] + '-01', fin: ordre[11] + '-' + pad2(Mo().joursDuMois(+ordre[11].slice(0, 4), +ordre[11].slice(5, 7))), joursMesures: ordre.reduce((x, k) => x + par[k].n, 0), joursEcoules: ordre.reduce((x, k) => x + par[k].n, 0), methode: 'Somme des douze derniers mois civils entièrement mesurés.' }), raison: null };
    }
    if (mode === 'saisie') {
      const r = S().lireDecimal(saisieTexte, d);
      const ok = r.ok && r.unites > 0;
      return { mode, saisie: true, estime: false, annuelle: ok ? r.unites : null, mois: moisAnnee, couverture: Object.assign(couv, { source: 'Référence saisie par le gérant', methode: 'Valeur annuelle saisie ; le profil de saison ne lit que les mois entièrement mesurés de ' + Y + '.' }), raison: ok ? null : (saisieTexte ? 'saisie_invalide' : 'saisie_absente') };
    }
    // estimation de clôture
    if (Y < anneeCourante) {
      return { mode, estime: false, annuelle: enAnnee.length ? realiseU : null, mois: moisAnnee, couverture: Object.assign(couv, { methode: 'Réalisé mesuré de ' + Y + ' (jours complets), sans extrapolation.' }), raison: enAnnee.length ? null : 'aucune_mesure' };
    }
    const proj = Mo().projeter({ cible: 1, realise: realiseU, periodeDebut: Y + '-01-01', periodeFin: Y + '-12-31', jourCourant: veilleISO, joursMesures: enAnnee.length,
      joursOuvertsRestants: Mo().joursOuvertsEntre(new Date(veille.getTime() + 86400000).toISOString().slice(0, 10), Y + '-12-31', joursFermes) });
    if (proj.etat === 'trop_tot') return { mode, estime: false, annuelle: null, mois: moisAnnee, couverture: Object.assign(couv, { methode: 'Estimation non permise : moins de la moitié de l\'année ou moins de dix jours mesurés.' }), raison: 'estimation_non_permise' };
    return { mode, estime: true, annuelle: Math.round(proj.projete), mois: moisAnnee, couverture: Object.assign(couv, { methode: 'Réalisé à date + rythme par jour mesuré x jours d\'ouverture restants (règle de la prévision).' }), raison: null };
  }

  // Mois officiels de la marge : TTC (jours complets de Tempo) et HT (résultat officiel), mois complets seulement.
  function moisOfficiels(series) {
    const ttc = agregerMois((series && series.boutique) || [], 2);
    return ((series && series.marge) || []).filter((m) => m && m.etat === 'mesure').map((m) => {
      const complet = Number(m.joursCouverts) >= Number(m.joursDuMois) && Number(m.joursDuMois) > 0 && moisComplet(ttc, m.mois);
      return { mois: m.mois, complet, ttc: complet ? ttc[m.mois].somme : null, ht: versUnites(m.ca, 2), marge: versUnites(m.marge, 2) };
    });
  }

  // ---------- état de l'écran (pur) ----------
  const NOMS = ['A', 'B', 'C'];
  const LIBELLE_SCENARIO = { A: 'Prudent', B: 'Réaliste', C: 'Ambitieux' };
  const libScenario = (n) => LIBELLE_SCENARIO[n] || n;
  function construireSimulation(contexte, anneeCible, modes, saisies) {
    const reference = {};
    S().IDS.forEach((id) => { reference[id] = referenceGrandeur(id, contexte.series[SERIES[id]], (modes && modes[id]) || 'cloture_estimee', anneeCible, contexte.aujourdhui, contexte.joursFermes, saisies && saisies[id]); });
    return S().creer({ station: contexte.station || null, anneeCible, reference, joursFermes: contexte.joursFermes, marge: { moisOfficiels: moisOfficiels(contexte.series) } });
  }
  // contexte : { station, aujourdhui, series, joursFermes, droits, objectifs, utilisateurId }
  function init(contexte, anneeCible) {
    const annee = anneeCible || (+contexte.aujourdhui.slice(0, 4) + 1);
    const modes = {}, saisies = {}; S().IDS.forEach((id) => { modes[id] = 'cloture_estimee'; saisies[id] = ''; });
    const sim = construireSimulation(contexte, annee, modes, saisies);
    return { contexte, annee, modes, saisies, actif: 'A', scenarios: S().scenarios(sim), retour: null, resultatsProposition: null, motif: '' };
  }
  const actuel = (etat) => etat.scenarios.find((x) => x.nom === etat.actif).simulation;
  const copie = (etat, extra) => Object.assign({}, etat, extra);

  // Un geste = un appel pur ; l'état précédent n'est jamais modifié. Rend { etat } ou { etat, refus: message } (l'état est alors inchangé).
  function agir(etat, geste, p) {
    const sim = actuel(etat);
    const sur = (f) => { const r = S().surScenario(etat.scenarios, etat.actif, f); return r.ok ? { etat: copie(etat, { scenarios: r.scenarios, retour: null }) } : { etat, refus: r.message }; };
    if (geste === 'pct') return sur((x) => S().reglerPourcent(x, p.id, p.texte));
    if (geste === 'cible') return sur((x) => S().reglerCible(x, p.id, p.texte));
    if (geste === 'mois') return sur((x) => (String(p.texte).trim() === '' ? S().retirerAjustement(x, p.id, p.mois) : S().ajusterMois(x, p.id, p.mois, p.texte)));
    if (geste === 'annuler') return sur((x) => S().annulerAjustements(x, p.id));
    if (geste === 'somme') return sur((x) => S().prendreSommeCommeObjectif(x, p.id));
    if (geste === 'scenario') return NOMS.indexOf(p.nom) >= 0 ? { etat: copie(etat, { actif: p.nom, retour: null }) } : { etat, refus: 'Scénario inconnu.' };
    if (geste === 'repartition') return S().IDS.indexOf(p.id) >= 0 ? { etat: copie(etat, { repGrandeur: p.id }) } : { etat, refus: 'Grandeur inconnue.' };
    if (geste === 'motif') return { etat: copie(etat, { motif: String(p.texte || '') }) };
    if (geste === 'reference' || geste === 'annee') {
      // changer la référence ou l'année reconstruit les références seulement ; les réglages du scénario sont conservés.
      const annee = geste === 'annee' ? p.annee : etat.annee;
      const modes = Object.assign({}, etat.modes), saisies = Object.assign({}, etat.saisies);
      if (geste === 'reference') { modes[p.id] = p.mode; if (p.texte !== undefined) saisies[p.id] = p.texte; }
      const neuf = construireSimulation(etat.contexte, annee, modes, saisies);
      const scenarios = etat.scenarios.map((x) => {
        let s2 = Object.assign({}, neuf, { reglages: x.simulation.reglages, ajustes: x.simulation.ajustes });
        let r = null;
        S().IDS.forEach((id) => { r = S().changerReference(s2, id, neuf.reference[id]); s2 = r.simulation; });
        return { nom: x.nom, simulation: s2 };
      });
      return { etat: copie(etat, { annee, modes, saisies, scenarios, retour: null }) };
    }
    return { etat, refus: 'Geste inconnu.' };
  }

  // ---------- proposition : grandeur par grandeur ----------
  // Après contrôle conforme : un appel proposer_objectif par grandeur (objectif annuel). Rend le résultat de chacune ; « réessayer » ne rejoue que les échecs.
  async function proposer(client, site, etat, seulement) {
    const sim = actuel(etat), ctrl = S().controler(sim);
    if (!ctrl.ok) return { ok: false, message: 'Le contrôle avant proposition n\'est pas conforme.', resultats: [] };
    const resultats = [];
    for (const id of S().IDS) {
      if (seulement && seulement.indexOf(id) < 0) continue;
      const cible = sim.resultats.grandeurs[id].objectif.cible;
      const existe = (etat.contexte.objectifs || []).some((o) => o.indicateur_id === id && o.statut === 'officiel' && o.horizon === 'annee' && String(o.periode_debut).slice(0, 4) === String(etat.annee));
      if (existe && !String(etat.motif || '').trim()) { resultats.push({ id, ok: false, message: 'Une version officielle existe déjà : le motif de la révision est obligatoire.' }); continue; }
      const r = await E().agir(client, site, 'proposer', { indicateur: id, horizon: 'annee', debut: etat.annee + '-01-01', cible: unitesVersChaine(cible, dec(id)), motif: etat.motif || '' });
      resultats.push({ id, ok: r.ok, message: r.ok ? null : r.message });
    }
    return { ok: resultats.every((x) => x.ok), resultats };
  }


  // ---------- mise à jour du DOM sans recréer les champs (S2.1 réserve 4) ----------
  // Compare l'arbre existant au nouveau rendu et ne touche que ce qui change : le champ en cours de saisie garde le focus
  // (Tab mène au champ suivant, le clavier du téléphone reste ouvert).
  function synchroniserAttributs(x, y) {
    Array.from(x.attributes).forEach((a) => { if (!y.hasAttribute(a.name) && !(x.tagName === 'DETAILS' && a.name === 'open')) x.removeAttribute(a.name); });
    Array.from(y.attributes).forEach((a) => { if (x.tagName === 'DETAILS' && a.name === 'open') return; if (x.getAttribute(a.name) !== a.value) x.setAttribute(a.name, a.value); });
  }
  // Clé d'un élément : son identifiant fonctionnel (un champ garde son identité d'un rendu à l'autre, même si un voisin apparaît ou disparaît).
  const CLES = ['data-curseur', 'data-pct', 'data-cible', 'data-mois', 'data-ref-mode', 'data-saisie-ref', 'data-grandeur', 'data-scenario', 'data-repartition-choix', 'data-annee-simuler', 'data-motif', 'data-geste-proposer', 'data-geste-reessayer', 'id'];
  function cleDe(n) {
    if (n.nodeType !== 1) return null;
    for (let i = 0; i < CLES.length; i++) { if (n.hasAttribute(CLES[i])) return n.tagName + '|' + CLES[i] + '=' + n.getAttribute(CLES[i]); }
    const g = n.getAttribute('data-geste'); return g ? n.tagName + '|geste=' + g + ':' + n.getAttribute('data-id') : null;
  }
  function fusionnerNoeuds(a, b) {
    const doc = a.ownerDocument || a;
    const anciens = Array.from(a.childNodes), nouveaux = Array.from(b.childNodes);
    const parCle = {}; anciens.forEach((x) => { const k = cleDe(x); if (k && !(k in parCle)) parCle[k] = x; });
    const pris = new Set(); const choisis = [];
    nouveaux.forEach((y) => {
      const k = cleDe(y); let x = null;
      if (k) { x = parCle[k] && !pris.has(parCle[k]) ? parCle[k] : null; }
      else { x = anciens.find((c) => !pris.has(c) && !cleDe(c) && c.nodeType === y.nodeType && (y.nodeType !== 1 || c.tagName === y.tagName)) || null; }
      if (x) pris.add(x);
      choisis.push(x);
    });
    anciens.forEach((x) => { if (!pris.has(x)) a.removeChild(x); }); // retirer d'abord : l'ordre relatif des conservés ne change pas, aucun n'est déplacé
    nouveaux.forEach((y, i) => {
      let x = choisis[i];
      if (!x) { x = y.cloneNode(true); choisis[i] = x; }
      else if (x.nodeType === 3) { if (x.data !== y.data) x.data = y.data; }
      else if (x.nodeType === 1) {
        synchroniserAttributs(x, y);
        fusionnerNoeuds(x, y);
        const actif = doc.activeElement === x;
        if (x.tagName === 'INPUT' && !actif) { const v = y.getAttribute('value') || ''; if (x.value !== v) x.value = v; }
        if (x.tagName === 'SELECT') { const o = Array.from(y.querySelectorAll('option')).find((q) => q.hasAttribute('selected')); if (o && x.value !== o.getAttribute('value')) x.value = o.getAttribute('value'); }
      }
      if (a.childNodes[i] !== x) a.insertBefore(x, a.childNodes[i] || null);
    });
  }
  function fusionner(racine, html) {
    const t = racine.ownerDocument.createElement('template'); t.innerHTML = html;
    fusionnerNoeuds(racine, t.content);
  }

  // ---------- rendu ----------
  function rendreCouverture(sim) {
    const lignes = S().IDS.map((id) => {
      const r = sim.resultats.grandeurs[id].reference, c = r.couverture;
      return '<tr data-couverture="' + id + '"><th scope="row">' + esc(S().GRANDEURS[id].titre) + '</th><td>' + esc(c.source || '') + (r.saisie ? ' <b>(saisie)</b>' : '') + '</td><td>' + esc(c.debut || '–') + ' au ' + esc(c.fin || '–') + '</td><td>' + (c.joursMesures == null ? '–' : c.joursMesures + ' sur ' + c.joursEcoules) + '</td><td>' + esc(r.moisSur12) + '</td><td>' + esc(c.methode || '') + '</td></tr>';
    }).join('');
    return '<details class="ob-details"><summary>Couverture des références</summary><div class="ob-defil"><table class="ob-table"><thead><tr><th>Grandeur</th><th>Source</th><th>Période</th><th>Jours mesurés</th><th>Mois connus</th><th>Méthode</th></tr></thead><tbody>' + lignes + '</tbody></table></div></details>';
  }
  const fmt = (id, u) => E().formaterUnites(u, dec(id));
  // Une carte par grandeur (S2.1 réserve 3) : nom et référence, curseur, pourcentage, objectif, écart et effort par jour ; l'aide est repliée.
  function rendreLigneSimuler(etat, sim, id) {
    const g = sim.resultats.grandeurs[id], t = S().GRANDEURS[id];
    const ref = g.reference, o = g.objectif;
    const pctTexte = o.pctBp == null ? '' : String(o.pctBp / 100);
    const modes = Object.keys(MODES).map((m) => '<option value="' + m + '"' + (ref.mode === m ? ' selected' : '') + '>' + MODES[m] + '</option>').join('');
    const badge = ref.estime ? ' <span class="ob-etiquette" data-etat="estime">Estimé</span>' : (ref.saisie ? ' <span class="ob-etiquette" data-etat="saisi">Saisi</span>' : '');
    const refTxt = ref.annuelle == null ? '<span class="ob-nul">Référence non disponible</span>' : '<span class="ob-mono">' + esc(montant(id, ref.annuelle)) + '</span>' + badge;
    const saisie = ref.mode === 'saisie' ? '<label class="ob-champ">Référence annuelle<input type="text" inputmode="decimal" data-saisie-ref="' + id + '" aria-label="Référence annuelle saisie, ' + esc(t.titre) + '" value="' + esc(etat.saisies[id] || '') + '"></label>' : '';
    const ecU = g.effort.ecartAnnuel;
    const sans = ref.annuelle == null;
    return '<article class="ob-gr" data-grandeur="' + id + '"><header class="ob-gr-tete"><h3>' + esc(t.titre) + '</h3><p class="ob-gr-ref" data-col="reference">Référence : ' + refTxt + '</p></header>' +
      '<div class="ob-gr-reglages" data-col="curseur"><input type="range" min="-30" max="30" step="0.5" value="' + esc(pctTexte || '0') + '" data-curseur="' + id + '" aria-label="Évolution en pourcentage, ' + esc(t.titre) + '"' + (sans ? ' disabled' : '') + '>' +
      '<label class="ob-champ">Évolution (%)<input type="text" inputmode="decimal" data-pct="' + id + '" aria-label="Évolution en pourcentage, ' + esc(t.titre) + '" value="' + esc(pctTexte) + '"' + (sans ? ' disabled' : '') + '></label>' +
      '<label class="ob-champ" data-col="objectif">Objectif annuel (' + esc(symbole(id)) + ')<input type="text" inputmode="decimal" data-cible="' + id + '" aria-label="Objectif annuel en ' + (symbole(id) === 'L' ? 'litres' : 'euros') + ', ' + esc(t.titre) + '" value="' + esc(o.cible == null ? '' : fmt(id, o.cible)) + '"></label></div>' +
      (o.raison ? '<p class="ob-lib">' + esc(S().MESSAGES[o.raison] || o.raison) + '</p>' : '') +
      '<p class="ob-gr-res"><span data-col="ecart">Écart : <b class="ob-mono">' + (ecU == null ? 'sans référence' : esc(fmt(id, ecU) + ' ' + symbole(id))) + '</b></span> <span data-col="effort">Effort : <b class="ob-mono">' + (g.effort.parJour == null ? 'sans référence' : esc(fmt(id, g.effort.parJour) + ' ' + symbole(id) + ' par jour d\'ouverture')) + '</b></span></p>' +
      '<details class="ob-details"><summary>Référence et couverture</summary><label class="ob-champ">Référence<select data-ref-mode="' + id + '" aria-label="Mode de référence, ' + esc(t.titre) + '">' + modes + '</select></label>' + saisie + '<p class="ob-lib">' + esc(ref.couverture.methode || '') + '</p></details></article>';
  }
  // Un seul bloc (S2.1 réserve 7) : sélecteur de grandeur, histogramme référence et objectif, douze mois dont les ajustés sont en ambre.
  function rendreRepartition(etat, sim) {
    const id = etat.repGrandeur || S().IDS[0];
    const g = sim.resultats.grandeurs[id], rep = g.repartition, t = S().GRANDEURS[id];
    const message = rep.etat === 'pas_assez_de_recul' || rep.etat === 'incomplet' ? 'Pas assez de recul : aucune répartition proposée. Saisissez les douze mois.'
      : (rep.etat === 'depassement' ? 'Les mois ajustés dépassent l\'objectif annuel : les mois libres sont à zéro.' : (rep.etat === 'ecart' ? 'Écart entre la somme des mois et l\'objectif annuel : aucun rééquilibrage automatique.' : ''));
    const parMois = {}; rep.mois.forEach((x) => { parMois[x.mois] = x; });
    const refMois = g.reference.mois || [];
    const max = Math.max(1, ...refMois.map((v) => v || 0), ...rep.mois.map((x) => x.cible || 0));
    const hauteur = (v) => Math.max(0, Math.min(100, Math.round(((v || 0) / max) * 100)));
    const histo = '<div class="ob-histo" role="img" aria-label="Référence et objectif par mois, ' + esc(t.titre) + '">' + MOIS.map((nom, i) => { const x = parMois[i + 1]; return '<div class="ob-histo-mois" title="' + nom + '"><span class="ob-barre-ref" style="height:' + hauteur(refMois[i]) + '%"></span><span class="ob-barre-obj' + (x && x.ajuste ? ' ob-ajuste' : '') + '" style="height:' + hauteur(x ? x.cible : 0) + '%"></span></div>'; }).join('') + '</div><p class="ob-lib">Gris : référence. Cyan : objectif. Ambre : mois ajusté à la main.</p>';
    const lignes = MOIS.map((nom, i) => { const x = parMois[i + 1]; return '<label class="ob-mois-cell"><span>' + nom + (x && x.ajuste ? ' (ajusté)' : '') + '</span><input type="text" inputmode="decimal" aria-label="' + esc(t.titre + ', ' + nom) + '" data-mois="' + id + ':' + (i + 1) + '" value="' + esc(x ? fmt(id, x.cible) : '') + '"' + (x && x.ajuste ? ' data-ajuste="1"' : '') + '></label>'; }).join('');
    const trims = rep.trimestres.length ? '<p class="ob-note">Trimestres : ' + rep.trimestres.map((q) => 'T' + q.trimestre + ' ' + esc(E().formaterUnites(q.cible, t.decimales))).join(' · ') + '. Total : ' + esc(E().formaterUnites(rep.somme, t.decimales)) + '.</p>' : '';
    const choix = '<label class="ob-annee">Grandeur<select data-repartition-choix aria-label="Grandeur de la répartition mensuelle">' + S().IDS.map((x) => '<option value="' + x + '"' + (x === id ? ' selected' : '') + '>' + esc(S().GRANDEURS[x].titre) + '</option>').join('') + '</select></label>';
    return '<section class="ob-bloc" data-repartition="' + id + '"><h3>Répartition mensuelle</h3>' + choix + (message ? '<p class="ob-alerte" role="status" data-etat-repartition="' + rep.etat + '">' + esc(message) + '</p>' : '') + histo +
      '<div class="ob-mois-grille" role="group" aria-label="Objectif par mois en ' + (symbole(id) === 'L' ? 'litres' : 'euros') + '">' + lignes + '</div>' + trims +
      '<div class="ob-actions"><button type="button" class="ob-btn ob-btn-sec" data-geste="annuler" data-id="' + id + '">Annuler les ajustements</button> <button type="button" class="ob-btn ob-btn-sec" data-geste="somme" data-id="' + id + '">Prendre la somme des mois comme objectif annuel</button></div></section>';
  }
  function rendreSynthese(etat, sim) {
    const m = sim.resultats.marge_boutique;
    const marge = m.etat === 'chiffree'
      ? '<p data-marge="chiffree"><b>Marge brute boutique simulée</b> : <span class="ob-mono">' + esc(E().formaterUnites(m.cible, 2)) + ' €</span><span class="ob-lib">CA TTC divisé par le rapport TTC/HT mesuré sur ' + m.rapport.nombre + ' mois complets, multiplié par le taux de marque (' + esc(E().formaterUnites(m.tauxMarqueBp, 2)) + ' %' + (m.tauxSaisi ? ', saisi' : ', mesuré') + ').</span></p>'
      : '<p data-marge="non_chiffree"><b>Marge brute boutique</b> : non chiffrée. ' + (m.raison === 'rapport_non_mesurable' ? 'Marge non chiffrée : ' + m.rapport.nombre + ' mois complets mesurés sur ' + m.rapport.minimum + ' nécessaires.' : (m.raison === 'cible_absente' ? 'Aucun objectif de CA boutique.' : 'Taux de marque inconnu.')) + '</p>';
    const comparaison = '<table class="ob-table" data-comparaison><caption>Les trois scénarios</caption><thead><tr><th>Scénario</th>' + S().IDS.map((id) => '<th>' + esc(S().GRANDEURS[id].titre) + '</th>').join('') + '</tr></thead><tbody>' +
      etat.scenarios.map((x) => '<tr data-scenario-ligne="' + x.nom + '"><th scope="row">' + libScenario(x.nom) + (x.nom === etat.actif ? ' (affiché)' : '') + '</th>' + S().IDS.map((id) => { const c = x.simulation.resultats.grandeurs[id].objectif.cible; return '<td class="ob-mono">' + esc(c == null ? 'non fixé' : montant(id, c)) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table>';
    const ctrl = S().controler(sim);
    // Une ligne par grandeur ; le détail seulement pour ce qui est à corriger (S2.1 réserve 10).
    const controles = '<h4>Avant de proposer</h4><ul class="ob-liste" data-controles>' + S().IDS.map((id) => {
      const mal = ctrl.controles.filter((c) => c.grandeur === id && !c.ok);
      return '<li data-ok="' + (mal.length ? '0' : '1') + '" data-id="' + id + '"><b>' + esc(S().GRANDEURS[id].titre) + '</b> : ' + (mal.length ? 'à corriger<ul>' + mal.map((c) => '<li>' + esc(c.libelle) + '</li>').join('') + '</ul>' : 'conforme') + '</li>';
    }).join('') + '</ul>';
    const droits = etat.contexte.droits || {};
    const officiel = (id) => (etat.contexte.objectifs || []).some((o) => o.indicateur_id === id && o.statut === 'officiel' && o.horizon === 'annee' && String(o.periode_debut).slice(0, 4) === String(etat.annee));
    const faut = S().IDS.some(officiel);
    const proposer = !droits.proposer ? '<p class="ob-lib">Vous pouvez lire et simuler ; proposer demande le droit de proposer.</p>'
      : (faut ? '<label class="ob-champ">Motif de la révision (obligatoire : une version officielle existe)<input type="text" maxlength="300" data-motif aria-label="Motif de la révision" value="' + esc(etat.motif) + '"></label>' : '') +
        '<button type="button" class="ob-btn" data-geste-proposer' + (ctrl.ok ? '' : ' disabled') + '>Proposer ce scénario</button>' + (ctrl.ok ? '' : '<p class="ob-lib">Le contrôle doit être conforme pour proposer.</p>');
    let res = '';
    if (etat.resultatsProposition) res = '<ul class="ob-liste" data-resultats>' + etat.resultatsProposition.resultats.map((r) => '<li data-id="' + r.id + '">' + esc(S().GRANDEURS[r.id].titre) + ' : ' + (r.ok ? 'proposée. Elle attend une validation et peut se refuser tant qu\'elle est ouverte.' : 'échec : ' + esc(r.message)) + '</li>').join('') + '</ul>' + (etat.resultatsProposition.resultats.some((r) => !r.ok) ? '<button type="button" class="ob-btn ob-btn-sec" data-geste-reessayer>Réessayer les grandeurs en échec</button>' : '');
    return '<aside class="ob-synthese" aria-label="Synthèse du scénario">' + marge + comparaison + controles + proposer + res + '</aside>';
  }
  function rendre(etat) {
    const sim = actuel(etat);
    const annees = [+etat.contexte.aujourdhui.slice(0, 4), +etat.contexte.aujourdhui.slice(0, 4) + 1];
    const scen = '<div class="ob-scenarios" role="group" aria-label="Scénario">' + NOMS.map((n) => '<button type="button" class="ob-btn' + (n === etat.actif ? '' : ' ob-btn-sec') + '" data-scenario="' + n + '" aria-pressed="' + (n === etat.actif) + '">' + libScenario(n) + '</button>').join(' ') + '</div>';
    const annee = '<label class="ob-annee">Année cible <select id="anneeSimuler" data-annee-simuler aria-label="Année cible">' + annees.map((a) => '<option value="' + a + '"' + (a === etat.annee ? ' selected' : '') + '>' + a + (a === annees[0] ? ' (en cours)' : ' (suivante)') + '</option>').join('') + '</select></label>';
    const cal = sim.resultats.calendrier;
    const jo = '<p class="ob-lib" data-calendrier-simuler>' + (cal.renseigne ? (cal.joursFermes.length ? 'Ouverte tous les jours sauf : ' + esc(Mo().listeEnLettres(cal.joursFermes)) + ' (paramètre de la station)' : 'Ouverte tous les jours (paramètre de la station)') : 'Au calendrier, jours d\'ouverture non renseignés') + ' : ' + cal.annuel + ' jours d\'ouverture en ' + etat.annee + '.</p>';
    const retour = etat.retour ? '<p class="ob-retour" role="status">' + esc(etat.retour) + '</p>' : '';
    return '<div class="ob-simuler">' + annee + ' ' + scen + jo + retour +
      '<div class="ob-simuler-grille"><div class="ob-simuler-corps" data-simulation><div class="ob-grandeurs">' + S().IDS.map((id) => rendreLigneSimuler(etat, sim, id)).join('') + '</div>' + rendreCouverture(sim) + rendreRepartition(etat, sim) + '</div>' + rendreSynthese(etat, sim) + '</div></div>';
  }

  global.NexusObjectifsSimuler = { fusionner, fusionnerNoeuds, LIBELLE_SCENARIO, MODES, SERIES, versUnites, unitesVersChaine, referenceGrandeur, moisOfficiels, construireSimulation, init, actuel, agir, proposer, rendre, rendreCouverture, rendreSynthese, rendreRepartition };
})(typeof window !== 'undefined' ? window : globalThis);
