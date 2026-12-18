'use strict';
// Schéma de la table public.sites, RECONSTITUÉ des migrations versionnées, sans liste écrite à la main :
//  - le `create table ... sites (...)` de la migration de base (20260101000000_baseline_pre_existing_schema.sql) ;
//  - chaque `alter table ... sites add column ...` des migrations suivantes (et `drop column`).
// Sert aux épreuves : garde des colonnes nommées par le code, client simulé strict. MER-HOTFIX-1 : `fuseau_horaire` n'existe pas sur sites, la colonne est `timezone`.
const fs = require('fs'), path = require('path');
const NOM = '(?:"?public"?\\.)?"?sites"?';
function colonnesSites(racine) {
  racine = racine || path.join(__dirname, '..');
  const dossier = path.join(racine, 'supabase', 'migrations'); const cols = new Set();
  for (const f of fs.readdirSync(dossier).filter(x => x.endsWith('.sql')).sort()) {
    const t = fs.readFileSync(path.join(dossier, f), 'utf8');
    for (const m of t.matchAll(new RegExp('create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?' + NOM + '\\s*\\(([\\s\\S]*?)\\n\\);', 'gi')))
      for (const l of m[1].split('\n')) { const c = l.match(/^\s*"?([a-z_0-9]+)"?\s+"?[a-z]/i); if (c && !/^(constraint|primary|foreign|unique|check)$/i.test(c[1])) cols.add(c[1]); }
    for (const m of t.matchAll(new RegExp('alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?' + NOM + '\\b([\\s\\S]*?);', 'gi'))) {
      for (const c of m[1].matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?"?([a-z_0-9]+)"?/gi)) cols.add(c[1]);
      for (const c of m[1].matchAll(/drop\s+column\s+(?:if\s+exists\s+)?"?([a-z_0-9]+)"?/gi)) cols.delete(c[1]);
    }
  }
  return cols;
}
module.exports = { colonnesSites };
