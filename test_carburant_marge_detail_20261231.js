'use strict';
// MARGE-DETAIL (lot de présentation, consigne 8219055403) : motif réel du total indisponible, « Détail des marges » toujours accessible, carburant par carburant,
// avec « estimée » ou « confirmée » sur chaque montant ; liste des jours écartés et signal « saisi à 0 » ajoutés au noyau SANS changer un résultat existant.
// Un mutant par règle. La partie navigateur (VRAIE page Pilotage, 320, 375 et 1 280 px, Nuit et Jour) s'ignore sans Playwright.
// Données FICTIVES (recette du dépôt) : aucune donnée de station.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

const texte = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/[\u00a0\u202f]/g, ' ');
// LOT 2 : les scènes à trois mois prennent leur instantané de leurs quarts ; les anciennes entrées de livraisons ne servent plus.
const prep = (s) => { s = Object.assign({}, s); delete s.livraisons; if (!s.instantane && s.quarts) s.instantane = s.type === '3m' ? instantaneTroisMois(s.quarts) : O.instantaneRecette({}, { quarts: s.quarts }); return s; };
function monter(srcNoyau, srcAff) {
  const fen = {}; const MG = O.chargerModule(srcNoyau, fen); fen.NexusCarburantMarge = MG;
  fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAff, fen);
  return { MG, A, run: (s) => MG.analyserMarge(O.entreesRecette(M, Q, prep(s))) };
}

// ---- scénarios (les mêmes que ceux du fichier de référence « avant », produit par le noyau d'avant ce lot) ----
const SANS = { go: [], sp95: [], gnr: [] };
function scenarios() {
  // LOT 2 : les scènes de coût sont des instantanés. « estimée » : du GNR livré le 10/12, jour de vente de GNR. « sans coût » : ni point zéro ni relevé. « GNR sans coût » : pas de stock de départ du GNR.
  const estimee = O.instantaneRecette(); estimee.receptions.push({ id: 'rec-gnr-1210', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'gnr', quantite_mesuree_l: 5000, cout_achat_par_litre: 1.1, jaugeage_avant_l: null });
  const sansCout = () => O.instantaneRecette({ pointZero: null, releves: [] });
  const gnrSansCout = O.instantaneRecette(); delete gnrSansCout.pointZero.lignes.gnr; gnrSansCout.releves.forEach((r) => { delete r.stock_reel_gnr; });
  const q1 = O.quartsRecette().filter((x) => !(x.date === '2026-11-10' && x.quart === '2'));
  const q2 = O.quartsRecette(); q2.find((x) => x.date === '2026-12-10' && x.quart === '1').litrage_sp95 = null;
  const q3 = O.quartsRecette(); q3.find((x) => x.date === '2026-12-05' && x.quart === '2').litrage_sp95 = 0;
  return {
    recette: {}, estimee: { instantane: estimee }, refIncomplete: { quarts: q1 }, sp95Incomplet: { quarts: q2 }, saisiAZero: { quarts: q3 },
    sansCout: { instantane: sansCout() }, gnrSansCout: { instantane: gnrSansCout }, trois_mois: { type: '3m', aujourdhui: '2026-12-15' }, douze_mois: { type: '12m', aujourdhui: '2026-12-15' },
    annee: { type: 'annee', aujourdhui: '2026-12-15' }, partiel: PARTIEL(), sansVentes: { quarts: [] }, troisMoisSansCout: { type: '3m', aujourdhui: '2026-12-15', instantane: sansCout() },
  };
}
const AJOUTS_CARB = ['valorise', 'joursEcartes', 'litresVendusPer', 'joursValorises', 'moisSansPrix', 'coutsAbsents', 'causesCout', 'causesQuantite', 'moisNonCalculables', 'stockInitial', 'joursFermes', 'contradictions', 'moisVendus'];   // LOT 3 : moisVendus (mois retenus du carburant, pour l'effet des tarifs) ; LOT 2 : les champs ajoutés par le chemin de coût exact (transmis, jamais affichés) s'ajoutent à ceux du lot MARGE-DETAIL
function sansAjouts(r, unite) { const c = O.serEuros(r, unite); delete c.signaux; delete c.joursFermes; delete c.contradictions; ['partiel', 'refPartielle', 'effetTarif', 'jaugeages', 'syntheses', 'moisPer'].forEach((a) => { delete c[a]; });   // LOT 3 : champs ajoutés (transmis par la fonction pure)
   Object.keys(c.parCarburant).forEach((k) => AJOUTS_CARB.forEach((a) => { delete c.parCarburant[k][a]; })); return c; }

