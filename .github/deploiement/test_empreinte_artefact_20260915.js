// Test — l'empreinte de l'artefact mesure bien l'artefact (15/09/2026).
//
// POURQUOI CE TEST EXISTE. Une empreinte est une garde comme une autre, avec
// la même façon de ne pas mordre : si elle ne change pas quand l'artefact
// change, elle autorise à promouvoir autre chose que ce qui a été éprouvé, et
// personne ne s'en aperçoit puisqu'elle est verte. L'inverse est aussi grave :
// si elle change quand l'artefact ne change pas — une date de fichier, un
// ordre de lecture, une locale de runner — elle refuse à tort, et le jour où
// elle gêne quelqu'un la débranche.
//
// Chaque cas ci-dessous nomme donc une MUTATION précise et dit ce que
// l'empreinte doit en faire : bouger, ou ne pas bouger. Le dernier tiers
// recalcule l'empreinte par un chemin de code indépendant : sans cela, un
// outil qui hacherait autre chose que ce qu'il annonce resterait vert contre
// lui-même.
//
// ─── CAMPAGNE DE MUTATION DU 15/09/2026 ────────────────────────────────────
// Défaut remis dans `.github/deploiement/empreinte-artefact.js`, épreuve rejouée. Ce qui
// est mordu, et par quel cas :
//   chemins cachés comptés dans l'empreinte  → 4 cas (périmètre + arbre réel)
//   tri par collation au lieu d'octets       → Ordre
//   manifeste sans les chemins               → renommé, déplacé, Indépendant
//   arbre vide accepté                       → Fermé · arbre vide
//   saut de ligne dans un nom accepté        → Fermé · saut de ligne
//   `--attendu` non confronté à la mesure    → CLI · --attendu différent
//   liens symboliques suivis, ou plus aucune
//   garde de type                            → Fermé · lien symbolique
//
// DEUX MUTATIONS ONT SURVÉCU, et c'est une information, pas un trou : retirer
// la SEULE règle des liens symboliques, ou la SEULE vérification d'existence
// de la racine, ne change rien au verdict — une seconde garde reprend derrière
// (l'entrée de type inattendu ; l'arbre vide). Il faut retirer les deux pour
// faire tomber le cas, ce qui a été vérifié. Une redondance, pas une garde
// muette : la mutation visait hors du contrat, pas l'épreuve à côté.

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

// L'outil est désormais un voisin : `.github/deploiement/` réunit le rail de
// déploiement et ses deux épreuves. La racine du dépôt — ce que mesurent les
// cas « Réel » — est deux niveaux au-dessus.
const OUTIL = path.join(__dirname, 'empreinte-artefact.js');
assert.ok(fs.existsSync(OUTIL), '.github/deploiement/empreinte-artefact.js introuvable');
const RACINE_DEPOT = path.join(__dirname, '..', '..');
const { empreinte, inventorier } = require(OUTIL);

const BAC = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-empreinte-'));
let numeroArbre = 0;

// `fichiers` est un objet { chemin relatif → contenu }. L'ordre des clés est
// l'ordre de création : plusieurs cas s'en servent pour vérifier que
// l'empreinte n'en dépend pas. La valeur `undefined` retire une entrée de
// BASE — c'est ainsi que se disent « renommé » et « retiré ».
function arbre(fichiers) {
  const racine = path.join(BAC, `cas-${++numeroArbre}`);
  fs.mkdirSync(racine, { recursive: true });
  for (const [nom, contenu] of Object.entries(fichiers)) {
    if (contenu === undefined) continue;
    const cible = path.join(racine, nom);
    fs.mkdirSync(path.dirname(cible), { recursive: true });
    fs.writeFileSync(cible, contenu);
  }
  return racine;
}

// L'arbre minimal servi : un écran, un script, une ressource.
const BASE = {
  'index.html': '<!doctype html><html><body>NEXUS</body></html>\n',
  'nexus-auth.js': 'const a = 1;\n',
  'assets/fond.png': 'octets\n',
};

function e(racine) {
  const m = empreinte(racine);
  assert.ok(m.ok, `empreinte non mesurée : ${m.arret.join(' ')}`);
  return m.empreinte;
}

// ── Motif d'un échec : entier, jamais sa première ligne ────────────────────
// Ne garder que `message.split('\n')[0]`, c'est rapporter « refusé » sans dire
// pourquoi : le 30/09/2026 cette épreuve a annoncé pendant des jours un échec
// dont le motif — « [A1] … cet arbre doit être construit » — n'apparaissait
// nulle part, parce que la règle violée est nommée quelques lignes après le
// début du message. Un refus dont le motif est effacé est un refus silencieux.
const LIGNES_MOTIF = 40;
function motif(erreur) {
  const lignes = String(erreur && erreur.message).split('\n');
  const gardees = lignes.slice(0, LIGNES_MOTIF).map(l => `    ${l}`);
  if (lignes.length > LIGNES_MOTIF) gardees.push(`    … (${lignes.length - LIGNES_MOTIF} ligne(s) de plus)`);
  return gardees.join('\n');
}

let total = 0;
const echecs = [];
function cas(intitule, fn) {
  total++;
  try { fn(); process.stdout.write('.'); }
  catch (er) { echecs.push(`${intitule}\n${motif(er)}`); process.stdout.write('x'); }
}

