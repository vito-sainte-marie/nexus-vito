'use strict';
// STOCK-RAPPROCHEMENT, incrément « écran » (fiche docs/conception, sections 6 et 6.1, A7 tranché le 18/12 et A9). Aucune base : moteur et Conseiller chargés
// dans un bac à sable avec un faux NexusStock. Ce que cette épreuve NE prouve pas : le rendu dans un navigateur ni aucune donnée réelle (sur le site pilote,
// `theorique_seul` parmi les produits actifs vaut 0 : la carte n'y apparaîtra pas aujourd'hui, la preuve passe par le cas simulé ci-dessous).
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const SRC = { reappro: lire('nexus-reappro-stock-v1.js'), conseiller: lire('nexus-conseiller-stock-v3.js'), vocab: lire('nexus-vocabulaire-stock-controle.js'), moteur: lire('nexus-stock-moteur.js'), liste: lire('nexus-reappro-carte-liste.js') };

function bac(src, { vocab = true } = {}) {
  const w = { console, setTimeout, Date, Promise, Number, Math, Array, String, Object, Set, Map, JSON, Error, Intl, Symbol, Boolean, RegExp, parseFloat, isFinite };
  w.window = w; w.globalThis = w; w.document = { readyState: 'complete', addEventListener() {}, querySelector() { return null; } }; w.location = { pathname: '/x' };
  vm.createContext(w);
  if (vocab) vm.runInContext(src.vocab, w);
  return w;
}
const A = (id, statut, extra) => Object.assign({ produit_id: id, article: 'Article ' + id, categorie: id % 2 ? 'Rayon A' : 'Rayon B', statut, action: 'Action', rang: 3, couverture_jours: null, couverture_horizon: null, stock_reel: null, ventes_par_jour: null, stock_reference_nature: statut === 'theorique_seul' ? 'theorique' : 'reel' }, extra || {});
// `controle` est ce que le moteur de stock rend (NexusStock.aControlerAvantReassort) : ici dérivé des analyses synthétiques ; l'égalité avec le vrai moteur est prouvée par test_optima_controle_stock_1_20261221.js.
const resultat = analyses => { const g = analyses.filter(a => a.statut === 'theorique_seul'); return { actif: true, analyses, controle: { nombre: g.length, produits: g.map(a => ({ produit_id: a.produit_id, article: a.article, categorie: a.categorie })) } }; };
function moteur(src, opts) { const w = bac(src, opts); vm.runInContext(src.reappro, w); return w; }
const trois = () => resultat([A(1, 'theorique_seul'), A(2, 'theorique_seul'), A(3, 'theorique_seul'), A(4, 'couverture_critique', { couverture_jours: 1.2, stock_reel: 3, ventes_par_jour: 2.5 })]);

