'use strict';
// Épreuve a4 : prénom unique sur tout NEXUS, contrôlé à la création du compte.
// Règle du gérant (GO Test Guardian 7812341008). Aucune base : le contrôle SQL est rejoué par un
// modèle construit à partir de son TEXTE (un mutant du texte change le modèle), sur un jeu fictif.
//
// Règles gardées (règle -> épreuve -> mutants) :
//   R1  comparaison insensible à la casse, aux accents, aux espaces de bord et répétés.
//   R2  population : employés actifs ou comptes de test, de TOUS les sites ; un inactif hors test
//       ne bloque pas.
//   R3  refus avec le message exact « ce prénom existe déjà, ajoutez une initiale » ; prénom vide refusé.
//   R4  le contrôle SQL est en lecture seule (transaction read only annulée, aucune écriture).
//   R5  concordance : la liste des conflits et le verdict utilisent le même prédicat ; le script
//       d'amorçage gerant_test_creer.sql applique le même prédicat et le même message ; le module JS
//       rend les mêmes verdicts que le SQL.
//   R6  la table d'accents est juste (chaque lettre accentuée va vers sa lettre de base).
//   R7  la procédure documente le contrôle préalable et l'appel attendu du futur écran.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const RACINE = __dirname;
const F_SQL = path.join(RACINE, 'outils/controle-prenom-unique.sql');
const F_JS = path.join(RACINE, 'outils/controle-prenom-unique.js');
const F_AMORCE = path.join(RACINE, 'outils/recette/gerant_test/gerant_test_creer.sql');
const F_DOC = path.join(RACINE, 'docs/deploiement/procedure-creation-compte-employe.md');
const MESSAGE = 'ce prénom existe déjà, ajoutez une initiale';

const SQL = fs.readFileSync(F_SQL, 'utf8');
const JS = fs.readFileSync(F_JS, 'utf8');
const AMORCE = fs.readFileSync(F_AMORCE, 'utf8');
const DOC = fs.readFileSync(F_DOC, 'utf8');

// ---------- Jeu fictif (aucun nom réel) ----------
const EMPLOYES = [
  { id: '1', nom: 'Élodie', site_id: 'site-a', actif: true, compte_test: false },
  { id: '2', nom: 'Marc', site_id: 'site-b', actif: true, compte_test: false },
  { id: '3', nom: '  Zoé  ', site_id: 'site-a', actif: true, compte_test: false },
  { id: '4', nom: 'Anaïs Le  Goff', site_id: 'site-b', actif: true, compte_test: false },
  { id: '5', nom: 'Bruno', site_id: 'site-a', actif: false, compte_test: false },
  { id: '6', nom: 'Gérant Test', site_id: 'site-test', actif: false, compte_test: true },
  { id: '7', nom: 'FRANÇOIS', site_id: 'site-b', actif: true, compte_test: false },
];
// [prénom candidat, refus attendu, règle, ids en conflit]
const CAS = [
  ['elodie', true, 'R1', ['1']],
  ['ELODIE', true, 'R1', ['1']],
  ['Elodie', true, 'R1', ['1']],
  ['  élodie ', true, 'R1', ['1']],
  ['zoe', true, 'R1', ['3']],
  ['anais le goff', true, 'R1', ['4']],
  ['François', true, 'R1', ['7']],
  ['Élodie B.', false, 'R1', []],
  ['marc', true, 'R2', ['2']],          // autre site : bloque quand même
  ['bruno', false, 'R2', []],           // inactif hors test : ne bloque pas
  ['gerant test', true, 'R2', ['6']],   // compte de test inactif : bloque (la connexion le lit)
  ['Nadia', false, 'R3', []],
  ['   ', true, 'R3', []],
];
const SITE_COURANT = 'site-a';

