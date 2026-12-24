'use strict';
// SUIVI-PAGES-CONSULTEES : épreuve de documentation, minimale. La fiche garde ses sections et ne contient ni tiret cadratin, ni adresse électronique,
// ni identifiant uuid, ni adresse IP. Elle NE prouve PAS l'absence de nom réel : c'est une lecture de Guardian.
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, 'docs/conception/suivi-pages-consultees-fiche-conception.md'), 'utf8');
let echecs = 0;
const ok = (c, m) => { if (c) console.log('  ok  ' + m); else { echecs++; console.error('  ECHEC ' + m); } };
const sections = ['## 0.', '## 1.', '## 2.', '## 3.', '## 4.', '## 5.', '## 6.', '## 7.', '## 8.', '## 9. Information des employés et finalité', '## 10. Arbitrages', '## 11.', '## 12.', '## 13.', '## 14.'];
sections.forEach(h => ok(s.includes('\n' + h) || s.includes('\n' + h.replace('0.', '0. ')), 'section ' + h));
ok(!/—/.test(s), 'aucun tiret cadratin');
ok(!/[\w.-]+@[\w-]+\.[a-z]{2,}/i.test(s), 'aucune adresse électronique');
ok(!/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(s), 'aucun identifiant uuid');
ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(s), 'aucune adresse IP');
ok(/hors compétence technique/.test(s) && /A9/.test(s), 'la section 9 est signalée comme point à arbitrer par le gérant');
for (let i = 1; i <= 12; i++) ok(new RegExp('\\*\\*A' + i + '\\.').test(s), 'arbitrage A' + i);
process.exit(echecs ? 1 : 0);
