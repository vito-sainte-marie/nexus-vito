// PRIX-DU-MOIS-HISTORISES, lot A : la saisie du prix du mois, partagée entre la carte de rappel de Pulse et
// Paramètres Station (une voix : même formulaire, même écrivain, nexus-prix-du-mois.js).
// rendre(vue) rend le HTML ; brancher(racine, deps) pose les écouteurs. Aucune alerte native : les refus sont écrits
// sous le champ (role="alert", aria-invalid, focus). Aucun nom de personne n'est affiché ni écrit.
// Feuille de style : jetons de la page seulement (var(--...)), aucune couleur en dur.
(function (global) {
  'use strict';

  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const CARTE = [['sp', 'sp95'], ['go', 'go'], ['gnr', 'gnr']];
  const NOM = { sp: 'Sans plomb (SP)', go: 'Gasoil (GO)', gnr: 'Gasoil non routier (GNR)' };
  const LIBELLE_ENREGISTRER = 'Enregistrer les prix du mois';
  const LIBELLE_CONFIRMER = 'Confirmer et enregistrer les prix du mois';
  const LIBELLE_VENTE_SEULE = 'Enregistrer les prix de vente seulement';

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Vente au millième ; achat : cinq décimales au plus, sans zéros inutiles au-delà du millième (1,712 ; 1,92108).
  const prix = (x, champ) => (x == null ? '' : (champ === 'achat' ? Number(x).toFixed(5).replace(/0{1,2}$/, '') : Number(x).toFixed(3)).replace('.', ','));

  function libelleMois(moisOuDate) {
    const m = /^(\d{4})-(\d{2})/.exec(String(moisOuDate || ''));
    return m ? MOIS[Number(m[2]) - 1] + ' ' + m[1] : '';
  }

  const STYLE = `
  .pdm{display:flex; flex-direction:column; gap:12px; margin:0;}
  .pdm-ligne{border-top:1px solid var(--hairline); padding-top:10px;}
  .pdm-ligne:first-of-type{border-top:0; padding-top:0;}
  .pdm-nom{font-size:13px; font-weight:600; color:var(--text); margin-bottom:6px;}
  .pdm-champs{display:grid; grid-template-columns:1fr 1fr; gap:10px;}
  .pdm-champ label{display:block; font-size:12px; color:var(--text-mid); margin-bottom:4px;}
  .pdm-champ input{width:100%; box-sizing:border-box; min-height:44px; padding:8px 10px; border-radius:8px; border:1px solid var(--hairline); background:var(--panel-raised); color:var(--text); font-family:var(--mono); font-size:16px;}
  .pdm-champ input[aria-invalid="true"]{border-color:var(--red, var(--amber));}
  .pdm-prec{font-size:11px; color:var(--text-dim); margin-top:4px; line-height:1.4;}
  .pdm-prec.pdm-ambre{color:var(--amber);}
  .pdm-err{font-size:12px; color:var(--red, var(--amber)); margin-top:4px; line-height:1.4;}
  .pdm-err[hidden], .pdm-avert[hidden]{display:none;}
  .pdm-avert{border:1px solid var(--amber); border-radius:8px; padding:10px 12px; font-size:12.5px; color:var(--text); line-height:1.5;}
  .pdm-avert ul{margin:6px 0 0; padding-left:18px;}
  .pdm-actions{display:flex; flex-direction:column; gap:8px;}
  .pdm-bouton{min-height:44px; padding:10px 14px; border-radius:10px; font-size:13px; font-weight:600; cursor:pointer; border:1px solid var(--hairline); background:var(--panel-raised); color:var(--text); width:100%;}
  .pdm-bouton.pdm-primaire{background:var(--cyan); color:var(--on-cyan, var(--bg)); border-color:var(--cyan);}
  .pdm-bouton[disabled]{opacity:.6; cursor:default;}
  .pdm-note{font-size:11.5px; color:var(--text-mid); line-height:1.5;}
  .pdm-etat{font-size:12.5px; line-height:1.5; color:var(--text-mid);}
  .pdm-etat[data-ton="ok"]{color:var(--green);}
  .pdm-etat[data-ton="ambre"]{color:var(--amber);}
  .pdm-etat[data-ton="erreur"]{color:var(--red, var(--amber));}
  `;

  function injecterStyle(doc) {
    if (!doc || doc.getElementById('pdm-style')) return;
    const s = doc.createElement('style'); s.id = 'pdm-style'; s.textContent = STYLE; doc.head.appendChild(s);
  }

  // vue : { actifs: { sp95, go, gnr }, transition: bool, intro: texte facultatif }
  function rendre(vue) {
    const actifs = (vue && vue.actifs) || {};
    const lignes = CARTE.map(([c, cle]) => {
      const a = actifs[cle] || null;
      const prefV = a && a.duMois ? prix(a.vente) : '';
      const prefA = a && a.duMois ? prix(a.achat, 'achat') : '';
      let prec;
      if (!a) prec = '<div class="pdm-prec pdm-ambre">Aucun tarif enregistré.</div>';
      else if (a.duMois) prec = '<div class="pdm-prec">Tarif du mois : vente ' + esc(prix(a.vente)) + ', achat ' + esc(prix(a.achat, 'achat')) + '.</div>';
      else prec = '<div class="pdm-prec pdm-ambre">Dernier mois enregistré : ' + esc(libelleMois(a.dateEffet)) + ', vente ' + esc(prix(a.vente)) + ', achat ' + esc(prix(a.achat, 'achat')) + '.</div>';
      const champ = (nom, libelle, val) => '<div class="pdm-champ"><label for="pdm-' + c + '-' + nom + '">' + libelle + ' (€/L)</label>'
        + '<input type="text" inputmode="decimal" autocomplete="off" id="pdm-' + c + '-' + nom + '" data-pdm-champ="' + c + ':' + nom + '" placeholder="' + (nom === 'achat' ? '0,00000' : '0,000') + '" value="' + esc(val) + '" aria-describedby="pdm-' + c + '-' + nom + '-err">'
        + '<div class="pdm-err" id="pdm-' + c + '-' + nom + '-err" role="alert" hidden></div></div>';
      return '<div class="pdm-ligne" data-carburant="' + c + '"><div class="pdm-nom">' + esc(NOM[c]) + '</div>'
        + '<div class="pdm-champs">' + champ('vente', 'Vente', prefV) + champ('achat', 'Achat', prefA) + '</div>' + prec + '</div>';
    }).join('');
    return '<form class="pdm" novalidate data-pdm="formulaire">'
      + (vue && vue.intro ? '<div class="pdm-note">' + esc(vue.intro) + '</div>' : '')
      + lignes
      + '<div class="pdm-avert" data-pdm="avertissements" role="alert" hidden></div>'
      + (vue && vue.moisSaisie ? '<div class="pdm-note" data-pdm="mois-saisie">Ces prix seront enregistrés pour <b>' + esc(libelleMois(vue.moisSaisie)) + '</b>.</div>' : '')
      + '<div class="pdm-actions">'
      + '<button type="button" class="pdm-bouton pdm-primaire" data-pdm="enregistrer">' + LIBELLE_ENREGISTRER + '</button>'
      + (vue && vue.transition ? '<button type="button" class="pdm-bouton" data-pdm="vente-seule">' + LIBELLE_VENTE_SEULE + '</button>' : '')
      + '</div>'
      + (vue && vue.transition ? '<div class="pdm-note">« Vente seulement » met à jour le prix de vente du mois sans l\'historique des prix d\'achat. Ce bouton disparaîtra après la période de transition.</div>' : '')
      + '<div class="pdm-etat" data-pdm="etat" role="status" aria-live="polite"></div>'
      + '</form>';
  }

  // PRIX-DU-MOIS-TRANSITION : la carte de rappel du Conseiller (Pulse). vue : { mois: 'AAAA-MM', premier: bool, avantHistorique: bool }.
  // En-tête « Prix du mois » ; « Rappel du 1er du mois » seulement le 1er. Prix déjà dans station_config (avant l'historique) : une ligne
  // discrète, aucune demande de saisie, rien sur la remise en cuve. Aucune des deux sources : demande de saisie, avec le texte « 0 € ».
  function rendreRappel(vue) {
    const v = vue || {};
    const lib = libelleMois(v.mois);
    const sous = 'Prix du mois' + (v.premier ? ' \u00b7 Rappel du 1\u1d49\u02b3 du mois' : '');
    const corps = v.avantHistorique
      ? '<div class="pdm-note" data-pdm="avant-historique">Prix de ' + esc(lib) + ' enregistrés avant l\'historique : ils seront archivés par la reprise des mois passés.</div>'
      : '<div class="conseiller-text">Les prix carburants ne sont pas encore enregistrés pour ce mois. Indiquez le prix de vente et le prix d\'achat de chaque carburant : sans le prix du mois, <b>la remise en cuve reste à 0 €</b> dans Nexus Verify.</div>'
        + '<div id="rappelPrixFormulaire"></div>';
    return '<div class="conseiller-card"><div class="conseiller-head">'
      + '<img class="conseiller-avatar" src="assets/avatar/nexus-avatar-96.png" srcset="assets/avatar/nexus-avatar-64.png 64w, assets/avatar/nexus-avatar-96.png 96w, assets/avatar/nexus-avatar-128.png 128w" sizes="52px" alt="Conseiller NEXUS">'
      + '<div><div class="conseiller-name">CONSEILLER NEXUS</div><div class="conseiller-sub" data-pdm="entete">' + sous + '</div></div></div>'
      + corps + '</div>';
  }

  // deps : { module (NexusPrixDuMois), client, siteId, employeId, obtenirFuseau (async), jourDansFuseau,
  //          maintenant () => Date, apres (resultat) }
  function brancher(racine, deps) {
    const q = (s) => racine.querySelector(s);
    const bEnreg = q('[data-pdm="enregistrer"]'), bVente = q('[data-pdm="vente-seule"]');
    const zoneAvert = q('[data-pdm="avertissements"]'), zoneEtat = q('[data-pdm="etat"]');
    const champs = Array.from(racine.querySelectorAll('[data-pdm-champ]'));
    let confirmation = false;

    const lireTextes = () => {
      const t = {};
      champs.forEach((el) => { const [c, n] = el.getAttribute('data-pdm-champ').split(':'); (t[c] = t[c] || {})[n] = el.value; });
      return t;
    };
    const etat = (texte, ton) => { zoneEtat.textContent = texte || ''; if (ton) zoneEtat.setAttribute('data-ton', ton); else zoneEtat.removeAttribute('data-ton'); };
    const viderErreurs = () => {
      champs.forEach((el) => { el.removeAttribute('aria-invalid'); const e = racine.querySelector('#' + el.id + '-err'); if (e) { e.textContent = ''; e.hidden = true; } });
    };
    const reinitialiserConfirmation = () => { confirmation = false; bEnreg.textContent = LIBELLE_ENREGISTRER; zoneAvert.hidden = true; zoneAvert.textContent = ''; };
    champs.forEach((el) => el.addEventListener('input', () => { reinitialiserConfirmation(); }));

    async function soumettre(mode) {
      viderErreurs(); etat('');
      [bEnreg, bVente].forEach((b) => { if (b) b.disabled = true; });
      let r;
      try {
        const fuseau = await deps.obtenirFuseau();
        r = await deps.module.enregistrerPrixDuMois({
          client: deps.client, siteId: deps.siteId, employeId: deps.employeId,
          instant: deps.maintenant(), fuseau, jourDansFuseau: deps.jourDansFuseau,
          textes: lireTextes(), mode, confirme: confirmation,
        });
      } catch (e) {
        console.error('Prix du mois :', e);
        r = { statut: 'echec_lecture', message: 'Une erreur est survenue : rien n\'est enregistré. Réessayez.' + (e && e.message ? ' Détail : ' + e.message : '') };
      }
      [bEnreg, bVente].forEach((b) => { if (b) b.disabled = false; });

      if (r.statut === 'erreurs') {
        let premier = null;
        r.erreurs.forEach((er) => {
          const el = racine.querySelector('#pdm-' + er.carburant + '-' + er.champ);
          const err = racine.querySelector('#pdm-' + er.carburant + '-' + er.champ + '-err');
          if (el) { el.setAttribute('aria-invalid', 'true'); premier = premier || el; }
          if (err) { err.textContent = er.message; err.hidden = false; }
        });
        if (premier) premier.focus();
        etat(r.message, 'erreur'); return r;
      }
      if (r.statut === 'confirmation') {
        confirmation = true; bEnreg.textContent = LIBELLE_CONFIRMER;
        zoneAvert.innerHTML = '<div>À vérifier avant d\'enregistrer :</div><ul>' + r.avertissements.map((a) => '<li>' + esc(a.message) + '</li>').join('') + '</ul>';
        zoneAvert.hidden = false; etat('Appuyez de nouveau pour confirmer.', 'ambre'); return r;
      }
      if (r.statut === 'ok') {
        reinitialiserConfirmation();
        let txt = r.message;
        if (r.receptionsPrixPrecedent > 0) txt += ' ' + r.receptionsPrixPrecedent + (r.receptionsPrixPrecedent === 1 ? ' réception de ce mois garde' : ' réceptions de ce mois gardent') + ' le prix précédent.';
        etat(txt, 'ok');
        if (deps.apres) deps.apres(r);
        return r;
      }
      etat(r.message, 'erreur');
      return r;
    }

    bEnreg.addEventListener('click', () => soumettre('complet'));
    if (bVente) bVente.addEventListener('click', () => soumettre('vente_seule'));
    return { soumettre };
  }

  const API = { rendre, rendreRappel, brancher, injecterStyle, libelleMois, STYLE, LIBELLE_ENREGISTRER, LIBELLE_CONFIRMER, LIBELLE_VENTE_SEULE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.NexusPrixDuMoisCarte = API;
})(typeof window !== 'undefined' ? window : globalThis);
