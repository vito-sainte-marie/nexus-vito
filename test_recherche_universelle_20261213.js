// PULSE-03a (b) : recherche universelle. Classement déterministe, mots-clés métier (aucun sans module réel), intentions retirées de Pulse
// retrouvées par la recherche, habilitations, module Professional grisé sans lien, échappement (mutant), clavier de la fenêtre.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

function charger(srcRecherche) {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(lire('nexus-navigation.js'), ctx); vm.runInContext(srcRecherche || lire('nexus-recherche.js'), ctx);
  return ctx;
}
const ctx = charger(); const R = ctx.NexusRecherche, N = ctx.NexusNavigation, IDX = R.PAGES_INDEX;
const mgr = { employee: { est_createur: false }, estNiveauManager: true, forfaitProfessional: true, briefNexusInclus: true, pointageRequisManager: true, roleDuJour: null, pointageActif: true };
const visibles = (c) => IDX.filter(p => R.entreeVisible(p, c));
const tete = (q, c, k) => R.classerRecherche(visibles(c || mgr), q, 10).slice(0, k || 10).map(p => p.label);

// 1. Les six exemples du plan aboutissent
ok(tete('caisse')[0] === 'Verify', 'caisse : Verify en tête');
{ const t = tete('marge', mgr, 4); ok(t[0] === 'Produits' && !t.includes('Scanner NEXUS') && t.includes('Rapport NEXUS'), 'marge : Produits, puis Rapport ; Scanner NEXUS n\'y figure plus (écart déclaré MODULES-RETRAIT)'); }
ok(tete('dlc')[0] === 'Dates courtes', 'dlc : Dates courtes en tête');
ok(tete('litrage')[0] === 'Carburants Performance', 'litrage : Carburants Performance en tête');
{ const t = tete('stock', mgr, 4); ok(['Inventaire', 'Contrôle inventaire'].every(l => t.includes(l)) && !t.includes('Scanner Stock'), 'stock : Inventaire, Contrôle inventaire ; Scanner Stock n\'y figure plus (écart déclaré MODULES-RETRAIT)'); }
{ const t = tete('retard'); ok(t.length >= 1 && t.every(l => ['Résultats', 'Pointage'].includes(l)), 'retard : seulement les modules dont l\'écran traite de retards'); }
ok(tete('ean').length === 0 && tete('zzzz').length === 0, 'pas de sous-chaîne parasite (« ean »), requête sans module : aucun résultat');
ok(tete('MARGE ') [0] === 'Produits' && tete('Dlc')[0] === 'Dates courtes', 'casse, accents et espaces ignorés');

// 2. Aucun mot-clé sans module réel ; les intentions retirées de Pulse aboutissent
const ids = new Set(N.MODULES.map(m => m.id)); const dansIndex = new Set(N.MODULES.filter(m => m.recherche).map(m => m.id));
ok(Object.keys(N.MOTS_CLES).every(i => ids.has(i) && dansIndex.has(i)), 'chaque module portant des mots-clés existe et figure dans l\'index de recherche');
ok(N.INTENTIONS.length === 6 && N.INTENTIONS.every(i => i.cibles.length && i.cibles.every(c => dansIndex.has(c))), 'six intentions, chacune vers des modules réels de l\'index');
for (const i of N.INTENTIONS) {
  const trouves = R.classerRecherche(visibles(mgr), i.libelle, 10).map(p => p.href);
  // MODULES-RETRAIT : une destination retirée n'est plus suggérée (écart déclaré) ; les autres restent toutes trouvées.
  const ratees = i.cibles.filter(c => !N.parId(c).retire).map(c => N.parId(c).href).filter(h => !trouves.includes(h));
  ok(ratees.length === 0, 'intention « ' + i.libelle + ' » : tous ses modules de destination non retirés sont trouvés');
  ok(i.cibles.filter(c => N.parId(c).retire).every(c => !trouves.includes(N.parId(c).href)), 'intention « ' + i.libelle + ' » : aucun module retiré n\'est suggéré');
}
const html = lire('NEXUS-App-v1.html');
ok(!/class="intention-card"/.test(html) && !/Que voulez-vous faire \?<\/div>/.test(html), 'Pulse : les six cartes « Que voulez-vous faire ? » sont retirées');
ok(/id="pulseRecherche"/.test(html) && /nexusOuvrirRecherche/.test(html), 'Pulse : bouton « Rechercher » dans le bandeau, ouvre la fenêtre');
ok(/estNiveauManager\) \{ const zr = document\.getElementById\('zoneRecherche'\)/.test(html), 'Pulse : le bloc de recherche du bas est retiré pour le manager (conservé pour l\'employé)');

