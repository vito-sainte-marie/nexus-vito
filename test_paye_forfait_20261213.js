// E8 (décision du gérant, 13/12/2026) : la Paye est réservée au forfait Professional. Garde de page = registre.
// Un site Essential ne charge pas la Paye par l'URL directe ; un site Professional est inchangé ; mutant « garde retirée ».
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const page = lire('NEXUS-Paye-v1.html');
const g = {}; new Function('window', lire('nexus-navigation.js'))(g);
assert.strictEqual(g.NexusNavigation.parHref('NEXUS-Paye-v1.html').forfait, 'professional'); console.log('OK le registre porte forfait professional pour la Paye');
assert(/<script src="nexus-forfait\.js\?v=[^"]+"><\/script>/.test(page) && page.indexOf('nexus-forfait.js') < page.indexOf('nexusRequireAuth().then(')); console.log('OK la page charge nexus-forfait.js avant son démarrage');
function demarrage(src) {
  const m = /(nexusRequireAuth\(\)\.then\(async employee=>\{[\s\S]*?\}\)\.catch\(e=>\{[^\n]*\}\);)/.exec(src); assert(m, 'démarrage introuvable'); return m[1];
}
async function jouer(src, forfaitOk) {
  const appels = []; const ctx = { reloadAppele: false, redirections: [], EMPLOYEE: null };
  const employee = { site_id: 's1', role: 'manager' };
  Object.assign(ctx, {
    nexusRequireAuth: () => Promise.resolve(employee), nexusRequireGestion: () => true,
    NexusForfait: { nexusRequireProfessional: async (f, site) => { appels.push([f, site]); if (!forfaitOk) ctx.redirections.push('NEXUS-App-v1.html?forfait_requis=' + f); return forfaitOk; } },
    document: { getElementById: () => ({ innerHTML: '' }), querySelector: () => null }, SITE: null, COMMERCE: null,
    nomDuCommerce: () => Promise.resolve('Station Fictive'), ECHAPPE: x => x, reload: async () => { ctx.reloadAppele = true; },
  });
  vm.createContext(ctx);
  vm.runInContext(demarrage(src).replace(/EMPLOYEE=employee;/, 'EMPLOYEE=employee;'), ctx);
  await new Promise(r => setTimeout(r, 20));
  return { ...ctx, appels };
}
(async () => {
  const ess = await jouer(page, false);
  assert.strictEqual(ess.reloadAppele, false); assert.deepStrictEqual(ess.appels, [['NEXUS-Paye-v1.html', 's1']]); assert.deepStrictEqual(ess.redirections, ['NEXUS-App-v1.html?forfait_requis=NEXUS-Paye-v1.html']);
  console.log('OK site Essential : la Paye ne se charge pas, retour à Pulse avec forfait_requis');
  const pro = await jouer(page, true); assert.strictEqual(pro.reloadAppele, true); console.log('OK site Professional : la Paye se charge, inchangée');
  const mut = page.replace(/if\(!\(await NexusForfait\.nexusRequireProfessional\('NEXUS-Paye-v1\.html',employee\.site_id\)\)\)return;/, ''); assert.notStrictEqual(mut, page);
  const m = await jouer(mut, false); assert.strictEqual(m.reloadAppele, true, 'le mutant doit laisser passer un site Essential'); console.log('OK mutant « garde retirée » détecté (la Paye se chargerait sur Essential)');
  console.log('4 épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
