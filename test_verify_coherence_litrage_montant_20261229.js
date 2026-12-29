// VERIFY-COHERENCE-LITRAGE-MONTANT : épreuves du lot de code (fiche docs/conception/verify-coherence-litrage-montant-fiche.md, section 7).
// Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. Aucune base, aucun réseau, aucune horloge :
// les dates sont des chaînes fixes ; rien ne dépend de origin/production ni de l'heure d'exécution.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const SRC_MOTEUR = lire('nexus-verify-moteur.js');
const SRC_TARIFS = lire('nexus-verify-tarifs-donnees.js');
const SRC_CARB = lire('nexus-carburant-moteur.js');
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
const base = (o) => Object.assign({ litres: { go: 0, sp95: 0, gnr: 0 }, montantPiste: null, tarifs: T, dateQuart: Q }, o);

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
    // Carburant sans tarif
    const sans = M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: T.go, sp95: null, gnr: T.gnr } }));
    t('6 SP95 sans tarif : comparaison impossible, aucun montant attendu', () => {
      assert.strictEqual(sans.etat, 'impossible'); assert.strictEqual(sans.montantAttenduCts, undefined);
      assert.strictEqual(sans.texte, 'Comparaison impossible : pas de tarif actif pour SP95 au 28/12/2026. Vous pouvez enregistrer.');
    });
    const sansPrix = M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: T.go, sp95: { prixVente: null, dateEffet: '2026-12-01' }, gnr: T.gnr } }));
    t('7 tarif sans prix de vente : phrase dédiée, aucun repli', () => {
      assert.strictEqual(sansPrix.etat, 'impossible');
      assert.strictEqual(sansPrix.texte, "Comparaison impossible : le tarif actif de SP95 (depuis le 01/12/2026) n'a pas de prix de vente. Vous pouvez enregistrer.");
    });
    const plusieurs = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: null, sp95: null, gnr: T.gnr } }));
    t('8 plusieurs carburants sans tarif : tous nommés', () => assert.ok(plusieurs.texte.includes('pas de tarif actif pour Gasoil, SP95 au 28/12/2026'), plusieurs.texte));
    const mele = M.controlerCoherenceLitrageMontant(base({ litres: { go: 100, sp95: 100, gnr: 0 }, montantPiste: 500, tarifs: { go: null, sp95: { prixVente: null, dateEffet: '2026-12-01' }, gnr: null } }));
    t('8b les deux causes mêlées : une phrase par cause', () => assert.strictEqual(mele.texte, "Comparaison impossible : pas de tarif actif pour Gasoil au 28/12/2026. Le tarif actif de SP95 (depuis le 01/12/2026) n'a pas de prix de vente. Vous pouvez enregistrer."));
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
    // Erreur de lecture
    t('22a tarifs en erreur : texte d\'erreur', () => assert.strictEqual(M.controlerCoherenceLitrageMontant(base({ litres: { go: 10, sp95: 0, gnr: 0 }, montantPiste: 100, tarifsErreur: true, tarifs: null })).texte, "Comparaison impossible : les tarifs n'ont pas pu être lus. Vous pouvez enregistrer."));
    t('22b erreur de lecture sans litrage : rien à dire', () => assert.strictEqual(M.controlerCoherenceLitrageMontant(base({ litres: { go: 0, sp95: 0, gnr: 0 }, montantPiste: 100, tarifsErreur: true })).etat, 'non_applicable'));
    t('14b cohérent : une ligne neutre', () => assert.strictEqual(C({ litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170 }).texte, 'Montant et litrages cohérents.'));
    t('constantes par défaut 5 % et 100 €', () => { assert.strictEqual(M.SEUIL_COHERENCE_LITRAGE_POURCENT, 5); assert.strictEqual(M.SEUIL_COHERENCE_LITRAGE_EUROS, 100); });
    // 25 rien de perdu : tous les nombres du texte complet se retrouvent dans la phrase visible ou le détail
    const r = M.controlerCoherenceLitrageMontant(base({ litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005 }));
    t('25 rien de perdu : montants, pourcentage, seuil, prix, dates', () => {
      assert.strictEqual(r.etat, 'alerte');
      const tout = [r.titre, r.phrase, r.consigne, texteCartes(r), M.rendreBlocCoherenceHtml(r, 'x')].join(' | ');
      ['5 550,00 €', '4 005,00 €', '1 545,00 €', '38,6 %', '200,25 €', '5 %', '100 €', '1,700 €/L', '1,950 €/L', '01/12/2026', '1 800 L', '1 200 L'].forEach(x => assert.ok(tout.includes(x), 'absent : ' + x));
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
      ['Attendu', 'Saisi', 'Écart', 'Litrages possibles', 'Tarifs en vigueur depuis le'].forEach(x => assert.ok(html.includes(x), x));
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
  ['tarif absent traité comme prix 0 (6)', 'if (!t) { sansTarif.push(c); return; }', 'if (!t) { c.prix = 0.0001; c.dateEffet = ""; return; }'],
  ['repli quand le prix de vente manque (7)', 'if (p === null || !(p > 0)) { sansPrix.push({ c, t }); return; }', 'if (p === null || !(p > 0)) { c.prix = 1; c.dateEffet = t.dateEffet; return; }'],
  ['seul le premier carburant sans tarif est nommé (8)', "sansTarif.map(c => c.nom).join(', ')", "sansTarif.slice(0, 1).map(c => c.nom).join(', ')"],
  ['tout carburant exige un tarif (9)', '.filter(c => c.litres > 0);', '.filter(c => c.litres >= 0);'],
  ['litrage indicatif calculé avec le mauvais carburant (11)', 'const autresCts = attenduCts - c.attenduCts;', 'const autresCts = attenduCts;'],
  ['litrage indicatif négatif affiché (12)', '.filter(x => x.indicatif >= 0)', '.filter(x => true)'],
  ['montant vide traité comme 0 (15)', "if (montant === null || !concernes.length) return { etat: 'non_applicable' };", "if (!concernes.length) return { etat: 'non_applicable' };"],
  ['attendu à 0 comparé au montant saisi quand aucun litrage (16)', "if (montant === null || !concernes.length) return { etat: 'non_applicable' };", "if (montant === null) return { etat: 'non_applicable' };"],
  ['erreur de lecture avalée (22)', 'if (e.tarifsErreur) {', 'if (false) {'],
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

// ============ B. La lecture bornée des tarifs, une seule résolution (13, 14, 30, 31, 32) ============
function clientFactice(lignes) {
  const appels = [];
  return {
    appels,
    from(table) {
      const q = { table, filtres: {}, ordres: [], limite: null };
      appels.push(q);
      const api = {
        select() { return api; },
        eq(c, v) { q.filtres[c] = v; return api; },
        lte(c, v) { q.lte = [c, v]; return api; },
        order(c, o) { q.ordres.push([c, o && o.ascending]); return api; },
        limit(n) { q.limite = n; return api; },
        then(res) {
          let rows = lignes.filter(l => l.carburant === q.filtres.carburant && l.site === q.filtres.site);
          if (q.lte) rows = rows.filter(l => l[q.lte[0]] <= q.lte[1]);
          q.ordres.slice().reverse().forEach(([c, asc]) => { rows = rows.slice().sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (asc ? 1 : -1)); });
          if (q.limite != null) rows = rows.slice(0, q.limite);
          return Promise.resolve({ data: rows, error: null }).then(res);
        },
      };
      return api;
    },
  };
}
function chargerTarifs(srcTarifs) {
  const ctx = charger(SRC_CARB);
  const g = charger(srcTarifs, { NexusCarburantMoteur: ctx.NexusCarburantMoteur });
  return g.NexusVerifyTarifsDonnees;
}
async function suiteTarifs(L, srcTarifs) {
  const echecs = [];
  const t = async (nom, fn) => { try { await fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  const mk = (carburant, i, de, prix, creeLe) => ({ site: 'station-a', carburant, date_effet: de, prix_vente_par_litre: prix, source_type: 'saisie_manager', created_at: creeLe || ('2026-01-01T00:00:' + String(i).padStart(2, '0')) });
  await t('13 tarif postérieur au quart ignoré', async () => {
    const c = clientFactice([mk('go', 0, '2026-10-01', 1.5), mk('go', 1, '2026-12-01', 1.7), mk('go', 2, '2027-01-05', 1.9), mk('sp95', 3, '2026-12-01', 1.95), mk('gnr', 4, '2026-11-15', 1.35)]);
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-12-28');
    assert.strictEqual(r.erreur, false); assert.strictEqual(r.tarifs.go.prixVente, 1.7); assert.strictEqual(r.tarifs.go.dateEffet, '2026-12-01');
  });
  await t('14 quart antérieur à tout tarif : aucun tarif actif', async () => {
    const c = clientFactice([mk('go', 1, '2026-12-01', 1.7), mk('sp95', 2, '2026-12-01', 1.95), mk('gnr', 3, '2026-12-01', 1.35)]);
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-06-01');
    assert.strictEqual(r.tarifs.go, null); assert.strictEqual(r.tarifs.sp95, null); assert.strictEqual(r.tarifs.gnr, null);
  });
  await t('31 lecture bornée par la date du quart, sans limite de 24 lignes', async () => {
    const lignes = [mk('go', 0, '2026-01-01', 1.11)];
    for (let i = 1; i <= 30; i++) lignes.push(mk('go', i, '2026-06-' + String(i).padStart(2, '0'), 1.2 + i / 100));
    lignes.push(mk('sp95', 40, '2026-01-01', 1.5), mk('gnr', 41, '2026-01-01', 1.2));
    const c = clientFactice(lignes);
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-02-15');
    assert.strictEqual(r.tarifs.go.prixVente, 1.11);
    c.appels.forEach(q => { assert.deepStrictEqual(q.lte, ['date_effet', '2026-02-15']); assert.ok(q.limite !== null && q.limite < 24, 'limite ' + q.limite); assert.strictEqual(q.table, 'carburant_tarifs_achat'); });
  });
  await t('32 à date d\'effet égale, la ligne la plus récente par created_at', async () => {
    const c = clientFactice([mk('go', 1, '2026-12-01', 1.6, '2026-12-01T08:00:00'), mk('go', 2, '2026-12-01', 1.8, '2026-12-01T09:00:00'), mk('sp95', 3, '2026-12-01', 1.9), mk('gnr', 4, '2026-12-01', 1.3)]);
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-12-28');
    assert.strictEqual(r.tarifs.go.prixVente, 1.8);
  });
  await t('prix de vente nul : tarif actif conservé, prixVente null', async () => {
    const c = clientFactice([mk('go', 1, '2026-12-01', null), mk('sp95', 2, '2026-12-01', 1.9), mk('gnr', 3, '2026-12-01', 1.3)]);
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-12-28');
    assert.ok(r.tarifs.go && r.tarifs.go.prixVente === null);
  });
  await t('erreur de lecture : erreur vraie, aucun tarif inventé', async () => {
    const c = { from() { const a = { select() { return a; }, eq() { return a; }, lte() { return a; }, order() { return a; }, limit() { return a; }, then(res) { return Promise.resolve({ data: null, error: { message: 'x' } }).then(res); } }; return a; } };
    const r = await L.chargerTarifsVenteALaDate(c, 'station-a', '2026-12-28');
    assert.strictEqual(r.erreur, true); assert.strictEqual(r.tarifs.go, null);
  });
  await t('seul prix_vente_par_litre est lu, jamais station_config', async () => {
    const code = srcTarifs.replace(/\/\*[\s\S]*?\*\//, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/station_config|prix_carburants|prix_achat_par_litre/.test(code), 'lecture d\'une autre source');
    assert.ok(/prix_vente_par_litre/.test(code));
  });
  return echecs;
}
const MUTANTS_TARIFS = [
  ['tarif le plus récent pris sans condition de date, filtre retiré (13, 14)', [[".lte('date_effet', dateISO)\n", '\n'], ['M.resoudreTarifActifParmi(data || [], dateISO)', '(data || [])[0]']]],
  ['limite de 24 lignes rétablie, filtre retiré (31)', [[".lte('date_effet', dateISO)\n", '\n'], ['.limit(LIGNES_PAR_CARBURANT)', '.limit(24)']]],
  ['lecture triée à l\'envers (32)', [[".order('created_at', { ascending: false })", ".order('created_at', { ascending: true })"]]],
  ['tri de date à l\'envers, sans résolution', [[".order('date_effet', { ascending: false })", ".order('date_effet', { ascending: true })"], ['M.resoudreTarifActifParmi(data || [], dateISO)', '(data || [])[0]']]],
  ['prix lu dans une autre source (Q1)', [[".from('carburant_tarifs_achat')", ".from('station_config')"], [".select('date_effet, prix_vente_par_litre,", ".select('date_effet, prix_carburants,"]]],
];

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
function suiteChargement(srcM, srcT, srcC) {
  return suite((t) => {
    t('33 le moteur Carburants, chargé en contexte vide, ne fait rien (aucune requête, aucun DOM, aucun minuteur)', () => assert.deepStrictEqual(effetsAuChargement(srcC), []));
    t('33b nexus-verify-moteur.js : même preuve', () => assert.deepStrictEqual(effetsAuChargement(srcM), []));
    t('33c nexus-verify-tarifs-donnees.js : même preuve (chargé après le moteur Carburants)', () => assert.deepStrictEqual(effetsAuChargement(srcC + '\n' + srcT), []));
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
  const fn = ['function lireLitragesVente()', 'function lireMontantVente()', 'function calculerVentePiste()'].map(m => bloc(page, m)).join('\n');
  const cas = [
    { l: [1200, 1800, 0], m: '4005,00', legacy: null, fige: null, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    { l: [0, 0, 0], m: '', legacy: 120.5, fige: null, mois: null },
    { l: [100, 200, 0], m: '', legacy: null, fige: null, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    { l: [100, 200, 50], m: '', legacy: null, fige: { go: 1.6, sp: 1.8, gnr: 1.2 }, mois: { go: 1.7, sp: 1.95, gnr: 1.35 } },
    { l: [0, 0, 0], m: '', legacy: null, fige: null, mois: null },
    { l: [10.5, 0, 0], m: '18,5', legacy: 99, fige: null, mois: null },
  ];
  return cas.map(c => {
    const v = { v_litrage_go: String(c.l[0]).replace('.', ','), v_litrage_sp: String(c.l[1]), v_litrage_gnr: String(c.l[2]), v_montant_piste: c.m };
    const ctx = { document: { getElementById: id => ({ value: v[id] }) }, numFR: x => (x == null ? NaN : parseFloat(String(x).trim().replace(',', '.'))), VENTE_PISTE_LEGACY: c.legacy, PRIX_CARBURANT_FIGE_AUDIT: c.fige, PRIX_CARBURANTS_MOIS: c.mois };
    vm.createContext(ctx); vm.runInContext(fn + ';this.r=calculerVentePiste();', ctx);
    return JSON.parse(JSON.stringify(ctx.r));
  });
}
function corpsUpsert(page) {
  const d = page.indexOf("from('audits_caisse').upsert({"), e = page.indexOf("}, { onConflict: 'site,date,quart' });", d);
  assert.ok(d !== -1 && e > d);
  return page.slice(d, e).split('\n').map(l => l.replace(/\/\/.*$/, '').trim()).filter(Boolean).join(' ');
}
const sha1 = (s) => require('crypto').createHash('sha1').update(s).digest('hex');
const SHA_UPSERT = '340e2a415827b4191288aadf15ab52f9274d8bb8';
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
    t('30 aucune comparaison de date_effet dans Verify', () => { assert.ok(!/date_effet\s*[<>]/.test(page)); assert.ok(!/resoudreTarif\w*\(/.test(page)); });
    t('30b la lecture appelle resoudreTarifActifParmi, sans copie', () => { assert.ok(/M\.resoudreTarifActifParmi\(/.test(SRC_TARIFS)); assert.ok(!/date_effet\s*[<>]/.test(SRC_TARIFS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''))); });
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
    t('22c l\'erreur de lecture est transmise au moteur', () => assert.ok(/tarifsErreur: lus\.erreur/.test(zone)));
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
    t('scripts : moteur Carburants puis lecture des tarifs, après le moteur Verify, sans le gros fichier de données', () => {
      const i1 = page.indexOf('<script src="nexus-verify-moteur.js'), i2 = page.indexOf('<script src="nexus-carburant-moteur.js'), i3 = page.indexOf('<script src="nexus-verify-tarifs-donnees.js');
      assert.ok(i1 > 0 && i2 > i1 && i3 > i2);
      assert.ok(!/nexus-carburant-donnees\.js/.test(page.slice(0, page.indexOf('</head>'))), 'le gros fichier de données ne se charge pas ici');
    });
  });
}

(async () => {
  const baseT = await suiteTarifs(chargerTarifs(SRC_TARIFS), SRC_TARIFS);
  assert.deepStrictEqual(baseT, [], 'tarifs : ' + baseT.join('\n'));
  ok('tarifs : lecture bornée par la date du quart, une seule résolution (13, 14, 31, 32)');
  for (const [nom, muts] of MUTANTS_TARIFS) {
    let src = SRC_TARIFS; muts.forEach(([de, vers]) => { src = muter(src, de, vers); });
    let echecs;
    try { echecs = await suiteTarifs(chargerTarifs(src), src); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs = [String(e.message)]; }
    exigerRouge('tarifs : ' + nom, echecs);
  }
  const e1 = suitePageSources(PAGE, SRC_MOTEUR);
  assert.deepStrictEqual(e1, [], 'page : ' + e1.join('\n'));
  ok('page : une seule voix, bloc non bloquant, jetons --t-*, règles de caisse inchangées');
  const e2 = suiteChargement(SRC_MOTEUR, SRC_TARIFS, SRC_CARB);
  assert.deepStrictEqual(e2, [], 'chargement : ' + e2.join('\n'));
  ok('33 : aucun effet de bord au chargement du moteur Carburants, du moteur Verify et de la lecture des tarifs');
  const MP = [
    ['second calcul recopié dans la page (19)', 'const COHERENCE_TARIFS_PAR_DATE = new Map();', 'const COHERENCE_TARIFS_PAR_DATE = new Map(); const attendu = go_l * prix.go;'],
    ['seuil en dur dans la page (20)', 'let COHERENCE_SEQ = 0;', 'let COHERENCE_SEQ = 0; const SEUIL = 100;'],
    ['seconde comparaison de date_effet dans la page (30)', 'let COHERENCE_SEQ = 0;', 'let COHERENCE_SEQ = 0; const ok2 = t => t.date_effet > d;'],
    ['alerte qui désactive le bouton (17)', "conteneur.setAttribute('data-etat', res.etat);", "conteneur.setAttribute('data-etat', res.etat); document.getElementById('btnCalculer').disabled = true;"],
    ['alerte native dans le bloc (17)', "conteneur.setAttribute('data-etat', res.etat);", "conteneur.setAttribute('data-etat', res.etat); alert('x');"],
    ['recalcul attendu avant l\'enregistrement (17b)', 'majCoherenceLitrageMontant(); // recalcul, jamais bloquant (aucun await)', 'await majCoherenceLitrageMontant(); // recalcul, jamais bloquant (aucun await)'],
    ['bouton de validation désactivé (18)', "document.getElementById(`validationForm-${idx}-${type}`).classList.toggle('open');", "document.getElementById(`validationForm-${idx}-${type}`).classList.toggle('open'); btn.disabled = true;"],
    ['panneau sans bloc (27)', 'afficherCoherenceLitrageMontant(document.getElementById(`coherenceValidation-${idx}`)', '(document.getElementById(`coherenceValidation-${idx}`)'],
    ['erreur de lecture avalée (22)', 'tarifsErreur: lus.erreur', 'tarifsErreur: false'],
    ['état ouvert conservé (28)', 'conteneur.innerHTML = NexusVerifyMoteur.rendreBlocCoherenceHtml(', "conteneur.dataset.ouvert = '1'; conteneur.innerHTML = NexusVerifyMoteur.rendreBlocCoherenceHtml("],
    ['date du jour au lieu de la date du quart', "dateQuart: document.getElementById('v_date').value,", "dateQuart: new Date().toISOString().slice(0, 10),"],
    ['comparaison sur vente_piste (3)', 'const m = lireMontantVente();', 'const m = calculerVentePiste().vente_piste;'],
    ['couleur en dur dans le bloc (29)', '.coherence .coh-titre{color:var(--t-amber); font-weight:700;}', '.coherence .coh-titre{color:#F5A623; font-weight:700;}'],
    ['alias --t-* avec couleur en dur (29)', '--t-amber:var(--amber);', '--t-amber:#F5A623;'],
    ['calculerVentePiste modifiée (21)', 'vente: montant_piste, litrageSaisi, montantSaisi: true, bloque: false', 'vente: montant_piste, litrageSaisi, montantSaisi: true, bloque: true'],
    ['ligne attenduPiste modifiée (21)', LIGNE_ATTENDU, LIGNE_ATTENDU.replace('- remise_cuve', '+ remise_cuve')],
    ['champ de l\'upsert retiré (21)', '        ecart_piste, ecart_boutique, ecart_total,\n        ecart_piste_origine', '        ecart_boutique, ecart_total,\n        ecart_piste_origine'],
    ['gros fichier de données chargé dans Verify', '<script src="nexus-verify-tarifs-donnees.js', '<script src="nexus-carburant-donnees.js?v=20261214p5"></script>\n<script src="nexus-verify-tarifs-donnees.js'],
  ];
  MP.forEach(([nom, de, vers]) => exigerRouge('page : ' + nom, suitePageSources(muter(PAGE, de, vers), SRC_MOTEUR)));
  exigerRouge('moteur : style inline dans le rendu (29)', suitePageSources(PAGE, muter(SRC_MOTEUR, '<p class="coh-titre">', '<p style="color:#fff" class="coh-titre">')));
  exigerRouge('33 : écriture du DOM ajoutée au chargement du moteur Carburants', suiteChargement(SRC_MOTEUR, SRC_TARIFS, muter(SRC_CARB, 'global.NexusCarburantMoteur = {', "document.title = 'x'; global.NexusCarburantMoteur = {")));
  exigerRouge('33 : minuteur ajouté au chargement du moteur Carburants', suiteChargement(SRC_MOTEUR, SRC_TARIFS, muter(SRC_CARB, 'global.NexusCarburantMoteur = {', 'setTimeout(function () {}, 1); global.NexusCarburantMoteur = {')));
  exigerRouge('33 : requête ajoutée au chargement du moteur Verify', suiteChargement(muter(SRC_MOTEUR, 'global.NexusVerifyMoteur = {', "fetch('x'); global.NexusVerifyMoteur = {"), SRC_TARIFS, SRC_CARB));
  // même version du moteur Verify sur toutes les pages qui le chargent, et bumpée
  const pages = fs.readdirSync(DIR).filter(f => /^NEXUS-.*\.html$/.test(f)).filter(f => /nexus-verify-moteur\.js/.test(lire(f)));
  const versions = new Set(); pages.forEach(f => { const m = /nexus-verify-moteur\.js\?v=([^"]+)"/.exec(lire(f)); if (m) versions.add(m[1]); });
  assert.strictEqual(versions.size, 1, 'versions du moteur Verify : ' + [...versions].join(', '));
  assert.ok(![...versions][0].startsWith('20261129'), 'version non bumpée');
  ok('?v= du moteur Verify identique sur ' + pages.length + ' pages, bumpé');
  console.log('\nVERIFY-COHERENCE-LITRAGE-MONTANT : ' + nbOk + ' épreuves, ' + nbMutants + ' mutants tués.');
})().catch(e => { console.error(e); process.exit(1); });
