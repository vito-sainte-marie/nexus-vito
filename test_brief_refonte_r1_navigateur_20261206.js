// Brief, refonte gérant, lot R1 : Zone 1 (en-tête de direction) et Zone 2 (quatre indicateurs), éprouvées dans un vrai navigateur.
// Valeurs fictives. Le code de renderZ2 et majEnteteZ1 est extrait de la page elle-même. Sans Playwright : message et sortie 0.
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible : épreuve navigateur non jouée'); process.exit(0); }
}
const racine = __dirname; const BRIEF = fs.readFileSync(path.join(racine, 'NEXUS-Brief-v1.html'), 'utf8');
const styles = (BRIEF.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
const gab = BRIEF.match(/header\.innerHTML = `([\s\S]*?)`;/)[1].replace('${badgeRole}', '').replace('${echapperZ1(STATION_CONFIG.station_nom)}', 'Station fictive');
const ouverture = BRIEF.match(/<div class="header nx-entete[^>]*id="nexus-header">/)[0];
const code = BRIEF.slice(BRIEF.indexOf('  function echapperZ1'), BRIEF.indexOf('  function renderBrief()'));
const M0 = { etat: 'mesuree', anomalies: [], aConfirmer: [], libelle: null };
const AXES = [
  { id: 'carburants', confiance: 'RÉEL', cible: 'NEXUS-Carburants-Pilotage-v1.html', statut: 'À actualiser', lecture: { performance: { etat: 'mesuree', texte: '−1,8 % en volume sur 7 jours', chiffre: null, reference: null, total: { valeur: 31200, unite: 'L', texte: '31 200 L', periode: '7 jours au 04/12, jour en cours inclus', donneesLe: '2026-12-04', quarts: 21, partielle: false } }, maitrise: { etat: 'non_mesuree', anomalies: [], aConfirmer: [], libelle: 'Contrôle à actualiser', precision: 'Dernier contrôle fiable au 01/12' }, donnees: { date: '2026-12-01', dateVentes: '2026-12-04' } } },
  { id: 'commerce', confiance: 'RÉEL', cible: 'NEXUS-Produits-v1.html', statut: 'Sous contrôle', lecture: { performance: { etat: 'mesuree', texte: '−3,2 % de chiffre d\'affaires par rapport à la période comparable', chiffre: null, reference: null, total: { valeur: 33900, unite: '€', texte: '33 900 €', periode: '10/11 → 30/11', donneesLe: '2026-11-30' } }, maitrise: { etat: 'non_mesuree', anomalies: [], aConfirmer: [], libelle: null }, donnees: { date: '2026-11-30' } } },
  { id: 'marge', confiance: 'RÉEL', cible: 'NEXUS-Scanner-v1.html', statut: 'Non évaluée', lecture: { performance: { etat: 'mesuree', texte: '26,4 % (novembre 2026, partiel : 21 jours sur 30), objectif à définir', chiffre: '26,4 %', reference: 'objectif à définir, novembre 2026, partiel : 21 jours sur 30', total: { valeur: 8950, unite: '€', texte: '8 950 €', periode: 'novembre 2026, partiel : 21 jours sur 30', donneesLe: '2026-11-30', caHt: 33900, caHtTexte: '33 900 €' } }, maitrise: M0, donnees: { date: '2026-11-30' } } },
  { id: 'fdj', confiance: 'RÉEL', cible: 'NEXUS-FDJ-Analyse-v1.html', statut: 'À corriger', lecture: { performance: { etat: 'mesuree', texte: '+12,4 % de chiffre d\'affaires sur 7 jours', chiffre: null, reference: null, total: { valeur: 7850, unite: '€', nature: 'CA grattage', texte: '7 850 €', periode: '7 jours', donneesLe: '2026-12-04' } }, maitrise: { etat: 'mesuree', anomalies: [{ texte: '3 écarts de caisse FDJ non nuls', nombre: 3 }], aConfirmer: [], libelle: null }, donnees: { date: '2026-12-04' } } },
  { id: 'operations', confiance: 'RÉEL', cible: 'NEXUS-Verify-v1.html', statut: 'Sous contrôle', lecture: { performance: { etat: 'sans_objet', texte: null }, maitrise: M0, donnees: { date: null } } }
];
const AXES_VIDES = AXES.map(a => ({ ...a, statut: 'Données insuffisantes', lecture: { performance: { etat: 'non_mesuree', texte: null, chiffre: null, reference: null, total: null }, maitrise: { etat: 'non_mesuree', anomalies: [], aConfirmer: [], libelle: null }, donnees: { date: null } } }));
const brief = (axes) => ({ axes, periodeLabel: 'Période analysée : 10 nov. – 30 nov.', periodeAffichage: { debut: '2026-11-10', fin: '2026-11-30' }, lectures: { fiabilite: { secteursMesures: 4, totalSecteurs: 5 } } });
const page = (b) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-entete.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script>' + styles + '</head><body><div class="phone">' + ouverture + gab + '</div><div id="racine"></div><button id="btnGenererRapport" type="button">Générer mon rapport</button>' +
  '<script src="nexus-badge-etat.js"></script><script>let FUSEAU_STATION = "America/Martinique"; const etatStatut = s => ({ badge: NexusBadgeEtat.neutre(s) }); function iconeSecteur() { return ""; }\n' + code + '\nwindow.__b = ' + JSON.stringify(b) + '; window.__clics = 0; document.getElementById("btnGenererRapport").addEventListener("click", () => window.__clics++); majEnteteZ1(window.__b); document.getElementById("racine").innerHTML = renderZ2(window.__b);</script></body></html>';
(async () => {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0].replace(/^\//, '');
    if (u === 'plein') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(page(brief(AXES))); }
    if (u === 'vide') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(page(brief(AXES_VIDES))); }
    if (u === 'vide-sans-carburants') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(page(brief(AXES.filter(a => a.id !== 'carburants')))); }
    const f = path.join(racine, u.startsWith('assets/') ? u : path.basename(u));
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port; let n = 0; const ok = (c, m) => { if (!c) throw new Error(m); n++; };
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); return; }
  try {
    for (const theme of ['sombre', 'jour']) for (const [w, h] of [[1280, 800], [375, 812]]) {
      const p = await nav.newPage({ viewport: { width: w, height: h }, });
      await p.addInitScript((th) => { try { localStorage.setItem('nexus_theme', th); } catch (e) {} }, theme);
      const lib = `${theme === 'sombre' ? 'Nuit' : 'Jour'} ${w}`;
      const contraste = (sel, fondSel) => p.evaluate(([s, f]) => {
        const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = ([r, g, b]) => { const u = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * u[0] + 0.7152 * u[1] + 0.0722 * u[2]; };
        const el = document.querySelector(s), fe = document.querySelector(f);
        const t = rgb(getComputedStyle(el).color), bgc = rgb(getComputedStyle(fe).backgroundColor);
        const a = bgc.length > 3 ? bgc[3] : 1; const worst = [255, 255, 255]; // pire fond possible derrière un fond translucide : blanc
        const b = [0, 1, 2].map(i => bgc[i] * a + worst[i] * (1 - a));
        const l1 = lum(t), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }, [sel, fondSel]);
      await p.goto(`http://localhost:${port}/plein`);
      await p.waitForTimeout(300);
      if (process.env.CAPTURES_DIR) await p.addStyleTag({ content: '#btnGenererRapport{display:none}' });
      if (process.env.CAPTURES_DIR) await p.screenshot({ path: path.join(process.env.CAPTURES_DIR, `r2-${theme === 'sombre' ? 'nuit' : 'jour'}-${w}.png`) });
      ok(await p.evaluate(() => document.documentElement.getAttribute('data-theme')) === theme, lib + ' : thème appliqué');
      const m = await p.evaluate(() => {
        const r = s => document.querySelector(s).getBoundingClientRect();
        const cartes = [...document.querySelectorAll('.z2-carte')];
        return {
          nb: cartes.length, ordre: cartes.map(c => c.dataset.indicateur),
          valeurs: cartes.map(c => c.querySelector('.z2-valeur').textContent), libs: cartes.map(c => c.querySelector('.z2-lib').childNodes[0].textContent), periodes: cartes.map(c => c.querySelector('.z2-periode').childNodes[0].textContent),
          badges: cartes.map(c => c.querySelector('[data-z2="maitrise"]').textContent.trim()), donnees: cartes.map(c => c.querySelector('[data-z2="donnees"]').textContent), petits: cartes.map(c => [...c.querySelectorAll('.z2-petit')].map(e => e.textContent)), liens: cartes.map(c => c.querySelector('.z2-det a').getAttribute('href')),
          haut: r('#nexus-header'), basCartes: Math.max(...cartes.map(c => c.getBoundingClientRect().bottom)), hautCarte1: cartes[0].getBoundingClientRect().top, hautCartes: cartes.map(c => c.getBoundingClientRect().top),
          defil: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          z1: { periode: document.getElementById('z1Periode').textContent, maj: document.getElementById('z1Maj').textContent, lib: document.getElementById('z1Maj').previousElementSibling.textContent, cov: document.getElementById('z1TxtCouverture').textContent, arc: document.getElementById('z1Arc').getAttribute('stroke-dasharray'), pdfOff: document.getElementById('btnPdfZ1').disabled, station: document.getElementById('z1Station').textContent, h1: document.querySelectorAll('h1').length, titre: getComputedStyle(document.querySelector('.nx-titre')).fontSize },
          visuel: getComputedStyle(document.querySelector('#nexus-header'), '::before').backgroundImage,
          debordeCarte: cartes.some(c => c.scrollWidth > c.clientWidth + 1),
        };
      });
      ok(m.nb === 4 && m.ordre.join() === 'carburants,commerce,marge,fdj', lib + ' : quatre cartes, dans l\'ordre Carburants, Boutique, Marge boutique, FDJ');
      ok(m.valeurs.join('|') === '31 200 L|33 900 €|26,4 %|7 850 €', lib + ' : résultat commercial = total rendu par le moteur (' + m.valeurs.join('|') + ')');
      ok(m.libs[0] === '−1,8 % en volume sur 7 jours' && m.libs[1].startsWith('−3,2 % de chiffre d\'affaires par rapport') && m.libs[2] === 'marge brute 8 950 € · objectif à définir' && m.libs[3] === '+12,4 % de chiffre d\'affaires sur 7 jours', lib + ' : évolution inchangée par rapport à R1, sens écrit en clair (' + m.libs.join(' | ') + ')');
      ok(m.periodes.join('|') === '7 jours au 04/12, jour en cours inclus|10/11 → 30/11|novembre 2026, partiel : 21 jours sur 30|7 jours', lib + ' : période propre à chaque carte (' + m.periodes.join('|') + ')');
      ok(m.badges.join('|') === 'Contrôle à actualiser|Maîtrise non mesurée|Aucune anomalie confirmée|3 écarts de caisse FDJ non nuls', lib + ' : le badge porte la maîtrise seule (' + m.badges.join('|') + ')');
      ok(m.donnees.join('|') === 'Données au 04/12|Données au 30/11|Données au 30/11|Données au 04/12', lib + ' : fiabilité de la donnée (Données au jj/mm)');
      ok(m.petits[0].join('|') === 'litrage de 21 quarts sur 7 jours' && m.petits[1].join('|') === 'Panier moyen : non disponible' && m.petits[2].includes('marge brute / CA HT, résultat officiel du mois') && m.petits[2].includes('CA HT de référence : 33 900 €') && m.petits[3].join('|') === 'Tirage : non disponible (le moteur lit le grattage)', lib + ' : mentions en petit (quarts, définition de la marge, panier moyen et tirage non disponibles)');
      ok(await p.evaluate(() => [...document.querySelectorAll('.z2-carte')].map(c => (c.querySelector('[data-z2="nature"]') || {}).textContent || '').join('|')) === '|||CA grattage', lib + ' : la carte FDJ dit « CA grattage », les autres ne portent pas de nature');
      ok(m.liens.join('|') === 'NEXUS-Carburants-Pilotage-v1.html|NEXUS-Produits-v1.html|NEXUS-Scanner-v1.html|NEXUS-FDJ-Analyse-v1.html', lib + ' : chaque carte garde son lien vers la page du secteur');
      ok(m.z1.periode === '10 nov. – 30 nov.' && /^Données : 4 secteurs sur 5$/.test(m.z1.cov) && m.z1.arc.startsWith('70.4') && !m.z1.pdfOff && m.z1.station === 'Station fictive' && m.z1.maj === '04/12' && m.z1.lib === 'Données au', lib + ' : station, période, date des données la plus récente (04/12), couverture, PDF actif');
      ok(m.z1.h1 === 1 && m.z1.titre === (w >= 641 ? '56px' : '40px'), lib + ' : un seul h1, titre ' + m.z1.titre);
      ok(/brief-entete-(1600|900)\.webp/.test(m.visuel), lib + ' : visuel d\'en-tête présent (' + (w >= 900 ? '1600' : '900') + ')');
      ok(m.defil <= 0 && !m.debordeCarte, lib + ' : aucun débordement horizontal');
      if (w >= 900) ok(m.basCartes <= h, lib + ' : en-tête et quatre cartes visibles sans défiler (bas des cartes à ' + Math.round(m.basCartes) + ' px)');
      else ok(m.hautCarte1 < h - 40 && m.haut.bottom <= m.hautCarte1, lib + ' : en-tête complet puis haut de la première carte visible (' + Math.round(m.hautCarte1) + ' px)');
      // R1-b : le bouton Menu garde un fond sombre quasi opaque, même sur la partie claire du visuel ; R1-c : contraste du texte secondaire de Z2
      const alpha = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.nx-entete--direction .menu-btn')).backgroundColor.match(/[\d.]+/g).map(Number); return c.length > 3 ? c[3] : 1; });
      ok(alpha >= 0.6, lib + ' : bouton Menu sur fond sombre opaque (opacité ' + alpha + ')');
      ok(await contraste('.nx-entete--direction .menu-btn', '.nx-entete--direction .menu-btn') >= 4.5, lib + ' : texte du bouton Menu lisible même sur fond blanc derrière');
      for (const s of ['.z2-lib', '.z2-periode']) { const c = await contraste(s, '.z2-carte'); ok(c >= 4.5, lib + ' : contraste de ' + s + ' = ' + c.toFixed(2) + ' (≥ 4,5)'); }
      // le bouton PDF de l'en-tête déclenche le bouton existant, sans autre logique
      await p.click('#btnPdfZ1'); ok(await p.evaluate(() => window.__clics) === 1, lib + ' : le bouton Rapport PDF de l\'en-tête déclenche le rapport actuel');
      // Données insuffisantes : jamais un zéro
      await p.goto(`http://localhost:${port}/vide`); await p.waitForTimeout(200);
      const t = await p.evaluate(() => [...document.querySelectorAll('.z2-carte')].map(c => c.querySelector('.z2-valeur').textContent + '|' + c.querySelector('.z2-periode').childNodes[0].textContent));
      ok(t.length === 4 && t.every(x => x === 'non mesuré|période non précisée'), lib + ' : non mesuré, période non précisée, jamais un zéro');
      { const c = await contraste('.z2-vide', '.z2-carte'); ok(c >= 4.5, lib + ' : contraste de « non mesuré » = ' + c.toFixed(2) + ' (≥ 4,5)'); }
      ok(await p.evaluate(() => document.getElementById('z1Maj').textContent) === 'non disponible', lib + ' : sans date de donnée, « non disponible »');
      await p.goto(`http://localhost:${port}/vide-sans-carburants`); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.querySelectorAll('.z2-carte').length) === 3, lib + ' : un indicateur que le site ne porte pas n\'est pas affiché');
      await p.close();
    }
    console.log('OK — refonte Brief R1 (navigateur) : ' + n + ' vérifications, 1280 et 375 px, Jour et Nuit');
  } catch (e) { console.error('ÉCHEC — ' + e.message); process.exitCode = 1; }
  finally { await nav.close(); srv.close(); }
})();
