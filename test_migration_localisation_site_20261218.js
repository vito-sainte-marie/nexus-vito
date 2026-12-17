// MULTISITE-B1 (18/12/2026) : la migration 20261218100000 est additive, idempotente et n'ouvre aucun droit.
// Règle : trois colonnes nulles, quatre contraintes qui reprennent les gardes de l'écran, reprise du site pilote seulement si elle est encore vide,
// ni GRANT, ni REVOKE, ni POLICY, ni fonction (référentiel v1.3, 12.10 : règle, épreuve, mutants). Les valeurs reprises ne sont écrites dans aucun test :
// la reprise est vérifiée par sa forme, et par les empreintes données dans la PR.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const FICHIER = 'supabase/migrations/20261218100000_station_config_localisation_insite360.sql';
const brut = lire(FICHIER);
const sql = s => s.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').toLowerCase();
function regle(src) {
  const s = sql(src);
  for (const c of ['latitude numeric(9,6)', 'longitude numeric(9,6)', 'lien_insite360 text']) assert.ok(s.includes('add column if not exists ' + c), 'colonne : ' + c);
  assert.ok(!/not null/.test(s) && !/default/.test(s), 'aucune colonne NOT NULL ni valeur par défaut');
  for (const k of ['station_config_latitude_check', 'station_config_longitude_check', 'station_config_coordonnees_paire_check', 'station_config_lien_insite360_check']) {
    assert.ok(s.includes('drop constraint if exists ' + k + '; alter table public.station_config add constraint ' + k), 'contrainte idempotente : ' + k);
  }
  assert.ok(s.includes('latitude between -90 and 90') && s.includes('longitude between -180 and 180'), 'bornes');
  assert.ok(s.includes('(latitude is null) = (longitude is null)'), 'les deux ou aucune');
  assert.ok(s.includes("'^https://[^[:space:]]+$'") && s.includes('length(lien_insite360) <= 2048'), 'lien https sans espace, 2048 caractères');
  assert.ok(!/\b(grant|revoke|create policy|alter policy|drop policy|create (or replace )?function|create trigger|enable row level|drop column|drop table|truncate|delete from)\b/.test(s), 'ni droit, ni politique, ni fonction, ni suppression');
  const u = /update public\.station_config set latitude = [^;]*where site = '[a-z0-9-]+' and latitude is null and longitude is null and lien_insite360 is null;/.exec(s);
  assert.ok(u, 'reprise du site pilote gardée par is null sur les trois colonnes');
  assert.ok((s.match(/\bupdate\b/g) || []).length === 1 && (s.match(/where site = /g) || []).length === 1, 'un seul UPDATE, filtré par site');
  assert.ok(!/begin;|commit;/.test(s), 'pas de transaction explicite (l\'outil d\'application la fournit)');
}
regle(brut); ok(true, 'migration : colonnes nulles, quatre contraintes idempotentes, reprise gardée, aucun droit');
// La reprise désigne le site pilote par son identifiant seulement ; aucune URL ni coordonnée n'est écrite hors de cette migration.
ok(!/https?:\/\//.test(brut.replace(/--[^\n]*/g, '').replace(/'\^https:\/\/\[\^\[:space:\]\]\+\$'/g, '').replace(/lien_insite360 = '[^']*'/, '')), 'la seule URL de la migration est celle de la reprise');
const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261218100000'];
ok(q && q.etat === 'atomique_ou_procedure_speciale' && q.procedure && fs.existsSync(path.join(D, q.procedure)) && q.mesure && q.mesure.source === 'catalogue' && q.mesure.cible === 'udljdqxerrbbbajxubfn' && q.mesure.blob_migration === require('child_process').execFileSync('git', ['hash-object', path.join(D, 'supabase/migrations/20261218100000_station_config_localisation_insite360.sql')]).toString().trim() && /Production non appliquee/.test(q.mesure.verdict), 'fiche de qualification : procédure (faux positif de la garde additive), procédure existante, mesure Test de Guardian liée au blob de la migration');
ok(fs.existsSync(path.join(D, 'docs/deploiement/retour-arriere-station-config-localisation-insite360-20261218.sql')), 'retour arrière présent');
const ordre = fs.readdirSync(path.join(D, 'supabase/migrations')).filter(f => /^\d{14}_/.test(f)).sort();
ok(ordre[ordre.length - 1].startsWith('20261218100000') || ordre[ordre.length - 1] > '20261218100000', 'la migration est la plus récente ou suivie d\'une plus récente');
mutantTue('un GRANT est ajouté', () => regle(brut + '\ngrant select on public.station_config to anon;'));
mutantTue('une POLICY est ajoutée', () => regle(brut + '\ncreate policy p on public.station_config for select using (true);'));
mutantTue('une colonne devient NOT NULL', () => regle(sans(brut, 'lien_insite360 text;', 'lien_insite360 text not null;')));
mutantTue('une borne est élargie', () => regle(sans(brut, 'latitude between -90 and 90', 'latitude between -91 and 91')));
mutantTue('la contrainte du couple disparaît', () => regle(sans(brut, '(latitude is null) = (longitude is null)', 'true')));
mutantTue('le lien http est accepté', () => regle(sans(brut, "'^https://[^[:space:]]+$'", "'^https?://[^[:space:]]+$'")));
mutantTue('la reprise écrase une saisie (garde is null retiré)', () => regle(sans(brut, 'and latitude is null and longitude is null and lien_insite360 is null;', ';')));
mutantTue('la reprise touche tous les sites', () => regle(sans(brut, /where site = '[a-z0-9-]+'/.exec(brut)[0], 'where true')));
mutantTue('une contrainte perd son drop if exists', () => regle(sans(brut, 'drop constraint if exists station_config_latitude_check;', '')));
console.log(n + ' épreuves OK');
