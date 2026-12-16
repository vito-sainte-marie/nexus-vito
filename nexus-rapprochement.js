/* nexus-rapprochement.js : règle unique de rapprochement des noms d'articles pour NEXUS.
 *
 * Module pur : aucun DOM, aucun réseau, aucune base. Il se charge sous Node (require) et comme script de page
 * (window.NexusRapprochement). Premier utilisateur : le mode 1 d'Optima (stock relevé <-> ventes). Produits et
 * l'Inventaire passeront dessus dans un lot suivant ; ils gardent leur normalisation en attendant.
 *
 * La règle, dans l'ordre :
 *  1. code-barres normalisé (chiffres seuls) quand les deux côtés en ont un ;
 *  2. sinon, le code-barres porté par la ligne Ventes de même libellé normalisé, si ce libellé ne porte qu'un
 *     seul code-barres côté Ventes ;
 *  3. sinon, le libellé normalisé : sans accents, minuscules, ponctuation remplacée par une espace, espaces
 *     réduits, suffixe de conditionnement « -NNP » retiré ; poids, volume et barre oblique conservés.
 *     La catégorie n'entre pas dans la clé : elle ne sert qu'à départager un libellé ambigu ;
 *  4. trois classes : 'certain' (un seul candidat de chaque côté), 'ambigu' (plusieurs), 'absent' (aucun).
 *     Un alias manuel vérifié, passé en paramètre, donne 'certain' ;
 *  5. jamais de similarité approchée : ni distance d'édition, ni inclusion, ni préfixe. Deux clés sont égales
 *     ou ne le sont pas ;
 *  6. le préfixe de date n'est pas retiré : dans Decenium, un libellé daté désigne une démarque ou un acompte,
 *     donc un autre objet.
 *
 * Une ligne ambiguë n'est jamais rapprochée : l'appelant ne doit pas l'utiliser dans un calcul financier.
 */