function epreuve(src) {
  const f = [];
  const w = moteur(src); const cartes = w.NexusReappro.candidatsConseiller(trois());
  const reg = cartes.filter(c => c.ruleId === 'R-REAPPRO-THEORIQUE_SEUL');
  if (!(reg.length === 1 && reg[0].nombre === 3 && Array.isArray(reg[0].produits) && reg[0].produits.length === 3)) f.push('1 : une seule carte regroupée, nombre 3 et trois produits');
  const crit = cartes.filter(c => c.ruleId === 'R-REAPPRO-COUVERTURE_CRITIQUE');
  if (!(crit.length === 1 && crit[0].produit_id === 4)) f.push('2 : la couverture critique reste une carte par produit');
  const w0 = moteur(src); const zero = w0.NexusReappro.candidatsConseiller(resultat([A(4, 'couverture_critique', { couverture_jours: 1.2, stock_reel: 3, ventes_par_jour: 2.5 })]));
  if (zero.some(c => c.ruleId === 'R-REAPPRO-THEORIQUE_SEUL')) f.push('3 : aucune carte regroupée quand n = 0');
  if (w0.NexusReappro.candidatsConseiller(resultat([])).length !== 0) f.push('3bis : aucune carte du tout sur une analyse vide');
  return { f, cartes };
}
// 4 : au travers du Conseiller stock, aucune carte « à vérifier » par produit pour un produit du groupe
async function epreuveConseiller(src) {
  const w = bac(src); vm.runInContext(src.reappro, w);
  const etats = [1, 2, 3, 9].map(id => ({ produit_id: id, designation: 'Article ' + id, stock_reference_nature: 'theorique', stock_reference: 0, stock_theorique: 0, stock_reference_le: null, stock_theorique_le: null, stock_reference_statut: 'theorique_seul', stock_reference_confiance: 'theorique' }));
  w.NexusStock = { chargerEtat: async () => etats, stockPourUsage: (e) => ({ quantite: e.stock_reference, nature: e.stock_reference_nature, date: null }), comparer: () => ({ comparable: false }) };
  const analyseReelle = w.NexusReappro.analyserSite;
  w.NexusReappro = Object.freeze({ analyserSite: async () => resultat([A(1, 'theorique_seul'), A(2, 'theorique_seul'), A(3, 'theorique_seul')]), candidatsConseiller: analyseReelle && w.NexusReappro.candidatsConseiller, chargerConfig: async () => ({ actif: true }) });
  w.nexusRequireAuth = () => null;
  vm.runInContext(src.conseiller, w);
  const c = await w.NexusConseillerStock.chargerCandidats('site-x');
  const verifier = c.filter(x => x.ruleId === 'R-STOCK-THEORIQUE-VERIFIER').map(x => x.produit_id).sort();
  return { c, verifier };
}

