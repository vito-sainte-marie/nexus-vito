// Section « Pompes » de Paramètres station (MULTISITE lot A, sur le lot P : table station_pompes, colonne station_config.decenium_lignes).
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 3. Même gabarit que nexus-parametres-station-cuves.js :
// ce module porte tout de la section (lecture, rendu, écriture) ; la page ne fait que le monter. Tout le texte vient de nexus-vocabulaire-pompes.js.
//
// Trois cartes : les pompes déclarées avec leurs produits ; les lignes de la fenêtre Decenium (position, libellé, nombre de chiffres, lignes sans pompe repliées) ;
// l'aperçu « Voici ce que verra l'employé » (seules les lignes qui ont une pompe).
//
// Règles :
//   - les pompes sont DÉCLARÉES : rien n'est déduit du nombre de lignes de Decenium ; chaque pistolet est une ligne de station_pompes (pompe, produit) ;
//   - écriture : station_pompes (insert, update des quatre colonnes ouvertes, delete) et station_config.decenium_lignes, rien d'autre ;
//   - un pistolet qui a des relevés ne se retire pas, un nombre de chiffres utilisé par des relevés ne change pas : c'est la base qui refuse (clé étrangère), l'écran le dit ;
//   - aucune écriture ne se fait sans validation ; une erreur d'écriture n'est jamais un succès ; l'état affiché est TOUJOURS relu de la base après une écriture, réussie ou non ;
//   - aucun repli : une lecture en échec n'est pas « aucune pompe » (message, aucun formulaire) ;
//   - sans droit d'écriture, la section se lit sans bouton.
(function (global) {
  'use strict';
  const COLONNES = 'pompe, produit, rang_physique, position_decenium, ligne_decenium, chiffres_decenium';
  const CHIFFRES_PAR_DEFAUT = 7;   // nouvelle ligne : le maximum de Decenium, modifiable ensuite ligne par ligne (jamais déduit du produit)
  const V = function () { return global.NexusVocabPompes; };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const entier = function (x) { const n = Number(x); return Number.isInteger(n) ? n : null; };

  function normaliser(data) {
    return (data || []).map(function (l) {
      return { pompe: Number(l.pompe), produit: String(l.produit), rang: Number(l.rang_physique), position: Number(l.position_decenium),
        ligne: l.ligne_decenium == null || String(l.ligne_decenium).trim() === '' ? null : String(l.ligne_decenium).trim(), chiffres: Number(l.chiffres_decenium) };
    });
  }
  function groupes(lignes) {
    const num = [];
    lignes.forEach(function (l) { if (num.indexOf(l.pompe) === -1) num.push(l.pompe); });
    num.sort(function (a, b) { return a - b; });
    return num.map(function (n) { return { pompe: n, pistolets: lignes.filter(function (l) { return l.pompe === n; }).sort(function (a, b) { return a.rang - b.rang; }) }; });
  }
  const libelleLigne = function (l) { return l.ligne || (l.pompe + ' ' + l.produit); };
  function positionLibre(lignes, deja) {
    const pris = {}; lignes.forEach(function (l) { pris[l.position] = 1; }); (deja || []).forEach(function (p) { pris[p] = 1; });
    let n = 1; while (pris[n]) n++; return n;
  }
  // Positions de 1 à fenetre qu'aucune pompe ne porte, en plages [de, a].
  function plagesSansPompe(lignes, fenetre) {
    if (fenetre == null) return [];
    const pris = {}; lignes.forEach(function (l) { pris[l.position] = 1; });
    const res = []; let debut = null;
    for (let p = 1; p <= fenetre + 1; p++) {
      const libre = p <= fenetre && !pris[p];
      if (libre && debut === null) debut = p;
      if (!libre && debut !== null) { res.push([debut, p - 1]); debut = null; }
    }
    return res;
  }
  const codes = function (g) { return g.pistolets.map(function (l) { return l.produit; }).join(' · '); };

  function carte(contenu) { return '<div class="card">' + contenu + '</div>'; }
  function err(msg) { return msg ? '<div class="note" role="alert" style="color:var(--amber)">' + esc(msg) + '</div>' : ''; }
  function btn(act, texte, extra, primaire, desact) { return '<button type="button" class="btn ' + (primaire ? 'btn-primary' : 'btn-secondary') + '" data-act="' + act + '"' + (extra || '') + (desact ? ' disabled' : '') + '>' + esc(texte) + '</button>'; }
  function chip(act, texte, actif, extra) { return '<button type="button" class="role-chip' + (actif ? ' actif' : '') + '" data-act="' + act + '"' + (extra || '') + ' aria-pressed="' + !!actif + '">' + esc(texte) + '</button>'; }

  function htmlPompes(etat) {
    const L = V(), P = L.pompes, E = L.edition;
    let h = '<div class="section-label">' + esc(P.titre) + '</div><div class="tr-title">' + esc(P.question) + '</div>';
    const ed = etat.edition && etat.edition.type === 'pompe' ? etat.edition : null;
    if (ed) {
      h = '<div class="section-label">' + esc(P.pompe(ed.pompe)) + '</div><div class="tr-title">' + esc(E.question) + '</div>' + err(ed.erreur);
      ed.pistolets.forEach(function (p, i) {
        h += '<div class="tr-title" style="margin-top:10px">' + esc(E.pistolet(i + 1)) + '</div><div class="role-chip-row" role="group" aria-label="' + esc(E.pistolet(i + 1)) + '">'
          + L.ordreProduits.map(function (c) { return chip('produit', L.produits[c], p.produit === c, ' data-i="' + i + '" data-v="' + c + '"'); }).join('') + '</div>'
          + (ed.pistolets.length > 1 ? btn('retirer-pistolet', E.retirer, ' data-i="' + i + '"', false, etat.enCours) : '');
      });
      h += '<div class="note">' + esc(E.avertissementRelevés) + '</div>';
      if (ed.pistolets.length < L.ordreProduits.length) h += btn('ajouter-pistolet', E.ajouterPistolet, '', false, etat.enCours);
      return h + btn('enregistrer-pompe', etat.enCours ? L.ecriture.enCours : E.enregistrer, '', true, etat.enCours) + btn('annuler', L.annuler, '', false, etat.enCours);
    }
    const gs = groupes(etat.lignes);
    if (!gs.length) {
      h += '<div class="note">' + esc(P.vide) + '</div>';
    } else {
      h += '<div class="note">' + esc(P.compte(gs.length)) + '</div>';
      gs.forEach(function (g) {
        h += '<div class="toggle-row"><div class="tr-text"><div class="tr-title">' + esc(P.pompe(g.pompe)) + '</div><div class="tr-desc">' + esc(codes(g)) + '</div></div>'
          + (etat.ro ? '' : btn('modifier-pompe', P.modifier, ' data-n="' + g.pompe + '"', false, etat.enCours)) + '</div>';
      });
    }
    if (!etat.ro) h += btn('ajouter-pompe', P.ajouter, '', false, etat.enCours);
    return h;
  }

  function htmlDecenium(etat) {
    const L = V(), D = L.decenium;
    const ed = etat.edition;
    if (ed && ed.type === 'fenetre') {
      return '<div class="section-label">' + esc(D.fenetreTitre) + '</div><div class="tr-title">' + esc(D.fenetreQuestion) + '</div>' + err(ed.erreur)
        + '<div class="row"><label for="pomFenetre">' + esc(D.fenetreChamp) + '</label><input type="number" inputmode="numeric" min="1" step="1" id="pomFenetre" value="' + esc(ed.valeur) + '"></div>'
        + btn('enregistrer-fenetre', etat.enCours ? L.ecriture.enCours : D.fenetreEnregistrer, '', true, etat.enCours) + btn('annuler', L.annuler, '', false, etat.enCours);
    }
    if (ed && ed.type === 'ligne') {
      const l = ed.cible, calcule = l.pompe + ' ' + l.produit;
      const chiffresPossibles = [6, 7]; if (chiffresPossibles.indexOf(ed.chiffres) === -1) chiffresPossibles.push(ed.chiffres);
      return '<div class="section-label">' + esc(D.ligneTitre(l.position)) + '</div><div class="tr-title">' + esc(D.ligneQuestion) + '</div>' + err(ed.erreur)
        + '<div class="row"><label for="pomLignePos">' + esc(D.position) + '</label><input type="number" inputmode="numeric" min="1" step="1" id="pomLignePos" value="' + esc(ed.position) + '"></div>'
        + '<div class="tr-desc">' + esc(D.libelleCalcule) + '</div><div class="tr-title">' + esc(calcule) + '</div>'
        + '<div class="row"><label for="pomLigneAutre">' + esc(D.autreLigneChamp) + '</label><input type="text" id="pomLigneAutre" maxlength="20" autocomplete="off" value="' + esc(ed.ligne) + '"></div>'
        + '<div class="note">' + esc(D.autreLigneAide) + '</div>'
        + '<div class="tr-title">' + esc(D.chiffresChamp) + '</div><div class="role-chip-row" role="group" aria-label="' + esc(D.chiffresChamp) + '">'
        + chiffresPossibles.sort(function (a, b) { return a - b; }).map(function (n) { return chip('chiffres', String(n), ed.chiffres === n, ' data-v="' + n + '"'); }).join('') + '</div>'
        + btn('enregistrer-ligne', etat.enCours ? L.ecriture.enCours : D.enregistrer, '', true, etat.enCours) + btn('annuler', L.annuler, '', false, etat.enCours);
    }
    const lignes = etat.lignes.slice().sort(function (a, b) { return a.position - b.position; });
    let h = '<div class="section-label">' + esc(D.titre) + '</div><div class="tr-title">' + esc(D.question) + '</div>'
      + '<div class="note">' + esc(etat.fenetre != null ? D.compte(etat.fenetre) : D.compteInconnu(lignes.length)) + '</div>'
      + (etat.ro ? '' : btn('modifier-fenetre', D.modifier, '', false, etat.enCours));
    lignes.forEach(function (l) {
      const autre = l.ligne && l.ligne !== l.pompe + ' ' + l.produit;
      h += '<div class="toggle-row"><div class="tr-text"><div class="tr-title">' + esc(l.position + '  ' + libelleLigne(l)) + '</div><div class="tr-desc">' + esc(D.pompeProduit(l.pompe, l.produit)) + ' · ' + esc(D.chiffres(l.chiffres)) + '</div>'
        + (autre ? '<div class="tr-desc">' + esc(D.autreLigne) + ' : ' + esc(D.autreLigneDetail(l.pompe, l.produit)) + '</div>' : '') + '</div>'
        + (etat.ro ? '' : btn('modifier-ligne', D.modifier, ' data-p="' + l.pompe + '" data-pr="' + esc(l.produit) + '"', false, etat.enCours)) + '</div>';
    });
    plagesSansPompe(etat.lignes, etat.fenetre).forEach(function (pl) { h += '<div class="note">' + esc(D.sansPompe(pl[0], pl[1])) + '</div>'; });
    return h;
  }

  function htmlApercu(etat) {
    const A = V().apercu;
    const lignes = etat.lignes.slice().sort(function (a, b) { return a.position - b.position; });
    return '<div class="section-label">' + esc(A.titre) + '</div><div class="tr-title">' + esc(A.question) + '</div><div class="note">' + esc(A.detail) + '</div>'
      + lignes.map(function (l) { return '<div class="toggle-row"><div class="tr-text"><div class="tr-title">' + esc(libelleLigne(l)) + '</div><div class="tr-desc">' + esc(A.valeurs) + '</div></div></div>'; }).join('')
      + '<div class="note">' + esc(etat.fenetre != null ? A.total(lignes.length, etat.fenetre) : A.totalSimple(lignes.length)) + '</div>';
  }

  // Le HTML de la section pour un état donné. Fonction pure : testée sans navigateur.
  function html(etat) {
    const L = V();
    if (etat.illisible) return carte('<div class="section-label">' + esc(L.pompes.titre) + '</div>' + err(L.illisible));
    let h = '';
    if (etat.message) h += '<div class="note" role="' + (etat.messageOk ? 'status' : 'alert') + '"' + (etat.messageOk ? '' : ' style="color:var(--amber)"') + '>' + esc(etat.message) + '</div>';
    h += carte(htmlPompes(etat));
    if (etat.lignes.length) h += carte(htmlDecenium(etat)) + carte(htmlApercu(etat));
    if (etat.ro) h += '<div class="note">' + esc(L.lectureSeule) + '</div>';
    return h;
  }

  async function lire(client, siteId) {
    try {
      const r = await Promise.all([client.from('station_pompes').select(COLONNES).eq('site', siteId), client.from('station_config').select('decenium_lignes').eq('site', siteId).maybeSingle()]);
      const p = r[0], c = r[1];
      if (!p || p.error || !Array.isArray(p.data) || (c && c.error)) return { ok: false };
      const f = c && c.data && c.data.decenium_lignes != null ? Number(c.data.decenium_lignes) : null;
      return { ok: true, lignes: normaliser(p.data), fenetre: Number.isInteger(f) && f >= 1 ? f : null };
    } catch (e) { return { ok: false }; }
  }

  // Message d'une erreur d'écriture de la base : on dit ce que la base a refusé, jamais un succès.
  function causeEcriture(error, contexte) {
    const code = error && error.code, msg = String((error && error.message) || '');
    const L = V();
    if (/POSITION_HORS_FENETRE/.test(msg)) return L.decenium.positionHorsFenetre;
    if (code === '23505') return contexte === 'ligne' ? L.decenium.positionDouble : L.ecriture.echec;
    if (code === '23503') return contexte === 'ligne' ? L.decenium.chiffresVerrou : L.edition.avecReleves;
    return L.ecriture.echec;
  }

  // Écritures. Chacune rend { ok:true } ou { ok:false, erreur } (erreur : l'objet de la base).
  async function supprimerPistolet(client, site, pompe, produit) {
    try { const r = await client.from('station_pompes').delete().eq('site', site).eq('pompe', pompe).eq('produit', produit); return r && r.error ? { ok: false, erreur: r.error } : { ok: true }; } catch (e) { return { ok: false, erreur: e }; }
  }
  async function ajouterPistolets(client, lignes) {
    try { const r = await client.from('station_pompes').insert(lignes); return r && r.error ? { ok: false, erreur: r.error } : { ok: true }; } catch (e) { return { ok: false, erreur: e }; }
  }
  async function modifierLigne(client, site, cible, valeurs) {
    try { const r = await client.from('station_pompes').update(valeurs).eq('site', site).eq('pompe', cible.pompe).eq('produit', cible.produit); return r && r.error ? { ok: false, erreur: r.error } : { ok: true }; } catch (e) { return { ok: false, erreur: e }; }
  }
  async function ecrireFenetre(client, site, n) {
    try { const r = await client.from('station_config').upsert({ site: site, decenium_lignes: n, updated_at: new Date().toISOString() }, { onConflict: 'site' }); return r && r.error ? { ok: false, erreur: r.error } : { ok: true }; } catch (e) { return { ok: false, erreur: e }; }
  }

  // Lit les champs du formulaire en cours dans l'édition (avant tout clic).
  function lireDom(zone, ed) {
    if (!ed) return;
    const champ = function (id) { return zone.querySelector ? zone.querySelector('#' + id) : null; };
    if (ed.type === 'ligne') { const p = champ('pomLignePos'), a = champ('pomLigneAutre'); if (p) ed.position = p.value; if (a) ed.ligne = a.value; }
    if (ed.type === 'fenetre') { const f = champ('pomFenetre'); if (f) ed.valeur = f.value; }
  }

  // o : { zone, client, siteId, droitEcriture }
  async function monter(o) {
    const L = V(), zone = o.zone;
    const etat = { lignes: [], fenetre: null, ro: !o.droitEcriture, illisible: false, edition: null, enCours: false, message: null, messageOk: false };
    const rendre = function () { zone.innerHTML = html(etat); };
    const recharger = async function () {
      const r = await lire(o.client, o.siteId);
      if (!r.ok) { etat.illisible = true; etat.edition = null; return false; }
      etat.illisible = false; etat.lignes = r.lignes; etat.fenetre = r.fenetre; return true;
    };
    zone.innerHTML = '<div class="note">' + esc(L.chargement) + '</div>';
    await recharger(); rendre();

    // Termine une série d'écritures : l'état affiché est relu de la base, succès ou non.
    const terminer = async function (echec, ecrit) {
      await recharger();
      etat.enCours = false;
      if (echec) { etat.edition = null; etat.message = echec + (ecrit ? ' ' + L.ecriture.partiel : ''); etat.messageOk = false; }
      else { etat.edition = null; etat.message = L.ecriture.enregistre; etat.messageOk = true; }
      rendre();
    };

    const enregistrerPompe = async function () {
      const ed = etat.edition; if (!ed || etat.enCours || etat.ro) return;
      const produits = ed.pistolets.map(function (p) { return p.produit; });
      if (!produits.length) { ed.erreur = L.edition.aucunPistolet; rendre(); return; }
      if (produits.some(function (p) { return !p || L.ordreProduits.indexOf(p) === -1; })) { ed.erreur = L.edition.produitManquant; rendre(); return; }
      if (new Set(produits).size !== produits.length) { ed.erreur = L.edition.doublon; rendre(); return; }
      etat.enCours = true; etat.message = null; rendre();
      const existants = etat.lignes.filter(function (l) { return l.pompe === ed.pompe; });
      const retires = existants.filter(function (l) { return produits.indexOf(l.produit) === -1; });
      const ajoutes = produits.filter(function (p) { return !existants.some(function (l) { return l.produit === p; }); });
      let ecrit = false;
      for (const l of retires) {
        const w = await supprimerPistolet(o.client, o.siteId, l.pompe, l.produit);
        if (!w.ok) return terminer(causeEcriture(w.erreur, 'pompe'), ecrit);
        ecrit = true;
      }
      if (ajoutes.length) {
        const restantes = etat.lignes.filter(function (l) { return !retires.some(function (r) { return r.pompe === l.pompe && r.produit === l.produit; }); });
        let rang = existants.reduce(function (m, l) { return Math.max(m, l.rang); }, 0);
        const prises = []; const nouvelles = [];
        ajoutes.forEach(function (p) { const pos = positionLibre(restantes, prises); prises.push(pos); rang++; nouvelles.push({ site: o.siteId, pompe: ed.pompe, produit: p, rang_physique: rang, position_decenium: pos, chiffres_decenium: CHIFFRES_PAR_DEFAUT }); });
        const maxPos = nouvelles.reduce(function (m, n) { return Math.max(m, n.position_decenium); }, 0);
        if (etat.fenetre != null && maxPos > etat.fenetre) {   // une nouvelle ligne a besoin de sa place dans la fenêtre : on l'allonge, c'est la même configuration
          const wf = await ecrireFenetre(o.client, o.siteId, maxPos);
          if (!wf.ok) return terminer(causeEcriture(wf.erreur, 'pompe'), ecrit);
          ecrit = true;
        }
        const wi = await ajouterPistolets(o.client, nouvelles);
        if (!wi.ok) return terminer(causeEcriture(wi.erreur, 'pompe'), ecrit);
      }
      return terminer(null, true);
    };

    const enregistrerLigne = async function () {
      const ed = etat.edition; if (!ed || etat.enCours || etat.ro) return;
      const cible = ed.cible, D = L.decenium;
      const pos = entier(String(ed.position).trim() === '' ? NaN : ed.position);
      if (pos === null || pos < 1) { ed.erreur = D.positionInvalide; rendre(); return; }
      if (etat.lignes.some(function (l) { return l.position === pos && !(l.pompe === cible.pompe && l.produit === cible.produit); })) { ed.erreur = D.positionDouble; rendre(); return; }
      if (etat.fenetre != null && pos > etat.fenetre) { ed.erreur = D.positionHorsFenetre; rendre(); return; }
      let autre = String(ed.ligne == null ? '' : ed.ligne).trim();
      if (autre.length > 20) { ed.erreur = D.autreLigneInvalide; rendre(); return; }
      if (autre === cible.pompe + ' ' + cible.produit) autre = '';
      const valeurs = {};
      if (pos !== cible.position) valeurs.position_decenium = pos;
      if ((autre || null) !== (cible.ligne || null)) valeurs.ligne_decenium = autre || null;
      if (ed.chiffres !== cible.chiffres) valeurs.chiffres_decenium = ed.chiffres;
      if (!Object.keys(valeurs).length) { etat.edition = null; rendre(); return; }
      etat.enCours = true; etat.message = null; rendre();
      const w = await modifierLigne(o.client, o.siteId, cible, valeurs);
      return terminer(w.ok ? null : causeEcriture(w.erreur, 'ligne'), false);
    };

    const enregistrerFenetre = async function () {
      const ed = etat.edition; if (!ed || etat.enCours || etat.ro) return;
      const n = entier(String(ed.valeur).trim() === '' ? NaN : ed.valeur), D = L.decenium;
      if (n === null || n < 1) { ed.erreur = D.fenetreInvalide; rendre(); return; }
      const maxPos = etat.lignes.reduce(function (m, l) { return Math.max(m, l.position); }, 0);
      if (n < maxPos) { ed.erreur = D.fenetreTrop; rendre(); return; }
      etat.enCours = true; etat.message = null; rendre();
      const w = await ecrireFenetre(o.client, o.siteId, n);
      return terminer(w.ok ? null : causeEcriture(w.erreur, 'fenetre'), false);
    };

    zone.addEventListener('click', function (ev) {
      const b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b || etat.ro || etat.illisible || etat.enCours) return;
      lireDom(zone, etat.edition);
      const act = b.getAttribute('data-act'), a = function (k) { return b.getAttribute(k); };
      const ed = etat.edition;
      if (act === 'annuler') { etat.edition = null; etat.message = null; }
      else if (act === 'ajouter-pompe') { const n = etat.lignes.reduce(function (m, l) { return Math.max(m, l.pompe); }, 0) + 1; etat.edition = { type: 'pompe', pompe: n, pistolets: [{ produit: null }], erreur: null }; etat.message = null; }
      else if (act === 'modifier-pompe') { const n = Number(a('data-n')); etat.edition = { type: 'pompe', pompe: n, pistolets: etat.lignes.filter(function (l) { return l.pompe === n; }).sort(function (x, y) { return x.rang - y.rang; }).map(function (l) { return { produit: l.produit }; }), erreur: null }; etat.message = null; }
      else if (act === 'produit' && ed && ed.type === 'pompe') { const i = Number(a('data-i')), v = a('data-v'); if (ed.pistolets[i] && L.ordreProduits.indexOf(v) !== -1) { ed.pistolets[i].produit = v; ed.erreur = null; } }
      else if (act === 'ajouter-pistolet' && ed && ed.type === 'pompe') { if (ed.pistolets.length < L.ordreProduits.length) ed.pistolets.push({ produit: null }); }
      else if (act === 'retirer-pistolet' && ed && ed.type === 'pompe') { ed.pistolets.splice(Number(a('data-i')), 1); ed.erreur = null; }
      else if (act === 'enregistrer-pompe') { enregistrerPompe(); return; }
      else if (act === 'modifier-ligne') { const c = etat.lignes.filter(function (l) { return l.pompe === Number(a('data-p')) && l.produit === a('data-pr'); })[0]; if (c) { etat.edition = { type: 'ligne', cible: c, position: c.position, ligne: c.ligne || '', chiffres: c.chiffres, erreur: null }; etat.message = null; } }
      else if (act === 'chiffres' && ed && ed.type === 'ligne') { ed.chiffres = Number(a('data-v')); ed.erreur = null; }
      else if (act === 'enregistrer-ligne') { enregistrerLigne(); return; }
      else if (act === 'modifier-fenetre') { etat.edition = { type: 'fenetre', valeur: etat.fenetre != null ? etat.fenetre : etat.lignes.length, erreur: null }; etat.message = null; }
      else if (act === 'enregistrer-fenetre') { enregistrerFenetre(); return; }
      rendre();
    });
    return { etat: etat, enregistrerPompe: enregistrerPompe, enregistrerLigne: enregistrerLigne, enregistrerFenetre: enregistrerFenetre };
  }

  const api = { COLONNES: COLONNES, normaliser: normaliser, groupes: groupes, plagesSansPompe: plagesSansPompe, positionLibre: positionLibre, html: html, lire: lire, causeEcriture: causeEcriture, monter: monter };
  global.NexusParametresPompes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
