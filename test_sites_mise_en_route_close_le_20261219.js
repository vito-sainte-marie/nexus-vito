// MULTISITE-C1, clôture de la mise en route (décision du gérant relayée par Guardian 7846635630, point 2).
// Règle : la migration 20261219110000 ajoute une seule colonne nullable, sites.mise_en_route_close_le, de façon idempotente ;
// elle reprend le site pilote seulement (garde is null), n'écrit nulle part ailleurs, n'ouvre aucun droit et ne crée aucune
// fonction : l'écriture passe par la politique existante createur_update_sites (référentiel v1.3, 12.10 : règle, épreuve, mutants).
// L'identifiant du site pilote n'est écrit dans aucun test : il est relu dans la migration B1 20261218100000, seule autre
// exception nommée. Ces épreuves lisent le texte : la migration n'est exécutée contre aucune base ici.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { if (/^ancre absente/.test(e.message)) throw e; rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { if (!s.includes(x)) throw new Error('ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const FICHIER = 'supabase/migrations/20261219110000_sites_mise_en_route_close_le.sql';
const B1 = 'supabase/migrations/20261218100000_station_config_localisation_insite360.sql';
const C1 = 'supabase/migrations/20261219100000_multisite_c1_mise_en_route_etat.sql';
const PROCEDURE = 'docs/deploiement/procedure-mise-en-route-station.md';
const brut = lire(FICHIER);
const sql = s => s.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').toLowerCase();
const blob = f => { const o = fs.readFileSync(path.join(D, f)); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + o.length + '\0'), o])).digest('hex'); };
// L'identifiant du site pilote, tel que B1 le nomme dans sa reprise.
const PILOTE = (/where site = '([a-z0-9-]+)'/.exec(sql(lire(B1))) || [])[1];
assert.ok(PILOTE, 'identifiant du site pilote introuvable dans B1');

// Règle 1 : une colonne, nullable, sans défaut, idempotente.
function colonne(src) {
  const s = sql(src);
  assert.ok(s.includes('alter table public.sites add column if not exists mise_en_route_close_le timestamptz null;'), 'add column if not exists, timestamptz null');
  assert.ok(!/not null/.test(s.replace(/is null/g, '')) && !/\bdefault\b/.test(s), 'ni NOT NULL ni défaut');
  assert.ok((s.match(/add column/g) || []).length === 1 && (s.match(/alter table/g) || []).length === 1, 'une seule colonne, un seul ALTER');
  assert.ok(!/\b(drop|rename|alter column|add constraint|create index|create table)\b/.test(s), 'rien d\'autre sur le schéma');
}
// Règle 2 : la reprise est bornée au site pilote, gardée par is null, et c'est la seule écriture.
function reprise(src) {
  const s = sql(src);
  const u = s.match(/update [^;]*;/g) || [];
  assert.ok(u.length === 1, 'un seul UPDATE (' + u.length + ')');
  assert.ok(u[0] === "update public.sites set mise_en_route_close_le = now() where site_id = '" + PILOTE + "' and mise_en_route_close_le is null;", 'reprise exacte : site pilote, now(), garde is null : ' + u[0]);
  assert.ok(!/\b(insert|delete|truncate|merge|copy)\b/.test(s), 'aucune autre écriture');
}
// Règle 3 : aucun droit, aucune politique, aucune fonction.
function droits(src) {
  const s = sql(src);
  assert.ok(!/\b(grant|revoke)\b/.test(s), 'ni GRANT ni REVOKE');
  assert.ok(!/\banon\b/.test(s), 'anon n\'est pas nommé');
  assert.ok(!/\b(policy|function|procedure|trigger|security definer|row level)\b/.test(s), 'ni politique, ni fonction, ni trigger, ni DEFINER');
  assert.ok(!/begin;|commit;/.test(s), 'pas de transaction explicite');
}
// Règle 4 : aucun autre nom réel. Le seul littéral de la migration est l'identifiant du site pilote, celui de B1.
function nomsReels(src) {
  const lits = (src.replace(/--[^\n]*/g, '').match(/'(?:[^']|'')*'/g) || []).map(x => x.slice(1, -1));
  const sansCommentaireDeColonne = lits.filter(l => !l.startsWith('Date de clôture'));
  assert.ok(sansCommentaireDeColonne.length === 1 && sansCommentaireDeColonne[0] === PILOTE, 'un seul littéral, l\'identifiant du site pilote de B1 : ' + JSON.stringify(sansCommentaireDeColonne));
  const horsReprise = src.split("'" + PILOTE + "'").join('');
  assert.ok(!/https?:\/\/|@|\b\d{2,}[,.]\d{2}\b/.test(horsReprise.replace(/--[^\n]*/g, '')), 'ni URL, ni adresse, ni montant');
  assert.ok(!horsReprise.includes(PILOTE), 'l\'identifiant du site pilote n\'apparaît qu\'une fois');
}

