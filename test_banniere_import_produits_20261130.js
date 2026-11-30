'use strict';
/* Bannière IMPORT-CADENCE de Produits : jamais visible vide, aucune place gagnée après le premier rendu. Défaut signalé en #409 (7264799060). */
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync(__dirname + '/NEXUS-Produits-v1.html', 'utf8');
let n = 0; const t = (nom, f) => { try { f(); n++; console.log('ok  ' + nom); } catch (e) { console.log('KO  ' + nom + ' : ' + e.message); process.exitCode = 1; } };

t('[hidden] l’emporte sur display:flex', () => assert(/\.imp-ban\[hidden\]\s*\{\s*display:\s*none/.test(h)));
t('la place est réservée dès le premier rendu (imp-att, hauteur minimale, contenu invisible)', () => {
  assert(/<div class="imp-ban imp-att" id="impBanniere"[^>]*aria-busy="true"/.test(h));
  assert(/\.imp-ban\.imp-att\{[^}]*min-height:\s*\d+px/.test(h) && /\.imp-ban\.imp-att>\*\{visibility:hidden/.test(h));
  assert(!/id="impBanniere"[^>]*\shidden/.test(h), 'plus de hidden au départ : la place est tenue par imp-att');
});
const bloc = h.slice(h.indexOf("const ban = document.getElementById('impBanniere')"), h.indexOf("console.error('import_cadence_etat:'"));
t('la place est libérée sur chaque sortie sans bannière', () => {
  assert(/const liberer = \(\) => \{ ban\.hidden = true; ban\.classList\.remove\('imp-att'\)/.test(bloc));
  assert(/APERCU \|\| typeof nexusClient\.rpc !== 'function'\) \{ liberer\(\); return; \}/.test(bloc), 'aperçu / sans rpc');
  assert(/error \|\| !data \|\| data\.evaluable === false \|\| data\.etat === 'non_suivi'\) \{ liberer\(\); return; \}/.test(bloc), 'erreur, non évaluable, non suivie');
  assert(/catch \(e\) \{ clearTimeout\(garde\); liberer\(\);/.test(bloc), 'exception');
  assert(/setTimeout\(\(\) => \{ tardive = true; liberer\(\); \}, 5000\)/.test(bloc), 'garde : jamais une place vide durable');
});
t('la bannière n’est montrée qu’une fois remplie, sur la place réservée', () => {
  const i = bloc.indexOf("impBanTitre').textContent"), j = bloc.indexOf('ban.hidden = false'), k = bloc.indexOf("ban.className = 'imp-ban ' + classe");
  assert(i > 0 && j > i && k > i, 'titre posé avant la levée de imp-att');
  assert(/ban\.className = 'imp-ban ' \+ classe;/.test(bloc) && !/imp-att/.test(bloc.slice(k, k + 40)), 'la classe imp-att part avec le remplissage');
});
t('réponse tardive (après la garde de 5 s) : rien n\'est affiché, la page ne redescend pas', () => {
  const i = bloc.indexOf('await nexusClient.rpc'), j = bloc.indexOf('if (tardive) return;'), k = bloc.indexOf("impBanTitre').textContent");
  assert(/let tardive = false;/.test(bloc) && i > 0 && j > i && k > j, 'le drapeau est lu juste après la réponse, avant tout remplissage');
});
/* Comportement : on rejoue le bloc dans un DOM minimal, avec une réponse qui arrive après la garde. */
t('comportement : réponse à 6 s => place libérée à 5 s, bannière jamais montrée', () => {
  const sauve = { st: global.setTimeout, ct: global.clearTimeout };
  const file = []; let now = 0;
  global.setTimeout = (f, ms) => { file.push({ f, at: now + ms }); return file.length; };
  global.clearTimeout = id => { if (file[id - 1]) file[id - 1].f = null; };
  const el = id => ({ id, hidden: false, className: 'imp-ban imp-att', textContent: '', classList: { remove(c) { this.o.className = this.o.className.replace(c, '').trim(); } }, removeAttribute() {}, setAttribute() {} });
  const ban = el('ban'); ban.classList.o = ban;
  const doc = { getElementById: id => id === 'impBanniere' ? ban : el(id) };
  let rep; const p = new Promise(r => { rep = r; });
  const nexusClient = { rpc: () => p }, APERCU = false, console2 = console;
  const corps = bloc.slice(0, bloc.indexOf('} catch (e)') ) + '} catch (e) { clearTimeout(garde); liberer(); }';
  const f = new Function('document', 'nexusClient', 'APERCU', 'return (async function () {' + corps + '})();');
  const fin = f(doc, nexusClient, APERCU);
  now = 5000; file.forEach(x => x.f && x.at <= now && x.f());
  assert(ban.hidden === true, 'garde : place libérée à 5 s');
  rep({ data: { evaluable: true, etat: 'en_retard', retard_jours: 3, ventes: { suivi: true }, stock: {} }, error: null });
  return fin.then(() => {
    global.setTimeout = sauve.st; global.clearTimeout = sauve.ct;
    assert(ban.hidden === true && ban.textContent === '' && !/s-late/.test(ban.className), 'rien affiché après la garde');
    console.log('ok  réponse tardive : rien affiché'); n++;
  }, e => { global.setTimeout = sauve.st; global.clearTimeout = sauve.ct; throw e; });
});
console.log(n + ' vérifications réussies');
