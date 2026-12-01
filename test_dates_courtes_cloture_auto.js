'use strict';
// Clôture automatique des tournées après 24 h : libellé à l'écran et contrat de la migration.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const page = fs.readFileSync(path.join(D, 'NEXUS-Dates-Courtes-v1.html'), 'utf8');
const mig = fs.readFileSync(path.join(D, 'supabase/migrations/20261130180000_dates_courtes_cloture_auto_24h.sql'), 'utf8');

t('l\'historique affiche « Clôturée automatiquement après 24 h », sans auteur', () => {
  const m = page.match(/case 'cloturee_auto': return ([^\n]*);/);
  assert(m, 'cas cloturee_auto absent');
  assert(/Clôturée automatiquement après 24 h/.test(m[1]));
  assert(!/par/.test(m[1].replace('Clôturée automatiquement après 24 h', '')), 'aucun « par » pour une clôture automatique');
});
t('la fiche ne dit jamais « terminée par » pour une clôture automatique', () => {
  assert(!/cloturee_auto[^\n]*terminée par/i.test(page));
});
t('la fonction de clôture est réservée à postgres', () => {
  assert(/revoke all on function dates_courtes_cloturer_tournees_echues\(\) from public, anon, authenticated, service_role/.test(mig));
  assert(!/grant execute on function dates_courtes_cloturer_tournees_echues/.test(mig));
});
t('verrou sans attente et délai de 24 h depuis saisi_le', () => {
  assert(/for update skip locked/.test(mig));
  assert(/saisi_le <= now\(\) - interval '24 hours'/.test(mig));
});
t('le job pg_cron n\'est pas planifié par la migration', () => {
  const code = mig.split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
  assert(!/cron\.schedule/.test(code));
});
console.log(n + ' épreuves OK');