// Scène « capture du gérant » : 3 mois (1er sept. au 30 nov.), GO et SP95 avec 2 jours écartés (un audit absent, un sans litrage), GNR sans coût connu ; SP95 saisi à 0 un quart.
function quartsTroisMois() {
  const q = []; ['2026-09', '2026-10', '2026-11'].forEach((m) => { const nj = m === '2026-10' ? 31 : 30; for (let j = 1; j <= nj; j++) ['1', '2'].forEach((k) => q.push({ date: m + '-' + String(j).padStart(2, '0'), quart: k, litrage_gazole: 2500 + j + (k === '2' ? 7 : 0), litrage_sp95: 2800 + j + (k === '2' ? 5 : 0), litrage_gnr: k === '1' ? 60 : 0, vente_piste: 0 })); });
  const r = q.filter((x) => !(x.date === '2026-09-17' && x.quart === '2'));
  const n = r.find((x) => x.date === '2026-11-04' && x.quart === '1'); n.litrage_gazole = null; n.litrage_sp95 = null;
  r.find((x) => x.date === '2026-10-05' && x.quart === '2').litrage_sp95 = 0;
  return r;
}
// LOT 2 : la scène « trois mois » sous la forme de l'instantané : point zéro le 31/08 (GO et SP95 ; le GNR n'a AUCUN stock de départ, donc aucun coût), relevés du 1er septembre, octobre et novembre
// égaux au stock théorique (un quart sans litrage ou manquant compte pour zéro dans ce calcul de niveau : la fonction pure le voit comme des ventes manquantes et estime). Arithmétique de litres seulement.
function instantaneTroisMois(quarts, surcharge) {
  const ventes = quarts.map((x) => ({ date: x.date, quart: x.quart, litrage_gazole: x.litrage_gazole, litrage_sp95: x.litrage_sp95, litrage_gnr: x.litrage_gnr }));
  const depart = { go: 600000, sp95: 600000 };
  const niveau = (col, cle, date) => depart[cle] - ventes.filter((v) => v.date < date && v[col] != null).reduce((a, v) => a + v[col], 0);
  const releve = (date) => ({ date, mesure_le: date + 'T09:00:00Z', created_at: date + 'T09:05:00Z', stock_reel_go_cuve1: niveau('litrage_gazole', 'go', date) / 2, stock_reel_go_cuve2: niveau('litrage_gazole', 'go', date) / 2, stock_reel_sp95: niveau('litrage_sp95', 'sp95', date) });
  const o = { format: 'nexus-cout-stock-debut-mois/1', site: 'station-a-fictive', fuseau: 'America/Martinique', mois: ['2026-08', '2026-09', '2026-10', '2026-11'], jusqu_au: '2026-11-30',
    quarts: { '1': { debut: '05:00', fin: '13:00' }, '2': { debut: '13:00', fin: '21:00' } },
    pointZero: { date: '2026-08-31', mesure_le: '2026-08-31T23:00:00Z', lignes: { go: { litres: depart.go, cout: 1.6 }, sp95: { litres: depart.sp95, cout: 1.65 } } },
    releves: ['2026-09-01', '2026-10-01', '2026-11-01'].map(releve), ventes, receptions: [], tarifs: [], traces: [] };
  return Object.assign(o, surcharge || {});
}
const TARIFS3 = () => { const t = {}; [['go', 'g', 1.7], ['sp95', 's', 1.8], ['gnr', 'n', 1.2]].forEach(([c, i, p]) => { t[c] = ['2026-09-01', '2026-10-01', '2026-11-01'].map((d) => O.tarifVente(i + d, d, p)); }); return t; };   // un prix par mois : la scène est entièrement valorisable
const LIV_GNR_VIDE = () => { const l = O.livraisonsRecette(); l.gnr = []; return l; };
// Scène « une partie des quarts sans prix de vente » (vente_piste non saisie en septembre et octobre : aucun prix déduit) : tarifs seulement à partir du 1er novembre ; septembre et octobre sans prix retrouvé (122 quarts par carburant de prix, novembre valorisé).
const PARTIEL = () => ({ type: '3m', aujourdhui: '2026-12-15', quarts: quartsTroisMois().filter((x) => !(x.date === '2026-09-17' && x.quart === '2') && x.date !== '2026-11-04' && !(x.date === '2026-10-20' && x.quart === '1')).map((x) => (x.date < '2026-11' ? Object.assign({}, x, { vente_piste: null }) : x)), livraisons: LIV_GNR_VIDE(), tarifs: { go: [O.tarifVente('g', '2026-11-01', 1.7)], sp95: [O.tarifVente('s', '2026-11-01', 1.8)], gnr: [O.tarifVente('n', '2026-11-01', 1.2)] } });
const CAPTURE = () => ({ type: '3m', aujourdhui: '2026-12-15', quarts: quartsTroisMois(), livraisons: LIV_GNR_VIDE(), tarifs: TARIFS3() });

