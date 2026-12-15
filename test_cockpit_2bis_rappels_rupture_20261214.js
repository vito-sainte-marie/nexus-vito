// Cockpit 2-bis (Guardian 7710890506 puis 7710958708) : (1) la date du comptage sur la carte de rupture ; (2) l'échéance réelle des rappels et, pour une série de même texte, la seule prochaine échéance.
// Données fictives uniquement. Aucune requête ajoutée : le regroupement est pur, après la lecture existante.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

function charger(dossier) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error });
  g.window = g; g.globalThis = g;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js'].forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  return g;
}
const R = (id, texte, ech) => ({ id, texte, date_echeance: ech, fait: false, site: 'site-fictif' });
const AUJ = '2026-12-14';
const cartes = (g, rows) => g.NexusConseiller.regrouperRappels(rows.map((r) => g.NexusConseiller.normaliserRappel(r, AUJ)), AUJ);
const ST = (d, ids) => ({ article: 'A' + ids, categorie: 'C', stock_date: d });
const TX = 'Passation de commande fournisseurs';

function rendu(dossier) {   // la vraie carteAction de Cockpit, avec les seuls décors dont elle a besoin
  const g = charger(dossier), page = lire('NEXUS-Cockpit-v2.html', dossier);
  Object.assign(g, { MOTEUR_LABEL: { rappel: 'Rappel' }, classeEtat: () => '', NexusBadgeEtat: { classeCarte: () => '', rendu: () => '' }, preuveAffichee: (p) => p.preuve || '', actionBrevePlan: (p) => p.libelleAction || 'Traiter cette action', NexusConseillerDonnees: { dependancesAffichables: () => [] }, valeurPlan: () => null, montantHtml: () => '', texteFrHtml: (x) => x, contextePlan: () => '', quiHtml: () => '', metaPlan: () => '' });
  vm.runInContext(corps(page, 'function echeanceEtSource') + '\n' + corps(page, 'function corpsPlan') + '\n' + corps(page, 'function infosTechniques') + '\n' + corps(page, 'function carteAction') + '\nthis.__carte = carteAction;', g);
  return { g, html: (p) => g.__carte(p, 0, false) };
}