// Deux arbres, une mutation entre eux, et le verdict attendu.
function mutation(intitule, modifie, doitBouger) {
  cas(intitule, () => {
    const avant = e(arbre({ ...BASE }));
    const apres = e(arbre(modifie));
    if (doitBouger) assert.notStrictEqual(apres, avant, 'l\'empreinte n\'a pas bougé alors que l\'artefact a changé');
    else assert.strictEqual(apres, avant, 'l\'empreinte a bougé alors que l\'artefact servi est le même');
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// CE QUI DOIT FAIRE BOUGER L'EMPREINTE
// ═══════════════════════════════════════════════════════════════════════════
// Si l'une de ces mutations passe inaperçue, « promouvoir exactement le même
// artefact » ne veut plus rien dire.

mutation('Bouge · un octet changé dans un script',
  { ...BASE, 'nexus-auth.js': 'const a = 2;\n' }, true);

mutation('Bouge · un fichier ajouté',
  { ...BASE, 'nexus-verify.js': 'const v = 1;\n' }, true);

mutation('Bouge · un fichier retiré',
  { 'index.html': BASE['index.html'], 'assets/fond.png': BASE['assets/fond.png'] }, true);

mutation('Bouge · un fichier renommé, contenu identique',
  { ...BASE, 'nexus-auth.js': undefined, 'nexus-authentification.js': 'const a = 1;\n' }, true);

mutation('Bouge · un fichier déplacé d\'un dossier à l\'autre',
  { ...BASE, 'assets/fond.png': undefined, 'images/fond.png': 'octets\n' }, true);

mutation('Bouge · un fichier vidé n\'est pas un fichier absent',
  { ...BASE, 'nexus-auth.js': '' }, true);

// Le cas qui distingue une vraie empreinte d'arbre d'une simple somme de
// hachages : deux fichiers qui échangent leur contenu. L'ensemble des
// hachages est identique ; l'artefact, lui, est différent — le navigateur
// demande `nexus-auth.js` par son nom.
cas('Bouge · deux fichiers qui échangent leur contenu', () => {
  const avant = e(arbre({ 'a.js': 'contenu A\n', 'b.js': 'contenu B\n' }));
  const apres = e(arbre({ 'a.js': 'contenu B\n', 'b.js': 'contenu A\n' }));
  assert.notStrictEqual(apres, avant, 'le chemin n\'est pas lié à son contenu dans le manifeste');
});

// ═══════════════════════════════════════════════════════════════════════════
// CE QUI NE DOIT PAS LA FAIRE BOUGER
// ═══════════════════════════════════════════════════════════════════════════
// Une empreinte qui bouge sans raison est pire qu'inutile : elle transforme
// chaque déploiement en enquête, et finit par être ignorée.

cas('Stable · deux mesures du même arbre', () => {
  const racine = arbre({ ...BASE });
  assert.strictEqual(e(racine), e(racine), 'deux mesures du même arbre diffèrent');
});

cas('Stable · même contenu, ordre de création inversé', () => {
  const direct = e(arbre({ 'a.js': 'A\n', 'b.js': 'B\n', 'c/d.js': 'D\n' }));
  const inverse = e(arbre({ 'c/d.js': 'D\n', 'b.js': 'B\n', 'a.js': 'A\n' }));
  assert.strictEqual(inverse, direct, 'l\'empreinte dépend de l\'ordre de lecture du système de fichiers');
});

cas('Stable · une date de modification changée', () => {
  const racine = arbre({ ...BASE });
  const avant = e(racine);
  const vieux = new Date('2020-01-01T00:00:00Z');
  fs.utimesSync(path.join(racine, 'nexus-auth.js'), vieux, vieux);
  assert.strictEqual(e(racine), avant, 'l\'empreinte dépend des dates de fichiers');
});

// Le périmètre de l'empreinte doit être celui de l'emballage :
// `upload-pages-artifact` v4+ n'emballe aucun chemin caché. Une empreinte qui
// les compterait changerait sans que le site change — et ne pourrait donc
// jamais être confrontée à ce que sert l'URL réelle.
mutation('Stable · un fichier caché à la racine — hors emballage, hors empreinte',
  { ...BASE, '.artefact-public': 'marqueur\n' }, false);

mutation('Stable · un dossier caché en profondeur',
  { ...BASE, '.git/objects/ab/cdef': 'objet\n', '.github/workflows/x.yml': 'on: push\n' }, false);

mutation('Stable · un fichier caché en profondeur d\'un dossier servi',
  { ...BASE, 'assets/.DS_Store': 'bruit\n' }, false);

// ═══════════════════════════════════════════════════════════════════════════
// L'ORDRE EST UN ORDRE D'OCTETS, PAS UNE COLLATION
// ═══════════════════════════════════════════════════════════════════════════
// `localeCompare` classe `a-b.js` avant ou après `ab.js` selon la locale de la
// machine. Un manifeste trié ainsi donnerait deux empreintes différentes pour
// le même arbre sur deux runners — et l'artefact éprouvé ne serait jamais
// « exactement le même » que l'artefact promu, sans que rien n'ait changé.
cas('Ordre · le manifeste est trié en ordre d\'octets', () => {
  const noms = ['ab.js', 'a-b.js', 'a_b.js', 'A.js', 'a.js', 'Z.js', 'é.js', 'é.js'];
  const racine = arbre(Object.fromEntries(noms.map(n => [n, `x ${n}\n`])));
  const { fichiers } = inventorier(racine);
  const attendu = [...fichiers].sort((x, y) =>
    Buffer.compare(Buffer.from(x, 'utf8'), Buffer.from(y, 'utf8')));
  assert.deepStrictEqual(fichiers, attendu, 'l\'inventaire n\'est pas en ordre d\'octets');
  // `localeCompare` donnerait un ordre différent sur ce jeu : si les deux
  // coïncidaient, ce cas ne prouverait rien.
  const collation = [...fichiers].sort((x, y) => x.localeCompare(y));
  assert.notDeepStrictEqual(collation, attendu,
    'le jeu de noms ne distingue plus collation et octets : ce cas ne mord plus');
});

// ═══════════════════════════════════════════════════════════════════════════
// ÉCHEC FERMÉ — ce qui ne peut pas être mesuré n'est pas mesuré
// ═══════════════════════════════════════════════════════════════════════════

cas('Fermé · un arbre vide n\'a pas d\'empreinte', () => {
  const m = empreinte(arbre({}));
  assert.strictEqual(m.ok, false, 'un arbre vide a reçu une empreinte');
});

cas('Fermé · un lien symbolique arrête la mesure', () => {
  const racine = arbre({ ...BASE });
  fs.symlinkSync(path.join(racine, 'nexus-auth.js'), path.join(racine, 'lien.js'));
  const m = empreinte(racine);
  assert.strictEqual(m.ok, false, 'un lien symbolique a été mesuré comme un fichier');
  assert.ok(m.arret.join(' ').includes('lien.js'), 'le lien fautif doit être nommé');
});

// Un saut de ligne dans un nom de fichier casserait le manifeste : la ligne
// se scinderait, et deux arbres différents pourraient produire la même
// empreinte. Le cas est rare ; c'est exactement pour cela qu'il doit être
// refusé plutôt que deviné.
cas('Fermé · un nom contenant un saut de ligne arrête la mesure', () => {
  const racine = arbre({ ...BASE });
  let pose = true;
  try { fs.writeFileSync(path.join(racine, 'a\nb.js'), 'x\n'); }
  catch (er) { pose = false; }
  if (!pose) { assert.ok(true); return; }  // système de fichiers qui refuse déjà : tant mieux
  const m = empreinte(racine);
  assert.strictEqual(m.ok, false, 'un nom avec saut de ligne a été mesuré');
});

// ═══════════════════════════════════════════════════════════════════════════
// L'OUTIL NE DOIT PAS SE CROIRE SUR PAROLE
// ═══════════════════════════════════════════════════════════════════════════
// Recalcul par un chemin de code indépendant, qui n'appelle rien de l'outil.
// Si l'outil hachait autre chose que ce qu'il annonce — le manifeste sans les
// chemins, les contenus concaténés, un sel quelconque — il resterait vert
// contre lui-même, mais pas contre celui-ci. C'est aussi ce qui garantit que
// la recette en clair de l'en-tête (`find | sort | shasum`) donne bien la
// même valeur.
cas('Indépendant · l\'empreinte est le sha256 du manifeste annoncé', () => {
  const racine = arbre({ ...BASE, 'sous/dossier/x.css': 'body{}\n' });
  const listes = [];
  (function marcher(rel) {
    for (const d of fs.readdirSync(path.join(racine, rel || '.'), { withFileTypes: true })) {
      const r = rel ? `${rel}/${d.name}` : d.name;
      if (d.name.startsWith('.')) continue;
      if (d.isDirectory()) marcher(r); else listes.push(r);
    }
  })('');
  listes.sort((x, y) => Buffer.compare(Buffer.from(x, 'utf8'), Buffer.from(y, 'utf8')));
  const texte = listes.map(r =>
    `${crypto.createHash('sha256').update(fs.readFileSync(path.join(racine, r))).digest('hex')}  ${r}\n`).join('');
  const attendu = crypto.createHash('sha256').update(texte).digest('hex');
  assert.strictEqual(e(racine), attendu, 'l\'empreinte n\'est pas le sha256 du manifeste décrit');
});

// ═══════════════════════════════════════════════════════════════════════════
// LA LIGNE DE COMMANDE — le contrat vu du workflow
// ═══════════════════════════════════════════════════════════════════════════

function lancer(options) {
  const r = spawnSync(process.execPath, [OUTIL, ...options], { encoding: 'utf8' });
  return { code: r.status, sortie: `${r.stdout}${r.stderr}` };
}

// `--arbre-source=` est désormais explicite dans tous les cas CLI. Il l'était
// implicitement — le dossier courant — et la provenance des migrations ayant
// été rendue fermée, ce dossier courant est devenu porteur : lancer l'épreuve
// depuis ailleurs que la racine du dépôt aurait fait échouer des cas qui ne
// parlent pas de migrations. Une épreuve ne doit pas dépendre d'où on
// l'appelle.
cas('CLI · --attendu conforme : accepté', () => {
  const racine = arbre({ ...BASE });
  const { code, sortie } = lancer([`--racine=${racine}`, `--arbre-source=${RACINE_DEPOT}`, `--attendu=${e(racine)}`]);
  assert.strictEqual(code, 0, `attendu : acceptation.\n${sortie}`);
});

// Le contrôle qui rend « promouvoir exactement le même artefact » exécutable
// plutôt que déclaratif.
cas('CLI · --attendu différent : refus', () => {
  const racine = arbre({ ...BASE });
  const { code, sortie } = lancer([`--racine=${racine}`, `--arbre-source=${RACINE_DEPOT}`, `--attendu=${'0'.repeat(64)}`]);
  assert.strictEqual(code, 1, `attendu : refus.\n${sortie}`);
  assert.ok(sortie.includes('attendu'), 'le refus doit montrer les deux valeurs');
});

cas('CLI · une racine absente ne produit pas d\'empreinte', () => {
  const { code } = lancer([`--racine=${path.join(BAC, 'nulle-part')}`]);
  assert.strictEqual(code, 1, 'une racine absente a produit un code 0');
});

// L'empreinte vit DEHORS. Si l'outil écrivait quoi que ce soit dans l'arbre
// mesuré — un fichier d'empreinte, par exemple — il changerait ce qu'il
// mesure, et la valeur annoncée ne serait plus celle de ce qui est servi.
cas('CLI · mesurer ne modifie pas l\'arbre mesuré', () => {
  const racine = arbre({ ...BASE, 'supabase/migrations/0001_socle.sql': 'create table t();\n' });
  const avant = e(racine);
  const journal = path.join(BAC, 'journal-hors-arbre.txt');
  const { code, sortie } = lancer([`--racine=${racine}`, `--arbre-source=${racine}`, `--journal=${journal}`]);
  assert.strictEqual(code, 0, `mesure en échec :\n${sortie}`);
  assert.ok(fs.existsSync(journal), 'le journal n\'a pas été écrit');
  assert.strictEqual(e(racine), avant, 'l\'outil a modifié l\'arbre qu\'il mesure');
  assert.ok(fs.readFileSync(journal, 'utf8').includes(avant), 'le journal ne porte pas l\'empreinte mesurée');
});

// ═══════════════════════════════════════════════════════════════════════════
// LA PROVENANCE DES MIGRATIONS — elle doit échouer FERMÉE
// ═══════════════════════════════════════════════════════════════════════════
// Ces cas ne mesurent pas une empreinte : ils vérifient qu'aucune release ne
// peut emporter une provenance de migrations silencieusement vide. Le défaut
// corrigé le 15/09/2026 était exactement là — dossier absent, dossier sans
// migration et sous-dossier renvoyaient « 0 / aucune » avec un code 0, c'est-
// à-dire une provenance fausse portée par un rail vert.
//
// Chaque cas exige le code 1 ET un fragment du diagnostic : un `echouer()` qui
// se déclencherait pour une autre raison passerait un contrôle qui ne regarde
// que le code de sortie.

// Un artefact quelconque, juste pour que la mesure ait quelque chose à mesurer
// avant d'arriver à la provenance.
function artefactQuelconque() { return arbre({ ...BASE }); }

function provenance(intitule, fichiersSource, codeAttendu, fragment, apres) {
  cas(intitule, () => {
    const source = arbre(fichiersSource);
    if (apres) apres(source);
    const journal = path.join(BAC, `journal-prov-${numeroArbre}.txt`);
    const { code, sortie } = lancer([
      `--racine=${artefactQuelconque()}`, `--arbre-source=${source}`, `--journal=${journal}`,
    ]);
    assert.strictEqual(code, codeAttendu, `code inattendu.\n${sortie}`);
    assert.ok(sortie.includes(fragment), `diagnostic attendu absent — « ${fragment} » :\n${sortie}`);
    if (codeAttendu === 1) {
      assert.ok(!fs.existsSync(journal), 'un journal a été écrit malgré la provenance en échec');
    }
  });
}

provenance('Fermé · `supabase/migrations` absent : la provenance s\'arrête',
  { 'lisez-moi.md': 'aucun dossier supabase ici\n' },
  1, 'absent ou illisible');

// `readdirSync` sur un fichier lève ENOTDIR : « illisible » ne se limite pas
// aux droits, c'est tout ce qui n'ouvre pas.
provenance('Fermé · `supabase/migrations` n\'est pas un dossier (ENOTDIR)',
  { 'supabase/migrations': 'ceci est un fichier, pas un dossier\n' },
  1, 'absent ou illisible');

provenance('Fermé · dossier vide : zéro migration canonique arrête tout',
  { 'lisez-moi.md': 'x\n' },
  1, 'Aucune migration canonique',
  (source) => fs.mkdirSync(path.join(source, 'supabase/migrations'), { recursive: true }));

// Zéro `.sql` malgré des entrées : le compte d'entrées lues doit apparaître,
// sinon le diagnostic ne distingue pas « dossier vide » de « dossier plein de
// fichiers qui ne sont pas des migrations ».
provenance('Fermé · que des fichiers non-SQL : toujours zéro migration canonique',
  { 'supabase/migrations/lisez-moi.md': 'notes\n', 'supabase/migrations/schema.txt': 'x\n' },
  1, 'Aucune migration canonique');

provenance('Fermé · un sous-dossier dans `supabase/migrations` : type inattendu',
  {
    'supabase/migrations/0001_socle.sql': 'create table t();\n',
    'supabase/migrations/archives/0000_vieux.sql': 'select 1;\n',
  },
  1, 'sous-dossier');

provenance('Fermé · un lien symbolique dans `supabase/migrations` : type inattendu',
  { 'supabase/migrations/0001_socle.sql': 'create table t();\n' },
  1, 'lien symbolique',
  (source) => fs.symlinkSync(
    path.join(source, 'supabase/migrations/0001_socle.sql'),
    path.join(source, 'supabase/migrations/0002_alias.sql')));

// Le témoin. Sans lui, les six cas ci-dessus seraient satisfaits par un outil
// qui refuse tout.
cas('Provenance · deux migrations canoniques : mesurées, chemin complet, empreinte', () => {
  const source = arbre({
    'supabase/migrations/0002_ensuite.sql': 'alter table t add c int;\n',
    'supabase/migrations/0001_socle.sql': 'create table t();\n',
    'supabase/migrations/.DS_Store': 'bruit macOS\n',
    'supabase/migrations/lisez-moi.md': 'ce n\'est pas une migration\n',
    'requete-de-travail.sql': 'select 1;\n',
    'supabase/retours/0001_retour.sql': 'drop table t;\n',
  });
  const journal = path.join(BAC, 'journal-provenance-temoin.txt');
  const { code, sortie } = lancer([
    `--racine=${artefactQuelconque()}`, `--arbre-source=${source}`, `--journal=${journal}`,
  ]);
  assert.strictEqual(code, 0, `la provenance aurait dû passer.\n${sortie}`);
  assert.ok(/migrations_source_nombre\s*: 2\b/.test(sortie),
    `deux migrations attendues, ni le SQL de la racine ni \`supabase/retours/\` :\n${sortie}`);
  const m = sortie.match(/migrations_source_empreinte\s*: ([0-9a-f]{64})/);
  assert.ok(m, `empreinte de provenance mal formée :\n${sortie}`);

  const texte = fs.readFileSync(journal, 'utf8');
  assert.ok(texte.includes('supabase/migrations/0001_socle.sql'), 'le manifeste n\'énumère pas la première migration');
  assert.ok(texte.includes('supabase/migrations/0002_ensuite.sql'), 'le manifeste n\'énumère pas la seconde migration');
  // Les lignes de manifeste seulement : l'en-tête du journal CITE
  // `supabase/retours/` pour dire qu'il est exclu, et un `includes` naïf sur
  // le fichier entier confondrait l'exclusion avec une inclusion.
  const lignes = texte.split('\n').filter(l => /^[0-9a-f]{64} {2}/.test(l));
  assert.ok(!lignes.some(l => l.endsWith('requete-de-travail.sql')), 'un SQL de la racine est entré dans la provenance');
  assert.ok(!lignes.some(l => l.includes('supabase/retours/')), 'un SQL de `supabase/retours/` est entré dans la provenance');
  assert.ok(!lignes.some(l => l.endsWith('.md')), 'un fichier non-SQL est entré dans la provenance');
  assert.ok(!lignes.some(l => l.includes('.DS_Store')), 'un fichier caché est entré dans la provenance');
  assert.ok(!texte.includes('(aucune)'), 'le repli « (aucune) » subsiste alors que zéro migration est un échec');

  // Le chemin complet, pas le nom nu : deux dossiers de migrations qui
  // partageraient un nom de fichier produiraient sinon le même manifeste.
  const ligne = texte.split('\n').find(l => l.endsWith('supabase/migrations/0001_socle.sql'));
  assert.ok(/^[0-9a-f]{64} {2}supabase\/migrations\/0001_socle\.sql$/.test(ligne),
    `ligne de manifeste mal formée : « ${ligne} »`);
});

// Un `.sql` caché n'est pas une migration — même règle qu'à l'emballage — mais
// sa présence ne doit pas non plus arrêter le rail.
cas('Provenance · un `.sql` caché est ignoré sans arrêter la mesure', () => {
  const source = arbre({
    'supabase/migrations/0001_socle.sql': 'create table t();\n',
    'supabase/migrations/.0000_brouillon.sql': 'oups\n',
  });
  const { code, sortie } = lancer([`--racine=${artefactQuelconque()}`, `--arbre-source=${source}`]);
  assert.strictEqual(code, 0, `le rail s'est arrêté sur un fichier caché.\n${sortie}`);
  assert.ok(/migrations_source_nombre\s*: 1\b/.test(sortie), `une seule migration attendue :\n${sortie}`);
});

// ═══════════════════════════════════════════════════════════════════════════
// L'ARBRE RÉEL — la mesure doit passer sur ce qui sera réellement servi
// ═══════════════════════════════════════════════════════════════════════════
// Une garde calibrée sur des arbres fabriqués peut parfaitement échouer sur le
// seul arbre qui compte. Mesuré le 15/09/2026 : la règle de clôture des
// références avait refusé l'arbre réel sur douze faux positifs, alors que sa
// suite de mutation était verte.
cas('Réel · l\'arbre de cette branche reçoit une empreinte', () => {
  const m = empreinte(RACINE_DEPOT);
  assert.ok(m.ok, `l'arbre réel n'a pas pu être mesuré : ${m.arret.join(' ')}`);
  assert.ok(/^[0-9a-f]{64}$/.test(m.empreinte), 'empreinte mal formée');
  assert.ok(m.fichiers.length > 500, `inventaire invraisemblable : ${m.fichiers.length} fichier(s)`);
  assert.ok(!m.fichiers.some(f => f.split('/').some(s => s.startsWith('.'))),
    'un chemin caché est entré dans l\'empreinte alors qu\'il ne sera pas emballé');
});

// La provenance est écrite ici en clair : ces deux valeurs ne dépendent que de
// `supabase/migrations/*.sql`, jamais de ce fichier — les y inscrire ne crée
// donc aucune circularité. (Ce qu'un fichier ne peut pas nommer, c'est sa
// propre empreinte d'artefact, et ce n'est pas ce qui est mesuré ici.)
//
// Ce fichier est un point de conflit PROGRAMMÉ : chaque lot qui ajoute une
// migration déplace ce compteur, donc chaque fusion le rouvre. La valeur de
// `production` est RECALCULÉE sur l'arbre fusionné après chaque pas — jamais
// recopiée depuis une branche, jamais additionnée de tête.
//
// Imputation au 16/09/2026, pas à pas du train :
//
//   240  ligne `production`
//   + 3  lot Pointage (#47/#54)
//   +21  lot Inventaire (#50) : 21 migrations DÉJÀ APPLIQUÉES en Production
//        dont le fichier manquait au dépôt — le dépôt rejoint la base, il ne
//        la devance pas
//   - 2  RECOUVREMENT Pointage∩Inventaire, blobs identiques sur `lot1`,
//        `lot8` et `lot4` : la fusion n'arbitre rien
//   + 1  lot Projection (#53) : `20260914210000_mes_ecarts_caisse_projection_employe.sql`
//   + 3  lot Cycle des services en phase pilote (#60, 16/09/2026) :
//        `20260916193000_prise_de_poste_ninvente_plus_la_fin.sql`,
//        `20260916194000_regularisation_fins_inventees_prise_de_poste.sql`,
//        `20260916195000_cloture_source_cycle_pilote.sql`
//   + 1  lot Accès hors service (#61) :
//        `20260916210000_mes_ecarts_caisse_masque_le_provisoire.sql` — additive,
//        elle ne réécrit pas la projection du 14/09 déjà estampillée sur Test
//   ───
//    267
//
//   16/09/2026 — l'empreinte a bougé sans que le NOMBRE bouge : la migration
//   `20260916210000` a été rouverte pour écrire son ACL en toutes lettres
//   (`grant execute … to service_role`, jusque-là hérité et donc indéterminé).
//   Un contenu qui change à nombre constant est exactement ce que cette
//   empreinte est là pour rendre visible.
//
//   16/09/2026, intégration de la tête de `production` dans #61 — #60 et #61
//   sont deux branches sœurs issues du même point : leurs quatre migrations
//   sont disjointes, aucun recouvrement à retrancher. 263 + 3 + 1 = 267, et
//   ce 267 est MESURÉ (`node .github/deploiement/empreinte-artefact.js
//   --arbre-source=.`), pas déduit de l'addition ci-dessus.
//
//   17/09/2026 — lot FDJ Vague 1, cycle de vie de la caisse :
//   + 9  `20260916220000_fdj_quart_relie_a_la_prise_de_poste.sql` à
//        `20260916220800_fdj_projection_employe.sql` — neuf migrations
//        strictement additives : colonnes de cycle de vie, journal
//        d'événements, demandes de correction après validation, auteur et date
//        d'effet des mouvements, cinq lots de commandes serveur, projection
//        employé. Aucune ne réécrit une migration déjà estampillée, aucune ne
//        recouvre un lot antérieur : il n'y a rien à retrancher.
//   ───
//    276
//
//   17/09/2026 — relecture finale de la PR #62, trois migrations de plus :
//   + 3  `20260916220900_fdj_projection_progression.sql` (l'écran employé ne
//        lit plus la table de caisse en clair),
//        `20260916221000_fdj_commandes_activations_et_mouvements.sql` (auteur,
//        employé, site, quart et date d'effet déduits côté serveur) et
//        `20260916221100_fdj_commande_saisie_caisse_manager.sql` (la saisie
//        managériale, sans laquelle refermer les politiques aurait cassé un
//        usage réel au lieu d'une faille). Additives elles aussi.
//
//        L'empreinte change également à cause de
//        `20260916220700_fdj_commandes_caisse_manager.sql`, rouverte pour
//        étendre deux signatures : un contenu qui bouge à l'intérieur d'une
//        migration déjà estampillée ne se voit QUE par cette empreinte, pas
//        par le compteur.
//   ───
//    279
//
// 243 + 21 = 264 aurait été le chiffre déduit, et il aurait été faux : c'est
// précisément pourquoi ce compteur se mesure.
//
//   19/09/2026 — lot Moteur d'horaires unique et retard nullable (#64) :
//   + 1  `20260919160000_horaires_moteur_unique_et_retard_nullable.sql`
//   19/09/2026 — lot Source de planning officielle et projection normalisée :
//   + 1  `20260919180000_planning_source_officielle_projection_normalisee.sql`
//   19/09/2026 — lot Import du planning depuis Google Sheets :
//   + 1  `20260919200000_import_planning_google_sheets.sql`
//   19/09/2026 — lot Bascule de source de planning tracée :
//   + 1  `20260919220000_bascule_source_planning_tracee.sql`
//   19/09/2026 — lot Horodatage serveur des affectations de planning :
//   + 1  `20260919240000_horodatage_serveur_planning_shifts.sql`
//   19/09/2026 — lot Date d'effet choisie de la bascule de source :
//   + 1  `20260919260000_bascule_source_planning_date_effet.sql`
//   19/09/2026 — lot Source précédente lue à la date d'effet :
//   + 1  `20260919280000_source_precedente_a_la_date_d_effet.sql`
//   20/09/2026 — réconciliation du dépôt avec Production (#66) : les deux
//        migrations ci-dessous étaient DÉJÀ APPLIQUÉES et inscrites au
//        registre de Production, seul le fichier manquait au dépôt — le
//        dépôt rejoint la base, il ne la devance pas
//   + 1  `20260920120000_droits_v_planning_officiel.sql`
//   + 1  `20260920140000_bascule_source_precedente_et_change_le.sql`
//   19/09/2026 — lot Régularisation d'une réception passée (#65) :
//   + 1  `20260919103000_carburant_reception_regularisation_releve_manuscrit.sql`
//        additive — huit colonnes à valeur par défaut, un check et un trigger —
//        et elle ne rouvre aucune migration déjà estampillée
//   ───
//    289
//
//   03/10/2026 — reconstruction du candidat FDJ (#62) sur la tête de
//   `production` (2f27e5c), qui porte déjà la chaîne d'isolation Test et la
//   migration de #65. Les douze migrations du lot FDJ s'y ajoutent ; aucune
//   migration commune aux deux lignes, donc aucun recouvrement à retrancher —
//   et ce compte est MESURÉ sur l'arbre fusionné, pas déduit d'une addition.
//
//   04/10/2026 — fermeture de l'ancienne porte de correction employé
//   (decision-3, lot FDJ-VAGUE1-REPRISE-20261003) :
//   + 1  `20261004120000_fdj_fermer_ancienne_correction_caisse_employe.sql`
//        additive — trois revoke et un grant, aucune fonction supprimée
//   ───
//    290
//
//   05/10/2026 — réconciliation canonique de la caisse FDJ (decision-9, lot
//   FDJ-CARNETS-LEDGER-AUDIT-1-20261004) :
//   + 1  `20261005090000_fdj_reconciliation_canonique_caisse.sql`
//        un helper interne (service_role seul) et deux RPC redéfinies à
//        signature et retour identiques — aucune table, colonne ni droit
//        navigateur nouveau
//   ───
//    291
//
//   05/10/2026 — seule une prise de poste « caissiere » ouvre un quart FDJ
//   (arbitrage de Frédéric) :
//   + 1  `20261005180000_fdj_ouverture_quart_caissiere_seule.sql`
//        une RPC redéfinie à signature, retour et droits identiques — aucune
//        table, colonne ni droit nouveau
//   ───
//    292
//
//   06/10/2026 — invoices.methode_identification admet 'nom_decenium' (le
//   worker du dossier surveillé était refusé par le CHECK) :
//   + 1  `20261006220000_invoices_methode_identification_nom_decenium.sql`
//        un CHECK élargi d'une valeur — aucune donnée, fonction ni droit
//   ───
//    293
//
//   08/10/2026 — versements de régularisation, restitutions de trop-perçu et
//   transferts tiroir → coffre (arbitrages de Frédéric du 08/10) :
//   + 1  `20261008120000_ecarts_versements_regularisation.sql`
//        trois tables en ajout seul, lisibles par les managers du site,
//        écrites uniquement par huit RPC réservées aux managers et gérants
//   ───
//    294
//
//   Au passage : #62 et `production` ont tous deux annoncé 276 le 22/09, par
//   deux chemins sans aucun fichier commun. Le nombre seul ne les distinguait
//   pas ; les empreintes, si.
//
//   Deux branches sœurs ont annoncé 268 le 19/09 sans annoncer la même
//   empreinte : la Régularisation d'une réception passée (#65) mesurait
//   268 / `75e639c2…`, le lot Planning mesurait 268 / `c6fdf93f…` avant
//   d'ajouter la source de planning. Le nombre seul ne distingue pas deux
//   inventaires différents — c'est l'empreinte qui le fait, et c'est toute la
//   raison d'être de la seconde constante. Ces compteurs se re-mesurent à
//   chaque lot, ils ne s'additionnent pas d'une branche à l'autre.
//
// Les deux valeurs sont MESURÉES (`node
// .github/deploiement/empreinte-artefact.js --arbre-source=.`) : une mise à
// jour de ces constantes sans ajout correspondant dans `supabase/migrations/`
// serait un aveu.
const MIGRATIONS_REELLES_NOMBRE = 409; // 409 : 408 + 1 (20261219130000, STOCK-RAPPROCHEMENT-2 base, empreinte lue dans le journal CI du run 50501546458 sur 47a447b4) ; avant : 408 // 408 (empreinte remesuree apres l'ajout d'I5 sur products a 20261219120000, mesure Guardian 7853912748, meme nombre, contenu change, lue dans le journal CI des runs 50393124086 et 50393137959 sur 7f8be929) ; 408 : 407 + 1 (20261219120000, STOCK-RAPPROCHEMENT base, rapprochement des stocks importes et I4, non appliquee, empreinte lue dans le journal CI du run 50382106523 sur 2fb1aff2) ; 407 : 406 + 1 (20261216120000, STOCK-ETAT-INDEX trois index, non appliquee, horodatage anterieur a 20261217100000 : la branche date du 16/12 et a ete fusionnee avec production le 18/12 apres #663 et #664 ; empreinte lue dans le journal CI des runs 50344880678 et 50344891296 sur 8114fb12) ; 406 : 405 + 1 (20261219110000, MULTISITE-C1 cloture de la mise en route, colonne sites.mise_en_route_close_le, decision du gerant relayee par Guardian 7846635630 point 2, non appliquee, empreinte lue dans le journal CI du run 50339635377) ; 405 (empreinte remesuree apres le vocabulaire du gerant de 20261219100000, recette Guardian 7840242465 point 5, details visibles seulement, cles inchangees, meme nombre, contenu change, lue dans le journal CI des runs 50295372946 et 50295382845) ; 405 (empreinte remesuree apres la correction Guardian 7838848162 sur 20261219100000, calendrier_workflows retire, un seul element calendrier_site, meme nombre, contenu change, lue dans le journal CI des runs 50285727636 et 50285734643) ; 405 (empreinte remesuree apres l'arbitrage Guardian 7829573878 sur 20261219100000, supervision optionnelle et calendrier_workflows degrade, meme nombre, contenu change, lue dans le journal CI des runs 50221352045 et 50221358714) ; 405 (empreinte remesuree apres les preuves indirectes equipe_auth et worker OCR de 20261219100000, reserve Guardian 7829161495, meme nombre, contenu change, lue dans le journal CI des runs 50219196150 et 50219202138) ; 405 (empreinte remesuree apres alignement de 20261219100000 sur la fiche ecran 7828091553, meme nombre, contenu change, lue dans le journal CI des runs 50215725989 et 50215731174) ; 405 : 404 + 1 (20261219100000, MULTISITE-C1 mise_en_route_etat, non appliquee, empreinte lue dans le journal CI des runs 50212104143 et 50212126815) ; 404 : 403 + 1 (20261218100000, MULTISITE-B1 coordonnees et lien Insite360 par site, non appliquee, empreinte mesuree en worktree propre puis confirmee par le journal CI) ; 403 : 402 + 1 (20261217120000, MULTISITE a3 defauts de site, fusion de production apres #657, non appliquee, empreinte lue dans le journal CI) ; 402 : 401 + 1 (20261217110000, MULTISITE a7 rattrapage employees_public, fusion de production apres #656, non appliquee, empreinte lue dans le journal CI) ; 401 : 400 + 1 (20261217100000, MULTISITE a1 a2 a6 gardes de site, run 50101189916, non appliquee, empreinte mesuree par la CI) ; 400 : 399 + 1 (20261214180000, journal_decisions_corrections, correction tracee R2, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 399 : 398 + 1 (20261213150000, PULSE-03b preferences_utilisateur, appliquee en Production par Guardian le 13/12/2026, version 20261213150709, empreinte mesuree en worktree propre, recoupee par les blobs de HEAD) ; 398 : 397 + 1 (20261213100000, RP-1d-bis jours couverts des bons, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 397 : 396 + 1 (20261212200000, RP-1d bons clients en compte, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 396 : 395 + 1 (20261212100000, RP-1a ventilations, appliquee en Production par Guardian le 12/12/2026, version 20261212193416, empreinte mesuree en worktree propre) ; 395 : 394 + 1 (20261205140000, jours d'ouverture, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 394 : 393 + 1 (20261205100000, marge brute disponible, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 393 : 392 + 1 (20261204150000, Brief v4 lot D, quatre etats de risque, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 392 : 390 + 2 (20261203100000 et 20261203110000, Produits S2-Boutique, appliquees sur Test seulement, empreinte mesuree en worktree propre) ; 390 : 389 + 1 (20261202120000, remplacement de periodes d'import ouvert au manager, non appliquee en Production, empreinte mesuree par la CI sur le run 46864545504) ; 389 : 388 + 1 (20261202090000, remplacement de periodes d'import, non appliquee en Production, empreinte mesuree par la CI sur le run 46785616016) ; 388 : 387 + 1 (20261201180000, connexion créateur pose un code au gérant, appliquée sur Test seulement, empreinte mesurée par la CI sur le run 46780918671) ; 387 : 386 + 1 (20261201150000, Produits S2.1 couverture des mois, non appliquee en Production, empreinte mesuree en worktree propre) ; 386 : 385 + 1 (20261201100000, Produits S2, non appliquee en Production, empreinte mesuree en worktree propre) ; 385 : 384 + 1 (20261130110000, socle S1 resultats, non appliquee en Production, empreinte mesuree en worktree propre) ; 384 : 383 + 1 (20261130180000, Dates courtes cloture automatique 24 h, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 383 (empreinte remesuree apres les transitions C3 de 20261130100000, meme nombre, contenu change, worktree propre) : 382 + 1 (20261130100000, GOUV-D1 supervision et delegation, appliquee sur Test seulement, empreinte mesuree en worktree propre) ; 382 : 381 + 1 (20261129160000, IMPORT-CADENCE, appliquee sur Test seulement ; empreinte a mesurer par la CI) ; 381 : 380 + 1 (20261129150000, risques seuil search_path, appliquee sur Test seulement, empreinte mesuree par la CI) ; 380 : 379 + 1 (20261129130000, RQ-S1a fermeture FDJ verifiee par le serveur, appliquee sur Test seulement, empreinte mesuree en worktree) ; 379 : 378 + 1 (20261129120000, RQ-C1 etats et traitement des risques, appliquee sur Test seulement, empreinte mesuree en worktree) ; 378 : 377 + 1 (20261128150000, RQ-S0 ecriture reservee des signaux de risque, appliquee sur Test seulement, empreinte mesuree en worktree) ; 377 : 376 + 1 (20261128140000, objectifs A4-1d cle de rayon normalisee, appliquee sur Test seulement, empreinte mesuree en worktree) ; 376 : 375 + 1 (20261128100000, objectifs A4-1d perimetre exclu, appliquee sur Test seulement, empreinte a mesurer par la CI) ; 374 : 373 + 1 (20261127171000, objectifs A4-1b marge cible, non appliquee, empreinte a mesurer par la CI) ; 373 : 372 + 1 (20261127170500, garde de role eligible sur l'octroi d'un droit d'objectif, non appliquee, empreinte a mesurer par la CI) ; 372 : 371 + 1 (20261127170000, objectifs R2 RPC, non appliquee, empreinte a mesurer par la CI) ; 371 : 370 + 1 (20261127160000, objectifs R1 schema habilitation, non appliquee, empreinte a mesurer par la CI) ; 370 : 369 + 1 (20261127150000, stock_releves_derniers lot perf-8, appliquee sur Test et Production, empreinte re-mesuree apres retrait du drop de rollback du fichier) ; 369 : 366 + 3 (20261126230000 etape 5 et 20261127090000 etape 5b, connexion lot 1, appliquees sur Test seulement ; 20261125200000 Paye absence justifiee, venue de production par fusion ; nombre et empreinte remesures sur l'arbre fusionne avec empreinte-artefact.js --arbre-source=.) ; 366 : 364 + 2 (20261126210000 etape 4 equipe_pour et 20261126220000 etape 4b refus journalise, appliquees sur Test seulement, empreinte mesuree par la CI sur le run 45667998836) ; 364 : 363 + 1 (20261126200000, connexion lot 1 etape 2i retrait de l'injection de pannes, appliquee sur Test seulement, empreinte a mesurer par la CI) ; 363 : 355 + 8 (20261126100000 a 20261126190000, connexion lot 1 etapes 2 a 2h, appliquees sur Test seulement, empreinte mesuree par la CI sur 28bdc2c7) ; 355 : 354 + 1 (20261126090000, connexion lot 1 etape 1 alias opaque, appliquee sur Test, empreinte a mesurer par la CI) ; 354 : 353 + 1 (20261125180000, RLS lot 3 quatre vues en security_invoker, non appliquee, empreinte a mesurer par la CI) ; 353 : 352 + 1 (20261125140000, RLS lot 2 lectures gestion et inventaire_lots, appliquee sur Test et en Production par Guardian le 24/11/2026) ; 352 : 351 + 1 (20261125100000, RLS lot 1 vues FDJ en security_invoker et policies evaluations et tenue, appliquee sur Test et en Production par Guardian le 24/11/2026) ; 351 : 350 + 1 (20261124140000, Dates courtes poste du jour, appliquee sur Test et en Production par Guardian le 24/11/2026) ; 350 : 349 + 1 (20261124100000, Dates courtes lot B annuler une tournee, appliquee sur Test et en Production par Guardian le 23/11/2026) ; 349 : 348 + 1 (20261123140000, Dates courtes lot 3 suivi des controles, appliquee sur Test et en Production par Guardian le 23/11/2026) ; 348 : 347 + 1 (20261123100000, Dates courtes GTIN-14, appliquee sur Test par Guardian ; empreinte remesuree le 23/11/2026 apres la regle d'ambiguite par periode) ; 347 : 346 + 1 (20261122180000, Dates courtes lot 2.1, nom de tournee genere et renommage, non appliquee) ; 346 : 345 + 1 (20261122140000, Dates courtes lot 2, recherche de produit sans prix, appliquee sur Test par Guardian le 22/11/2026 ; empreinte mesuree par Guardian) ; 345 : 344 + 1 (20261122120000, Dates courtes lot 5, appliquée sur Test et en Production le 22/11/2026) ; 344 : 343 + 1 (20261121120000, Dates courtes lot 1, appliquée sur Test et en Production le 22/11/2026) ; 343 : 342 + 1 (20261121100000, annulation par le createur, non appliquee, mesuree le 21/11/2026) ; remesurée le 20/11/2026 après le renommage de la migration 20261120124007 ; 341 + 1 (20261120124007, heure d annulation fixée par le serveur, appliquée en Production le 20/11/2026 à 12 h 40 UTC) ; empreinte remesurée le 18/11/2026 après remplacement de la garde de projet des six migrations tarifaires (même nombre, contenu changé) ; 340 + 1 (20261118120000, vérifications et réévaluations d'anomalies tarifaires, non appliquée, mesurée le 18/11/2026) ; 339 + 1 (T3 décision-journal, appliquée sur Test seulement le 17/11/2026) ; 335 + 4 (T2 registres tarifaires versionnés : 20261117020430, 20261117020652, 20261117020851, 20261117021059, appliquées sur Test seulement le 16/11/2026) ; 331 + 4 (20261117100000, nature des références, justifications de marge et confirmations de TVA, lot P1-B, appliquée sur Test seulement, mesurée en worktree le 15/11/2026 ; 20261116100000, PMP avant promotion, campagne V2 lot C5, appliquée sur Test seulement, mesurée en worktree le 14/11/2026 ; 20261115100000, commandes fournisseur et réglages d'achat, campagne V2 lot C4, appliquée sur Test seulement, mesurée en worktree propre le 14/11/2026 ; 20261114190000, livraisons et stock de départ, campagne V2 lot C3, appliquée en Production, mesurée par Guardian le 14/11/2026 à 19:20Z), mesuré le 14/11/2026 après #311
const MIGRATIONS_REELLES_EMPREINTE = 'b3e877880286dbbb44f64404022b2a9aaf784110210b6c9840fe770a1c11e435';

cas(`Réel · la provenance des migrations annonce ${MIGRATIONS_REELLES_NOMBRE} et garde son empreinte`, () => {
  const { code, sortie } = lancer([`--racine=${arbre({ ...BASE })}`, `--arbre-source=${RACINE_DEPOT}`]);
  assert.strictEqual(code, 0, `la provenance de l'arbre réel a échoué.\n${sortie}`);
  assert.ok(sortie.includes(`migrations_source_nombre   : ${MIGRATIONS_REELLES_NOMBRE}`),
    `l'inventaire réel n'annonce plus ${MIGRATIONS_REELLES_NOMBRE} migrations :\n${sortie}`);
  assert.ok(sortie.includes(`migrations_source_empreinte: ${MIGRATIONS_REELLES_EMPREINTE}`),
    `l'empreinte des migrations réelles a changé :\n${sortie}`);
});

// ── Verdict ────────────────────────────────────────────────────────────────
fs.rmSync(BAC, { recursive: true, force: true });
console.log(`\n\n${total - echecs.length}/${total} contrôles passent.`);
if (echecs.length) {
  console.log(`\n${echecs.length} en échec :`);
  for (const e of echecs) console.log(`  ${e}`);
  process.exit(1);
}