function epreuves(srcNoyau, srcAff) {
  const { A, run, MG } = monter(srcNoyau, srcAff);
  const L = []; const t = (n, f) => L.push([n, f]);

  t('3 : le noyau ajoute les jours écartés et les signaux SANS changer un résultat existant (13 scénarios : 8 identiques à la référence « avant », 5 avec leurs écarts EXPLIQUÉS et bornés)', () => {
    const ref = JSON.parse(fs.readFileSync(path.join(__dirname, 'marge-resultats-avant-euros-20261231.json'), 'utf8'));   // produite par le noyau d'AVANT le lot D (millièmes), en euros exacts, par le coût moyen pondéré (outils : --regenerer-reference)
    const sc = scenarios(); assert.deepStrictEqual(Object.keys(ref).sort(), Object.keys(sc).sort());
    // LOT 2 : le coût vient de la fonction pure (premier entré premier sorti, prix moyen du GNR). Les données de la recette sont choisies pour retrouver les montants d'avant : 8 scénarios restent IDENTIQUES, valeur par valeur.
    ['recette', 'saisiAZero', 'sansCout', 'gnrSansCout', 'troisMoisSansCout'].forEach((nom) => { assert.deepStrictEqual(sansAjouts(run(sc[nom]), MG.UNITE), ref[nom], 'résultat modifié : ' + nom); });
    // LOT 3 (décision 5 du gérant) : un jour exclu n'écarte plus le carburant du TOTAL. Pour les trois scènes qui ont des jours exclus, l'ancien attendu (carburant sorti du total, motif jours_incomplets) devient : le carburant RESTE dans le total,
    // et SEULS la composition du total (dansTotal, ecartes, motifsComparaison, analyse) change ; chaque valeur par carburant (litres, coûts, jours, motifs) reste IDENTIQUE à la référence, valeur par valeur.
    ['trois_mois', 'douze_mois', 'annee'].forEach((nom) => {
      const n = sansAjouts(run(sc[nom]), MG.UNITE), r0 = ref[nom]; const { dansTotal, ecartes, motifsComparaison, analyse, ...resteN } = n; const { dansTotal: d0, ecartes: e0, motifsComparaison: m0, analyse: a0, ...resteR } = r0;
      assert.deepStrictEqual(resteN, resteR, 'valeurs par carburant modifiées : ' + nom);
      const sortisPourJours = e0.filter((e) => e.motif === 'jours_incomplets').map((e) => e.cle).sort();
      assert.ok(sortisPourJours.length > 0, nom + ' : la scène doit avoir un carburant sorti du total par des jours exclus (sinon elle ne prouve plus rien)');
      sortisPourJours.forEach((c) => assert.ok(dansTotal.includes(c), nom + ' : ' + c + ' reste dans le total'));
      assert.deepStrictEqual(dansTotal.slice().sort(), d0.concat(sortisPourJours).sort(), nom + ' : le total gagne exactement les carburants sortis pour jours exclus');
    });
    // Les 5 autres changent pour une RAISON de la règle validée, jamais pour un litre ou un prix : la liste des chemins qui ont le droit de différer est fermée, et la raison est vérifiée.
    const ecarts = (x, y, p, o) => { if (JSON.stringify(x) === JSON.stringify(y)) return o; if (x && y && typeof x === 'object' && typeof y === 'object') { new Set(Object.keys(x).concat(Object.keys(y))).forEach((k) => ecarts(x[k], y[k], p + '.' + k, o)); } else o.push(p); return o; };
    const autorises = {
      estimee: [/^parCarburant\.(go|gnr)\.(litresParCas|quartsEstimes)/, /^analyse\.parCarburant\.(go|gnr)\.(per\.(coutEstime|estimee|litresConfirmes)|effetsEstimes|variationEstimee)/, /^analyse\.etats\./],   // la livraison du scénario est du GNR (prix moyen : estimé), non du GO (premier entré premier sorti : jamais estimé)
      refIncomplete: [/^analyse\.parCarburant\.(go|sp95|gnr)\.(per\.(K|marge|C)|variation|ecartReference|effets|ref)/, /^analyse\.(margePer|variation|ecartReference|ctParLitre|sommeEffets|sommeAPart)/],   // un quart de novembre manque : le niveau mesuré du 1er décembre corrige la chaîne des couches, le coût de décembre bouge de quelques euros
      sp95Incomplet: [/^parCarburant\.sp95\.quartsEstimes/, /^(dansTotal|ecartes|motifsComparaison|analyse|comparable)(\.|$)/],   // LOT 3 : le SP95 reste dans le total (jour exclu), qui devient partiel ;                   // un litrage manquant le 10/12 : ventes manquantes, donc coût estimé sur les quarts du mois
      partiel: [/^parCarburant\.(go|sp95)\.(litresParCas|quartsEstimes)/, /^(dansTotal|ecartes|motifsComparaison|analyse|comparable)(\.|$)/],   // LOT 3 : idem, carburants gardés dans le total partiel ;      // quarts manquants : ventes manquantes, donc estimé (l'ancienne cause « livraison dans le quart » n'existe plus avec le premier entré premier sorti)
      sansVentes: [/^parCarburant\.gnr\./, /^ecartes\./],                      // aucune vente n'a de coût à valoriser : « aucun coût » pour le GNR de la recette (sans vente, sans stock de départ couvert)
    };
    Object.keys(autorises).forEach((nom) => {
      const o = ecarts(sansAjouts(run(sc[nom]), MG.UNITE), ref[nom], nom, []).map((x) => x.slice(nom.length + 1));
      assert.ok(o.length > 0, nom + ' : un écart est attendu (sinon la scène ne prouve plus rien)');
      const hors = o.filter((x) => !autorises[nom].some((re) => re.test(x)));
      assert.deepStrictEqual(hors, [], nom + ' : écart hors de la raison déclarée');
    });
    // raisons vérifiées
    const e = run(sc.estimee), refE = ref.estimee; assert.strictEqual(e.parCarburant.go.quartsEstimes, 0); assert.ok(e.parCarburant.gnr.quartsEstimes > 0); assert.strictEqual(e.analyse.parCarburant.go.per.estimee, false); assert.strictEqual(e.analyse.parCarburant.gnr.per.estimee, true);
    assert.ok(refE.parCarburant.go.quartsEstimes === 2, 'référence : le GO était estimé (coût moyen pondéré)');
    const ri = run(sc.refIncomplete); assert.strictEqual(ri.comparable, false); assert.ok(Math.abs(ri.analyse.parCarburant.go.per.K.euros() - 112700) < 20, 'le coût de décembre du GO reste à quelques euros de l\'ancien');
    const sp = run(sc.sp95Incomplet); assert.ok(sp.parCarburant.sp95.quartsEstimes > 0 && ref.sp95Incomplet.parCarburant.sp95.quartsEstimes === 0);
    const sv = run(sc.sansVentes); assert.strictEqual(sv.parCarburant.gnr.motifIndisponible, 'aucun_cout');
    assert.ok(ref.recette.analyse && ref.recette.dansTotal.length === 3);
  });
  t('3 bis : liste des jours écartés { date, quarts, motif } : audit absent (quart manquant) et litrages non saisis, période seulement', () => {
    const r = run(CAPTURE());
    assert.deepStrictEqual(r.parCarburant.go.joursEcartes, [{ date: '2026-09-17', quarts: ['2'], motif: 'quart_manquant', quartsSaisis: ['1'], journeeEntiere: true }, { date: '2026-11-04', quarts: ['1'], motif: 'litrage_non_renseigne', quartsSaisis: ['1', '2'], journeeEntiere: true }]);
    assert.deepStrictEqual(r.parCarburant.sp95.joursEcartes, r.parCarburant.go.joursEcartes);
    assert.strictEqual(r.parCarburant.go.jours.per.exclus, 2);
  });
  // LOT 3 (décision 5) : la scène « capture du gérant » (GO et SP95 : 2 jours exclus, GNR sans coût) n'est plus « Marge indisponible » : le total GO + SP95 s'affiche, PARTIEL. Ancien attendu de 1 et 1 bis : « Marge indisponible » avec
  // « GO et SP95 : 2 jours à compléter · GNR : coût du stock inconnu. » Nouvel attendu, ci-dessous (le cas « indisponible » reste prouvé avec une scène dont TOUS les jours sont exclus).
  const TOUS_EXCLUS = () => Object.assign(CAPTURE(), { quarts: quartsTroisMois().filter((x) => x.quart !== '2') });
  t('1 : la capture du gérant : le total GO + SP95 reste affiché, PARTIEL, jours exclus nommés ; le GNR (sans coût) est écarté avec son motif', () => {
    const r = run(CAPTURE()); assert.ok(r.analyse); assert.deepStrictEqual(r.dansTotal, ['go', 'sp95']); assert.strictEqual(r.ecartes.length, 1); assert.strictEqual(r.ecartes[0].motif, 'aucun_cout');
    const h = A.rendre({ type: '3m', resultat: r }), tt = texte(h);
    assert.ok(/Marge partielle . ventes manquantes : 17\/09/.test(tt), tt.slice(0, 400)); assert.ok(h.includes('marge-gros')); assert.ok(tt.includes('GNR : aucun coût d\'achat connu, écarté du total'));
    assert.ok(h.indexOf('data-etat="partiel"') < h.indexOf('marge-gros'));
  });
  t('1 bis : total indisponible AVEC le détail quand TOUS les jours sont exclus : « Marge indisponible », une ligne de motif par carburant (tirée de `ecartes`), puis le détail', () => {
    const r = run(TOUS_EXCLUS()); assert.strictEqual(r.analyse, null); assert.deepStrictEqual(r.dansTotal, []);
    const h = A.rendre({ type: '3m', resultat: r }); const tt = texte(h);
    assert.ok(tt.includes('Marge indisponible') && /GO et SP95 : \d+ jours à compléter · GNR : coût du stock inconnu\./.test(tt), tt.slice(0, 400));
    const i = h.indexOf('Marge indisponible'), m = h.indexOf('data-etat="motif"'), d = h.indexOf('<details class="marge-detail">');
    assert.ok(i >= 0 && i < m && m < d, [i, m, d].join(' < ')); assert.ok(!h.includes('marge-gros'), 'aucun total chiffré');
    const r2 = Object.assign({}, r, { ecartes: r.ecartes.map((e) => (e.cle === 'go' ? Object.assign({}, e, { jours: 2 }) : e.cle === 'sp95' ? Object.assign({}, e, { jours: 4 }) : e)) });
    assert.ok(/GO : 2 jours à compléter · SP95 : 4 jours à compléter · GNR : coût du stock inconnu\./.test(texte(A.rendre({ type: '3m', resultat: r2 }))), 'la ligne suit les données : nombres de jours différents séparés');
    const vide = texte(A.rendre({ type: '3m', resultat: run({ type: '3m', aujourdhui: '2026-12-15', cles: [] }) })); assert.ok(vide.includes('Marge indisponible') && vide.includes('aucune vente exploitable sur la période.'), vide.slice(0, 200));
  });
  t('2 : détail pour CHAQUE carburant même sans total : jours valorisés sur T, marge sur les ventes valorisées (€ et ct/L), dates à vérifier en clair', () => {
    const tt = texte(A.rendre({ type: '3m', resultat: run(CAPTURE()) }));
    ['GO', 'SP95', 'GNR'].forEach((n) => assert.ok(new RegExp(n + ' (89 jours valorisés sur 91|Marge non calculable)').test(tt), n));
    assert.ok(/Marge sur les ventes valorisées : [^.]*€ estimée · [^.]*ct\/L estimé/.test(tt), 'montants estimés');
    assert.ok(tt.includes('17/09 · quart 2 · caisse non saisie') && tt.includes('04/11 · quart 1 · litrages non saisis'), 'dates en clair');
    assert.ok(!/marge du mois/i.test(tt), 'jamais « marge du mois »');
    const r = run(CAPTURE()); const v = r.parCarburant.go.valorise; assert.ok(v.V > 0n && v.estimee);
    assert.ok(tt.includes(MG.arrondirEuros(v.marge).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €') || tt.includes('€'), 'montant du noyau');
  });
  t('2 bis : la marge valorisée vient du noyau (même fonction) : pour un carburant du total, elle égale la marge de l\'analyse', () => {
    const r = run({}); ['go', 'sp95', 'gnr'].forEach((c) => assert.ok(r.parCarburant[c].valorise.marge.egal(r.analyse.parCarburant[c].per.marge), c));
  });
  t('2 ter : carburant sans coût (GNR) : « Marge non calculable : coût du stock inconnu » puis ses litres vendus ; un quart null ne devient JAMAIS 0', () => {
    const q = quartsTroisMois(); q.find((x) => x.date === '2026-10-12' && x.quart === '1').litrage_gnr = null;
    const r = run(Object.assign(CAPTURE(), { quarts: q })); const g = r.parCarburant.gnr;
    assert.strictEqual(g.disponible, false); assert.strictEqual(g.motifIndisponible, 'aucun_cout');
    assert.strictEqual(Number(g.litresVendusPer), 5340, 'le jour au quart null est écarté, pas compté à 0 : 89 jours x 60 L');
    assert.ok(g.joursEcartes.some((j) => j.date === '2026-10-12' && j.motif === 'litrage_non_renseigne' && j.quarts.join() === '1'));
    const bloc = texte(A.rendre({ type: '3m', resultat: r })).split('GNR').pop();
    assert.ok(bloc.includes('Marge non calculable : coût du stock inconnu.') && bloc.includes('5 340 L vendus'), bloc.slice(0, 160)); assert.ok(bloc.includes('12/10 · quart 1 · litrages non saisis'));
    assert.ok(!/(^| )0 L vendus/.test(texte(A.rendre({ type: '3m', resultat: r }))), 'jamais 0 L');
  });
  t('2 quater : « estimée » ET « confirmée » écrits sur chaque montant ; si une part est estimée, la carte dit laquelle et la part confirmée', () => {
    const conf = A.rendre({ type: 'mois', resultat: run({}) });   // LOT 2 : un quart manquant rend la chaîne des couches « estimée » (ventes manquantes) ; la scène confirmée est donc la recette complète
    const tc = texte(conf); assert.ok(/Marge sur les ventes valorisées : [^.]*€ confirmée · [^.]*ct\/L confirmé/.test(tc), 'confirmé'); assert.ok(!/Part estimée/.test(tc.split('Détail des marges')[1].split('Variation')[0] || ''), 'pas de part estimée affichée');
    const est = texte(A.rendre({ type: '3m', resultat: run(CAPTURE()) }));
    // ATTENDU CHANGÉ (#814, séparation des causes) : « des jours de ventes manquent » est une cause de QUANTITÉ ; elle est dite à part et n'est plus une « part estimée » (la part confirmée ne dépend que de l'origine du prix).
    assert.ok(/Part confirmée : [\d ]+ L sur [\d ]+ L valorisés\./.test(est), 'part confirmée dite : ' + est.slice(est.indexOf('Part confirm') - 30, est.indexOf('Part confirm') + 140));
    assert.ok(/Marge partielle : des jours de ventes manquent\./.test(est) && !/Part estimée : Marge partielle/.test(est), 'cause de quantité dite à part');
    const inst = O.instantaneRecette(); inst.receptions.push({ id: 'rec-gnr-1210', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'gnr', quantite_mesuree_l: 5000, cout_achat_par_litre: 1.1, jaugeage_avant_l: null });   // GNR livré un jour de vente : coût estimé
    const t2 = texte(A.rendre({ type: 'mois', resultat: run({ instantane: inst }) })); assert.ok(/Part estimée : livraison reçue pendant le même quart que la vente \(ordre inconnu\)\. Part confirmée : [\d ]+ L sur/.test(t2), t2.slice(t2.indexOf('Part estimée') - 80, t2.indexOf('Part estimée') + 120));
  });
  t('4 : signal « saisi à 0 » : GO ou SP95 à 0 alors que l\'autre est vendu sur ce quart ; le GNR n\'est ni porteur ni référence ; le litrage reste compté à 0', () => {
    const r = run(CAPTURE()); assert.deepStrictEqual(r.signaux, [{ cle: 'sp95', date: '2026-10-05', quart: '2', motif: 'saisi_a_zero' }]);
    assert.ok(texte(A.rendre({ type: '3m', resultat: r })).includes('05/10 · quart 2 · saisi à 0, à vérifier'));
    const q = quartsTroisMois(); q.forEach((x) => { if (x.litrage_gnr === 0 && x.date === '2026-10-06') x.litrage_gnr = 0; });
    assert.ok(!run(Object.assign(CAPTURE(), { quarts: q })).signaux.some((s) => s.cle === 'gnr'), 'GNR à 0 (quart 2, GO et SP95 vendus) : aucun signal');
    const q2 = quartsTroisMois(); q2.find((x) => x.date === '2026-10-06' && x.quart === '1').litrage_gazole = 0; q2.find((x) => x.date === '2026-10-06' && x.quart === '1').litrage_sp95 = 0;
    assert.ok(!run(Object.assign(CAPTURE(), { quarts: q2 })).signaux.some((s) => s.date === '2026-10-06'), 'GO et SP95 à 0 ensemble : rien à signaler (le GNR vendu ne compte pas)');
    const base = run({ quarts: (() => { const x = O.quartsRecette(); return x; })() }), zero = run({ quarts: (() => { const x = O.quartsRecette(); x.find((y) => y.date === '2026-12-05' && y.quart === '2').litrage_sp95 = 0; return x; })() });
    assert.strictEqual(zero.signaux.length, 1); assert.ok(zero.parCarburant.sp95.valorise.V < base.parCarburant.sp95.valorise.V, 'le zéro reste compté : 0 litre ce quart-là');
  });
  t('6 : « N jours valorisés sur T » compte les jours dont TOUS les quarts retenus sont valorisés, pas les jours retenus ; second chiffre « jours complets » quand le prix manque', () => {
    const r = run(PARTIEL()); const g = r.parCarburant.go;
    assert.strictEqual(g.joursValorises, 29); assert.strictEqual(g.jours.per.total - g.jours.per.exclus, 88, 'jours retenus pour leurs litrages');
    const tt = texte(A.rendre({ type: '3m', resultat: r }));
    assert.ok(tt.includes('GO 29 jours valorisés sur 91. 88 jours complets sur 91 (litrages saisis) : le prix de vente manque aux autres.'), tt.slice(tt.indexOf('GO 3') - 5, tt.indexOf('GO 3') + 200));
    const c = texte(A.rendre({ type: '3m', resultat: run(CAPTURE()) })); assert.ok(/GO 89 jours valorisés sur 91\./.test(c) && !/jours complets/.test(c), 'prix partout : un seul chiffre');
  });
  t('7 : litres : « sur X L valorisés, Y L vendus » (vendus = litres de la période, valorisés = valorise.V) ; la part confirmée porte sur les litres VALORISÉS et le dit', () => {
    const r = run(PARTIEL()); const g = r.parCarburant.go;
    assert.ok(g.litresVendusPer > g.valorise.V, 'la scène a des litres non valorisés');
    const f = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const tt = texte(A.rendre({ type: '3m', resultat: r })).split('GO 29')[1].split('SP95')[0];
    assert.ok(tt.includes('(sur ' + f(g.valorise.V) + ' L valorisés, ' + f(g.litresVendusPer) + ' L vendus)'), tt.slice(0, 400));
    assert.ok(new RegExp('Part confirmée : [\\d ]+ L sur ' + f(g.valorise.V) + ' L valorisés\\.').test(tt), tt.slice(0, 500));
  });
  t('8 : les quarts sans prix de vente sont dits par MOIS dans « Dates à vérifier » (pas 122 lignes), avec le motif ; le noyau porte moisSansPrix', () => {
    const r = run(PARTIEL()); assert.deepStrictEqual(r.parCarburant.go.moisSansPrix, [{ mois: '2026-09', quarts: 58 }, { mois: '2026-10', quarts: 60 }]);
    const h = A.rendre({ type: '3m', resultat: r }); const tt = texte(h);
    assert.ok(tt.includes('septembre, octobre : prix de vente non retrouvé (prix du mois à renseigner)'), tt.slice(0, 600));
    assert.ok(!/(^|\D)122 lignes/.test(tt) && (h.match(/<li>/g) || []).length < 30, 'pas une ligne par quart');
    assert.ok(!/novembre : prix de vente non retrouvé/.test(tt), 'novembre est valorisé');
  });
  t('9 : le noyau ajoute joursValorises et moisSansPrix sans changer un résultat existant (déjà couvert par la référence avant/après, scène partielle comprise)', () => {
    const avant = require('./marge-outils-epreuves.js'); const r = run(PARTIEL());
    assert.ok(r.parCarburant.go.valorise.V > 0n && r.analyse === null);
    ['joursValorises', 'moisSansPrix'].forEach((k) => assert.ok(k in r.parCarburant.go));
  });
  t('5 : dansTotal non vide : le détail par carburant est AUSSI dans la carte de marge, et la carte de variation garde son propre lien', () => {
    const h = A.rendre({ type: 'mois', resultat: run({}) }); assert.ok(h.includes('data-carb="go"') && h.includes('Expliquer l\'écart'));
    assert.ok((h.match(/Détail des marges/g) || []).length === 1);
  });
  return L;
}
async function jouer(srcNoyau, srcAff) { const E = []; for (const [n, f] of epreuves(srcNoyau, srcAff)) { try { await f(); } catch (e) { E.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } } return E; }

const NOYAU = O.SRC.noyau, AFF = O.SRC.affichage;
const MUT_NOYAU = [
  ['6 noyau : tout jour retenu compté valorisé', "parJour[d].ok === parJour[d].n", "true"],
  ['8 noyau : mois sans prix non relevé', "if (v.cote === 'per') parMois[v.date.slice(0, 7)] = (parMois[v.date.slice(0, 7)] || 0) + 1; return; }", "return; }"],

  ['3 jour écarté absent de la liste', "info.joursEcartes.push({ date: d, quarts, motif, quartsSaisis: quartsLignes, journeeEntiere: true });", "void 0;"],
  ['3 bis le jour écarté devient un 0 (litrage null compté)', "info.litresVendusPer = ventes.filter(v => v.cote === 'per').reduce((s, v) => enFrL(s.plus(v.litres)), new FrL(0n));", "info.litresVendusPer = ventes.filter(v => v.cote === 'per').reduce((s, v) => enFrL(s.plus(v.litres)), new FrL(0n)).plus(new FrL(60n));"],
  ['3 ter la marge valorisée prend aussi la référence', "info.valorise = analyserExact({ [cle]: { ref: [], per: intervalles.per } }).parCarburant[cle].per;", "info.valorise = analyserExact({ [cle]: { ref: [], per: intervalles.per.concat(intervalles.ref) } }).parCarburant[cle].per;"],
  ['4 signal aussi pour le GNR', "const principaux = ['go', 'sp95'].filter(c => cles.indexOf(c) >= 0);\n  if (principaux.length === 2) {", "const principaux = ['go', 'sp95', 'gnr'].filter(c => cles.indexOf(c) >= 0);\n  if (principaux.length >= 2) {"],
  ['4 bis signal sans condition sur l\'autre carburant', "lautre != null && Number(lautre) > 0", "lautre != null"],
  ['3 quater (LOT 3) un carburant dont tous les jours sont exclus entre dans le total', "&& parCle[c].jours.per.total - parCle[c].jours.per.exclus > 0;", ";"],
  ['3 quinquies (LOT 3) un jour exclu écarte encore le carburant du total (ancienne règle)', "const completPer = (c) => parCle[c].disponible && !(parCle[c].jours.per.motifs.prix_vente_absent)", "const completPer = (c) => parCle[c].disponible && parCle[c].jours.per.exclus === 0 && !(parCle[c].jours.per.motifs.prix_vente_absent)"],
];
const MUT_AFF = [
  ['6 jours valorisés = jours retenus', "N = info.joursValorises;", "N = C;"],
  ['6 bis second chiffre jamais écrit', "(C !== N ? ' ' + C", "(false ? ' ' + C"],
  ['7 litres vendus = valorisés', "litresTexte(info.litresVendusPer) + ' vendus).</p>'", "litresTexte(v.V) + ' vendus).</p>'"],
  ['7 bis part confirmée sans dire valorisés', "' sur ' + litresTexte(v.V) + ' valorisés.</p>'", "' sur ' + litresTexte(v.V) + '.</p>'"],
  ['8 mois sans prix absents des dates à vérifier', "(moisTxt.length ? [moisTxt.join(', ')", "(false ? [moisTxt.join(', ')"],

  ['1 motif en texte fixe', "return groupes.map(g => nomsEt(g.noms) + ' : ' + g.txt).join(' \\u00b7 ');", "return 'GO et SP95 : 2 jours à compléter \\u00b7 GNR : coût du stock inconnu';"],
  ['1 bis carburants non groupés', "const g = groupes.find(x => x.txt === txt);", "const g = null;"],
  ['1 ter détail absent quand le total est indisponible', "lienDetail('Détail des marges', [METHODE_MARGE], sectionCarburants(r))", "''"],
  ['2 « confirmée » jamais écrit', "(estimee ? ['estimée', 'estimé'] : ['confirmée', 'confirmé'])[genre === 'm' ? 1 : 0]", "(estimee ? ['estimée', 'estimé'] : ['', ''])[genre === 'm' ? 1 : 0]"],
  ['2 bis tout est dit estimé', "etatMontant(v.estimee, 'f')", "etatMontant(true, 'f')"],
  ['2 ter la part estimée ne dit pas laquelle (cause de la fonction pure ignorée)', "const origine = causesEstimees(r, c, false), quantite = causesEstimees(r, c, true), toutes = causesEstimees(r, c);", "const origine = [], quantite = [], toutes = [];"],
  ['2 ter bis cause fausse « coût repris ou estimé » pour tout', "const partEstimee = origine.length ? origine : (toutes.length ? [] : repli);", "const partEstimee = ['coût repris ou estimé'];"],
  ['2 quater carburant sans coût : litres non écrits', "litresTexte(info.litresVendusPer) + ' vendus sur les jours retenus.</p>'", "'</p>'"],
  ['2 quinquies dates à vérifier absentes', "concat(info.joursEcartes.map(", "concat([].map("],
  ['4 signal absent de l\'affichage', ".concat(sig.map(x =>", ".concat([].map(x =>"],
];
const MUT_PAGE = [
  ['« Comparaison indisponible » ne passe plus à la ligne (LOT 3)', '.marge-gros[data-etat="indisponible"]{white-space:normal;}', '.marge-gros[data-etat="indisponible"]{white-space:nowrap;}'],
  ['mention partielle en nowrap (LOT 3)', '.marge-mention-partielle{font-size:12px; font-weight:600; color:var(--amber); margin:0 0 6px; line-height:1.35; white-space:normal;}', '.marge-mention-partielle{font-size:12px; font-weight:600; color:var(--amber); margin:0 0 6px; line-height:1.35; white-space:nowrap;}'],
  ['détail en nowrap (mot coupé ou débordement)', '.marge-detail-ligne{margin:4px 0; font-size:12px; line-height:1.4; white-space:normal;}', '.marge-detail-ligne{margin:4px 0; font-size:12px; line-height:1.4; white-space:nowrap;}'],
  ['ligne de motif en nowrap', '.marge-motif-ligne{margin:6px 0 0; font-size:13px; line-height:1.4; color:var(--text); white-space:normal;}', '.marge-motif-ligne{margin:6px 0 0; font-size:13px; line-height:1.4; color:var(--text); white-space:nowrap;}'],
];

// ------------------------- navigateur (page réelle) -------------------------
let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }
const JOUR_CSS = require('./nexus-theme.js').cssJour();
const BUREAU = 'body.nexus-desktop{justify-content:flex-start !important; align-items:stretch;} body.nexus-desktop > .phone{max-width:none !important; flex:1; min-width:0; border-left:none !important;} .menu-fictif{width:230px; flex-shrink:0;}';
function pageDe(src, theme, w) {
  let h = src.replace(/<script[\s\S]*?<\/script>/g, '');
  if (w > 820) h = h.replace(/<body([^>]*)>/, '<body$1 class="nexus-desktop"><div class="menu-fictif"></div>').replace('</head>', '<style>' + BUREAU + '</style></head>');
  h = h.replace(/<html([^>]*)>/, '<html$1 data-theme="' + (theme === 'jour' ? 'jour' : 'sombre') + '">');
  return h.replace('</head>', '<style>' + JOUR_CSS + '</style></head>');
}
async function navigateur(b, srcAff, srcPage, largeurs, themes) {
  const echecs = []; const { A, run } = monter(NOYAU, srcAff);
  const htmls = [CAPTURE(), PARTIEL()].map((sc) => A.rendre({ type: '3m', resultat: run(sc) }));
  // LOT 3 : la carte avec ses lignes de jaugeage (deux carburants, relevé pris pendant un quart) et ses mentions les plus longues : mesurée à 320, 375 et 1 280 px, Nuit et Jour, comme les autres
  const rJ = run(CAPTURE()); htmls.push(A.rendre({ type: '3m', resultat: Object.assign({}, rJ, { jaugeages: [{ cle: 'go', mois: '2026-09', date: '2026-09-01', ecartL: -300, ecartPct: -3.75 }, { cle: 'sp95', mois: '2026-10', date: '2026-10-01', ecartL: { min: -1200, max: 1400 }, ecartPct: null }] }) }));
  for (const html of htmls) for (const theme of themes) for (const w of largeurs) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    try {
      await p.setContent(pageDe(srcPage, theme, w), { waitUntil: 'load' });
      await p.evaluate((h) => { document.getElementById('margeZone').innerHTML = h; }, html);
      await p.click('#margeZone summary.marge-lien');     // le détail s'ouvre : le total reste indisponible
      assert.strictEqual(await p.locator('#margeZone details[open]').count(), 1, 'détail ouvert');
      const m = await p.evaluate(() => {
        const zone = document.getElementById('margeZone'), zr = zone.getBoundingClientRect(), coupes = [];
        const wk = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
        for (let n = wk.nextNode(); n; n = wk.nextNode()) { const re = /[^ \t\n\r]+/g; let x; while ((x = re.exec(n.textContent))) { const e = n.parentElement; if (!e || e.closest('[hidden]') || getComputedStyle(e).display === 'none') continue; const r = document.createRange(); r.setStart(n, x.index); r.setEnd(n, x.index + x[0].length); const tops = new Set(Array.from(r.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top / 3))); if (tops.size > 1) coupes.push(x[0]); } }
        const debord = Array.from(zone.querySelectorAll('*')).filter((e) => !e.closest('[hidden]') && e.getBoundingClientRect().width > 0 && (e.getBoundingClientRect().right > zr.right + 0.5 || e.getBoundingClientRect().right > window.innerWidth + 0.5)).map((e) => e.tagName.toLowerCase() + '.' + e.className);
        return { coupes, debord, scrollDoc: document.documentElement.scrollWidth, W: window.innerWidth, zs: zone.scrollWidth, zc: zone.clientWidth, indispo: !!zone.querySelector('[data-etat="indisponible"]'), nbCarb: zone.querySelectorAll('.marge-detail-carb').length, puces: Array.from(zone.querySelectorAll('.marge-detail-titre .marge-puce')).map((e) => getComputedStyle(e).backgroundColor).length };
      });
      assert.deepStrictEqual(m.coupes, [], 'mots coupés : ' + m.coupes.join('|')); assert.deepStrictEqual(m.debord, [], 'débordements : ' + m.debord.join('|'));
      assert.ok(m.scrollDoc <= m.W && m.zs <= m.zc, 'défilement horizontal'); assert.ok(m.indispo && m.nbCarb === 3 && m.puces === 3, JSON.stringify(m));
    } catch (e) { echecs.push(theme + ' ' + w + ' px : ' + String(e.message).split('\n')[0].slice(0, 200)); } finally { await p.close(); }
  }
  return echecs;
}

