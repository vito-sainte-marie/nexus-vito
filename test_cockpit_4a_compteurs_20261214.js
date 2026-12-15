// Cockpit, lot 4a : compteurs justes (Guardian 7714151986 A1 à A6, 7715149903). Données fictives uniquement ; aucune lecture, aucune écriture.
const fs = require('fs'), path = require('path'), os = require('os');
const assert = require('assert');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

function epreuves(dir) {
  // La valeur 21 vit dans nexus-periodes.js seul (lot R3c) : le module de périodes est chargé avant le cycle, comme dans la page.
  const hadWin = 'window' in globalThis; if (!hadWin) globalThis.window = globalThis; require(path.join(dir, 'nexus-periodes.js')); if (!hadWin) delete globalThis.window;
  const Cy = require(path.join(dir, 'nexus-conseiller-cycle.js'));
  const AUJ = '2026-12-14';
  const periodes = [{ debut: '2026-09-01', fin: '2026-09-30', duree: 30 }, { debut: '2026-11-01', fin: '2026-11-30', duree: 30 }, { debut: '2026-12-01', fin: '2026-12-10', duree: 10 }];
  const D = (article, ca, d, f, extra) => Object.assign({ candidate_id: 'LIVE-' + article, article, categorie: 'Cat', ca_reference: ca, periode_reference_debut: d, periode_reference_fin: f }, extra || {});
  const cle = (p, art) => `${p.debut}|${p.fin}|Cat|${art}`;
  const dec = [D('a', 1000, '2026-10-01', '2026-10-31'), D('b', 1000, '2026-10-01', '2026-10-31'), D('c', 1000, '2026-10-01', '2026-10-31'), D('d', 1000, '2026-10-01', '2026-10-31'), D('e', 1000, '2026-10-01', '2026-10-31'), D('f', 1000, '2026-10-01', '2026-10-31')];
  const p1 = periodes[1];
  const ca = { [cle(periodes[0], 'a')]: 5000, [cle(p1, 'a')]: 700, [cle(p1, 'b')]: 1200, [cle(p1, 'c')]: 800, [cle(p1, 'd')]: 1000, [cle(p1, 'f')]: 705 };
  const m = Cy.mesurerDecisions(dec, periodes, ca, AUJ), par = (a) => m.find((x) => x.decision.article === a);
  ok(par('a').etat === 'reexaminer' && Math.abs(par('a').evolution + 0.3) < 1e-9, 'évolution de -30 % pile : À réexaminer (borne incluse, SEUIL_BAISSE du moteur)');
  ok(par('f').etat === 'observation', '-29,5 % : En observation (juste au-dessus du seuil)');
  ok(par('b').etat === 'favorable' && par('d').etat === 'favorable', 'positive ou nulle : Favorable');
  ok(par('c').etat === 'observation', '-20 % : En observation (entre les deux)');
  ok(par('e').etat === 'attente' && par('e').periodeResultat === null, 'article absent de la période comparable : En attente de mesure');
  ok(Cy.mesurerDecisions([D('z', 1000, '2026-12-01', '2026-12-10')], periodes, ca, AUJ)[0].etat === 'attente', 'aucune période ultérieure comparable : En attente de mesure');
  ok(Cy.mesurerDecisions([D('x', null, '2026-10-01', '2026-10-31')], periodes, ca, AUJ).length === 0 && Cy.mesurerDecisions([D('y', 0, '2026-10-01', '2026-10-31')], periodes, { [cle(periodes[1], 'y')]: 5 }, AUJ)[0].etat === 'attente', 'sans référence : aucun état inventé ; référence nulle : jamais une division par zéro');
  ok(Cy.mesurerDecisions(dec, periodes, ca, AUJ).filter(Cy.estAReexaminer).length === 1, 'le compteur de Suivre = le nombre de décisions À réexaminer (1 ici)');
  // ancienneté : fin de période de résultat plus de 21 jours avant le jour de la station
  // période de résultat 01/11 au 30/11 : le 14/12 est à 14 jours
  ok(par('a').ancienne === false, 'mesure finie il y a 14 jours : pas ancienne');
  ok(Cy.mesurerDecisions(dec, periodes, ca, '2026-12-21')[0].ancienne === false && Cy.mesurerDecisions(dec, periodes, ca, '2026-12-22')[0].ancienne === true, 'ancienne au-delà de 21 jours (21 : non ; 22 : oui)');
  ok(Cy.mesurerDecisions(dec, periodes, ca, null)[0].ancienne === false && Cy.ANCIENNETE_MESURE_JOURS === 21, 'jour de station inconnu : aucun jugement ; critère nommé à 21');
  ok(/du 01\/11 au 30\/11/.test(Cy.phraseMesure(par('a'))) && !/ancienne/.test(Cy.phraseMesure(par('a'))), 'la phrase dit la période mesurée');
  ok(/ancienne/.test(Cy.phraseMesure(Cy.mesurerDecisions(dec, periodes, ca, '2027-01-30')[0])), 'une mesure ancienne est dite telle');
  ok(Cy.phraseMesure(par('e')) === 'Pas encore de période comparable.', 'en attente : le dit, sans date inventée');
  const att = Cy.candidatsEnAttente(m);
  ok(att.has('LIVE-e') && !att.has('LIVE-a') && !att.has('LIVE-b'), 'A2 : seul l\'article dont la mesure est attendue reste écarté ; une fois mesuré il peut revenir');
  const copie = JSON.stringify(dec); Cy.mesurerDecisions(dec, periodes, ca, AUJ); ok(JSON.stringify(dec) === copie, 'la mesure ne modifie rien');
  return { reex: par('a').etat, nb: m.length };
}
const R0 = epreuves(__dirname);

