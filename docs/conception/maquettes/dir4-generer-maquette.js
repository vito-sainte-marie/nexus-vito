'use strict';
// DIR-4 (version 4) : générateur de la maquette « Prochaine commande ».
// Usage : node docs/conception/maquettes/dir4-generer-maquette.js   (écrit dir4-prochaine-commande-2026-12-29.html à côté de ce fichier)
//
// Règle (leçon de #766) : les chiffres et les dates du second calcul sortent du VRAI moteur de commande
// (nexus-carburant-commande-moteur.js), appelé deux fois avec les mêmes entrées fictives, sauf le volume de la commande en cours :
// 8 000 L pour le calcul principal, 0 pour le second calcul (evaluationSansCommande). Le générateur échoue si le moteur ne rend pas
// les valeurs attendues par les exemples. Aucune lecture de base, aucun réseau, aucune horloge (dates fictives fixes).
const fs = require('fs'), path = require('path'), vm = require('vm');
const RACINE = path.join(__dirname, '..', '..', '..');
const sb = { console }; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(RACINE, 'nexus-carburant-commande-moteur.js'), 'utf8'), sb);
const M = sb.NexusCarburantCommandeMoteur;

// ---------- calcul réel, deux fois ----------
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
const FERIES = ['2027-01-01'];
function evaluer({ stock, conso, volumeCommandeL, maintenantISO, heure }) {
  const hist = [];
  for (let i = 1; i <= 60; i++) { const d = new Date(Date.parse(maintenantISO + 'T00:00:00Z') - i * 86400000); hist.push({ date: d.toISOString().slice(0, 10), ventes: { go: null, sp95: conso, gnr: null } }); }
  const ev = M.evaluerCarburant({ carburant: 'sp95', maintenantISO, heureMaintenantHHMM: heure, config: CONFIG, joursFeriesISO: FERIES, stockActuelL: stock, limiteRemplissageL: 40000, consommationMoyenneJour: conso, historiqueParJour: hist, commandeEnCoursVolumeL: volumeCommandeL, stockFiable: true });
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: false });
  return { etat: ev.etat, dateEffective: ev.scenarioMaintenant.dateEffective, joursAvantBesoin: ev.joursAvantBesoin, volumeL: g.commandeRecommandee ? g.commandeRecommandee.volumes.sp95 : null };
}
const COMPTEE = 8000; // commande en cours, livraison du 1er janvier, fournisseur n'a pas confirmé
function deuxCalculs(entree) { return { avec: evaluer({ ...entree, volumeCommandeL: COMPTEE }), sans: evaluer({ ...entree, volumeCommandeL: 0 }) }; }
// Exemple A : l'échéance du second calcul est plus tôt (le principal ne demande rien aujourd'hui).
const A_ENTREE = { stock: 7000, conso: 1750, maintenantISO: '2026-12-30', heure: '08:00' };
// Exemple B : même échéance, volumes différents.
const B_ENTREE = { stock: 11000, conso: 3500, maintenantISO: '2026-12-29', heure: '08:00' };
const A = deuxCalculs(A_ENTREE), B = deuxCalculs(B_ENTREE);
function exiger(cond, msg) { if (!cond) { console.error('Le moteur ne rend pas ce que la maquette affirme : ' + msg); process.exit(1); } }
exiger(A.avec.volumeL === null && A.avec.etat === 'confortable' && A.avec.joursAvantBesoin === 5, 'exemple A, calcul principal : aucun volume, commande probable dans 5 jours');
exiger(A.sans.volumeL === 5000 && A.sans.etat === 'moment_ideal' && A.sans.dateEffective === '2026-12-30', 'exemple A, sans la commande : 5 000 L le 30/12');
exiger(B.avec.volumeL === 5000 && B.sans.volumeL === 13000 && B.avec.dateEffective === B.sans.dateEffective && B.avec.dateEffective === '2026-12-29', 'exemple B : 5 000 L contre 13 000 L, même échéance le 29/12');