// ---------- Modèle du SQL, lu dans le texte ----------
function lireCote(pred, sujet) {
  const s = sujet.replace(/[.*+?^${}()|[\]\\:']/g, '\\$&');
  const re = new RegExp(`(lower\\()?(regexp_replace\\()?(btrim\\()?translate\\(${s}, '([^']*)', '([^']*)'\\)`);
  const m = pred.match(re);
  if (!m) return null;
  const suite = pred.slice(m.index + m[0].length, m.index + m[0].length + 40);
  return {
    lower: !!m[1], btrim: !!m[3], de: m[4], vers: m[5],
    repli: !!m[2] && /^\),\s*'\\s\+',\s*' ',\s*'g'\)/.test(suite),
  };
}
function appliquer(c, v) {
  let r = '';
  for (const ch of String(v == null ? '' : v)) {
    const i = c.de.indexOf(ch);
    r += i >= 0 && i < c.vers.length ? c.vers[i] : ch;
  }
  if (c.btrim) r = r.trim();
  if (c.repli) r = r.replace(/\s+/g, ' ');
  if (c.lower) r = r.toLowerCase();
  return r;
}
function blocVerdict(sql) {
  const i = sql.indexOf('-- Le verdict.');
  const j = sql.indexOf('end as verdict', i);
  return i >= 0 && j > i ? sql.slice(i, j) : '';
}
function blocListe(sql) {
  const i = sql.indexOf('-- Les comptes en conflit');
  const j = sql.indexOf('order by', i);
  return i >= 0 && j > i ? sql.slice(i, j) : '';
}
function predicat(bloc) {
  const m = bloc.match(/where \(([^)]*)\)\s*and ([\s\S]*?=\s*lower[^\n]*)/);
  if (!m) return null;
  let egal = m[2].replace(/\s+/g, ' ').trim();
  // Retire les parenthèses fermantes qui appartiennent à l'enveloppe (exists (...)).
  const solde = (s) => [...s.replace(/'[^']*'/g, '')].reduce((n, c) => n + (c === '(') - (c === ')'), 0);
  while (solde(egal) < 0 && egal.endsWith(')')) egal = egal.slice(0, -1);
  return { pop: m[1].replace(/\s+/g, ' ').trim(), egal };
}
function modeleSql(sql) {
  const v = blocVerdict(sql);
  const nom = lireCote(v, 'e.nom');
  const cand = lireCote(v, ":'prenom'");
  const actif = /e\.actif = true/.test(v);
  const test = /or e\.compte_test = true/.test(v);
  const filtreSite = /e\.site_id\s*=/.test(v);
  const msg = (v.match(/then 'REFUS : ((?:[^']|'')*)'\s*\n\s*else 'OK'/) || [])[1] || null;
  const vide = /when btrim\(coalesce\(:'prenom', ''\)\) = '' then 'REFUS/.test(v);
  return function controler(prenom, employes) {
    if (vide && String(prenom || '').trim() === '') return { ok: false, message: 'prénom vide', conflits: [] };
    if (!nom || !cand) return { ok: true, message: 'OK', conflits: [] };
    const k = appliquer(cand, prenom);
    const conflits = employes.filter((e) =>
      ((actif && e.actif === true) || (test && e.compte_test === true) || (!actif && !test)) &&
      (!filtreSite || e.site_id === SITE_COURANT) &&
      appliquer(nom, e.nom) === k);
    return conflits.length ? { ok: false, message: msg, conflits } : { ok: true, message: 'OK', conflits: [] };
  };
}
function chargerJs(src) {
  const m = new Module(F_JS, module);
  m.filename = F_JS;
  m.paths = Module._nodeModulePaths(path.dirname(F_JS));
  m._compile(src, F_JS);
  return m.exports;
}