// ---- Câblage statique de la page
const pc = sansComm(lire('NEXUS-Cockpit-v2.html')), rep = pc.split('function repartition')[1].split('return r;')[0];
ok(/agir: r\.groupes\.agir\.plans\.filter\(\(\{ p \}\) => !planUrgent\(p\)\)\.length \+ r\.groupes\.agir\.signaux\.filter\(s => !signalUrgent\(s\)\)\.length/.test(rep), 'A1 : une urgence est comptée une fois, dans son bloc, pas dans Agir');
ok(/suivre: mesuresDecisions\(\)\.filter\(NexusCycle\.estAReexaminer\)\.length/.test(rep), 'A5 : le compteur de Suivre = les décisions À réexaminer');
ok(/horsCockpit\(p, jour0\)\) return;/.test(rep) && /selectionnerDeveloppement\(/.test(rep), 'A2 à A4 : plans hors Cockpit écartés ; Développer par le module de classement');
ok(!/MEILLEUR_SUCCES/.test(rep) && !/BOUCLAGE_N/.test(rep), 'le succès et le bouclage ne sont plus dans les comptes');
ok(/PLANS_ACTION\.filter\(p => !p\.validable \|\| \(!actionNotee\(p\) && !enAttente\.has\(p\.candidate_id\)\)\)/.test(pc), 'A2 : écarté seulement tant que la mesure est attendue');
ok(/ventesEnRetard\(\)/.test(pc.split('function noteVentesAnciennes')[1].split('function signauxObservationHtml')[0]) && /en_retard/.test(pc.split('function ventesEnRetard')[1].split('function noteVentesAnciennes')[0]) && /Recommandations issues des ventes du \$\{jm\(debut\)\} au \$\{jm\(fin\)\}, à vérifier sur la situation actuelle\./.test(pc), 'A6 : import en retard, Développer le dit avec la période des ventes');
ok(/if \(g === 'developper'\) corps = noteVentesAnciennes/.test(pc) && /Signaux en observation \(\$\{l\.length\}\), hors compte/.test(pc), 'A5 : signaux C/D/anciens repliés, hors compte ; A6 posé dans Développer');
ok(/RAPPEL_SEUIL_ORGANISER_JOURS = 7/.test(lire('nexus-conseiller.js')), 'A1 : un rappel à plus de 7 jours va dans « À venir »');
ok(!/\.from\(|\.rpc\(|insert\(|update\(|upsert\(|delete\(/.test(sansComm(lire('nexus-conseiller-cycle.js'))), 'le module de mesure ne lit ni n\'écrit rien');
ok(/R2-BAISSE': \{ cle: 'perte', libelle: "Baisse de chiffre d'affaires" \}/.test(lire('nexus-impact-natures.js')) && !/Perte constat/.test(lire('nexus-impact-natures.js')), 'libellé R2 : « Baisse de chiffre d\'affaires », jamais « Perte constatée »');
ok(/\$\{d\.rule_id === 'R2-BAISSE' \? '' : '\+'\}/.test(lire('NEXUS-Journal-v1.html')), 'Journal : pas de « + » devant une baisse');
ok(/baisse de chiffre d'affaires du même ordre/.test(lire('NEXUS-Centre-Intelligence-v1.html')) && /à durée égale/.test(lire('NEXUS-Centre-Intelligence-v1.html')) && !/une perte supplémentaire/.test(lire('NEXUS-Centre-Intelligence-v1.html')), 'Centre d\'Intelligence : « baisse de chiffre d\'affaires à durée égale », jamais « perte »');
ok(/IMPORT_CADENCE = data;\s*renderPlansAction\(\);/.test(pc), '4a-bis : la réponse de la cadence arrive après le premier rendu, elle relance le rendu des groupes (cause de l\'absence du bandeau en Production)');
// ouverture : aucune requête nouvelle dans la page
let avant = null; try { avant = require('child_process').execSync('git show origin/production:NEXUS-Cockpit-v2.html', { cwd: __dirname, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { /* arbre construit : pas de dépôt, la comparaison se fait dans le dépôt */ }
const tables = (s) => (s.match(/\.from\('[a-z_]+'\)|\.rpc\('[a-z_]+'/g) || []).sort().join();
ok(avant === null || tables(avant) === tables(lire('NEXUS-Cockpit-v2.html')), 'aucune requête d\'ouverture ajoutée ni retirée (mêmes tables et RPC qu\'en Production)');

// ---- Mutants du module de mesure
const MUT = [
  ['seuil de réexamen à -29 %', ['const SEUIL_REEXAMEN = -0.30;', 'const SEUIL_REEXAMEN = -0.29;']],
  ['seuil de réexamen strict', ['evolution <= limite', 'evolution < limite']],
  ['une évolution nulle devient observation', ['evolution >= 0 ?', 'evolution > 0 ?']],
  ['ancienneté inclusive', ['age > ancienneteMax()', 'age >= ancienneteMax()']],
  ['l\'attente est comptée à réexaminer', ["out.push({ decision: d, etat: 'attente'", "out.push({ decision: d, etat: 'reexaminer'"]],
  ['candidatsEnAttente prend les mesurées', ["m.etat === 'attente').map", "m.etat !== 'attente').map"]],
  ['référence nulle acceptée', ['!(Number(d.ca_reference) > 0)', 'false']],
  ['sans référence : un état inventé', ['if (!d || d.ca_reference == null ||', 'if (!d ||']],
  ['la période est la même que celle de référence', ["String(x.debut) > String(d.periode_reference_fin) &&", '']],
];
let tue = 0;
// Lot R3c, B9 : la constante de 21 jours est écrite UNE fois (nexus-periodes.js) et lue par le cycle. Deux mutants en plus : la valeur du module de périodes diverge, et le cycle recopie une valeur.
const FICHIER_MUT = { 'ancienneté du module de périodes à 20 jours': 'nexus-periodes.js', 'le cycle recopie la valeur 21': 'nexus-conseiller-cycle.js' };
MUT.push(['ancienneté du module de périodes à 20 jours', ['const FRAICHEUR_MAX_JOURS = 21;', 'const FRAICHEUR_MAX_JOURS = 20;']]);
MUT.push(['le cycle recopie la valeur 21', ['const ancienneteMax = () => {', 'const ancienneteMax = () => { return 20; };\n  const ancienneteMaxLue = () => {']]);
ok(!/\b21\b/.test(sansComm(lire('nexus-conseiller-cycle.js'))), 'B9 : la valeur 21 n\'est écrite nulle part dans le cycle (code hors commentaires) ; elle vit dans nexus-periodes.js seul');
ok(/const FRAICHEUR_MAX_JOURS = 21;/.test(lire('nexus-periodes.js')), 'B9 : la source unique de la valeur est nexus-periodes.js');
for (const [nom, [a, b]] of MUT) {
  const fichier = FICHIER_MUT[nom] || 'nexus-conseiller-cycle.js';
  const src = lire(fichier);
  if (!src.includes(a)) throw new Error('motif absent : ' + nom);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4a-'));
  for (const f of ['nexus-conseiller-cycle.js', 'nexus-periodes.js']) fs.writeFileSync(path.join(tmp, f), f === fichier ? src.replace(a, b) : lire(f));
  let rouge = false; const log = console.log; console.log = () => {}; try { epreuves(tmp); } catch (e) { rouge = true; } console.log = log;
  fs.rmSync(tmp, { recursive: true, force: true });
  ok(rouge, 'mutant « ' + nom + ' » : détecté'); tue++;
}
console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
