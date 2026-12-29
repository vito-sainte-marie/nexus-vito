// VERIFY-COHERENCE-DETAIL-CARTES : épreuves du lot de code (fiche docs/conception/verify-coherence-detail-cartes-fiche.md, section 7).
// Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. Aucune base, aucun réseau, aucune horloge :
// dates en chaînes fixes, rien ne dépend de origin/production ni de l'heure d'exécution.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const SRC = lire('nexus-verify-moteur.js');
const PAGE = lire('NEXUS-Verify-v1.html');
const MAQUETTE = lire('docs/conception/maquettes/verify-coherence-detail-cartes-2026-12-29.html');
let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };
function charger(src) { const ctx = { console: { log() {}, error() {}, warn() {} } }; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.NexusVerifyMoteur; }
function muter(src, de, vers) { const n = src.split(de).length - 1; if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70)); return src.replace(de, () => vers); }
function suite(corps) {
  const echecs = [];
  const t = (nom, fn) => { try { fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  corps(t); return echecs;
}
function exigerRouge(nom, echecs) { assert.ok(echecs.length > 0, 'MUTANT SURVIVANT : ' + nom); nbMutants++; ok('mutant tué : ' + nom + ' (' + echecs.length + ' rouge)'); }

const tarifs = (d) => ({ go: { prixVente: 1.7, dateEffet: d[0] }, sp95: { prixVente: 1.95, dateEffet: d[1] }, gnr: { prixVente: 1.35, dateEffet: d[2] } });
const MEME = ['2026-12-01', '2026-12-01', '2026-12-01'], DIFF = ['2026-12-01', '2026-12-05', '2026-11-01'];
// VERIFY-COHERENCE-PRIX-DU-MOIS : le prix vient de station_config.prix_carburants du mois (clés sp, go, gnr) ; maj_par porte un nom fictif qui ne doit jamais sortir.
const pm = (t) => ({ mois: '2026-12', sp: t.sp95.prixVente, go: t.go.prixVente, gnr: t.gnr.prixVente, maj_par: 'Employe Fictif', maj_le: '2026-12-18T09:00:00Z' });
// Entrées de la fiche, section 5.
const E_DEUX = { litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' };
const E_TROIS = { litres: { go: 1200, sp95: 1800, gnr: 600 }, montantPiste: 5800, prixMois: pm(tarifs(DIFF)), dateQuart: '2026-12-20' };
const E_UN = { litres: { go: 1200, sp95: 1800, gnr: 600 }, montantPiste: 4005, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' };
const E_COH = { litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 5550, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' };
const E_IMP = { litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005, prixMois: null, dateQuart: '2026-12-20' };
const noms = (html) => [...html.matchAll(/<span class="lit-nom">([^<]+)<\/span>/g)].map(m => m[1]);

// Le tri du moteur met en tête le carburant au litrage possible le plus proche du saisi : l'écart de litrage vaut écart / prix, donc le carburant le plus cher.
// Trois jeux de prix où le carburant le plus cher change : le moteur met tour à tour GO, SP95 puis GNR en tête (tous les litrages positifs).
function entreesOrdresDifferents() {
  const prix = (go, sp, gn) => ({ go: { prixVente: go, dateEffet: '2026-12-01' }, sp95: { prixVente: sp, dateEffet: '2026-12-01' }, gnr: { prixVente: gn, dateEffet: '2026-12-01' } });
  return [[prix(2.2, 1.7, 1.35), 5800], [prix(1.7, 1.95, 1.35), 5800], [prix(1.7, 1.5, 2.05), 7000]]
    .map(([t, m]) => ({ litres: { go: 1200, sp95: 1800, gnr: 600 }, montantPiste: m, prixMois: pm(t), dateQuart: '2026-12-20' }));
}

function suiteCartes(M, pageSrc, maquette) {
  return suite((t) => {
    const trois = M.controlerCoherenceLitrageMontant(E_TROIS);
    const deux = M.controlerCoherenceLitrageMontant(E_DEUX);
    const un = M.controlerCoherenceLitrageMontant(E_UN);
    // ----- les trois cartes : textes du moteur, cas confirmé par le gérant (5 800 €) -----
    t('1 cas du gérant : attendu 6 360,00 €, saisi 5 800,00 €, écart −560,00 € (−9,7 %), seuil 290,00 €', () => {
      assert.strictEqual(trois.etat, 'alerte');
      const c = trois.cartes;
      assert.strictEqual(c.attendu, '6 360,00 €'); assert.strictEqual(c.saisi, '5 800,00 €');
      assert.strictEqual(c.ecart, '\u2212560,00 €'); assert.strictEqual(c.ecartPourcent, '(\u22129,7 %)');
      assert.strictEqual(c.seuil, 'Alerte au-delà de 290,00 € (5 % du montant saisi, 100 € au minimum).');
    });
    t('1b attendu et saisi ne sont pas permutés (deux carburants : 5 550,00 / 4 005,00)', () => {
      assert.strictEqual(deux.cartes.attendu, '5 550,00 €'); assert.strictEqual(deux.cartes.saisi, '4 005,00 €');
    });
    t('1c pourcentage calculé sur le montant saisi (1 545 / 4 005 = 38,6 %, pas 27,8 % de l\'attendu)', () => assert.strictEqual(deux.cartes.ecartPourcent, '(\u221238,6 %)'));
    t('1d écart positif : signe plus', () => {
      const p = M.controlerCoherenceLitrageMontant({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' });
      assert.strictEqual(p.cartes.ecart, '+330,00 €'); assert.strictEqual(p.cartes.ecartPourcent, '(+66,0 %)');
    });
    t('1e plancher de 100 € : la phrase du seuil le dit', () => {
      const p = M.controlerCoherenceLitrageMontant({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 280, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' });
      assert.strictEqual(p.etat, 'alerte'); assert.strictEqual(p.cartes.seuil, 'Alerte au-delà de 100,00 € (5 % du montant saisi, 100 € au minimum).');
    });
    // ----- litrages possibles : valeurs du gérant, un seul, ordre -----
    t('2 trois litrages positifs : Gasoil ≈ 871 L, SP95 ≈ 1 513 L, GNR ≈ 185 L', () => {
      const par = Object.fromEntries(trois.cartes.litrages.map(x => [x.cle, x]));
      assert.strictEqual(par.go.indicatif, '871 L'); assert.strictEqual(par.sp95.indicatif, '1 513 L'); assert.strictEqual(par.gnr.indicatif, '185 L');
      assert.strictEqual(par.go.saisi, '1 200 L'); assert.strictEqual(trois.cartes.litrages.length, 3);
    });
    t('2b un seul litrage possible (4 005 € saisis, trois carburants) : SP95 ≈ 592 L seul', () => {
      assert.strictEqual(un.cartes.litrages.length, 1); assert.strictEqual(un.cartes.litrages[0].nom, 'SP95'); assert.strictEqual(un.cartes.litrages[0].indicatif, '592 L');
      assert.strictEqual(JSON.stringify(noms(M.rendreBlocCoherenceHtml(un, 'd'))), '["SP95"]');
    });
    t('2c rendu : une ligne par carburant, avec « saisi … » à droite', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'd');
      assert.ok(h.includes('<span class="lit-val">\u2248 871 L</span><span class="lit-saisi">saisi 1 200 L</span>'), h);
      assert.strictEqual((h.match(/class="lit-ligne"/g) || []).length, 3);
    });
    t('3 ORDRE NEUTRE : Gasoil, SP95, GNR pour le cas du gérant, alors que le moteur met SP95 en tête', () => {
      assert.strictEqual(trois.cartes.litrages[0].cle, 'sp95', 'ordre du moteur : proximité (gelé)');
      assert.strictEqual(JSON.stringify(noms(M.rendreBlocCoherenceHtml(trois, 'd'))), '["Gasoil","SP95","GNR"]');
    });
    t('3b ORDRE NEUTRE : trois entrées où le moteur met trois carburants différents en tête, la vue donne toujours Gasoil, SP95, GNR', () => {
      const es = entreesOrdresDifferents();
      assert.strictEqual(JSON.stringify(es.map(e => M.controlerCoherenceLitrageMontant(e)).map(r => r.cartes.litrages.length)), '[3,3,3]');
      assert.strictEqual(JSON.stringify(es.map(e => M.controlerCoherenceLitrageMontant(e).cartes.litrages[0].cle)), '["go","sp95","gnr"]', 'le moteur doit mettre trois carburants différents en tête');
      es.forEach(e => assert.strictEqual(JSON.stringify(noms(M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(e), 'd'))), '["Gasoil","SP95","GNR"]'));
    });
    t('3c GELÉ : le tri du moteur par proximité du litrage saisi est inchangé (ordre de cartes.litrages)', () => {
      const es = entreesOrdresDifferents();
      es.concat([E_TROIS]).forEach(e => {
        const r = M.controlerCoherenceLitrageMontant(e);
        const distances = r.cartes.litrages.map(x => Math.abs(Number(x.indicatif.replace(/[^\d]/g, '')) - Number(x.saisi.replace(/[^\d]/g, ''))));
        assert.strictEqual(JSON.stringify(distances), JSON.stringify(distances.slice().sort((a, b) => a - b)), 'tri du moteur modifié : ' + distances.join(','));
      });
      assert.strictEqual(JSON.stringify(es.map(e => M.controlerCoherenceLitrageMontant(e).cartes.litrages[0].cle).sort()), '["gnr","go","sp95"]');
    });
    t('3d titre « Litrages possibles » et consigne exacte', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'd');
      assert.ok(h.includes('<p class="coh-lib">Litrages possibles</p>')); assert.ok(h.includes('Un seul carburant à la fois. Vérifiez le ticket pupitre.'));
      assert.ok(!/probable/i.test(h) && !/indicatif/i.test(h));
    });
    // ----- tarifs en pied de carte -----
    t('4 pied : « Prix du mois de décembre, enregistrés le 18/12 : GO 1,700 €/L · SP95 1,950 €/L »', () => {
      const h = M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(E_DEUX), 'd');
      assert.ok(h.includes('<p class="coh-prix">Prix du mois de décembre, enregistrés le 18/12 : GO 1,700 €/L \u00b7 SP95 1,950 €/L</p>'), h);
      assert.ok(!/Tarifs en vigueur|Employe|Fictif/.test(h), h);
    });
    t('4b une seule ligne de prix, quelles que soient les dates anciennes des tarifs d\'achat', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'd');
      assert.strictEqual((h.match(/class="coh-prix"/g) || []).length, 1); assert.ok(!/<li>/.test(h), h);
    });
    t('4c abréviation GO dans les tarifs, « Gasoil » en toutes lettres dans les litrages', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'd');
      assert.ok(!/Gasoil 1,700/.test(h)); assert.ok(h.includes('<span class="lit-nom">Gasoil</span>'));
      assert.strictEqual(JSON.stringify(M.CARBURANTS_COHERENCE.map(c => c.court)), '["GO","SP95","GNR"]');
    });
    // ----- rendu : cartes, ⓘ, accessibilité -----
    t('5 cartes dans l\'ordre Attendu, Saisi, Écart ; seuil masqué par défaut', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'dx');
      const i1 = h.indexOf('>Attendu<'), i2 = h.indexOf('>Saisi<'), i3 = h.indexOf('>Écart<');
      assert.ok(i1 > 0 && i2 > i1 && i3 > i2, h);
      assert.ok(h.includes('<p class="coh-seuil" id="dx-seuil" hidden>Alerte au-delà de 290,00 €'), h);
      assert.ok(h.includes('<div class="coh-detail" id="dx" hidden>'));
    });
    t('5b ⓘ : vrai bouton, aria-expanded faux, aria-controls vers la phrase du seuil, nom accessible', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'dx');
      assert.ok(/<button type="button" class="coh-info" data-coh-info aria-expanded="false" aria-controls="dx-seuil" aria-label="Pourquoi cette alerte : voir le seuil">/.test(h), h);
    });
    t('5c le bloc replié est inchangé : titre, phrase, consigne, lien « Voir le détail du calcul »', () => {
      const h = M.rendreBlocCoherenceHtml(trois, 'dx');
      assert.ok(h.startsWith('<p class="coh-titre">Montant et litrages à vérifier</p>'));
      assert.ok(h.includes('<p class="coh-consigne">Vous pouvez enregistrer et valider quand même.</p>'));
      assert.ok(h.includes('data-coh-lien aria-expanded="false" aria-controls="dx">Voir le détail du calcul</button>'));
    });
    t('5d l\'écart sans pourcentage (montant saisi à 0) n\'affiche pas de parenthèse vide', () => {
      const z = M.controlerCoherenceLitrageMontant({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 0, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' });
      assert.strictEqual(z.etat, 'alerte'); assert.strictEqual(z.cartes.ecartPourcent, null); assert.ok(!M.rendreBlocCoherenceHtml(z, 'd').includes('coh-pct'));
    });
    t('5e échappement : aucun texte du moteur n\'entre en HTML brut', () => {
      const r = JSON.parse(JSON.stringify(trois)); r.cartes.litrages[0].nom = '<b>x</b>'; r.cartes.tarifs[0].court = '<i>';
      const h = M.rendreBlocCoherenceHtml(r, 'd'); assert.ok(!h.includes('<b>x') && !h.includes('<i>'));
    });
    // ----- ⓘ : bascule et Échap (faux DOM) -----
    const fauxDom = () => {
      const cible = { attrs: { hidden: '' }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } };
      const doc = { getElementById: (id) => (id === 'dx-seuil' ? cible : null) };
      const bouton = { ownerDocument: doc, attrs: { 'aria-expanded': 'false', 'aria-controls': 'dx-seuil' }, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; } };
      doc.querySelectorAll = () => [bouton];
      return { cible, bouton, doc };
    };
    t('6 ⓘ : ouvre puis referme la phrase du seuil', () => {
      const { cible, bouton } = fauxDom();
      assert.strictEqual(M.basculerSeuilCoherence(bouton), true);
      assert.strictEqual(bouton.attrs['aria-expanded'], 'true'); assert.ok(!('hidden' in cible.attrs));
      assert.strictEqual(M.basculerSeuilCoherence(bouton), false);
      assert.strictEqual(bouton.attrs['aria-expanded'], 'false'); assert.ok('hidden' in cible.attrs);
    });
    t('6b Échap referme la phrase ouverte', () => {
      const { cible, bouton, doc } = fauxDom();
      M.basculerSeuilCoherence(bouton);
      assert.strictEqual(M.fermerSeuilsCoherence(doc), 1);
      assert.strictEqual(bouton.attrs['aria-expanded'], 'false'); assert.ok('hidden' in cible.attrs);
    });
    t('6c la page branche le bouton ⓘ et la touche Échap', () => {
      assert.ok(/closest\('\[data-coh-info\]'\)/.test(pageSrc) && /basculerSeuilCoherence\(info\)/.test(pageSrc));
      assert.ok(/e\.key !== 'Escape'/.test(pageSrc) && /fermerSeuilsCoherence\(document\)/.test(pageSrc));
    });
    // ----- la maquette versionnée = la sortie du moteur (aucune valeur écrite à la main) -----
    t('7 la maquette contient exactement les textes que le moteur rend pour les entrées de la fiche', () => {
      [E_DEUX, E_TROIS].forEach(e => {
        const r = M.controlerCoherenceLitrageMontant(e), c = r.cartes;
        [r.titre, r.phrase, c.attendu, c.saisi, c.ecart, c.ecartPourcent, c.seuil].forEach(x => assert.ok(maquette.includes(x.replace(/&/g, '&amp;')), 'absent de la maquette : ' + x));
        c.litrages.forEach(x => { assert.ok(maquette.includes('\u2248 ' + x.indicatif) && maquette.includes('saisi ' + x.saisi), 'litrage absent : ' + x.nom + ' ' + x.indicatif); });
        c.tarifs.forEach(x => assert.ok(maquette.includes(x.court + ' ' + x.prix), 'tarif absent : ' + x.court));
      });
      assert.ok(maquette.includes(M.controlerCoherenceLitrageMontant(E_COH).texte)); assert.ok(maquette.includes(M.controlerCoherenceLitrageMontant(E_IMP).texte));
    });
    t('7b CSS : les cartes passent à la ligne au lieu de déborder (plus étroit que 390 px, ou montant à six chiffres)', () => {
      assert.ok(/\.coherence \.coh-cartes\{display:flex; flex-wrap:wrap;/.test(pageSrc), 'flex-wrap');
      assert.ok(/\.coherence \.coh-cartes \.coh-carte\{flex:1 1 84px; min-width:max-content;\}/.test(pageSrc), 'min-width:max-content');
    });
    t('8 CSS : le détail en cartes est stylé avec les jetons --t-* seulement (pas de couleur en dur dans les règles .coherence)', () => {
      const regles = pageSrc.split('\n').filter(l => /^\s*\.coherence\b/.test(l));
      assert.ok(regles.length > 20 && regles.some(l => l.includes('.coh-carte-ecart')), 'règles des cartes absentes');
      regles.forEach(l => assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(l), 'couleur en dur : ' + l.trim().slice(0, 80)));
    });
  });
}