colonne(brut); ok(true, 'règle 1 : une colonne nullable, sans défaut, add column if not exists');
reprise(brut); ok(true, 'règle 2 : reprise bornée au site pilote (identifiant de B1), garde is null, seule écriture');
droits(brut); ok(true, 'règle 3 : ni GRANT, ni REVOKE, ni anon, ni politique, ni fonction, ni DEFINER');
nomsReels(brut); ok(true, 'règle 4 : aucun autre nom réel, l\'identifiant du site pilote une seule fois');

// Règle 5 : la fonction C1 n'est pas touchée, son blob reste celui que Guardian a mesuré.
ok(blob(C1) === 'c890d703c507a1ebbeb86182a059cbf006573f8e', 'C1 inchangée : blob c890d703');
ok(!sql(lire(C1)).includes('mise_en_route_close_le'), 'mise_en_route_etat ne lit pas la colonne');
// Règle 6 : ordre et qualification.
const ordre = fs.readdirSync(path.join(D, 'supabase/migrations')).filter(f => /^\d{14}_/.test(f)).sort();
ok(ordre.indexOf(path.basename(FICHIER)) === ordre.indexOf(path.basename(C1)) + 1, 'la migration suit immédiatement 20261219100000');
const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261219110000'];
ok(q && q.etat === 'additive_compatible_avant_code' && q.procedure === PROCEDURE && fs.existsSync(path.join(D, PROCEDURE)) && JSON.stringify(q.objets_crees) === '["column sites.mise_en_route_close_le"]', 'fiche : additive, procédure présente, une colonne créée');
ok(q && q.trace.includes(blob(FICHIER)), 'fiche : le blob annoncé est celui du fichier (' + blob(FICHIER).slice(0, 8) + ')');
// Règle 6 bis : la mesure de Guardian 7847189093 (point 1) est présente et liée au blob recalculé du fichier ;
// toute modification du fichier la rend périmée et rougit cette épreuve.
function mesure(fiche, blobFichier) {
  const m = fiche && fiche.mesure;
  assert.ok(m, 'mesure présente');
  assert.ok(m.blob_migration === blobFichier && m.blob_provenance === 'git hash-object ' + FICHIER, 'blob de la mesure = blob du fichier');
  assert.ok(m.source === 'catalogue' && m.par === 'Guardian' && m.le === '2026-12-18T16:50:36Z' && m.lecture_seule === false && /PostgreSQL 17\.6/.test(m.moteur), 'source, auteur, horodatage du commentaire 7847189093, moteur');
  assert.ok(/7847189093/.test(fiche.valide_par) && /7847189093/.test(m.outil), 'valide_par et outil citent 7847189093');
  for (const t of ['toujours 4', 'pas de SELECT pour anon', '1 ligne datee', '11 comptes non createurs', '0 ligne modifiee', 'seule createur_update_sites', 'aucune reecriture de table', 'je_suis_createur() = true', 'Production non appliquee'])
    assert.ok(m.verdict.includes(t), 'verdict : « ' + t + ' »');
}
mesure(q, blob(FICHIER)); ok(true, 'règle 6 bis : mesure Guardian 7847189093 présente, blob égal au fichier (' + blob(FICHIER).slice(0, 8) + '), chiffres du commentaire');
// Règle 7 : la procédure dit le geste de clôture et la réouverture hors écran.
const proc = lire(PROCEDURE);
ok(proc.includes('mise_en_route_close_le') && proc.includes('Clore la mise en route') && proc.includes('createur_update_sites') && /réouverture/i.test(proc) && proc.includes('GO du gérant') && proc.includes('20261219110000'), 'procédure : clôture par le créateur, réouverture hors écran sur GO du gérant');
// Règle 8 (Guardian 7847189093) : sur Test, un compte de rôle manager de la station de test est créateur dans les données.
// Une épreuve de refus d'écriture ne s'en sert pas comme manager ; la procédure le dit et désigne un autre compte.
function compteEcarte(p) {
  assert.ok(/Compte à écarter sur Test/.test(p) && p.includes('je_suis_createur() = true') && /ne le prenez pas comme manager/.test(p) && /manager ou un gérant d'un autre site/.test(p), 'procédure : compte manager créateur de la station de test écarté');
}
compteEcarte(proc); ok(true, 'règle 8 : le compte manager créateur de la station de test n\'est pas pris comme manager (procédure)');

mutantTue('la colonne devient NOT NULL', () => colonne(sans(brut, 'timestamptz null;', 'timestamptz not null default now();')));
mutantTue('la colonne prend un défaut', () => colonne(sans(brut, 'timestamptz null;', 'timestamptz null default now();')));
mutantTue('if not exists retiré', () => colonne(sans(brut, 'sites add column if not exists', 'sites add column')));
mutantTue('une seconde colonne', () => colonne(brut + '\nalter table public.sites add column if not exists x text;'));
mutantTue('garde is null retirée', () => reprise(sans(brut, '\n   and mise_en_route_close_le is null;', ';')));
mutantTue('reprise sur tous les sites', () => reprise(sans(brut, "where site_id = '" + PILOTE + "'\n   and", 'where')));
mutantTue('reprise sur un autre site', () => reprise(sans(brut, "'" + PILOTE + "'", "'site-x'")));
mutantTue('une seconde écriture sur sites', () => reprise(brut + "\nupdate public.sites set acces_createur_autorise = true where site_id = 'site-x';"));
mutantTue('une écriture ailleurs', () => reprise(brut + "\ninsert into public.station_config(site) values ('site-x');"));
mutantTue('grant à anon', () => droits(brut + '\ngrant update (mise_en_route_close_le) on public.sites to anon;'));
mutantTue('grant de colonne à authenticated', () => droits(brut + '\ngrant update (mise_en_route_close_le) on public.sites to authenticated;'));
mutantTue('fonction SECURITY DEFINER', () => droits(brut + "\ncreate function public.clore(p text) returns void language sql security definer as $$ select 1 $$;"));
mutantTue('nouvelle politique', () => droits(brut + '\ncreate policy p on public.sites for update using (true);'));
mutantTue('un autre nom réel', () => nomsReels(brut + "\n-- note\nselect 'Station Exemple';"));
mutantTue('le site pilote nommé deux fois', () => nomsReels(sans(brut, "and mise_en_route_close_le is null;", "and mise_en_route_close_le is null and site_id <> 'x' or site_id = '" + PILOTE + "';")));
mutantTue('mesure retirée de la fiche', () => { const f = JSON.parse(JSON.stringify(q)); delete f.mesure; mesure(f, blob(FICHIER)); });
mutantTue('mesure liée à un autre blob (fichier modifié après mesure)', () => mesure(q, crypto.createHash('sha1').update(brut + '\n').digest('hex')));
mutantTue('mesure datée autrement que le commentaire', () => { const f = JSON.parse(JSON.stringify(q)); f.mesure.le = '2026-12-18T12:00:00Z'; mesure(f, blob(FICHIER)); });
mutantTue('mesure sans les 11 comptes à 0 ligne', () => { const f = JSON.parse(JSON.stringify(q)); f.mesure.verdict = f.mesure.verdict.replace('0 ligne modifiee', '1 ligne modifiee'); mesure(f, blob(FICHIER)); });
mutantTue('valide_par ne cite plus 7847189093', () => { const f = JSON.parse(JSON.stringify(q)); f.valide_par = 'Guardian'; mesure(f, blob(FICHIER)); });
mutantTue('procédure sans le compte à écarter', () => compteEcarte(sans(proc, 'ne le prenez pas comme manager', 'prenez-le comme manager')));
console.log(n + ' épreuves OK');
