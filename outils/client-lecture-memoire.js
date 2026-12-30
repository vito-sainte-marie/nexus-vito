'use strict';
// Client de LECTURE en mémoire, à l'image de supabase-js (`from(table).select(colonnes).eq(...).order(...).range(...)`), pour éprouver les lecteurs du dépôt
// (nexus-carburant-marge-donnees.js) et le script de revalorisation du LOT D sans aucune base ni réseau. Données FICTIVES passées par l'appelant.
// Filtres pris en charge : eq, neq, in, gte, lte, not(col, 'is', null), order, range, maybeSingle. Une table inconnue rend { error }.
// Il ne vaut PAS la base : pas de RLS, pas de types, pas de droits. Un accord avec le vrai PostgREST se mesure sur Test.
function clientLecture(tables, options) {
  const journal = (options && options.journal) || [];
  function requete(nom) {
    const q = { filtres: [], tris: [], de: null, a: null, colonnes: null };
    const api = {
      select(c) { q.colonnes = c; return api; },
      eq(col, v) { q.filtres.push((r) => r[col] === v); return api; },
      neq(col, v) { q.filtres.push((r) => r[col] !== v); return api; },
      in(col, vs) { q.filtres.push((r) => vs.indexOf(r[col]) >= 0); return api; },
      gte(col, v) { q.filtres.push((r) => r[col] != null && r[col] >= v); return api; },
      lte(col, v) { q.filtres.push((r) => r[col] != null && r[col] <= v); return api; },
      not(col, op, v) { if (op !== 'is' || v !== null) throw new Error('not() : seul « is null » est pris en charge'); q.filtres.push((r) => r[col] != null); return api; },
      order(col, o) { q.tris.push([col, !(o && o.ascending === false)]); return api; },
      range(a, b) { q.de = a; q.a = b; return api; },
      maybeSingle() { q.single = true; return api; },
      then(ok, ko) { return Promise.resolve(executer()).then(ok, ko); },
    };
    function executer() {
      journal.push(nom);
      if (!Object.prototype.hasOwnProperty.call(tables, nom)) return { data: null, error: { code: '42P01', message: 'table inconnue : ' + nom } };
      const cols = q.colonnes && q.colonnes !== '*' ? q.colonnes.split(',').map((c) => c.trim()) : null;
      if (cols) {
        const connues = tables[nom].length ? Object.keys(tables[nom][0]) : null;
        const absentes = connues ? cols.filter((c) => connues.indexOf(c) < 0) : [];
        if (absentes.length) return { data: null, error: { code: '42703', message: 'colonne absente : ' + absentes.join(',') } };
      }
      let lignes = tables[nom].filter((r) => q.filtres.every((f) => f(r)));
      q.tris.slice().reverse().forEach(([c, asc]) => { lignes = lignes.slice().sort((x, y) => (x[c] < y[c] ? -1 : x[c] > y[c] ? 1 : 0) * (asc ? 1 : -1)); });
      if (q.de != null) lignes = lignes.slice(q.de, q.a + 1);
      if (cols) lignes = lignes.map((r) => { const o = {}; cols.forEach((c) => { o[c] = r[c]; }); return o; });
      if (q.single) return { data: lignes[0] || null, error: null };
      return { data: lignes, error: null };
    }
    return api;
  }
  return { from: requete, journal };
}
module.exports = { clientLecture };