// ---------- mise en forme ----------
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const dateLongue = iso => { const d = new Date(iso + 'T12:00:00Z'); const j = d.getUTCDate(); return (j === 1 ? '1er' : j) + ' ' + MOIS[d.getUTCMonth()]; };
const dateAvecJour = iso => JOURS[new Date(iso + 'T12:00:00Z').getUTCDay()] + ' ' + dateLongue(iso);
const HEURE = CONFIG.cutoff_heure.replace(/^0/, '').replace(/:00$/, ' h').replace(':', ' h ');
const litres = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' L';
const E = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Règle d'ordre et de formulation des deux cas (proposée à la fiche, section 4.8).
function deuxCas(c, entree) {
  const date = d => dateAvecJour(d) + ' avant ' + HEURE;
  const confirmee = c.avec.volumeL != null
    ? { cle: 'confirmee', texte: 'Si la livraison est confirmée : commander ' + litres(c.avec.volumeL) + ' ' + date(c.avec.dateEffective) + '.', echeance: c.avec.dateEffective }
    : { cle: 'confirmee', texte: 'Si la livraison est confirmée : rien à commander aujourd\'hui, première commande probable ' + dateAvecJour(M.ajouterJoursISO(entree.maintenantISO, c.avec.joursAvantBesoin)) + ' avant ' + HEURE + '.', echeance: M.ajouterJoursISO(entree.maintenantISO, c.avec.joursAvantBesoin) };
  const sans = { cle: 'sans', texte: 'Sans cette livraison : commander ' + litres(c.sans.volumeL) + ' ' + date(c.sans.dateEffective) + '.', echeance: c.sans.dateEffective };
  // L'échéance la plus proche passe en premier ; à égalité, la livraison confirmée garde la première place.
  const lignes = sans.echeance < confirmee.echeance ? [sans, confirmee] : [confirmee, sans];
  const premierEstSans = lignes[0].cle === 'sans';
  return { lignes, premierEstSans, memeEcheance: sans.echeance === confirmee.echeance };
}

function carteCourte(titre, c, entree, estMobile) {
  const cas = deuxCas(c, entree);
  const l = cas.lignes.map((x, i) => `<div class="cas${i === 0 ? ' premier' : ''}"><span class="rep">${x.cle === 'sans' ? 'Cas B' : 'Cas A'}</span><span class="tx${x.cle === 'sans' && cas.premierEstSans && i === 0 ? ' fort' : ''}">${E(x.texte)}</span></div>`);
  const consigne = cas.premierEstSans && !cas.memeEcheance ? 'À faire en premier : l\'échéance du cas B tombe avant celle du cas A.' : null;
  return `<div class="carte"><div class="tete"><span class="titre">Prochaine commande</span><span class="badge">À confirmer</span></div>
<div class="bloc"><div class="bt">SP95 · Livraison du 1er janvier à confirmer</div>
<div class="l">Le calcul inclut les ${E(litres(COMPTEE))} déjà commandés.</div>
${consigne ? `<div class="l warn">${E(consigne)}</div>` : ''}
<div class="alt"><div class="altt">Deux cas, une seule commande à passer</div>${l.join('<div class="ou">ou</div>')}
<div class="l mid">Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s'applique.</div></div></div>
<button class="btn" aria-expanded="false">Voir les calculs</button>
</div>`;
}
function calculs() {
  return `<div class="carte calculs"><div class="tete"><span class="titre">Voir les calculs</span><span class="badge ok">ouvert</span></div>
<div class="bloc"><div class="bt">Commandes en cours</div>
<div class="l">SP95 8 000 L · livraison prévue vendredi 1er janvier · commande passée hors NEXUS</div>
<div class="l warn">Confirmation fournisseur à vérifier</div><div class="l">Comptée dans le calcul</div>
<div class="l sep">SP95 3 000 L · livraison prévue mercredi 30 décembre · commande validée dans NEXUS</div>
<div class="l mid">Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant.</div></div>
<div class="bloc"><div class="bt">Jaugeage</div><div class="l">Jaugeage GO mesuré le 28/12 à 05:52, corrigé le 28/12 à 09:10 : 18 400 L</div>
<div class="l mid">Historique des corrections : 1 correction (motif conservé dans la version du relevé).</div></div>
<div class="bloc"><div class="bt">Marge en jours</div><div class="l">GO : 6,4 j</div><div class="l">SP95 : marge confortable (calculée, plus de 30 jours)</div><div class="l mid">SP98 : Marge non calculable</div><div class="l mid">GNR : marge non affichée, calcul suspendu.</div></div></div>`;
}
function jeu(classeTheme, classeLargeur, estMobile) {
  const a = `<div class="ex">Exemple A : mercredi 30 décembre, 08 h. Le calcul principal ne demande rien aujourd'hui, le second calcul demande une commande.</div>` + carteCourte('A', A, A_ENTREE, estMobile);
  const b = `<div class="ex">Exemple B : mardi 29 décembre, 08 h. Même échéance, volumes différents.</div>` + carteCourte('B', B, B_ENTREE, estMobile);
  const corps = estMobile ? `<div class="col">${a}${b}${calculs()}</div>` : `<div class="deux"><div class="col">${a}${b}</div><div class="col">${calculs()}</div></div>`;
  return `<div class="${classeLargeur}"><div class="cadre ${classeTheme}">${corps}</div></div>`;
}

