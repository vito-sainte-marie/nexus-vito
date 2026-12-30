// VERIFY-COHERENCE-PRIX-DU-MOIS (lot correctif) : le prix de la cohérence est le prix du mois de station_config.prix_carburants, plus le tarif d'achat.
// Les épreuves de la lecture des tarifs (nexus-verify-tarifs-donnees.js, supprimé) sont retirées ; celles du moteur, du rendu et de la page sont adaptées.
// VERIFY-COHERENCE-LITRAGE-MONTANT : épreuves du lot de code (fiche docs/conception/verify-coherence-litrage-montant-fiche.md, section 7).
// Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. Aucune base, aucun réseau, aucune horloge :
// les dates sont des chaînes fixes ; rien ne dépend de origin/production ni de l'heure d'exécution.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const SRC_MOTEUR = lire('nexus-verify-moteur.js');
const PAGE = lire('NEXUS-Verify-v1.html');

let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };

function charger(src, extra) {
  const ctx = Object.assign({ console: { log() {}, error() {}, warn() {} } }, extra || {});
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}
function muter(src, de, vers) {
  const n = src.split(de).length - 1;
  if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70));
  return src.replace(de, () => vers);
}
// Exécute une suite de vérifications ; rend la liste des échecs.
function suite(corps) {
  const echecs = [];
  const t = (nom, fn) => { try { fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  corps(t);
  return echecs;
}
function exigerRouge(nom, echecs) { assert.ok(echecs.length > 0, 'MUTANT SURVIVANT : ' + nom); nbMutants++; ok('mutant tué : ' + nom + ' (' + echecs.length + ' rouge)'); }

// ---------- jeu de tarifs fictif (Station A) ----------
const T = {
  go: { prixVente: 1.7, dateEffet: '2026-12-01', sourceType: 'saisie_manager' },
  sp95: { prixVente: 1.95, dateEffet: '2026-12-01', sourceType: 'saisie_manager' },
  gnr: { prixVente: 1.35, dateEffet: '2026-11-15', sourceType: 'saisie_manager' },
};
const T2 = { go: T.go, sp95: { prixVente: 2, dateEffet: '2026-12-01' }, gnr: T.gnr };
const Q = '2026-12-28';
// Le moteur reçoit le prix du mois tel que station_config le porte : { mois, sp, go, gnr, maj_par, maj_le }. `tarifs` ne sert qu'à écrire les jeux de prix ci-dessous ;
// un carburant sans prix (null, ou prixVente absent) n'a pas de clé. maj_par porte un nom fictif qui ne doit sortir nulle part.
const NOM_FICTIF = 'Employe Fictif';
const MAJ_LE = '2026-12-18T09:00:00Z';
const pmDe = (tarifs, mois) => { const o = { mois: mois || '2026-12', maj_par: NOM_FICTIF, maj_le: MAJ_LE }; [['go', 'go'], ['sp', 'sp95'], ['gnr', 'gnr']].forEach(([k, c]) => { if (tarifs && tarifs[c] && tarifs[c].prixVente != null) o[k] = tarifs[c].prixVente; }); return o; };
const base = (o) => { const e = Object.assign({ litres: { go: 0, sp95: 0, gnr: 0 }, montantPiste: null, tarifs: T, dateQuart: Q }, o); if (e.prixMois === undefined) e.prixMois = e.tarifs === null ? null : pmDe(e.tarifs); delete e.tarifs; return e; };

// ============ A. Le moteur : seuils, signe, tarifs, GNR, litrage indicatif, textes ============
const texteCartes = (r) => { const c = r.cartes; return [c.attendu, c.saisi, c.ecart, c.ecartPourcent, c.seuil].concat(c.litrages.map(x => `${x.nom} ${x.indicatif} ${x.saisi}`), c.tarifs.map(x => `${x.nom} ${x.prix} ${x.dateEffet}`)).join(' | '); };
function suiteMoteur(M) {
  const C = (o) => M.controlerCoherenceLitrageMontant(base(o));
  return suite((t) => {
    // Tous les cas de seuil : SP95 à 2,000 €/L (T2), donc litres = attendu / 2. Le montant saisi fixe le seuil (5 %, 100 € au minimum).
    const sp = (saisi, attendu) => M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: attendu / 2, gnr: 0 }, montantPiste: saisi, tarifs: T2 }));
    // Côté pourcentage : montant saisi 10 000,00 €, seuil 500,00 €.
    t('1 écart de 500,00 : pas d\'alerte', () => assert.strictEqual(sp(10000, 9500).etat, 'coherent'));
    t('2 écart de 500,01 : alerte', () => assert.strictEqual(sp(10000, 9499.99).etat, 'alerte'));
    // Côté euros : montant saisi 1 000,00 € (5 % = 50,00 €), seuil 100,00 €.
    t('3a écart de 100,00 : pas d\'alerte', () => assert.strictEqual(sp(1000, 900).etat, 'coherent'));
    t('3b écart de 100,01 : alerte', () => assert.strictEqual(sp(1000, 899.99).etat, 'alerte'));
    t('3c écart de 60,00 : pas d\'alerte (5 % = 50 < 60 < 100)', () => assert.strictEqual(sp(1000, 940).etat, 'coherent'));
    // Pivot : montant saisi 2 000,00 € (5 % = 100,00 €).
    t('4a pivot : écart de 100,00 sans alerte', () => assert.strictEqual(sp(2000, 1900).etat, 'coherent'));
    t('4b pivot : écart de 100,01 avec alerte', () => assert.strictEqual(sp(2000, 1899.99).etat, 'alerte'));
    t('4c plancher en euros : écart de 90 sans alerte', () => assert.strictEqual(sp(2000, 1910).etat, 'coherent'));
    t('4d au-dessus du pivot, le pourcentage gagne : écart de 150 sur 2 500 (5 % = 125)', () => assert.strictEqual(sp(2500, 2350).etat, 'alerte'));
    // Signe : mêmes valeurs absolues, même verdict, texte différent.
    t('5a écarts de 100,00 des deux signes : pas d\'alerte', () => { assert.strictEqual(sp(1000, 1100).etat, 'coherent'); assert.strictEqual(sp(1000, 900).etat, 'coherent'); });
    t('5b montant inférieur de 100,01 : alerte, texte inférieur', () => { const x = sp(1000, 1100.01); assert.strictEqual(x.etat, 'alerte'); assert.ok(/inférieur de 100,01 €/.test(x.phrase), x.phrase); });
    t('5c montant supérieur de 100,01 : alerte, texte supérieur', () => { const x = sp(1000, 899.99); assert.strictEqual(x.etat, 'alerte'); assert.ok(/supérieur de 100,01 €/.test(x.phrase), x.phrase); });
    // Prix du mois absent ou inutilisable : message unique, aucun repli
    const IMP = 'Comparaison impossible : les prix du mois ne sont pas enregistrés. Vous pouvez enregistrer.';
    const sans = M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: T.go, sp95: null, gnr: T.gnr } }));
    t('6 prix SP95 du mois absent : comparaison impossible, aucun montant attendu', () => {
      assert.strictEqual(sans.etat, 'impossible'); assert.strictEqual(sans.montantAttenduCts, undefined); assert.strictEqual(sans.texte, IMP);
    });
    t('6b prix du mois non enregistré du tout (null) : le même message', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: null }));
      assert.strictEqual(x.etat, 'impossible'); assert.strictEqual(x.texte, IMP);
    });
    t('7 prix du mois à zéro, négatif ou illisible : impossible, jamais de repli', () => {
      [0, -1, 'abc', ''].forEach(v => {
        const pmx = pmDe(T); pmx.sp = v;
        const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: 100, gnr: 0 }, montantPiste: 195, prixMois: pmx }));
        assert.strictEqual(x.etat, 'impossible', 'valeur ' + JSON.stringify(v)); assert.strictEqual(x.texte, IMP);
      });
    });
    t('7b prix d\'un AUTRE mois : impossible, texte « plus disponible » (novembre pour un quart de décembre, décembre pour un quart de novembre)', () => {
      const nov = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: pmDe(T, '2026-11') }));
      assert.strictEqual(nov.etat, 'impossible'); assert.ok(/n'est plus disponible dans NEXUS/.test(nov.texte) && nov.texte !== IMP, nov.texte);
      const quartNov = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, dateQuart: '2026-11-30' }));
      assert.strictEqual(quartNov.etat, 'impossible'); assert.ok(/n'est plus disponible dans NEXUS/.test(quartNov.texte), quartNov.texte);
      const sansMois = pmDe(T); delete sansMois.mois;
      assert.strictEqual(M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: sansMois })).etat, 'impossible');
    });
    t('8 plusieurs carburants sans prix : le même message, une seule fois', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: null, sp95: null, gnr: T.gnr } }));
      assert.strictEqual(x.texte, IMP);
    });
    t('8b un carburant à zéro litre sans prix ne bloque pas (un seul carburant concerné)', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, tarifs: { go: T.go, sp95: null, gnr: null } }));
      assert.strictEqual(x.etat, 'coherent');
    });
    t('8c prix du mois présent : alerte et cohérent selon l\'écart', () => {
      assert.strictEqual(M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170 })).etat, 'coherent');
      assert.strictEqual(M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500 })).etat, 'alerte');
    });
    // Quart d'un mois passé : texte DISTINCT de « aucun prix du mois » (correctif Guardian 8202761425, point 1)
    const PASSE = "Comparaison impossible : le prix de ce mois n'est plus disponible dans NEXUS. Vous pouvez enregistrer.";
    t('9a quart du 31/12 saisi en janvier, prix de janvier chargés : « plus disponible », pas « pas enregistrés »', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: pmDe(T, '2027-01'), dateQuart: '2026-12-31', moisCourant: '2027-01' }));
      assert.strictEqual(x.etat, 'impossible'); assert.strictEqual(x.texte, PASSE); assert.notStrictEqual(x.texte, IMP);
    });
    t('9b même quart, aucun prix de janvier chargé (prixMois null) : « plus disponible » aussi, jamais « pas enregistrés »', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: null, dateQuart: '2026-12-31', moisCourant: '2027-01' }));
      assert.strictEqual(x.texte, PASSE);
    });
    t('9c quart du mois courant sans prix chargé : « pas enregistrés » (le cas inverse reste vrai)', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: null, dateQuart: '2026-12-28', moisCourant: '2026-12' }));
      assert.strictEqual(x.texte, IMP);
    });
    t('9d mois passé : aucun montant attendu, aucun repli, détail absent', () => {
      const x = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500, prixMois: pmDe(T, '2027-01'), dateQuart: '2026-12-31', moisCourant: '2027-01' }));
      assert.strictEqual(x.montantAttenduCts, undefined); assert.strictEqual(x.cartes, undefined);
      assert.strictEqual(M.rendreBlocCoherenceHtml(x, 'x'), '<p class="coh-ligne">Comparaison impossible : le prix de ce mois n&#39;est plus disponible dans NEXUS. Vous pouvez enregistrer.</p>');
    });
    t('8d EXEMPLE : tarif d\'août 1,500 (ignoré), prix du mois 1,600, 2 000 L, saisi 3 200,00 € : cohérent ; prix du mois absent : impossible', () => {
      const prixDuMois = { mois: '2026-12', go: 1.6, sp: 1.95, gnr: 1.35, maj_par: NOM_FICTIF, maj_le: MAJ_LE };
      const ok = M.controlerCoherenceLitrageMontant({ litres: { go: 2000, sp95: 0, gnr: 0 }, montantPiste: 3200, prixMois: prixDuMois, dateQuart: '2026-12-28' });
      assert.strictEqual(ok.etat, 'coherent'); assert.strictEqual(ok.texte, 'Montant et litrages cohérents.');
      const sansPrixMois = M.controlerCoherenceLitrageMontant({ litres: { go: 2000, sp95: 0, gnr: 0 }, montantPiste: 3200, prixMois: null, dateQuart: '2026-12-28' });
      assert.strictEqual(sansPrixMois.texte, IMP);
      // Le vieux prix de 1,500 aurait donné une alerte à tort : 3 000,00 attendu, +200,00 € (6,3 %).
      const vieux = M.controlerCoherenceLitrageMontant({ litres: { go: 2000, sp95: 0, gnr: 0 }, montantPiste: 3200, prixMois: { mois: '2026-12', go: 1.5, sp: 1.95, gnr: 1.35 }, dateQuart: '2026-12-28' });
      assert.strictEqual(vieux.etat, 'alerte'); assert.strictEqual(vieux.phrase, 'Le montant saisi est supérieur de 200,00 € (6,3 %) au montant attendu.');
    });
    t('8e chaque carburant lit SON prix : sp -> SP95, go -> GO, gnr -> GNR', () => {
      const pmx = { mois: '2026-12', go: 1, sp: 2, gnr: 3 };
      const r1 = M.controlerCoherenceLitrageMontant({ litres: { go: 1000, sp95: 0, gnr: 0 }, montantPiste: 0, prixMois: pmx, dateQuart: Q });
      const r2 = M.controlerCoherenceLitrageMontant({ litres: { go: 0, sp95: 1000, gnr: 0 }, montantPiste: 0, prixMois: pmx, dateQuart: Q });
      const r3 = M.controlerCoherenceLitrageMontant({ litres: { go: 0, sp95: 0, gnr: 1000 }, montantPiste: 0, prixMois: pmx, dateQuart: Q });
      assert.deepStrictEqual([r1.montantAttenduCts, r2.montantAttenduCts, r3.montantAttenduCts], [100000, 200000, 300000]);
    });
    // Pied du détail : mois en toutes lettres, date maj_le en JJ/MM, aucun nom de personne
    const alerte2 = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500 }));
    t('8f pied : « Prix du mois de décembre, enregistrés le 18/12 : GO 1,700 €/L », aucun nom de personne', () => {
      const h = M.rendreBlocCoherenceHtml(alerte2, 'x');
      assert.ok(h.includes('<p class="coh-prix">Prix du mois de décembre, enregistrés le 18/12 : GO 1,700 €/L</p>'), h);
      assert.ok(!/Tarifs en vigueur/.test(h)); assert.ok(!h.includes(NOM_FICTIF) && !JSON.stringify(alerte2).includes('Fictif'), 'nom de personne');
    });
    t('8g mois en toutes lettres : janvier, août avec élision, février, décembre', () => {
      const pied = (mois) => { const pmx = pmDe(T, mois); const r = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500, prixMois: pmx, dateQuart: mois + '-10' })); return M.rendreBlocCoherenceHtml(r, 'x'); };
      assert.ok(pied('2026-01').includes('Prix du mois de janvier, enregistrés'));
      assert.ok(pied('2026-08').includes('Prix du mois d&#39;août, enregistrés'), pied('2026-08'));
      assert.ok(pied('2026-02').includes('février') && pied('2026-12').includes('décembre'));
    });
    t('8h date maj_le dans le fuseau de la station : 23:30 UTC le 28 est le 29/12 à Paris ; sans fuseau, le jour UTC ; absente : pas de date', () => {
      const pmx = pmDe(T); pmx.maj_le = '2026-12-28T23:30:00Z';
      const ent = (extra) => Object.assign({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500, prixMois: pmx, dateQuart: Q }, extra || {});
      assert.ok(M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(ent({ fuseau: 'Europe/Paris' })), 'x').includes('enregistrés le 29/12'));
      assert.ok(M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(ent()), 'x').includes('enregistrés le 28/12'));
      const sd = pmDe(T); delete sd.maj_le;
      const h = M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(ent({ prixMois: sd })), 'x');
      assert.ok(h.includes('Prix du mois de décembre : GO 1,700 €/L') && !h.includes('enregistrés le'), h);
    });
    // GNR à 0
    const g0 = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, tarifs: { go: T.go, sp95: T.sp95, gnr: null } }));
    t('9 GNR à 0 L sans tarif GNR : la comparaison se fait', () => assert.strictEqual(g0.etat, 'coherent'));
    const g1 = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 300, tarifs: T }));
    t('10 GNR à 0 L avec un tarif GNR : 0 € dans le total, absent du détail', () => {
      assert.strictEqual(g1.etat, 'alerte'); assert.strictEqual(g1.montantAttenduCts, 17000);
      assert.ok(!texteCartes(g1).includes('GNR'), texteCartes(g1));
    });
    // Litrage non corrigé après correction du montant : montant corrigé pour GO 1 200 L et SP95 800 L, le litrage SP95 saisi reste à 1 800 L.
    const att = Math.round(1200 * 1.7 * 100) + Math.round(800 * 1.95 * 100);
    const lc = M.controlerCoherenceLitrageMontant(base({ litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: att / 100 }));
    t('11 litrage non corrigé : alerte, SP95 présent, 800 L à 1 L près (sans notion de tête : l\'ordre d\'affichage est celui du catalogue)', () => {
      assert.strictEqual(lc.etat, 'alerte');
      const x = lc.cartes.litrages.find(l => l.cle === 'sp95');
      assert.ok(x, JSON.stringify(lc.cartes.litrages));
      assert.ok(Math.abs(Number(x.indicatif.replace(/[^\d]/g, '')) - 800) <= 1, x.indicatif);
    });
    const neg3 = M.controlerCoherenceLitrageMontant(base({ litres: { go: 1000, sp95: 100, gnr: 0 }, montantPiste: 1000 }));
    t('12 un litrage indicatif négatif n\'est pas montré', () => {
      assert.strictEqual(neg3.etat, 'alerte');
      const l = neg3.cartes.litrages.map(x => x.nom + ' ' + x.indicatif).join(' ; ');
      assert.ok(/Gasoil/.test(l) && !/SP95/.test(l), l); assert.ok(!/-\d|\u2212/.test(l), l);
    });
    // Montant absent, litrages absents
    t('15 montant vide : non applicable', () => assert.strictEqual(C({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: null }).etat, 'non_applicable'));
    t('15b montant vide en texte : non applicable', () => assert.strictEqual(C({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: '' }).etat, 'non_applicable'));
    t('16 aucun litrage : non applicable', () => assert.strictEqual(C({ litres: { go: 0, sp95: 0, gnr: 0 }, montantPiste: 100 }).etat, 'non_applicable'));
    t('16b litrages absents (null) : non applicable', () => assert.strictEqual(C({ litres: { go: null, sp95: null, gnr: null }, montantPiste: 100 }).etat, 'non_applicable'));
    t('14b cohérent : une ligne neutre', () => assert.strictEqual(C({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170 }).texte, 'Montant et litrages cohérents.'));
    t('constantes par défaut 5 % et 100 €', () => { assert.strictEqual(M.SEUIL_COHERENCE_LITRAGE_POURCENT, 5); assert.strictEqual(M.SEUIL_COHERENCE_LITRAGE_EUROS, 100); });
    // 25 rien de perdu : tous les nombres du texte complet se retrouvent dans la phrase visible ou le détail
    const r = M.controlerCoherenceLitrageMontant(base({ litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005 }));
    t('25 rien de perdu : montants, pourcentage, seuil, prix, mois, date', () => {
      assert.strictEqual(r.etat, 'alerte');
      const tout = [r.titre, r.phrase, r.consigne, texteCartes(r), M.rendreBlocCoherenceHtml(r, 'x')].join(' | ');
      ['5 550,00 €', '4 005,00 €', '1 545,00 €', '38,6 %', '200,25 €', '5 %', '100 €', '1,700 €/L', '1,950 €/L', '18/12', 'décembre', '1 800 L', '1 200 L'].forEach(x => assert.ok(tout.includes(x), 'absent : ' + x));
      assert.ok(r.cartes.seuil.startsWith('Alerte au-delà de 200,25 €'), 'seuil absent des cartes');
    });
    // Rendu replié par défaut (23, 28)
    const html = M.rendreBlocCoherenceHtml(r, 'detail-x');
    t('23 rendu : titre, phrase, consigne visibles ; détail masqué ; lien replié', () => {
      assert.ok(html.includes('<div class="coh-detail" id="detail-x" hidden>'), 'détail non masqué');
      assert.ok(/aria-expanded="false" aria-controls="detail-x"/.test(html));
      const visible = html.slice(0, html.indexOf('<div class="coh-detail"'));
      assert.ok(visible.includes(r.titre) && visible.includes(r.phrase) && visible.includes(r.consigne));
      assert.ok(!visible.includes('Alerte au-delà'));
      assert.ok(html.includes('type="button"'));
    });
    t('28 chaque rendu est replié (un recalcul referme le détail)', () => {
      const a = M.rendreBlocCoherenceHtml(r, 'a'), b = M.rendreBlocCoherenceHtml(r, 'a');
      assert.strictEqual(a, b); assert.ok(!/aria-expanded="true"/.test(a));
    });
    t('non applicable : rendu vide', () => assert.strictEqual(M.rendreBlocCoherenceHtml({ etat: 'non_applicable' }, 'x'), ''));
    t('échappement du texte rendu', () => assert.ok(!M.rendreBlocCoherenceHtml({ etat: 'coherent', texte: '<b>x</b>' }, 'x').includes('<b>')));
    // 24 bascule (faux DOM)
    t('24 bascule : ouvre, referme, libellés et aria-expanded', () => {
      const cible = { attrs: { hidden: '' }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } };
      const doc = { getElementById: (id) => (id === 'detail-x' ? cible : null) };
      const lien = { ownerDocument: doc, attrs: { 'aria-expanded': 'false', 'aria-controls': 'detail-x' }, textContent: 'Voir le détail du calcul',
        getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; } };
      assert.strictEqual(M.basculerDetailCoherence(lien), true);
      assert.strictEqual(lien.attrs['aria-expanded'], 'true'); assert.strictEqual(lien.textContent, 'Masquer le détail du calcul'); assert.ok(!('hidden' in cible.attrs));
      assert.strictEqual(M.basculerDetailCoherence(lien), false);
      assert.strictEqual(lien.attrs['aria-expanded'], 'false'); assert.strictEqual(lien.textContent, 'Voir le détail du calcul'); assert.ok('hidden' in cible.attrs);
    });
    t('24b les cartes contiennent les six éléments', () => {
      const c = r.cartes;
      assert.ok(c.attendu && c.saisi && c.ecart && c.ecartPourcent && c.seuil && c.litrages.length && c.tarifs.length);
      ['Attendu', 'Saisi', 'Écart', 'Litrages possibles', 'Prix du mois de décembre, enregistrés le 18/12'].forEach(x => assert.ok(html.includes(x), x));
    });
    t('signe de l\'écart : moins (signe −) ou plus, la phrase du bloc replié dit « inférieur » ou « supérieur »', () => {
      assert.strictEqual(r.cartes.ecart, '\u22121 545,00 €'); assert.strictEqual(r.cartes.ecartPourcent, '(\u221238,6 %)'); assert.ok(r.phrase.includes('inférieur'));
      const p = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 500 }));
      assert.strictEqual(p.cartes.ecart, '+330,00 €'); assert.strictEqual(p.cartes.ecartPourcent, '(+66,0 %)'); assert.ok(p.phrase.includes('supérieur'));
    });
  });
}
const baseM = suiteMoteur(charger(SRC_MOTEUR).NexusVerifyMoteur);
assert.deepStrictEqual(baseM, [], 'moteur : ' + baseM.join('\n'));
ok('moteur : toutes les épreuves passent (seuils, signe, tarifs, GNR, litrage indicatif, textes, rendu replié)');

