// Cockpit 3a (Guardian 7711862050) : ligne repliée « À venir (N) » en fin d'Organiser, hors compte ; « Sans échéance » pour un rappel sans date. Données fictives.
// Aucune requête de plus (le banc de 2d compte toujours le même total), aucune écriture : la liste vient de la lecture des rappels déjà faite.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const AUJ = '2026-12-14', TX = 'Passation de commande fournisseurs';
const J = (k) => new Date(Date.UTC(2026, 11, 14 + k)).toISOString().slice(0, 10);
const R = (id, texte, ech) => ({ id, texte, date_echeance: ech, fait: false });

function charger(d) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error });
  g.window = g; g.globalThis = g;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js'].forEach((f) => vm.runInContext(lire(f, d), g, { filename: f }));
  return g;
}
const repartir = (g, rows) => g.NexusConseiller.repartirRappels(rows.map((r) => g.NexusConseiller.normaliserRappel(r, AUJ)), AUJ);
// La vraie ligne « À venir » de Cockpit : aVenirHtml extraite de la page, avec le tri du module de classement.
function ligne(d, rows) {
  const g = charger(d), page = lire('NEXUS-Cockpit-v2.html', d);
  vm.runInContext("const echapperAVenir = " + page.match(/const echapperAVenir = [^\n]+/)[0].replace(/^const echapperAVenir = /, '') + '\n' + corps(page, 'function aVenirHtml') + '\nthis.__f = (l) => { RAPPELS_A_VENIR = NexusClassement.ordonnerAVenir(l); return aVenirHtml(); };', Object.assign(g, { RAPPELS_A_VENIR: [] }));
  return { g, html: g.__f(repartir(g, rows).aVenir) };
}
const nb = (h, re) => (h.match(re) || []).length;

