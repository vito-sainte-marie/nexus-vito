// NEXUS — banc de recette du Cockpit : CLIENT SUPABASE SIMULÉ.
// Chargé À LA PLACE de https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2 (le serveur du banc réécrit la balise au vol ; le fichier de la page n'est jamais modifié).
// Il pose `window.supabase.createClient`, que nexus-auth.js appelle tel quel : la page crée donc son `nexusClient` comme en production, mais il répond depuis les jeux de test.
// AUCUN réseau : aucune requête n'est émise, ni vers Supabase ni ailleurs. Toute écriture est REFUSÉE et consignée dans `window.__BANC.ecritures`.
// Paramètres d'adresse : jeu (0|1|5|15|40|montants|libelles|source-indisponible|donnees-anciennes|erreur-lecture|stock-lent|maj-absence), role (gerant|manager|employe|createur), lent (ms), marque (0 pour cacher l'étiquette).
(function (global) {
  'use strict';
  const D = global.NexusBancDonnees;
  if (!D) throw new Error('Banc de recette : donnees.js n’a pas été chargé avant amorce.js');
  const q = new URLSearchParams(global.location.search);
  let mem = {};
  try { mem = JSON.parse(global.sessionStorage.getItem('nexus_banc') || '{}'); } catch (e) { mem = {}; }
  const lire = (k, defaut) => (q.has(k) ? q.get(k) : (mem[k] != null ? mem[k] : defaut));
  const jeuDemande = String(lire('jeu', 'cinq')), roleDemande = String(lire('role', 'manager'));
  const jeuNom = D.ALIAS[jeuDemande] || jeuDemande;
  const lentParam = lire('lent', null);
  const marque = String(lire('marque', '1')) !== '0';
  try { global.sessionStorage.setItem('nexus_banc', JSON.stringify({ jeu: jeuDemande, role: roleDemande, lent: lentParam, marque: marque ? '1' : '0' })); } catch (e) { /* stockage indisponible : les paramètres restent ceux de l'adresse */ }

  const optsJeu = { lent: lentParam != null && lentParam !== '' ? Number(lentParam) : null };
  let jeu = D.construire(jeuNom, Date.now(), optsJeu);
  const roleOk = Object.prototype.hasOwnProperty.call(D.ROLES, roleDemande);
  const employe = roleOk ? D.ROLES[roleDemande] : null;
  const B = global.__BANC = { jeu: jeuNom, jeuDemande, role: roleDemande, roleValide: roleOk, jeuValide: !!jeu, lectures: [], ecritures: [], inconnues: [], reseau: 0, donneesDeTest: true };
  // Jeu « maj-absence » : les données changent pendant que la page est cachée (cinq urgences, puis quinze). Rien n'est écrit : seules les réponses aux lectures suivantes changent.
  B.apresAbsence = () => { if (jeuNom === 'maj-absence') { jeu = D.construire('quinze', Date.now(), optsJeu); B.apres = true; } };
  if (!jeu) { throw new Error('Banc de recette : jeu inconnu « ' + jeuDemande + ' ». Jeux : ' + D.NOMS.join(', ')); }
  if (!roleOk) { throw new Error('Banc de recette : rôle inconnu « ' + roleDemande + ' ». Rôles : ' + Object.keys(D.ROLES).join(', ')); }

  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const copie = (x) => JSON.parse(JSON.stringify(x));

  function filtre(l, c, op, v) {
    const x = l[c];
    switch (op) {
      case 'eq': return x === undefined ? true : String(x) === String(v);
      case 'neq': return x === undefined ? true : String(x) !== String(v);
      case 'gte': return x != null && x >= v;
      case 'lte': return x != null && x <= v;
      case 'gt': return x != null && x > v;
      case 'lt': return x != null && x < v;
      case 'in': return x === undefined ? true : v.map(String).indexOf(String(x)) >= 0;
      case 'is': return v === null ? x == null : x === v;
      case 'notnull': return x != null;
      default: return true;
    }
  }
  function constructeur(type, nom, source, args) {
    const cle = (type === 'rpc' ? 'rpc:' : 'table:') + nom;
    const etat = { filtres: [], ors: [], ordres: [], limite: null, plage: null, un: null, ecriture: null };
    const b = {};
    ['select'].forEach((m) => { b[m] = () => b; });
    b.eq = (c, v) => { etat.filtres.push([c, 'eq', v]); return b; };
    b.neq = (c, v) => { etat.filtres.push([c, 'neq', v]); return b; };
    b.gte = (c, v) => { etat.filtres.push([c, 'gte', v]); return b; };
    b.lte = (c, v) => { etat.filtres.push([c, 'lte', v]); return b; };
    b.gt = (c, v) => { etat.filtres.push([c, 'gt', v]); return b; };
    b.lt = (c, v) => { etat.filtres.push([c, 'lt', v]); return b; };
    b.in = (c, v) => { etat.filtres.push([c, 'in', v]); return b; };
    b.is = (c, v) => { etat.filtres.push([c, 'is', v]); return b; };
    b.not = (c, op, v) => { if (op === 'is' && v === null) etat.filtres.push([c, 'notnull', null]); return b; };
    b.or = (t) => { etat.ors.push(String(t).split(',').map((p) => { const m = /^(\w+)\.(eq|gte|lte|gt|lt|neq)\.(.*)$/.exec(p); return m ? [m[1], m[2], m[3] === 'false' ? false : m[3] === 'true' ? true : m[3]] : null; }).filter(Boolean)); return b; };
    b.order = (c, o) => { etat.ordres.push([c, !(o && o.ascending === false)]); return b; };
    b.limit = (n) => { etat.limite = n; return b; };
    b.range = (a, z) => { etat.plage = [a, z]; return b; };
    b.single = () => { etat.un = 'single'; return b; };
    b.maybeSingle = () => { etat.un = 'maybe'; return b; };
    ['insert', 'update', 'upsert', 'delete'].forEach((m) => { b[m] = () => { etat.ecriture = m; return b; }; });
    b.then = (res, rej) => (async () => {
      if (etat.ecriture) {
        B.ecritures.push({ type, nom, methode: etat.ecriture });
        return { data: null, error: { code: '42501', message: 'Écriture refusée : le banc de recette est en lecture seule.' } };
      }
      const siteFiltre = etat.filtres.some((f) => (f[0] === 'site' || f[0] === 'site_id') && f[1] === 'eq');
      B.lectures.push({ type, nom, filtreSite: siteFiltre, args: type === 'rpc' ? args : undefined });
      const ms = jeu.latences[cle]; if (ms) await attendre(ms);
      if (jeu.erreurs[cle]) return { data: null, error: { code: 'XX000', message: jeu.erreurs[cle] } };
      let rows;
      if (type === 'rpc') {
        if (!(nom in jeu.rpc)) { B.inconnues.push(cle); return { data: null, error: { code: '42883', message: 'Fonction inconnue du banc : ' + nom } }; }
        const r = jeu.rpc[nom];
        return { data: r === null ? null : copie(r), error: null };
      }
      if (!(nom in jeu.tables)) { B.inconnues.push(cle); return { data: [], error: null }; }
      rows = jeu.tables[nom].filter((l) => etat.filtres.every((f) => filtre(l, f[0], f[1], f[2])) && etat.ors.every((o) => o.some((p) => filtre(l, p[0], p[1], p[2]))));
      etat.ordres.slice().reverse().forEach(([c, asc]) => { rows = rows.slice().sort((x, y) => (x[c] === y[c] ? 0 : (x[c] == null ? 1 : y[c] == null ? -1 : (x[c] < y[c] ? -1 : 1) * (asc ? 1 : -1)))); });
      if (etat.plage) rows = rows.slice(etat.plage[0], etat.plage[1] + 1);
      if (etat.limite != null) rows = rows.slice(0, etat.limite);
      rows = copie(rows);
      if (etat.un) { if (rows.length === 1 || (etat.un === 'maybe' && rows.length <= 1)) return { data: rows[0] || null, error: null }; return { data: null, error: etat.un === 'single' ? { code: 'PGRST116', message: 'Une ligne attendue, ' + rows.length + ' reçue(s).' } : { code: 'PGRST116', message: 'Plusieurs lignes.' } }; }
      return { data: rows, error: null };
    })().then(res, rej);
    return b;
  }

  function creerClient() {
    return {
      from: (nom) => constructeur('from', nom, null),
      rpc: (nom, args) => constructeur('rpc', nom, null, args),
      channel: () => { const c = { on: () => c, subscribe: () => c, unsubscribe: () => {} }; return c; },
      removeChannel: () => Promise.resolve('ok'),
      auth: {
        getSession: async () => ({ data: { session: { access_token: 'jeton-banc-inexistant', user: { id: employe.id } } }, error: null }),
        getUser: async () => ({ data: { user: { id: employe.id } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => ({ error: null }),
      },
    };
  }
  global.supabase = { createClient: () => creerClient() };

  // Étiquette « données de test » : en haut de page, hors flux, sans capter le pointeur ; `?marque=0` la retire (mesures de CLS).
  global.document.title = '[BANC] ' + global.document.title;
  global.document.documentElement.setAttribute('data-banc-recette', jeuNom + ':' + roleDemande);
  if (marque) {
    global.document.addEventListener('DOMContentLoaded', () => {
      const e = global.document.createElement('div');
      e.setAttribute('data-banc-etiquette', '');
      e.setAttribute('aria-hidden', 'true');
      e.style.cssText = 'position:absolute;top:0;left:0;z-index:2147483000;pointer-events:none;font:600 10px/1.2 system-ui,sans-serif;background:#7a3b00;color:#fff;padding:2px 6px;border-radius:0 0 6px 0';
      e.textContent = 'Données de test · ' + jeu.libelle + ' · rôle ' + roleDemande;
      global.document.body.appendChild(e);
    });
  }
})(window);
