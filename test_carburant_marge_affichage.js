'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : le rendu de la rubrique (fiche, 2.2, 3 « Arrondi », 3.1 ; épreuves 10, 11, 13, 19, 20, 25 à 31). Un mutant par règle.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');
const { M, Q } = O.chargerMoteurEtQualification();

function monter(srcAffichage, srcNoyau) {
  const fen = {}; const MG = O.chargerModule(srcNoyau || O.SRC.noyau, fen); fen.NexusCarburantMarge = MG;
  fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAffichage || O.SRC.affichage, fen);
  return { MG, A };
}
const texte = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const sansNbsp = (t) => t.replace(/[\u00a0\u202f]/g, ' ');

function cas(srcAffichage, srcNoyau) {
  const { MG, A } = monter(srcAffichage, srcNoyau);
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  const L = [];
  const t = (nom, f) => L.push([nom, f]);
  const rec = run();
  const hRec = A.rendre({ type: 'mois', resultat: rec });
  const tRec = sansNbsp(texte(hRec));

  t('cas de recette : chiffres de la maquette, sans mention « estimée » ni « estimé »', () => {
    ['22 160 €', '13,85 ct/L', '160 000 L vendus', '−240 € par rapport à 14 ct/L', '+400 €', '21 760 €', '10 080 €', '11 880 €', '200 €', '14,40 ct/L', '13,50 ct/L', '10,00 ct/L'].forEach(x => assert.ok(tRec.includes(x), 'attendu : ' + x));
    assert.ok(!/estimée|estimé/.test(hRec.replace(/Estimée : une partie[^<]*/g, '')), 'aucune mention sur une marge confirmée');
    assert.ok(!hRec.includes('data-etat="estime"'));
  });
  t('signe écrit dans le tableau des effets (+ et −), zéro sans signe', () => {
    ['−700 €', '−880 €', '+1 760 €', '+1 000 €', '−80 €'].forEach(x => assert.ok(tRec.includes(x), x));
    assert.ok(/ 0 € /.test(tRec) && !tRec.includes('+0 €') && !tRec.includes('−0 €'));
  });
  t('aucun mot « bénéfice » ; les 14 ct/L sont une référence, pas un seuil', () => { assert.ok(!/bénéfice/i.test(hRec)); assert.ok(!/seuil de rentabilité/i.test(hRec)); });
  t('cinq périodes : Mois, 3 mois, 6 mois, 12 mois, Année civile ; la période active est marquée', () => {
    ['Mois', '3 mois', '6 mois', '12 mois', 'Année civile'].forEach(x => assert.ok(hRec.includes('>' + x + '<'), x)); assert.strictEqual((hRec.match(/data-marge-periode=/g) || []).length, 5);
    assert.ok(hRec.includes('data-marge-periode="mois" aria-pressed="true"'));
  });
  t('aide Vente, Achat, Volume : bouton, aria-describedby, role=tooltip, textes exacts', () => {
    ['vente', 'achat', 'volume'].forEach(k => { assert.ok(hRec.includes('data-marge-aide="' + k + '"') && hRec.includes('aria-describedby="marge-bulle-' + k + '"') && hRec.includes('role="tooltip" id="marge-bulle-' + k + '"')); });
    ['Effet du prix de vente sur la marge, en euros', 'Effet du coût d\'achat sur la marge, en euros', 'Effet des litres vendus en plus ou en moins, en euros'].forEach(x => assert.ok(hRec.includes(x), x));
  });
  t('phrase fixe de l\'aide : prix sans taxe', () => { assert.ok(tRec.includes('Prix sans taxe : la marge est la différence entre le prix de vente et le coût d\'achat, avant remises fournisseur.')); });

  // ---- estimé : la mention est écrite à côté de chaque chiffre estimé, cartes ET tableaux ----
  const l = O.livraisonsRecette(); l.go.push(O.livraison('2026-12-10', 1.61));
  const est = run({ livraisons: l }), hEst = A.rendre({ type: 'mois', resultat: est }), tEst = sansNbsp(texte(hEst));
  t('coût estimé : « estimée » à côté du total, du ct/L et de la marge du GO, « estimé » à côté de l\'écart et de la variation ; le carburant confirmé reste sans mention', () => {
    const carte = hEst.split('marge-carte')[1];
    assert.ok(/22 160 €\s*<span class="marge-mention" data-etat="estime">estimée<\/span>/.test(sansNbsp(hEst)), 'total estimée');
    assert.ok(/13,85 ct\/L\s*<span class="marge-mention" data-etat="estime">estimée/.test(sansNbsp(hEst)), 'ct/L estimée');
    assert.ok(/par rapport à 14 ct\/L\s*<span class="marge-mention" data-etat="estime">estimé</.test(sansNbsp(hEst)), 'écart estimé');
    assert.ok(/\+400 €\s*<span class="marge-mention" data-etat="estime">estimé</.test(sansNbsp(hEst)), 'variation estimée');
    const ligne = (nom) => sansNbsp(hEst).split('<tr><th scope="row" class="marge-nom">' + nom + '</th>')[1].split('</tr>')[0];
    assert.ok(ligne('GO').includes('estimée'), 'ligne GO du tableau de marge'); assert.ok(!ligne('SP95').includes('estimée'), 'ligne SP95 confirmée');
    assert.ok(carte.length > 0);
  });
  t('coût estimé : la part confirmée est écrite avec ses litres et son pourcentage', () => {
    const A1 = est.analyse.etats, pc = (Number(A1.litresConfirmes) / Number(A1.litresTotal) * 100).toFixed(1).replace('.', ',');
    assert.ok(tEst.includes('Part confirmée : ' + new Intl.NumberFormat('fr-FR').format(Number(A1.litresConfirmes)).replace(/[\u202f\u00a0]/g, ' ') + ' L sur 160 000 L (' + pc + ' %)'), tEst.slice(tEst.indexOf('Part confirmée'), tEst.indexOf('Part confirmée') + 80));
  });
  t('coût estimé : l\'aide « Estimée : une partie du coût d\'achat… » est écrite', () => { assert.ok(tEst.includes('Estimée : une partie du coût d\'achat n\'est pas encore connue avec certitude (livraison pendant le quart, livraison sans coût ou coût non revalorisé).')); });
  t('effets estimés : la mention « estimé » suit chaque effet concerné dans le tableau', () => {
    const t0 = O.tarifsRecette(); const r = run({ tarifs: t0, livraisons: (() => { const x = O.livraisonsRecette(); x.go = x.go.map(y => ({ ...y, override: false, sourceId: 'zz' })); return x; })() });
    const h = sansNbsp(A.rendre({ type: 'mois', resultat: r })); const ligneGo = h.split('<tr><th scope="row" class="marge-nom">GO</th>')[2].split('</tr>')[0];
    assert.ok((ligneGo.match(/>estimé</g) || []).length >= 1, 'au moins l\'effet Achat du GO est estimé');
  });

  // ---- arrondi : une seule fois ; total = arrondi du total exact ; écart libellé avec son signe ----
  t('arrondi : trois marges de 10,40 € affichent 10 + 10 + 10 et le total 31 €, l\'écart « +1 € » est écrit dans le détail', () => {
    const iv = (c) => ({ litres: 1, prixVente: 10400 + 0, cout: 0 });
    const analyse = MG.analyser({ go: { ref: [], per: [iv()] }, sp95: { ref: [], per: [iv()] }, gnr: { ref: [], per: [iv()] } });
    const info = { disponible: true, litresParCas: {}, livraisonsSansCout: 0 };
    const r = { fenetre: MG.fenetres('mois', '2026-12-29'), dansTotal: ['go', 'sp95', 'gnr'], ecartes: [], comparable: false, motifsComparaison: [], parCarburant: { go: info, sp95: info, gnr: info }, analyse };
    const h = sansNbsp(texte(A.rendre({ type: 'mois', resultat: r })));
    assert.strictEqual(analyse.margePer.euros(), 31.2); assert.ok(h.includes('31 €') && !h.includes('30 €'), 'total 31 €');
    assert.ok(h.includes('Écart d\'arrondi : +1 € (chaque montant est arrondi une seule fois à l\'affichage ; le total est calculé sans arrondi)'));
    assert.ok(!sansNbsp(texte(hRec)).includes('Écart d\'arrondi'), 'rien d\'écrit quand l\'écart est nul');
  });

  // ---- états : jamais une fausse marge ----
  t('prix retrouvé : proposé dans le détail avec « à confirmer, rien n\'est enregistré », jamais présenté comme un tarif', () => {
    const q = O.quartsRecette().filter(x => x.date < '2026-12-01');
    for (let j = 1; j <= 28; j++) for (let k = 1; k <= 2; k++) { const go = 800 + ((j * 137 + k * 311) % 700), sp = 1000 + ((j * 211 + k * 97) % 900); q.push({ date: '2026-12-' + String(j).padStart(2, '0'), quart: String(k), litrage_gazole: go, litrage_sp95: sp, litrage_gnr: 0, vente_piste: Math.round((go * 1.754 + sp * 1.765) * 100) / 100 }); }
    const tf = O.tarifsRecette(); tf.go = [tf.go[0]]; tf.sp95 = [tf.sp95[0]]; tf.gnr = [tf.gnr[0]];
    const tt = sansNbsp(texte(A.rendre({ type: 'mois', resultat: run({ quarts: q, tarifs: tf }) })));
    assert.ok(tt.includes('Prix de vente retrouvé des quarts de 12/2026 (à confirmer, rien n\'est enregistré) : GO 1,754 €/L, SP95 1,765 €/L'), tt.slice(tt.indexOf('Prix de vente retrouvé'), tt.indexOf('Prix de vente retrouvé') + 140));
  });
  t('marge indisponible (aucun coût) : rien n\'est calculé ni affiché comme marge', () => {
    const x = O.livraisonsRecette(); x.go = []; x.sp95 = []; x.gnr = [];
    const h = A.rendre({ type: 'mois', resultat: run({ livraisons: x }) }); const tt = sansNbsp(texte(h));
    assert.ok(tt.includes('Marge indisponible') && tt.includes('aucun coût d\'achat connu')); assert.ok(!h.includes('marge-gros'), 'aucun chiffre de marge');
  });
  t('référence incomplète : « Comparaison indisponible » avec le motif, la marge de la période reste affichée', () => {
    const q = O.quartsRecette().filter(x => !(x.date === '2026-11-10' && x.quart === '2')); const tt = sansNbsp(texte(A.rendre({ type: 'mois', resultat: run({ quarts: q }) })));
    assert.ok(tt.includes('Comparaison indisponible') && tt.includes('quart manquant') && tt.includes('22 160 €'));
  });
  t('carburant écarté du total : la phrase dit lequel et pourquoi', () => {
    const q = O.quartsRecette(); q.find(x => x.date === '2026-12-10' && x.quart === '1').litrage_sp95 = null;
    const tt = sansNbsp(texte(A.rendre({ type: 'mois', resultat: run({ quarts: q }) }))); assert.ok(tt.includes('SP95 : 1 jour incomplet (1 litrage non renseigné), écarté du total'), tt.slice(tt.indexOf('SP95 :'), tt.indexOf('SP95 :') + 90));
  });
  t('chargement et erreur : états dédiés, jamais de marge', () => {
    assert.ok(A.rendre({ type: 'mois', chargement: true }).includes('data-etat="chargement"')); const e = A.rendre({ type: 'mois', erreur: 'lecture impossible' }); assert.ok(e.includes('data-etat="erreur"') && !e.includes('marge-gros'));
  });
  t('mois de référence plus court : « portion plafonnée » dite avec les dates réelles', () => {
    const r = run({ aujourdhui: '2026-03-31' }); const h = sansNbsp(texte(A.rendre({ type: 'mois', resultat: { ...r } })));
    assert.ok(h.includes('Référence plafonnée : du 1er au 28 févr. 2026'));
  });
  return L;
}
function executer(a, n) { const e = []; cas(a, n).forEach(([nom, f]) => { try { f(); } catch (x) { e.push(nom + ' : ' + String(x.message).split('\n')[0].slice(0, 160)); } }); return e; }