(async () => {
  const E0 = suiteCartes(charger(SRC), PAGE, MAQUETTE);
  assert.deepStrictEqual(E0, [], 'cartes :\n' + E0.join('\n'));
  ok('cartes : toutes les épreuves passent (cas du gérant, un seul litrage, ordre neutre, tri du moteur gelé, tarifs, ⓘ, Échap, maquette)');

  const MUTANTS = [
    ['attendu affiche le saisi (1)', SRC, 'attendu: eurosDepuisCentimes(attenduCts),', 'attendu: eurosDepuisCentimes(saisiCts),'],
    ['saisi affiche l\'attendu (1b)', SRC, 'saisi: eurosDepuisCentimes(saisiCts),', 'saisi: eurosDepuisCentimes(attenduCts),'],
    ['signe de l\'écart inversé (1, 1d)', SRC, "const signe = ecartCts < 0 ? '\\u2212' : '+';", "const signe = ecartCts < 0 ? '+' : '\\u2212';"],
    ['pourcentage calculé sur l\'attendu (1c)', SRC, "const pct = saisiCts > 0 ? formaterNombreFR(absCts * 100 / saisiCts, 1) + ' %' : null;", "const pct = attenduCts > 0 ? formaterNombreFR(absCts * 100 / attenduCts, 1) + ' %' : null;"],
    ['seuil codé en dur dans les cartes (1, 1e)', SRC, 'seuil: `Alerte au-delà de ${eurosDepuisCentimes(seuilCts)}', 'seuil: `Alerte au-delà de 200,25 €'],
    ['plancher oublié dans la phrase du seuil (1e)', SRC, '${formaterNombreFR(seuilEur, 0)} € au minimum).`', 'au minimum).`'],
    ['litrage négatif affiché (2b)', SRC, '.filter(x => x.indicatif >= 0)\n      .sort(', '.filter(x => true)\n      .sort('],
    ['GNR jamais listé (2)', SRC, 'indicatifs = concernes.map(c => {', 'indicatifs = concernes.filter(c => c.cle !== \'gnr\').map(c => {'],
    ['ORDRE : la vue suit le tri du moteur (3, 3b)', SRC, 'ordreCatalogueCoherence(c.litrages).map(', '(c.litrages).map('],
    ['ORDRE : la vue trie par litrage croissant (3, 3b)', SRC, 'return (lignes || []).slice().sort((x, y) => rang(x.cle) - rang(y.cle));', 'return (lignes || []).slice().sort((x, y) => Number(x.indicatif.replace(/[^\\d]/g, \'\')) - Number(y.indicatif.replace(/[^\\d]/g, \'\')));'],
    ['TRI DU MOTEUR retiré (3c)', SRC, "    }).filter(x => x.indicatif >= 0)\n      .sort((a, b) => Math.abs(a.indicatif - a.saisi) - Math.abs(b.indicatif - b.saisi));", '    }).filter(x => x.indicatif >= 0);'],
    ['TRI DU MOTEUR remplacé par l\'ordre du catalogue (3c)', SRC, 'Math.abs(a.indicatif - a.saisi) - Math.abs(b.indicatif - b.saisi));', '0);'],
    ['TRI DU MOTEUR inversé (3c)', SRC, 'Math.abs(a.indicatif - a.saisi) - Math.abs(b.indicatif - b.saisi));', 'Math.abs(b.indicatif - b.saisi) - Math.abs(a.indicatif - a.saisi));'],
    ['consigne supprimée (3d)', SRC, '<p class="coh-indic">Un seul carburant à la fois. Vérifiez le ticket pupitre.</p>', ''],
    ['« le plus probable » réintroduit (3d)', SRC, '<p class="coh-lib">Litrages possibles</p>', '<p class="coh-lib">Litrage le plus probable</p>'],
    ['« Prix du mois » remplacé par « Tarifs en vigueur » (4)', SRC, "const tete = 'Prix du mois'", "const tete = 'Tarifs en vigueur'"],
    ['« Gasoil » en toutes lettres dans les tarifs (4c)', SRC, 'h(t.court + \' \' + t.prix)).join', 'h(t.nom + \' \' + t.prix)).join'],
    ['cartes dans un autre ordre (5)', SRC, '<span class="coh-lib">Attendu</span></div><span class="coh-nb">${h(c.attendu)}</span></div>`\n      + `<div class="coh-carte"><div class="coh-ligne-lib"><span class="coh-lib">Saisi</span>', '<span class="coh-lib">Saisi</span></div><span class="coh-nb">${h(c.attendu)}</span></div>`\n      + `<div class="coh-carte"><div class="coh-ligne-lib"><span class="coh-lib">Attendu</span>'],
    ['seuil visible par défaut (5)', SRC, '-seuil" hidden>', '-seuil">'],
    ['aria-controls du ⓘ retiré (5b)', SRC, ' aria-controls="${id}-seuil"', ''],
    ['aria-expanded du ⓘ ouvert par défaut (5b)', SRC, 'data-coh-info aria-expanded="false"', 'data-coh-info aria-expanded="true"'],
    ['nom accessible du ⓘ retiré (5b)', SRC, ' aria-label="Pourquoi cette alerte : voir le seuil"', ''],
    ['pourcentage vide rendu entre parenthèses (5d)', SRC, "ecartPourcent: pct ? '(' + signe + pct + ')' : null,", "ecartPourcent: '(' + signe + (pct || '') + ')',"],
    ['échappement retiré sur les litrages (5e)', SRC, '<span class="lit-nom">${h(x.nom)}</span>', '<span class="lit-nom">${x.nom}</span>'],
    ['ⓘ sans effet (6)', SRC, "bouton.setAttribute('aria-expanded', ouvre ? 'true' : 'false');\n    if (ouvre) cible.removeAttribute('hidden'); else cible.setAttribute('hidden', '');\n    return ouvre;\n  }\n\n  /** fermerSeuilsCoherence", "return ouvre;\n  }\n\n  /** fermerSeuilsCoherence"],
    ['Échap sans effet (6b)', SRC, "if (b.getAttribute('aria-expanded') === 'true') { basculerSeuilCoherence(b, true); n++; }", ''],
  ];
  for (const [nom, src, de, vers] of MUTANTS) exigerRouge('moteur : ' + nom, suiteCartes(charger(muter(src, de, vers)), PAGE, MAQUETTE));
  // page et maquette
  exigerRouge('page : Échap non branché (6c)', suiteCartes(charger(SRC), muter(PAGE, "e.key !== 'Escape'", "e.key !== 'Enter'"), MAQUETTE));
  exigerRouge('page : bouton ⓘ non branché (6c)', suiteCartes(charger(SRC), muter(PAGE, "basculerSeuilCoherence(info)", "void 0"), MAQUETTE));
  exigerRouge('page : couleur en dur dans les règles des cartes (8)', suiteCartes(charger(SRC), muter(PAGE, '.coherence .coh-nb-ecart{color:var(--t-amber);}', '.coherence .coh-nb-ecart{color:#F5A623;}'), MAQUETTE));
  exigerRouge('page : les cartes ne passent plus à la ligne (7b)', suiteCartes(charger(SRC), muter(PAGE, '.coherence .coh-cartes{display:flex; flex-wrap:wrap;', '.coherence .coh-cartes{display:flex; flex-wrap:nowrap;'), MAQUETTE));
  exigerRouge('page : les cartes peuvent rétrécir sous leur contenu (7b)', suiteCartes(charger(SRC), muter(PAGE, 'flex:1 1 84px; min-width:max-content;', 'flex:1 1 84px; min-width:0;'), MAQUETTE));
  exigerRouge('maquette : une valeur modifiée à la main (7)', suiteCartes(charger(SRC), PAGE, muter(MAQUETTE, '1 513 L', '1 531 L')));
  exigerRouge('maquette : le litrage de la carte du gérant retiré (7)', suiteCartes(charger(SRC), PAGE, muter(MAQUETTE, '290,00 €', '295,00 €')));

  // ?v= du moteur : une seule version sur toutes les pages qui le chargent, différente de celle d'avant le lot (le build peut réécrire la valeur : on ne la fige pas)
  const pages = fs.readdirSync(DIR).filter(f => /^NEXUS-.*\.html$/.test(f)).filter(f => /nexus-verify-moteur\.js/.test(lire(f)));
  const versions = new Set(); pages.forEach(f => { const m = /nexus-verify-moteur\.js\?v=([^"]+)"/.exec(lire(f)); if (m) versions.add(m[1]); });
  assert.strictEqual(versions.size, 1, 'versions du moteur Verify : ' + [...versions].join(', '));
  assert.notStrictEqual([...versions][0], '20261229-coh', '?v= non bumpé depuis #762');
  ok('?v= du moteur Verify unique sur ' + pages.length + ' pages et différent de celui d\'avant le lot');

  console.log(`\nVERIFY-COHERENCE-DETAIL-CARTES : ${nbOk} épreuves, ${nbMutants} mutants tués.`);
})().catch(e => { console.error(e); process.exit(1); });