// 3. Habilitations : même fonction pour le champ de Pulse et la fenêtre
ok(!visibles({ ...mgr, estNiveauManager: false }).some(p => p.role === 'manager'), 'employé : aucune entrée de gestion');
ok(!visibles(mgr).some(p => p.role === 'createur'), 'manager : aucune entrée créateur');
ok(visibles({ ...mgr, employee: { est_createur: true } }).some(p => p.role === 'createur'), 'créateur : voit ses entrées');
ok(!visibles({ ...mgr, pointageActif: false }).some(p => p.href === 'NEXUS-Pointage-v1.html'), 'pointage désactivé pour le site : disparaît');
const essential = { ...mgr, forfaitProfessional: false };
{ const paye = IDX.find(p => p.href === 'NEXUS-Paye-v1.html'); const e = R.etatEntree(paye, essential);
  ok(e.verrouille && e.motif === 'Disponible avec le forfait Professional', 'site Essential : Paye verrouillée, motif « Disponible avec le forfait Professional »');
  ok(!R.etatEntree(paye, mgr).verrouille, 'site Professional : Paye inchangée'); }

// 4. Champ de Pulse : verrouillé = grisé sans lien ; texte injecté échappé (mutant : retrait de l'échappement)
function champPulse(src, c, requete) {
  const x = charger(src); let handler = null; const res = { innerHTML: '', classList: { add() {}, remove() {} }, querySelectorAll: () => [] };
  const input = { placeholder: '', value: requete, addEventListener: (t, f) => { if (t === 'input') handler = f; } };
  x.document = { getElementById: id => id === 'rechercheNexusInput' ? input : id === 'rechercheNexusResultats' ? res : null };
  x.NexusRecherche.initRechercheNexus(c.employee, c.estNiveauManager, c.forfaitProfessional, c.briefNexusInclus, c.pointageRequisManager, c.roleDuJour, c.pointageActif, () => {});
  handler(); return res.innerHTML;
}
{ const sortie = champPulse(null, essential, 'paye'); ok(/data-verrouille="true"/.test(sortie) && !/href="NEXUS-Paye-v1\.html"/.test(sortie) && /Disponible avec le forfait Professional/.test(sortie), 'champ : module Professional grisé, sans lien navigable, avec le motif'); }
const piege = '<img src=x onerror=alert(1)>';
{ const sortie = champPulse(null, mgr, piege); ok(!/<img/.test(sortie) && /&lt;img/.test(sortie), 'champ : la requête est échappée dans le message « aucun module »'); }
{ const src = lire('nexus-recherche.js'); const mut = src.replace(/function echapperRecherche\(t\) \{[\s\S]*?\n  \}/, 'function echapperRecherche(t) { return String(t == null ? \'\' : t); }');
  ok(mut !== src && /<img/.test(champPulse(mut, mgr, piege)), 'mutant « échappement retiré » : détecté (la requête passerait en HTML)'); }

