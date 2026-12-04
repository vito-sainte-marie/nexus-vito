// ------------------------------------------------------------
// NEXUS — Évolution du Brief (lot C du Brief v4, fiche #392 § 11.7 et § 18.3 ; GO du gérant 04/12/2026, décision Q15).
//
// Deux lectures, aucune ne recalcule ce qui existe ailleurs :
//  1. Trois petits graphiques sur 40 jours (§ 11.7) : volumes carburant (litres), ventes boutique (€), CA FDJ (€). Une grandeur
//     par graphique, sa propre échelle et son unité, trous visibles (jamais d'interpolation), axe des dates (début, milieu, fin),
//     tableau des valeurs à la demande. Aucune marge dedans.
//  2. Un graphique sur 6 mois civils en indice base 100 (§ 18.3) : litres piste et CA FDJ par jour complet, lus avec les fonctions
//     de NexusTempo (joursLitresCompletsPiste, joursCaFdjComplets, resumerParJour : seule la fenêtre change) ; marge lue sur les
//     résultats officiels mensuels (NexusMargeOfficielle.serieMensuelle, même voix que la carte Marge). Mois partiel dit « partiel,
//     N jours sur M » ; mois sans résultat : barre absente, « non mesuré » au tableau.
//
// Module sans accès au DOM ni au réseau, sauf `charger` (lecture seule). Les jours sont ceux de la station (jour en cours exclu).
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const NB_JOURS = 40;
  const NB_MOIS = 6;
  const GRANDEURS = {
    litres: { id: 'litres', titre: 'Volumes carburant', unite: 'L', libelleUnite: 'litres par jour', classe: 'evo-piste' },
    boutique: { id: 'boutique', titre: 'Ventes boutique', unite: '€', libelleUnite: 'euros par jour', classe: 'evo-boutique' },
    fdj: { id: 'fdj', titre: 'CA FDJ', unite: '€', libelleUnite: 'euros par jour', classe: 'evo-fdj' },
  };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  const pad2 = n => (n < 10 ? '0' : '') + n;
  function decaler(iso, n) {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  const jj = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  function nombreFr(v, decimales) {
    return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: decimales || 0, maximumFractionDigits: decimales || 0 });
  }
  const echapper = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function libelleMois(cle) { const [a, m] = cle.split('-').map(Number); return MOIS[m - 1] + ' ' + a; }
  function libelleMoisCourt(cle) { const [a, m] = cle.split('-').map(Number); return MOIS[m - 1].slice(0, 4) + (MOIS[m - 1].length > 4 ? '.' : '') + ' ' + String(a).slice(2); }
  function joursDuMois(cle) { const [a, m] = cle.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); }
  function cleMoisPrecedent(cle) { const [a, m] = cle.split('-').map(Number); return m === 1 ? (a - 1) + '-12' : a + '-' + pad2(m - 1); }

  // ---- 1. Série quotidienne sur 40 jours -------------------------------------------------------------
  // jours : [{ date, valeur }] (jours complets). exclu : jour en cours de la station (exclu). Rend 40 points, du plus ancien au plus récent.
  function serieQuotidienne(grandeur, jours, exclu) {
    const g = GRANDEURS[grandeur];
    const fin = decaler(exclu, -1), debut = decaler(exclu, -NB_JOURS);
    const parDate = new Map((jours || []).filter(j => j && Number.isFinite(j.valeur)).map(j => [j.date, j.valeur]));
    const points = [];
    for (let i = 0; i < NB_JOURS; i++) { const date = decaler(debut, i); points.push({ date, valeur: parDate.has(date) ? parDate.get(date) : null }); }
    const mesures = points.filter(p => p.valeur !== null).map(p => p.valeur);
    return {
      grandeur: g.id, titre: g.titre, unite: g.unite, libelleUnite: g.libelleUnite, classe: g.classe,
      debut, fin, milieu: points[Math.floor(NB_JOURS / 2)].date, points,
      nbMesures: mesures.length, etat: mesures.length ? 'mesure' : 'non_mesure',
      min: mesures.length ? Math.min(...mesures) : null, max: mesures.length ? Math.max(...mesures) : null,
    };
  }
  function seriesQuotidiennes(donnees, exclu) {
    return [serieQuotidienne('litres', donnees.litres, exclu), serieQuotidienne('boutique', donnees.boutique, exclu), serieQuotidienne('fdj', donnees.fdj, exclu)];
  }

  // ---- 2. Série mensuelle en indice base 100 ---------------------------------------------------------
  // T : NexusTempo (resumerParJour). donnees : { litres, fdj : [{date, valeur}], marge : [{ mois, etat, taux, joursCouverts, joursDuMois }] }.
  // exclu : jour en cours de la station. Les 6 derniers mois civils, le mois en cours compris (partiel).
  function moisCles(exclu, nb) {
    const out = []; let cle = exclu.slice(0, 7);
    for (let i = 0; i < nb; i++) { out.push(cle); cle = cleMoisPrecedent(cle); }
    return out.reverse();
  }
  function mensuel(T, donnees, exclu, nbMois) {
    const cles = moisCles(exclu, nbMois || NB_MOIS);
    const veille = decaler(exclu, -1);
    const parJour = (jours, cle) => {
      const dernier = cle + '-' + pad2(joursDuMois(cle));
      const bornes = { debut: cle + '-01', fin: dernier < veille ? dernier : veille };
      const r = T.resumerParJour(jours, bornes);
      const m = joursDuMois(cle);
      // « insuffisant » (Tempo) : trop peu de jours pour parler d'une moyenne ; jamais présentée comme fiable.
      if (r.etat === 'absent') return { cle, etat: 'non_mesure', valeur: null, nbJours: 0, joursDuMois: m };
      if (r.etat === 'insuffisant') return { cle, etat: 'insuffisant', valeur: null, nbJours: r.jours, joursDuMois: m };
      return { cle, etat: r.jours < m ? 'partiel' : 'mesure', valeur: r.moyenne, nbJours: r.jours, joursDuMois: m };
    };
    const margeParMois = new Map((donnees.marge || []).map(x => [x.mois, x]));
    const margeDuMois = cle => {
      const x = margeParMois.get(cle);
      const m = joursDuMois(cle);
      if (!x || x.taux === null || x.taux === undefined) return { cle, etat: 'non_mesure', valeur: null, nbJours: null, joursDuMois: m };
      return { cle, etat: x.etat === 'partiel' ? 'partiel' : 'mesure', valeur: x.taux, nbJours: x.joursCouverts, joursDuMois: x.joursDuMois || m };
    };
    const series = [
      { id: 'litres', titre: 'Litres piste', classe: 'evo-piste', unite: 'L/jour', mois: cles.map(c => parJour(donnees.litres, c)) },
      { id: 'fdj', titre: 'CA FDJ', classe: 'evo-fdj', unite: '€/jour', mois: cles.map(c => parJour(donnees.fdj, c)) },
      { id: 'marge', titre: 'Marge boutique', classe: 'evo-marge', unite: 'taux de marge', mois: cles.map(margeDuMois) },
    ];
    series.forEach(s => {
      // Indice base 100 sur le premier mois disponible de la série ; la légende le dit. Un mois sans valeur n'a pas d'indice.
      const base = s.mois.find(m => m.valeur !== null && m.valeur > 0) || null;
      s.base = base ? base.cle : null;
      s.mois.forEach(m => { m.indice = base && m.valeur !== null ? (m.valeur / base.valeur) * 100 : null; });
      s.etat = s.mois.some(m => m.indice !== null) ? 'mesure' : 'non_mesure';
    });
    return { cles, series };
  }

  // ---- Rendu SVG et tableaux (gabarit HTML, aucun style en dur : classes et jetons de la page) --------
  const L = 320, H = 110, MG = { g: 8, d: 8, h: 8, b: 8 };
  function formeValeur(g, v) { return nombreFr(v, 0) + ' ' + g.unite; }

  function svgCourbe(s) {
    const g = GRANDEURS[s.grandeur];
    if (s.etat !== 'mesure') return '<p class="evo-vide">Non mesuré sur ces 40 jours.</p>';
    const x = i => MG.g + (i * (L - MG.g - MG.d)) / (NB_JOURS - 1);
    const min = s.min, max = s.max, etendue = max - min;
    const y = v => etendue === 0 ? H / 2 : H - MG.b - ((v - min) / etendue) * (H - MG.h - MG.b);
    // Trous visibles : un trait par série de jours consécutifs mesurés, un point pour un jour isolé.
    const traits = []; let courant = [];
    s.points.forEach((p, i) => { if (p.valeur === null) { if (courant.length) traits.push(courant); courant = []; } else courant.push([x(i), y(p.valeur)]); });
    if (courant.length) traits.push(courant);
    const formes = traits.map(t => t.length === 1
      ? `<circle class="evo-point" cx="${t[0][0].toFixed(1)}" cy="${t[0][1].toFixed(1)}" r="2.5"></circle>`
      : `<polyline class="evo-trait" points="${t.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}"></polyline>`).join('');
    const nbTrous = NB_JOURS - s.nbMesures;
    const desc = `${g.titre} sur 40 jours, du ${jj(s.debut)} au ${jj(s.fin)} : de ${formeValeur(g, min)} à ${formeValeur(g, max)}${nbTrous ? `, ${nbTrous} jour${nbTrous > 1 ? 's' : ''} sans mesure` : ''}.`;
    return `<svg class="evo-svg ${g.classe}" viewBox="0 0 ${L} ${H}" role="img" aria-label="${echapper(desc)}" preserveAspectRatio="none">
      <line class="evo-axe" x1="${MG.g}" y1="${H - MG.b}" x2="${L - MG.d}" y2="${H - MG.b}"></line>${formes}</svg>`;
  }

  function carteQuotidienne(s) {
    const g = GRANDEURS[s.grandeur];
    const echelle = s.etat === 'mesure'
      ? `<div class="evo-echelle"><span>max ${echapper(formeValeur(g, s.max))}</span><span>min ${echapper(formeValeur(g, s.min))}</span></div>` : '';
    const nbTrous = NB_JOURS - s.nbMesures;
    const lignes = s.points.map(p => `<tr><th scope="row">${jj(p.date)}</th><td>${p.valeur === null ? 'non mesuré' : echapper(formeValeur(g, p.valeur))}</td></tr>`).join('');
    return `<article class="evo-carte" aria-labelledby="evo-${g.id}-titre">
      <h3 class="evo-titre" id="evo-${g.id}-titre">${g.titre}</h3>
      <div class="evo-sous-titre">${g.libelleUnite}, 40 derniers jours${nbTrous ? ` · ${nbTrous} jour${nbTrous > 1 ? 's' : ''} sans mesure (trous visibles)` : ''}</div>
      ${echelle}${svgCourbe(s)}
      <div class="evo-dates"><span>${jj(s.debut)}</span><span>${jj(s.milieu)}</span><span>${jj(s.fin)}</span></div>
      <details class="evo-tableau"><summary>Tableau des valeurs</summary>
        <table><caption class="visually-hidden">${g.titre}, valeur par jour</caption><thead><tr><th scope="col">Jour</th><th scope="col">${g.libelleUnite}</th></tr></thead><tbody>${lignes}</tbody></table>
      </details>
    </article>`;
  }

  function valeurMensuelle(s, m) {
    if (m.etat === 'non_mesure') return 'non mesuré';
    if (m.etat === 'insuffisant') return `insuffisant : ${m.nbJours} jour${m.nbJours > 1 ? 's' : ''}`;
    const v = s.id === 'marge' ? nombreFr(m.valeur * 100, 1) + ' %' : nombreFr(m.valeur, 0) + ' ' + (s.id === 'litres' ? 'L' : '€');
    const jours = m.nbJours !== null && m.nbJours !== undefined ? ` · ${m.nbJours} jour${m.nbJours > 1 ? 's' : ''}` : '';
    return v + (m.etat === 'partiel' ? ` (partiel, ${m.nbJours} jours sur ${m.joursDuMois})` : jours);
  }

  function svgBarresIndice(men) {
    const nbM = men.cles.length;
    const W = 320, Hh = 150, base = Hh / 2;
    const indices = men.series.flatMap(s => s.mois.map(m => m.indice)).filter(v => v !== null);
    if (!indices.length) return '<p class="evo-vide">Non mesuré sur ces 6 mois.</p>';
    const ecart = Math.max(10, ...indices.map(v => Math.abs(v - 100)));
    const echelle = (base - 14) / ecart;
    const largeurMois = (W - 16) / nbM, nbS = men.series.length, bw = Math.min(14, (largeurMois - 6) / nbS);
    const barres = men.series.map((s, k) => s.mois.map((m, i) => {
      if (m.indice === null) return '';
      const h = Math.max(1, Math.abs(m.indice - 100) * echelle);
      const x = 8 + i * largeurMois + (largeurMois - bw * nbS) / 2 + k * bw;
      const yb = m.indice >= 100 ? base - h : base;
      return `<rect class="evo-barre ${s.classe}${m.etat === 'partiel' ? ' evo-partiel' : ''}" x="${x.toFixed(1)}" y="${yb.toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${h.toFixed(1)}"></rect>`;
    }).join('')).join('');
    const desc = `Évolution mensuelle en indice base 100 sur ${nbM} mois, litres piste, CA FDJ et marge boutique. Chaque barre part de la ligne 100 : au-dessus la série monte, au-dessous elle baisse.`;
    return `<svg class="evo-svg evo-svg-mois" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${echapper(desc)}" preserveAspectRatio="none">
      <line class="evo-axe evo-axe-100" x1="8" y1="${base}" x2="${W - 8}" y2="${base}"></line>${barres}</svg>`;
  }

  // Mois en cours sans barre : le dire (retouche U3, Guardian 7415858170), jamais une colonne vide sans explication.
  function noteMoisEnCours(men) {
    const cle = men.cles[men.cles.length - 1];
    const insuffisants = men.series.map(s => ({ s, m: s.mois[s.mois.length - 1] })).filter(x => x.m && x.m.etat === 'insuffisant');
    if (!insuffisants.length) return '';
    const liste = insuffisants.map(x => `${x.s.titre === 'CA FDJ' ? x.s.titre : x.s.titre.toLowerCase()} : ${x.m.nbJours} jour${x.m.nbJours > 1 ? 's' : ''} complet${x.m.nbJours > 1 ? 's' : ''}`).join(' ; ');
    return `<div class="evo-note evo-note-courant">${echapper(libelleMois(cle))} : mois en cours, trop peu de jours complets pour une moyenne (${echapper(liste)}). Aucune barre n'est tracée tant que la moyenne n'est pas fiable.</div>`;
  }

  function carteMensuelle(men) {
    const legendes = men.series.map(s => `<span class="evo-legende ${s.classe}"><i class="evo-puce"></i>${echapper(s.titre)}</span>`).join('');
    const bases = men.series.map(s => `${s.titre === 'CA FDJ' ? s.titre : s.titre.toLowerCase()} : ${s.base ? libelleMois(s.base) : 'aucun mois mesuré'}`).join(' ; ');
    const entetes = men.cles.map(c => `<th scope="col">${echapper(libelleMois(c))}</th>`).join('');
    const lignes = men.series.map(s => `<tr><th scope="row">${echapper(s.titre)} <span class="evo-unite">(${s.unite})</span></th>${s.mois.map(m => `<td>${echapper(valeurMensuelle(s, m))}</td>`).join('')}</tr>`).join('');
    const axe = men.cles.map(c => `<span>${echapper(libelleMoisCourt(c))}</span>`).join('');
    return `<article class="evo-carte evo-carte-mois" aria-labelledby="evo-mois-titre">
      <h3 class="evo-titre" id="evo-mois-titre">Direction sur 6 mois</h3>
      <div class="evo-sous-titre">Indice base 100 : le premier mois disponible de chaque série vaut 100 (${echapper(bases)}). L'indice donne une direction, jamais un niveau : l'écart entre séries ne se lit pas.</div>
      <div class="evo-legendes">${legendes}</div>
      ${svgBarresIndice(men)}
      <div class="evo-dates evo-dates-mois">${axe}</div>
      ${noteMoisEnCours(men)}
      <div class="evo-note">Litres et CA FDJ : moyenne par jour complet, jour en cours exclu. Marge : résultat officiel du mois civil (mois partiel dit en toutes lettres, mois sans résultat : non mesuré, aucune interpolation).</div>
      <details class="evo-tableau" open><summary>Tableau des valeurs réelles</summary>
        <div class="evo-defile"><table><caption class="visually-hidden">Valeur réelle de chaque série, par mois</caption><thead><tr><th scope="col">Série</th>${entetes}</tr></thead><tbody>${lignes}</tbody></table></div>
      </details>
    </article>`;
  }

  function rendre(donnees, exclu, T) {
    const q = seriesQuotidiennes(donnees, exclu);
    const men = mensuel(T, donnees, exclu, NB_MOIS);
    return `<div class="evo-grille">${q.map(carteQuotidienne).join('')}</div>${carteMensuelle(men)}`;
  }

  // ---- Lecture des données (lecture seule) ------------------------------------------------------------
  async function toutesLesLignes(fabrique) {
    let toutes = [], de = 0;
    for (;;) {
      const { data, error } = await fabrique().range(de, de + 999);
      if (error) return { data: null, error };
      toutes = toutes.concat(data || []);
      if (!data || data.length < 1000) break;
      de += 1000;
    }
    return { data: toutes, error: null };
  }
  // Rend { exclu, litres, boutique, fdj, marge, erreurs: { audits, fdj, marge } }. Une lecture en échec devient « non mesuré », jamais zéro.
  async function charger(client, siteId, fuseau, T, Marge) {
    const exclu = T.dateStationISO(fuseau);
    if (!exclu) return { indetermine: true };
    const cles = moisCles(exclu, NB_MOIS);
    const debut = cles[0] + '-01', fin = decaler(exclu, -1);
    const [audits, fdj, marge] = await Promise.all([
      toutesLesLignes(() => client.from('audits_caisse').select('date, quart, litrage_gazole, litrage_sp95, litrage_gnr, vente_boutique').eq('site', siteId).gte('date', debut).lte('date', fin).order('date', { ascending: true })),
      toutesLesLignes(() => client.from('view_fdj_daily_summary').select('date, nb_quarts_controles, ca_grattage, caisse_tirages').eq('site', siteId).gte('date', debut).lte('date', fin).order('date', { ascending: true })),
      Promise.resolve().then(() => Marge.chargerSerie(client, { nbMois: NB_MOIS, fin: exclu })).catch(() => null),
    ]);
    return {
      exclu,
      litres: audits.error ? [] : T.joursLitresCompletsPiste(audits.data),
      boutique: audits.error ? [] : T.joursBoutiqueCompletsAudits(audits.data),
      fdj: fdj.error ? [] : T.joursCaFdjComplets(fdj.data),
      marge: marge || [],
      erreurs: { audits: !!audits.error, fdj: !!fdj.error, marge: !marge },
    };
  }

  global.NexusBriefEvolution = { NB_JOURS, NB_MOIS, serieQuotidienne, seriesQuotidiennes, mensuel, moisCles, rendre, carteQuotidienne, carteMensuelle, svgCourbe, svgBarresIndice, charger, decaler };
})(typeof window !== 'undefined' ? window : globalThis);
