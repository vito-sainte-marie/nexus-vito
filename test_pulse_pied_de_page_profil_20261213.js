// Recette du 13/12/2026 : la ligne technique (« NEXUS production · commit … · génération … · construit le … »)
// restait visible au bas de Pulse en gestion. Cause : nexus-build.js la révèle par un style EN LIGNE
// (display:block) ; la règle CSS de Pulse (display:none) était sans !important, donc battue par le style en ligne.
// Correction : la règle est !important, et la ligne du profil porte maintenant l'identité complète.
'use strict';
const fs = require('fs');
const assert = require('assert');
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; console.log('ok  ' + m); }
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8');
const BUILD = fs.readFileSync('nexus-build.js', 'utf8');
const REGLE = /body\.pulse-gestion \.nexus-build-estampille\{display:none !important;\}/;

ok(REGLE.test(APP), 'la règle de Pulse en gestion masque l\'estampille avec !important (le style en ligne de nexus-build.js ne l\'emporte plus)');
ok(!/body\.pulse-gestion \.nexus-build-estampille\{display:none;\}/.test(APP), 'plus de règle sans !important (celle qui perdait contre le style en ligne)');

// Le défaut d'origine, prouvé : nexus-build.js ou la version générée révèle l'estampille par un style en ligne.
const GENERE = fs.existsSync('outils/poser-build-id.js') ? fs.readFileSync('outils/poser-build-id.js', 'utf8') : BUILD;
ok(/technique\.style\.display = pilote \? 'block' : 'none'/.test(GENERE), 'le style en ligne display:block existe bien dans la génération (c\'est lui que la règle doit battre)');

// Ligne du profil : identité complète, mêmes champs que l'ancienne ligne du pied de page.
const m = /function majBandeauTechnique\(\) \{[\s\S]*?\n  \}\n/.exec(APP);
ok(!!m, 'la fonction du panneau technique du profil est trouvée');
const F = m[0];
['nb.environnement', 'nb.commitCourt', "'Génération : ' + nb.id", "'Construit le : ' + nb.construitLe", 'générations mélangées', "'Commit : ' + (nb.commit"].forEach(t => ok(F.includes(t), 'la ligne du profil porte ' + t));

// Exécution : la ligne produite égale le texte de l'ancienne estampille.
function rendre(nb) {
  const li = [];
  const window = { NEXUS_BUILD: nb };
  const PULSE_TECH = { recalcul: null, dates: [] };
  const document = { getElementById: () => ({ set innerHTML(v) { this.v = v; }, get innerHTML() { return this.v; } }) };
  const NexusDateDonnees = { formater: d => d };
  const f = new Function('window', 'PULSE_TECH', 'document', 'NexusDateDonnees', F + '; majBandeauTechnique(); return document.getElementById("x");');
  let sortie = '';
  const doc = { getElementById: () => ({ set innerHTML(v) { sortie += v; } }) };
  new Function('window', 'PULSE_TECH', 'document', 'NexusDateDonnees', F + '; majBandeauTechnique();')(window, PULSE_TECH, doc, NexusDateDonnees);
  return sortie;
}
const h = rendre({ environnement: 'production', commit: 'abcdef0123456789', commitCourt: 'abcdef0', id: '3fa91c0b', construitLe: '2026-12-13T09:00:00Z', coherent: true });
ok(['Version NEXUS : abcdef0', 'Environnement : production', 'Commit : abcdef0123456789', 'Génération : 3fa91c0b', 'Construit le : 2026-12-13T09:00:00Z'].every(t => h.includes(t)), 'le profil porte la version et les références complètes (commit complet, génération, date de construction)');
ok(!h.includes('mélangées'), 'générations cohérentes : pas d\'avertissement');
ok(rendre({ environnement: 'production', commitCourt: 'abcdef0', id: 'x', coherent: false }).includes('Attention : générations mélangées'), 'générations mélangées : avertissement conservé, écrit en toutes lettres (aucun emoji d\'état)');
ok(rendre({ id: '20260904-0104', commit: 'b2190e5' }).includes('Version NEXUS : b2190e5') && rendre({ id: '20260904-0104', commit: 'b2190e5' }).includes('Génération : 20260904-0104'), 'ancienne génération sans les nouveaux champs : repli lisible');

// Mutant : la règle sans !important est rejetée par l'épreuve.
const mut = APP.replace('{display:none !important;}   /* PULSE-06 (C), recette', '{display:none;}   /* PULSE-06 (C), recette');
ok(mut !== APP && !REGLE.test(mut), 'mutant (règle sans !important) : détecté');
console.log(n + ' épreuves');