const e0 = executer();
assert.deepStrictEqual(e0, [], e0.join('\n'));
cas().forEach(([nom]) => console.log('OK ' + nom));

const MUT_AFF = [
  ['mention « estimée » retirée', "return ' <span class=\"marge-mention\" data-etat=\"estime\">' + (genre === 'm' ? 'estimé' : 'estimée') + '</span>';", "return '';"],
  ['« estimé » pour un chiffre féminin', "(genre === 'm' ? 'estimé' : 'estimée')", "'estimé'"],
  ['signe + supprimé', "return (n < 0 ? MOINS : '+') + F().nombre", "return (n < 0 ? MOINS : '') + F().nombre"],
  ['zéro écrit avec un signe', "if (n === 0) return '0\\u00a0\\u20ac'; return (n < 0", "return (n < 0 ? MOINS : '+') + F().nombre(Math.abs(n), 0) + '\\u00a0\\u20ac'; return (n < 0"],
  ['aria-describedby retiré de l\'aide', ' aria-describedby="marge-bulle-\' + cle + \'">\' + libelle', '>\' + libelle'],
  ['rôle tooltip retiré', 'role="tooltip" id="marge-bulle-', 'id="marge-bulle-'],
  ['part confirmée non écrite', "(E.totalEstime ? '<div class=\"marge-ligne marge-couverture\">' + esc(couv) + '</div>' : '')", "''"],
  ['écart d\'arrondi non écrit', "if (eM) parts.push('<li>' + esc('Marge : ' + eM) + '</li>');", ""],
  ['total = somme des lignes arrondies', "'\">' + eurosTexte(A.margePer) + mention(E.totalEstime, 'f') + '</div>'", "'\">' + F().nombre(r.dansTotal.reduce((somme, c) => somme + eurosEntiers(A.parCarburant[c].per.marge), 0), 0) + '\\u00a0\\u20ac' + mention(E.totalEstime, 'f') + '</div>'"],
  ['comparaison indisponible masquée', "'<div class=\"marge-gros marge-nul\" data-etat=\"indisponible\">Comparaison indisponible</div>'", "''"],
  ['marge indisponible remplacée par un zéro', "return html + '<div class=\"controle-vide marge-etat\" data-etat=\"indisponible\">Marge indisponible</div>", "return html + '<div class=\"marge-gros\">0 €</div>"],
  ['mot interdit réintroduit', ">Marge brute sur les ventes</h3>", ">Bénéfice brut sur les ventes</h3>"],
  ['écart à 14 ct/L présenté comme un seuil', "' par rapport à 14\\u00a0ct/L'", "' sous le seuil de rentabilité de 14\\u00a0ct/L'"],
  ['prix retrouvé non proposé', "mois.forEach(m => { const p = r.retrouves[m];", "[].forEach(m => { const p = r.retrouves[m];"],
  ['référence plafonnée non dite', "if (f.plafonnee) html +=", "if (false) html +="],
  ['phrase de l\'aide estimée retirée', "if (r.analyse.etats.totalEstime || r.analyse.etats.variationEstimee) html +=", "if (false) html +="],
];
const surv = [];
MUT_AFF.forEach(([nom, avant, apres]) => {
  const n = O.SRC.affichage.split(avant).length - 1;
  assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  let tue; try { tue = executer(O.SRC.affichage.replace(avant, apres)).length > 0; } catch (err) { tue = true; }
  if (!tue) surv.push(nom);
});
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + cas().length + ' épreuves, ' + MUT_AFF.length + ' mutants tués');