// ---------- Règles ----------
function regles(t) {
  const sql = t.sql, js = t.js, amorce = t.amorce, doc = t.doc;
  const ctrlSql = modeleSql(sql);
  let mod;
  try { mod = chargerJs(js); } catch (e) { mod = null; }
  const R = {};
  const verifierCas = (r) => () => {
    for (const [p, refus, rr, ids] of CAS) {
      if (rr !== r) continue;
      for (const [nomCtrl, ctrl] of [['SQL', ctrlSql], ['JS', mod && mod.controlerPrenom]]) {
        assert.ok(ctrl, `${nomCtrl} : contrôle absent`);
        const res = ctrl(p, EMPLOYES);
        assert.strictEqual(!res.ok, refus, `${nomCtrl} « ${p} » : refus attendu ${refus}`);
        assert.deepStrictEqual(res.conflits.map((e) => e.id).sort(), ids, `${nomCtrl} « ${p} » : conflits`);
      }
    }
  };
  R.R1 = verifierCas('R1');
  R.R2 = () => {
    verifierCas('R2')();
    assert.ok(!/site_id\s*=/.test(blocVerdict(sql)) && !/site_id\s*=/.test(blocListe(sql)), 'filtre de site présent');
  };
  R.R3 = () => {
    verifierCas('R3')();
    const r = ctrlSql('marc', EMPLOYES);
    assert.strictEqual(r.message, MESSAGE, 'message SQL');
    assert.strictEqual(mod.controlerPrenom('marc', EMPLOYES).message, MESSAGE, 'message JS');
    assert.strictEqual(mod.MESSAGE_REFUS, MESSAGE);
  };
  R.R4 = () => {
    const code = sql.replace(/--[^\n]*/g, '');
    assert.ok(/^\s*begin transaction read only;/.test(code), 'transaction read only absente');
    assert.ok(/rollback;\s*$/.test(code), 'rollback final absent');
    assert.ok(!/\b(insert|update|delete|truncate|alter|create|drop|grant|revoke|commit)\b/i.test(code), 'écriture dans le contrôle');
  };
  R.R5 = () => {
    const pl = predicat(blocListe(sql)), pv = predicat(blocVerdict(sql));
    assert.ok(pl && pv, 'prédicat introuvable');
    assert.deepStrictEqual(pl, pv, 'liste et verdict divergent');
    const ia = amorce.indexOf('Prénom unique sur tout NEXUS');
    assert.ok(ia >= 0, 'contrôle absent de l\'amorçage');
    const blocA = amorce.slice(ia, amorce.indexOf('end if;', ia));
    const pa = predicat(blocA);
    assert.ok(pa, 'prédicat d\'amorçage introuvable');
    assert.deepStrictEqual(pa, { pop: pv.pop, egal: pv.egal.split(":'prenom'").join("'Gérant Test'") }, 'amorçage diverge');
    assert.ok(blocA.includes(`raise exception 'refus : ${MESSAGE}'`), 'message d\'amorçage');
    assert.ok(amorce.indexOf('Prénom unique sur tout NEXUS') < amorce.indexOf('insert into public.employees'), 'contrôle après l\'insertion');
    const c = lireCote(pv.egal, 'e.nom');
    assert.strictEqual(mod.ACCENTS_DE, c.de, 'table JS (de)');
    assert.strictEqual(mod.ACCENTS_VERS, c.vers, 'table JS (vers)');
    // Différentiel : mêmes verdicts SQL et JS sur un balayage.
    for (const e of EMPLOYES) for (const v of [e.nom, e.nom.toUpperCase(), ` ${e.nom.toLowerCase()} `]) {
      assert.strictEqual(ctrlSql(v, EMPLOYES).ok, mod.controlerPrenom(v, EMPLOYES).ok, `SQL et JS divergent sur « ${v} »`);
    }
  };
  R.R6 = () => {
    const pv = predicat(blocVerdict(sql));
    for (const cote of [lireCote(pv.egal, 'e.nom'), lireCote(pv.egal, ":'prenom'")]) {
      assert.ok(cote, 'translate introuvable');
      assert.strictEqual([...cote.de].length, [...cote.vers].length, 'tables de longueurs différentes');
      [...cote.de].forEach((ch, i) => {
        assert.strictEqual(ch.normalize('NFD')[0], cote.vers[i], `accent mal rendu : ${ch}`);
      });
      for (const ch of 'éèêëàâäîïôöùûüçÉÈÊÀÇÔÎ') assert.ok(cote.de.includes(ch), `accent absent : ${ch}`);
    }
  };
  R.R7 = () => {
    assert.ok(doc.includes('outils/controle-prenom-unique.sql'), 'doc : script absent');
    assert.ok(doc.includes(MESSAGE), 'doc : message absent');
    assert.ok(/tous les sites/i.test(doc), 'doc : portée tous sites absente');
    assert.ok(/insensible à la casse et aux accents/.test(doc), 'doc : comparaison absente');
    assert.ok(/futur écran de création de comptes devra appeler ce même contrôle/.test(doc), 'doc : futur écran absent');
    assert.ok(doc.indexOf('## 0. Contrôle préalable') < doc.indexOf('## 1. Créer le compte'), 'doc : contrôle après création');
  };
  return R;
}
const BASE = { sql: SQL, js: JS, amorce: AMORCE, doc: DOC };
function rouge(r, t) { try { regles(t)[r](); return false; } catch (e) { return true; } }

// 1. Les règles passent sur les fichiers du dépôt.
const R = regles(BASE);
for (const r of Object.keys(R)) { R[r](); console.log(`  ✓ ${r}`); }