const MUTANTS_MOTEUR = [
  ['> remplacé par >= côté pourcentage (1)', 'absCts * 100 > Math.max(saisiCts, 0) * seuilPct', 'absCts * 100 >= Math.max(saisiCts, 0) * seuilPct'],
  ['> remplacé par >= côté euros (3)', 'absCts > Math.round(seuilEur * 100)', 'absCts >= Math.round(seuilEur * 100)'],
  ['seuil à 6 % au lieu de 5 % (2)', 'SEUIL_COHERENCE_LITRAGE_POURCENT = 5;', 'SEUIL_COHERENCE_LITRAGE_POURCENT = 6;'],
  ['max remplacé par min : le plancher disparaît (3)', 'if (!(depasseEuros && depassePct))', 'if (!(depasseEuros || depassePct))'],
  ['seuil en euros à 10 € (4)', 'SEUIL_COHERENCE_LITRAGE_EUROS = 100;', 'SEUIL_COHERENCE_LITRAGE_EUROS = 10;'],
  ['valeur absolue retirée : seuls les écarts positifs alertent (5)', 'const absCts = Math.abs(ecartCts);', 'const absCts = ecartCts;'],
  ['prix absent traité comme un prix quasi nul : pas d\'impossible (6)', 'if (p === null || !(p > 0)) { prixManquant = true; return; }', 'if (p === null || !(p > 0)) { c.prix = 0.0001; return; }'],
  ['REPLI SILENCIEUX : prix absent remplacé par un autre prix (7)', 'if (p === null || !(p > 0)) { prixManquant = true; return; }', 'if (p === null || !(p > 0)) { c.prix = 1.5; return; }'],
  ['prix à zéro accepté (7)', 'if (p === null || !(p > 0)) { prixManquant = true; return; }', 'if (p === null || !(p >= 0)) { prixManquant = true; return; }'],
  ['PRIX D\'UN AUTRE MOIS ACCEPTÉ (7b, 9a)', 'if (pm ? pm.mois !== moisQuart : (e.moisCourant', 'if (pm ? false : (e.moisCourant'],
  ['message d\'impossible modifié (6)', "'Comparaison impossible : les prix du mois ne sont pas enregistrés. Vous pouvez enregistrer.'", "'Comparaison impossible : les tarifs sont absents. Vous pouvez enregistrer.'"],
  ['MOIS PASSÉ : même texte que « pas enregistrés » (9a)', "const TEXTE_PRIX_MOIS_PASSE = \"Comparaison impossible : le prix de ce mois n'est plus disponible dans NEXUS. Vous pouvez enregistrer.\";", "const TEXTE_PRIX_MOIS_PASSE = 'Comparaison impossible : les prix du mois ne sont pas enregistrés. Vous pouvez enregistrer.';"],
  ['aucun prix chargé et mois courant ≠ mois du quart : branche retirée (9b)', 'if (pm ? pm.mois !== moisQuart : (e.moisCourant && e.moisCourant !== moisQuart)) return', 'if (pm ? pm.mois !== moisQuart : false) return'],
  ['mois courant ignoré : « mois passé » même pour le mois courant (9c)', '(e.moisCourant && e.moisCourant !== moisQuart)) return', '(true)) return'],
  ['quart du mois courant sans prix : texte « mois passé » (9c)', "if (!pm) return { etat: 'impossible', texte: TEXTE_PRIX_ABSENTS };", "if (!pm) return { etat: 'impossible', texte: TEXTE_PRIX_MOIS_PASSE };"],
  ['SP95 lit le prix du gazole (8e)', "{ go: 'go', sp95: 'sp', gnr: 'gnr' }", "{ go: 'go', sp95: 'go', gnr: 'gnr' }"],
  ['GNR lit le prix du SP95 (8e)', "{ go: 'go', sp95: 'sp', gnr: 'gnr' }", "{ go: 'go', sp95: 'sp', gnr: 'sp' }"],
  ['NOM DE PERSONNE AFFICHÉ dans le pied (8f)', 'majLe: jourMoisDepuisHorodatage(pm.maj_le, e.fuseau),', "majLe: jourMoisDepuisHorodatage(pm.maj_le, e.fuseau) + ' par ' + pm.maj_par,"],
  ['PIED INCHANGÉ : « Tarifs en vigueur depuis le » (8f)', "const tete = 'Prix du mois'", "const tete = 'Tarifs en vigueur depuis le'"],
  ['mois en chiffres au lieu de lettres (8g)', "return m ? MOIS_EN_LETTRES_FR[Number(m[2]) - 1] : null;", "return m ? m[2] : null;"],
  ['mois décalé d\'un cran (8g)', "MOIS_EN_LETTRES_FR[Number(m[2]) - 1]", "MOIS_EN_LETTRES_FR[Number(m[2])]"],
  ['élision retirée : « de août » (8g)', "(/^[aeiou]/.test(c.moisPrix) ? \" d'\" : ' de ')", "' de '"],
  ['date en fuseau ignorée : jour UTC (8h)', "timeZone: fuseau }", "timeZone: 'UTC' }"],
  ['date maj_le non affichée (8f)', "(c.majLe ? ', enregistrés le ' + c.majLe : '')", "''"],
  ['tout carburant exige un tarif (9)', '.filter(c => c.litres > 0);', '.filter(c => c.litres >= 0);'],
  ['litrage indicatif calculé avec le mauvais carburant (11)', 'const autresCts = attenduCts - c.attenduCts;', 'const autresCts = attenduCts;'],
  ['litrage indicatif négatif affiché (12)', '.filter(x => x.indicatif >= 0)', '.filter(x => true)'],
  ['montant vide traité comme 0 (15)', "if (montant === null || !concernes.length) return { etat: 'non_applicable' };", "if (!concernes.length) return { etat: 'non_applicable' };"],
  ['attendu à 0 comparé au montant saisi quand aucun litrage (16)', "if (montant === null || !concernes.length) return { etat: 'non_applicable' };", "if (montant === null) return { etat: 'non_applicable' };"],
  ['seuil retiré des cartes (25)', "      seuil: `Alerte au-delà de ${eurosDepuisCentimes(seuilCts)} (${formaterNombreFR(seuilPct, 0)} % du montant saisi, ${formaterNombreFR(seuilEur, 0)} € au minimum).`,\n", ''],
  ['détail visible par défaut (23)', '<div class="coh-detail" id="${id}" hidden>', '<div class="coh-detail" id="${id}">'],
  ['état ouvert conservé : lien rendu déplié (28)', 'aria-expanded="false" aria-controls="${id}"', 'aria-expanded="true" aria-controls="${id}"'],
  ['carte Saisi retirée des cartes (24)', "      saisi: eurosDepuisCentimes(saisiCts),\n", ''],
  ['bascule sans mise à jour de aria-expanded (24)', "lien.setAttribute('aria-expanded', ouvre ? 'true' : 'false');", ''],
  ['signe de l\'écart retiré (24c)', "const signe = ecartCts < 0 ? '\\u2212' : '+';", "const signe = '';"],
];
MUTANTS_MOTEUR.forEach(([nom, de, vers]) => {
  exigerRouge('moteur : ' + nom, suiteMoteur(charger(muter(SRC_MOTEUR, de, vers)).NexusVerifyMoteur));
});