(async () => {
  const g = charger(__dirname), N = g.NexusConseiller;
  // ---- Répartition : carte ou « À venir »
  const r = repartir(g, [R('a', 'A', J(15)), R('b', 'B', J(14)), R('c', 'C', J(-2)), R('d', 'D', J(3))]);
  ok(r.plans.map((p) => p.rappelId).sort().join() === 'b,c,d' && r.aVenir.map((p) => p.rappelId).join() === 'a', 'J+15 : « À venir » ; J+14, J+3 et un retard : cartes ordinaires');
  ok(N.regrouperRappels([N.normaliserRappel(R('a', 'A', J(15)), AUJ)], AUJ).length === 0, 'regrouperRappels (compte d’Organiser) ne contient pas le rappel à J+15 : hors compte');
  const ser = repartir(g, [R('s1', TX, J(20)), R('s2', TX, J(34)), R('s3', TX, J(48))]);
  ok(ser.plans.length === 0 && ser.aVenir.length === 1 && ser.aVenir[0].rappelId === 's1' && /Puis le/.test(ser.aVenir[0].pourquoi) && ser.aVenir[0].rappelsSuivants.length === 2, 'série lointaine : UNE ligne (la prochaine échéance), les suivantes dites à part');
  const mix = repartir(g, [R('s1', TX, J(11)), R('s2', TX, J(25))]);
  ok(mix.plans.length === 1 && mix.aVenir.length === 0, 'série dont la prochaine est à J+11 : une carte, rien dans « À venir » (les suivantes restent dans son détail)');
  ok(repartir(g, [R('r', TX, J(-2)), R('f', TX, J(30))]).aVenir.length === 0, 'un retard n’est jamais dans « À venir »');
  ok(repartir(g, [R('x', 'Sans date', null)]).plans.length === 1, 'un rappel sans date reste une carte (jamais dans « À venir »)');
  // ---- Libellé sans date
  ok(N.normaliserRappel(R('x', 'T', null), AUJ).urgence === 'Sans échéance' && N.normaliserRappel(R('x', 'T', null), null).urgence === 'Sans échéance', 'sans date : « Sans échéance », jamais « Cette semaine » (jour connu ou non)');
  ok(N.normaliserRappel(R('x', 'T', J(3)), AUJ).urgence === 'Cette semaine', 'avec une date proche : « Cette semaine » inchangé');
  // ---- Tri, dix lignes, bouton
  const lots = Array.from({ length: 13 }, (_, i) => R('id' + String(i).padStart(2, '0'), 'Rappel ' + i, J(60 - i)));   // dates décroissantes en entrée
  const L = ligne(__dirname, lots.slice().reverse().concat([R('zz', 'Même jour', J(48)), R('aa', 'Même jour 2', J(48))]));
  ok(/<summary>À venir \(15\)<\/summary>/.test(L.html), 'le résumé donne le compte réel : « À venir (15) »');
  ok(L.html.startsWith('<details class="a-venir">') && !/ open/.test(L.html.split('>')[0]), 'la ligne est repliée par défaut');
  const premiere = L.html.split('<div class="groupe-reste"')[0], reste = L.html.split('<div class="groupe-reste"')[1] || '';
  ok(nb(premiere, /<li /g) === 10 && nb(reste, /<li /g) === 5, 'dix lignes visibles, puis les 5 autres derrière « Voir les autres »');
  ok(/<button type="button" class="voir-autres"[^>]*data-n="5"[^>]*>Voir les 5 autres<\/button>/.test(L.html), '« Voir les 5 autres » (le même bouton que les groupes)');
  const ids = [...L.html.matchAll(/data-rappel-id="([^"]+)"/g)].map((m) => m[1]);
  ok(ids.length === 15 && new Set(ids).size === 15, 'chaque ligne porte son « Marquer comme fait », avec son identifiant');
  ok(ids.slice(0, 4).join() === 'aa,id12,zz,id11', 'date croissante : les trois du jour le plus proche d\u2019abord (identifiant en départage), puis la date suivante');
  ok(ids.indexOf('aa') < ids.indexOf('zz') && ids.indexOf('aa') === ids.indexOf('aa'), 'à date égale, l’identifiant départage (ordre stable)');
  const ordre = (rows) => ligne(__dirname, rows).html;
  ok(ordre(lots) === ordre(lots.slice().reverse()), 'le rendu ne dépend pas de l’ordre de lecture');
  ok(L.html.includes('class="plan-rappel-fait"') && !/<details[^>]*>\s*<summary>À venir \(0\)/.test(L.html), 'les boutons utilisent la classe de « Marquer comme fait » déjà câblée');
  ok(ligne(__dirname, [R('a', 'A', J(5))]).html === '', 'aucun rappel à venir : aucune ligne');
  const hostile = ligne(__dirname, [R('x"><b>', '<img src=x onerror=1>', J(20))]).html;
  ok(!/<img/.test(hostile) && !/<b>/.test(hostile), 'texte et identifiant hostiles neutralisés');
  const serie = ligne(__dirname, [R('s1', TX, J(20)), R('s2', TX, J(34))]).html;
  ok(nb(serie, /<li /g) === 1 && /puis le \d\d\/\d\d/.test(serie), 'une série : une ligne, la suite dite après la date');

  // ---- Câblage
  const page = lire('NEXUS-Cockpit-v2.html'), pc = sansComm(page);
  ok(/organiser: r\.groupes\.organiser\.plans\.map/.test(pc) && /if \(g === 'organiser'\) corps \+= aVenirHtml\(\);/.test(pc), '« À venir » est ajouté en fin d’Organiser, après les cartes');
  ok(/organiser: r\.groupes\.organiser\.plans\.length \+ \(\(typeof SERVICES_OBSOLETES/.test(pc) && !/RAPPELS_A_VENIR/.test(pc.split('function repartition')[1].split('return r;')[0] || ''), 'le compte d’Organiser ne lit pas la liste « À venir »');
  ok(/RAPPELS_A_VENIR = NexusClassement\.ordonnerAVenir\(rappelsRepartis\.aVenir\);/.test(pc), 'la liste vient de la répartition et du tri du module de classement');
  const f = corps(sansComm(lire('nexus-conseiller.js')), 'function repartirRappels');
  ok(f && !/client|\.from\(|\.rpc\(|insert|update|delete/.test(f), 'la répartition est pure : ni lecture ni écriture');
  const css = page.match(/\.a-venir\{[^\n]*/)[0] + (page.match(/\.a-venir-ligne\{[^\n]*/) || [''])[0];
  ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(css), 'la ligne « À venir » n’emploie que des jetons, aucune couleur en dur');
  ok(/min-height:44px/.test(css), 'cibles de 44 px (résumé et boutons)');
  ok(!/regrouperRappels|repartirRappels/.test(lire('NEXUS-Brief-v1.html') + lire('NEXUS-App-v1.html') + lire('nexus-conseiller-donnees.js')), 'Pulse et Brief ne répartissent rien : seul le libellé « Sans échéance » de normaliserRappel (partagé) y change');

  // ---- Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function vu(nom, fichier, a, b, test) {
    const tmp = fs.mkdtempSync('/tmp/mut3a-');
    try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b));
      let r; try { r = await test(tmp); } catch (e) { r = true; } ok(r === true, 'mutant « ' + nom + ' » : détecté'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const j15 = (d) => repartir(charger(d), [R('a', 'A', J(15))]), j14 = (d) => repartir(charger(d), [R('b', 'B', J(14))]);
  await vu('J+15 reste perdu', 'nexus-conseiller.js', "if (loin) { aVenir.push(carte); return null; }", "if (loin) { return null; }", async (d) => j15(d).aVenir.length !== 1);
  await vu('J+15 reste une carte (compté)', 'nexus-conseiller.js', "if (loin) { aVenir.push(carte); return null; }", "if (loin) { aVenir.push(carte); return carte; }", async (d) => j15(d).plans.length !== 0);
  await vu('J+14 passe dans « À venir »', 'nexus-conseiller.js', "joursEntreRappel(tete.dateEcheance, aujourdhui) > RAPPEL_SEUIL_ORGANISER_JOURS", "joursEntreRappel(tete.dateEcheance, aujourdhui) >= RAPPEL_SEUIL_ORGANISER_JOURS", async (d) => j14(d).aVenir.length !== 0);
  await vu('un retard va dans « À venir »', 'nexus-conseiller.js', "const loin = !!(aujourdhui && tete.dateEcheance && ", "const loin = !!(aujourdhui && tete.dateEcheance && true || ", async (d) => repartir(charger(d), [R('r', 'R', J(-2))]).aVenir.length !== 0);
  await vu('« Sans échéance » redevient « Cette semaine »', 'nexus-conseiller.js', "return 'Sans échéance';", "return 'Cette semaine';", async (d) => charger(d).NexusConseiller.normaliserRappel(R('x', 'T', null), AUJ).urgence !== 'Sans échéance');
  await vu('tri décroissant', 'nexus-conseiller-classement.js', "String(a.dateEcheance || '9999').localeCompare(String(b.dateEcheance || '9999'))", "String(b.dateEcheance || '9999').localeCompare(String(a.dateEcheance || '9999'))", async (d) => ligne(d, lots).html.indexOf('data-rappel-id="id12"') > ligne(d, lots).html.indexOf('data-rappel-id="id11"'));
  await vu('pas de départage stable', 'nexus-conseiller-classement.js', "|| String(a.rappelId).localeCompare(String(b.rappelId)));\n  }\n  function comparerPlan", ");\n  }\n  function comparerPlan", async (d) => { const a = ordreAvec(d, [R('b', 'x', J(20)), R('a', 'y', J(20))]), b = ordreAvec(d, [R('a', 'y', J(20)), R('b', 'x', J(20))]); return a !== b; });
  function ordreAvec(d, rows) { return ligne(d, rows).html; }
  await vu('onze lignes visibles', 'NEXUS-Cockpit-v2.html', "const dix = l.slice(0, 10), reste = l.slice(10);", "const dix = l.slice(0, 11), reste = l.slice(11);", async (d) => nb(ligne(d, lots).html.split('<div class="groupe-reste"')[0], /<li /g) !== 10);
  await vu('plus de « Voir les autres »', 'NEXUS-Cockpit-v2.html', "(reste.length ? `<div class=\"groupe-reste\" hidden>", "(false ? `<div class=\"groupe-reste\" hidden>", async (d) => !/voir-autres/.test(ligne(d, lots).html));
  await vu('compte faux', 'NEXUS-Cockpit-v2.html', "<summary>À venir (${l.length})</summary>", "<summary>À venir (${l.length + 1})</summary>", async (d) => !/À venir \(15\)/.test(ligne(d, lots.concat([R('zz', 'Z', J(48)), R('aa', 'A', J(48))])).html));
  await vu('ligne dépliée par défaut', 'NEXUS-Cockpit-v2.html', '<details class="a-venir"><summary>', '<details class="a-venir" open><summary>', async (d) => /<details class="a-venir" open/.test(ligne(d, lots).html));
  await vu('« Marquer comme fait » perdu', 'NEXUS-Cockpit-v2.html', '<button class="plan-rappel-fait" data-rappel-id="${String(p.rappelId)', '<span data-rappel-id="${String(p.rappelId)', async (d) => !/class="plan-rappel-fait"/.test(ligne(d, lots).html));
  await vu('identifiant du bouton faux', 'NEXUS-Cockpit-v2.html', 'data-rappel-id="${String(p.rappelId).replace', 'data-rappel-id="${String(p.dateEcheance).replace', async (d) => !/data-rappel-id="id12"/.test(ligne(d, lots).html));
  await vu('texte non échappé', 'NEXUS-Cockpit-v2.html', '<span class="a-venir-texte">${echapperAVenir(p.decision)}', '<span class="a-venir-texte">${p.decision}', async (d) => /<img/.test(ligne(d, [R('x', '<img src=x onerror=1>', J(20))]).html));
  await vu('« À venir » avant les cartes', 'NEXUS-Cockpit-v2.html', "if (g === 'organiser') corps += aVenirHtml();", "if (g === 'organiser') corps = aVenirHtml() + corps;", async (d) => !/if \(g === 'organiser'\) corps \+= aVenirHtml\(\);/.test(lire('NEXUS-Cockpit-v2.html', d)));
  await vu('le compte d’Organiser inclut « À venir »', 'NEXUS-Cockpit-v2.html', "organiser: r.groupes.organiser.plans.length + ((typeof SERVICES_OBSOLETES", "organiser: r.groupes.organiser.plans.length + RAPPELS_A_VENIR.length + ((typeof SERVICES_OBSOLETES", async (d) => !/organiser: r\.groupes\.organiser\.plans\.length \+ \(\(typeof SERVICES_OBSOLETES/.test(lire('NEXUS-Cockpit-v2.html', d)));
  await vu('la liste ne passe pas par le module de classement', 'NEXUS-Cockpit-v2.html', "RAPPELS_A_VENIR = NexusClassement.ordonnerAVenir(rappelsRepartis.aVenir);", "RAPPELS_A_VENIR = rappelsRepartis.aVenir;", async (d) => !/ordonnerAVenir\(rappelsRepartis\.aVenir\)/.test(lire('NEXUS-Cockpit-v2.html', d)));
  await vu('la répartition lit la base', 'nexus-conseiller.js', "const aVenir = [];", "const aVenir = []; nexusClient.from('rappels');", async (d) => /nexusClient|\.from\(/.test(corps(sansComm(lire('nexus-conseiller.js', d)), 'function repartirRappels')));
  await vu('couleur en dur', 'NEXUS-Cockpit-v2.html', ".a-venir-date{font:600 11.5px var(--mono); color:var(--text-mid)}", ".a-venir-date{font:600 11.5px var(--mono); color:#8899aa}", async (d) => { const p = lire('NEXUS-Cockpit-v2.html', d); return /#[0-9a-fA-F]{3,6}\b/.test(p.match(/\.a-venir\{[^\n]*/)[0] + p.match(/\.a-venir-ligne\{[^\n]*/)[0]); });
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
