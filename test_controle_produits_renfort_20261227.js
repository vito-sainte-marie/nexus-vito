'use strict';
// CONTROLE-PRODUITS-RENFORT (Guardian 8130406546, gel levé pour ce seul correctif) : (1) l'accueil du renfort en service porte un second accès « Contrôle produits »
// vers NEXUS-Controle-Catalogue-v1.html ; le renommage visible partout ailleurs est dans une PR séparée.
// Ce que ce test NE prouve PAS : le rendu (aucun navigateur : la hauteur réelle de 52 px vient de la règle CSS lue ici, pas mesurée), ni le droit réel du serveur
// (catalogue_droit, mesure de Guardian sur Test). Jeux fictifs. Règle 12.10 : règle, épreuve, mutants.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const charger = src => { const m = { exports: {} }; new Function('module', 'self', src)(m, undefined); return m.exports; };
const SRC = { accueil: lire('nexus-accueil-piste.js'), app: lire('NEXUS-App-v1.html') };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const BASE = { enService: true, consultationExterne: false, prenom: 'Test', quart: 'matin', heureDebut: '2026-12-27T13:05:00Z', fuseau: 'Europe/Paris',
  missions: { total: 2, faites: 1 }, points: 3, jaugeageApplicable: true, indexApplicable: true, inventaireApplicable: true, filLien: 'NEXUS-Carburant-Jaugeage-v1.html' };
const ANCIEN = /Contrôle catalogue/i;

function epreuve(S) {
  const f = [];
  const P = charger(S.accueil);
  const rendu = o => { try { const v = P.modele(Object.assign({}, BASE, o)); return v ? P.html(v) : null; } catch (e) { f.push('rendu en échec : ' + e.message); return null; } };
  const lien = h => h && /<a class="ap-bouton ap-secondaire ap-bouton-controle" id="apControleProduits" href="([^"]*)">/.exec(h);
  // Présence : renfort en service, avec ou sans droit Dates courtes.
  for (const dc of [true, false]) {
    const h = rendu({ roleDuJour: 'renfort', datesCourtesApplicable: dc });
    const m = lien(h);
    if (!m) f.push('renfort (dates courtes ' + dc + ') : raccourci absent');
    else {
      if (m[1] !== 'NEXUS-Controle-Catalogue-v1.html') f.push('cible : ' + m[1]);
      if (!/>Contrôle produits<\/a>/.test(h)) f.push('libellé du raccourci');
      if (ANCIEN.test(h)) f.push('ancien libellé dans l\'accueil du renfort');
      if (!/<img [^>]*mod-controle-catalogue/.test(h) && P.modele(Object.assign({}, BASE, { roleDuJour: 'renfort' })).raccourcis.controleProduits.libelle !== 'Contrôle produits') f.push('icône');
    }
    if (dc && m && h.indexOf('id="apBoutonPrincipal"') > h.indexOf('id="apControleProduits"')) f.push('ordre : Dates courtes avant Contrôle produits');
    if (m && h.indexOf('id="apControleProduits"') > h.indexOf('id="apMissions"')) f.push('ordre : avant Missions');
  }
  // Absence : pompiste, caissière, hors service, consultation externe, rôle inconnu, aucun fait.
  const absents = { pompiste: { roleDuJour: 'pompiste' }, caissiere: { roleDuJour: 'caissiere' }, 'hors service': { roleDuJour: 'renfort', enService: false },
    'consultation externe': { roleDuJour: 'renfort', consultationExterne: true }, manager: { roleDuJour: 'manager' }, 'rôle absent': {} };
  for (const [nom, o] of Object.entries(absents)) {
    const h = rendu(Object.assign({ datesCourtesApplicable: true, fdjApplicable: true }, o));
    if (h && /apControleProduits|Contrôle produits/.test(h)) f.push('raccourci présent pour : ' + nom);
  }
  // Cible tactile : classe ap-bouton, hauteur lue dans la règle CSS de l'App, jamais sous 44 px.
  const css = /\.ap-bouton\{[^}]*height:(\d+)px/.exec(S.app);
  if (!css || Number(css[1]) < 44) f.push('hauteur de la cible tactile : ' + (css ? css[1] : 'règle absente'));
  if (/\.ap-bouton-controle\s*\{[^}]*height\s*:/.test(S.app)) f.push('hauteur redéfinie pour le raccourci');
  return f;
}
const rep = (s, a, b) => { if (s.split(a).length < 2) throw new Error('ancre absente : ' + a.slice(0, 60)); return s.split(a).join(b); };
const M = (cle, a, b) => Object.assign({}, SRC, { [cle]: rep(SRC[cle], a, b) });
const base = epreuve(SRC);
ok(base.length === 0, 'le code réel passe toute l\'épreuve' + (base.length ? ' : ' + base.join(' ; ') : ''));
const mutants = {
  'raccourci visible pour tout poste': M('accueil', "if (v.raccourcis.controleProduits) out +=", "if (true) out +="),
  'raccourci porté par le modèle pompiste': M('accueil', "    if (!f || !f.enService || f.consultationExterne || f.roleDuJour !== 'pompiste') return null;", "    if (!f || !f.enService || f.consultationExterne || f.roleDuJour !== 'pompiste') return null;\n    if (f.roleDuJour === 'pompiste') { const w = modeleRenfort(f); w.variante = 'renfort'; return w; }"),
  'cible erronée': M('accueil', "const URL_CONTROLE_PRODUITS = 'NEXUS-Controle-Catalogue-v1.html'", "const URL_CONTROLE_PRODUITS = 'NEXUS-Produits-v1.html'"),
  'ancien libellé dans le raccourci': M('accueil', "const LIBELLE_CONTROLE_PRODUITS = 'Contrôle produits'", "const LIBELLE_CONTROLE_PRODUITS = 'Contrôle catalogue'"),
  'cible tactile sous 44 px': M('app', '.ap-bouton{display:flex;align-items:center;justify-content:center;height:52px;', '.ap-bouton{display:flex;align-items:center;justify-content:center;height:40px;'),
  'hauteur propre au raccourci': M('app', '.ap-bouton-controle .ap-camion{margin-right:8px;}', '.ap-bouton-controle{height:36px;}'),
};
for (const [nom, S] of Object.entries(mutants)) { let r; try { r = epreuve(S); } catch (e) { r = ['exception : ' + e.message]; } ok(r.length > 0 && !r.some(x => x.startsWith('exception')), 'mutant tué : ' + nom + (r.length ? ' (' + r[0].slice(0, 50) + ')' : '')); }
console.log('\n' + n + ' vérifications, ' + echecs + ' échec(s).');
process.exit(echecs ? 1 : 0);