(async () => {
  console.log('Carte regroupée (A7)');
  const e0 = epreuve(SRC);
  ok(e0.f.length === 0, 'affirmations 1 à 3 : une carte regroupée (nombre 3, trois produits), couverture critique par produit, aucune carte à n = 0' + (e0.f.length ? ' (' + e0.f.join(' ; ') + ')' : ''));
  const reg = e0.cartes.find(c => c.ruleId === 'R-REAPPRO-THEORIQUE_SEUL');
  ok(reg.candidate_id === 'REAPPRO-theorique_seul' && !('produit_id' in reg) && reg.produits.every(p => 'produit_id' in p && 'article' in p && 'categorie' in p), 'la carte porte nombre et produits {produit_id, article, categorie}, sans produit_id propre');
  ok(/^3 produits à contrôler physiquement avant de décider d’un réassort$/.test(reg.article), 'titre : « 3 produits à contrôler physiquement avant de décider d’un réassort » (vocabulaire)');
  ok(/urgence|tendance|critique|rupture/i.test(JSON.stringify([reg.etat, reg.decision, reg.pourquoi, reg.impact])) === false, 'aucune urgence ni tendance inventée dans les textes de la carte');
  const un = moteur(SRC).NexusReappro.candidatsConseiller(resultat([A(7, 'theorique_seul')])).find(c => c.nombre);
  ok(un && un.nombre === 1 && /^1 produit à contrôler/.test(un.article), 'cas n = 1 : singulier');
  const v4 = await epreuveConseiller(SRC);
  ok(v4.verifier.join() === '9', 'affirmation 4 : par le Conseiller stock, aucune carte « à vérifier » pour les produits 1, 2, 3 du groupe (seul le produit 9, hors groupe, garde la sienne)');
  ok(v4.c.filter(x => x.ruleId === 'R-REAPPRO-THEORIQUE_SEUL').length === 1, 'et la carte regroupée est bien là, une seule fois');
  // 5 : statique
  const liste = SRC.liste.replace(/\/\/.*$/gm, '');
  ok(!/produits\.length|nombre\s*=|\.length\s*[,;)]*\s*\+\s*/.test(liste) && /carte\.nombre/.test(liste) && /V\.premiers\(LIGNES_VISIBLES, carte\.nombre\)/.test(liste), 'affirmation 5 : la page affiche carte.nombre et ne fabrique pas n (aucun .length sur produits)');
  const sansVocab = bac(SRC, { vocab: false }); vm.runInContext(SRC.reappro, sansVocab);
  ok(sansVocab.NexusReappro.candidatsConseiller(trois()).every(c => c.ruleId !== 'R-REAPPRO-THEORIQUE_SEUL'), 'sans vocabulaire, aucune phrase en dur n’est inventée (la carte attend nexus-vocabulaire-stock-controle.js, chargé par nexus-auth.js)');

  console.log('Mutants A7');
  const muts = [
    ['une carte par produit', s => ({ ...s, reappro: s.reappro.replace("const groupe=carteGroupee(resultat.controle);\n    if(groupe) cartes.push(groupe);", "(resultat.controle?resultat.controle.produits:[]).forEach(p=>cartes.push(Object.assign({},carteGroupee({nombre:1,produits:[p]}),{produit_id:p.produit_id,candidate_id:'REAPPRO-theorique_seul-'+p.produit_id})));") }), true],
    ['carte affichée avec n = 0', s => ({ ...s, reappro: s.reappro.replace('if(!V||!controle||!(controle.nombre>0)) return null;', 'if(!V||!controle) return null;') }), false],
    ['n compté par la page (nombre = produits.length)', s => ({ ...s, liste: s.liste.replace('V.premiers(LIGNES_VISIBLES, carte.nombre)', 'V.premiers(LIGNES_VISIBLES, (carte.produits || []).length)') }), 'statique'],
    ['Conseiller ne lit pas c.produits', s => ({ ...s, conseiller: s.conseiller.replace('if(Array.isArray(c.produits))', 'if(false)') }), 'conseiller'],
    ['carte construite sur un groupe vide', s => ({ ...s, reappro: s.reappro.replace("carteGroupee(resultat.controle)", "carteGroupee({nombre:0,produits:[]})") }), true],
  ];
  for (const [nom, mut, mode] of muts) {
    const m = mut(SRC); ok(JSON.stringify(m) !== JSON.stringify(SRC), 'ancre du mutant « ' + nom + ' » présente');
    let tue;
    if (mode === 'statique') { const l = m.liste.replace(/\/\/.*$/gm, ''); tue = /produits\.length/.test(l) || !/V\.premiers\(LIGNES_VISIBLES, carte\.nombre\)/.test(l); }
    else if (mode === 'conseiller') { const r = await epreuveConseiller(m); tue = r.verifier.join() !== '9'; }
    else { const r = epreuve(m); tue = r.f.length > 0; if (nom === 'une carte par produit') { const r4 = await epreuveConseiller(m); tue = tue && (r4.c.filter(x => x.ruleId === 'R-REAPPRO-THEORIQUE_SEUL').length !== 1); } }
    ok(tue, 'mutant tué : ' + nom);
  }

  console.log('Liste du détail (10 lignes, recherche et tri au-delà de 10)');
  const L = require('./nexus-reappro-carte-liste.js'); const Vl = bac(SRC).NexusVocabStockControle.liste;
  const mk = k => ({ nombre: k, produits: Array.from({ length: k }, (_, i) => ({ produit_id: i + 1, article: 'Produit ' + String(k - i).padStart(2, '0'), categorie: i % 2 ? 'Rayon B' : 'Rayon A' })) });
  const h10 = L.html(mk(10), {}, Vl), h12 = L.html(mk(12), {}, Vl), h3 = L.html(mk(3), {}, Vl);
  ok((h10.match(/rcl-ligne/g) || []).length === 10 && !/rcl-recherche|rcl-tri-choix/.test(h10), 'n = 10 : dix lignes, ni recherche ni tri');
  ok((h12.match(/class="rcl-ligne"/g) || []).length === 10 && /rcl-recherche/.test(h12) && /rcl-tri-choix/.test(h12) && /10 premiers produits sur 12/.test(h12), 'n = 12 : dix lignes visibles au plus, recherche, tri, mention « 10 premiers produits sur 12 » (nombre du moteur)');
  ok((h3.match(/class="rcl-ligne"/g) || []).length === 3, 'n = 3 : trois lignes');
  ok(L.html({ nombre: 0, produits: [] }, {}, Vl) === '' && L.html(null, {}, Vl) === '', 'n = 0 ou carte absente : rien à afficher');
  ok(/Produit 01/.test(L.html(mk(12), { tri: 'article' }, Vl).split('rcl-ligne')[1]), 'tri par article : le premier est « Produit 01 »');
  ok(L.lignesVisibles(mk(12), { recherche: 'produit 12' }, Vl).length === 1, 'recherche sans accent ni casse');
  ok(/rcl-vide/.test(L.html(mk(12), { recherche: 'zzz' }, Vl)), 'aucun résultat : phrase du vocabulaire');
  ok(!/<script|onerror/.test(L.html({ nombre: 1, produits: [{ produit_id: 1, article: '<script>x</script>', categorie: '"o' }] }, {}, Vl).replace(/&lt;script&gt;/g, '')), 'les noms sont échappés');
  ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(lire('nexus-reappro-carte-liste.css') + SRC.liste) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(SRC.liste + lire('nexus-reappro-carte-liste.css')), 'aucune couleur en dur ni emoji');
  ok(!/animation|transition/.test(lire('nexus-reappro-carte-liste.css')), 'rien d’animé');

  console.log('A9 : un seul libellé pour « ambigu »');
  const Vv = bac(SRC).NexusVocabStockControle; const { ligne: _l, depli: _d, erreur: _e, ...Vv0 } = Vv; void Vv0;
  ok(typeof Vv.ambigu === 'string' && /plusieurs articles vendus/.test(Vv.ambigu) && Object.keys(Vv).filter(k => /ambigu/i.test(k)).length === 1, 'un seul libellé « ambigu » dans nexus-vocabulaire-stock-controle.js');
  const wm = bac(SRC); vm.runInContext(SRC.moteur, wm);
  const base = { stock_reference_nature: 'indisponible', stock_theorique: null };
  ok(wm.NexusStock.expliquer({ ...base, rapprochement: 'ambigu' }).detail === Vv.ambigu, 'expliquer : état « ambigu », le libellé du vocabulaire');
  ok(wm.NexusStock.expliquer({ ...base, rapprochement: 'aucun' }).detail === 'Ni inventaire physique ni stock théorique rapproché.' && wm.NexusStock.expliquer({ ...base }).detail === 'Ni inventaire physique ni stock théorique rapproché.', 'les autres valeurs de `rapprochement` et son absence : détail inchangé, aucun état inventé');
  const mm = SRC.moteur.replace("etat.rapprochement==='ambigu'&&", "etat.rapprochement==='aucun'&&");
  const wmm = bac(SRC); vm.runInContext(mm, wmm); ok(mm !== SRC.moteur && wmm.NexusStock.expliquer({ ...base, rapprochement: 'ambigu' }).detail !== Vv.ambigu, 'mutant tué : libellé servi pour une autre valeur');
  ok(!/rapprochement/.test(SRC.moteur.replace(/\/\/.*$/gm, '').replace(/etat\.rapprochement==='ambigu'/, '')), 'le moteur de stock ne lit `rapprochement` que pour l’état « ambigu » : ni calcul ni autre état');

  console.log('Chargement et inchangé');
  const auth = lire('nexus-auth.js');
  ok(/NexusPage\.est\(pagesStockMoteur\)\)\{const s=document\.createElement\('script'\);s\.src=NexusBuild\.versionner\('nexus-vocabulaire-stock-controle\.js'\)/.test(auth) && !/versionner\('nexus-vocabulaire\.js'\)/.test(auth), 'nexus-auth.js charge le petit lexique sur les pages du moteur de stock, et plus nexus-vocabulaire.js (88 Ko)');
  ok(!fs.readdirSync(path.join(__dirname, 'supabase/migrations')).some(f => /^20261220/.test(f) && /rapprochement/i.test(f)) && !/rapprochement/.test(auth.replace(/STOCK-RAPPROCHEMENT[^\n]*/g, '')), 'aucune migration ni règle de rapprochement touchée par cet incrément');
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
