// MULTISITE-C1 étape B (19/12/2026) : public.mise_en_route_etat(p_site) est une lecture seule, SECURITY INVOKER,
// filtrée par site, qui rend « inconnu » quand elle ne peut pas conclure (référentiel v1.3, 12.10 : règle, épreuve, mutants).
// Alignée sur la fiche de l'écran (Guardian 7828091553, validée en 7828638476) : la synthèse, le rang et la ligne
// acces_site sont dans la fonction, la page ne compte rien ; chaque lecture est une existence filtrée par site.
// Ces épreuves lisent le texte de la migration : la fonction n'est exécutée contre aucune base ici. Son comportement réel
// (RLS par rôle, plan d'exécution, durée) est mesuré par Guardian sur Test.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { if (/^ancre absente/.test(e.message)) throw e; rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { if (!s.includes(x)) throw new Error('ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const FICHIER = 'supabase/migrations/20261219100000_multisite_c1_mise_en_route_etat.sql';
const PROCEDURE = 'docs/deploiement/procedure-mise-en-route-station.md';
const brut = lire(FICHIER);
const sql = s => s.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').toLowerCase();
const corpsDe = s => { const m = /as \$fn\$(.*)\$fn\$;/.exec(s); assert.ok(m, 'corps $fn$ introuvable'); return m[1]; };
const sansLitteraux = s => s.replace(/'(?:[^']|'')*'/g, "'L'");
const instructions = (corps, cible) => (corps.match(new RegExp('\\b' + cible + ' := [^;]*;', 'g')) || []);
const litteraux = s => (s.match(/'(?:[^']|'')*'/g) || []).map(x => x.slice(1, -1));
const AJOUT = 'v_l := v_l || array[[cle, theme, classe, etat, detail]];';
const segments = corps => corps.split(AJOUT);
const elements = corps => segments(corps).slice(0, -1);
const segmentDe = (corps, cle) => elements(corps).find(x => x.includes("cle := '" + cle + "';"));
const BLOC_GARDE = /if v_site_lisible then begin (?:(?!end if;).)*end if;/g;
const THEMES = ['Accès', 'Identité', 'Équipe', 'Carburants', 'Boutique et stock', 'FDJ', 'Imports', 'Automatismes'];
const ETATS = ['fait', 'partiel', 'a_faire', 'inconnu'], CLASSES = ['bloquant', 'dégradé', 'optionnel'];
const INVERIFIABLES = ['supervision_referentiel'];
const SYNTHESE = ['n_fait integer', 'n_total integer', 'n_bloquants_restants integer', 'n_inconnus_bloquants integer', 'prete boolean'];

