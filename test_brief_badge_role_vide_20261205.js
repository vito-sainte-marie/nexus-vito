// U3 : le badge de rôle de l'en-tête Brief n'est pas rendu quand le rôle est vide.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/NEXUS-Brief-v1.html', 'utf8');
let ok = 0, ko = 0;
function verifie(nom, c) { if (c) { ok++; } else { ko++; console.error('ÉCHEC : ' + nom); } }
const m = src.match(/const badgeRole = ([^\n]*);\n/);
verifie('variable badgeRole trouvée', !!m);
verifie('titre : badge via badgeRole', /Brief \$\{badgeRole\}<\/div>/.test(src));
if (m) {
  const rendre = (role) => { const STATION_CONFIG = { manager_role: role }; return eval(m[1]); };
  for (const v of ['', '   ', null, undefined]) verifie('rôle ' + JSON.stringify(v) + ' : pas de badge', rendre(v) === '');
  verifie('rôle renseigné : badge présent', rendre('Directeur') === '<span class="role-badge">Directeur</span>');
}
console.log(`${ok} vérifications OK, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
