// Brief v4 lot E, étape 4 : bloc « Objectifs et potentiel » du Brief. Consomme sans recalculer ; trois notions séparées ; mutants.
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
function charger(src, g) { g = g || {}; new Function('g', src.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(g);'))(g); return g; }
const SRC_B = lire('nexus-brief-objectifs.js');
function monter(src) { let g = charger(lire('nexus-objectifs-moteur.js')); g = charger(lire('nexus-objectifs-ecran.js'), g); return charger(src || SRC_B, g).NexusBriefObjectifs; }
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const E = (() => { let g = charger(lire('nexus-objectifs-moteur.js')); return charger(lire('nexus-objectifs-ecran.js'), g).NexusObjectifsEcran; })();
const jours = (d, nb, v) => { const o = []; const x = new Date(d + 'T00:00:00Z'); for (let i = 0; i < nb; i++) { o.push({ date: x.toISOString().slice(0, 10), valeur: v }); x.setUTCDate(x.getUTCDate() + 1); } return o; };
const cat = ['CARB-VOL-TOT', 'COM-CA', 'MAR-BRUTE', 'FDJ-VOLUME'].map((id) => ({ indicateur_id: id, classe: id === 'MAR-BRUTE' ? 'a_fiabiliser' : 'disponible' }));
const off = (id, c) => ({ id: 'o' + id, indicateur_id: id, horizon: 'annee', periode_debut: '2026-01-01', statut: 'officiel', origine: 'gerant', cible: c });
const vue = (droits, objectifs) => E.construireVue({ catalogue: cat, objectifs: objectifs || [off('CARB-VOL-TOT', 420000), off('MAR-BRUTE', 20000)], droits, series: { litres: jours('2025-01-01', 577, 1000), boutique: [], fdj: [] }, aujourdhui: '2026-08-01' });
const margePlus = { nbEcarts: 3, gainPotentiel: 999, ecartsLignes: [{ article: 'A', gainPotentiel: 100 }, { article: 'A', gainPotentiel: 100 }, { article: 'B', gainPotentiel: 50 }] };

function epreuves(B) {
  const tous = { lire: true, proposer: true, valider: true };
  const h = B.rendre(vue(tous), margePlus);
  ok(/data-objectif="CARB-VOL-TOT"/.test(h) && /trajectoire de la saison/.test(h), 'objectif et situation issus du moteur');
  ok(/data-notion="prevision"/.test(h) && /data-notion="potentiel"/.test(h) && /data-notion="objectif"/.test(h), 'trois notions séparées');
  ok(/Potentiel estimé : <span class="obj-chiffre">150/.test(h), 'potentiel : article vu deux fois compté une fois (150, pas 250 ni 999)');
  ok(/pas un gain/.test(h) && /gain réalisé n'est pas mesuré ici/.test(h), 'potentiel estimé distinct du gain réalisé');
  ok(/À fiabiliser/.test(h) && /data-objectif="MAR-BRUTE"/.test(h) && /Non mesuré/.test(h), 'marge brute : à fiabiliser, réalisé non branché');
  ok(/NEXUS-Objectifs-Station-v1\.html/.test(h), 'lien vers la page des objectifs');
  ok(!/Total|somme des grandeurs/i.test(h), 'aucune addition de grandeurs');
  const sd = B.rendre(vue({ lire: false, proposer: false, valider: false }), margePlus);
  ok(!/data-objectif|Objectif et prévision|obj-liste/.test(sd) && /data-notion="potentiel"/.test(sd), 'sans droit de lecture : aucune trace des objectifs');
  ok(/Aucun objectif officiel posé/.test(B.rendre(vue(tous, []), margePlus)) && /Poser un objectif/.test(B.rendre(vue(tous, []), margePlus)), 'aucun objectif : dit, avec lien si droit de proposer');
  ok(!/Poser un objectif/.test(B.rendre(vue({ lire: true, proposer: false, valider: false }, []), margePlus)), 'manager : pas de lien pour poser');
  ok(/Aucun écart de marge identifié sur la période analysée/.test(B.rendre(vue(tous), { ecartsLignes: [] })) && !/0\u00a0€ de marge sur 0/.test(B.rendre(vue(tous), { ecartsLignes: [] })), 'zéro article : phrase de gérant, pas « 0 € sur 0 article »');
  ok(/Voir les objectifs de la station/.test(B.rendre(vue({ lire: true, proposer: false, valider: false }, []), margePlus)) && /Voir les objectifs de la station/.test(h), 'lien vers la page pour tout lecteur habilité, avec ou sans objectif');
  ok(!/Voir les objectifs de la station/.test(sd), 'sans droit de lecture : aucun lien');
  ok(/Potentiel non mesuré/.test(B.rendre(vue(tous), null)), 'lecture des écarts absente : non mesuré, pas zéro');
  ok(B.potentielDepuisMarge({ ecartsLignes: [] }).estime === 0 && B.potentielDepuisMarge({ ecartsLignes: [] }).etat === 'ok', 'aucun écart : zéro réel, distinct de non mesuré');
  return n;
}
epreuves(monter());
const SRC = SRC_B;
[
  ['double compte', "M.potentiel(gains, ['marge_plus'])", "{ par_nature: [{ nature: 'marge_eur', estime: gains.reduce((s, g) => s + g.montant, 0), realise: 0, lignes: gains }] }"],
  ['gain annoncé réalisé', " Une hypothèse à vérifier, pas un gain : le gain réalisé n\\'est pas mesuré ici.", ""],
  ['objectifs sans droit', 'if (vue && vue.droits && vue.droits.lire) {', 'if (vue) {'],
  ['non mesuré lu zéro', "if (!margePlus) return { etat: 'non_mesure' };", ''],
  ['zéro article : phrase technique', "pot.articles === 0 ? '<p class=\"obj-vide\" data-notion=\"potentiel\">Aucun écart", "false ? '<p class=\"obj-vide\" data-notion=\"potentiel\">Aucun écart"],
  ['lien absent si aucun objectif', "'</p>' +\n          '<p class=\"obj-note\"><a href=\"' + PAGE + '\">Voir les objectifs de la station</a></p>';", "'</p>';"],
  ['notions fondues', 'data-notion="prevision"', 'data-x="prevision"'],
].forEach(([nom, a, b]) => {
  assert.ok(SRC.includes(a), 'ancre « ' + nom + ' »');
  let rouge = false; try { epreuves(monter(SRC.replace(a, b))); } catch (e) { rouge = true; }
  assert.ok(rouge, 'mutant « ' + nom + ' » non détecté');
});
// câblage Brief : section, chargeur, scripts, une lecture de la marge consommée, jamais recalculée
const brief = lire('NEXUS-Brief-v1.html');
ok(/renderObjectifsPotentiel\(\)/.test(brief) && /chargerObjectifsPotentiel\(\);/.test(brief), 'Brief : section et chargeur');
ok(['nexus-objectifs-moteur.js', 'nexus-objectifs-ecran.js', 'nexus-brief-objectifs.js'].every((s) => brief.includes(s)), 'Brief : scripts chargés');
ok(/MARGE_PLUS_BRIEF = margePlusResultat/.test(brief) && !/ecartsMargeDeLaPeriode/.test(lire('nexus-brief-objectifs.js')), 'le bloc consomme le résultat de Marge+, ne rappelle pas le moteur');
ok(/\.obj-bloc a\{color:var\(--cyan\)/.test(brief) && /\.obj-bloc a:focus-visible/.test(brief), 'liens du bloc : jeton de la charte (Jour et Nuit) et focus visible');
ok(/ecartsLignes: ecarts\.map/.test(lire('nexus-brief-donnees.js')), 'Marge+ rend ses lignes par article');
ok(!/—/.test(lire('nexus-brief-objectifs.js').replace(/^\/\/.*$/gm, '')), 'aucun tiret long affiché');
console.log('OK — bloc Brief : ' + n + ' vérifications, 7 mutants détectés\n' + n + '/' + n);

// Étape 5 : « Sert l'objectif » sur les priorités
(() => {
  const B = monter();
  const avecObj = vue({ lire: true, proposer: false, valider: false }, [off('MAR-BRUTE', 20000), off('FDJ-VOLUME', 5000)]);
  const sansObj = vue({ lire: true, proposer: false, valider: false }, [off('CARB-VOL-TOT', 420000)]);
  const sansDroit = vue({ lire: false, proposer: false, valider: false }, [off('MAR-BRUTE', 20000)]);
  const t = (c, m) => { assert.ok(c, m); n++; };
  t(/Sert l'objectif : Marge brute boutique/.test(B.puceObjectifServi('marge', avecObj)), 'priorité Marge+ : sert l\'objectif de marge brute');
  t(/Sert l'objectif : CA FDJ/.test(B.puceObjectifServi('fdj', avecObj)) && /CA FDJ/.test(B.puceObjectifServi('coach', avecObj)), 'priorités FDJ et Coach FDJ : CA FDJ');
  t(/Sans objectif lié/.test(B.puceObjectifServi('marge', sansObj)), 'des objectifs existent mais pas celui de la marge : « Sans objectif lié »');
  t(B.puceObjectifServi('marge', vue({ lire: true, proposer: false, valider: false }, [])) === '', 'aucun objectif officiel du tout : rien');
  t(B.puceObjectifServi('marge', sansDroit) === '', 'sans droit de lecture : rien');
  ['caisse', 'stock', 'rappel', 'commande_carburant', 'produits', 'tempo', 'advisor', undefined, '', '__proto__', 'constructor'].forEach((m) => t(/Sans objectif lié/.test(B.puceObjectifServi(m, avecObj)) && !/Sert l'objectif/.test(B.puceObjectifServi(m, avecObj)), 'aucun lien deviné pour le moteur « ' + m + ' » : sans objectif lié'));
  t(B.puceObjectifServi('marge', null) === '', 'vue absente : rien');
  const SRC2 = SRC_B;
  [['lien deviné pour la caisse', "{ marge: 'MAR-BRUTE',", "{ caisse: 'MAR-BRUTE', marge: 'MAR-BRUTE',"],
   ['sans droit de lecture (puce)', 'if (!vue || !vue.droits || !vue.droits.lire || !vue.cartes', 'if (!vue || !vue.cartes'],
   ['sans objectif officiel', 'return c && c.cible != null ? {', 'return c ? {'],
   ['« sans objectif lié » même sans aucun objectif', "|| !vue.cartes.some((c) => c.cible != null)) return '';", ") return '';"],
   ['« sans objectif lié » absent', "      : '<span class=\"decision-chip obj-aucun\" data-objectif-servi=\"aucun\">Sans objectif lié</span>';", "      : '';"]].forEach(([nom, a, b]) => {
    assert.ok(SRC2.includes(a), 'ancre ' + nom);
    let rouge = false;
    try { const Bm = monter(SRC2.replace(a, b)); const x = (c) => { if (!c) throw new Error('rouge'); }; const lie = (v) => /Sert l'objectif/.test(v);
      x(!lie(Bm.puceObjectifServi('marge', sansObj))); x(Bm.puceObjectifServi('marge', sansDroit) === ''); x(!lie(Bm.puceObjectifServi('caisse', avecObj))); x(/Marge brute/.test(Bm.puceObjectifServi('marge', avecObj)));
      x(Bm.puceObjectifServi('caisse', vue({ lire: true, proposer: false, valider: false }, [])) === ''); x(/Sans objectif lié/.test(Bm.puceObjectifServi('caisse', avecObj)));
    } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant « ' + nom + ' » non détecté'); n++;
  });
  const brief = lire('NEXUS-Brief-v1.html');
  t(/data-moteur="\$\{p\.moteur \|\| ''\}"/.test(brief) && /annoterObjectifServi\(d\.vue\)/.test(brief), 'Brief : cartes marquées par moteur, annotation après lecture');
  console.log('OK — étape 5 « sert l\'objectif » : vérifications et 5 mutants détectés ; total ' + n);
})();