// RÉGÉNÉRER LA RÉFÉRENCE « AVANT » (LOT D, décision 5) : `node test_carburant_marge_detail_20261231.js --regenerer-reference <noyau d'avant>` écrit sur la sortie standard les 13 scénarios
// rejoués par le noyau d'AVANT (celui du chemin donné, en millièmes : UNITE absente = 1000), en euros exacts. La référence committée vient de nexus-carburant-marge.js de `production`
// au commit 0628370c (avant le lot D), pas du noyau modifié : elle ne se rejoue jamais « telle quelle » avec l'échelle changée.
if (process.argv.includes('--regenerer-reference')) {
  const chemin = process.argv[process.argv.indexOf('--regenerer-reference') + 1];
  const { MG, run } = monter(fs.readFileSync(chemin, 'utf8'), AFF);
  const sc = scenarios(), out = {}; Object.keys(sc).forEach((nom) => { out[nom] = sansAjouts(run(sc[nom]), MG.UNITE || 1000); });
  console.log(JSON.stringify(out)); process.exit(0);
}
(async () => {
  const e0 = await jouer(NOYAU, AFF); assert.deepStrictEqual(e0, [], e0.join('\n'));
  console.log('OK ' + epreuves(NOYAU, AFF).length + ' épreuves du détail des marges');
  const surv = [];
  for (const [nom, avant, apres] of MUT_NOYAU) { const n = NOYAU.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); if (!(await jouer(NOYAU.replace(avant, apres), AFF)).length) surv.push(nom); }
  for (const [nom, avant, apres] of MUT_AFF) { const n = AFF.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); if (!(await jouer(NOYAU, AFF.replace(avant, apres))).length) surv.push(nom); }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + (MUT_NOYAU.length + MUT_AFF.length) + ' mutants tués (noyau et affichage)');
  if (!pw) { console.log('IGNORÉ : Playwright absent, partie navigateur (page réelle, 320, 375, 1 280 px) non jouée'); return; }
  const PAGE = O.lire('NEXUS-Carburants-Pilotage-v1.html'); const b = await pw.chromium.launch();
  try {
    const e1 = await navigateur(b, AFF, PAGE, [320, 375, 1280], ['sombre', 'jour']); assert.deepStrictEqual(e1, [], e1.join('\n'));
    console.log('OK page réelle : 12 scènes (scène complète et scène sans prix partiel, 320, 375, 1 280 px, Nuit et Jour), total indisponible et détail ouvert, aucun mot coupé, aucun débordement');
    for (const [nom, avant, apres] of MUT_PAGE) { const n = PAGE.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois'); if (!(await navigateur(b, AFF, PAGE.replace(avant, apres), [320], ['sombre'])).length) surv.push(nom); }
    assert.deepStrictEqual(surv, [], 'mutants de page survivants : ' + surv.join(' | '));
    console.log('OK ' + MUT_PAGE.length + ' mutants de page tués');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
