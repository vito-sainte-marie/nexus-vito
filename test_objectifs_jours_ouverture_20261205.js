// Brief v4 lot E, suite : jours d'ouverture paramétrables (Guardian 7438439589). Moteur, écran Objectifs, migration, carte Paramètres, mutants.
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
function charger(src, g) { g = g || {}; new Function('g', src.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(g);'))(g); return g; }
const SRC_M = lire('nexus-objectifs-moteur.js'), SRC_E = lire('nexus-objectifs-ecran.js');
const MIG = lire('supabase/migrations/20261205140000_station_config_jours_fermes.sql');
const PAGE = lire('NEXUS-Parametres-Station-v1.html');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const monterM = (src) => charger(src || SRC_M).NexusObjectifsMoteur;
const monterE = (srcM, srcE) => charger(srcE || SRC_E, charger(srcM || SRC_M)).NexusObjectifsEcran;

function epreuvesMoteur(M) {
  ok(M.jourFermeValide('02-29') && M.jourFermeValide('12-25') && M.jourFermeValide('01-01'), 'le 29 février, le 25 décembre et le 1er janvier sont valides');
  ['02-30', '04-31', '13-01', '00-10', '12-00', '1-1', '25 décembre', '', null, undefined, 1225].forEach((x) => ok(!M.jourFermeValide(x), 'date invalide refusée : ' + x));
  assert.deepStrictEqual(M.normaliserJoursFermes(['12-25', '01-01', '12-25', '02-30', 'x', '02-29']), ['12-25', '01-01', '02-29']); n++;
  assert.deepStrictEqual(M.normaliserJoursFermes(null), []); n++;
  // 2026 : année non bissextile, 2028 : bissextile. Une date exclue ne compte jamais deux fois.
  ok(M.joursOuvertsEntre('2026-01-01', '2026-12-31') === 365, 'sans liste : le calendrier complet');
  ok(M.joursOuvertsEntre('2026-01-01', '2026-12-31', []) === 365, 'liste vide : le calendrier complet');
  ok(M.joursOuvertsEntre('2026-01-01', '2026-12-31', ['12-25', '01-01']) === 363, 'deux jours fermés dans l\'année');
  ok(M.joursOuvertsEntre('2026-01-01', '2026-12-31', ['12-25', '12-25', '01-01', '01-01']) === 363, 'un doublon ne retire pas deux fois');
  ok(M.joursOuvertsEntre('2026-01-01', '2026-12-31', ['02-29']) === 365, 'le 29 février n\'existe pas en 2026 : rien à retirer');
  ok(M.joursOuvertsEntre('2028-01-01', '2028-12-31', ['02-29']) === 365, 'le 29 février existe en 2028 : retiré');
  ok(M.joursOuvertsEntre('2028-01-01', '2028-12-31') === 366, '2028 compte 366 jours au calendrier');
  ok(M.joursOuvertsEntre('2026-06-01', '2026-05-01', ['12-25']) === 0, 'période inversée : zéro');
  ok(M.joursOuvertsEntre('2026-12-24', '2026-12-26', ['12-25']) === 2, 'bornes incluses, un jour retiré au milieu');
  ok(M.libelleJoursFermes(['12-25', '01-01']) === 'Ouverte tous les jours sauf : 25 décembre, 1er janvier', 'libellé en toutes lettres, dans l\'ordre enregistré');
  ok(M.libelleJoursFermes([]) === 'Ouverte tous les jours' && M.libelleJoursFermes(null) === 'Ouverte tous les jours', 'libellé sans date');
  ok(M.libelleJoursFermes(['02-29', '08-15']) === 'Ouverte tous les jours sauf : 29 février, 15 août', 'libellé : 29 février et mois en lettres');
  ok(M.listeEnLettres(['12-25', '01-01']) === '25 décembre et 1er janvier' && M.listeEnLettres(['12-25']) === '25 décembre' && M.listeEnLettres(['12-25', '01-01', '05-01']) === '25 décembre, 1er janvier et 1er mai', 'liste en lettres');
}

const jours = (debut, nb, v) => { const out = []; const d = new Date(debut + 'T00:00:00Z'); for (let i = 0; i < nb; i++) { out.push({ date: d.toISOString().slice(0, 10), valeur: v }); d.setUTCDate(d.getUTCDate() + 1); } return out; };
const catalogue = [{ indicateur_id: 'CARB-VOL-TOT', classe: 'disponible' }];
const objectif = { id: 'o1', indicateur_id: 'CARB-VOL-TOT', horizon: 'annee', periode_debut: '2026-01-01', periode_fin: '2027-01-01', statut: 'officiel', origine: 'gerant', cible: 900000 };
const entree = (extra) => Object.assign({ catalogue, objectifs: [objectif], droits: { lire: true }, series: { litres: jours('2025-01-01', 365 + 200, 1000), boutique: [], fdj: [], marge: [] }, aujourdhui: '2026-07-20', joursFermes: undefined }, extra || {});

function epreuvesEcran(E) {
  const carte = (e) => E.construireVue(e).cartes.find((c) => c.id === 'CARB-VOL-TOT');
  const sans = carte(entree());
  const avec = carte(entree({ joursFermes: ['12-25', '01-01'] }));
  const vide = carte(entree({ joursFermes: [] }));
  ok(sans.projection.etat !== 'trop_tot' && avec.projection.etat !== 'trop_tot', 'la projection est donnée (plus de la moitié de l\'année)');
  // 20/07/2026 : veille = 19/07 ; jours restants 20/07 → 31/12 = 165 au calendrier, 164 sans le 25 décembre (le 1er janvier est hors période)
  const rythme = sans.projection.rythme_par_jour_mesure;
  ok(Math.abs(sans.projection.projete - (sans.realise + rythme * 165)) < 1e-6, 'sans paramètre : 165 jours restants au calendrier');
  ok(Math.abs(avec.projection.projete - (avec.realise + rythme * 164)) < 1e-6, 'avec 25 décembre et 1er janvier : 164 jours d\'ouverture restants');
  ok(Math.abs(vide.projection.projete - sans.projection.projete) < 1e-6, 'liste vide : le calendrier complet');
  ok(/faute de calendrier d'ouverture renseigné/.test(sans.methodeJours) && /ouverte tous les jours \(paramètre de la station\)/.test(vide.methodeJours) && !/faute de calendrier/.test(vide.methodeJours), 'sans paramètre : « au calendrier » ; liste vide : « ouverte tous les jours »');
  ok(/hors 25 décembre et 1er janvier/.test(avec.methodeJours) && !/faute de calendrier/.test(avec.methodeJours), 'avec paramètre : la méthode nomme les dates');
  const html = E.rendre(E.construireVue(entree({ joursFermes: ['12-25', '01-01'] })));
  ok(/jours d(?:'|&#39;)ouverture de la station, hors 25 décembre et 1er janvier/.test(html), 'le texte de méthode affiché reflète le paramètre');
  ok(/comptés au calendrier faute de calendrier d(?:'|&#39;)ouverture renseigné/.test(E.rendre(E.construireVue(entree()))), 'le texte de méthode affiché dit le calendrier quand rien n\'est renseigné');
  // une valeur invalide du paramètre est écartée, jamais propagée
  ok(Math.abs(carte(entree({ joursFermes: ['02-30', 'zz'] })).projection.projete - sans.projection.projete) < 1e-6, 'dates invalides écartées : calendrier complet');
  ok(/faute de calendrier/.test(carte(entree({ joursFermes: ['02-30', 'zz'] })).methodeJours), 'dates toutes invalides : la méthode dit « au calendrier »');
}

// la migration
const regleMig = (c) => /add column if not exists jours_fermes text\[\]/.test(c) && /station_config_jours_fermes_check/.test(c) && /cardinality\(jours_fermes\) <= 40/.test(c) && /02-\(0\[1-9\]\|\[12\]\[0-9\]\)/.test(c) && !/update public\.station_config/.test(c) && !/insert into/.test(c);
ok(regleMig(MIG), 'migration : colonne, contrainte par mois, aucune valeur écrite');
ok(!/create (or replace )?function/.test(MIG.replace(/--.*$/gm, '')), 'migration : aucune fonction dans le CHECK (un CHECK exige EXECUTE de l\'écrivain)');
const motif = MIG.match(/~ '([^']+)'/)[1];
const re = new RegExp(motif);
['', '12-25', '12-25,01-01', '02-29', '05-31'].forEach((v) => ok(re.test(v), 'contrainte : accepte « ' + v + ' »'));
['02-30', '04-31', '13-01', '00-10', '12-00', '12-25,02-30', '12-25,', '25 décembre', '1-1'].forEach((v) => ok(!re.test(v), 'contrainte : refuse « ' + v + ' »'));
const retour = lire('supabase/retours/20261205140000_retour_station_config_jours_fermes.sql');
ok(/drop column if exists jours_fermes/.test(retour), 'retour arrière : retire la colonne');
const script = lire('outils/valeur-pilote-jours-fermes.sql');
ok(/:site/.test(script) && /:jours/.test(script) && !/vito-sainte-marie|nexus-station-test|'\{12-25/.test(script.replace(/--.*$/gm, '')), 'script pilote : variables, aucun identifiant ni valeur en dur');

// la carte Paramètres
const regleCarte = (p) => /id="cardJoursOuverture"/.test(p) && /id="joEnregistrer"/.test(p) && /from\('station_config'\)\.select\('jours_fermes'\)/.test(p) && /jours_fermes: MO\(\)\.normaliserJoursFermes\(courant\)/.test(p) && /nexus-objectifs-moteur\.js\?v=/.test(p) && /Lecture impossible, réessayez/.test(p) && /Enregistrement impossible/.test(p) && /Non renseigné : la prévision/.test(p) && /Date invalide/.test(p) && /déjà dans la liste/.test(p);
ok(regleCarte(PAGE), 'carte Paramètres : lecture, écriture normalisée, états');
const reglePresentation = (p) => /id="joOuvertureTitre" style="font-size:13px;font-weight:600;"/.test(p) && /border-radius:999px;white-space:nowrap;"><span>/.test(p);
ok(reglePresentation(PAGE), 'puces de date sur une ligne, titre de la carte plus marqué que la phrase d\'aide');
ok(!reglePresentation(PAGE.replace('border-radius:999px;white-space:nowrap;', 'border-radius:999px;')) && !reglePresentation(PAGE.replace('id="joOuvertureTitre" style="font-size:13px;font-weight:600;"', 'id="joOuvertureTitre"')), 'mutants de présentation détectés');
ok(PAGE.indexOf('cardJoursOuverture') > PAGE.indexOf('cardAcademieScolaire'), 'la carte est sous Académie scolaire, dans Calendrier');

(function main() {
  epreuvesMoteur(monterM());
  epreuvesEcran(monterE());
  // mutants
  const mutM = [
    ['29 février refusé', "return j <= new Date(Date.UTC(2024, mo, 0)).getUTCDate();", "return j <= new Date(Date.UTC(2023, mo, 0)).getUTCDate();"],
    ['doublon compté deux fois', "if (jourFermeValide(x) && !vus[x])", "if (jourFermeValide(x))"],
    ['date invalide gardée', "if (jourFermeValide(x) && !vus[x])", "if (!vus[x])"],
    ['aucun jour retiré', "if (!exclus[pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate())]) n++;", "n++;"],
    ['dates en MM-JJ', "(j === 1 ? '1er' : String(j)) + ' ' + NOMS_MOIS[+mmjj.slice(0, 2) - 1]", "mmjj"],
    ['1er sans exposant', "(j === 1 ? '1er' : String(j))", "String(j)"],
  ];
  for (const [nom, a, b] of mutM) {
    assert.ok(SRC_M.includes(a), 'ancre du mutant « ' + nom + ' » introuvable');
    let rouge = false; try { const M = monterM(SRC_M.replace(a, b)); epreuvesMoteur(M); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant moteur « ' + nom + ' » non détecté');
  }
  const mutE = [
    ['la projection ignore le paramètre', "Mo.joursOuvertsEntre(decaler(jourCourant, 1), finAnnee, joursFermes)", "Mo.joursEntre(decaler(jourCourant, 1), finAnnee)"],
    ['méthode figée au calendrier', "const methodeJours = joursFermes.length ?", "const methodeJours = false ?"],
    ['paramètre non normalisé', "const joursFermes = Mo.normaliserJoursFermes(entree.joursFermes);", "const joursFermes = entree.joursFermes || [];"],
  ];
  for (const [nom, a, b] of mutE) {
    assert.ok(SRC_E.includes(a), 'ancre du mutant « ' + nom + ' » introuvable');
    let rouge = false; try { epreuvesEcran(monterE(null, SRC_E.replace(a, b))); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant écran « ' + nom + ' » non détecté');
  }
  const mutMig = [['contrainte sans mois', "(0[469]|11)-(0[1-9]|[12][0-9]|30)|", ""], ['février à 31', "02-(0[1-9]|[12][0-9])", "02-(0[1-9]|[12][0-9]|3[01])"]];
  for (const [nom, a, b] of mutMig) {
    assert.ok(MIG.includes(a), 'ancre migration « ' + nom + ' »');
    const re2 = new RegExp(MIG.split(a).join(b).match(/~ '([^']+)'/)[1]);
    let rouge = false; try { ['02-30', '04-31', '04-15', '02-29'].forEach((v) => { const attendu = !['02-30', '04-31'].includes(v); assert.strictEqual(re2.test(v), attendu); }); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant migration « ' + nom + ' » non détecté');
  }
  const mutP = [
    ['écriture non normalisée', "jours_fermes: MO().normaliserJoursFermes(courant)", "jours_fermes: courant"],
    ['erreur de lecture muette', "Lecture impossible, réessayez", "ok"],
    ['état non renseigné perdu', "Non renseigné : la prévision", "Rien"],
  ];
  for (const [nom, a, b] of mutP) {
    assert.ok(PAGE.includes(a), 'ancre page « ' + nom + ' »');
    assert.ok(!regleCarte(PAGE.replace(a, b)), 'mutant page « ' + nom + ' » non détecté');
  }
  console.log('OK — jours d\'ouverture : ' + n + ' vérifications, ' + (mutM.length + mutE.length + mutMig.length + mutP.length) + ' mutants détectés');
})();
