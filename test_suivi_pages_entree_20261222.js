'use strict';
// SUIVI-PAGES-CONSULTEES, incrément 2 : épreuve du point d'entrée client nexusNoterPageConsultee (bloc NEXUS-SUIVI-PAGES de nexus-auth.js), exécuté tel quel
// avec un faux client, un faux document et un faux stockage. Ce que cette épreuve NE prouve PAS : un navigateur réel (visibilitychange, localStorage), la base
// (RLS, on conflict), le coût réel d'un envoi : tout cela est la recette de Guardian. Règle 12.10 : jeux qui diffèrent et mutants. Aucune donnée réelle.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const AUTH = lire('nexus-auth.js'), PAGE = lire('nexus-page.js');
const bloc = src => { const a = src.indexOf('/* NEXUS-SUIVI-PAGES:DEBUT'), b = src.indexOf('/* NEXUS-SUIVI-PAGES:FIN */'); if (a < 0 || b < a) throw new Error('bloc absent'); return src.slice(a, b); };
const identifiant = (() => { const g = {}; new Function('global', PAGE.replace(/\}\)\(.*$/s, '') ? 'var window=global;' + PAGE.replace(/\(function \(global\)/, '(function (global)').replace(/\}\)\((.*)\);?\s*$/s, '})(global);') : '').call(null, g); return g.NexusPage && g.NexusPage.identifiant; })();

// Une exécution : renvoie ce que le faux client a reçu.
function jouer(src, o) {
  o = o || {};
  const etat = { rejetGere: null, sansGestionnaire: false }, appels = [], ecouteurs = [], taches = [], memoire = {};
  const doc = { visibilityState: o.visible === false ? 'hidden' : 'visible', addEventListener: (t, f) => ecouteurs.push(f), removeEventListener: (t, f) => { const i = ecouteurs.indexOf(f); if (i >= 0) ecouteurs.splice(i, 1); } };
  const traces = { alert: 0, console: 0, leve: [] };
  // o.erreur : null | 'resultat-23505' | 'resultat-42501' | 'rejet-23505' | 'rejet-42501' | 'reseau' (rejet sans code)
  const reponse = () => {
    const e = o.erreur;
    return { then: (ok, ko) => {
      const appeler = (fn, v) => { if (typeof fn !== 'function') { etat.sansGestionnaire = true; return; } try { fn(v); } catch (x) { traces.leve.push(x); } };
      if (!e) appeler(ok, { error: null }); else if (e.startsWith('resultat-')) appeler(ok, { error: { code: e.slice(9) } }); else if (e === 'reseau') appeler(ko, new Error('reseau')); else appeler(ko, { code: e.slice(6) });
    } };
  };
  const client = { from: t => ({ insert: (ligne, opt) => { appels.push({ t, ligne, opt, op: 'insert' }); if (o.upsertLeve) throw new Error('synchrone'); return reponse(); }, upsert: (ligne, opt) => { appels.push({ t, ligne, opt, op: 'upsert' }); return reponse(); }, select: () => { appels.push({ t, op: 'select' }); return {}; } }) };
  const stockage = o.sansStockage ? null : { getItem: k => (o.stockageLeve ? (() => { throw new Error('ferme'); })() : k in memoire ? memoire[k] : null), setItem: (k, v) => { if (o.stockageLeve) throw new Error('plein'); memoire[k] = v; } };
  const f = new Function('alert', 'console', 'return (function(){' + bloc(src) + '\nreturn nexusNoterPageConsultee;})()')(() => { traces.alert++; }, { log() { traces.console++; }, error() { traces.console++; }, warn() { traces.console++; }, info() { traces.console++; } });
  let t = o.t || 1800000000000; const dep = { client: o.sansClient ? null : client, document: doc, stockage, maintenant: () => t, plusTard: fn => taches.push(fn), page: o.page === undefined ? 'NEXUS-Cockpit-v2' : o.page };
  const emp = o.employe === undefined ? { id: 'emp-a', site_id: 'site-test-a', role: 'caissier', consultation_externe: false } : o.employe;
  let leve = null; try { f(emp, dep); } catch (e) { leve = e; }
  const vider = () => { while (taches.length) taches.shift()(); };
  return { traces, etat, appels, ecouteurs, taches, doc, vider, rejouer: (dt) => { t += dt || 0; try { f(emp, dep); } catch (e) { leve = e; } }, leve: () => leve };
}
const envois = r => { r.vider(); return r.appels; };