const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Maquette DIR-4 v4, carte Prochaine commande (valeurs fictives, Station A)</title><style>
body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#222;color:#eee}
h1{font-size:16px} .rang{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin-bottom:16px}
.cadre{--t-bg:#0b1220;--t-panel:#121c2e;--t-raised:#1a2740;--t-line:#2b3a57;--t-text:#e8eef9;--t-mid:#a9b6cf;--t-cyan:#5cd6ff;--t-green:#4ade80;--t-amber:#fbbf24;background:var(--t-bg);color:var(--t-text);padding:12px;box-sizing:border-box}
.cadre.jour{--t-bg:#f4f6fa;--t-panel:#fff;--t-raised:#eef2f8;--t-line:#c5cfe0;--t-text:#14213a;--t-mid:#45536e;--t-cyan:#0a5f80;--t-green:#0b6b32;--t-amber:#8a5a00}
.m390{width:390px} .m1280{width:1280px}
.col{display:flex;flex-direction:column;gap:10px;min-width:0} .deux{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.carte{background:var(--t-panel);border:1px solid var(--t-line);border-radius:10px;padding:12px}
.tete{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px}
.titre{font-weight:700} .badge{color:var(--t-amber);border:1px solid var(--t-amber);border-radius:12px;padding:2px 8px;font-size:12px} .badge.ok{color:var(--t-green);border-color:var(--t-green)}
.bloc{background:var(--t-raised);border-radius:8px;padding:8px 10px;margin-bottom:8px}
.bt{font-weight:600;margin-bottom:4px} .l{font-size:13px;margin:2px 0} .warn{color:var(--t-amber)} .fort{font-weight:700} .mid{color:var(--t-mid)} .sep{margin-top:8px;font-weight:600}
.ex{font-size:12px;color:var(--t-mid);margin:2px 2px 0}
.alt{margin-top:8px;border-left:3px solid var(--t-cyan);padding-left:8px}.altt{font-size:12px;font-weight:700;color:var(--t-cyan);margin-bottom:4px;text-transform:uppercase;letter-spacing:.03em}
.cas{display:flex;gap:8px;align-items:baseline;font-size:13px;margin:2px 0}.cas .rep{flex:none;min-width:42px;font-size:11px;font-weight:700;color:var(--t-cyan);border:1px solid var(--t-cyan);border-radius:8px;padding:0 6px;text-align:center}
.ou{font-size:11px;color:var(--t-mid);text-align:center;margin:1px 0;text-transform:uppercase;letter-spacing:.08em}
.btn{min-height:44px;padding:0 14px;border:1px solid var(--t-line);background:transparent;color:var(--t-cyan);border-radius:8px;font-size:13px;width:100%}
</style></head><body><h1>DIR-4 v4 : carte Prochaine commande, carte courte et deux cas (maquette, valeurs fictives). Chiffres et dates du second calcul : sortie du vrai moteur de commande.</h1>
<div class="rang">${jeu('nuit', 'm390', true)}${jeu('jour', 'm390', true)}</div>
<div class="rang">${jeu('nuit', 'm1280', false)}</div>
<div class="rang">${jeu('jour', 'm1280', false)}</div>
</body></html>`;
const sortie = path.join(__dirname, 'dir4-prochaine-commande-2026-12-29.html');
fs.writeFileSync(sortie, html);
if (/[\u2014\u2013\u00a0\u202f]/.test(html)) { console.error('Le fichier contient un tiret cadratin, demi-cadratin ou une espace insécable.'); process.exit(1); }
console.log('écrit : ' + sortie);
console.log('A principal', JSON.stringify(A.avec), 'sans', JSON.stringify(A.sans));
console.log('B principal', JSON.stringify(B.avec), 'sans', JSON.stringify(B.sans));
console.log(deuxCas(A, A_ENTREE).lignes.map(x => x.texte).join('\n'));
console.log(deuxCas(B, B_ENTREE).lignes.map(x => x.texte).join('\n'));
