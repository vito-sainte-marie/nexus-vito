// Brief v4 lot S2 : « Mes objectifs » dans Tempo (bouton, page à trois onglets, simulation). Chaque règle : un test ET un mutant.
// Valeurs fictives uniquement.
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
const SRC = { m: lire('nexus-objectifs-moteur.js'), s: lire('nexus-objectifs-simulation.js'), b: lire('nexus-objectifs-bouton.js'), e: lire('nexus-objectifs-ecran.js'), z: lire('nexus-objectifs-simuler.js') };
const PAGE = lire('NEXUS-Objectifs-Station-v1.html'), TEMPO = lire('NEXUS-Tempo-v2.html');
const FIN = /\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/;
function monter(src) { const g = {}; ['m', 's', 'b', 'e', 'z'].forEach((k) => new Function('g', (src[k] || SRC[k]).replace(FIN, '})(g);'))(g)); return g; }
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const egal = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const jours = (d, nb, v) => { const o = []; const x = new Date(d + 'T00:00:00Z'); for (let i = 0; i < nb; i++) { o.push({ date: x.toISOString().slice(0, 10), valeur: v }); x.setUTCDate(x.getUTCDate() + 1); } return o; };
const contexte = (extra) => Object.assign({ station: 's', aujourdhui: '2026-12-05', series: { litres: jours('2025-01-01', 700, 1000), boutique: jours('2025-01-01', 700, 100.5), fdj: jours('2025-01-01', 700, 50), marge: [] }, joursFermes: ['12-25', '01-01'], droits: { lire: true, proposer: true, valider: true }, objectifs: [] }, extra || {});

const CIBLES = { 'CARB-VOL-TOT': '380000', 'COM-CA': '38000', 'FDJ-VOLUME': '19000' };

// --- S2.1 : mini-DOM pour la fusion sans recréation des champs ---
function noeud(tag, attrs, enfants) {
  const o = { nodeType: 1, tagName: tag, attributes: Object.keys(attrs || {}).map((k) => ({ name: k, value: String(attrs[k]) })), childNodes: [], value: (attrs && attrs.value) || '', ownerDocument: null };
  o.hasAttribute = (k) => o.attributes.some((a) => a.name === k); o.getAttribute = (k) => { const a = o.attributes.find((x) => x.name === k); return a ? a.value : null; };
  o.setAttribute = (k, v) => { const a = o.attributes.find((x) => x.name === k); if (a) a.value = String(v); else o.attributes.push({ name: k, value: String(v) }); };
  o.removeAttribute = (k) => { o.attributes = o.attributes.filter((a) => a.name !== k); };
  o.appendChild = (c) => { o.childNodes.push(c); return c; }; o.removeChild = (c) => { o.childNodes = o.childNodes.filter((x) => x !== c); };
  o.insertBefore = (n, ref) => { o.childNodes = o.childNodes.filter((x) => x !== n); const i = ref ? o.childNodes.indexOf(ref) : -1; if (i < 0) o.childNodes.push(n); else o.childNodes.splice(i, 0, n); return n; };
  o.replaceChild = (n, a) => { o.childNodes = o.childNodes.map((x) => (x === a ? n : x)); };
  Object.defineProperty(o, 'lastChild', { get: () => o.childNodes[o.childNodes.length - 1] });
  o.cloneNode = () => noeud(tag, Object.fromEntries(o.attributes.map((a) => [a.name, a.value])), o.childNodes.map((c) => c.cloneNode()));
  o.querySelectorAll = () => [];
  (enfants || []).forEach((c) => o.appendChild(typeof c === 'string' ? texte(c) : c));
  return o;
}
function texte(d) { const t = { nodeType: 3, data: d }; t.cloneNode = () => texte(t.data); return t; }
function fusion(src) {
  const g = monter(src), Z = g.NexusObjectifsSimuler;
  const doc = { activeElement: null };
  const racine = (e) => { e.ownerDocument = doc; return e; };
  const avant = racine(noeud('DIV', {}, [noeud('INPUT', { 'data-cible': 'a', value: '1' }), noeud('INPUT', { 'data-cible': 'b', value: '2' }), noeud('P', {}, ['ancien']), noeud('DETAILS', {}, []), noeud('SPAN', { class: 'x' }, [])]));
  const champA = avant.childNodes[0], champB = avant.childNodes[1], det = avant.childNodes[3];
  det.setAttribute('open', ''); champA.value = 'frappe en cours'; doc.activeElement = champA;
  const apres = noeud('DIV', {}, [noeud('INPUT', { 'data-cible': 'a', value: '1' }), noeud('INPUT', { 'data-cible': 'b', value: '9' }), noeud('P', {}, ['nouveau']), noeud('DETAILS', {}, []), noeud('SPAN', {}, [])]);
  Z.fusionnerNoeuds(avant, apres);
  ok(avant.childNodes[0] === champA && avant.childNodes[1] === champB, 'les champs ne sont pas recréés');
  egal(champA.value, 'frappe en cours', 'le champ en cours de saisie garde sa valeur');
  egal(champB.value, '9', 'un autre champ prend la valeur calculée');
  egal(avant.childNodes[2].childNodes[0].data, 'nouveau', 'le texte est mis à jour');
  ok(det.hasAttribute('open'), 'un bloc replié ouvert par l\'utilisateur le reste');
  ok(!avant.childNodes[4].hasAttribute('class'), 'un attribut disparu est retiré');
  const av2 = racine(noeud('DIV', {}, [noeud('INPUT', { 'data-cible': 'a', value: '1' }), noeud('INPUT', { 'data-cible': 'b', value: '2' })])); const suivant = av2.childNodes[1];
  Z.fusionnerNoeuds(av2, noeud('DIV', {}, [noeud('INPUT', { 'data-cible': 'a', value: '1' }), noeud('P', {}, ['message apparu']), noeud('INPUT', { 'data-cible': 'b', value: '2' })]));
  ok(av2.childNodes[2] === suivant && av2.childNodes.length === 3, 'un voisin qui apparaît ne remplace pas le champ suivant (le focus survit)');
  const court = noeud('DIV', {}, [noeud('INPUT', { 'data-cible': 'a', value: '1' })]);
  Z.fusionnerNoeuds(avant, court); egal(avant.childNodes.length, 1, 'les éléments en trop sont retirés');
}

