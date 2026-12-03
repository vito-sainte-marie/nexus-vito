// Suivi des requêtes d'une visite du banc de fumée — DIAGNOSTIC SEUL (lot BANC-GERANT-TEMPO-V1, guardian #409, 7392305972).
// Il ne change aucune attente, aucun délai, aucune page visitée : il observe et décrit.
// Ce qui est gardé, par requête : méthode, hôte + chemin SANS paramètres de requête, type de ressource, durée écoulée,
// statut si une réponse est arrivée. Ce qui n'est jamais gardé : en-têtes, corps, paramètres d'URL (filtres, identifiants
// de station), jeton, PIN. Un chemin REST Supabase ne porte que le nom de la table ou de la fonction.
'use strict';

function cleRequete(url) {
  try { const u = new URL(url); return u.host + u.pathname; } catch (_) { return '(url illisible)'; }
}

// Fonction pure : décrit l'état d'un suivi à l'instant `maintenant`. `suivi` = { visites: {page: stats}, vol: Map }.
// Une visite = un page.goto d'une page donnée par un rôle ; stats = { lancees, terminees, echecs, dureeMs, abandonnee }.
function resumerVisite(page, stats, enAttente, maintenant) {
  const attente = enAttente.map(r => ({ methode: r.methode, cible: r.cible, type: r.type, ecouleMs: Math.max(0, maintenant - r.debut), statut: r.statut === undefined ? 'aucune réponse' : String(r.statut) }));
  attente.sort((a, b) => b.ecouleMs - a.ecouleMs);
  return { page, lancees: stats.lancees, terminees: stats.terminees, echecs: stats.echecs, enAttente: attente.length, dureeMs: stats.dureeMs, abandonnee: !!stats.abandonnee, attente };
}

function ligneVisite(libelleRole, v) {
  const tete = 'diagnostic requêtes ' + libelleRole + ' / ' + v.page + ' : ' + v.lancees + ' lancée(s), ' + v.terminees + ' terminée(s), ' + v.echecs + ' en échec, ' + v.enAttente + ' en attente, ' + (v.dureeMs === undefined ? 'durée inconnue' : v.dureeMs + ' ms') + (v.abandonnee ? ', VISITE ABANDONNÉE' : '');
  const lignes = [tete];
  for (const a of v.attente) lignes.push('  en attente : ' + a.methode + ' ' + a.cible + ' (' + a.type + ') depuis ' + a.ecouleMs + ' ms, ' + a.statut);
  return lignes;
}

// Branche le suivi sur une page Playwright (ou tout objet qui émet request / requestfinished / requestfailed / response).
// `horloge` est injectable pour les épreuves. Retourne { commencer(page), terminer(abandonnee), resume(libelleRole), visites }.
function suivre(page, horloge = Date.now) {
  const vol = new Map();
  const visites = [];
  let courante = null;
  const demarrer = r => {
    if (!courante) return;
    courante.stats.lancees++;
    vol.set(r, { methode: r.method(), cible: cleRequete(r.url()), type: r.resourceType(), debut: horloge(), visite: courante });
  };
  page.on('request', demarrer);
  page.on('response', rep => { const o = vol.get(rep.request()); if (o) o.statut = rep.status(); });
  page.on('requestfinished', r => { const o = vol.get(r); if (o) { o.visite.stats.terminees++; vol.delete(r); } });
  page.on('requestfailed', r => { const o = vol.get(r); if (o) { o.visite.stats.echecs++; vol.delete(r); } });
  return {
    visites,
    commencer(nomPage) { courante = { page: nomPage, debut: horloge(), stats: { lancees: 0, terminees: 0, echecs: 0 } }; visites.push(courante); },
    terminer(abandonnee) {
      if (!courante) return;
      courante.stats.dureeMs = horloge() - courante.debut;
      courante.stats.abandonnee = !!abandonnee;
      // Instantané figé à la fin de la visite : les requêtes encore en vol à cet instant, avec leur ancienneté.
      const maintenant = horloge();
      courante.resume = resumerVisite(courante.page, courante.stats, [...vol.values()].filter(o => o.visite === courante), maintenant);
    },
  };
}

module.exports = { suivre, resumerVisite, ligneVisite, cleRequete };
