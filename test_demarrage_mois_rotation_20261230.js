// Épreuve — carte « Démarrage du nouveau mois » : elle reprend l'éligibilité, la
// consommation et le plafond de surstock du MOTEUR PRINCIPAL (un seul calcul, une
// seule voix). Lot DEMARRAGE-MOIS-ROTATION. Données FICTIVES, aucune base.
// Un mutant par règle (12.10) : chacun doit faire échouer au moins une scène.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');

const SRC = fs.readFileSync(path.join(__dirname, 'nexus-carburant-demarrage-mois-v1.js'), 'utf8');
function charger(fichier) { return fs.readFileSync(path.join(__dirname, fichier), 'utf8'); }

function monter(source) {
  const sb = { console, location: { pathname: '/autre-page.html' } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(charger('nexus-carburant-moteur.js'), sb);
  vm.runInContext(charger('nexus-carburant-commande-moteur.js'), sb);
  vm.runInContext(source, sb);
  return { M: sb.NexusCarburantCommandeMoteur, C: sb.NexusDemarrageMoisCarte };
}

const CONFIG = {
  cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5],
  maximum_camion_litres: 36000, minimum_camion_litres: 3000,
  stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1,
};
// 31 août 2026 (lundi) : la prochaine livraison tombe le 1er septembre, mois suivant.
const ctxDe = (parCarburant, extra) => ({ ok: true, dateISO: '2026-08-31', heureMaintenantHHMM: '09:00', config: CONFIG, parCarburant, ...(extra || {}) });
const fuel = (o) => ({ etat: 'confortable', ...o });

function scenes(source) {
  const { M, C } = monter(source);
  const echecs = [];
  const scene = (nom, f) => { try { f(); } catch (e) { echecs.push(nom + ' : ' + e.message.split('\n')[0]); } };

  // Forme de la situation réelle : GNR à peine vendu, cuve pleine de milliers de litres ;
  // GO et SP95 ont une commande déjà engagée qui remplit leur place.
  scene('S1 GNR peu vendu + GO/SP95 pleins par l\'engagé : aucune carte', () => {
    const ctx = ctxDe({
      gnr: fuel({ consommationMoyenneJour: 1.4, jaugeageOuvertureL: 6000, limiteRemplissageL: 9000 }),
      go: fuel({ consommationMoyenneJour: 3000, jaugeageOuvertureL: 5000, limiteRemplissageL: 20000 }),
      sp95: fuel({ consommationMoyenneJour: 2500, jaugeageOuvertureL: 4000, limiteRemplissageL: 20000 }),
    });
    const engages = [{ livraison_prevue_le: '2026-09-01', carburants: { go: { volumeL: 15000 }, sp95: { volumeL: 16000 } } }];
    assert.strictEqual(C.construireSuggestion(ctx, engages, []), null);
  });

  scene('S2 forte rotation avec de la place : volume = plafond du moteur', () => {
    const ev = fuel({ consommationMoyenneJour: 800, jaugeageOuvertureL: 5000, limiteRemplissageL: 30000 });
    const sug = C.construireSuggestion(ctxDe({ sp95: ev }), [], []);
    assert.ok(sug, 'une carte attendue');
    // Plafond du moteur : appel direct de sa complétion, mêmes entrées conservatrices.
    const r = M.optimiserCommandeMultiCarburant({
      parCarburant: { sp95: { etat: 'moment_ideal', besoinMinimumSecuriteL: 0, joursAvantBesoin: 0, consommationMoyenneJour: 800, stockPrevuLivraisonL: 5000 } },
      minimumCamionL: 0, maximumCamionL: 36000, capacitesDisponiblesL: { sp95: 25000 }, viserCamionComplet: true,
    });
    assert.strictEqual(r.volumesRetenus.sp95, 11000, 'prémisse : le moteur plafonne à 20 j de vente moins le stock');
    assert.strictEqual(sug.volumes.sp95, r.volumesRetenus.sp95);
    assert.ok(sug.volumes.sp95 < 25000, 'sous la place physique');
  });

  scene('S3 carburant non calculable pour le moteur : jamais proposé', () => {
    const ctx = ctxDe({ gnr: fuel({ etat: 'non_calculable', consommationMoyenneJour: 500, jaugeageOuvertureL: 100, limiteRemplissageL: 9000 }) });
    assert.strictEqual(C.construireSuggestion(ctx, [], []), null);
  });

  scene('S4 camion complet : plafonné au maximum du camion', () => {
    const ctx = ctxDe({
      sp95: fuel({ consommationMoyenneJour: 3000, jaugeageOuvertureL: 2000, limiteRemplissageL: 40000 }),
      go: fuel({ consommationMoyenneJour: 2000, jaugeageOuvertureL: 1000, limiteRemplissageL: 30000 }),
    });
    const sug = C.construireSuggestion(ctx, [], []);
    assert.ok(sug && sug.complet && sug.total === 36000 && sug.volumes.sp95 === 36000 && !sug.volumes.go);
  });

  scene('S5 l\'engagé réduit la place (capacité conservatrice)', () => {
    const ctx = ctxDe({ sp95: fuel({ consommationMoyenneJour: 3000, jaugeageOuvertureL: 2000, limiteRemplissageL: 20000 }) });
    const engages = [{ livraison_prevue_le: '2026-09-01', carburants: { sp95: { volumeL: 10000 } } }];
    const sug = C.construireSuggestion(ctx, engages, []);
    assert.ok(sug && sug.volumes.sp95 === 8000 && sug.deja.sp95 === 10000);
  });

  scene('S6 livraison dans le même mois : pas de carte', () => {
    const ctx = ctxDe({ sp95: fuel({ consommationMoyenneJour: 3000, jaugeageOuvertureL: 2000, limiteRemplissageL: 20000 }) }, { dateISO: '2026-08-12' });
    assert.strictEqual(C.construireSuggestion(ctx, [], []), null);
  });

  scene('S7 contexte non ok : pas de carte', () => {
    assert.strictEqual(C.construireSuggestion({ ok: false }, [], []), null);
  });

  scene('S8 sous le minimum du camion : pas de carte', () => {
    const ctx = ctxDe({ sp95: fuel({ consommationMoyenneJour: 3000, jaugeageOuvertureL: 18000, limiteRemplissageL: 20000 }) });
    assert.strictEqual(C.construireSuggestion(ctx, [], []), null);
  });

  scene('S9 consommation nulle : pas de carte', () => {
    const ctx = ctxDe({ gnr: fuel({ consommationMoyenneJour: 0, jaugeageOuvertureL: 100, limiteRemplissageL: 9000 }) });
    assert.strictEqual(C.construireSuggestion(ctx, [], []), null);
  });
  return echecs;
}

