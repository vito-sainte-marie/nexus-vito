'use strict';
// Archivage des 325 alertes d'inventaire critiques anciennes (décision du gérant du 13/12/2026) : script de DONNÉES, jamais une migration.
// Épreuves sur le texte du script et du retour arrière, et sur les lecteurs de inventaire_alertes (ce que l'archivage change pour Pulse, Brief et l'Inventaire).
const assert = require('assert'); const fs = require('fs'); const path = require('path');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const lire = f => fs.readFileSync(f, 'utf8');
const SQL = lire('docs/deploiement/archivage-alertes-inventaire-critiques-20261213.sql'), RET = lire('docs/deploiement/retour-arriere-archivage-alertes-inventaire-critiques-20261213.sql');
const code = (s) => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const SQLC = code(SQL), RETC = code(RET);

// Le script : données seulement, périmètre exact, garde, traçabilité, retour arrière
ok(!fs.readdirSync('supabase/migrations').some(f => /archiv.*alertes|alertes.*archiv/i.test(f)), 'aucune migration : le script est un fichier de données de docs/deploiement');
ok(!/\b(delete|truncate|drop|alter|create|insert|grant|revoke)\b/i.test(SQLC.replace(/'[^']*'/g, "''")), 'aucune suppression ni changement de structure : un seul UPDATE');
ok((SQLC.match(/\bupdate\s+public\.inventaire_alertes\b/g) || []).length === 1 && !/(^|\n)\s*update\s+(?!public\.inventaire_alertes\b)/i.test(SQLC), 'un seul UPDATE, sur inventaire_alertes');
const portee = /where a\.site = 'vito-sainte-marie' and a\.gravite = 'critique' and a\.statut in \('ouverte', 'controle_manager_requis'\)\s+and a\.cree_le < timestamptz '2026-12-13 00:00:00\+01'/;
ok(portee.test(SQLC), 'périmètre exact : site vito-sainte-marie, gravité critique, statut ouverte ou controle_manager_requis, créées avant le 13/12/2026');
ok(!/'attention'|'sous_observation'/.test(SQLC.replace(/group by[\s\S]*/g, '')), 'les alertes « attention » et « sous_observation » ne sont jamais ciblées');
ok(/select 325::int as attendu/.test(SQLC) && /where a\.id = cible\.id and \(select n from compte\) = \(select attendu from params\)/.test(SQLC), 'garde : rien n\'est modifié si le nombre de lignes n\'est pas exactement 325 (donc sans effet sur Test, et idempotent)');
ok(/set statut = 'archivee'/.test(SQLC) && /resolue_le = now\(\)/.test(SQLC) && /Archivée sur décision du gérant du 13\/12\/2026 \(stock ancien jamais traité\)/.test(SQLC), 'statut archivee, resolue_le = now() (convention des alertes terminées), phrase du gérant en traçabilité');
ok(/coalesce\(' \| résolution précédente : ' \|\| cible\.resolution, ''\)/.test(SQLC), 'l\'ancienne résolution n\'est pas perdue : elle est rappelée après la phrase');
ok(/for update/.test(SQLC) && /as instantane/.test(SQLC) && /jsonb_agg\(jsonb_build_object\('id', c\.id, 'statut', c\.statut, 'resolution', c\.resolution,\s*'commentaire_manager', c\.commentaire_manager, 'resolue_le', c\.resolue_le\)/.test(SQLC), 'lignes verrouillées ; l\'instantané (id, statut, résolution, commentaire, date) est rendu pour le retour arrière exact');
ok(/-- 1\. CONTRÔLE AVANT/.test(SQL) && /-- 2\. ARCHIVAGE/.test(SQL) && /-- 3\. CONTRÔLE APRÈS/.test(SQL) && /restant_dans_la_portee/.test(SQL) && /archivees_par_ce_script/.test(SQL), 'contrôle avant, archivage, contrôle après (restant dans la portée, archivées par ce script)');
ok(/jsonb_to_recordset\('\[\]'::jsonb\)/.test(RETC) && /a\.statut = 'archivee' and a\.resolution like 'Archivée sur décision du gérant du 13\/12\/2026%'/.test(RETC) && /set statut = i\.statut, resolution = i\.resolution, commentaire_manager = i\.commentaire_manager, resolue_le = i\.resolue_le/.test(RETC), 'retour arrière exact : rétablit les quatre colonnes, seulement sur les lignes archivées par ce script');
ok(!/\b(delete|truncate|drop|alter|create|insert)\b/i.test(RETC.replace(/'[^']*'/g, "''")), 'le retour arrière ne supprime ni ne crée rien');

// Ce que l'archivage change pour les lecteurs
const brief = lire('nexus-brief-donnees.js'), manager = lire('nexus-inventaire-manager-donnees.js'), plan = lire('nexus-inventaire-plan-donnees.js');
const listes = (src) => (src.match(/\.in\('statut', \[[^\]]*\]\)/g) || []);
ok(listes(brief).filter(l => /ouverte/.test(l)).length === 2 && listes(brief).every(l => !/archivee/.test(l)), 'Pulse et Brief : les deux décomptes d\'alertes (toutes, critiques) ne lisent que ouverte et controle_manager_requis : l\'archivage les retire');
ok(listes(manager).filter(l => /ouverte/.test(l)).every(l => !/archivee/.test(l)) && listes(plan).every(l => !/archivee/.test(l)), 'Inventaire (alertes à traiter, plan) : aucun lecteur d\'alertes ouvertes n\'inclut archivee');
ok(/in\('statut', \['resolue', 'archivee', 'ignoree'\]\)/.test(manager), 'seul l\'historique des décisions de la période inclut archivee (elles y apparaîtront comme décisions, avec la phrase du gérant)');
const ecrivains = fs.readdirSync('.').filter(f => /\.(js|html)$/.test(f) && !/^test_/.test(f) && /statut:\s*'archivee'/.test(lire(f)));
ok(ecrivains.length === 0, 'aucun code applicatif n\'écrit « archivee » : ce script est le seul, rien ne rouvre ni ne réécrit une alerte archivée');
ok(/'ouverte'::text, 'en_cours'::text, 'resolue'::text, 'ignoree'::text, 'archivee'::text/.test(lire('supabase/migrations/20260830103732_inventaire_cycle_observation_alertes.sql')), 'le statut archivee existe déjà dans la contrainte de la table (migration du 30/08/2026)');
const migs = fs.readdirSync('supabase/migrations').map(f => lire(path.join('supabase/migrations', f)));
ok(!migs.some(s => /create (or replace )?trigger[^;]*inventaire_alertes/i.test(s)), 'aucun trigger sur inventaire_alertes dans les migrations du dépôt (vérifié aussi dans le catalogue de Test : aucun)');

// Mutants
const mut = (nom, f) => { const M = f(SQL); assert.notStrictEqual(M, SQL, 'mutant sans effet : ' + nom); const Mc = code(M); const detecte = !(portee.test(Mc) && /where a\.id = cible\.id and \(select n from compte\) = \(select attendu from params\)/.test(Mc) && !/\bdelete\b/i.test(Mc) && /select 325::int as attendu/.test(Mc) && /'ouverte', 'controle_manager_requis'\)/.test(Mc)); ok(detecte, 'mutant « ' + nom + ' » : détecté'); };
mut('sans garde sur le nombre de lignes', s => s.replace('where a.id = cible.id and (select n from compte) = (select attendu from params)', 'where a.id = cible.id'));
mut('portée élargie aux alertes « attention »', s => s.replace("a.gravite = 'critique' and a.statut", "a.gravite in ('critique','attention') and a.statut"));
mut('suppression au lieu de l\'archivage', s => s.replace("update public.inventaire_alertes a\n  set statut = 'archivee'", "delete from public.inventaire_alertes a using cible where a.id = cible.id and false; update public.inventaire_alertes a\n  set statut = 'archivee'"));
mut('attendu modifié', s => s.replace('325::int', '326::int'));
console.log(n + ' épreuves OK');