function epreuve(src) {
  const e = [];
  const c = (cond, m) => { if (!cond) e.push(m); };
  // 1. Page ouverte et visible : un envoi, trois colonnes, rien d'autre.
  let r = jouer(src); const a = envois(r);
  c(a.length === 1 && a[0].op === 'insert' && a[0].t === 'pages_consultees', 'une page visible : un envoi sur pages_consultees');
  if (a[0]) {
    c(JSON.stringify(Object.keys(a[0].ligne).sort()) === '["employee_id","page","site"]', 'colonnes envoyées : site, employee_id, page seulement (ni vue_le, ni tranche, ni id)');
    c(a[0].ligne.site === 'site-test-a' && a[0].ligne.employee_id === 'emp-a' && a[0].ligne.page === 'NEXUS-Cockpit-v2', 'valeurs : site, employé et page de la session');
    c(a[0].opt === undefined, 'insert simple : aucune option (ni onConflict ni ignoreDuplicates)');
  }
  c(!r.appels.some(x => x.op === 'select' || x.op === 'upsert'), 'aucune lecture, aucun upsert');
  // 2. Aucun envoi avant la tâche différée (non bloquant).
  r = jouer(src); c(r.appels.length === 0 && r.taches.length === 1, 'envoi différé, rien de synchrone');
  // 3. Pages refusées côté client : ?, #, /, extension, vide, trop longue, non-chaîne.
  for (const [p, att, nom] of [['NEXUS-X?retour=1', false, '?'], ['NEXUS-X#haut', false, '#'], ['dossier/NEXUS-X', false, '/'], ['', false, 'vide'], ['a'.repeat(81), false, '81 caractères'], [null, false, 'null'], ['NEXUS-X', true, 'ordinaire'], ['a'.repeat(80), true, '80 caractères']]) {
    const x = jouer(src, { page: p }); const nb = envois(x).length; c((nb === 1) === att, 'page ' + nom + ' : ' + (att ? 'envoyée' : 'refusée'));
  }
  // 4. Nom de page : sans extension, sans paramètre, sans fragment (par NexusPage.identifiant).
  if (identifiant) for (const [u, att] of [['/NEXUS-Cockpit-v2.html', 'NEXUS-Cockpit-v2'], ['/NEXUS-Cockpit-v2.html?retour=1#x', 'NEXUS-Cockpit-v2'], ['https://exemple.test/a/NEXUS-Achats-v1.html#h', 'NEXUS-Achats-v1']]) c(identifiant(u) === att, 'identifiant ' + u + ' -> ' + att);
  // 5. Session absente, site absent, consultation externe, client absent : rien.
  for (const [nom, o] of [['session absente', { employe: null }], ['employé sans id', { employe: { site_id: 's' } }], ['employé sans site', { employe: { id: 'x' } }], ['consultation externe', { employe: { id: 'x', site_id: 's', consultation_externe: true } }], ['client absent', { sansClient: true }]]) { const x = jouer(src, o); c(envois(x).length === 0 && !x.leve(), nom + ' : aucun envoi, aucune exception'); }
  // 6. Tous les rôles sont observés (A10).
  for (const role of ['caissier', 'pompiste', 'renfort', 'manager', 'gerant']) { const x = jouer(src, { employe: { id: 'u-' + role, site_id: 's', role, consultation_externe: false } }); c(envois(x).length === 1, 'rôle ' + role + ' observé'); }
  // 7. Erreur réseau avalée ; envoi qui lève ; stockage qui lève.
  for (const [er, nom] of [['resultat-23505', 'doublon 23505 rendu dans le résultat'], ['rejet-23505', 'doublon 23505 rendu en rejet'], ['resultat-42501', 'refus 42501 rendu dans le résultat'], ['rejet-42501', 'refus 42501 rendu en rejet'], ['reseau', 'erreur réseau (rejet sans code)']]) {
    r = jouer(src, { erreur: er }); let lv = null; try { r.vider(); } catch (x) { lv = x; }
    c(!lv && !r.leve() && r.traces.leve.length === 0 && r.traces.alert === 0 && r.traces.console === 0 && !r.etat.sansGestionnaire, nom + ' : avalé, aucune exception, aucune trace, aucun message');
    c(r.appels.length === 1, nom + ' : un seul envoi, aucune relance');
  }
  r = jouer(src, { upsertLeve: true }); let leve = null; try { r.vider(); } catch (x) { leve = x; } c(!leve, 'exception synchrone de l\'envoi avalée');
  r = jouer(src, { stockageLeve: true }); leve = null; let nb = -1; try { nb = envois(r).length; } catch (x) { leve = x; } c(!leve && nb === 1, 'stockage qui lève : aucune exception, envoi quand même');
  // 8. Deux ouvertures dans la même tranche : un seul envoi ; dans deux tranches : deux envois.
  r = jouer(src); r.vider(); r.rejouer(60000); r.vider(); c(r.appels.length === 1, 'deux ouvertures dans la même tranche de 5 minutes : un seul envoi');
  r = jouer(src); r.vider(); r.rejouer(360000); r.vider(); c(r.appels.length === 2, 'deux ouvertures dans deux tranches : deux envois');
  r = jouer(src, { sansStockage: true }); r.vider(); r.rejouer(1000); r.vider(); c(r.appels.length === 2 && !r.leve(), 'sans stockage : pas d\'exception, la base dédoublonne');
  // 9. A5 option 2 : page en arrière-plan, jamais vue : aucun envoi ; vue ensuite : un envoi, une fois.
  r = jouer(src, { visible: false }); c(envois(r).length === 0 && r.ecouteurs.length === 1, 'arrière-plan : aucun envoi, un écouteur de visibilitychange');
  r.ecouteurs[0](); c(envois(r).length === 0, 'visibilitychange sans passage au premier plan : aucun envoi');
  r.doc.visibilityState = 'visible'; if (r.ecouteurs[0]) r.ecouteurs[0](); c(envois(r).length === 1 && r.ecouteurs.length === 0, 'premier passage au premier plan : un envoi, écouteur retiré');
  // 10. Branchement : appelée à la fin de nexusRequireAuth, sous try/catch, sans await.
  const m = /try \{ nexusNoterPageConsultee\(employee\); \} catch \(e\) \{[^}]*\}\s*return employee;/.exec(src);
  c(!!m && !/await\s+nexusNoterPageConsultee/.test(src), 'appel final dans nexusRequireAuth, sans await, sous try/catch');
  // 11. Formes interdites dans le bloc.
  const b = bloc(src).replace(/\/\/[^\n]*/g, '');
  c(!/\.select\(|\.rpc\(|\.delete\(|\.update\(|\.upsert\(|onConflict|ignoreDuplicates|return=representation|\.single\(|\.maybeSingle\(/.test(b), 'aucune lecture, rpc, delete ni update dans le bloc');
  c(!/vue_le|tranche\s*:/.test(b.replace(/onConflict: '[^']*'/, '')), 'ni vue_le ni tranche envoyés');
  c(/const page = d\.page !== undefined \? d\.page : \(typeof NexusPage !== 'undefined' \? NexusPage\.identifiant\(\) : ''\);/.test(b), 'le nom de page vient de NexusPage.identifiant() seul');
  c(/err\.code === '23505'/.test(b), 'le code 23505 est nommé : seul le doublon est un succès explicite');
  c(!/\bawait\b/.test(b) && !/\balert\(|\bconfirm\(|\bprompt\(/.test(b), 'ni await ni alerte dans le bloc');
  return e;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['lecture ajoutée', s => rep(s, "const requete = client.from('pages_consultees').insert(", "client.from('pages_consultees').select('id'); const requete = client.from('pages_consultees').insert(")],
  ['vue_le envoyé', s => rep(s, 'page: page });\n        const traiter', "page: page, vue_le: new Date().toISOString() });\n        const traiter")],
  ['tranche envoyée', s => rep(s, 'page: page });\n        const traiter', 'page: page, tranche: 1 });\n        const traiter')],
  ['ancien upsert avec onConflict revient', s => rep(s, 'client.from(\'pages_consultees\').insert({ site: employee.site_id, employee_id: employee.id, page: page });', "client.from('pages_consultees').upsert({ site: employee.site_id, employee_id: employee.id, page: page }, { onConflict: 'site,employee_id,page,tranche', ignoreDuplicates: true });")],
  ['insert avec onConflict', s => rep(s, 'employee_id: employee.id, page: page });\n        const traiter', "employee_id: employee.id, page: page }, { onConflict: 'site,employee_id,page,tranche' });\n        const traiter")],
  ['select ajouté après insert', s => rep(s, 'employee_id: employee.id, page: page });\n        const traiter', 'employee_id: employee.id, page: page }).select();\n        const traiter')],
  ['23505 lève', s => rep(s, "if (err.code === '23505') return;", "if (err.code === '23505') throw new Error('doublon');")],
  ['23505 alerte', s => rep(s, "if (err.code === '23505') return;", "if (err.code === '23505') { alert('doublon'); return; }")],
  ['23505 trace en console', s => rep(s, "if (err.code === '23505') return;", "if (err.code === '23505') { console.error('doublon'); return; }")],
  ['autre code traité comme succès (tout code)', s => rep(s, "if (err.code === '23505') return;", 'if (err.code) return;')],
  ['autre erreur non avalée (lève)', s => rep(s, '/* autre erreur : avalée, aucune trace */', "throw new Error('refus');")],
  ['autre erreur affichée', s => rep(s, '/* autre erreur : avalée, aucune trace */', "alert('refus');")],
  ['rejet non géré', s => rep(s, 'requete.then(traiter, (rejet) => { traiter({ error: rejet }); })', 'requete.then(traiter)')],
  ['rejet qui lève', s => rep(s, '(rejet) => { traiter({ error: rejet }); }', '(rejet) => { throw rejet; }')],
  ['résultat en erreur ignoré mais lève sur rejet 23505', s => rep(s, 'traiter({ error: rejet });', "if (rejet && rejet.code === '23505') throw rejet;")],
  ['page non filtrée (? # /)', s => rep(s, "/^[A-Za-z0-9._-]{1,80}$/.test(page)", 'true')],
  ['page de 200 caractères admise', s => rep(s, '{1,80}$/.test(page)', '{1,200}$/.test(page)')],
  ['session absente non vérifiée', s => rep(s, '!employee || !employee.id || !employee.site_id || ', '')],
  ['consultation externe écrit', s => rep(s, ' || employee.consultation_externe) return;', ') return;')],
  ['dédoublonnage local retiré', s => rep(s, 'if (deja === tranche) return;', '')],
  ['dédoublonnage local sans tranche (tout le temps)', s => rep(s, 'if (deja === tranche) return;', 'if (deja) return;')],
  ['arrière-plan compté tout de suite', s => rep(s, "if (doc.visibilityState === 'hidden') {", 'if (false) {')],
  ['réveil sans vérifier le premier plan', s => rep(s, "if (doc.visibilityState === 'hidden') return;\n        doc.removeEventListener", 'doc.removeEventListener')],
  ['envoi synchrone', s => rep(s, 'plus_tard(envoyer);\n    }', 'envoyer();\n    }')],
  ['exception de l\'envoi non avalée', s => rep(s, "      } catch (e) { /* avalé */ }\n    };", '      } finally {}\n    };')],
  ['exception du stockage non avalée', s => rep(s, "try { deja = stockage ? stockage.getItem(cle) : null; } catch (e) { deja = null; }", 'deja = stockage ? stockage.getItem(cle) : null;')],
  ['appel avec await', s => rep(s, 'try { nexusNoterPageConsultee(employee); }', 'try { await nexusNoterPageConsultee(employee); }')],
  ['appel sans try/catch', s => rep(s, 'try { nexusNoterPageConsultee(employee); } catch (e) { /* le suivi ne bloque jamais une page */ }', 'nexusNoterPageConsultee(employee);')],
  ['appel retiré', s => rep(s, 'try { nexusNoterPageConsultee(employee); } catch (e) { /* le suivi ne bloque jamais une page */ }\n', '')],
  ['rôle exclu (manager non observé)', s => rep(s, '|| employee.consultation_externe) return;', "|| employee.consultation_externe || employee.role === 'manager') return;")],
  ['nom de page avec paramètre', s => rep(s, "NexusPage.identifiant() : ''", "NexusPage.identifiant() + location.search : ''")],
];
(() => {
  const base = epreuve(AUTH); ok(base.length === 0, 'point d\'entrée : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  ok(!!identifiant, 'NexusPage.identifiant chargé pour l\'épreuve');
  for (const [nom, mut] of MUTANTS) { let tue; try { const s = mut(AUTH); ok(s !== AUTH, 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); } ok(tue, 'mutant tué : ' + nom); }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