// Règle 1 : lecture seule.
function lectureSeule(src) {
  const s = sql(src), c = sansLitteraux(corpsDe(s));
  assert.ok(/\bstable\b/.test(s) && !/\bvolatile\b/.test(s), 'stable');
  assert.ok(!/\b(insert|update|delete|truncate|alter|create|drop|merge|copy|grant|revoke|perform|execute|notify|lock)\b/.test(c), 'aucune écriture ni DDL dans le corps');
  assert.ok(!/\b(insert into|update public|delete from|truncate|alter table|create table|drop table|drop column)\b/.test(s), 'aucune écriture ni DDL dans la migration');
}
// Règle 2 : INVOKER, search_path explicite.
function invoker(src) {
  const s = sql(src);
  assert.ok(s.includes('security invoker') && !s.includes('security definer'), 'security invoker');
  assert.ok(s.includes('set search_path = public, pg_temp'), 'search_path explicite');
  assert.ok((s.match(/create or replace function/g) || []).length === 1, 'une seule fonction');
}
// Règle 3 : droits.
function droits(src) {
  const s = sql(src), f = 'function public.mise_en_route_etat(text)';
  assert.ok(s.includes('revoke all on ' + f + ' from public;'), 'revoke public');
  assert.ok(s.includes('revoke all on ' + f + ' from anon;'), 'revoke anon');
  assert.ok(s.includes('grant execute on ' + f + ' to authenticated;'), 'grant authenticated');
  assert.ok((s.match(/\bgrant\b/g) || []).length === 1, 'un seul grant');
  assert.ok(!/to (anon|public|service_role)\b/.test(s) && !s.includes('service_role'), 'ni anon, ni public, ni service_role');
}
// Règle 4 : un élément illisible rend inconnu, jamais a_faire.
function illisibleInconnu(src) {
  const c = corpsDe(sql(src));
  const blocs = c.match(BLOC_GARDE) || [];
  assert.ok(blocs.length >= 15, 'lectures gardées par v_site_lisible (' + blocs.length + ')');
  for (const b of blocs) assert.ok(b.includes('exception when insufficient_privilege or undefined_table or undefined_column then'), 'lecture sans exception : ' + b.slice(0, 120));
  assert.ok((c.replace(BLOC_GARDE, '').match(/\bfrom public\./g) || []).length === 1, 'aucune lecture hors bloc gardé, hors la visibilité du site');
  for (const seg of elements(c)) {
    if (!seg.includes("'a_faire'")) continue;
    const e = instructions(seg, 'etat').join(' ');
    assert.ok(/^etat := case when v_\w+ is null (or v_a )?then 'inconnu'/.test(e), 'a_faire précédé du cas illisible : ' + seg.slice(-200));
    const parGestion = /when [^']*v_gestion[^']*then 'a_faire'/.test(e);
    const parSiteVisible = /when v_a then 'fait' else 'a_faire'/.test(e) && seg.includes('from public.sites s where s.site_id = p_site');
    const parExclusion = /^etat := case when v_a is null then 'inconnu' when not \(v_gestion or v_createur\) then 'inconnu' when v_a then 'fait' else 'a_faire' end;$/.test(e);
    assert.ok(parGestion || parSiteVisible || parExclusion, 'a_faire seulement si l\'absence est concluante : ' + e);
  }
  for (const k of INVERIFIABLES) {
    const m = new RegExp("cle := '" + k + "';[^;]*;[^;]*; etat := 'inconnu'; detail := '[^']*à vérifier par le créateur';").exec(c);
    assert.ok(m, 'inconnu à vérifier par le créateur : ' + k);
  }
  const ov = segmentDe(c, 'objectifs_valider');
  assert.ok(ov && !ov.includes("'a_faire'") && ov.includes('à vérifier par le créateur'), 'objectifs_valider jamais a_faire');
}
// Règle 5 : aucune donnée commerciale dans les détails.
function detailsFixes(src) {
  const c = corpsDe(sql(src)), sl = sansLitteraux(c.split(AJOUT).join(' '));
  assert.ok(!sl.includes('||') && !/\b(format|concat|to_char|string_agg|array_agg|json_agg|jsonb_agg)\s*\(/.test(sl) && !/::text\b/.test(sl), 'aucune concaténation ni mise en forme');
  assert.ok(!/\b(sum|avg|min|max)\s*\(/.test(sl), 'aucun agrégat de valeur');
  assert.ok(!/\b(montant|prix|tarif|marge|chiffre|ca_\w*|quantite|stock_\w*|valeur)\b/.test(sl.replace(/nexus_stock_reappro_config/g, '')), 'aucune colonne commerciale lue');
  const ds = instructions(sansLitteraux(c), 'detail');
  assert.ok(ds.length === 23, 'vingt-trois détails (' + ds.length + ')');
  for (const d of ds) {
    const forme = d.replace(/when (?:(?! then ).)*? then 'L'/g, "'L'");
    assert.ok(/^detail := (case ('L' )+(else 'L' )?end|'L');$/.test(forme), 'détail littéral : ' + d);
  }
  for (const l of instructions(c, 'detail').flatMap(litteraux)) assert.ok(!/\d/.test(l), 'aucun chiffre dans un détail : ' + l);
}
// Règle 6 : chaque requête porte le filtre du site.
function filtreSite(src) {
  const c = corpsDe(sql(src));
  const reqs = c.match(/from public\.\w+ \w+[^;)]*/g) || [];
  assert.ok(reqs.length >= 20, 'requêtes trouvées (' + reqs.length + ')');
  for (const r of reqs) assert.ok(/ where \w+\.(site|site_id) = p_site\b/.test(r), 'filtre du site absent : ' + r);
}
// Règle 7 : aucun nom réel (site pilote, second site, fuseau).
const B1 = lire('supabase/migrations/20261218100000_station_config_localisation_insite360.sql');
const PILOTE = /where site = '([a-z0-9-]+)'/.exec(B1)[1];
function aucunNomReel(src) {
  const parts = PILOTE.split('-').filter(p => p.length >= 4);
  assert.ok(!src.toLowerCase().includes(PILOTE), 'identifiant du site pilote absent');
  for (const p of parts) assert.ok(!new RegExp('\\b' + p + '\\b', 'i').test(src), 'fragment de nom réel absent');
  assert.ok(!/\b(Europe|America|Africa|Asia|Indian|Pacific|Atlantic|Australia|Antarctica|Etc)\/[A-Z]/.test(src), 'aucun fuseau IANA');
  for (const l of litteraux(sql(src))) assert.ok(!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(l), 'aucun identifiant de site écrit : ' + l);
}
// Hors périmètre : ni auth, ni pg_cron, ni tables de supervision fermées à authenticated.
function horsPerimetre(src) {
  const s = sansLitteraux(sql(src));
  assert.ok(!/\b(auth|cron|vault|storage|net|extensions)\.\w/.test(s), 'aucun schéma hors public');
  assert.ok(!/\b(delegation_versions|supervision_delais)\b/.test(s), 'aucune table fermée à authenticated');
}
// Forme du résultat : huit thèmes (dont Accès, réservé à acces_site), trois classes, quatre états, clés uniques,
// colonnes de synthèse et rang.
function forme(src) {
  const s = sql(src), c = corpsDe(s);
  const th = new Set((c.match(/theme := '([^']*)'/g) || []).map(x => x.slice(10, -1)));
  assert.deepStrictEqual([...th].sort(), THEMES.map(t => t.toLowerCase()).sort(), 'huit thèmes');
  assert.ok((c.match(/theme := 'accès'/g) || []).length === 1 && /cle := 'acces_site'; theme := 'accès';/.test(c), 'Accès réservé à acces_site');
  const cl = new Set((c.match(/classe := '([^']*)'/g) || []).map(x => x.slice(11, -1)));
  assert.deepStrictEqual([...cl].sort(), CLASSES.slice().sort(), 'trois classes');
  const et = new Set(instructions(c, 'etat').flatMap(litteraux));
  assert.deepStrictEqual([...et].sort(), ETATS.slice().sort(), 'quatre états');
  const cles = (c.match(/cle := '([^']*)'/g) || []).map(x => x.slice(8, -1));
  assert.ok(cles.length === 23 && new Set(cles).size === 23, 'vingt-trois clés uniques');
  assert.ok(segments(c).length === 24, 'une ligne établie par clé');
  const rt = /returns table \(([^)]*)\)/.exec(s);
  assert.ok(rt, 'returns table');
  for (const col of ['cle text', 'theme text', 'classe text', 'etat text', 'detail text', 'rang integer', 'theme_n_fait integer', 'theme_n_total integer', ...SYNTHESE]) assert.ok(rt[1].split(',').map(x => x.trim()).includes(col), 'colonne rendue : ' + col);
}
// Règle 8 : synthèse calculée dans la fonction. N compte les bloquants et dégradés seulement (optionnels et acces_site
// hors compte) ; prete exige qu'aucun bloquant ne soit a_faire, partiel ou inconnu (règle « Presque prête ») ;
// ordre : acces_site, bloquants non faits, dégradés non faits, faits, optionnels.
function synthese(src) {
  const c = corpsDe(sql(src));
  const rq = /return query (.*?);/.exec(c.slice(c.lastIndexOf('return query')));
  assert.ok(rq, 'return query unique en fin de corps');
  const q = rq[1];
  assert.ok(/from generate_subscripts\(v_l, 1\)/.test(q) && !/from public\./.test(q), 'la synthèse relit les lignes établies, aucune table');
  assert.ok(q.includes("(l.k <> 'acces_site' and l.c in ('bloquant', 'dégradé')) as compte"), 'N : bloquants et dégradés, hors acces_site');
  assert.ok(q.includes("count(*) filter (where x.compte and x.e = 'fait') over () as s_fait"), 'n : éléments comptés et faits');
  assert.ok(q.includes('count(*) filter (where x.compte) over () as s_total'), 'N : éléments comptés');
  assert.ok(q.includes("count(*) filter (where x.compte and x.c = 'bloquant' and x.e in ('a_faire', 'partiel')) over () as s_restants"), 'bloquants restants : a_faire et partiel');
  assert.ok(q.includes("count(*) filter (where x.compte and x.c = 'bloquant' and x.e = 'inconnu') over () as s_inconnus"), 'bloquants inconnus');
  assert.ok(q.includes("bool_or(x.k = 'acces_site' and x.e = 'fait') over () as s_lisible"), 'site lisible');
  assert.ok(q.includes('(y.s_lisible and y.s_total > 0 and y.s_restants = 0 and y.s_inconnus = 0)'), 'prete : aucun bloquant a_faire, partiel ou inconnu');
  assert.ok(q.includes("case when l.k = 'acces_site' then 0 when l.c = 'optionnel' then 4 when l.e = 'fait' then 3 when l.c = 'bloquant' then 1 else 2 end as groupe"), 'groupes d\'affichage');
  assert.ok(q.includes('(row_number() over (order by y.groupe, y.o) - 1)::integer') && /order by y\.groupe, y\.o$/.test(q), 'rang et ordre rendus');
  assert.ok(q.includes("(count(*) filter (where y.compte and y.e = 'fait') over (partition by y.t))::integer") && q.includes('(count(*) filter (where y.compte) over (partition by y.t))::integer'), 'décompte par thème');
  assert.ok(!/\breturn next\b/.test(c), 'aucune ligne rendue hors synthèse');
}
// Règle 9 : la ligne acces_site ouvre le résultat ; pour un créateur, un site illisible demande l'accord du site.
function accesSite(src) {
  const c = corpsDe(sql(src)), seg = elements(c)[0] || '';
  assert.ok(seg.includes("cle := 'acces_site'; theme := 'accès'; classe := 'bloquant';"), 'acces_site est le premier élément');
  assert.ok(seg.includes("etat := case when v_site_lisible then 'fait' else 'inconnu' end;"), 'acces_site : fait si lisible, sinon inconnu');
  assert.ok(seg.includes("when v_est_createur then 'accord du site requis'"), 'détail « accord du site requis » pour le créateur');
}
// Règle 10 : l'accord d'accès du créateur est informatif et optionnel, sans bouton, lu dans sites.acces_createur_autorise.
function accordCreateur(src) {
  const c = corpsDe(sql(src)), seg = segmentDe(c, 'acces_createur') || '';
  assert.ok(seg.includes("cle := 'acces_createur'; theme := 'identité'; classe := 'optionnel';"), 'acces_createur optionnel');
  assert.ok(seg.includes('select s.acces_createur_autorise into v_a from public.sites s where s.site_id = p_site;'), 'lu dans sites.acces_createur_autorise');
  const ls = instructions(seg, 'detail').flatMap(litteraux).sort();
  assert.deepStrictEqual(ls, ['accordé', 'lecture impossible pour ce compte', 'non accordé'], 'détails : accordé, non accordé');
}
// Règle 11 : vocabulaire. La fonction parle d'élément ; un détail ne dit ni « étape », ni « Bloque l'ouverture » (mention de la page).
function vocabulaire(src) {
  const c = corpsDe(sql(src));
  for (const l of instructions(c, 'detail').flatMap(litteraux)) assert.ok(!/étape|bloque l''ouverture|facultatif/.test(l), 'détail hors vocabulaire : ' + l);
  const com = /comment on function public\.mise_en_route_etat\(text\) is '((?:[^']|'')*)';/.exec(sql(src));
  assert.ok(com && com[1].includes('élément') && !com[1].includes('étape'), 'le commentaire parle d\'élément');
}
// Règle 12 : performance. Chaque lecture est une existence filtrée par site (exists (select 1 ...)) ou la ligne du site
// par sa clé primaire ; aucun count, aucun agrégat, aucune boucle sur une table ; stock_releves seulement par exists.
function performance(src) {
  const c = sansLitteraux(corpsDe(sql(src)));
  for (const st of c.split(';').filter(x => /\bfrom public\./.test(x))) {
    assert.ok(!/\b(count|bool_or|bool_and|every|sum|array_agg)\s*\(/.test(st), 'agrégat sur une table : ' + st);
    assert.ok(!/\bfor \w+ in\b|\bloop\b/.test(st), 'boucle sur une table : ' + st);
  }
  assert.ok(!/\bloop\b/.test(c), 'aucune boucle dans le corps');
  const lectures = c.match(/\(?select [^;]*?from public\.\w+/g) || [];
  for (const m of c.matchAll(/from public\.(\w+) (\w+) where/g)) {
    const avant = c.slice(Math.max(0, m.index - 20), m.index);
    const parExistence = /exists \(select 1 $/.test(avant);
    const parCle = m[1] === 'sites' && new RegExp('from public\\.sites s where s\\.site_id = p_site;').test(c.slice(m.index, m.index + 50));
    assert.ok(parExistence || parCle, 'lecture qui n\'est ni une existence ni la clé du site : ' + c.slice(m.index - 40, m.index + 60));
  }
  assert.ok(lectures.length >= 20, 'lectures trouvées (' + lectures.length + ')');
  for (const m of c.matchAll(/stock_releves/g)) assert.ok(/exists \(select 1 from public\.$/.test(c.slice(m.index - 28, m.index)), 'stock_releves hors exists');
}

// Règle 13 : comptes de connexion, preuve indirecte lisible sous RLS (Guardian 7829161495). fait : une prise de poste
// du site ouverte par un manager ou un gérant actif du site ; partiel : comptes de gestion sans prise de poste
// (« Aucune connexion constatée ») ; a_faire : aucun compte de gestion, si l'absence est concluante ; inconnu : lecture
// refusée. Deux existences filtrées par site, aucun nom ni prénom lu ou rendu.
const NOMS = /\b(prenom|nom|nom_complet|full_name|display_name|email|telephone|first_name|last_name)\b/;
function equipeAuth(src) {
  const c = corpsDe(sql(src)), seg = segmentDe(c, 'equipe_auth') || '';
  assert.ok(seg.includes("select exists (select 1 from public.employees e where e.site_id = p_site and e.actif and e.role in ('manager', 'gerant') and exists (select 1 from public.shifts s where s.site_id = p_site and s.employee_id = e.id)), exists (select 1 from public.employees e where e.site_id = p_site and e.actif and e.role in ('manager', 'gerant')) into v_a, v_b;"), 'equipe_auth : prise de poste d\'un manager ou gérant actif du site, puis comptes de gestion');
  assert.ok(seg.includes("cle := 'equipe_auth'; theme := 'équipe'; classe := 'bloquant';"), 'equipe_auth bloquant');
  assert.deepStrictEqual(instructions(seg, 'etat'), ["etat := case when v_a is null then 'inconnu' when v_a then 'fait' when (v_gestion or v_createur) and v_b then 'partiel' when v_gestion or v_createur then 'a_faire' else 'inconnu' end;"], 'equipe_auth : fait, partiel, a_faire, inconnu');
  assert.deepStrictEqual(instructions(seg, 'detail'), ["detail := case when v_a is null then 'lecture impossible pour ce compte' when v_a then 'connexion d''un compte de gestion constatée' when (v_gestion or v_createur) and v_b then 'aucune connexion constatée' when v_gestion or v_createur then 'aucun compte de gestion sur le site' else 'absence non concluante pour ce compte' end;"], 'equipe_auth : détails fixes');
  assert.ok(!NOMS.test(sansLitteraux(seg)), 'equipe_auth : aucun nom ni prénom lu');
}
// Règle 14 : worker OCR, battement de moteur_documentaire_etat.dernier_battement (colonne créée par 20260807152513).
// fait : battement de moins de quarante-huit heures ; partiel : plus ancien ; a_faire : aucune ligne, si l'absence est
// concluante ; inconnu : lecture refusée. Le détail est fixe : ni date, ni hôte.
function workerOcr(src) {
  const c = corpsDe(sql(src)), seg = segmentDe(c, 'import_worker_ocr') || '';
  assert.ok(seg.includes("select exists (select 1 from public.moteur_documentaire_etat m where m.site = p_site), exists (select 1 from public.moteur_documentaire_etat m where m.site = p_site and m.dernier_battement >= now() - interval '48 hours') into v_a, v_b;"), 'import_worker_ocr : ligne du site, puis battement de moins de quarante-huit heures');
  assert.ok(seg.includes("cle := 'import_worker_ocr'; theme := 'imports'; classe := 'bloquant';"), 'import_worker_ocr bloquant');
  assert.deepStrictEqual(instructions(seg, 'etat'), ["etat := case when v_a is null then 'inconnu' when v_b then 'fait' when v_a then 'partiel' when v_gestion or v_createur then 'a_faire' else 'inconnu' end;"], 'import_worker_ocr : fait, partiel, a_faire, inconnu');
  assert.deepStrictEqual(instructions(seg, 'detail'), ["detail := case when v_a is null then 'lecture impossible pour ce compte' when v_b then 'lecteur de documents actif depuis moins de deux jours' when v_a then 'lecteur de documents : dernier signe de vie il y a plus de deux jours' when v_gestion or v_createur then 'aucun signe de vie du lecteur de documents' else 'absence non concluante pour ce compte' end;"], 'import_worker_ocr : détails fixes, sans date');
  assert.ok(!/\b(hote|mode|moteur_actif|documents_en_attente)\b/.test(sansLitteraux(seg)), 'import_worker_ocr : aucune autre colonne lue');
}
// Règle 15 : prete est atteignable. Chaque bloquant peut rendre « fait », et un état où tout est fait rend prete
// vrai, l'expression de prete étant celle de la migration évaluée sur les décomptes de la synthèse.
function preteAtteignable(src) {
  const c = corpsDe(sql(src));
  const els = elements(c).map(seg => ({
    k: (/cle := '([^']*)'/.exec(seg) || [])[1], c: (/classe := '([^']*)'/.exec(seg) || [])[1],
    etats: instructions(seg, 'etat').flatMap(litteraux)
  }));
  assert.ok(els.length === 23, 'vingt-trois éléments');
  for (const e of els) if (e.c === 'bloquant') assert.ok(e.etats.includes('fait'), 'bloquant qui ne peut pas être fait : ' + e.k);
  const m = /select y\.k, y\.t, y\.c, y\.e, y\.d,.*?y\.s_inconnus::integer, (\(.*\)) from y order by/.exec(c);
  assert.ok(m, 'expression de prete');
  const js = m[1].replace(/\by\.(\w+)/g, 'v.$1').replace(/ and /g, ' && ').replace(/ or /g, ' || ').replace(/\bnot /g, '!').replace(/(^|[^<>!=])=([^=]|$)/g, '$1===$2');
  assert.ok(/^[\sv.\w&|!=<>()0-9]*$/.test(js), 'expression de prete évaluable : ' + js);
  const prete = new Function('v', 'return ' + js + ';');
  const synth = lignes => {
    const x = lignes.map(l => ({ ...l, compte: l.k !== 'acces_site' && ['bloquant', 'dégradé'].includes(l.c) }));
    return {
      s_lisible: x.some(l => l.k === 'acces_site' && l.e === 'fait'),
      s_total: x.filter(l => l.compte).length,
      s_fait: x.filter(l => l.compte && l.e === 'fait').length,
      s_restants: x.filter(l => l.compte && l.c === 'bloquant' && ['a_faire', 'partiel'].includes(l.e)).length,
      s_inconnus: x.filter(l => l.compte && l.c === 'bloquant' && l.e === 'inconnu').length
    };
  };
  // Chaque élément prend « fait » s'il le peut ; un élément constant (optionnel ou dégradé à vérifier par le créateur)
  // garde son seul état, inconnu.
  const tout = els.map(e => ({ k: e.k, c: e.c, e: e.etats.includes('fait') ? 'fait' : 'inconnu' }));
  assert.strictEqual(prete(synth(tout)), true, 'tout ce qui peut être fait est fait : prete vrai');
  const unInconnu = tout.map(l => l.k === 'equipe_auth' ? { ...l, e: 'inconnu' } : l);
  assert.strictEqual(prete(synth(unInconnu)), false, 'un bloquant inconnu : prete faux');
  const unPartiel = tout.map(l => l.k === 'import_worker_ocr' ? { ...l, e: 'partiel' } : l);
  assert.strictEqual(prete(synth(unPartiel)), false, 'un bloquant partiel : prete faux');
  // Guardian 7829573878 et 7838848162 : calendrier_site (dégradé) compte dans N sans peser sur prete ;
  // supervision_referentiel (optionnel) est hors de N.
  const cw = els.find(e => e.k === 'calendrier_site'), sr = els.find(e => e.k === 'supervision_referentiel');
  assert.ok(cw && sr, 'calendrier_site et supervision_referentiel présents');
  const base = synth(tout);
  for (const e of ['partiel', 'a_faire', 'inconnu']) {
    const v = synth(tout.map(l => l.k === 'calendrier_site' ? { ...l, e } : l));
    assert.strictEqual(prete(v), true, 'calendrier_site ' + e + ' : prete reste vrai');
    assert.ok(v.s_total === base.s_total && v.s_fait === base.s_fait - 1, 'calendrier_site ' + e + ' : compté dans N, pas dans n');
  }
  const sansSup = synth(tout.filter(l => l.k !== 'supervision_referentiel'));
  assert.ok(sansSup.s_total === base.s_total && sansSup.s_fait === base.s_fait, 'supervision_referentiel hors de N et de n');
  // Ordre : le groupe d'affichage de la migration, évalué ; un dégradé non fait passe après les bloquants
  // non faits et avant les faits ; un optionnel ferme la liste.
  const g = /case (when l\.\w+ = '[^']*' then \d+ (?:when l\.\w+ = '[^']*' then \d+ )*)else (\d+) end as groupe/.exec(c);
  assert.ok(g, 'expression du groupe');
  const clauses = [...g[1].matchAll(/when l\.(\w+) = '([^']*)' then (\d+)/g)].map(m => [m[1], m[2], +m[3]]);
  const groupe = l => { for (const [col, val, n] of clauses) if (l[col] === val) return n; return +g[2]; };
  const G = (k, cl, e) => groupe({ k, c: cl, e });
  assert.ok(G('equipe_auth', 'bloquant', 'a_faire') < G('calendrier_site', 'dégradé', 'partiel'), 'bloquant non fait avant dégradé non fait');
  assert.ok(G('calendrier_site', 'dégradé', 'inconnu') < G('calendrier_site', 'dégradé', 'fait'), 'dégradé non fait avant les faits');
  assert.ok(G('calendrier_site', 'dégradé', 'fait') < G('supervision_referentiel', 'optionnel', 'inconnu'), 'faits avant optionnels');
  assert.ok(G('acces_site', 'bloquant', 'inconnu') < G('equipe_auth', 'bloquant', 'a_faire'), 'acces_site en tête');
}
// Règle 16 : calendrier du site, lu dans la donnée que produisent les workflows (Guardian 7829573878), un seul élément
// (Guardian 7838848162), dégradé. fait : lignes inventaire_calendrier_site du site pour les fériés et pour les vacances ;
// partiel : un seul des deux types ; a_faire : aucun, si l'absence est concluante ; inconnu : lecture refusée.
// Les valeurs de type sont celles de la contrainte du dépôt.
const CAL = lire('supabase/migrations/20260819022828_inventaire_production_journaliere_v1.sql');
function calendrierSite(src) {
  const c = corpsDe(sql(src)), seg = segmentDe(c, 'calendrier_site') || '';
  assert.ok(/type text not null check \(type = any \(array\['vacances','ferie'\]\)\)/.test(CAL), 'valeurs de type du dépôt : ferie, vacances');
  const lecture = "select exists (select 1 from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'ferie'), exists (select 1 from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'vacances') into v_a, v_b;";
  assert.ok(seg.includes(lecture), 'calendrier_site : fériés puis vacances du site');
  const bloc = (seg.match(BLOC_GARDE) || []).find(b => b.includes(lecture));
  assert.ok(bloc && bloc.includes('exception when insufficient_privilege or undefined_table or undefined_column then v_a := null; v_b := null;'), 'calendrier_site : lecture gardée, refus rendu null');
  assert.ok(seg.includes("cle := 'calendrier_site'; theme := 'automatismes'; classe := 'dégradé';"), 'calendrier_site dégradé');
  assert.deepStrictEqual(instructions(seg, 'etat'), ["etat := case when v_a is null then 'inconnu' when v_a and v_b then 'fait' when v_a then 'partiel' when v_b then 'partiel' when v_gestion then 'a_faire' else 'inconnu' end;"], 'calendrier_site : fait, partiel, a_faire, inconnu');
  assert.deepStrictEqual(instructions(seg, 'detail'), ["detail := case when v_a is null then 'lecture impossible pour ce compte' when v_a and v_b then 'fériés et vacances chargés automatiquement' when v_a then 'vacances absentes : chargement automatique des vacances à vérifier' when v_b then 'fériés absents : chargement automatique des fériés à vérifier' when v_gestion then 'aucun férié ni vacances : chargement automatique à lancer' else 'absence non concluante pour ce compte' end;"], 'calendrier_site : détails fixes');
  assert.ok(!c.includes('calendrier_workflows'), 'aucun élément calendrier_workflows');
}
// Règle 17 (Guardian 7838848162) : deux éléments comptés dans N n'ont jamais la même condition de lecture, sinon un même
// manque pèse deux fois. La condition d'un élément est l'ensemble des expressions lues (select ... into) dont dépend son
// état, alias de table neutralisés. acces_site, hors de N, partage par construction celle de site_fiche.
const decoupe = s => { const r = []; let p = 0, d = 0, q = false; for (let i = 0; i < s.length; i++) { const ch = s[i]; if (ch === "'") q = !q; else if (!q && ch === '(') d++; else if (!q && ch === ')') d--; else if (!q && d === 0 && ch === ',') { r.push(s.slice(p, i).trim()); p = i + 1; } } r.push(s.slice(p).trim()); return r; };
const sansAlias = e => { let s = e; [...e.matchAll(/from public\.\w+ ([a-z]\w*)\b/g)].map(m => m[1]).forEach((a, i) => { s = s.replace(new RegExp('\\b' + a + '\\b(?=\\.| where| join|\\)|,| on)', 'g'), 't' + i); }); return s; };
function conditionsDeLecture(src) {
  const lu = {}, r = [];
  for (const seg of elements(corpsDe(sql(src)))) {
    for (const m of seg.matchAll(/\bselect ((?:(?! into |;).)*?) into (v_\w+(?:, v_\w+)*)(?: from ([^;]*))?;/g)) {
      const ex = decoupe(m[1]), vs = m[2].split(', ');
      assert.ok(ex.length === vs.length, 'select ... into : autant d\'expressions que de variables');
      vs.forEach((v, i) => { lu[v] = sansAlias(m[3] ? 'select ' + ex[i] + ' from ' + m[3] : ex[i]); });
    }
    const etat = instructions(seg, 'etat').join(' ');
    r.push({ k: (/cle := '([^']*)'/.exec(seg) || [])[1], c: (/classe := '([^']*)'/.exec(seg) || [])[1],
      cond: [...new Set(etat.match(/\bv_\w+/g) || [])].filter(v => v in lu).map(v => lu[v]).sort().join(' | ') });
  }
  return r;
}
function conditionsUniques(src) {
  const r = conditionsDeLecture(src), vu = new Map();
  for (const e of r.filter(x => x.k !== 'acces_site' && ['bloquant', 'dégradé'].includes(x.c))) {
    assert.ok(e.cond, 'élément compté sans lecture : ' + e.k);
    assert.ok(!vu.has(e.cond), 'même condition de lecture pour ' + vu.get(e.cond) + ' et ' + e.k);
    vu.set(e.cond, e.k);
  }
  assert.ok(vu.size === r.filter(x => x.k !== 'acces_site' && ['bloquant', 'dégradé'].includes(x.c)).length && vu.size === 19, 'dix-neuf conditions comparées, N = 19 (' + vu.size + ')');
}

// Chaque mutant est tué par la règle qu'il vise, et non par une autre.
lectureSeule(brut); ok(true, 'règle 1 : lecture seule (stable, aucune écriture ni DDL dans le corps)');
invoker(brut); ok(true, 'règle 2 : SECURITY INVOKER, search_path explicite, une seule fonction');
droits(brut); ok(true, 'règle 3 : revoke public et anon, grant authenticated seul');
illisibleInconnu(brut); ok(true, 'règle 4 : illisible rend inconnu, a_faire seulement si l\'absence est concluante');
detailsFixes(brut); ok(true, 'règle 5 : détails littéraux, aucune donnée commerciale');
filtreSite(brut); ok(true, 'règle 6 : chaque requête porte le filtre du site');
aucunNomReel(brut); aucunNomReel(lire(PROCEDURE)); ok(true, 'règle 7 : aucun nom réel dans la migration ni dans la procédure');
horsPerimetre(brut); ok(true, 'ni auth, ni pg_cron, ni table fermée à authenticated');
forme(brut); ok(true, 'huit thèmes dont Accès, trois classes, quatre états, vingt-trois éléments, colonnes de synthèse et rang');
synthese(brut); ok(true, 'règle 8 : synthèse dans la fonction, N hors optionnels, bloquant inconnu empêche prete, rang');
accesSite(brut); ok(true, 'règle 9 : ligne acces_site en tête, accord du site requis pour le créateur');
accordCreateur(brut); ok(true, 'règle 10 : accord d\'accès du créateur optionnel, accordé ou non accordé');
vocabulaire(brut); ok(true, 'règle 11 : vocabulaire « élément », ni « étape » ni mention de la page dans un détail');
performance(brut); ok(true, 'règle 12 : existences filtrées par site, aucun count ni boucle, stock_releves seulement par exists');
equipeAuth(brut); ok(true, 'règle 13 : comptes de connexion par prise de poste d\'un manager ou gérant du site, sans nom');
workerOcr(brut); ok(true, 'règle 14 : lecteur de documents (clé import_worker_ocr) par battement de moins de quarante-huit heures, détail fixe');
preteAtteignable(brut); ok(true, 'règle 15 : chaque bloquant peut être fait, tout fait rend prete vrai, un dégradé non fait ne pèse pas sur prete, ordre tenu');
calendrierSite(brut); ok(true, 'règle 16 : calendrier du site, un seul élément lu dans les fériés et vacances chargés automatiquement, dégradé');
conditionsUniques(brut); ok(true, 'règle 17 : aucun élément compté dans N ne partage la condition de lecture d\'un autre');
jargon(brut); ok(true, 'règle 18 : aucun thème ni détail visible ne contient worker, OCR, workflow, « valider » nu ni autre terme technique ; les clés ne sont pas lues');

// Règle 18 (Guardian 7840242465, point 5) : vocabulaire du gérant. Un gérant lit le thème et le détail à l'écran : aucun
// littéral de theme := ni de detail := ne porte un terme technique. Les clés (cle :=) ne sont pas lues : import_worker_ocr
// et objectifs_valider restent. « valider » n'est admis que suivi de « les objectifs » (jamais « droit valider »).
function jargon(src) {
  const JARGON = [/\bworkers?\b/, /\bocr\b/, /\bworkflows?\b/, /\bvalider\b(?! les objectifs)/, /\brls\b/, /\bjwt\b/, /\bbatch(es)?\b/,
  /\bcron\b/, /\bsql\b/, /\bjobs?\b/, /\bauth\b/, /\bapi\b/, /\btokens?\b/, /\bsupabase\b/, /\bgithub\b/, /\bbattement\b/, /\bp_site\b/, /_/];
  const c = corpsDe(sql(src));
  const visibles = [...instructions(c, 'theme'), ...instructions(c, 'detail')].flatMap(litteraux);
  assert.ok(visibles.length >= 50, 'textes visibles lus : ' + visibles.length);
  for (const l of visibles) for (const t of JARGON) assert.ok(!t.test(l), 'terme technique ' + t + ' dans un texte visible : ' + l);
}

const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261219100000'];
const octets = fs.readFileSync(path.join(D, FICHIER));
const blobFichier = require('crypto').createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + octets.length + '\0'), octets])).digest('hex');
const m = q && q.mesure;
ok(q && q.etat === 'additive_compatible_avant_code' && q.valide_le === '2026-12-18' && /7838848162/.test(q.valide_par) && /7839214655/.test(q.valide_par) && /7841401159/.test(q.valide_par) && q.procedure === PROCEDURE && fs.existsSync(path.join(D, q.procedure)), 'fiche de qualification : additive, validée le 18/12 sur les mesures Guardian 7838848162, 7839214655 et la remesure 7841401159, procédure présente');
// Remesure Guardian 7841401159 : le blob de `mesure` doit être celui du fichier (plus de mesure périmée tolérée), et le md5
// complet donné par Guardian doit être celui du corps de fonction lu dans le fichier, recalculé ici.
const corpsFichier = (octets.toString('utf8').match(/as (\$[a-z_]*\$)([\s\S]*?)\1/i) || [])[2] || '';
const md5Corps = require('crypto').createHash('md5').update(corpsFichier).digest('hex');
ok(m && m.blob_migration === blobFichier && m.source === 'catalogue' && m.par === 'Guardian' && m.le === '2026-12-18T13:13:10Z' && m.blob_provenance === 'git hash-object ' + FICHIER, 'mesure : blob égal au fichier de migration (' + blobFichier.slice(0, 8) + '), horodatage du commentaire 7841401159');
ok(m && corpsFichier.length === 26242 && md5Corps === '3303b3fd9128b3e1565ea7c4a6dd68fb' && m.identite_constatee.includes('md5(prosrc) = ' + md5Corps + ' (26 242 caracteres)'), 'mesure : md5 du corps du fichier (' + md5Corps.slice(0, 8) + ', ' + corpsFichier.length + ' caractères) égal au md5(prosrc) de Guardian');
ok(m && /PostgreSQL 17\.6/.test(m.moteur) && /Function Scan de 23 lignes, 13,3 ms a chaud, 90 tampons lus en cache, aucune lecture disque/.test(m.verdict) && /a froid 157 ms, sous le plafond de 500 ms/.test(m.verdict) && /n=12\/19, prete=false/.test(m.verdict) && /N = 19/.test(m.verdict) && /INVOKER, stable, EXECUTE refuse a anon et accorde a authenticated/.test(m.verdict) && /aucun acces croise/.test(m.verdict) && /CREATEUR : non mesurable sur Test/.test(m.verdict), 'mesure : PostgreSQL 17.6, plan 13,3 ms à chaud et 157 ms à froid, n=12/19, prete=false, N = 19, rôles, créateur à voir en Production');
for (const t of ['Droit de valider les objectifs : a verifier par le createur', 'Aucun signe de vie du lecteur de documents', 'Aucun ferie ni vacances : chargement automatique a lancer']) ok(m && m.verdict.includes(t), 'mesure : texte relu par Guardian « ' + t + ' »');
const proc = lire(PROCEDURE);
ok((proc.match(/^### \d+\. /gm) || []).length === 12 && proc.includes('le second site') && proc.includes('mise_en_route_etat') && proc.includes('Accord d\'accès du créateur') && proc.includes('Facultatif'), 'procédure : douze gestes, « le second site », contrôle commun, accord d\'accès du créateur facultatif');
const ordre = fs.readdirSync(path.join(D, 'supabase/migrations')).filter(f => /^\d{14}_/.test(f)).sort();
ok(ordre[ordre.length - 1] >= '20261219100000', 'la migration est la plus récente ou suivie d\'une plus récente');

const FIN = '  return query\n';
const LECTURE_IMPORT = 'select exists (select 1 from public.import_batches i where i.site = p_site) into v_a;';
mutantTue('une écriture dans le corps', () => lectureSeule(sans(brut, FIN, "  insert into public.sites(site_id) values ('x');\n" + FIN)));
mutantTue('la fonction devient volatile', () => lectureSeule(sans(brut, '\nstable\n', '\nvolatile\n')));
mutantTue('SECURITY DEFINER', () => invoker(sans(brut, 'security invoker', 'security definer')));
mutantTue('search_path retiré', () => invoker(sans(brut, 'set search_path = public, pg_temp\n', '')));
mutantTue('revoke anon retiré', () => droits(sans(brut, 'revoke all on function public.mise_en_route_etat(text) from anon;', '')));
mutantTue('revoke public retiré', () => droits(sans(brut, 'revoke all on function public.mise_en_route_etat(text) from public;', '')));
mutantTue('grant à anon', () => droits(brut + '\ngrant execute on function public.mise_en_route_etat(text) to anon;'));
mutantTue('grant à service_role', () => droits(brut + '\ngrant execute on function public.mise_en_route_etat(text) to service_role;'));
mutantTue('supervision_referentiel rendu a_faire', () => illisibleInconnu(sans(brut, "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'inconnu';", "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'a_faire';")));
mutantTue('absence non concluante rendue a_faire', () => illisibleInconnu(sans(brut, "when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Réglages FDJ présents'", "else 'a_faire' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Réglages FDJ présents'")));
mutantTue('lecture illisible rendue a_faire', () => illisibleInconnu(sans(brut, "etat := case when v_a is null then 'inconnu' when v_a then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Règles", "etat := case when v_a is null then 'a_faire' when v_a then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Règles")));
mutantTue('exception de lecture retirée', () => illisibleInconnu(sans(brut, "select exists (select 1 from public.coach_rules r where r.site = p_site) into v_a;\n    exception when insufficient_privilege or undefined_table or undefined_column then\n      v_a := null;\n", "select exists (select 1 from public.coach_rules r where r.site = p_site) into v_a;\n")));
mutantTue('lecture hors bloc gardé', () => illisibleInconnu(sans(brut, FIN, '  select exists (select 1 from public.coach_rules r where r.site = p_site) into v_a;\n' + FIN)));
mutantTue('un détail concatène un nombre', () => detailsFixes(sans(brut, "when v_a then 'Catégories actives présentes'", "when v_a then 'Catégories : ' || v_a")));
mutantTue('un détail rend une colonne', () => detailsFixes(sans(brut, "when v_b then 'Cuves configurées'", 'when v_b then v_b::text')));
mutantTue('un montant est lu', () => detailsFixes(sans(brut, LECTURE_IMPORT, 'select sum(i.montant) > 0 into v_a from public.import_batches i where i.site = p_site;')));
mutantTue('une requête sans filtre de site', () => filtreSite(sans(brut, 'from public.fdj_site_settings f where f.site = p_site)', 'from public.fdj_site_settings f)')));
mutantTue('un filtre de site remplacé par true', () => filtreSite(sans(brut, 'from public.inventaire_categories k where k.site = p_site and k.actif)', 'from public.inventaire_categories k where true and k.actif)')));
mutantTue('le filtre de la seconde existence retiré', () => filtreSite(sans(brut, "exists (select 1 from public.inventaire_zones z where z.site = p_site and z.code = 'boutique')", "exists (select 1 from public.inventaire_zones z where z.code = 'boutique')")));
mutantTue('le site pilote écrit en dur', () => aucunNomReel(sans(brut, 'where f.site = p_site)', "where f.site = '" + PILOTE + "')")));
mutantTue('un fuseau réel écrit', () => aucunNomReel(sans(brut, "'Fuseau renseigné'", "'Fuseau Europe/Exemple'")));
mutantTue('un identifiant de site fictif écrit', () => aucunNomReel(sans(brut, "'Fuseau renseigné'", "'site-exemple-02'")));
mutantTue('lecture du schéma auth', () => horsPerimetre(sans(brut, LECTURE_IMPORT, 'select exists (select 1 from public.import_batches i where i.site = p_site and exists (select 1 from auth.users u)) into v_a;')));
mutantTue('lecture d\'une table de supervision', () => horsPerimetre(sans(brut, "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'inconnu';", "select exists (select 1 from public.delegation_versions d where d.site = p_site) into v_a;\n  cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'inconnu';")));
mutantTue('un neuvième thème', () => forme(sans(brut, "cle := 'fdj_coach'; theme := 'FDJ';", "cle := 'fdj_coach'; theme := 'Jeux';")));
mutantTue('un état hors liste', () => forme(sans(brut, "when v_a then 'partiel' when v_b then 'partiel'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a and v_b then 'Fériés", "when v_a then 'partiel' when v_b then 'en_cours'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a and v_b then 'Fériés")));
mutantTue('une colonne de synthèse retirée', () => forme(sans(brut, '  n_fait integer, n_total integer,', '  n_total integer,')));
mutantTue('un optionnel compté dans N', () => synthese(sans(brut, "l.c in ('bloquant', 'dégradé')) as compte", "l.c in ('bloquant', 'dégradé', 'optionnel')) as compte")));
mutantTue('acces_site compté dans N', () => synthese(sans(brut, "(l.k <> 'acces_site' and l.c in", "(l.c in")));
mutantTue('prete ignore un bloquant inconnu', () => synthese(sans(brut, ' and y.s_restants = 0 and y.s_inconnus = 0)', ' and y.s_restants = 0)')));
mutantTue('prete ignore un bloquant partiel', () => synthese(sans(brut, "x.e in ('a_faire', 'partiel')) over () as s_restants", "x.e = 'a_faire') over () as s_restants")));
mutantTue('les faits avant les dégradés', () => synthese(sans(brut, "when l.e = 'fait' then 3", "when l.e = 'fait' then 2")));
mutantTue('la synthèse relit une table', () => synthese(sans(brut, 'from generate_subscripts(v_l, 1) as g(i)', 'from generate_subscripts(v_l, 1) as g(i) where exists (select 1 from public.sites s where s.site_id = p_site)')));
assert.ok(/  cle := 'acces_site';/.test(brut), 'ancre acces_site');
mutantTue('la ligne acces_site retirée', () => accesSite(brut.replace(/  cle := 'acces_site';[\s\S]*?v_l := v_l \|\| array\[\[cle, theme, classe, etat, detail\]\];\n/, '')));
mutantTue('le créateur sans « accord du site requis »', () => accesSite(sans(brut, "                 when v_est_createur then 'Accord du site requis'\n", '')));
mutantTue('accord du créateur reclassé dégradé', () => accordCreateur(sans(brut, "cle := 'acces_createur'; theme := 'Identité'; classe := 'optionnel';", "cle := 'acces_createur'; theme := 'Identité'; classe := 'dégradé';")));
mutantTue('accord du créateur avec un bouton', () => accordCreateur(sans(brut, "else 'non accordé' end;", "else 'Cocher l''accord du créateur' end;")));
mutantTue('« Bloque l\'ouverture » dans un détail', () => vocabulaire(sans(brut, "'Une des zones piste ou boutique manque'", "'Bloque l''ouverture'")));
mutantTue('« étape » dans un détail', () => vocabulaire(sans(brut, "'Premier import à déposer'", "'Étape : premier import à déposer'")));
mutantTue('count(*) sur stock_releves', () => performance(sans(brut, LECTURE_IMPORT, 'select count(*) > 0 into v_a from public.stock_releves r where r.site = p_site;')));
mutantTue('stock_releves lu ligne à ligne', () => performance(sans(brut, LECTURE_IMPORT, 'for v_a in select r.site is not null from public.stock_releves r where r.site = p_site loop exit; end loop;')));
mutantTue('count(*) sur import_batches', () => performance(sans(brut, LECTURE_IMPORT, 'select count(*) > 0 into v_a from public.import_batches i where i.site = p_site;')));
mutantTue('bool_or sur station_config', () => performance(sans(brut, "select exists (select 1 from public.station_config c\n                      where c.site = p_site and c.google_sheet_id is not null) into v_a;", 'select coalesce(bool_or(c.google_sheet_id is not null), false) into v_a from public.station_config c where c.site = p_site;')));
// Règle 13 : un mutant par cas de equipe_auth.
const EA_ETAT = "cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';\n  etat := case when v_a is null then 'inconnu' when v_a then 'fait'\n               when (v_gestion or v_createur) and v_b then 'partiel'\n               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Connexion";
const EA_SHIFT = "and exists (select 1 from public.shifts s where s.site_id = p_site\n                                                                                                and s.employee_id = e.id)";
mutantTue('equipe_auth fait sur la seule présence de comptes', () => equipeAuth(sans(brut, EA_ETAT, EA_ETAT.replace("when v_a then 'fait'", "when v_b then 'fait'"))));
mutantTue('equipe_auth partiel sans droit de gestion', () => equipeAuth(sans(brut, EA_ETAT, EA_ETAT.replace("when (v_gestion or v_createur) and v_b then 'partiel'", "when v_b then 'partiel'"))));
mutantTue('equipe_auth a_faire sans absence concluante', () => equipeAuth(sans(brut, EA_ETAT, EA_ETAT.replace("then 'a_faire' else 'inconnu' end;", "then 'a_faire' else 'a_faire' end;"))));
mutantTue('equipe_auth lecture refusée rendue a_faire', () => equipeAuth(sans(brut, EA_ETAT, EA_ETAT.replace("when v_a is null then 'inconnu' when v_a", "when v_a is null then 'a_faire' when v_a"))));
mutantTue('equipe_auth : prise de poste de n\'importe quel rôle', () => equipeAuth(sans(brut, "and e.role in ('manager', 'gerant')\n                                                       " + EA_SHIFT, EA_SHIFT)));
mutantTue('equipe_auth : prise de poste sans filtre de site', () => equipeAuth(sans(brut, EA_SHIFT, EA_SHIFT.replace('s.site_id = p_site\n', 'true\n'))));
mutantTue('equipe_auth : un prénom dans le détail', () => equipeAuth(sans(brut, "when v_a then 'Connexion d''un compte de gestion constatée'", "when v_a then 'Connexion de ' || (select e.prenom from public.employees e where e.site_id = p_site limit 1)")));
// Règle 14 : un mutant par cas de import_worker_ocr.
const WO_ETAT = "cle := 'import_worker_ocr'; theme := 'Imports'; classe := 'bloquant';\n  etat := case when v_a is null then 'inconnu' when v_b then 'fait'\n               when v_a then 'partiel'\n               when v_gestion or v_createur then 'a_faire' else 'inconnu' end;";
mutantTue('worker OCR fait sur toute ligne, même ancienne', () => workerOcr(sans(brut, WO_ETAT, WO_ETAT.replace("when v_b then 'fait'", "when v_a then 'fait'"))));
mutantTue('worker OCR ancien rendu a_faire', () => workerOcr(sans(brut, WO_ETAT, WO_ETAT.replace("when v_a then 'partiel'", "when v_a then 'a_faire'"))));
mutantTue('worker OCR a_faire sans absence concluante', () => workerOcr(sans(brut, WO_ETAT, WO_ETAT.replace("else 'inconnu' end;", "else 'a_faire' end;"))));
mutantTue('worker OCR lecture refusée rendue a_faire', () => workerOcr(sans(brut, WO_ETAT, WO_ETAT.replace("when v_a is null then 'inconnu'", "when v_a is null then 'a_faire'"))));
mutantTue('worker OCR seuil porté à sept jours', () => workerOcr(sans(brut, "m.dernier_battement >= now() - interval '48 hours'", "m.dernier_battement >= now() - interval '7 days'")));
mutantTue('worker OCR comparaison inversée', () => workerOcr(sans(brut, "m.dernier_battement >= now() - interval '48 hours'", "m.dernier_battement <= now() - interval '48 hours'")));
mutantTue('worker OCR lu sur updated_at', () => workerOcr(sans(brut, "m.dernier_battement >= now() - interval '48 hours'", "m.updated_at >= now() - interval '48 hours'")));
mutantTue('worker OCR : la date dans le détail', () => workerOcr(sans(brut, "when v_a then 'Lecteur de documents : dernier signe de vie il y a plus de deux jours'", "when v_a then 'Lecteur de documents : dernier signe de vie le ' || (select to_char(m.dernier_battement, 'DD/MM') from public.moteur_documentaire_etat m where m.site = p_site)")));
mutantTue('worker OCR : l\'hôte dans le détail', () => workerOcr(sans(brut, "when v_b then 'Lecteur de documents actif depuis moins de deux jours'", "when v_b then 'Lecteur de documents actif sur ' || (select m.hote from public.moteur_documentaire_etat m where m.site = p_site)")));
// Règle 15 : prete atteignable.
mutantTue('prete jamais vrai', () => preteAtteignable(sans(brut, '(y.s_lisible and y.s_total > 0', '(false and y.s_lisible and y.s_total > 0')));
mutantTue('un bloquant constant inconnu', () => preteAtteignable(sans(brut, EA_ETAT, "cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';\n  etat := 'inconnu';\n  detail := case when v_a is null then 'Lecture impossible pour ce compte'\n                 when v_a then 'Connexion")));
// Règle 16 : un mutant par cas de calendrier_site.
const CW_ETAT = "cle := 'calendrier_site'; theme := 'Automatismes'; classe := 'dégradé';\n  etat := case when v_a is null then 'inconnu' when v_a and v_b then 'fait'\n               when v_a then 'partiel' when v_b then 'partiel'\n               when v_gestion then 'a_faire' else 'inconnu' end;";
const CW_FERIE = "from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'ferie'";
const CW_VACANCES = "from public.inventaire_calendrier_site k where k.site = p_site and k.type = 'vacances'";
mutantTue('calendrier_site fait sur les seuls fériés', () => calendrierSite(sans(brut, CW_ETAT, CW_ETAT.replace("when v_a and v_b then 'fait'", "when v_a then 'fait'"))));
mutantTue('calendrier_site fériés seuls rendus a_faire', () => calendrierSite(sans(brut, CW_ETAT, CW_ETAT.replace("when v_a then 'partiel'", "when v_a then 'a_faire'"))));
mutantTue('calendrier_site vacances seules rendues inconnu', () => calendrierSite(sans(brut, CW_ETAT, CW_ETAT.replace("when v_b then 'partiel'", "when v_b then 'inconnu'"))));
mutantTue('calendrier_site a_faire sans absence concluante', () => calendrierSite(sans(brut, CW_ETAT, CW_ETAT.replace("when v_gestion then 'a_faire' else 'inconnu' end;", "else 'a_faire' end;"))));
mutantTue('calendrier_site lecture refusée rendue a_faire', () => calendrierSite(sans(brut, CW_ETAT, CW_ETAT.replace("when v_a is null then 'inconnu'", "when v_a is null then 'a_faire'"))));
mutantTue('calendrier_site sans filtre de site', () => calendrierSite(sans(brut, CW_VACANCES, "from public.inventaire_calendrier_site k where k.type = 'vacances'")));
mutantTue('calendrier_site sur une valeur de type inventée', () => calendrierSite(sans(brut, CW_FERIE, CW_FERIE.replace("'ferie'", "'feries'"))));
mutantTue('calendrier_site reclassé bloquant : pèse sur prete', () => preteAtteignable(sans(brut, CW_ETAT, CW_ETAT.replace("classe := 'dégradé';", "classe := 'bloquant';"))));
mutantTue('calendrier_site reclassé optionnel : sort de N', () => preteAtteignable(sans(brut, CW_ETAT, CW_ETAT.replace("classe := 'dégradé';", "classe := 'optionnel';"))));
mutantTue('supervision_referentiel reclassé dégradé : entre dans N', () => preteAtteignable(sans(brut, "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';", "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'dégradé';")));
mutantTue('un dégradé non fait affiché après les faits', () => preteAtteignable(sans(brut, "when l.e = 'fait' then 3", "when l.e = 'fait' then 1")));
// Règle 17 : réintroduire un doublon.
const CAL_BLOC = (/  v_a := null; v_b := null;\n  if v_site_lisible then\n    begin\n      select exists \(select 1 from public\.inventaire_calendrier_site [\s\S]*?v_l := v_l \|\| array\[\[cle, theme, classe, etat, detail\]\];\n/.exec(brut) || [''])[0];
assert.ok(CAL_BLOC.includes("cle := 'calendrier_site';"), 'ancre du bloc calendrier_site');
mutantTue('doublon : calendrier_workflows réintroduit avec sa propre lecture', () => conditionsUniques(sans(brut, CAL_BLOC, CAL_BLOC + '\n' + CAL_BLOC.replace("cle := 'calendrier_site';", "cle := 'calendrier_workflows';").replace(/ k\b/g, ' w').replace(/\bk\./g, 'w.'))));
mutantTue('doublon : un second élément sur les variables déjà lues', () => conditionsUniques(sans(brut, CAL_BLOC, CAL_BLOC + "  cle := 'calendrier_vacances'; theme := 'Automatismes'; classe := 'dégradé';\n  etat := case when v_a is null then 'inconnu' when v_b and v_a then 'fait' else 'partiel' end;\n  detail := 'Vacances';\n  v_l := v_l || array[[cle, theme, classe, etat, detail]];\n")));
// Règle 18 : réintroduire du jargon dans un texte visible ; la clé seule n'est pas du jargon.
mutantTue('jargon : « Worker OCR » dans un détail', () => jargon(sans(brut, "'Lecteur de documents actif depuis moins de deux jours'", "'Worker OCR actif depuis moins de deux jours'")));
mutantTue('jargon : « OCR » seul dans un détail', () => jargon(sans(brut, "'Aucun signe de vie du lecteur de documents'", "'Aucun signe de vie de l''OCR'")));
mutantTue('jargon : « workflows » dans un détail', () => jargon(sans(brut, "'Fériés et vacances chargés automatiquement'", "'Fériés et vacances chargés par les workflows'")));
mutantTue('jargon : « droit valider » dans un détail', () => jargon(sans(brut, "'Droit de valider les objectifs : à vérifier par le créateur'", "'Premier droit valider : à vérifier par le créateur'")));
mutantTue('jargon : une clé recopiée dans un détail', () => jargon(sans(brut, "'Premier import à déposer'", "'import_premier à déposer'")));
mutantTue('jargon : « Imports OCR » comme thème', () => jargon(sans(brut, "cle := 'import_worker_ocr'; theme := 'Imports';", "cle := 'import_worker_ocr'; theme := 'Imports OCR';")));
assert.doesNotThrow(() => jargon(brut.split("cle := 'import_premier';").join("cle := 'import_worker_ocr_bis';")), 'une clé contenant worker et ocr n\'est pas lue comme texte visible');
console.log(n + ' épreuves OK');