async function epreuves(src) {
  const g = monter(src), B = g.NexusObjectifsBouton, Z = g.NexusObjectifsSimuler, E = g.NexusObjectifsEcran;
  // --- 1. bouton : trois états, une règle ---
  const ligne = (statut, annee, horizon) => ({ statut, horizon: horizon || 'annee', periode_debut: annee + '-01-01' });
  egal(B.etatPuce([], '2026-12-05').etat, 'non_definis', 'aucune ligne : non définis');
  egal(B.etatPuce([ligne('officiel', 2026)], '2026-12-05').libelle, 'Validés pour 2026', 'officiel de l\'année en cours : validés');
  egal(B.etatPuce([ligne('officiel', 2025)], '2026-12-05').etat, 'non_definis', 'officiel d\'une autre année : non définis');
  egal(B.etatPuce([ligne('officiel', 2026, 'trimestre')], '2026-12-05').etat, 'non_definis', 'seul l\'objectif annuel compte');
  egal(B.etatPuce([ligne('officiel', 2026), ligne('propose', 2027)], '2026-12-05').etat, 'a_valider', 'une proposition ouverte l\'emporte');
  egal(B.etatPuce([ligne('propose', 2028)], '2026-12-05').etat, 'non_definis', 'proposition hors année en cours ou suivante : ignorée');
  egal(B.etatPuce([ligne('propose', 2026)], '2026-12-05').ton, 'ambre', 'ton ambre');
  egal(B.etatPuce([ligne('officiel', 2026)], '2026-12-05').ton, 'vert', 'ton vert');
  egal(B.etatPuce([], 'n/a').etat, 'inconnu', 'date illisible : état inconnu, jamais inventé');
  // droit de lecture : bouton absent sans droit, sans lecture de lignes
  let lectures = 0;
  const client = (droit, lignes) => ({ rpc: async () => ({ data: droit, error: null }), from: () => { lectures++; const q = { select: () => q, eq: () => q, in: () => Promise.resolve({ data: lignes || [], error: null }) }; return q; } });
  egal((await B.charger(client(false), 's', '2026-12-05')).visible, false, 'sans droit : pas de bouton'); egal(lectures, 0, 'sans droit : aucune lecture des lignes');
  egal(B.rendreBouton({ visible: false }), '', 'rien n\'est rendu sans droit');
  const vis = await B.charger(client(true, [ligne('propose', 2026)]), 's', '2026-12-05'); ok(vis.visible && vis.puce.etat === 'a_valider', 'avec droit : bouton et état');
  egal((await B.charger({ rpc: async () => ({ data: null, error: { message: 'x' } }) }, 's', '2026-12-05')).visible, false, 'erreur de droit : pas de bouton');
  ok(/href="NEXUS-Objectifs-Station-v1\.html#objectifs"/.test(B.rendreBouton(vis)) && /Mes objectifs/.test(B.rendreBouton(vis)), 'le bouton mène à la page, onglet objectifs, même adresse');

  // --- 2. simulation : aucune requête pendant les gestes ---
  let reseau = 0; const sentinelle = { rpc: () => { reseau++; throw new Error('réseau'); }, from: () => { reseau++; throw new Error('réseau'); } };
  let e = Z.init(contexte());
  [['pct', { id: 'CARB-VOL-TOT', texte: '5' }], ['cible', { id: 'COM-CA', texte: '4000000' }], ['scenario', { nom: 'B' }], ['reference', { id: 'FDJ-VOLUME', mode: 'glissant12' }], ['annee', { annee: 2026 }], ['motif', { texte: 'x' }]].forEach(([gt, p]) => { e = Z.agir(e, gt, p).etat; });
  Z.rendre(e); egal(reseau, 0, 'aucun appel réseau pendant la simulation');
  // références
  const e0 = Z.init(contexte()); const rc = Z.actuel(e0).resultats.grandeurs['CARB-VOL-TOT'].reference;
  egal(rc.annuelle, 361000, 'estimation de clôture : 335 jours à 1000 + 26 jours d\'ouverture restants'); ok(rc.estime === true, 'badge « Estimé »');
  ok(/Estimé/.test(Z.rendre(e0)), 'le badge est affiché');
  const eNon = Z.init(contexte({ series: { litres: jours('2026-11-01', 5, 1000), boutique: [], fdj: [], marge: [] } }));
  egal(Z.actuel(eNon).resultats.grandeurs['CARB-VOL-TOT'].reference.annuelle, null, 'trop peu de mesure : référence non disponible'); ok(/Référence non disponible/.test(Z.rendre(eNon)), 'affichée « non disponible »');
  ok(/Pas assez de recul/.test(Z.rendre(e0)), 'moins de douze mois entièrement mesurés : pas assez de recul');
  // le geste refusé ne change pas l'état
  const r1 = Z.agir(e0, 'pct', { id: 'CARB-VOL-TOT', texte: 'abc' }); ok(r1.refus && r1.etat === e0, 'saisie invalide : refus, état intact');
  // --- 3. proposition par grandeur, motif, réessayer ---
  let eP = Z.init(contexte()); eP = Z.agir(eP, 'annee', { annee: 2026 }).etat;
  const appels = []; let echec = 'COM-CA';
  const cl = { rpc: async (nom, p) => { appels.push([nom, p]); return p.p_indicateur === echec ? { error: { message: 'refus fictif' } } : { error: null }; } };
  let eC = eP; ['CARB-VOL-TOT', 'COM-CA', 'FDJ-VOLUME'].forEach((id) => { eC = Z.agir(eC, 'cible', { id, texte: CIBLES[id] }).etat; });
  const res = await Z.proposer(cl, 's', eC);
  ok(res.resultats.length === 3, 'une proposition par grandeur');
  ok(res.resultats.find((x) => x.id === 'COM-CA').ok === false && res.resultats.find((x) => x.id === 'COM-CA').message === 'refus fictif', 'échec par grandeur : message de la base');
  ok(res.resultats.every((x) => typeof x.ok === 'boolean'), 'résultat par grandeur');
  const decimaux = appels.filter((a) => a[0] === 'proposer_objectif').every((a) => typeof a[1].p_cible === 'string' && /^\d+(\.\d+)?$/.test(a[1].p_cible));
  ok(decimaux, 'montants envoyés en chaînes décimales');
  const envoye = (id) => (appels.find((x) => x[0] === 'proposer_objectif' && x[1].p_indicateur === id) || [0, {}])[1].p_cible;
  egal([envoye('COM-CA'), envoye('FDJ-VOLUME')], ['38000.00', '19000.00'], 'la valeur envoyée est le montant en euros, deux décimales');
  const reess = await Z.proposer(cl, 's', eC, res.resultats.filter((x) => !x.ok).map((x) => x.id));
  ok(reess.resultats.every((x) => !res.resultats.find((y) => y.id === x.id).ok), 'réessayer ne rejoue que les échecs');
  // motif obligatoire seulement si une version officielle existe
  const off = contexte({ objectifs: [{ indicateur_id: 'CARB-VOL-TOT', statut: 'officiel', horizon: 'annee', periode_debut: '2026-01-01' }] });
  let eM = Z.init(off); eM = Z.agir(eM, 'annee', { annee: 2026 }).etat;
  ['CARB-VOL-TOT', 'COM-CA', 'FDJ-VOLUME'].forEach((id) => { eM = Z.agir(eM, 'cible', { id, texte: CIBLES[id] }).etat; });
  const avant = appels.length; const sansMotif = await Z.proposer({ rpc: async (nom, p) => { appels.push([nom, p]); return { error: null }; } }, 's', eM);
  const bloque = sansMotif.resultats.find((x) => x.id === 'CARB-VOL-TOT');
  ok(!bloque || bloque.ok === false, 'version officielle existante sans motif : la grandeur n\'est pas envoyée');
  ok(!appels.slice(avant).some((a) => a[1].p_indicateur === 'CARB-VOL-TOT'), 'aucun appel sans motif pour cette grandeur');
  eM = Z.agir(eM, 'motif', { texte: 'Révision fictive' }).etat;
  const avecMotif = await Z.proposer({ rpc: async (nom, p) => { appels.push([nom, p]); return { error: null }; } }, 's', eM);
  ok(avecMotif.resultats.find((x) => x.id === 'CARB-VOL-TOT').ok, 'avec motif : la révision part');

  // --- 4. page des objectifs : propositions, auteur, refus motivé, année, historique ---
  const entree = { aujourdhui: '2026-12-05', droits: { lire: true, proposer: true, valider: true }, catalogue: [], series: { litres: [], boutique: [], fdj: [], marge: [] }, objectifs: [{ id: 'p1', indicateur_id: 'CARB-VOL-TOT', statut: 'propose', horizon: 'annee', periode_debut: '2026-01-01', cible: 3600000, propose_par: 'moi', version: 1, origine: 'gerant' }], utilisateurId: 'moi' };
  const htmlAuteur = E.rendrePropositions(E.construireVue(entree));
  ok(!/data-action="valider"/.test(htmlAuteur), 'l\'auteur ne peut pas valider sa propre proposition');
  const htmlAutre = E.rendrePropositions(E.construireVue(Object.assign({}, entree, { utilisateurId: 'autre' })));
  ok(/data-action="valider"/.test(htmlAutre), 'un autre compte peut valider');
  ok(/data-form="refuser"[\s\S]*name="motif"[^>]*required/.test(htmlAutre), 'le refus exige un motif');
  ok(/Proposition à valider/.test(htmlAutre), 'bandeau de proposition');
  const vueSuivante = E.construireVue(Object.assign({}, entree, { annee: 2027 }));
  ok(vueSuivante.annee === 2027 && /selected>2027|value="2027" selected/.test(E.rendreAnnee(vueSuivante, 'x')), 'sélecteur d\'année : suivante');
  ok(/Historique|Versions et décisions/.test(E.rendreHistorique(E.construireVue(entree), '')), 'historique en lecture seule');
  ok(!/data-action|<button/.test(E.rendreHistorique(E.construireVue(entree), '')), 'historique : aucune action');
  ok(/Simuler mes objectifs/.test(E.rendre(E.construireVue(Object.assign({}, entree, { objectifs: [] })))), 'état vide : Simuler mes objectifs');
  fusion(src);
  // --- 7. S2.1 : réserves de la recette ---
  const eS = Z.init(contexte()); const eS2 = Z.agir(eS, 'annee', { annee: 2026 }).etat; const h = Z.rendre(eS2);
  ['Prudent', 'Réaliste', 'Ambitieux'].forEach((nom) => ok(h.includes('>' + nom + '<'), 'scénario ' + nom));
  ok(!/>Scénario [ABC]</.test(h), 'plus de « Scénario A, B, C »');
  egal((h.match(/data-repartition="/g) || []).length, 1, 'un seul bloc de répartition');
  ok(/data-repartition-choix/.test(h) && /class="ob-histo"/.test(h), 'sélecteur de grandeur et histogramme');
  const balises = h.match(/<(input|select)\b[^>]*>/g) || []; ok(balises.length > 10 && balises.every((b) => /aria-label=/.test(b)), 'tout champ a un nom accessible');
  egal((h.match(/<article class="ob-gr"/g) || []).length, 3, 'une carte par grandeur, plus de tableau à six colonnes');
  ok(!/<table[^>]*data-simulation/.test(h), 'le tableau de simulation est retiré');
  const ctl = h.split('data-controles>')[1].split('</ul></aside>')[0]; egal((ctl.match(/<li data-ok="[01]" data-id=/g) || []).length, 3, 'contrôles : une ligne par grandeur');
  const gr = Z.actuel(Z.agir(eS2, 'cible', { id: 'CARB-VOL-TOT', texte: '4380000' }).etat); ok(/value="4\s380\s000"/.test(Z.rendre(Z.agir(eS2, 'cible', { id: 'CARB-VOL-TOT', texte: '4380000' }).etat).replace(/[  ]/g, ' ')), 'objectif annuel au format français avec espaces');
  ok(Z.agir(eS2, 'cible', { id: 'CARB-VOL-TOT', texte: '4 380 000' }).refus === undefined, 'la saisie avec espaces est lue');
  const sansObj = E.rendreLigne(E.construireVue(Object.assign({}, entree, { objectifs: [] })).cartes[0]);
  ok(/data-sans-objectif/.test(sansObj) && !/Aucun objectif officiel|Non calculable|Indisponible/.test(sansObj), 'sans objectif officiel : cellules vides, pas de répétition');
  return { n };
}

// --- 5. pages ---
function pages() {
  ok(/nexus-objectifs-bouton\.js\?v=[0-9a-z]+/.test(TEMPO) && /NexusObjectifsBouton\.monter\(nexusClient, siteId, fuseauStation, 'titreLigne'\)/.test(TEMPO), 'Tempo : le bouton est monté depuis le module');
  ok(/id="titreLigne"/.test(TEMPO), 'Tempo : emplacement dans l\'en-tête');
  ['objectifs', 'simuler', 'historique'].forEach((t) => ok(new RegExp('role="tab"[^>]*href="#' + t + '"').test(PAGE) && new RegExp('id="p-' + t + '"').test(PAGE), 'onglet ' + t));
  ok(!/NEXUS-Objectifs-Station-v2/.test(PAGE + TEMPO), 'même adresse, pas de nouvelle page');
  const bloc = PAGE.slice(PAGE.indexOf('nexusRequireAuth().then'));
  ok(bloc.indexOf('nexusRequireGestion(employee)') > 0 && bloc.indexOf('nexusRequireGestion(employee)') < bloc.indexOf('await charger();'), 'la garde précède le chargement');
  ok(/E\.agir\(nexusClient, SITE, 'retirer'/.test(PAGE) && /le motif du refus est obligatoire/.test(PAGE), 'refus : motif obligatoire, via retirer_objectif');
  ok(/hashchange/.test(PAGE), 'onglets par le hash');
  ok(!/class="retour-tempo"/.test(PAGE) && /surRetour = function[\s\S]*NEXUS-Tempo-v2\.html/.test(PAGE), 'un seul retour, vers Tempo');
  ok(/input,select,textarea\{font-size:16px !important;\}/.test(PAGE), 'champs à 16 px sous 720 px');
  ok(/SM\.fusionner\(\$\('p-' \+ nom\), html\)/.test(PAGE), 'le panneau est mis à jour sans recréer les champs');
  ['nexus-objectifs-bouton.js', 'nexus-objectifs-simulation.js', 'nexus-objectifs-ecran.js', 'nexus-objectifs-simuler.js', 'nexus-objectifs-moteur.js'].forEach((f) => ok(new RegExp(f.replace(/\./g, '\\.') + '\\?v=[0-9a-z]+').test(PAGE), 'version ?v= du script ' + f));
  const css = PAGE.split('<style>')[1].split('</style>')[0]; ok(!/[:\s,(]#[0-9a-fA-F]{3,8}\b/.test(css.split('/* Lot S2')[1] || '') && !/#[0-9a-fA-F]{3,8}\b/.test(PAGE.split('</style>')[1] || ''), 'aucune couleur en dur (ajouts S2)');
}

// --- 6. mutants ---
const MUT = [
  ['fusion : appariement par position', 'z', 'if (k) { x = parCle[k] && !pris.has(parCle[k]) ? parCle[k] : null; }', 'if (k) { x = null; }'],
  ['fusion : le champ actif est écrasé', 'z', "if (x.tagName === 'INPUT' && !actif)", "if (x.tagName === 'INPUT')"],
  ['fusion : le bloc ouvert est refermé', 'z', "!(x.tagName === 'DETAILS' && a.name === 'open')) x.removeAttribute", "true) x.removeAttribute"],
  ['simuler : scénarios A B C', 'z', "LIBELLE_SCENARIO = { A: 'Prudent', B: 'Réaliste', C: 'Ambitieux' }", "LIBELLE_SCENARIO = {}"],
  ['écran : cellules répétées sans objectif', 'e', 'if (c.cible == null) return', 'if (false) return'],
  ['bouton : la proposition n\'emporte plus', 'b', "if (l.some((o) => o && o.statut === 'propose'", "if (false && l.some((o) => o && o.statut === 'propose'"],
  ['bouton : l\'année suivante n\'est plus lue', 'b', 'anneeDe(o) === annee + 1', 'false'],
  ['bouton : le droit n\'est plus exigé', 'b', "droit = !r.error && r.data === true;", 'droit = true;'],
  ['bouton : tous les horizons comptent', 'b', "o.statut === 'officiel' && o.horizon === 'annee' &&", "o.statut === 'officiel' &&"],
  ['simuler : motif non exigé', 'z', "if (existe && !String(etat.motif || '').trim())", 'if (false)'],
  ['simuler : montant envoyé en nombre', 'z', "cible: unitesVersChaine(cible, dec(id))", 'cible: cible'],
  ['simuler : réessayer rejoue tout', 'z', "if (seulement && seulement.indexOf(id) < 0) continue;", ''],
  ['simuler : estimation sans extrapolation', 'z', "annuelle: Math.round(proj.projete)", 'annuelle: realiseU'],
  ['écran : l\'auteur peut valider', 'e', "(auteur ? '<span class=\"ob-lib\">Vous l\\'avez proposée : un autre compte doit la valider.</span>'", "(false ? ''"],
  ['écran : refus sans motif', 'e', 'name="motif" maxlength="300" required', 'name="motif" maxlength="300"'],
];
(async () => {
  pages();
  const r = await epreuves({}); let nbMut = 0;
  for (const [nom, k, a, b] of MUT) {
    assert.ok(SRC[k].includes(a), 'ancre introuvable : ' + nom);
    const sm = Object.assign({}, SRC, { [k]: SRC[k].replace(a, b) });
    let tue = false; try { n = 0; await epreuves(sm); } catch (e) { tue = true; }
    assert.ok(tue, 'mutant survivant : ' + nom); nbMut++;
  }
  console.log('OK — lot S2 : ' + r.n + ' vérifications (+ pages), ' + nbMut + ' mutants détectés');
})().catch((e) => { console.error(e); process.exit(1); });
