// NEXUS — missions DUES aujourd'hui pour la station (décision du gérant du 13/12/2026, lot 2).
//
// Une seule règle, lue par Brief et par Pulse (NexusBriefDonnees.chargerMissionsRestantes) :
//   une mission est due si elle est active, non ponctuelle, « obligatoire », si un de ses rôles
//   requis est tenu aujourd'hui par un quart, et si sa fenêtre horaire n'est pas close.
// Les « disponibles » (recommandées) et les « conditionnelles » (seulement si la situation survient)
// ne sont jamais dues : c'est le décompte « obligatoires restantes » de la page Missions.
//
// La fenêtre horaire vit ICI, une seule fois : la page Missions l'appelle (une seule copie de la règle).
// Fonctions pures : aucune lecture, aucune horloge implicite (l'instant est un paramètre).
(function (global) {
  'use strict';

  // Convention (03/08/2026, déplacée telle quelle depuis NEXUS-Missions-v1.html) : 'avant-HH:MM' = visible
  // strictement avant cette heure locale ; toute autre valeur, dont null, laisse la mission visible.
  function missionDansSaFenetreHoraire(m, maintenant) {
    if (!m.time_window) return true;
    const match = /^avant-(\d{2}):(\d{2})$/.exec(m.time_window);
    if (!match) return true;
    const limite = new Date(maintenant);
    limite.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return maintenant < limite;
  }

  // roles : tableau de rôles tenus aujourd'hui (jamais null ici). Rend les missions dues, catalogue du site.
  function missionsDues(catalogue, roles, maintenant) {
    const tenus = new Set(roles || []);
    return (catalogue || []).filter(function (m) {
      return m.actif !== false && m.ponctuelle !== true
        && m.disponibilite === 'obligatoire'
        && Array.isArray(m.role_required) && m.role_required.some(function (r) { return tenus.has(r); })
        && missionDansSaFenetreHoraire(m, maintenant);
    });
  }

  // Nombre de missions dues pas encore faites. null quand une lecture a échoué (catalogue, rôles ou complétions) :
  // « non mesuré », jamais 0. Une complétion d'une mission non due ne retranche rien.
  function missionsDuesRestantes(catalogue, roles, idsFaites, maintenant) {
    if (!Array.isArray(catalogue) || !Array.isArray(roles) || !Array.isArray(idsFaites)) return null;
    const faites = new Set(idsFaites);
    return missionsDues(catalogue, roles, maintenant).filter(function (m) { return !faites.has(m.mission_id); }).length;
  }

  const API = { missionDansSaFenetreHoraire, missionsDues, missionsDuesRestantes };
  global.NexusMissionsDues = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