// 2. Mutants : chacun doit rougir sa règle.
const rep = (f, a, b) => (t) => {
  assert.ok(t[f].includes(a), `ancre absente (${f}) : ${a}`);
  return { ...t, [f]: t[f].split(a).join(b) };
};
const rep1 = (f, a, b) => (t) => {
  assert.ok(t[f].includes(a), `ancre absente (${f}) : ${a}`);
  return { ...t, [f]: t[f].replace(a, b) };
};
const MUTANTS = [
  ['R1', 'lower retiré (SQL)', rep('sql', "lower(regexp_replace(btrim(translate(:'prenom'", "(regexp_replace(btrim(translate(:'prenom'")],
  ['R1', 'translate retiré côté candidat (SQL)', (t) => ({ ...t, sql: t.sql.split(/translate\(:'prenom', '[^']*', '[^']*'\)/).join(":'prenom'") })],
  ['R1', 'btrim retiré (SQL)', rep('sql', "btrim(translate(e.nom", "(translate(e.nom")],
  ['R1', 'espaces répétés non repliés (SQL)', rep('sql', "'\\s+', ' ', 'g'", "'\\s\\s', ' ', 'g'")],
  ['R1', 'accents non retirés (JS)', rep('js', "translate(String(p == null ? '' : p), ACCENTS_DE, ACCENTS_VERS)", "String(p == null ? '' : p)")],
  ['R1', 'casse respectée (JS)', rep('js', "    .toLowerCase();\n", "    ;\n")],
  ['R2', 'comptes de test ignorés (SQL)', rep('sql', ' or e.compte_test = true', '')],
  ['R2', 'inactifs comptés (JS)', rep('js', '(e.actif === true || e.compte_test === true) && ', '')],
  ['R2', 'filtre de site ajouté (SQL)', rep('sql', "where (e.actif = true or e.compte_test = true)", "where (e.actif = true or e.compte_test = true) and e.site_id = current_employee_site_id()")],
  ['R2', 'filtre actif retiré (SQL)', rep('sql', 'e.actif = true or ', 'true or ')],
  ['R3', 'message modifié (SQL)', rep1('sql', "'REFUS : ce prénom existe déjà, ajoutez une initiale'", "'REFUS : prénom déjà pris'")],
  ['R3', 'message modifié (JS)', rep('js', "'ce prénom existe déjà, ajoutez une initiale'", "'prénom déjà pris'")],
  ['R3', 'prénom vide accepté (SQL)', rep('sql', "when btrim(coalesce(:'prenom', '')) = '' then 'REFUS : prénom vide'\n  ", '')],
  ['R3', 'prénom vide accepté (JS)', rep('js', "if (cle === '') return", "if (false) return")],
  ['R4', 'transaction en écriture', rep('sql', 'begin transaction read only;', 'begin;')],
  ['R4', 'commit au lieu de rollback', rep('sql', '\nrollback;\n', '\ncommit;\n')],
  ['R4', 'écriture glissée', rep('sql', '\nrollback;\n', "\ndelete from public.employees where false;\nrollback;\n")],
  ['R5', 'contrôle retiré de l\'amorçage', (t) => { const i = t.amorce.indexOf('  -- Prénom unique'); const j = t.amorce.indexOf('end if;', t.amorce.indexOf('ajoutez une initiale', i)) + 'end if;\n'.length; return { ...t, amorce: t.amorce.slice(0, i) + t.amorce.slice(j) }; }],
  ['R5', 'amorçage sans comptes de test', rep('amorce', ' or e.compte_test = true', '')],
  ['R5', 'amorçage sensible aux accents', rep1('amorce', "translate('Gérant Test', ", "concat('Gérant Test', ")],
  ['R5', 'amorçage avec un autre message', rep('amorce', "'refus : ce prénom existe déjà, ajoutez une initiale'", "'refus : doublon'")],
  ['R5', 'liste et verdict divergent', rep1('sql', "where (e.actif = true or e.compte_test = true)\n  and", "where (e.actif = true)\n  and")],
  ['R5', 'table JS divergente', rep('js', "const ACCENTS_DE = 'ÀÁÂÃÄÅ", "const ACCENTS_DE = 'ÀÁÂÃÄÆ")],
  ['R6', 'accent mal rendu (é vers a)', (t) => ({ ...t, sql: t.sql.split("'AAAAAAaaaaaaCcEEEEeeee").join("'AAAAAAaaaaaaCcEEEEeaee") })],
  ['R6', 'é absent de la table', (t) => ({ ...t, sql: t.sql.split("ÈÉÊËèéêë").join("ÈÉÊËèXêë") })],
  ['R7', 'doc sans futur écran', rep('doc', 'futur écran de création de comptes devra appeler ce même contrôle', 'futur écran')],
  ['R7', 'doc sans portée tous sites', (t) => ({ ...t, doc: t.doc.replace(/tous les sites/gi, 'du site') })],
  ['R7', 'doc sans message', rep('doc', MESSAGE, 'prénom déjà pris')],
];
for (const r of Object.keys(R)) assert.ok(MUTANTS.some(([rr]) => rr === r), `${r} : aucun mutant`);
for (const [r, nom, f] of MUTANTS) {
  const muté = f(BASE);
  assert.ok(Object.keys(BASE).some((k) => muté[k] !== BASE[k]), `mutant sans effet : ${nom}`);
  assert.ok(rouge(r, muté), `mutant survivant (${r}) : ${nom}`);
  console.log(`  ✓ mutant tué (${r}) : ${nom}`);
}

console.log('\ntest_prenom_unique_creation_compte_20261217 : OK');