// 5. Fenêtre : DOM minimal, clavier, échappement, entrée verrouillée
class Elt {
  constructor(nom) { this.nom = nom; this.children = []; this.attrs = {}; this.dataset = {}; this.ecouteurs = {}; this.parentNode = null; this.className = ''; this._t = ''; this.id = ''; this.value = ''; }
  get firstChild() { return this.children[0] || null; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
  set textContent(v) { this._t = String(v); this.children = []; } get textContent() { return this._t + this.children.map(c => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, f) { (this.ecouteurs[t] = this.ecouteurs[t] || []).push(f); }
  focus() { this.doc.activeElement = this; } scrollIntoView() {}
}
function monter(c) {
  const x = charger(); vm.runInContext(lire('nexus-recherche-fenetre.js'), x);
  const doc = { activeElement: null, ecouteurs: {}, head: new Elt('head'), body: new Elt('body'),
    createElement: nom => { const e = new Elt(nom); e.doc = doc; return e; }, getElementById: () => null,
    addEventListener(t, f) { (this.ecouteurs[t] = this.ecouteurs[t] || []).push(f); }, removeEventListener(t, f) { this.ecouteurs[t] = (this.ecouteurs[t] || []).filter(g => g !== f); } };
  doc.head.doc = doc; doc.body.doc = doc; x.document = doc; x.location = { href: '' };
  const allees = []; const w = x.NexusRechercheFenetre.ouvrir(c, { naviguer: h => allees.push(h) });
  const taper = (t) => { w.champ.value = t; (w.champ.ecouteurs.input || []).forEach(f => f()); };
  const touche = (key, extra) => { const ev = { key, preventDefault() { this.vu = true; }, ...(extra || {}) }; (doc.ecouteurs.keydown || []).forEach(f => f(ev)); return ev; };
  return { x, doc, w, allees, taper, touche };
}
{ const f = monter(mgr);
  ok(f.w.champ.getAttribute('role') === 'combobox' && f.w.liste.getAttribute('role') === 'listbox' && f.doc.activeElement === f.w.champ, 'fenêtre : combobox et listbox, focus dans le champ');
  f.taper('caisse'); ok(f.w.liste.children.length >= 1 && f.w.liste.children[0].getAttribute('role') === 'option' && f.w.champ.getAttribute('aria-activedescendant') === f.w.liste.children[0].id, 'fenêtre : résultat actif annoncé (aria-activedescendant)');
  f.touche('ArrowDown'); ok(f.w.liste.children[1].getAttribute('aria-selected') === 'true', 'flèche bas : l\'option suivante est active');
  f.touche('ArrowUp'); f.touche('Enter'); ok(f.allees.length === 1 && f.allees[0] === 'NEXUS-Verify-v1.html' || f.allees[0] === IDX.find(p => p.label === 'Verify').href, 'Entrée : ouvre le module actif (Verify)');
  ok(!f.x.NexusRechercheFenetre.estOuverte(), 'après Entrée la fenêtre est fermée'); }
{ const f = monter(mgr); f.taper('marge'); f.touche('Escape'); ok(!f.x.NexusRechercheFenetre.estOuverte() && f.doc.body.children.length === 0, 'Échap : ferme la fenêtre'); }
{ const f = monter(mgr); const e = f.touche('Tab'); ok(e.vu === true && f.doc.activeElement !== f.w.champ, 'Tab : piégé dans la fenêtre (le focus passe au bouton Fermer)'); }
{ const f = monter(mgr); f.taper(piege); const txt = f.w.fond.textContent; ok(txt.includes(piege) && !f.w.fond.children[0].children.some(c => c.nom === 'img'), 'fenêtre : texte injecté affiché comme texte, aucun nœud créé'); ok(/Catégories : Piloter/.test(txt), 'sans résultat : la fenêtre cite les catégories'); }
{ const f = monter(essential); f.taper('paye'); const l = f.w.liste.children[0];
  ok(l.getAttribute('aria-disabled') === 'true' && l.textContent.includes('Disponible avec le forfait Professional'), 'fenêtre, site Essential : Paye grisée avec la mention');
  f.touche('Enter'); ok(f.allees.length === 0 && f.x.NexusRechercheFenetre.estOuverte(), 'Entrée sur un module verrouillé : aucune navigation, la fenêtre reste ouverte'); }
{ const src = lire('nexus-recherche-fenetre.js'); ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(src), 'fenêtre : aucun innerHTML'); }

// 6. Câblage : ⌘ K / Ctrl K, gestion seulement, rien chargé avant la première ouverture
const desk = lire('nexus-desktop.js');
ok(/ev\.metaKey \|\| ev\.ctrlKey/.test(desk) && /toLowerCase\(\) === 'k'/.test(desk) && /ev\.preventDefault\(\); nexusOuvrirRecherche/.test(desk), '⌘ K et Ctrl K ouvrent la recherche (preventDefault)');
ok(/if \(estGestion\) nexusInstallerRechercheUniverselle/.test(desk), 'raccourci et bouton installés pour la gestion seulement');
ok(/async function nexusOuvrirRecherche\(\)[\s\S]*nexusChargerScript\('nexus-recherche-fenetre\.js'\)/.test(desk), 'registre, moteur et fenêtre chargés à la première ouverture seulement');
console.log(n + ' épreuves OK');
