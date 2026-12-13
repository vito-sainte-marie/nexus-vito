// NEXUS PULSE, PULSE-03a (b) : fenêtre de recherche universelle (⌘ K, Ctrl K).
// Construite avec des nœuds DOM et textContent : aucun texte (requête, libellé) n'est interprété comme du HTML.
// Les habilitations viennent de nexus-recherche.js (entreeVisible, etatEntree), les mêmes que celles du champ de Pulse.
// Un module Professional sur un site Essential reste visible, grisé, sans lien, avec « Disponible avec le forfait Professional ».
(function (root) {
  'use strict';
  let ouverte = null;

  const STYLE = `
  .nx-rech-fond{position:fixed; inset:0; z-index:9000; background:rgba(8,12,20,.55); display:flex; align-items:flex-start; justify-content:center; padding:min(12vh,96px) 12px 12px;}
  .nx-rech-boite{width:min(640px,100%); max-height:min(70vh,560px); display:flex; flex-direction:column; background:var(--panel,#fff); color:var(--text,#111); border:1px solid var(--hairline,#d0d4da); border-radius:14px; box-shadow:0 18px 48px rgba(0,0,0,.35); overflow:hidden;}
  .nx-rech-tete{display:flex; align-items:center; gap:8px; padding:10px 12px; border-bottom:1px solid var(--hairline,#d0d4da);}
  .nx-rech-champ{flex:1; min-width:0; min-height:44px; border:0; outline:0; background:transparent; color:inherit; font:inherit; font-size:16px;}
  .nx-rech-fermer{min-width:44px; min-height:44px; border:0; background:transparent; color:var(--text-dim,#667); font:inherit; cursor:pointer; border-radius:8px;}
  .nx-rech-liste{list-style:none; margin:0; padding:0; overflow:auto;}
  .nx-rech-ligne{display:flex; align-items:center; gap:10px; min-height:48px; padding:8px 14px; border-top:1px solid var(--hairline,#d0d4da); cursor:pointer;}
  .nx-rech-ligne:first-child{border-top:0;}
  .nx-rech-ligne[aria-selected="true"]{background:rgba(79,195,217,.16);}
  .nx-rech-ligne[aria-disabled="true"]{opacity:.55; cursor:not-allowed;}
  .nx-rech-corps{flex:1; min-width:0;}
  .nx-rech-titre{font-size:13.5px; font-weight:600;}
  .nx-rech-desc{font-size:11.5px; color:var(--text-dim,#667); margin-top:2px;}
  .nx-rech-info{padding:16px 14px; font-size:12.5px; color:var(--text-dim,#667); line-height:1.5;}
  .nx-rech-pied{padding:8px 14px; border-top:1px solid var(--hairline,#d0d4da); font-size:11px; color:var(--text-dim,#667);}
  .nx-rech-fond :focus-visible{outline:2px solid var(--cyan,#4fc3d9); outline-offset:-2px;}
  @media (prefers-reduced-motion:reduce){.nx-rech-fond *{transition:none !important; animation:none !important;}}`;

  function el(nom, classe, texte) {
    const n = document.createElement(nom);
    if (classe) n.className = classe;
    if (texte != null) n.textContent = texte;
    return n;
  }

  // contexte : { employee, estNiveauManager, forfaitProfessional, briefNexusInclus, pointageRequisManager, roleDuJour, pointageActif }
  function ouvrir(contexte, options) {
    if (ouverte) return ouverte;
    const R = root.NexusRecherche;
    const N = root.NexusNavigation;
    const opts = options || {};
    const naviguer = opts.naviguer || ((href) => { root.location.href = href; });
    const retour = document.activeElement;

    if (!document.getElementById('nx-rech-style')) {
      const st = el('style'); st.id = 'nx-rech-style'; st.textContent = STYLE; document.head.appendChild(st);
    }
    const fond = el('div', 'nx-rech-fond');
    const boite = el('div', 'nx-rech-boite');
    boite.setAttribute('role', 'dialog'); boite.setAttribute('aria-modal', 'true'); boite.setAttribute('aria-label', 'Rechercher un module');
    const tete = el('div', 'nx-rech-tete');
    const champ = el('input', 'nx-rech-champ');
    champ.type = 'text'; champ.autocomplete = 'off'; champ.spellcheck = false; champ.id = 'nx-rech-champ';
    champ.placeholder = 'Rechercher : caisse, marge, stock, retard…';
    champ.setAttribute('role', 'combobox'); champ.setAttribute('aria-expanded', 'false'); champ.setAttribute('aria-controls', 'nx-rech-liste');
    champ.setAttribute('aria-autocomplete', 'list'); champ.setAttribute('aria-label', 'Rechercher un module');
    const fermer = el('button', 'nx-rech-fermer', 'Fermer'); fermer.type = 'button'; fermer.setAttribute('aria-label', 'Fermer la recherche');
    tete.appendChild(champ); tete.appendChild(fermer);
    const liste = el('ul', 'nx-rech-liste'); liste.id = 'nx-rech-liste'; liste.setAttribute('role', 'listbox');
    const info = el('div', 'nx-rech-info'); info.setAttribute('aria-live', 'polite');
    const pied = el('div', 'nx-rech-pied', '↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer');
    boite.appendChild(tete); boite.appendChild(info); boite.appendChild(liste); boite.appendChild(pied);
    fond.appendChild(boite);

    const visibles = R.PAGES_INDEX.filter(p => R.entreeVisible(p, contexte));
    let lignes = []; let actif = -1;

    function marquer(i) {
      actif = i;
      lignes.forEach((l, k) => l.setAttribute('aria-selected', k === i ? 'true' : 'false'));
      if (i >= 0 && lignes[i]) { champ.setAttribute('aria-activedescendant', lignes[i].id); lignes[i].scrollIntoView && lignes[i].scrollIntoView({ block: 'nearest' }); }
      else champ.removeAttribute('aria-activedescendant');
    }
    function valider(i) {
      const l = lignes[i]; if (!l || l.getAttribute('aria-disabled') === 'true') return;
      const href = l.dataset.href; fermerFenetre(false); naviguer(href);
    }
    function rendre() {
      while (liste.firstChild) liste.removeChild(liste.firstChild);
      lignes = []; actif = -1;
      const requete = champ.value;
      if (!R.normaliserRecherche(requete).trim()) {
        info.textContent = 'Tapez un mot : un module, ou ce que vous voulez faire (caisse, marge, stock, retard…).';
        champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); return;
      }
      const trouves = R.classerRecherche(visibles, requete, 10);
      if (!trouves.length) {
        const categories = (N && N.ORDRE_GROUPES) ? ' Catégories : ' + N.ORDRE_GROUPES.join(', ') + '.' : '';
        info.textContent = 'Aucun module ne correspond à « ' + requete + ' ».' + categories;
        champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); return;
      }
      info.textContent = trouves.length + (trouves.length > 1 ? ' modules trouvés.' : ' module trouvé.');
      trouves.forEach((p, i) => {
        const e = R.etatEntree(p, contexte);
        const li = el('li', 'nx-rech-ligne'); li.id = 'nx-rech-o' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
        li.dataset.href = p.href;
        const corps = el('div', 'nx-rech-corps');
        corps.appendChild(el('div', 'nx-rech-titre', p.label));
        corps.appendChild(el('div', 'nx-rech-desc', e.verrouille ? e.motif : p.desc));
        li.appendChild(corps);
        if (e.verrouille) { li.setAttribute('aria-disabled', 'true'); li.dataset.verrouille = 'true'; li.title = e.motif; }
        li.addEventListener('click', () => valider(i));
        li.addEventListener('mousemove', () => { if (actif !== i) marquer(i); });
        liste.appendChild(li); lignes.push(li);
      });
      champ.setAttribute('aria-expanded', 'true');
      const premier = lignes.findIndex(l => l.getAttribute('aria-disabled') !== 'true');
      marquer(premier >= 0 ? premier : 0);
    }
    function deplacer(pas) {
      if (!lignes.length) return;
      marquer((actif + pas + lignes.length) % lignes.length);
    }
    function fermerFenetre(rendreFocus) {
      document.removeEventListener('keydown', clavier, true);
      if (fond.parentNode) fond.parentNode.removeChild(fond);
      ouverte = null;
      if (rendreFocus && retour && retour.focus) retour.focus();
    }
    function clavier(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); fermerFenetre(true); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); deplacer(1); return; }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); deplacer(-1); return; }
      if (ev.key === 'Enter' && document.activeElement === champ) { ev.preventDefault(); if (actif >= 0) valider(actif); return; }
      if (ev.key === 'Tab') {                       // tabulation piégée : champ et bouton Fermer
        const cibles = [champ, fermer];
        const i = cibles.indexOf(document.activeElement);
        ev.preventDefault();
        cibles[(i + (ev.shiftKey ? -1 : 1) + cibles.length) % cibles.length].focus();
      }
    }
    champ.addEventListener('input', rendre);
    fermer.addEventListener('click', () => fermerFenetre(true));
    fond.addEventListener('mousedown', (ev) => { if (ev.target === fond) fermerFenetre(true); });
    document.addEventListener('keydown', clavier, true);
    document.body.appendChild(fond);
    rendre();
    champ.focus();
    ouverte = { fermer: () => fermerFenetre(true), champ, liste, fond };
    return ouverte;
  }

  root.NexusRechercheFenetre = { ouvrir, estOuverte: () => !!ouverte };
})(typeof window !== 'undefined' ? window : globalThis);
