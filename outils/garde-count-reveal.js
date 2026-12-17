'use strict';
// Garde Reveal (Guardian 7789126189, référentiel section 11) : sur une page Reveal, chaque carte de chiffre principal
// (carteKpi) écrit son chiffre officiel avec le marquage Count (data-count / data-ck) : marqueCount, pctC, joursC ou
// valCountM1. Une carte dont la clause « valeur: » n'appelle aucune de ces fonctions a perdu le compteur et la Transition.
// Retourne la liste des fautes ; vide si la page est conforme.
const MARQUAGES = /\b(marqueCount|pctC|joursC|valCountM1)\(/;
function analyserCount(source) {
  const fautes = [];
  const lignes = String(source).split('\n');
  let nb = 0;
  lignes.forEach((l, i) => {
    const m = /carteKpi\(\{\s*id:\s*'([a-z_]+)'/.exec(l);
    if (!m) return;
    nb++;
    const v = /valeur:\s*(.*?)(?:,\s*(?:note|couvert|general|parts|defId|res|bulle|lib|sous)\b|$)/.exec(l);
    if (!v || !MARQUAGES.test(v[1])) fautes.push({ n: i + 1, carte: m[1], regle: 'chiffre principal sans Count (data-count / data-ck)' });
  });
  if (!nb) fautes.push({ n: 0, carte: '', regle: 'aucune carte de chiffre principal trouvée : la garde ne mesure rien' });
  return fautes;
}
module.exports = { analyserCount };
