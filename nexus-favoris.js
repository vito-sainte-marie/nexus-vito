// NEXUS PULSE, PULSE-03b : favoris personnels (Mes favoris). Un favori est un identifiant `mod-*` du registre de navigation (nexus-navigation.js).
// Stockage : public.preferences_utilisateur (une ligne par utilisateur, propriétaire seul, 8 favoris au plus). Aucune lecture de station_config.raccourcis.
// Module sans effet de bord au chargement ; les fonctions pures sont éprouvées sans navigateur.
(function (global) {
  'use strict';
  const MAX_FAVORIS = 8;
  const MENTION_FORFAIT = 'Disponible avec le forfait Professional';

  // Modules qu'une personne de la gestion peut choisir : accès gestion ou tous ; les entrées créateur seulement pour le créateur.
  function eligibles(registre, estCreateur) {
    return registre.MODULES.filter(m => m.href && (m.acces === 'gestion' || m.acces === 'tous' || (m.acces === 'createur' && !!estCreateur)));
  }
  // Liste lue en base -> modules affichables, dans l'ordre. Un identifiant inconnu, non éligible ou en double est ignoré et compté (jamais affiché).
  function normaliser(brut, registre, estCreateur) {
    const permis = new Map(eligibles(registre, estCreateur).map(m => [m.id, m]));
    const vus = new Set(); const modules = []; let ignores = 0;
    (Array.isArray(brut) ? brut : []).forEach(id => {
      if (typeof id !== 'string' || vus.has(id) || !permis.has(id)) { ignores++; return; }
      vus.add(id); if (modules.length < MAX_FAVORIS) modules.push(permis.get(id)); else ignores++;
    });
    return { modules, ids: modules.map(m => m.id), ignores };
  }
  // Ajoute ou retire un favori. Plein : refuse (plein: true), la liste ne change pas.
  function basculer(ids, id) {
    const liste = (ids || []).slice();
    const i = liste.indexOf(id);
    if (i >= 0) { liste.splice(i, 1); return { ids: liste, plein: false }; }
    if (liste.length >= MAX_FAVORIS) return { ids: liste, plein: true };
    liste.push(id); return { ids: liste, plein: false };
  }
  function deplacer(ids, id, delta) {
    const liste = (ids || []).slice(); const i = liste.indexOf(id); const j = i + delta;
    if (i < 0 || j < 0 || j >= liste.length) return liste;
    const t = liste[i]; liste[i] = liste[j]; liste[j] = t; return liste;
  }
  function verrouille(module, forfaitProfessional) { return module.forfait === 'professional' && forfaitProfessional === false; }

  async function lire(client, userId) {
    const { data, error } = await client.from('preferences_utilisateur').select('favoris').eq('user_id', userId).maybeSingle();
    if (error) return { favoris: null, erreur: error };
    return { favoris: (data && Array.isArray(data.favoris)) ? data.favoris : [], erreur: null };
  }
  async function ecrire(client, userId, ids) {
    const { error } = await client.from('preferences_utilisateur').upsert({ user_id: userId, favoris: ids.slice(0, MAX_FAVORIS), maj_le: new Date().toISOString() }, { onConflict: 'user_id' });
    return { erreur: error || null };
  }

  global.NexusFavoris = { MAX_FAVORIS, MENTION_FORFAIT, eligibles, normaliser, basculer, deplacer, verrouille, lire, ecrire };
})(typeof window !== 'undefined' ? window : globalThis);
