// ------------------------------------------------------------
// NEXUS — Composant « Performance » du Brief (lot R4, brief de refonte, instruction Guardian 7466945309).
//
// Un seul graphique remplace les trois courbes de 40 jours, « Direction sur 6 mois » et le tableau des valeurs.
// Le composant ne calcule aucune mesure métier : il lit les séries de NexusBriefEvolution (quotidienne, mensuelle, indice),
// elles-mêmes lues avec NexusTempo et NexusMargeOfficielle. Ce module ne fait que les ranger, les dessiner et en tirer une
// droite de tendance de présentation (moindres carrés, indicative, dite telle à l'écran).
//
//   NexusPerformance.modele(donnees, exclu, T[, E])   pur : { secteurs, ordre, periodes }, aucun accès DOM ni réseau
//   NexusPerformance.tendance(points)                 pur : droite des moindres carrés sur les seules valeurs mesurées
//   NexusPerformance.synthese(modele, secteur, periode, objectifs)  pur : les quatre boîtes
//   NexusPerformance.monter(element, modele, options) DOM : dessine, rend { choisir, etat, detruire }
//
// Règles tenues partout : un mois non mesuré n'est ni un zéro ni une interpolation (pas de barre, « non mesuré ») ; un mois
// partiel est une barre hachurée « x j sur n » ; une barre part toujours de zéro, seule une courbe peut avoir un axe tronqué.
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const NBSP = ' ';
  const SECTEURS = {
    carb: { id: 'carb', lib: 'Carburants', jeton: 'carb', unite: 'L/jour', suf: ' L', dec: 0, jour: 'litres', mois: 'litres', lecture: 'moyenne par jour complet, jour en cours exclu' },
    bout: { id: 'bout', lib: 'CA boutique', jeton: 'bout', unite: '€/jour', suf: ' €', dec: 0, jour: 'boutique', mois: null, lecture: 'chiffre d\'affaires par jour complet' },
    marge: { id: 'marge', lib: 'Marge boutique', jeton: 'marge', unite: '%', suf: ' %', dec: 1, jour: null, mois: 'marge', lecture: 'taux officiel du mois' },
    fdj: { id: 'fdj', lib: 'FDJ', jeton: 'fdj', unite: '€/jour', suf: ' €', dec: 0, jour: 'fdj', mois: 'fdj', lecture: 'CA grattage, moyenne par jour complet' },
    indice: { id: 'indice', lib: 'Comparaison (indice)', jeton: null, unite: 'indice', suf: '', dec: 0, jour: null, mois: null, lecture: 'indice base 100' },
  };
  const ORDRE = ['carb', 'bout', 'marge', 'fdj', 'indice'];
  const PERIODES = [['40j', '40 jours'], ['3m', '3 mois'], ['6m', '6 mois'], ['12m', '12 mois']];
  const NB_MOIS_LUS = 6;
  const RAISON_12M = 'Brief lit 6 mois d\'historique : 12 mois demandera une lecture élargie.';
  const RAISON_VIDE = 'Aucune mesure sur cette période.';

  function fr(n, d) {
    return Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).replace(/[  ]/g, NBSP);
  }
  const echapper = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const signe = (v, d) => (v >= 0 ? '+' : '−') + fr(Math.abs(v), d);
  const jj = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function moisCourt(cle) { const [a, m] = cle.split('-').map(Number); return MOIS[m - 1] + ' ' + String(a).slice(2); }
  function moisLong(cle) { const [a, m] = cle.split('-').map(Number); return MOIS[m - 1] + ' ' + a; }

  // Valeur affichée d'un secteur : « 6 010 L/jour », « 26,4 % ».
  function formater(s, v) { return s.id === 'marge' ? fr(v, s.dec) + NBSP + '%' : fr(v, s.dec) + NBSP + s.unite; }

  // ---- Modèle (pur) ------------------------------------------------------------------------------------
  function point(i, cat, lib, v, etat, j, n) { return { i, cat, lib, v: v === undefined ? null : v, etat, j: j === undefined ? null : j, n: n === undefined ? null : n }; }

  function pointsJour(E, grandeur, donnees, exclu) {
    const s = E.serieQuotidienne(grandeur, donnees[grandeur], exclu);
    return s.points.map((p, i) => point(i, jj(p.date), jj(p.date), p.valeur, p.valeur === null ? 'non_mesure' : 'mesure'));
  }
  function pointsMois(serie, marge) {
    return serie.mois.map((m, i) => {
      const v = m.valeur === null || m.valeur === undefined ? null : (marge ? m.valeur * 100 : m.valeur);
      const etat = m.etat === 'partiel' ? 'partiel' : m.etat === 'mesure' ? 'mesure' : m.etat === 'insuffisant' ? 'insuffisant' : 'non_mesure';
      return point(i, moisCourt(m.cle), moisLong(m.cle), etat === 'mesure' || etat === 'partiel' ? v : null, etat, m.nbJours, m.joursDuMois);
    });
  }
  const aDesMesures = pts => pts.some(p => p.v !== null);

  function modele(donnees, exclu, T, EInjecte) {
    const E = EInjecte || global.NexusBriefEvolution;
    const erreurs = (donnees && donnees.erreurs) || {};
    const men = E.mensuel(T, donnees, exclu, NB_MOIS_LUS);
    const serieMois = id => men.series.find(s => s.id === id);
    const secteurs = {};
    const cles = men.cles;
    const bloque = { carb: erreurs.audits, bout: erreurs.audits, fdj: erreurs.fdj, marge: erreurs.marge };

    ['carb', 'bout', 'marge', 'fdj'].forEach(id => {
      const def = SECTEURS[id];
      const periodes = {};
      const refus = (raison) => ({ raison, pts: [], genre: 'mois' });
      const lecture = bloque[id] ? 'Lecture impossible : non mesuré, jamais compté à zéro.' : null;
      // 40 jours
      if (!def.jour) periodes['40j'] = refus(id === 'marge' ? 'Résultat officiel mensuel : il n\'existe pas de valeur par jour.' : 'Pas de série sur 40 jours.');
      else if (lecture) periodes['40j'] = refus(lecture);
      else {
        const pts = pointsJour(E, def.jour, donnees, exclu);
        periodes['40j'] = aDesMesures(pts) ? { raison: null, pts, genre: 'jour' } : refus(RAISON_VIDE);
      }
      // 3 et 6 mois
      let mensuelles = null;
      if (!def.mois) { /* CA boutique : aucune série mensuelle fournie à Brief */ }
      else mensuelles = pointsMois(serieMois(def.mois), id === 'marge');
      ['3m', '6m'].forEach(p => {
        if (!def.mois) { periodes[p] = refus('Brief n\'a pas de série mensuelle du CA boutique : une source reste à nommer.'); return; }
        if (lecture) { periodes[p] = refus(lecture); return; }
        const pts = p === '3m' ? mensuelles.slice(-3).map((x, k) => Object.assign({}, x, { i: k })) : mensuelles;
        periodes[p] = aDesMesures(pts) ? { raison: null, pts, genre: 'mois' } : refus(RAISON_VIDE);
      });
      periodes['12m'] = refus(RAISON_12M);
      secteurs[id] = Object.assign({}, def, { periodes });
    });

    // Comparaison (indice) : lecture complémentaire, toujours une courbe, mois seulement.
    const series = ['carb', 'fdj', 'marge'].map(id => {
      const s = serieMois(SECTEURS[id].mois);
      const base = s.base || null;
      return { id, lib: SECTEURS[id].lib, jeton: SECTEURS[id].jeton, base, pts: s.mois.map((m, i) => {
        const brut = m.valeur === null ? null : (id === 'marge' ? m.valeur * 100 : m.valeur);
        const ok = (m.etat === 'mesure' || m.etat === 'partiel') && m.indice !== null && m.indice !== undefined && !bloque[id];
        const p = point(i, moisCourt(m.cle), moisLong(m.cle), ok ? m.indice : null, ok ? (m.etat === 'partiel' ? 'partiel' : 'mesure') : (m.etat === 'insuffisant' ? 'insuffisant' : 'non_mesure'), m.nbJours, m.joursDuMois);
        p.brut = ok ? brut : null;
        return p;
      }) };
    });
    const periodesIndice = { '40j': { raison: 'L\'indice se lit sur des mois.', series: [], genre: 'mois' }, '12m': { raison: RAISON_12M, series: [], genre: 'mois' } };
    ['3m', '6m'].forEach(p => {
      const ss = series.map(s => Object.assign({}, s, { pts: p === '3m' ? s.pts.slice(-3).map((x, k) => Object.assign({}, x, { i: k })) : s.pts }));
      periodesIndice[p] = ss.some(s => aDesMesures(s.pts)) ? { raison: null, series: ss, genre: 'mois' } : { raison: RAISON_VIDE, series: [], genre: 'mois' };
    });
    secteurs.indice = Object.assign({}, SECTEURS.indice, { periodes: periodesIndice });
    return { exclu, cles, ordre: ORDRE.slice(), periodesListe: PERIODES.map(p => p.slice()), secteurs };
  }

  // ---- Tendance (présentation, indicative) -------------------------------------------------------------
  // Moindres carrés sur les seules valeurs mesurées affichées (x = rang du point). Au moins 3 mesures, sinon aucune droite.
  // La droite ne sort jamais de [première mesure, dernière mesure].
  function tendance(points) {
    const mes = (points || []).filter(p => p && p.v !== null && p.v !== undefined && Number.isFinite(p.v));
    if (mes.length < 3) return { ok: false, n: mes.length };
    const n = mes.length;
    let sx = 0, sy = 0, sxy = 0, sxx = 0;
    mes.forEach(p => { sx += p.i; sy += p.v; sxy += p.i * p.v; sxx += p.i * p.i; });
    const den = n * sxx - sx * sx;
    const pente = den === 0 ? 0 : (n * sxy - sx * sy) / den;
    const origine = (sy - pente * sx) / n;
    const i0 = mes[0].i, i1 = mes[n - 1].i;
    return { ok: true, n, pente, origine, i0, i1, v0: origine + pente * i0, v1: origine + pente * i1 };
  }
  function phrasePente(s, genre, t) {
    const par = genre === 'jour' ? 'par jour' : 'par mois';
    const unite = s.id === 'marge' ? ' pt' : s.id === 'carb' ? ' L' : ' €';
    const d = s.dec || (Math.abs(t.pente) < 10 ? 1 : 0);
    return `tendance ${signe(t.pente, d)}${unite.replace(' ', NBSP)} ${par}`;
  }

  // ---- Synthèse : quatre boîtes ------------------------------------------------------------------------
  function dernier(pts, filtre) { for (let k = pts.length - 1; k >= 0; k--) if (pts[k].v !== null && filtre(pts[k])) return pts[k]; return null; }
  // evolutions : { carb|bout|marge|fdj: { valeur, libelle, periode } }, l'évolution que Brief publie déjà pour le secteur (carte Z2).
  // Aucun calcul local : sans lecture publiée, « non publiée ».
  function synthese(m, idSecteur, idPeriode, objectifs, evolutions) {
    const s = m.secteurs[idSecteur], per = s.periodes[idPeriode];
    if (idSecteur === 'indice') return { indice: true, note: 'Chaque série vaut 100 au premier mois disponible : l\'indice donne une direction, jamais un niveau. Les valeurs réelles sont dans le détail.' };
    const pts = per.pts;
    const der = dernier(pts, () => true), comp = dernier(pts, p => p.etat === 'mesure');
    const sous = p => p.etat === 'partiel' ? `${p.j} j sur ${p.n}` : (per.genre === 'jour' ? 'jour complet' : 'mois complet');
    const obj = objectifs && objectifs[idSecteur], ev = evolutions && evolutions[idSecteur];
    return {
      indice: false,
      boites: [
        { l: 'Dernière période mesurée', v: der ? formater(s, der.v) : 'non mesuré', s: der ? der.lib + ' · ' + sous(der) : '—' },
        { l: 'Dernière période complète', v: comp ? formater(s, comp.v) : 'non mesuré', s: comp ? comp.lib + ' · ' + sous(comp) : 'aucune période complète' },
        { l: 'Évolution comparable', v: ev && ev.valeur ? ev.valeur : 'non publiée', s: ev && ev.valeur ? [ev.libelle, ev.periode].filter(Boolean).join(' · ') : 'aucun moteur ne la publie' },
        { l: 'Objectif officiel', v: obj && obj.valeur !== undefined ? formater(s, obj.valeur) : 'aucun', s: obj && obj.libelle ? obj.libelle : 'non posé' },
      ],
    };
  }

  // ---- Rendu -------------------------------------------------------------------------------------------
  let compteur = 0;
  function pasAxe(etendue) {
    const brut = etendue / 4 || 1, p = Math.pow(10, Math.floor(Math.log10(brut))), q = brut / p;
    return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * p;
  }
  function etiquetteAxe(s, t, indice) {
    if (indice) return fr(t);
    if (s.id === 'marge') return fr(t, 0) + NBSP + '%';
    return Math.abs(t) >= 1000 ? fr(t / 1000, t % 1000 ? 1 : 0) + NBSP + 'k' : fr(t);
  }

  const INFO = 'Tout est lu dans les moteurs existants, rien n\'est recalculé : Carburants et FDJ en moyenne par jour complet (jour en cours exclu), Marge boutique en taux officiel du mois civil, indice en base 100 sur le premier mois disponible. Un mois partiel est hachuré avec « x j sur n » ; un mois sans mesure n\'a pas de barre et n\'est jamais compté à zéro ni interpolé. La tendance est une droite des moindres carrés tracée sur les seules valeurs mesurées affichées, de la première à la dernière, jamais prolongée : c\'est un calcul de présentation, indicatif, qui ne remplace aucun résultat de moteur. L\'évolution est celle que Brief publie déjà pour le secteur (carte Performance), avec sa propre période ; sans lecture publiée, elle dit « non publiée ».';

  function monter(el, mod, options) {
    const opt = options || {};
    const doc = el.ownerDocument;
    const win = doc.defaultView || global;
    const objectifs = opt.objectifs || null, evolutions = opt.evolutions || null;
    const id = 'perf' + (++compteur);
    const etat = { secteur: 'carb', periode: '6m', mode: 'barres', tendance: true, detail: false, plein: false, info: false };
    let voile = null, observateur = null, derniere = null;

    el.innerHTML = `<section class="perf" id="${id}" aria-labelledby="${id}-t">
      <div class="perf-cadre">
        <div class="perf-tete"><div class="perf-tete-l"><h2 class="perf-titre" id="${id}-t">Performance</h2><span class="perf-sp"></span>
          <button type="button" class="perf-ico" data-act="info" aria-expanded="false" aria-controls="${id}-info" title="Méthode">${ICONE_INFO}</button>
          <button type="button" class="perf-ico" data-act="plein" aria-pressed="false" title="Agrandir (Échap pour fermer)">${ICONE_PLEIN}</button></div>
          <div class="perf-pilule perf-secteurs" role="group" aria-label="Secteur"></div></div>
        <div class="perf-commandes">
          <div class="perf-pilule perf-periodes" role="group" aria-label="Période"></div>
          <div class="perf-pilule perf-modes" role="group" aria-label="Représentation"></div>
          <button type="button" class="perf-bascule perf-tendance-b" data-act="tendance" aria-pressed="true"><span class="perf-trait-t" aria-hidden="true"></span>Tendance</button>
          <span class="perf-bascule perf-objectifs-b" aria-disabled="true"><span class="perf-trait-o" aria-hidden="true"></span>Objectifs Tempo<span class="perf-objectifs-etat"></span></span>
        </div>
        <div class="perf-synth" aria-live="polite"></div>
        <div class="perf-zone"><svg class="perf-svg" role="img"></svg><div class="perf-bulle" role="status"></div></div>
        <div class="perf-pied"><div class="perf-legende"></div><button type="button" class="perf-lien" data-act="detail" aria-expanded="false" aria-controls="${id}-det">Valeurs détaillées</button></div>
        <div class="perf-info" id="${id}-info" hidden>${echapper(INFO)}</div>
      </div>
      <div class="perf-detail" id="${id}-det" hidden></div>
    </section>`;
    const $ = sel => el.querySelector(sel);
    const racine = $('.perf'), zone = $('.perf-zone'), svg = $('.perf-svg'), bulle = $('.perf-bulle'), synth = $('.perf-synth');

    function periodeDe(sec, p) { return m().secteurs[sec].periodes[p]; }
    function m() { return mod; }
    function corriger() {
      if (!periodeDe(etat.secteur, etat.periode).raison) return;
      const repli = ['6m', '3m', '40j'].find(p => !periodeDe(etat.secteur, p).raison);
      if (repli) etat.periode = repli;
    }
    function modeEffectif() { return etat.secteur === 'indice' ? 'courbe' : etat.mode; }

    function commandes() {
      $('.perf-secteurs').innerHTML = mod.ordre.map(k => {
        const s = mod.secteurs[k];
        return `<button type="button" data-s="${k}" aria-pressed="${k === etat.secteur}">${s.jeton ? `<span class="perf-pastille perf-c-${s.jeton}"></span>` : ''}${echapper(s.lib)}</button>`;
      }).join('');
      $('.perf-periodes').innerHTML = mod.periodesListe.map(([k, lib]) => {
        const raison = periodeDe(etat.secteur, k).raison;
        return `<button type="button" data-p="${k}" aria-pressed="${k === etat.periode && !raison}"${raison ? ` disabled aria-disabled="true" title="${echapper(raison)}"` : ''}>${lib}</button>`;
      }).join('');
      const ind = etat.secteur === 'indice';
      $('.perf-modes').innerHTML = [['barres', 'Histogramme'], ['courbe', 'Courbe']].map(([k, lib]) => {
        const off = ind && k === 'barres';
        return `<button type="button" data-m="${k}" aria-pressed="${k === modeEffectif()}"${off ? ' disabled aria-disabled="true" title="L\'indice se lit toujours en courbe."' : ''}>${lib}</button>`;
      }).join('');
      const tb = $('.perf-tendance-b');
      tb.setAttribute('aria-pressed', String(etat.tendance && !ind));
      if (ind) { tb.setAttribute('aria-disabled', 'true'); tb.disabled = true; tb.title = 'Pas de tendance sur l\'indice.'; } else { tb.removeAttribute('aria-disabled'); tb.disabled = false; tb.title = 'Droite de tendance indicative.'; }
      const objs = objectifs && objectifs[etat.secteur];
      const ob = $('.perf-objectifs-b');
      ob.setAttribute('aria-disabled', objs ? 'false' : 'true');
      ob.title = objs ? 'Objectif officiel de Tempo.' : 'Aucun objectif officiel posé dans Tempo.';
      $('.perf-objectifs-etat').textContent = objs ? '' : ' · aucun posé';
    }

    function boites() {
      const sy = synthese(mod, etat.secteur, etat.periode, objectifs, evolutions);
      if (sy.indice) { synth.innerHTML = `<div class="perf-note-indice"><span class="perf-l">Lecture complémentaire</span><span class="perf-s">${echapper(sy.note)}</span></div>`; synth.classList.add('perf-synth-indice'); return; }
      synth.classList.remove('perf-synth-indice');
      synth.innerHTML = sy.boites.map(b => `<div class="perf-boite"><span class="perf-l">${echapper(b.l)}</span><span class="perf-v">${echapper(b.v)}</span><span class="perf-s">${echapper(b.s)}</span></div>`).join('');
    }

    function dessiner(anime) {
      const s = mod.secteurs[etat.secteur], per = s.periodes[etat.periode];
      const old = zone.querySelector('.perf-vide'); if (old) old.remove();
      const pied = $('.perf-legende');
      svg.setAttribute('role', 'img');
      if (per.raison) {
        svg.innerHTML = ''; svg.removeAttribute('viewBox'); svg.__cibles = [];
        const msg = doc.createElement('div'); msg.className = 'perf-vide'; msg.textContent = per.raison; zone.appendChild(msg);
        pied.innerHTML = ''; svg.setAttribute('aria-label', `${s.lib} : ${per.raison}`); detail(per, s); return;
      }
      const W = Math.max(240, Math.round(zone.clientWidth)), H = Math.max(120, Math.round(zone.clientHeight));
      const g = { l: 46, r: 14, t: 26, b: 40 };
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const indice = etat.secteur === 'indice', mode = modeEffectif(), jour = per.genre === 'jour';
      const series = indice ? per.series : [{ id: s.id, lib: s.lib, jeton: s.jeton, pts: per.pts }];
      const n = series[0].pts.length, pw = W - g.l - g.r, ph = H - g.t - g.b, bw = pw / n;
      const vals = [].concat(...series.map(x => x.pts.filter(p => p.v !== null).map(p => p.v)));
      const tend = !indice && etat.tendance ? tendance(per.pts) : null;
      let lo = 0, hi = Math.max(...vals, 0);
      if (tend && tend.ok) hi = Math.max(hi, tend.v0, tend.v1);
      if (indice || (s.id === 'marge' && mode === 'courbe')) lo = Math.floor(Math.min(...vals) * 0.92);
      if (indice) { lo = Math.min(lo, 90); hi = Math.max(hi, 110); }
      if (hi <= lo) hi = lo + 1;
      const pas = pasAxe(hi - lo); hi = Math.ceil(hi / pas) * pas; lo = Math.floor(lo / pas) * pas;
      const y = v => g.t + ph - ((v - lo) / (hi - lo)) * ph;
      const cx = i => g.l + bw * i + bw / 2;
      const uid = id + '-' + (++compteur);
      let h = `<defs>${series.map(x => x.jeton ? `<pattern id="${uid}-h-${x.id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="perf-hach-f perf-c-${x.jeton}"/><line x1="0" y1="0" x2="0" y2="6" class="perf-hach-t perf-c-${x.jeton}"/></pattern>` : '').join('')}<clipPath id="${uid}-clip"><rect x="${g.l}" y="${g.t - 2}" width="${pw}" height="${ph + 4}"/></clipPath></defs>`;
      for (let t = lo; t <= hi + 1e-9; t += pas) {
        const yy = y(t);
        h += `<line class="perf-grille" x1="${g.l}" x2="${W - g.r}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/><text class="perf-axe" x="${g.l - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end">${echapper(etiquetteAxe(s, t, indice))}</text>`;
      }
      const unite = indice ? 'indice, base 100 au premier mois disponible' : s.unite + (W < 520 ? '' : ' · ' + (jour ? 'par jour' : s.lecture));
      h += `<text class="perf-axe perf-axe-unite" x="${g.l}" y="12">${echapper(unite)}</text>`;
      if (indice) h += `<line class="perf-cent" x1="${g.l}" x2="${W - g.r}" y1="${y(100).toFixed(1)}" y2="${y(100).toFixed(1)}"/>`;
      const pasEtq = jour ? Math.ceil(n / 6) : 1, base = y(lo), court = !jour && bw < 64;
      series[0].pts.forEach((p, i) => {
        if (i % pasEtq === 0 || i === n - 1) h += `<text class="perf-axe perf-axe-x" x="${cx(i).toFixed(1)}" y="${(base + 14).toFixed(1)}" text-anchor="middle">${echapper(court && !jour ? p.cat.split(' ')[0] : p.cat)}</text>`;
      });
      // Sous le mois : « x j sur n » pour un mois partiel ; sur deux lignes quand la colonne est étroite.
      if (!jour) series[0].pts.forEach((p, i) => {
        if (p.etat !== 'partiel' && p.etat !== 'insuffisant') return;
        const t1 = p.etat === 'partiel' ? `${p.j} j sur ${p.n}` : `${p.j} j : insuffisant`;
        if (bw >= 64 || t1.length <= 8) h += `<text class="perf-note-m" x="${cx(i).toFixed(1)}" y="${(base + 27).toFixed(1)}" text-anchor="middle">${echapper(t1)}</text>`;
        else {
          const [a, b] = p.etat === 'partiel' ? [`${p.j} j`, `sur ${p.n}`] : [`${p.j} j`, 'insuffisant'];
          h += `<text class="perf-note-m" x="${cx(i).toFixed(1)}" y="${(base + 27).toFixed(1)}" text-anchor="middle">${echapper(a)}</text><text class="perf-note-m" x="${cx(i).toFixed(1)}" y="${(base + 37).toFixed(1)}" text-anchor="middle">${echapper(b)}</text>`;
        }
      });
      const cibles = [];
      const classeApp = anime ? ' perf-app' : '';
      const etqList = [];
      series.forEach(x => {
        if (mode === 'barres' && !indice) {
          const larg = Math.min(jour ? 14 : 56, bw * 0.62), r = Math.min(4, larg / 2);
          x.pts.forEach((p, i) => {
            const c = cx(i);
            if (p.v === null) {
              if (!jour) {
                const mot = p.etat === 'insuffisant' ? 'insuffisant' : 'non mesuré';
                h += `<text class="perf-note-m" x="${c.toFixed(1)}" y="${(base - 10).toFixed(1)}" text-anchor="middle">${mot}</text>`;
                cibles.push({ x: c, y: base - 10, html: `<b>${echapper(s.lib)}</b> · ${echapper(p.lib)}<br>${mot}${p.etat === 'insuffisant' ? ` (${p.j} jour${p.j > 1 ? 's' : ''} complet${p.j > 1 ? 's' : ''})` : ''}` });
              }
              return;
            }
            const y1 = y(p.v), y0 = base, hh = Math.max(2, y0 - y1);
            const top = y0 - hh;
            const d = `M${(c - larg / 2).toFixed(1)} ${y0.toFixed(1)}V${(top + r).toFixed(1)}Q${(c - larg / 2).toFixed(1)} ${top.toFixed(1)} ${(c - larg / 2 + r).toFixed(1)} ${top.toFixed(1)}H${(c + larg / 2 - r).toFixed(1)}Q${(c + larg / 2).toFixed(1)} ${top.toFixed(1)} ${(c + larg / 2).toFixed(1)} ${(top + r).toFixed(1)}V${y0.toFixed(1)}Z`;
            const partiel = p.etat === 'partiel';
            h += `<path class="perf-barre perf-c-${x.jeton}${partiel ? ' perf-partiel' : ''}${classeApp}" style="animation-delay:${i * (jour ? 6 : 30)}ms${partiel ? `;fill:url(#${uid}-h-${x.id})` : ''}" d="${d}"/>`;
            if (!jour) etqList.push({ x: c, y: top - 6, t: fr(p.v, s.dec) + (s.id === 'marge' ? NBSP + '%' : '') });
            cibles.push({ x: c, y: top, html: `<b>${echapper(s.lib)}</b> · ${echapper(p.lib)}<br><b>${echapper(formater(s, p.v))}</b>${partiel ? `<br>mois partiel : ${p.j} jours sur ${p.n}` : ''}` });
          });
        } else {
          // Courbe : un trait par suite de points mesurés ; un trou (non mesuré) coupe le trait, jamais d'interpolation.
          let seg = '', prec = null;
          x.pts.forEach((p, i) => {
            if (p.v === null) { prec = null; return; }
            const px = cx(i), py = y(p.v);
            seg += (prec ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1) + ' '; prec = p;
            const partiel = p.etat === 'partiel';
            if (!jour) h += `<circle class="perf-pt perf-c-${x.jeton}${partiel ? ' perf-pt-creux' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/>`;
            else if (i === 0 || x.pts[i - 1].v === null) h += `<circle class="perf-pt perf-c-${x.jeton}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.5"/>`;
            if (!jour && !indice) etqList.push({ x: px, y: py - 10, t: fr(p.v, s.dec) + (s.id === 'marge' ? NBSP + '%' : '') });
            const lib = indice ? `<b>${echapper(x.lib)}</b> · ${echapper(p.lib)}<br>indice <b>${fr(p.v, 0)}</b> · ${echapper(fr(p.brut, SECTEURS[x.id].dec) + SECTEURS[x.id].suf)}` : `<b>${echapper(s.lib)}</b> · ${echapper(p.lib)}<br><b>${echapper(formater(s, p.v))}</b>`;
            cibles.push({ x: px, y: py, html: lib + (partiel ? `<br>mois partiel : ${p.j} jours sur ${p.n}` : '') });
          });
          if (seg) h += `<path class="perf-ligne perf-c-${x.jeton}${classeApp}" d="${seg}" fill="none"/>`;
        }
      });
      // Tendance : au-dessus des barres, sous les valeurs écrites (détourées).
      const lg = [];
      if (!indice) {
        if (mode === 'barres') lg.push(jour ? `<span class="perf-k"><i class="perf-puce perf-c-${s.jeton}"></i>jour complet</span>` : `<span class="perf-k"><i class="perf-puce perf-c-${s.jeton}"></i>mois complet</span><span class="perf-k"><i class="perf-puce perf-puce-h perf-c-${s.jeton}"></i>mois partiel</span>`);
        else lg.push(jour ? `<span class="perf-k"><i class="perf-puce perf-puce-l perf-c-${s.jeton}"></i>par jour</span>` : `<span class="perf-k"><i class="perf-pt-l perf-c-${s.jeton}"></i>mois complet</span><span class="perf-k"><i class="perf-pt-l perf-pt-l-creux perf-c-${s.jeton}"></i>mois partiel</span>`);
        lg.push(`<span class="perf-k perf-k-vide">${jour ? 'trou : jour sans mesure' : (mode === 'courbe' ? 'pas de point : non mesuré' : 'pas de barre : non mesuré')}</span>`);
        if (etat.tendance) {
          if (tend.ok) {
            const x0 = cx(tend.i0), x1 = cx(tend.i1);
            h += `<g clip-path="url(#${uid}-clip)"><line class="perf-tend${classeApp}" x1="${x0.toFixed(1)}" y1="${y(tend.v0).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y(tend.v1).toFixed(1)}"/></g>`;
            const ph2 = phrasePente(s, per.genre, tend);
            cibles.push({ x: x1, y: y(tend.v1), html: `<b>Tendance linéaire</b><br>${echapper(ph2.replace('tendance ', ''))}<br>sur ${tend.n} ${jour ? 'jours' : 'mois'} mesurés, indicative` });
            lg.push(`<span class="perf-k"><svg class="perf-trait-l" width="18" height="8" aria-hidden="true"><line x1="0" y1="4" x2="18" y2="4" class="perf-tend"/></svg>${echapper(ph2)}</span>`);
          } else lg.push(`<span class="perf-k">tendance : ${tend.n} mesure${tend.n > 1 ? 's' : ''}, il en faut 3</span>`);
        }
      } else {
        lg.push(...series.map(x => `<span class="perf-k"><i class="perf-pt-l perf-c-${x.jeton}"></i>${echapper(x.lib)}</span>`));
        lg.push('<span class="perf-k">point creux : mois partiel</span>');
      }
      // Les valeurs écrites ne sont jamais barrées par la tendance : si la droite passe dans la boîte d'une étiquette, l'étiquette monte
      // au-dessus de la droite (ou, faute de place en haut, passe dessous). Boîte estimée : 6,8 px par caractère, 13 px de haut.
      if (tend && tend.ok && etat.tendance && !indice) {
        const xa = cx(tend.i0), xb = cx(tend.i1), ya = y(tend.v0), yb = y(tend.v1);
        const ty = xx => ya + (yb - ya) * ((Math.min(Math.max(xx, xa), xb) - xa) / ((xb - xa) || 1));
        etqList.forEach(e => {
          const demi = e.t.length * 3.4 + 2, gauche = e.x - demi, droite = e.x + demi;
          if (droite < xa - 2 || gauche > xb + 2) return;
          const t1 = ty(gauche), t2 = ty(droite), hautL = Math.min(t1, t2) - 3, basL = Math.max(t1, t2) + 3;
          if (basL < e.y - 11 || hautL > e.y + 2) return;           // la droite ne touche pas la boîte
          const audessus = hautL - 4;                                // base de l'étiquette posée au-dessus de la droite
          e.y = audessus - 11 >= 2 ? audessus : basL + 13;
        });
      }
      h += etqList.map(e => `<text class="perf-etq" x="${e.x.toFixed(1)}" y="${e.y.toFixed(1)}" text-anchor="middle">${echapper(e.t)}</text>`).join('');
      pied.innerHTML = lg.join('');
      svg.innerHTML = h;
      svg.setAttribute('aria-label', `${indice ? 'Indice base 100 : carburants, FDJ et marge boutique' : s.lib + ', ' + s.unite}, ${PERIODES.find(p => p[0] === etat.periode)[1]}`);
      svg.__cibles = cibles;
      derniere = { W, H };
      detail(per, s);
    }

    function detail(per, s) {
      const t = $('.perf-detail');
      if (per.raison) { t.innerHTML = `<p class="perf-detail-msg">${echapper(per.raison)}</p>`; return; }
      if (etat.secteur === 'indice') {
        const cats = per.series[0].pts.map(p => p.lib);
        t.innerHTML = `<table><thead><tr><th scope="col">Série</th>${cats.map(c => `<th scope="col">${echapper(c)}</th>`).join('')}</tr></thead><tbody>${per.series.map(x => `<tr><th scope="row">${echapper(x.lib)}</th>${x.pts.map(p => `<td>${p.v === null ? (p.etat === 'insuffisant' ? 'insuffisant' : 'non mesuré') : echapper('indice ' + fr(p.v, 0) + ' · ' + fr(p.brut, SECTEURS[x.id].dec) + SECTEURS[x.id].suf + (p.etat === 'partiel' ? ` (${p.j} j sur ${p.n})` : ''))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        return;
      }
      const jour = per.genre === 'jour';
      t.innerHTML = `<table><caption class="perf-sr">${echapper(s.lib)}, ${echapper(s.unite)}</caption><thead><tr><th scope="col">${jour ? 'Jour' : 'Mois'}</th><th scope="col">${echapper(s.unite)}</th>${jour ? '' : '<th scope="col">Jours mesurés</th>'}</tr></thead><tbody>${per.pts.map(p => `<tr><th scope="row">${echapper(p.lib)}</th><td>${p.v === null ? (p.etat === 'insuffisant' ? 'insuffisant' : 'non mesuré') : echapper(formater(s, p.v))}</td>${jour ? '' : `<td>${p.j === null ? '—' : p.j + ' sur ' + p.n}</td>`}</tr>`).join('')}</tbody></table>`;
    }

    function tout(anime) { corriger(); commandes(); boites(); dessiner(anime); }

    // ---- Interactions ----
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !el.contains(b) || b.disabled) return;
      if (b.dataset.s) { etat.secteur = b.dataset.s; tout(true); }
      else if (b.dataset.p) { etat.periode = b.dataset.p; tout(true); }
      else if (b.dataset.m) { etat.mode = b.dataset.m; tout(true); }
      else if (b.dataset.act === 'tendance') { etat.tendance = !etat.tendance; tout(true); }
      else if (b.dataset.act === 'detail') {
        etat.detail = !etat.detail; $('.perf-detail').hidden = !etat.detail; b.setAttribute('aria-expanded', String(etat.detail)); b.textContent = etat.detail ? 'Masquer les valeurs' : 'Valeurs détaillées';
      } else if (b.dataset.act === 'info') { etat.info = !etat.info; $('.perf-info').hidden = !etat.info; b.setAttribute('aria-expanded', String(etat.info)); }
      else if (b.dataset.act === 'plein') basculerPlein(!etat.plein);
    });
    function basculerPlein(on) {
      etat.plein = on; racine.classList.toggle('perf-plein', on);
      const b = $('[data-act="plein"]'); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Réduire (Échap)' : 'Agrandir (Échap pour fermer)';
      if (on) { voile = doc.createElement('div'); voile.className = 'perf-voile'; voile.addEventListener('click', () => basculerPlein(false)); doc.body.appendChild(voile); }
      else if (voile) { voile.remove(); voile = null; }
      (win.requestAnimationFrame || (f => f()))(() => dessiner(false));
    }
    function surClavier(e) {
      if (e.key !== 'Escape') return;
      if (etat.plein) basculerPlein(false);
      if (etat.info) { etat.info = false; $('.perf-info').hidden = true; $('[data-act="info"]').setAttribute('aria-expanded', 'false'); }
    }
    doc.addEventListener('keydown', surClavier);
    zone.addEventListener('pointermove', e => {
      const c = svg.__cibles; if (!c || !c.length || !derniere) { bulle.style.opacity = 0; return; }
      const r = svg.getBoundingClientRect(), k = derniere.W / r.width, px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
      let best = null, bd = 1e9;
      c.forEach(t => { const d = Math.abs(t.x - px) + Math.abs(t.y - py) * 0.15; if (d < bd) { bd = d; best = t; } });
      if (!best || Math.abs(best.x - px) > 40) { bulle.style.opacity = 0; return; }
      bulle.innerHTML = best.html; bulle.style.left = Math.min(Math.max(best.x / k, 70), r.width - 70) + 'px'; bulle.style.top = (best.y / k - 10) + 'px'; bulle.style.opacity = 1;
    });
    zone.addEventListener('pointerleave', () => { bulle.style.opacity = 0; });
    if (win.ResizeObserver) { observateur = new win.ResizeObserver(() => dessiner(false)); observateur.observe(zone); }

    tout(true);
    return {
      etat,
      choisir(x) { Object.assign(etat, x || {}); tout(false); },
      redessiner() { dessiner(false); },
      detruire() { doc.removeEventListener('keydown', surClavier); if (observateur) observateur.disconnect(); if (voile) voile.remove(); el.innerHTML = ''; },
    };
  }

  const ICONE_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';
  const ICONE_PLEIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

  global.NexusPerformance = { SECTEURS, PERIODES, modele, tendance, synthese, phrasePente, monter, formater };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusPerformance;
})(typeof window !== 'undefined' ? window : globalThis);
