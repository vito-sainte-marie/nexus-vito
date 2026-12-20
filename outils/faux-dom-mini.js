'use strict';
// Faux DOM minimal pour les épreuves sans navigateur (aucun jsdom dans le dépôt). Il ne sait que ce que la ligne d'Optima et la liste du détail utilisent :
// analyse d'un HTML bien formé, id, classes, attributs, sélecteurs simples (#id, .classe, [attribut], descendant), focus, événements, texte.
// Ce n'est PAS un moteur de rendu : aucune mise en page, aucun style, aucun contraste n'est jugé ici (recette navigateur de Guardian).
const VIDES = new Set(['input', 'br', 'img', 'hr', 'meta', 'link']);
function creerDocument() {
  const doc = { _timers: [] };
  class Noeud {
    constructor(tag) { this.tag = tag; this.attrs = {}; this.enfants = []; this.parentNode = null; this.ecouteurs = {}; this._texte = ''; this.value = ''; }
    get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
    get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
    get className() { return this.attrs.class || ''; }
    get firstChild() { return this.enfants[0] || null; }
    setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    addEventListener(t, f) { (this.ecouteurs[t] = this.ecouteurs[t] || []).push(f); }
    dispatch(t, ev) { const e = Object.assign({ type: t, target: this }, ev || {}); for (let n = this; n; n = n.parentNode) (n.ecouteurs[t] || []).forEach(f => f(e)); (doc.ecouteurs[t] || []).forEach(f => f(e)); return e; }
    focus() { doc.activeElement = this; } blur() { if (doc.activeElement === this) doc.activeElement = null; }
    contains(x) { for (let n = x; n; n = n.parentNode) if (n === this) return true; return false; }
    appendChild(c) { this.insertBefore(c, null); return c; }
    insertBefore(c, ref) { if (c.parentNode) c.parentNode.removeChild(c); const i = ref ? this.enfants.indexOf(ref) : -1; if (i < 0) this.enfants.push(c); else this.enfants.splice(i, 0, c); c.parentNode = this; return c; }
    removeChild(c) { const i = this.enfants.indexOf(c); if (i >= 0) { this.enfants.splice(i, 1); c.parentNode = null; if (doc.activeElement && c.contains(doc.activeElement)) doc.activeElement = null; } return c; }
    set innerHTML(h) { this.enfants.forEach(c => { c.parentNode = null; if (doc.activeElement && c.contains(doc.activeElement)) doc.activeElement = null; }); this.enfants = []; analyser(String(h), this); }
    get innerHTML() { return this.enfants.map(serialiser).join(''); }
    get textContent() { return this._texte + this.enfants.map(c => c.textContent).join(''); }
    tous(f, sortie) { this.enfants.forEach(c => { if (f(c)) sortie.push(c); c.tous(f, sortie); }); return sortie; }
    querySelectorAll(sel) { return trouver(this, sel); }
    querySelector(sel) { return trouver(this, sel)[0] || null; }
  }
  const correspond = (n, s) => { const r = /^([a-zA-Z][\w-]*)?(?:#([\w-]+))?((?:\.[\w-]+)*)((?:\[[\w-]+\])*)$/.exec(s); if (!r) throw new Error('sélecteur non géré : ' + s);
    if (r[1] && n.tag !== r[1]) return false; if (r[2] && n.attrs.id !== r[2]) return false; if (r[3]) { const cl = (n.attrs.class || '').split(/\s+/); if (!r[3].slice(1).split('.').every(c => cl.includes(c))) return false; }
    if (r[4]) { if (!r[4].slice(1, -1).split('][').every(a => a in n.attrs)) return false; } return true; };
  function trouver(racine, sel) {
    const parts = sel.trim().split(/\s+/); let ens = [racine];
    parts.forEach(p => { const nxt = []; ens.forEach(e => e.tous(n => correspond(n, p), nxt)); ens = [...new Set(nxt)]; });
    return ens;
  }
  function serialiser(n) { if (n.tag === '#texte') return n._texte; const a = Object.keys(n.attrs).map(k => ' ' + k + (n.attrs[k] === '' ? '' : '="' + n.attrs[k] + '"')).join(''); return '<' + n.tag + a + '>' + (VIDES.has(n.tag) ? '' : n.innerHTML + '</' + n.tag + '>'); }
  function analyser(h, parent) {
    const re = /<(\/?)([a-zA-Z0-9]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g; let m, pile = [parent];
    while ((m = re.exec(h))) {
      const cur = pile[pile.length - 1];
      if (m[4] !== undefined) { const t = new Noeud('#texte'); t._texte = m[4]; cur.appendChild(t); continue; }
      if (m[1]) { if (pile.length > 1) pile.pop(); continue; }
      const n = new Noeud(m[2].toLowerCase()); (m[3].match(/[\w-]+(?:="[^"]*")?/g) || []).forEach(a => { const i = a.indexOf('='); if (i < 0) n.attrs[a] = ''; else n.attrs[a.slice(0, i)] = a.slice(i + 2, -1); });
      if (n.attrs.value !== undefined) n.value = n.attrs.value; cur.appendChild(n); if (!VIDES.has(n.tag)) pile.push(n);
    }
  }
  doc.ecouteurs = {}; doc.activeElement = null;
  doc.createElement = tag => new Noeud(tag);
  doc.addEventListener = (t, f) => { (doc.ecouteurs[t] = doc.ecouteurs[t] || []).push(f); };
  doc.corps = new Noeud('body'); doc.head = new Noeud('head');
  doc.getElementById = id => trouver(doc.corps, '#' + id)[0] || null;
  doc.querySelector = s => trouver(doc.corps, s)[0] || null;
  doc.dispatch = (t, ev) => (doc.ecouteurs[t] || []).forEach(f => f(Object.assign({ type: t }, ev || {})));
  // Minuteries pilotées à la main : l'épreuve décide quand le relâchement « arrive ».
  doc.setTimeout = f => { doc._timers.push(f); return doc._timers.length; };
  doc.vider = () => { const l = doc._timers.splice(0); l.forEach(f => f()); };
  return doc;
}
module.exports = { creerDocument };
