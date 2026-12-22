// NEXUS : la disposition des pompes d'une station, lue de la configuration (MULTISITE lot P).
//
// Avant : nexus-releves-piste.js portait en constantes la disposition du site pilote (cinq pompes, le GNR sur la pompe 5,
// neuf lignes dans la fenêtre « Volumes Carburant » de Decenium, six ou sept chiffres). Un autre site n'a ni cette pompe,
// ni cette fenêtre. Après : une ligne de station_pompes par pistolet (pompe, produit, rang sur la pompe, position dans la
// fenêtre Decenium, libellé Decenium si différent, nombre de chiffres de la ligne) et station_config.decenium_lignes (longueur
// de la fenêtre, distincte du nombre de pompes). Ce module transforme ces lignes en disposition ; il ne décide de rien.
//
// Règles :
//  - aucun repli : sans ligne de configuration, ou en cas d'erreur de lecture, il n'y a PAS de disposition (la page le dit) ;
//    jamais la disposition d'un autre site supposée ;
//  - le nombre de chiffres vient de la ligne, jamais du produit ;
//  - les lignes de la fenêtre Decenium qu'aucune pompe ne porte ne sont ni affichées ni demandées : elles n'ont pas de ligne ici.
//  - les pompes sont numérotées de 1 à n sans trou (la page avance de pompe en pompe) ; sinon la disposition est refusée.
(function (root) {
  'use strict';

  const COLONNES = 'pompe, produit, rang_physique, position_decenium, ligne_decenium, chiffres_decenium';
  const cleDe = (p, produit) => `${p}-${produit}`;

  // lignes : [{ pompe, produit, rang_physique, position_decenium, ligne_decenium, chiffres_decenium }]
  // deceniumLignes : station_config.decenium_lignes (nombre ou null)
  // Rend { ok: true, disposition } ou { ok: false, raison } (raison : VIDE | INCOHERENTE).
  function disposition(lignes, deceniumLignes) {
    const L = (lignes || []).map(l => ({
      pompe: Number(l.pompe), produit: String(l.produit), rang: Number(l.rang_physique), position: Number(l.position_decenium),
      ligne: l.ligne_decenium == null || String(l.ligne_decenium).trim() === '' ? null : String(l.ligne_decenium).trim(), chiffres: Number(l.chiffres_decenium),
    }));
    if (!L.length) return { ok: false, raison: 'VIDE' };
    if (L.some(l => !Number.isInteger(l.pompe) || l.pompe < 1 || !Number.isInteger(l.rang) || l.rang < 1 || !Number.isInteger(l.position) || l.position < 1
      || !Number.isInteger(l.chiffres) || l.chiffres < 1 || l.chiffres > 7 || !l.produit)) return { ok: false, raison: 'INCOHERENTE' };
    const pompes = [...new Set(L.map(l => l.pompe))].sort((a, b) => a - b);
    if (pompes.some((p, i) => p !== i + 1)) return { ok: false, raison: 'INCOHERENTE' }; // pompes 1 à n, sans trou
    if (new Set(L.map(l => l.position)).size !== L.length) return { ok: false, raison: 'INCOHERENTE' };
    if (new Set(L.map(l => cleDe(l.pompe, l.produit))).size !== L.length) return { ok: false, raison: 'INCOHERENTE' };
    if (new Set(L.map(l => l.pompe + '/' + l.rang)).size !== L.length) return { ok: false, raison: 'INCOHERENTE' };
    const longueur = deceniumLignes == null ? null : Number(deceniumLignes);
    if (longueur != null && (!Number.isInteger(longueur) || L.some(l => l.position > longueur))) return { ok: false, raison: 'INCOHERENTE' };

    const ORDRE_PHYSIQUE = {};
    pompes.forEach(p => { ORDRE_PHYSIQUE[p] = L.filter(l => l.pompe === p).sort((a, b) => a.rang - b.rang).map(l => l.produit); });
    const parPosition = L.slice().sort((a, b) => a.position - b.position);
    const LIGNE_DECENIUM = {}, CHIFFRES = {};
    L.forEach(l => { CHIFFRES[cleDe(l.pompe, l.produit)] = l.chiffres; if (l.ligne) LIGNE_DECENIUM[cleDe(l.pompe, l.produit)] = l.ligne; });
    const gnr = L.filter(l => l.produit === 'GNR');
    return {
      ok: true,
      disposition: {
        POMPES: pompes, ORDRE_PHYSIQUE,
        ORDRE_DECENIUM: parPosition.map(l => cleDe(l.pompe, l.produit)),
        LIGNE_DECENIUM, CHIFFRES,
        CLE_GNR: gnr.length === 1 ? cleDe(gnr[0].pompe, gnr[0].produit) : null, // null : aucune ligne GNR (le second site)
        DECENIUM_LIGNES: longueur,
        LIGNES_SANS_POMPE: longueur == null ? null : longueur - L.length,
      },
    };
  }

  // Libellé de la ligne Decenium d'un compteur : celui de la configuration s'il diffère, sinon « pompe produit ».
  function libelleLigneDecenium(cle, disp) {
    const l = disp && disp.LIGNE_DECENIUM && disp.LIGNE_DECENIUM[cle];
    if (l) return l;
    const [p, produit] = String(cle).split('-');
    return `${p} ${produit}`;
  }

  // Lecture de la configuration du site : deux lectures filtrées sur le site, aucune mémoire entre deux pages.
  // Rend { ok: true, disposition } ou { ok: false, raison } (VIDE : aucune ligne ; INCOHERENTE ; ILLISIBLE : lecture refusée ou en échec).
  async function charger(client, site) {
    if (!client || !site) return { ok: false, raison: 'ILLISIBLE' };
    try {
      const [p, c] = await Promise.all([
        client.from('station_pompes').select(COLONNES).eq('site', site),
        client.from('station_config').select('decenium_lignes').eq('site', site).maybeSingle(),
      ]);
      if (!p || p.error || !Array.isArray(p.data)) return { ok: false, raison: 'ILLISIBLE' };
      if (c && c.error) return { ok: false, raison: 'ILLISIBLE' };
      return disposition(p.data, c && c.data ? c.data.decenium_lignes : null);
    } catch (e) { return { ok: false, raison: 'ILLISIBLE' }; }
  }

  const MESSAGES = {
    VIDE: 'Les pompes de ce site ne sont pas encore configurées : les relevés de piste ne peuvent pas être saisis. Prévenez le gérant.',
    INCOHERENTE: 'La configuration des pompes de ce site est incohérente : les relevés de piste sont suspendus. Prévenez le gérant.',
    ILLISIBLE: 'La configuration des pompes n\'a pas pu être lue. Réessayez, ou prévenez le manager.',
  };

  const api = { COLONNES, disposition, libelleLigneDecenium, charger, MESSAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NexusPompesConfiguration = api;
})(typeof window !== 'undefined' ? window : globalThis);