// ============ C. Aucun effet de bord au chargement (33) ============
function effetsAuChargement(src) {
  const traces = [];
  const piege = (nom) => new Proxy(function () {}, {
    get(_, p) { traces.push(nom + '.' + String(p)); return piege(nom + '.' + String(p)); },
    apply() { traces.push(nom + '()'); return piege(nom + '()'); },
    set(_, p) { traces.push(nom + '.' + String(p) + '='); return true; },
  });
  const ctx = { console: { log() {}, error() {}, warn() {} }, document: piege('document'), setTimeout: piege('setTimeout'), setInterval: piege('setInterval'),
    requestAnimationFrame: piege('rAF'), fetch: piege('fetch'), XMLHttpRequest: piege('XMLHttpRequest'), localStorage: piege('localStorage'),
    sessionStorage: piege('sessionStorage'), nexusClient: piege('nexusClient'), supabase: piege('supabase') };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  return traces;
}
function suiteChargement(srcM) {
  return suite((t) => {
    t('33 nexus-verify-moteur.js, chargé en contexte vide, ne fait rien (aucune requête, aucun DOM, aucun minuteur)', () => assert.deepStrictEqual(effetsAuChargement(srcM), []));
  });
}

// ============ D. La page : une seule voix, jetons, bloc non bloquant, règles de caisse inchangées ============
function regionCoherence(page) {
  const d = page.indexOf('// DEBUT COHERENCE-LITRAGE-MONTANT'), f = page.indexOf('// FIN COHERENCE-LITRAGE-MONTANT');
  assert.ok(d !== -1 && f > d, 'marqueurs de la région absents'); return page.slice(d, f);
}
function bloc(source, motif) {
  const d = source.indexOf(motif); assert.ok(d !== -1, 'introuvable : ' + motif);
  let i = source.indexOf('{', d), p = 1, j = i + 1;
  while (p > 0) { if (source[j] === '{') p++; else if (source[j] === '}') p--; j++; }
  return source.slice(d, j);
}
// Sorties de calculerVentePiste sur des cas de caisse existants, relevées AVANT le lot sur la page de production.
const GOLD = [{"vente":4005,"litrageSaisi":true,"montantSaisi":true,"bloque":false,"go_l":1200,"sp_l":1800,"gnr_l":0,"prixUtilise":null,"montant_piste":4005},{"vente":120.5,"litrageSaisi":false,"montantSaisi":false,"bloque":false,"go_l":0,"sp_l":0,"gnr_l":0,"prixUtilise":null},{"vente":560,"litrageSaisi":true,"montantSaisi":false,"bloque":true,"go_l":100,"sp_l":200,"gnr_l":0,"prixUtilise":{"go":1.7,"sp":1.95,"gnr":1.35}},{"vente":580,"litrageSaisi":true,"montantSaisi":false,"bloque":true,"go_l":100,"sp_l":200,"gnr_l":50,"prixUtilise":{"go":1.6,"sp":1.8,"gnr":1.2}},{"vente":0,"litrageSaisi":false,"montantSaisi":false,"bloque":true,"go_l":0,"sp_l":0,"gnr_l":0,"prixUtilise":null},{"vente":18.5,"litrageSaisi":true,"montantSaisi":true,"bloque":false,"go_l":10.5,"sp_l":0,"gnr_l":0,"prixUtilise":null,"montant_piste":18.5}];
function calculerVentePisteSur(page) {
  const fn = ['function lireLitragesVente()', 'function lireMontantVente()', 'function prixVentePisteEnCours()', 'function calculerVentePiste()'].map(m => bloc(page, m)).join('\n');
  const cas = [
    { l: [1200, 1800, 0], m: '4005,00', legacy: null, fige: null, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    // VERIFY-LITRAGE-ZERO : un champ VIDE n'est plus confondu avec un 0 saisi. Ces deux cas (audit historique ; nouvel audit sans rien) sont des champs vides : null.
    { l: [null, null, null], m: '', legacy: 120.5, fige: null, mois: null },
    { l: [100, 200, 0], m: '', legacy: null, fige: null, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    { l: [100, 200, 50], m: '', legacy: null, fige: { go: 1.6, sp: 1.8, gnr: 1.2 }, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    { l: [null, null, null], m: '', legacy: null, fige: null, mois: null },
    { l: [10.5, 0, 0], m: '18,5', legacy: 99, fige: null, mois: null },
  ];
  return cas.map(c => {
    const t = (x) => (x == null ? '' : String(x).replace('.', ','));
    const v = { v_litrage_go: t(c.l[0]), v_litrage_sp: t(c.l[1]), v_litrage_gnr: t(c.l[2]), v_montant_piste: c.m };
    const ctx = { document: { getElementById: id => ({ value: v[id] }) }, numFR: x => (x == null ? NaN : parseFloat(String(x).trim().replace(',', '.'))), VENTE_PISTE_LEGACY: c.legacy, PRIX_CARBURANT_FIGE_AUDIT: c.fige, PRIX_CARBURANTS_MOIS: c.mois };
    vm.createContext(ctx); vm.runInContext(fn + ';this.r=calculerVentePiste();', ctx);
    // Les trois drapeaux *_saisi sont AJOUTÉS par VERIFY-LITRAGE-ZERO ; toutes les autres sorties restent celles d'avant (GOLD).
    const r = JSON.parse(JSON.stringify(ctx.r)); ['go_saisi', 'sp_saisi', 'gnr_saisi', 'legacy'].forEach(k => delete r[k]);
    return r;
  });
}
function corpsUpsert(page) {
  const d = page.indexOf("from('audits_caisse').upsert({"), e = page.indexOf("}, { onConflict: 'site,date,quart' });", d);
  assert.ok(d !== -1 && e > d);
  return page.slice(d, e).split('\n').map(l => l.replace(/\/\/.*$/, '').trim()).filter(Boolean).join(' ');
}
const sha1 = (s) => require('crypto').createHash('sha1').update(s).digest('hex');
// VERIFY-LITRAGE-ZERO : les trois lignes litrage_* de l'upsert sont remplacées par « ...litragesAEnregistrer(ventePisteResultat) » (champ par champ) ; les autres champs sont inchangés (empreinte avant : 340e2a41...).
const SHA_UPSERT = 'c971cc468a6c3aaef51da03df4756ddfb7a2424a';
const LIGNE_ATTENDU = 'const attenduPiste = vente_piste - transfert - remise_cuve + reglement_compte_anterieur_piste + regularisations_piste;';

function suitePageSources(page, moteur) {
  const zone = regionCoherence(page);
  return suite((t) => {
    t('19 la page appelle le moteur', () => { assert.ok(/NexusVerifyMoteur\.controlerCoherenceLitrageMontant\(/.test(zone)); assert.ok(/NexusVerifyMoteur\.rendreBlocCoherenceHtml\(/.test(zone)); });
    t('19b aucune formule litres × prix dans la région', () => {
      assert.ok(!/(go_l|sp_l|gnr_l|litres|litrage)[^\n;]*\*[^\n;]*(prix|tarif)/i.test(zone), 'formule');
      assert.ok(!/(prix|tarif)[^\n;]*\*[^\n;]*(go_l|sp_l|gnr_l|litres|litrage)/i.test(zone), 'formule');
    });
    t('20 aucun seuil en dur dans la page', () => { assert.ok(!/\b(5|100|0\.05)\b/.test(zone.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'/g, "''")), 'seuil'); });
    t('20b constantes des seuils dans le moteur seulement', () => {
      assert.ok(/SEUIL_COHERENCE_LITRAGE_POURCENT = 5;/.test(moteur) && /SEUIL_COHERENCE_LITRAGE_EUROS = 100;/.test(moteur));
      assert.ok(!/SEUIL_COHERENCE_LITRAGE/.test(page));
    });
    t('30 aucune lecture de tarif d\'achat ni de date_effet dans Verify : le prix est celui du mois', () => {
      assert.ok(!/carburant_tarifs_achat|prix_vente_par_litre|prix_achat_par_litre|date_effet|resoudreTarif\w*\(|NexusVerifyTarifsDonnees|nexus-verify-tarifs-donnees|chargerTarifsVenteALaDate/.test(page), 'tarif lu');
      assert.ok(!/nexus-carburant-moteur\.js/.test(page.slice(0, page.indexOf('</head>'))), 'moteur Carburants chargé sans usage');
      assert.ok(!fs.existsSync(path.join(DIR, 'nexus-verify-tarifs-donnees.js')), 'module de lecture des tarifs conservé sans usage');
    });
    t('30b UNE SEULE VOIX : la cohérence lit prixVentePisteEnCours(), comme la vente piste ; aucune seconde lecture ni repli', () => {
      assert.ok(/prixMois: prixVentePisteEnCours\(\), \.\.\.entree, moisCourant: moisCourantLocal\(\), fuseau: FUSEAU_STATION \}\)/.test(zone), 'prix non lu par la voix unique');
      assert.ok(/const prix = prixVentePisteEnCours\(\);/.test(bloc(page, 'function calculerVentePiste()')), 'la vente piste ne lit pas la voix unique');
      assert.ok(/return PRIX_CARBURANT_FIGE_AUDIT \|\| PRIX_CARBURANTS_MOIS;/.test(bloc(page, 'function prixVentePisteEnCours()')));
      assert.strictEqual((page.match(/PRIX_CARBURANT_FIGE_AUDIT \|\| PRIX_CARBURANTS_MOIS/g) || []).length, 1, 'la règle du prix est copiée');
      assert.ok(!/\.from\(/.test(zone) && !/nexusClient/.test(zone), 'lecture dans la région');
      assert.ok(/prix\.mois === moisCourant/.test(bloc(page, 'async function chargerPrixCarburants()')), 'règle du mois courant modifiée');
    });
    t('30d panneau de validation : le prix figé de CET audit, sinon le prix du mois', () => {
      assert.ok(/prixMois: prixFigeDeAudit\(a\) \|\| PRIX_CARBURANTS_MOIS,/.test(page));
      assert.ok(/if \(prixFigeDeAudit\(a\)\) \{\s*PRIX_CARBURANT_FIGE_AUDIT = prixFigeDeAudit\(a\);/.test(page), 'le prefill n\'utilise pas la même extraction');
    });
    t('34 AUDIT ROUVERT, rejoué avec le vrai code : la cohérence et la vente piste lisent LE MÊME prix figé (juillet), pas celui du mois courant (décembre)', () => {
      const fn = ['function lireLitragesVente()', 'function lireMontantVente()', 'function prixVentePisteEnCours()', 'function prixFigeDeAudit(a)', 'function calculerVentePiste()', 'function afficherCoherenceLitrageMontant('].map(m => bloc(page, m)).join('\n');
      const champs = { v_litrage_go: '2000', v_litrage_sp: '0', v_litrage_gnr: '0', v_montant_piste: '' };
      const conteneur = { attrs: {}, innerHTML: '', setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } };
      const ctx = { document: { getElementById: id => ({ value: champs[id] }) }, numFR: x => (x == null ? NaN : parseFloat(String(x).trim().replace(',', '.'))),
        VENTE_PISTE_LEGACY: null, PRIX_CARBURANTS_MOIS: { mois: '2026-12', go: 1.7, sp: 1.95, gnr: 1.35, maj_par: NOM_FICTIF, maj_le: MAJ_LE },
        PRIX_CARBURANT_FIGE_AUDIT: null, moisCourantLocal: () => '2026-12', FUSEAU_STATION: null, NexusVerifyMoteur: charger(SRC_MOTEUR).NexusVerifyMoteur };
      vm.createContext(ctx); vm.runInContext(fn, ctx);
      // l'audit du 30/07 est rouvert : prix archivés 1,500 / 1,900 / 1,300
      ctx.PRIX_CARBURANT_FIGE_AUDIT = vm.runInContext('prixFigeDeAudit({ date: "2026-07-30", prix_gazole: 1.5, prix_sp95: 1.9, prix_gnr: 1.3 })', ctx);
      const vp = vm.runInContext('calculerVentePiste()', ctx);
      assert.strictEqual(vp.vente, 3000, 'la vente piste estime à 1,500'); assert.strictEqual(vp.prixUtilise.go, 1.5);
      vm.runInContext("afficherCoherenceLitrageMontant(conteneurTest, { litres: { go: 2000, sp95: 0, gnr: 0 }, montantPiste: 3000, dateQuart: '2026-07-30' }, 'd')", Object.assign(ctx, { conteneurTest: conteneur }));
      assert.strictEqual(conteneur.attrs['data-etat'], 'coherent', 'la cohérence doit lire le même prix figé : ' + conteneur.innerHTML);
      assert.ok(conteneur.innerHTML.includes('Montant et litrages cohérents.'), conteneur.innerHTML);
      // audit sans prix figé, quart d'un mois passé : texte « plus disponible » (jamais « pas enregistrés »)
      ctx.PRIX_CARBURANT_FIGE_AUDIT = null;
      vm.runInContext("afficherCoherenceLitrageMontant(conteneurTest, { litres: { go: 2000, sp95: 0, gnr: 0 }, montantPiste: 3000, dateQuart: '2026-07-30' }, 'd')", ctx);
      assert.ok(conteneur.innerHTML.includes("le prix de ce mois n&#39;est plus disponible dans NEXUS"), conteneur.innerHTML);
      assert.ok(!conteneur.innerHTML.includes('ne sont pas enregistrés'));
    });
    t('34b prixFigeDeAudit : mois de la date de l\'audit, nombres, null si un prix manque', () => {
      const fn = bloc(page, 'function prixFigeDeAudit(a)');
      const ctx = {}; vm.createContext(ctx); vm.runInContext(fn, ctx);
      const r = JSON.parse(JSON.stringify(vm.runInContext('prixFigeDeAudit({ date: "2026-07-30", prix_gazole: "1.5", prix_sp95: 1.9, prix_gnr: 1.3 })', ctx)));
      assert.deepStrictEqual(r, { mois: '2026-07', go: 1.5, sp: 1.9, gnr: 1.3 });
      assert.strictEqual(vm.runInContext('prixFigeDeAudit({ date: "2026-07-30", prix_gazole: 1.5, prix_sp95: null, prix_gnr: 1.3 })', ctx), null);
      assert.strictEqual(vm.runInContext('prixFigeDeAudit(null)', ctx), null);
    });
    t('30c aucun nom de personne : maj_par n\'est lu ni par la page (région) ni par le moteur (code hors commentaires)', () => {
      assert.ok(!/maj_par/.test(zone));
      assert.ok(!/maj_par/.test(moteur.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));
    });
    t('17 la région ne désactive rien, aucune alerte native, aucune confirmation, aucun retour bloquant', () => {
      assert.ok(!/\.disabled\s*=|setAttribute\(\s*'disabled'|\balert\(|\bconfirm\(|\bprompt\(|\breturn false\b|preventDefault/.test(zone), 'bloquant');
    });
    t('17b le recalcul avant enregistrement n\'est pas attendu', () => {
      assert.ok(/majCoherenceLitrageMontant\(\); \/\/ recalcul, jamais bloquant \(aucun await\)\n/.test(page), 'appel absent');
      assert.ok(!/await\s+majCoherenceLitrageMontant/.test(page));
    });
    t('18 le panneau de validation affiche le bloc sans toucher au bouton', () => {
      assert.ok(/coherenceValidation-\$\{idx\}/.test(page) && /coherenceValidation-\$\{i\}/.test(page));
      const h = bloc(page, "document.querySelectorAll('.btn-valider-audit').forEach(btn => {");
      assert.ok(!/disabled/.test(h), 'bouton désactivé');
    });
    t('27 le panneau n\'a que le piste, avec le même bloc replié', () => {
      assert.ok(/type === 'piste' \? `<div class="coherence" id="coherenceValidation-\$\{i\}"/.test(page));
      assert.ok(/afficherCoherenceLitrageMontant\(document\.getElementById\(`coherenceValidation-\$\{idx\}`\)/.test(page));
    });
    t('28b le recalcul remplace le bloc entier (innerHTML), jamais un état ouvert conservé', () => { assert.ok(/conteneur\.innerHTML = NexusVerifyMoteur\.rendreBlocCoherenceHtml\(/.test(zone)); assert.ok(!/aria-expanded|dataset\.ouvert/.test(zone)); });
    t('date du quart (v_date), pas la date du jour', () => { assert.ok(/dateQuart: document\.getElementById\('v_date'\)\.value/.test(zone)); assert.ok(!/new Date\(/.test(zone)); });
    t('comparaison sur v_montant_piste (montant_ventes_piste), pas sur vente_piste', () => { assert.ok(/lireMontantVente\(\)/.test(zone) && /a\.montant_ventes_piste/.test(page)); assert.ok(!/vente_piste/.test(zone)); });
    t('fin de saisie : événement change', () => assert.ok(/addEventListener\('change', majCoherenceLitrageMontant\)/.test(zone)));
    t('29 styles du bloc : jetons --t-* seulement, aucune couleur en dur', () => {
      const regles = page.split('\n').filter(l => /\.coherence/.test(l)).join('\n');
      assert.ok(regles.length > 100, 'règles absentes');
      assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(|hsl\(/.test(regles), 'couleur en dur');
      assert.ok(/var\(--t-amber\)/.test(regles));
      assert.ok(!/style=/.test(moteur.slice(moteur.indexOf('function rendreBlocCoherenceHtml'), moteur.indexOf('function basculerDetailCoherence'))), 'style inline');
    });
    t('29b alias --t-* de :root : variables de la page, aucune couleur', () => {
      const l = page.split('\n').filter(x => /^\s*--t-/.test(x)).join('\n');
      assert.ok(/--t-panel:var\(--panel\)/.test(l) && /--t-amber:var\(--amber\)/.test(l)); assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgb/.test(l));
    });
    t('29c aucun thème Jour créé dans Verify', () => assert.ok(!/data-theme|prefers-color-scheme/.test(page.slice(0, page.indexOf('</style>')))));
    t('21a calculerVentePiste : mêmes sorties que sur les cas de caisse existants', () => assert.deepStrictEqual(calculerVentePisteSur(page), GOLD));
    t('21b la ligne attenduPiste est inchangée', () => assert.ok(page.includes(LIGNE_ATTENDU)));
    t('21c les champs écrits par l\'upsert d\'audit sont inchangés', () => assert.strictEqual(sha1(corpsUpsert(page)), SHA_UPSERT));
    t('scripts : le moteur Verify est chargé, le gros fichier de données non', () => {
      assert.ok(page.indexOf('<script src="nexus-verify-moteur.js') > 0);
      assert.ok(!/nexus-carburant-donnees\.js/.test(page.slice(0, page.indexOf('</head>'))), 'le gros fichier de données ne se charge pas ici');
    });
  });
}

(async () => {
  const e1 = suitePageSources(PAGE, SRC_MOTEUR);
  assert.deepStrictEqual(e1, [], 'page : ' + e1.join('\n'));
  ok('page : une seule voix, bloc non bloquant, jetons --t-*, règles de caisse inchangées');
  const e2 = suiteChargement(SRC_MOTEUR);
  assert.deepStrictEqual(e2, [], 'chargement : ' + e2.join('\n'));
  ok('33 : aucun effet de bord au chargement du moteur Verify');
  const MP = [
    ['second calcul recopié dans la page (19)', 'function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) {', 'function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) { const attendu = go_l * prix.go;'],
    ['seuil en dur dans la page (20)', 'function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) {', 'function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) { const SEUIL = 100;'],
    ['LECTURE DE carburant_tarifs_achat dans la page : retour au vieux prix (30)', 'function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) {', "function afficherCoherenceLitrageMontant(conteneur, entree, idDetail) { nexusClient.from('carburant_tarifs_achat').select('prix_vente_par_litre');"],
    ['lecture de prix_vente_par_litre dans la page (30)', 'const brut = NexusVerifyMoteur', "const vieux = 'prix_vente_par_litre'; const brut = NexusVerifyMoteur"],
    ['module de lecture des tarifs rechargé dans la page (30)', '<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur', '<script src="nexus-verify-tarifs-donnees.js?v=20261229-coh"></script>\n<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur'],
    ['moteur Carburants rechargé dans Verify sans usage (30)', '<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur', '<script src="nexus-carburant-moteur.js?v=20261204le-0104"></script>\n<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur'],
    ['REPLI SILENCIEUX de la page sur un autre prix (30b)', 'prixMois: prixVentePisteEnCours(), ...entree,', 'prixMois: prixVentePisteEnCours() || ANCIEN_TARIF, ...entree,'],
    ['DEUX VOIX : la cohérence lit le prix du mois sans le prix figé (34)', 'prixMois: prixVentePisteEnCours(), ...entree,', 'prixMois: PRIX_CARBURANTS_MOIS, ...entree,'],
    ['DEUX VOIX : la vente piste recopie la règle (34)', 'const prix = prixVentePisteEnCours();', 'const prix = PRIX_CARBURANT_FIGE_AUDIT || PRIX_CARBURANTS_MOIS;'],
    ['prix figé sans mois : la condition de mois échoue sur un audit rouvert (34, 34b)', "return { mois: String(a.date || '').slice(0, 7), go:", 'return { go:'],
    ['mois du prix figé pris au mois courant de l\'appareil (34b)', "return { mois: String(a.date || '').slice(0, 7), go:", 'return { mois: moisCourantLocal(), go:'],
    ['prefill sans la même extraction du prix figé (30d)', 'PRIX_CARBURANT_FIGE_AUDIT = prixFigeDeAudit(a);', 'PRIX_CARBURANT_FIGE_AUDIT = { go: Number(a.prix_gazole), sp: Number(a.prix_sp95), gnr: Number(a.prix_gnr) };'],
    ['panneau de validation sans le prix figé de l\'audit (30d)', 'prixMois: prixFigeDeAudit(a) || PRIX_CARBURANTS_MOIS,', 'prixMois: PRIX_CARBURANTS_MOIS,'],
    ['mois courant non transmis au moteur : le texte « pas enregistrés » revient (34)', ', moisCourant: moisCourantLocal(), fuseau', ', fuseau'],
    ['prix du mois d\'un autre mois chargé : règle du mois courant retirée (30b)', 'return (prix && prix.mois === moisCourant) ? prix : null;', 'return prix || null;'],
    ['seconde lecture dans la région (30b)', 'function majCoherenceLitrageMontant() {', "nexusClient.from('station_config'); function majCoherenceLitrageMontant() {"],
    ['maj_par lu dans la page (30c)', 'const brut = NexusVerifyMoteur', 'const qui = PRIX_CARBURANTS_MOIS && PRIX_CARBURANTS_MOIS.maj_par; const brut = NexusVerifyMoteur'],
    ['alerte qui désactive le bouton (17)', "conteneur.setAttribute('data-etat', res.etat);", "conteneur.setAttribute('data-etat', res.etat); document.getElementById('btnCalculer').disabled = true;"],
    ['alerte native dans le bloc (17)', "conteneur.setAttribute('data-etat', res.etat);", "conteneur.setAttribute('data-etat', res.etat); alert('x');"],
    ['recalcul attendu avant l\'enregistrement (17b)', 'majCoherenceLitrageMontant(); // recalcul, jamais bloquant (aucun await)', 'await majCoherenceLitrageMontant(); // recalcul, jamais bloquant (aucun await)'],
    ['bouton de validation désactivé (18)', "document.getElementById(`validationForm-${idx}-${type}`).classList.toggle('open');", "document.getElementById(`validationForm-${idx}-${type}`).classList.toggle('open'); btn.disabled = true;"],
    ['panneau sans bloc (27)', 'afficherCoherenceLitrageMontant(document.getElementById(`coherenceValidation-${idx}`)', '(document.getElementById(`coherenceValidation-${idx}`)'],
    ['état ouvert conservé (28)', 'conteneur.innerHTML = NexusVerifyMoteur.rendreBlocCoherenceHtml(', "conteneur.dataset.ouvert = '1'; conteneur.innerHTML = NexusVerifyMoteur.rendreBlocCoherenceHtml("],
    ['date du jour au lieu de la date du quart', "dateQuart: document.getElementById('v_date').value,", "dateQuart: new Date().toISOString().slice(0, 10),"],
    ['comparaison sur vente_piste (3)', 'const m = lireMontantVente();', 'const m = calculerVentePiste().vente_piste;'],
    ['couleur en dur dans le bloc (29)', '.coherence .coh-titre{color:var(--t-amber); font-weight:700;}', '.coherence .coh-titre{color:#F5A623; font-weight:700;}'],
    ['alias --t-* avec couleur en dur (29)', '--t-amber:var(--amber);', '--t-amber:#F5A623;'],
    ['calculerVentePiste modifiée (21)', 'vente: montant_piste, litrageSaisi, legacy: VENTE_PISTE_LEGACY != null, montantSaisi: true, bloque: false', 'vente: montant_piste, litrageSaisi, legacy: VENTE_PISTE_LEGACY != null, montantSaisi: true, bloque: true'],
    ['ligne attenduPiste modifiée (21)', LIGNE_ATTENDU, LIGNE_ATTENDU.replace('- remise_cuve', '+ remise_cuve')],
    ['champ de l\'upsert retiré (21)', '        ecart_piste, ecart_boutique, ecart_total,\n        ecart_piste_origine', '        ecart_boutique, ecart_total,\n        ecart_piste_origine'],
    ['gros fichier de données chargé dans Verify', '<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur', '<script src="nexus-carburant-donnees.js?v=20261214p5"></script>\n<!-- Contrôle de cohérence litrage / montant : le moteur Verify est pur'],
  ];
  MP.forEach(([nom, de, vers]) => exigerRouge('page : ' + nom, suitePageSources(muter(PAGE, de, vers), SRC_MOTEUR)));
  exigerRouge('moteur : style inline dans le rendu (29)', suitePageSources(PAGE, muter(SRC_MOTEUR, '<p class="coh-titre">', '<p style="color:#fff" class="coh-titre">')));
  exigerRouge('33 : requête ajoutée au chargement du moteur Verify', suiteChargement(muter(SRC_MOTEUR, 'global.NexusVerifyMoteur = {', "fetch('x'); global.NexusVerifyMoteur = {")));
  // même version du moteur Verify sur toutes les pages qui le chargent, et bumpée
  const pages = fs.readdirSync(DIR).filter(f => /^NEXUS-.*\.html$/.test(f)).filter(f => /nexus-verify-moteur\.js/.test(lire(f)));
  const versions = new Set(); pages.forEach(f => { const m = /nexus-verify-moteur\.js\?v=([^"]+)"/.exec(lire(f)); if (m) versions.add(m[1]); });
  assert.strictEqual(versions.size, 1, 'versions du moteur Verify : ' + [...versions].join(', '));
  assert.ok(![...versions][0].startsWith('20261129'), 'version non bumpée');
  ok('?v= du moteur Verify identique sur ' + pages.length + ' pages, bumpé');
  console.log('\nVERIFY-COHERENCE-LITRAGE-MONTANT : ' + nbOk + ' épreuves, ' + nbMutants + ' mutants tués.');
})().catch(e => { console.error(e); process.exit(1); });
