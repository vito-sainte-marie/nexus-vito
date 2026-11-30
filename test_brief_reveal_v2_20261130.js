'use strict';
// V2 Reveal Brief : le lot ne touche qu'au chargement. Épreuves structurelles (aucune donnée Production).
const assert = require('assert'); const fs = require('fs'); const path = require('path');
const h = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
let n = 0; function t(nom, f) { f(); n++; console.log('OK ' + nom); }
t('#briefRoot est une section Skeleton en attente, avec espace réservé', () => {
  assert.ok(/<div id="briefRoot" class="nsk-sec" data-state="wait" aria-busy="true"/.test(h));
  assert.ok(/#briefRoot\.nsk-sec\[data-state="wait"\][^{]*\{min-height:70vh;\}/.test(h));
  assert.ok(h.includes('id="briefLoadingMsg"') && h.includes('id="briefLoadingChecklist"'), 'l\'animation de chargement garde ses points d\'ancrage');
});
t('scripts Skeleton/Reveal différés, épinglés par ?v=, avant le chargeur PDF', () => {
  const a = h.indexOf('nexus-skeleton.js?v='), b = h.indexOf('nexus-reveal.js?v='), c = h.indexOf('nexus-charger-pdf.js?v=');
  assert.ok(a > 0 && b > a && c > b);
  assert.ok(/<script defer src="nexus-skeleton\.js\?v=/.test(h) && /<script defer src="nexus-reveal\.js\?v=/.test(h));
});
t('le journal des décisions part en parallèle et est attendu avant le calcul (VALIDEES_SITE lu après)', () => {
  const iPromesse = h.indexOf('JOURNAL_PROMISE = chargerJournalDecisions()'), iAttente = h.indexOf('await JOURNAL_PROMISE'), iLecture = h.indexOf('VALIDEES_SITE.has');
  assert.ok(iPromesse > 0 && iAttente > 0);
  assert.ok(!/await chargerJournalDecisions\(\)/.test(h), 'plus de chargement du journal en série');
  if (iLecture > 0) assert.ok(iAttente < iLecture, 'le journal doit être attendu avant la première lecture de VALIDEES_SITE');
});
t('premier rendu via NexusSkeleton.charge, rendus suivants inchangés', () => {
  assert.ok(/NexusSkeleton\.charge\(racine, premiereCharge/.test(h) && /rang === 1/.test(h));
  assert.ok(/renderBrief\(\);/.test(h));
});
console.log(n + ' épreuves passées');