// 1) Le vrai fichier passe toutes les scènes.
const reel = scenes(SRC);
assert.deepStrictEqual(reel, [], 'scènes rouges sur le code réel :\n' + reel.join('\n'));
console.log('OK — 9 scènes sur le code réel');

// 2) Mutants : chacun doit rougir.
function muter(nom, de, vers) {
  assert.ok(SRC.includes(de), 'ancre de mutant introuvable : ' + nom);
  const e = scenes(SRC.replace(de, vers));
  assert.ok(e.length > 0, 'MUTANT SURVIVANT : ' + nom);
  console.log('OK — mutant « ' + nom + ' » rougit (' + e.length + ' scène(s))');
}
const ETAT = "if(!ev || ev.etat==='non_calculable') continue;";
const VOL = 'const volume=Math.floor(Math.min(placeArrondie,accepte)/PAS)*PAS;';
muter('filtre > 0 seul (ni état ni plafond du moteur)', ETAT, 'if(!ev) continue;');
{
  const e = scenes(SRC.replace(ETAT, 'if(!ev) continue;').replace(VOL, 'const volume=placeArrondie;'));
  assert.ok(e.length > 0, 'MUTANT SURVIVANT : filtre > 0 seul complet');
  console.log('OK — mutant « filtre > 0 seul + place brute » rougit (' + e.length + ' scène(s))');
}
muter('plafond du moteur ignoré (place brute)', VOL, 'const volume=placeArrondie;');
muter('état non calculable ignoré', ETAT, 'if(!ev) continue;');
muter('plafond du moteur plus généreux (stock nul)', 'stockPrevuLivraisonL:stockConservateur', 'stockPrevuLivraisonL:0');
console.log('Épreuve démarrage du mois : OK');