(function (global) {
  'use strict';

  const CLASSES = Object.freeze({ CERTAIN: 'certain', AMBIGU: 'ambigu', ABSENT: 'absent' });
  const LIBELLES_CLASSES = Object.freeze({
    certain: 'Rapprochement certain',
    ambigu: 'Rapprochement ambigu : plusieurs articles possibles',
    absent: 'Aucun article correspondant',
  });

  // 1. Chiffres seuls ; une chaîne sans chiffre n'est pas un code-barres.
  function normaliserCode(v) {
    if (v === null || v === undefined) return null;
    const c = String(v).replace(/\D+/g, '');
    return c ? c : null;
  }

  // 3. et 6. Même transformation que normaliserTexteVentes de l'Inventaire. Le préfixe de date reste.
  function normaliserLibelle(v) {
    return String(v === null || v === undefined ? '' : v)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/-\s*\d+p\b/g, '')
      .replace(/[^a-z0-9/]+/g, ' ')
      .trim().replace(/\s+/g, ' ');
  }

  function champ(o, noms) {
    for (const n of noms) if (o && o[n] !== undefined && o[n] !== null && o[n] !== '') return o[n];
    return null;
  }
  const lireLibelle = o => champ(o, ['libelle', 'article', 'designation']);
  const lireCode = o => normaliserCode(champ(o, ['code_barres', 'codeBarres']));
  const lireCategorie = o => normaliserLibelle(champ(o, ['categorie', 'rayon']));

  // Côté Ventes : regroupe les lignes qui désignent le même article. Une ligne avec code-barres va dans le
  // groupe de son code. Une ligne sans code va dans le groupe du code unique porté par son libellé (point 2),
  // sinon dans le groupe de son libellé.
  function grouperDroite(droite) {
    const codesParLibelle = new Map();
    const lignes = droite.map((o, i) => ({ i, lib: normaliserLibelle(lireLibelle(o)), code: lireCode(o), cat: lireCategorie(o) }));
    lignes.forEach(l => {
      if (!l.lib || !l.code) return;
      if (!codesParLibelle.has(l.lib)) codesParLibelle.set(l.lib, new Set());
      codesParLibelle.get(l.lib).add(l.code);
    });
    const groupes = new Map();
    lignes.forEach(l => {
      let cle = null;
      if (l.code) cle = 'cb:' + l.code;
      else if (l.lib) {
        const codes = codesParLibelle.get(l.lib);
        cle = codes && codes.size === 1 ? 'cb:' + Array.from(codes)[0] : 'lib:' + l.lib;
      }
      if (!cle) return;
      if (!groupes.has(cle)) groupes.set(cle, { cle, lignes: [], libelles: new Set(), categories: new Set() });
      const g = groupes.get(cle);
      g.lignes.push(l.i);
      if (l.lib) g.libelles.add(l.lib);
      if (l.cat) g.categories.add(l.cat);
    });
    const parLibelle = new Map();
    groupes.forEach(g => g.libelles.forEach(lib => {
      if (!parLibelle.has(lib)) parLibelle.set(lib, []);
      parLibelle.get(lib).push(g);
    }));
    return { groupes, parLibelle, codesParLibelle };
  }

  function indexerAlias(alias) {
    const idx = new Map();
    (alias || []).forEach(a => {
      if (!a || a.verifie !== true) return;
      const lib = normaliserLibelle(a.gauche);
      if (lib) idx.set(lib, a.droite || {});
    });
    return idx;
  }

  // Candidats d'une ligne de gauche : { groupes, par }.
  function candidats(l, D, alias) {
    const cible = alias.get(l.lib);
    if (cible) {
      const cb = normaliserCode(cible.code_barres);
      const lib = normaliserLibelle(cible.libelle);
      const gs = cb && D.groupes.has('cb:' + cb) ? [D.groupes.get('cb:' + cb)] : (lib ? D.parLibelle.get(lib) || [] : []);
      if (gs.length) return { groupes: gs, par: 'alias', alias: true };
    }
    if (l.code && D.groupes.has('cb:' + l.code)) return { groupes: [D.groupes.get('cb:' + l.code)], par: 'code_barres' };
    if (!l.lib) return { groupes: [], par: null };
    let gs = D.parLibelle.get(l.lib) || [];
    // Les deux côtés ont un code et ils diffèrent : ce n'est pas le même article.
    if (l.code) gs = gs.filter(g => !g.cle.startsWith('cb:') || g.cle === 'cb:' + l.code);
    if (gs.length === 1) return { groupes: gs, par: gs[0].cle.startsWith('cb:') && !l.code ? 'code_barres_ventes' : 'libelle' };
    if (gs.length > 1 && l.cat) {
      const memeCat = gs.filter(g => g.categories.has(l.cat));
      if (memeCat.length === 1) return { groupes: memeCat, par: 'categorie', departage: true };
    }
    return { groupes: gs, par: gs.length ? 'libelle' : null };
  }

  // gauche : lignes à rapprocher (par ex. le stock relevé) ; droite : lignes Ventes.
  // Chaque ligne : { libelle | article | designation, code_barres?, categorie | rayon? }.
  // options.alias : [{ gauche: 'libellé', droite: { code_barres?, libelle? }, verifie: true }] ; un alias non
  // vérifié est ignoré.
  function rapprocher(gauche, droite, options) {
    const opts = options || {};
    const G = (gauche || []).map((o, i) => ({ i, lib: normaliserLibelle(lireLibelle(o)), code: lireCode(o), cat: lireCategorie(o) }));
    const D = grouperDroite(droite || []);
    const alias = indexerAlias(opts.alias);
    const res = G.map(l => Object.assign({ index: l.i }, candidats(l, D, alias)));

    // Côté gauche : un groupe réclamé par plusieurs lignes est ambigu, sauf alias ou départage par catégorie.
    const reclamants = new Map();
    res.forEach(r => { if (r.groupes.length === 1) {
      const k = r.groupes[0].cle;
      if (!reclamants.has(k)) reclamants.set(k, []);
      reclamants.get(k).push(r);
    } });
    reclamants.forEach(rs => {
      if (rs.length < 2) return;
      const parAlias = rs.filter(r => r.alias);
      if (parAlias.length === 1) { rs.forEach(r => { if (!r.alias) r.ambiguGauche = true; }); return; }
      const g = rs[0].groupes[0];
      const memeCat = rs.filter(r => G[r.index].cat && g.categories.has(G[r.index].cat));
      if (memeCat.length === 1) { rs.forEach(r => { if (r !== memeCat[0]) r.ambiguGauche = true; else r.par = 'categorie'; }); return; }
      rs.forEach(r => { r.ambiguGauche = true; });
    });

    const droiteClasse = new Array((droite || []).length).fill(CLASSES.ABSENT);
    const droiteGauche = new Array((droite || []).length).fill(null);
    const lignesGauche = res.map(r => {
      let classe;
      if (!r.groupes.length) classe = CLASSES.ABSENT;
      else if (r.groupes.length > 1 || r.ambiguGauche) classe = CLASSES.AMBIGU;
      else classe = CLASSES.CERTAIN;
      const lignesDroite = classe === CLASSES.CERTAIN ? r.groupes[0].lignes.slice() : [];
      r.groupes.forEach(g => g.lignes.forEach(j => {
        if (classe === CLASSES.CERTAIN) { droiteClasse[j] = CLASSES.CERTAIN; droiteGauche[j] = r.index; }
        else if (droiteClasse[j] !== CLASSES.CERTAIN) droiteClasse[j] = CLASSES.AMBIGU;
      }));
      return { index: r.index, classe, par: classe === CLASSES.ABSENT ? null : r.par, groupe: classe === CLASSES.CERTAIN ? r.groupes[0].cle : null, droite: lignesDroite, candidats: r.groupes.length };
    });
    const compter = cl => cl.reduce((b, c) => { b[c] += 1; return b; }, { certain: 0, ambigu: 0, absent: 0 });
    return {
      gauche: lignesGauche,
      droite: droiteClasse.map((classe, j) => ({ index: j, classe, gauche: droiteGauche[j] })),
      bilan: { gauche: compter(lignesGauche.map(l => l.classe)), droite: compter(droiteClasse) },
    };
  }

  const api = { CLASSES, LIBELLES_CLASSES, normaliserCode, normaliserLibelle, rapprocher };
  global.NexusRapprochement = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