(async () => {
  const g = charger(__dirname);
  // ---- (1) La date du comptage sur la carte de rupture
  const N = g.NexusConseiller;
  const anc = N.normaliserRuptureReelle(Array.from({ length: 9 }, (_, i) => ST('2026-11-25', i)), false);
  ok(anc.decision === '9 références comptées à zéro le 25/11 : à recompter.', 'carte ancienne : « 9 références comptées à zéro le 25/11 : à recompter. »');
  const mixte = N.normaliserRuptureReelle([ST('2026-11-25', 1), ST('2026-11-30', 2), ST('2026-11-27', 3)], false);
  ok(mixte.decision === '3 références comptées à zéro du 25/11 au 30/11 : à recompter.', 'dates variées : « du 25/11 au 30/11 »');
  ok(N.normaliserRuptureReelle([ST('2026-12-10', 1)], true).decision === '1 référence comptée à zéro le 10/12.', 'carte récente : la date y est aussi, au singulier');
  ok(N.normaliserRuptureReelle([{ article: 'X', categorie: 'C' }], false).decision === '1 référence comptée à zéro : à recompter.', 'sans date connue : aucune date inventée');

  // ---- (2) Échéance réelle et série : la prochaine échéance seule (Guardian 7710958708). Données fictives.
  const J = (k) => new Date(Date.UTC(2026, 11, 14 + k)).toISOString().slice(0, 10);          // jour AUJ + k
  const fr = (k) => J(k).slice(8, 10) + '/' + J(k).slice(5, 7);
  const urg = (k) => g.NexusConseiller.normaliserRappel(R('u' + k, TX, J(k)), AUJ).urgence;
  ok(urg(0) === 'Aujourd\u2019hui', 'échéance du jour : « Aujourd\u2019hui »');
  ok(urg(-2) === 'En retard depuis le ' + fr(-2), 'rappel à J-2 : « En retard depuis le ' + fr(-2) + ' »');
  ok(urg(3) === 'Cette semaine' && urg(7) === 'Cette semaine', 'rappel à J+3 et à J+7 : « Cette semaine »');
  ok(urg(8) === 'Le ' + fr(8) && urg(11) === 'Le ' + fr(11), 'à J+8 et J+11 : « Le JJ/MM », jamais « Cette semaine »');
  ok(g.NexusConseiller.normaliserRappel(R('x', TX, J(5)), null).urgence === 'Le ' + fr(5), 'jour de la station inconnu : la date seule, aucun délai deviné');
  ok(g.NexusConseiller.normaliserRappel(R('x', TX, null), AUJ).urgence === 'Sans échéance', 'sans échéance : « Sans échéance » (3a), jamais « Cette semaine »');
  const serie = cartes(g, [R('s4', TX, J(47)), R('s1', TX, J(5)), R('s3', TX, J(33)), R('s2', TX, J(19))]);
  ok(serie.length === 1 && serie[0].urgence === 'Cette semaine' && serie[0].rappelId === 's1' && serie[0].decision === TX, 'série à J+5, J+19, J+33, J+47 : UNE carte « Cette semaine », sans « × N »');
  ok(serie[0].pourquoi.includes('Puis le ' + fr(19) + ', le ' + fr(33) + ', le ' + fr(47) + '.') && serie[0].rappelsSuivants.map((x) => x.id).join() === 's2,s3,s4', 'le détail dit « Puis le JJ/MM, le JJ/MM, le JJ/MM » et garde les identifiants des suivants');
  const groupes = (rows) => g.NexusClassement.ordonnerPlans(cartes(g, rows), AUJ).filter((p) => g.NexusClassement.classerPlan(p, AUJ).groupe === 'organiser');
  ok(groupes([R('s1', TX, J(5)), R('s2', TX, J(19)), R('s3', TX, J(33)), R('s4', TX, J(47))]).length === 1, 'compte Organiser : 1 pour la série de quatre');
  ok(g.NexusClassement.classerPlan(serie[0], AUJ).palier === 'P3', 'la carte de la série reste classée par le module de 2a (moteur rappel, P3)');
  ok(cartes(g, [R('1', TX, J(3))])[0].urgence === 'Cette semaine', 'rappel seul à J+3 : une carte « Cette semaine »');
  const retard = cartes(g, [R('r', TX, J(-2)), R('f1', TX, J(6)), R('f2', TX, J(26))]);
  ok(retard.length === 1 && retard[0].rappelId === 'r' && retard[0].urgence === 'En retard depuis le ' + fr(-2) && retard[0].rang === 1 && /RETARD/.test(retard[0].etat), 'un retard passe avant la suite : la carte est le retard, la suite est dite dans le détail');
  ok(cartes(g, [R('1', TX, J(8))]).length === 0, 'un rappel seul à J+8, sans retard : hors des comptes d\u2019Organiser (aucune carte)');
  ok(cartes(g, [R('1', TX, J(7))]).length === 1, 'à J+7 : encore une carte (bord)');
  ok(cartes(g, [R('1', TX, J(30)), R('2', TX, J(44))]).length === 0, 'une série dont la prochaine est à plus de 14 jours : aucune carte');
  const diff = cartes(g, [R('1', TX, J(5)), R('2', 'Autre texte', J(6)), R('3', 'Passation', J(7))]);
  ok(diff.length === 3 && diff.every((c) => !c.rappelsSuivants), 'des textes différents (casse comprise) ne forment pas de série');
  ok(cartes(g, [R('1', TX, J(5)), R('2', TX, null)])[0].pourquoi.includes('Puis sans échéance.') && cartes(g, [R('1', TX, null), R('2', TX, J(5))])[0].rappelId === '2', 'sans échéance : après les dates ; la prochaine échéance datée passe avant');
  const ord = (rows) => g.NexusClassement.ordonnerPlans(cartes(g, rows), AUJ).map((c) => c.candidate_id).join();
  ok(ord([R('b', TX, J(5)), R('a', 'Z', J(5)), R('c', TX, J(19))]) === ord([R('c', TX, J(19)), R('a', 'Z', J(5)), R('b', TX, J(5))]), 'ordre stable : le même résultat quel que soit l\u2019ordre de lecture');
  const rd = rendu(__dirname), html = rd.html(serie[0]);
  ok((html.match(/class="plan-rappel-fait"/g) || []).length === 1 && html.includes('data-rappel-id="s1"'), '« Marquer comme fait » agit sur l\u2019échéance affichée (son identifiant), un seul bouton');
  ok(/Échéance : Le \d\d\/\d\d/.test(rd.html(serie[0]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace('Échéance :  ', 'Échéance : ')) || html.includes('Échéance : ' + serie[0].urgence) || html.includes('class="plan-etat">' + serie[0].urgence), 'la carte affiche l\u2019échéance réelle (une seule fois : dans la pastille quand elle y est, sans la répéter dans la méta)');
  ok(html.includes('Puis le ' + fr(19)), 'le détail dépliable de la carte porte la suite de la série');

  // ---- Câblage : aucune requête de plus, aucune écriture
  const page = lire('NEXUS-Cockpit-v2.html'), pc = sansComm(page);
  ok(/cStock, rappelsRepartis\.plans, candidatsDatesCourtes\), jourDuClassement\(\)\);/.test(pc), 'Cockpit regroupe les rappels après la lecture existante, avant le classement');
  const fn = sansComm(lire('nexus-conseiller.js')), rg = corps(fn, 'function repartirRappels');
  ok(rg && !/client|\.from\(|\.rpc\(|nexusClient|insert|update|delete/.test(rg), 'le regroupement est pur : ni lecture ni écriture');
  ok(!/regrouperRappels/.test(lire('NEXUS-Brief-v1.html') + lire('NEXUS-App-v1.html') + lire('nexus-conseiller-donnees.js')), 'Pulse, Brief et les chargeurs partagés ne regroupent rien');

  // ---- Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function vu(nom, fichier, a, b, test) {
    const tmp = fs.mkdtempSync('/tmp/mut2bis-');
    try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b));
      let r; try { r = await test(tmp); } catch (e) { r = true; } ok(r === true, 'mutant « ' + nom + ' » : détecté'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const SER = [R('s1', TX, J(5)), R('s2', TX, J(19)), R('s3', TX, J(33)), R('s4', TX, J(47))];
  const C0 = "joursEntreRappel(tete.dateEcheance, aujourdhui) > RAPPEL_SEUIL_ORGANISER_JOURS";
  await vu('la date disparaît de la carte ancienne', 'nexus-conseiller.js', "`${titre}${quand ? ' ' + quand : ''} : à recompter.`", '`${titre} : à recompter.`', async (d) => charger(d).NexusConseiller.normaliserRuptureReelle([ST('2026-11-25', 1)], false).decision !== '1 référence comptée à zéro le 25/11 : à recompter.');
  await vu('la date disparaît de la carte récente', 'nexus-conseiller.js', "`${titre}${quand ? ' ' + quand : ''}.`", '`${titre}.`', async (d) => charger(d).NexusConseiller.normaliserRuptureReelle([ST('2026-12-10', 1)], true).decision !== '1 référence comptée à zéro le 10/12.');
  await vu('plus de « du … au … »', 'nexus-conseiller.js', "`du ${fr(dates[0])} au ${fr(dates[dates.length - 1])}`", '`le ${fr(dates[0])}`', async (d) => !/du 25\/11 au 30\/11/.test(charger(d).NexusConseiller.normaliserRuptureReelle([ST('2026-11-25', 1), ST('2026-11-30', 2)], false).decision));
  await vu('« Cette semaine » jusqu\'à 8 jours', 'nexus-conseiller.js', 'RAPPEL_SEUIL_SEMAINE_JOURS = 7', 'RAPPEL_SEUIL_SEMAINE_JOURS = 8', async (d) => charger(d).NexusConseiller.normaliserRappel(R('x', TX, J(8)), AUJ).urgence === 'Cette semaine');
  await vu('« Cette semaine » jusqu\'à 6 jours', 'nexus-conseiller.js', 'RAPPEL_SEUIL_SEMAINE_JOURS = 7', 'RAPPEL_SEUIL_SEMAINE_JOURS = 6', async (d) => charger(d).NexusConseiller.normaliserRappel(R('x', TX, J(7)), AUJ).urgence !== 'Cette semaine');
  await vu('tout reste « Cette semaine »', 'nexus-conseiller.js', "urgence: urgenceRappel(r.date_echeance, aujourdhui), nature", "urgence: 'Cette semaine', nature", async (d) => charger(d).NexusConseiller.normaliserRappel(R('x', TX, J(30)), AUJ).urgence === 'Cette semaine');
  await vu('le retard ne dit plus depuis quand', 'nexus-conseiller.js', "return 'En retard depuis le ' + frJourRappel(echeance);", "return 'Maintenant';", async (d) => !/depuis le/.test(charger(d).NexusConseiller.normaliserRappel(R('x', TX, J(-2)), AUJ).urgence));
  await vu('le jour même n\'est plus « Aujourd\u2019hui »', 'nexus-conseiller.js', "if (j === 0) return 'Aujourd\\u2019hui';", "if (j === 0) return 'Cette semaine';", async (d) => charger(d).NexusConseiller.normaliserRappel(R('x', TX, J(0)), AUJ).urgence !== 'Aujourd\u2019hui');
  await vu('la série n\'est plus regroupée', 'nexus-conseiller.js', "const cle = String(c.decision);", "const cle = String(c.decision) + c.rappelId;", async (d) => cartes(charger(d), [R('1', TX, J(1)), R('2', TX, J(5))]).length !== 1);
  await vu('la série prend la dernière échéance', 'nexus-conseiller.js', "const m = x.membres.slice().sort(tri)", "const m = x.membres.slice().sort(tri).reverse()", async (d) => cartes(charger(d), SER)[0].rappelId !== 's1');
  await vu('la série ne dit plus la suite', 'nexus-conseiller.js', "pourquoi: `${tete.pourquoi} Puis ${dates.join(', ')}.`,", "pourquoi: tete.pourquoi,", async (d) => !cartes(charger(d), SER)[0].pourquoi.includes('Puis le'));
  await vu('la série perd les identifiants des suivants', 'nexus-conseiller.js', "rappelsSuivants: suite.map(", "rappelsSuivants: suite.slice(1).map(", async (d) => cartes(charger(d), SER)[0].rappelsSuivants.length !== 3);
  await vu('les textes différents se regroupent', 'nexus-conseiller.js', "const cle = String(c.decision);", "const cle = 'x';", async (d) => cartes(charger(d), [R('1', TX, J(5)), R('2', 'Autre', J(6))]).length !== 2);
  await vu('un rappel à 8 jours compte', 'nexus-conseiller.js', C0, 'joursEntreRappel(tete.dateEcheance, aujourdhui) > 99', async (d) => cartes(charger(d), [R('1', TX, J(8))]).length !== 0);
  await vu('un rappel à 7 jours disparaît', 'nexus-conseiller.js', C0, 'joursEntreRappel(tete.dateEcheance, aujourdhui) > 6', async (d) => cartes(charger(d), [R('1', TX, J(7))]).length !== 1);
  await vu('un retard est caché derrière la suite', 'nexus-conseiller.js', "|| String(a.dateEcheance || '').localeCompare(String(b.dateEcheance || ''))", "|| String(b.dateEcheance || '').localeCompare(String(a.dateEcheance || ''))", async (d) => cartes(charger(d), [R('r', TX, J(-2)), R('f1', TX, J(6))])[0].rappelId !== 'r');
  await vu('le bouton agit sur un autre rappel', 'NEXUS-Cockpit-v2.html', 'data-rappel-id="${p.rappelId}">✓ Marquer', 'data-rappel-id="${(p.rappelsSuivants || [{ id: p.rappelId }])[0].id}">✓ Marquer', async (d) => !rendu(d).html(cartes(charger(d), SER)[0]).includes('data-rappel-id="s1"'));
  await vu('Cockpit ne regroupe plus', 'NEXUS-Cockpit-v2.html', 'NexusConseiller.repartirRappels(candidatsRappels, jourDuClassement())', 'NexusConseiller.regrouperRappels(candidatsRappels, 0)', async (d) => !/repartirRappels\(candidatsRappels, jourDuClassement\(\)\)/.test(lire('NEXUS-Cockpit-v2.html', d)));
  await vu('le regroupement lit la base', 'nexus-conseiller.js', "const liste = (candidats || []).filter(Boolean), series", "nexusClient.from('rappels'); const liste = (candidats || []).filter(Boolean), series", async (d) => /nexusClient|\.from\(/.test(corps(sansComm(lire('nexus-conseiller.js', d)), 'function repartirRappels')));
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
