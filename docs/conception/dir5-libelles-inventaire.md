# DIR-5 : inventaire des libellés (annexe de la fiche)

Annexe de `dir5-libelles-pour-decider-fiche.md`. Relevé fait par recherche de motifs sur `origin/production` au `a329d0bf` (83 pages `NEXUS-*.html` et tous les `nexus-*.js`), hors lignes de commentaire, `console.*` et `throw`. Chaque ligne : fichier, ligne, texte de la ligne (tronqué à 150 caractères ; tirets longs notés « [tiret long] », espaces insécables remplacées par une espace simple pour l'impression).
Chaque tableau est coupé en deux : les pages et fichiers concernés, puis, À PART, ceux qui sont GELÉS (Inventaire Manager, Catalogue-Anomalies, Contrôle produits, Dates courtes et son Relevé, `nexus-lecture-code.js`) : « après le gel », jamais touchés, aucun `?v=` modifié.
Limites : un relevé par motifs ne comprend pas le code : il peut surcompter (une ligne qui contient le motif sans l'afficher) et sous-compter (un texte assemblé en plusieurs morceaux, un accord fait par une fonction partagée). Il est complété à la lecture pour les points 1, 3 et 4 (fiche, sections 3 à 7). Les pages de débogage (`NEXUS-Debug*.html`) sont listées mais ne comptent pas dans le lot.


## Point 1 : noms de moteur à l'écran (motifs : NexusRisques, Jeu moteur, Stock Engine, « moteur », NEXUS RECONCILE)

**52 ligne(s) concernée(s), 0 ligne(s) gelée(s).**

### Pages et fichiers concernés

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-API-v1.html | 13 | <meta name="description" content="L'API NEXUS lit vos ventes de caisse en lecture seule et reçoit vos déclarations terrain (contrôles stock, campagnes |
| NEXUS-API-v1.html | 310 | <div class="code-note">Cet objet est la sortie du moteur, pas un endpoint que vous consommez directement [tiret long] il illustre ce que devient une s |
| NEXUS-API-v1.html | 533 | <p><b>La donnée d'origine n'est jamais perdue.</b> Chaque ligne reçue de la caisse est conservée telle quelle, séparément des calculs NEXUS [tiret lon |
| NEXUS-Achats-v1.html | 648 | Cartes, à examiner, graphique et tableau lisent alors JEU.mode1 (agrégat et vue du moteur) ; le mode 2 ne s'affiche qu'avec une livraison. */ |
| NEXUS-Achats-v1.html | 825 | action « Examiner les références concernées ». Aucun tri ni calcul ici : v.a_examiner est dans l'ordre du moteur (comparerReferencesMode1). */ |
| NEXUS-Achats-v1.html | 1254 | if (v === null) return 'Aucun délai saisi. Saisissez un nombre de jours, ou Réinitialiser pour rétablir le délai par défaut du moteur (' + d + NB + 'j |
| NEXUS-Achats-v1.html | 1255 | if (v === d) return fiab('estime') + ' Délai par défaut du moteur : ' + d + NB + 'jours. Le délai reste modifiable.'; |
| NEXUS-Boite-Reception-v1.html | 167 | let etatMoteur = null; // ligne moteur_documentaire_etat du site (widget "État du moteur documentaire", 07/08/2026) |
| NEXUS-Boite-Reception-v1.html | 436 | const typeTxt = r.type === 'facture' ? 'Facture (texte natif détecté)' : 'Bon [tiret long] envoyé au moteur OCR de l\'iMac'; |
| NEXUS-Boite-Reception-v1.html | 586 | <div class="em-note">L'iMac qui héberge le moteur semble éteint ou déconnecté du réseau. Pas d'inquiétude : le traitement des documents en attente rep |
| NEXUS-Boite-Reception-v1.html | 611 | <div class="cd-sous">Bon de livraison [tiret long] ${d.ocr && d.ocr.status === 'erreur' ? (d.ocr.erreur_message \|\| 'erreur inconnue') : 'traité par  |
| NEXUS-Boite-Reception-v1.html | 676 | <div class="info-note">Une facture PDF avec du texte natif est lue directement dans le navigateur. Une photo ou un PDF scanné part dans la file du mot |
| NEXUS-Brief-v1.html | 1160 | ceQuiSembleLExpliquer: 'Détecté par le moteur ${NexusMoteursRegistre.nomPublic(p.moteur) \|\| p.moteur} à partir de ${MOTEUR_SOURCE[p.moteur] \|\| 'do |
| NEXUS-Brief-v1.html | 1759 | s = s.replace(/NexusRisques/g, 'le contrôle des risques').replace(/moteurs actifs/gi, 'sources actives'); |
| NEXUS-Brief-v1.html | 1847 | await nexusChargerPdf(); // B0-perf-6 : pdf-lib et le moteur PDF ne se chargent qu'à la demande. |
| NEXUS-Brief-v1.html | 2071 | if (a.id === 'fdj') det.push('Tirage : non disponible (le moteur lit le grattage)'); |
| NEXUS-CGU-v1.html | 209 | <h2>Fonctionnement du moteur décisionnel</h2> |
| NEXUS-Comptes-Clients-v1.html | 821 | <div><div class="cr-texte">Contrôler automatiquement les bons</div><div class="cr-sub">Dès que le rapprochement NEXUS RECONCILE sera actif (Phase 2).< |
| NEXUS-Documentation-v1.html | 502 | donneesSources: "Le fichier lui-même [tiret long] texte natif du PDF (lu 100% dans le navigateur) pour une facture, ou passage par le moteur OCR de l' |
| NEXUS-Documentation-v1.html | 624 | <div class="bloc-label">🔹 À quoi sert ce moteur ?</div> |
| NEXUS-FAQ-v1.html | 250 | "text": "Le dirigeant retrouve notamment : les priorités du jour ; les anomalies à contrôler ; les résultats importants ; les actions à déléguer ; les |
| NEXUS-FAQ-v1.html | 598 | <li>les recommandations du moteur décisionnel.</li> |
| NEXUS-FDJ-Analyse-v1.html | 210 | <footer>NEXUS FDJ · Pilotage v1 · Moteur de clairvoyance manager<span class="nexus-pied-site" hidden> · <span class="nexus-nom-commerce"></span></span |
| NEXUS-FDJ-Analyse-v1.html | 730 | <div class="stat-row"><div class="stat-label">Jeu moteur</div><div class="stat-value">${jeuMoteur ? nomJeu(jeuMoteur) : '[tiret long]'}</div></div> |
| NEXUS-FDJ-Analyse-v1.html | 1723 | { label: 'Jeu moteur', valeur: donnees.jeuMoteur ? '${donnees.jeuMoteur.nom} [tiret long] ${fmtEuro(donnees.topJeux[0].ca)}' : '[tiret long]' }, |
| NEXUS-Parametres-Comptes-Clients-v1.html | 352 | <div class="bloc-desc">Utilisées par NEXUS RECONCILE pour comparer bons et lignes de facture (Phase 2 [tiret long] moteur de rapprochement, pas encore |
| NEXUS-Parametres-Inventaire-v1.html | 2344 | <div class="param-note">Le seuil de démarque et le seuil de casse ne sont pas encore utilisés par un moteur de calcul dédié [tiret long] ils sont enre |
| NEXUS-Parametres-Station-v1.html | 311 | CELLES du moteur de paye, et non une table recopiée (§2, 09/10/2026). --> |
| NEXUS-Paye-v1.html | 19 | contextuel. Rien n'est recalculé ici [tiret long] la présentation change, le moteur |
| NEXUS-Rapport-v1.html | 575 | await nexusChargerPdf(); // B0-perf-6 : pdf-lib et le moteur PDF ne se chargent qu'à la demande. |
| nexus-achats-import.js | 159 | stock_initial: nonDisponible('stock_initial_absent', ['référence inconnue du moteur de stock']), |
| nexus-achats-import.js | 330 | const FENETRE_VENTES_MODE1 = 90; // jours de périodes candidates à l'observation ; le moteur n'en retient que 28 |
| nexus-achats-jeu-fictif.js | 771 | "note": "Entrées seulement : la courbe, le point de couverture et l'échéance sont calculés par le moteur (serieCouverture).", |
| nexus-brief-performance.js | 175 | const INFO = 'Tout est lu dans les moteurs existants, rien n\'est recalculé : Carburants et FDJ en moyenne par jour complet (jour en cours exclu), Mar |
| nexus-cockpit-stock-v3.js | 60 | section.innerHTML='<div class="section-title">État du stock <span class="badge badge-derived">Stock Engine NEXUS</span></div><div class="ncs-card"><sp |
| nexus-cockpit-stock-v3.js | 88 | <div class="section-title">État du stock <span class="badge badge-derived">Stock Engine NEXUS</span></div> |
| nexus-cockpit-stock-v3.js | 125 | if(e&&e.code==='moteur-absent'){section.innerHTML='<div class="section-title">État du stock <span class="badge badge-derived">Stock Engine NEXUS</span |
| nexus-cockpit-stock-v3.js | 126 | section.innerHTML='<div class="section-title">État du stock <span class="badge badge-derived">Stock Engine NEXUS</span></div><div class="ncs-card"><di |
| nexus-conseiller-donnees.js | 255 | if (Date.now() - debut >= attenteMs) throw erreurLecture('stock_reel', { message: 'Stock Engine non chargé' }); |
| nexus-definitions.js | 82 | definition: 'Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine.', |
| nexus-inventaire-plan-donnees.js | 119 | : reglesParProduitId; // filet de sécurité si le moteur n'est pas chargé [tiret long] comportement historique (règle produit brute uniquement) |
| nexus-radar-stock-v3.js | 45 | if(sub) sub.textContent='Stock Engine connecté · données distinguées réel / théorique'; |
| nexus-radar-stock-v3.js | 84 | note.textContent='Les domaines non mesurables restent neutres. Le Stock Engine est maintenant connecté au Radar : NEXUS distingue stock physique, stoc |
| nexus-rapport-direction-moteur.js | 580 | causeProbable: "Confirmé par comparaison à la référence historique propre de la catégorie (NexusRisques) [tiret long] pas une simple comparaison à la  |
| nexus-rapport-direction-pdf.js | 319 | { a: 'Volumes carburant', b: 'Litrages captés à la clôture de caisse (audits_caisse), somme du moteur carburant' }, |
| nexus-rapport-moteur.js | 188 | detail: 'CA FDJ : ${formaterEuros(e.fdj.caActuel)}${evol != null ? ' (${evol >= 0 ? '+' : ''}${(evol * 100).toFixed(1)} %)' : ''}${e.fdj.jeuMoteur ? ' |
| nexus-scanner-stock-v3.js | 37 | el.innerHTML='<div class="nss-head"><div class="nss-title">Contexte stock</div><span class="nss-badge">Stock Engine</span></div> |
| nexus-secteurs-moteur.js | 346 | maitrise: lectureMait('non_mesuree'), donnees: { date: facteurs && facteurs.dateFinPaire ? facteurs.dateFinPaire : null }, // aucune preuve que Commer |
| nexus-secteurs-moteur.js | 399 | corps = '${nbEcarts} écart${nbEcarts > 1 ? 's' : ''} actif${nbEcarts > 1 ? 's' : ''} détecté${nbEcarts > 1 ? 's' : ''}, dont ${nbCategoriesQualifiees} |
| nexus-secteurs-moteur.js | 403 | corps = '${nbCategoriesQualifiees} catégorie${nbCategoriesQualifiees > 1 ? 's' : ''} avec signal faible ou plus, confirmée${nbCategoriesQualifiees > 1 |
| nexus-secteurs-moteur.js | 440 | const anomaliesTxt = nbConf > 0 ? '${nbConf} catégorie${pl(nbConf)} tarifaire${pl(nbConf)} confirmée${pl(nbConf)} par NexusRisques' : null; |
| nexus-secteurs-moteur.js | 537 | const detail = 'CA FDJ : ${Math.round(caGrattage).toLocaleString('fr-FR')} € sur 7 jours${evolutionCa != null ? ' (${evolutionCa >= 0 ? '+' : ''}${(ev |

### Après le gel (non touchés)

| Fichier | Ligne | Texte actuel |
|---|---|---|

## Point 2 : accords singulier et pluriel (motifs : « (s) » littéral, nombre suivi d'un pluriel non conditionné)

**280 ligne(s) concernée(s), 11 ligne(s) gelée(s).**

### Pages et fichiers concernés

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-Achats-v1.html | 462 | const texteDelai = (n) => 'Délai fournisseur estimé à ' + n + ' jours par défaut : aucune condition de règlement n\'est enregistrée pour ce fournisseu |
| NEXUS-Admin-API-v1.html | 202 | <td>${s.nb_recus} reçu(s)${s.nb_erreurs ? ', ${s.nb_erreurs} erreur(s)' : ''}</td> |
| NEXUS-Analyse-Ecarts-v1.html | 1019 | if (orphelines) html = '<div class="emp-bandeau-inhabituel">${orphelines} opération(s) de régularisation rattachée(s) à un écart hors de la sélection. |
| NEXUS-App-v1.html | 2229 | return '${maj(c.plusFort.nom)} le plus fort · ${c.plusFaible.nom} le plus faible (litres, ${c.fenetreSemaines} semaines)'; |
| NEXUS-Apprentissage-v1.html | 257 | ? '${vueManager ? 'Après ${nbServices} services, voici ce que le Coach NEXUS a appris sur ${prenom}.' : 'Après ${nbServices} service${nbServices > 1 ? |
| NEXUS-Boite-Reception-v1.html | 425 | if (resultatsEl) resultatsEl.innerHTML = '<div class="info-note">⏳ Traitement de ${fileList.length} document(s) en cours [tiret long] analyse du texte |
| NEXUS-Brief-v1.html | 1619 | ? natures.map(n => '<div class="impact-meta-row" data-nature="${n.cle}"><span class="impact-meta-label">${n.libelle}${n.nb > 1 ? ' (${n.nb} décisions) |
| NEXUS-Carburants-Pilotage-v1.html | 3261 | return 'Repère historique (${contexte.nombreCommandes} commandes) : volume moyen ${moy}, médian ${med} · intervalle moyen ${intervalle}${ecartTxt}.'; |
| NEXUS-Carburants-Pilotage-v1.html | 4286 | ${compartimentsNonReceptionnes.length ? '<div class="controle-cause">${compartimentsNonReceptionnes.length} compartiment(s) non réceptionné(s) [tiret  |
| NEXUS-Carburants-Pilotage-v1.html | 4464 | c.paragraphe('${compartimentsNonReceptionnes.length} compartiment(s) non réceptionné(s) [tiret long] dérogation manager tracée.', { taille: 9.5, coule |
| NEXUS-Centre-Intelligence-v1.html | 497 | texte: '<b>${n} décisions</b> ont concerné ce rayon depuis le début du suivi. Rarement un accident isolé [tiret long] à regarder dans son ensemble (im |
| NEXUS-Centre-Intelligence-v1.html | 506 | texte: '<b>${p.nb} missions</b> validées au total, un volume suffisant pour parler d'une vraie régularité plutôt que d'un coup ponctuel.', |
| NEXUS-Centre-Intelligence-v1.html | 515 | texte: '<b>${p.nb} missions</b> menées, dont <b>${p.tauxPreuve} %</b> documentées par une photo [tiret long] un travail réellement prouvé, pas seuleme |
| NEXUS-Centre-Intelligence-v1.html | 827 | return '${nom} [tiret long] ${(jours >= 9999) ? 'jamais contrôlé' : Math.round(jours) + ' jour(s) sans contrôle'}'; |
| NEXUS-Centre-Intelligence-v1.html | 896 | afficherToastOr('✓ ${data} assignation(s) créée(s)'); |
| NEXUS-Cockpit-v2.html | 2621 | <button class="service-ouvert-btn" id="servicesOuvertsBtn">Clore ${n === 1 ? 'ce service' : 'ces ${n} services'} sans heure de fin</button> |
| NEXUS-Cockpit-v2.html | 2637 | alert(bilan.refuses.length + ' service(s) n’ont pas pu être refermés et restent ouverts. Réessayez, ou signalez-le si cela se reproduit.'); |
| NEXUS-Comptes-Clients-v1.html | 428 | function normaliser(s) { return (s \|\| '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); } |
| NEXUS-Debug-Createur-v1.html | 227 | msg.textContent = '${periodes.length} période(s) analysée(s) pour ${SITE_ACTUEL}.'; |
| NEXUS-Debug-Createur-v1.html | 277 | if (!confirm('${lignesConcernees.length} ligne(s) contenant "CBD" sont actuellement classées sous : ${categoriesActuelles} (site "${SITE_ACTUEL}"). Le |
| NEXUS-Debug-Createur-v1.html | 297 | msg.textContent = '✓ ${lignesConcernees.length} ligne(s) reclassée(s) sous "CBD".'; |
| NEXUS-Debug-Createur-v1.html | 353 | msg.textContent = '${data.length} audit(s) trouvé(s) pour cette date.'; |
| NEXUS-Debug-v1.html | 150 | if (!confirm('Cet appareil contient des pointages sur ${dates.length} jour(s). Les exporter dans un fichier ?')) return; |
| NEXUS-Debug-v1.html | 207 | msg.textContent = 'Tout est déjà présent dans Supabase (${doublons} entrée(s) déjà migrées). Rien à faire.'; |
| NEXUS-Debug-v1.html | 236 | let resume = '✓ ${nouveauxSeuls.length} pointage(s) écrit(s) dans un fichier. Aucune écriture dans Supabase : depuis le 11/09/2026, un pointage sans s |
| NEXUS-Debug-v1.html | 263 | if (!confirm('Cet appareil contient ${journalLocal.length} décision(s) dans le Journal. Lancer la migration vers Supabase ?')) return; |
| NEXUS-Debug-v1.html | 284 | msg.textContent = 'Tout est déjà présent dans Supabase (${doublons} entrée(s) déjà migrées). Rien à faire.'; |
| NEXUS-Debug-v1.html | 300 | let resume = '✓ ${inseres} décision(s) migrée(s) vers Supabase.'; |
| NEXUS-Debug-v1.html | 325 | if (!confirm('Cet appareil contient ${valideesLocal.length} recommandation(s) validée(s). Lancer la migration vers Supabase ?')) return; |
| NEXUS-Debug-v1.html | 340 | msg.textContent = 'Tout est déjà présent dans Supabase (${doublons} entrée(s) déjà migrées). Rien à faire.'; |
| NEXUS-Debug-v1.html | 356 | let resume = '✓ ${inseres} recommandation(s) migrée(s) vers Supabase.'; |
| NEXUS-Debug-v1.html | 394 | if (!confirm('${lignesConcernees.length} ligne(s) contenant "CBD" sont actuellement classées sous : ${categoriesActuelles}. Les reclasser sous "CBD" ? |
| NEXUS-Debug-v1.html | 414 | msg.textContent = '✓ ${lignesConcernees.length} ligne(s) reclassée(s) sous "CBD".'; |
| NEXUS-Debug-v1.html | 508 | msg.textContent = '${periodes.length} période(s) analysée(s).'; |
| NEXUS-Debug-v1.html | 596 | msg.textContent = '${data.length} audit(s) trouvé(s) pour cette date.'; |
| NEXUS-Evaluation-Employe-v1.html | 308 | <div class="result-detail">✓ Enregistré [tiret long] ${conforme ? 'Tenue conforme' : manquants + ' item(s) manquant(s)'} [tiret long] ${emp.nom}, ${ne |
| NEXUS-FDJ-Analyse-v1.html | 729 | <div class="stat-sub">${actuel.nb_quarts_controles} / ${actuel.nb_quarts} quarts contrôlés</div> |
| NEXUS-FDJ-Analyse-v1.html | 1033 | <div class="champ-note">Le CA total dépend du nombre de quarts travaillés [tiret long] toujours affiché à côté. La moyenne par quart n'apparaît qu'à p |
| NEXUS-FDJ-Analyse-v1.html | 1112 | options: { ...optionsGraphiqueBase(), indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => '${fmtNum(ctx.parse |
| NEXUS-FDJ-Analyse-v1.html | 1899 | <div class="stat-sub">${actuel.nb_quarts_controles} / ${actuel.nb_quarts} quarts contrôlés</div> |
| NEXUS-FDJ-Manager-v1.html | 4327 | ${quartsConcernes.length ? '<div class="histo-sub">Quart(s) concerné(s) : ${quartsConcernes.map(q => q.date ? '${new Date(q.date + 'T00:00:00').toLoca |
| NEXUS-FDJ-Manager-v1.html | 4329 | <button type="button" class="btn-modifier" data-rapprocher="${jeu.id}" data-estime="${etat.carnetsEstimes ?? ''}" style="margin-top:10px; width:100%;" |
| NEXUS-FDJ-Manager-v1.html | 4466 | if (!confirm('Retourner les ${solde.bloques} carnet(s) bloqué(s) de ce jeu au Bureau ?')) return; |
| NEXUS-FDJ-Manager-v1.html | 4723 | anomalies.push('${j.nom} : ${vides.join(', ')} non saisi${vides.length > 1 ? 's' : ''}, compté${vides.length > 1 ? 's' : ''} 0 : ${fmtNum(attendu)} ve |
| NEXUS-FDJ-Manager-v1.html | 4886 | if (pad < PAD_MIN) throw conflit('${lignesJeux.length} jeux sur ${nbLignesTexte} lignes de texte pour ${Math.round(dispoLignes)} pt disponibles'); |
| NEXUS-FDJ-Manager-v1.html | 4987 | if (yD < yBasCorps) throw conflit('${anomalies.length} anomalies dans la colonne de droite'); |
| NEXUS-FDJ-Manager-v1.html | 6488 | alert('Vous modifiez ' + correctionsStock.length + ' valeur(s) de stock d\u00e9j\u00e0 enregistr\u00e9e(s) : indiquez un motif de correction d\'au moi |
| NEXUS-FDJ-v1.html | 1356 | <div style="font-size:13px;margin-top:4px;">Valeurs reconstituées, pas des comptages physiques. Votre comptage reste celui qui fait foi.${quartsRecons |
| NEXUS-FDJ-v1.html | 1778 | enExces.forEach(a => lignes.push('• ${a.jeu.nom} : ${a.reconciliation.carnetsActives} carnet(s) activé(s) ce quart pour seulement ${a.reconciliation.a |
| NEXUS-FDJ-v1.html | 1784 | const lignes = nonCouverts.map(a => '• ${a.jeu.nom} : ${a.reconciliation.appro} tickets en appro = ${a.reconciliation.carnetsImpliques} carnet${a.reco |
| NEXUS-Import-Remplacement-v1.html | 73 | function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } |
| NEXUS-Import-Remplacement-v1.html | 126 | zone.innerHTML = '<div class="ok" role="status"><h2>Remplacement effectué</h2><p>' + nb(termine.lignes_retirees) + ' lignes retirées, ' + nb(termine.l |
| NEXUS-Import-Remplacement-v1.html | 127 | ' lignes ajoutées, ' + nb(termine.jours_perdus) + ' jour(s) non remplacé(s). Journal : <span class="mono">' + esc(termine.remplacement_id) + '</span>. |
| NEXUS-Import-Remplacement-v1.html | 150 | h += '<div class="carte"><label><input type="checkbox" data-p="' + esc(k) + '"' + (choixP[k] ? ' checked' : '') + '><span>' + etat(p) + fr(p.debut) +  |
| NEXUS-Import-Remplacement-v1.html | 205 | h += '<p><b class="mono">' + nb(apercu.lignes_retirees) + '</b> lignes retirées sur ' + nb(apercu.periodes_retirees.length) + ' période(s), <b class=" |
| NEXUS-Import-Remplacement-v1.html | 207 | h += '<div class="alerte" role="alert"><span class="tag">Jours perdus</span> <b>' + nb(apercu.jours_perdus) + ' jour(s)</b> seront retirés sans être r |
| NEXUS-Import-Remplacement-v1.html | 218 | apercu.periodes_retirees.map(function (p) { return '<li>' + fr(p.debut) + ' au ' + fr(p.fin) + ' : ' + nb(p.lignes) + ' lignes, ' + eur(p.ca) + '</li> |
| NEXUS-Import-Remplacement-v1.html | 219 | apercu.lots_remplacants.map(function (l) { return '<li>Import ' + fr(l.debut) + ' au ' + fr(l.fin) + ' : ' + nb(l.lignes) + ' lignes (<span class="mon |
| NEXUS-Import-v1.html | 592 | ? '${campagnesDisponibles.length} campagne(s) disponible(s). Choisissez une promotion et une phase [tiret long] NEXUS calcule la période exacte.' |
| NEXUS-Import-v1.html | 650 | contexte = (ctx.nbCampagnesDisponibles \|\| 0) > 0 ? '${ctx.nbCampagnesDisponibles} campagne(s) disponible(s).' : "Aucune promotion déclarée pour l'in |
| NEXUS-Import-v1.html | 801 | fmeta.textContent = '${(file.size / 1024).toFixed(0)} Ko · ${rows.length} lignes · ${headers.length} colonnes'; |
| NEXUS-Import-v1.html | 875 | fmeta.textContent = '${(file.size / 1024).toFixed(0)} Ko · ${lignes.length} jour(s) détecté(s)${ignorees.length ? ' · ${ignorees.length} ligne(s) igno |
| NEXUS-Import-v1.html | 956 | document.getElementById('sourceMsg').textContent = 'Colonne(s) non détectée(s) : ${manquants}.'; |
| NEXUS-Import-v1.html | 1124 | const causesTotales = rapport.causes.concat(chevauchement && chevauchement.length ? [{ code: 'chevauchement', libelle: '${chevauchement.length} périod |
| NEXUS-Import-v1.html | 1141 | document.getElementById('moreRows').textContent = previewRows.length > 15 ? '+ ${previewRows.length - 15} autres lignes' : '${previewRows.length} lign |
| NEXUS-Inventaire-v1.html | 2182 | <button class="btn-primary" id="btnRrValider" style="margin-top:8px;">Valider la réception (<span id="rrCompteur">0</span> produit(s))</button> |
| NEXUS-Inventaire-v1.html | 2719 | <div class="cats-titre">${nbCatTerminees}/${groupesRequis.length} catégories terminées</div> |
| NEXUS-Inventaire-v1.html | 2884 | const suffixeCategorie = (idx === -1 \|\| !filCaisseEnCours) ? '' : ' · ${idx + 1} sur ${groupesRequis.length} catégories'; |
| NEXUS-Inventaire-v1.html | 3028 | const compte = nb > 1 ? 'les ${nb} produits restants' : 'le produit restant'; |
| NEXUS-Inventaire-v1.html | 3031 | : 'Vous confirmez avoir compté ${nb > 1 ? 'les ${nb} produits' : 'le produit'} de cette catégorie ?'; |
| NEXUS-Inventaire-v1.html | 4286 | resolution: 'Clôture validée par ${employeeCourant.nom} avec ${manquants.length} produit(s) sur ${requis.length} non comptés.', |
| NEXUS-Missions-v1.html | 1600 | return '${prenom}, ${stats.streak} jours de suite avec au moins une mission validée [tiret long] ne cassons pas cette série. Prochaine priorité : « ${ |
| NEXUS-Missions-v1.html | 1603 | return '${prenom}, ${stats.streak} jours d'affilée. On enchaîne avec « ${t} » ?${phraseDureePoints}'; |
| NEXUS-Parametres-Comptes-Clients-v1.html | 232 | function esc(s) { return (s \|\| '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); } |
| NEXUS-Parametres-Comptes-Clients-v1.html | 482 | function normaliser(s) { return (s \|\| '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); } |
| NEXUS-Parametres-Inventaire-v1.html | 1855 | Mode : ${r.mode_selection === 'tournant' ? 'Rotation (${r.nombre_references \|\| '?'} référence(s))' : r.mode_selection === 'cible' ? 'Ciblé' : 'Compl |
| NEXUS-Parametres-Rappels-v1.html | 219 | let couleur = 'var(--green-dim)', texteCouleur = 'var(--green)', label = 'Dans ' + j + ' jours'; |
| NEXUS-Parametres-Rappels-v1.html | 580 | : 'Complément minimal uniquement [tiret long] un camion complet laisserait un surstock en fin de mois. Prochaine livraison possible : ${livraison2.toL |
| NEXUS-Parametres-Rappels-v1.html | 638 | venteHtml += '<span style="font-size:10px; color:var(--text-dim);">Moyenne utilisée pour les calculs : SP ${Math.round(consoSPinfo.valeur).toLocaleStr |
| NEXUS-Parametres-Station-v1.html | 1372 | }).join('') + '<div class="note" style="margin-top:8px;">${(sheets \|\| []).length} onglet(s) dans le classeur [tiret long] NEXUS ne lit que celui du  |
| NEXUS-Parametres-Station-v1.html | 3137 | <div class="tr-desc">${c.cuves.length > 1 ? '${c.cuves.length} cuves [tiret long] capacité totale ${c.cuves.reduce((s, x) => s + (Number(x.capacite) \ |
| NEXUS-Paye-v1.html | 750 | ${RAPPORT.bloqueurs.length?'<div class="alert">${s.aVerifier} à arbitrer · ${s.configurationRequise} paramétrage${s.configurationRequise>1?'s':''} à c |
| NEXUS-Paye-v1.html | 1548 | function majPeriodeManuelle(){const debut=document.getElementById('manualDateDebut').value,fin=document.getElementById('manualDateFin').value,resume=d |
| NEXUS-Planning-v1.html | 631 | const trous = g.nb_trous > 0 ? '<span style="color:var(--amber);">${g.nb_trous} trou(s)</span>' : '<span style="color:var(--green);">complet</span>'; |
| NEXUS-Planning-v1.html | 633 | <div>${quand} · ${qui} [tiret long] plage générée du ${g.debut_reel} au ${g.fin_reel} · ${g.nb_lignes} lignes · ${trous}</div> |
| NEXUS-Planning-v1.html | 856 | <div class="import-compteur"><b>${shifts.length}</b> affectation(s)</div> |
| NEXUS-Planning-v1.html | 857 | <div class="import-compteur"><b>${parEmploye.size}</b> personne(s)</div> |
| NEXUS-Planning-v1.html | 858 | <div class="import-compteur"><b>${jours.size}</b> jour(s) couvert(s)</div> |
| NEXUS-Planning-v1.html | 859 | <div class="import-compteur"><b>${anomalies.length}</b> anomalie(s)</div> |
| NEXUS-Planning-v1.html | 867 | if (e.deduites) details.push('${e.deduites} heure(s) déduite(s) d’un code de site'); |
| NEXUS-Planning-v1.html | 868 | return '<div class="indispo-item"><div>${echapperTexte(e.nom)} [tiret long] ${e.jours} jour(s) · ${Math.round(e.heures * 100) / 100} h${details.length |
| NEXUS-Planning-v1.html | 875 | ? '<div class="gap-item">${anomalies.length} anomalie(s) à lever avant de pouvoir valider. Une anomalie ne se force pas : corrigez le classeur, ou déc |
| NEXUS-Planning-v1.html | 933 | if (!confirm('Importer ${shifts.length} affectation(s) depuis l’onglet ${onglet}, puis les publier ?\n\nLe mois entier est remplacé pour la provenance |
| NEXUS-Planning-v1.html | 984 | '<div class="gap-ok">✓ ${Number(bilan.lignes_ecrites) \|\| 0} affectation(s) importée(s) depuis ${echapperTexte(onglet)}, ${Number(bilan.lignes_rempla |
| NEXUS-Planning-v1.html | 987 | messages.push('<div class="gap-item">⚠ ${sansHoraire} affectation(s) sans horaire théorique : le quart correspondant n’a pas d’horaire déclaré dans Pa |
| NEXUS-Planning-v1.html | 1019 | messages.push('<div class="gap-ok">✓ ${publieesMois} affectation(s) publiée(s) ce mois-ci, ${serviesMois} visible(s) par l’équipe.</div>'); |
| NEXUS-Planning-v1.html | 1021 | messages.push('<div class="gap-item">⚠ ${horsPeriode} affectation(s) publiée(s) restent invisibles : ces journées précèdent la date à partir de laquel |
| NEXUS-Produits-v1.html | 1197 | if (rechercheStatut) rechercheStatut.textContent = matches.length + ' produit(s) trouvé(s)'; |
| NEXUS-Produits-v1.html | 1359 | return (isNaN(a) \|\| isNaN(b) \|\| b < a) ? '' : ' · ${Math.round((b - a) / 86400000) + 1} jours'; |
| NEXUS-Produits-v1.html | 1808 | return '<div class="vp-ligne">${esc(per)}${j ? ', ' + j + ' jours' : ''} · ${esc(denominateur)}</div>'; |
| NEXUS-Produits-v1.html | 1974 | const lignes = (M.premiers \|\| []).map(e => '<li class="vp-ligne"><strong>${esc(e.article)}</strong> <span class="sc-fam">${esc(e.categorie \|\| '')} |
| NEXUS-Produits-v1.html | 2263 | corps.innerHTML = '<div id="vpEntete">${entetePeriodeVue('${sur} références à marge positive')}</div> |
| NEXUS-Rapport-v1.html | 686 | rapport.paragraphe('Ces ${R.produitsMoteurs.produitsMoteurs.length} références représentent ${R.produitsMoteurs.partMoteurs != null ? (R.produitsMoteu |
| NEXUS-Rayon-v1.html | 619 | <div class="expand-toggle" id="toggleFaibles">Voir les ${r.produits_faibles.length} références ›</div> |
| NEXUS-Rayon-v1.html | 631 | toggle.textContent = bloc.classList.contains('open') ? 'Réduire ‹' : 'Voir les ${r.produits_faibles.length} références ›'; |
| NEXUS-Scanner-Stock-v1.html | 519 | <div class="produit-detail-row"><span class="produit-detail-label">Dernier contrôle réel</span><span>${p.joursDepuisControle !== null ? p.joursDepuisC |
| NEXUS-Scanner-v1.html | 333 | situation: '${e.article} a une marge de ${fmtPct(e.margePct)}, contre ${fmtPct(e.medianeGroupe)} pour les ${e.tailleGroupe} produits comparables du mê |
| NEXUS-Scanner-v1.html | 678 | <div class="capital-sub">Sur ${stats.nbRefs.toLocaleString('fr-FR')} références, ${stats.nbCategories} catégories</div> |
| NEXUS-Tempo-v1.html | 789 | ? '${m.joursHistorique} / ${m.seuilSuivant} jours avant niveau ${m.niveau + 1}' |
| NEXUS-Tempo-v1.html | 790 | : '${m.joursHistorique} jours d'historique [tiret long] niveau maximal atteint'; |
| NEXUS-Tempo-v1.html | 821 | html += '<div class="section-note">Comparaison début / fin de mois : données insuffisantes pour l'instant (au moins ${NexusTempo.SEUILS.MIN_OCCURRENCE |
| NEXUS-Tempo-v1.html | 908 | <div class="saison-row"><span class="saison-mois">Articles relevés</span><span class="saison-val">${etatInventaireActuel.nbArticles} (${etatInventaire |
| NEXUS-Tempo-v1.html | 1044 | ? '${saisonnier.moisAnalyse.filter(m => m.disponible).length} mois comparé${saisonnier.moisAnalyse.filter(m => m.disponible).length > 1 ? 's' : ''}' |
| NEXUS-Tempo-v1.html | 1055 | ? 'Écart pluie/sec mesuré (${analyseMeteo.joursPluie.nbJours} vs ${analyseMeteo.joursSecs.nbJours} jours)' |
| NEXUS-Tempo-v2-Jours.html | 431 | bulle.innerHTML = b.lignes.map(x => '<div>' + esc(x) + '</div>').join(''); |
| NEXUS-Tempo-v2-Quarts.html | 456 | ? 'Constance ' + nom + ' : le quart 1 dépasse le quart 2 ' + r.semainesQ1Depasse + ' semaines sur ' + r.semainesCommunes + '.' |
| NEXUS-Tempo-v2-Quarts.html | 472 | 'Période : du ' + fmtDate(bornes.debut) + ' au ' + fmtDate(bornes.fin) + ', ' + pluriel(bornes.jours, 'jour', 'jours') + ' (' + bornes.semaines + ' se |
| NEXUS-Tempo-v2-Vacances.html | 396 | if (s) h += '<p class="mention">' + esc(s) + '</p>'; |
| NEXUS-Tempo-v2.html | 623 | total: 'Total : ' + fmtNb(r.total) + ' ' + unite + ' sur ' + r.jours + ' jours complets', note: noteMention, periode }; |
| NEXUS-Tempo-v2.html | 629 | if (cmp.etat === 'insuffisant') return 'Évolution : historique insuffisant (au moins ' + cmp.minimum + ' jours complets de chaque jour de la semaine,  |
| NEXUS-Tempo-v2.html | 686 | ligne.textContent = 'Quart 1 : ' + r.q1.effectif + ' quarts · Quart 2 : ' + r.q2.effectif + ' quarts · ' + ecart + ' · semaines où Q1 dépasse Q2 : ' + |
| NEXUS-Tempo-v2.html | 867 | perBoutique = (mi.couvertureIncomplete ? 'Mois partiel : ' + mi.joursCouverts + ' jours sur ' + mi.joursDuMois : 'Mois couvert : ' + mi.joursDuMois +  |
| NEXUS-Tempo-v2.html | 941 | const cov = d => d.complete ? 'couverture complète' : 'référence couverte ' + d.couvertureR.couverts + ' jours sur ' + d.couvertureR.complets + ' · ét |
| NEXUS-Tempo-v2.html | 1020 | ? c.joursHistorique + ' / ' + c.seuilSuivant + ' jours avant niveau ' + (c.niveau + 1) |
| NEXUS-Tempo-v2.html | 1075 | .map(([a, e, r]) => a + ' : ' + e + ' jours complets sur ' + bornes.jours + ' (étudiée), ' + r + ' sur ' + bRef.jours + ' (référence)'); |
| NEXUS-Tempo-v2.html | 1221 | lignes: ['Boutique et FDJ : corrélation ' + c(r.boutiqueFdj) + ' sur ' + r.n + ' jours', 'Rappel boutique et litres : ' + c(r.boutiqueLitres), 'Une re |
| NEXUS-Tempo-v2.html | 1258 | ['Mois', m.libelle + ' : ' + m.nbJours + ' jours complets, moyenne ' + fmtNb(m.moyenne) + ' ' + u + ' par jour' + (prec ? ' ; ' + prec.libelle + ' : ' |
| NEXUS-Verify-v1.html | 1754 | statut.textContent = 'Fichier lu [tiret long] ${feuillesUtiles.length} feuille(s) de mois trouvée(s). Vérifie la feuille sélectionnée puis clique "Imp |
| NEXUS-Verify-v1.html | 3644 | ? '<div class="resume-line" style="color:var(--amber); margin-bottom:12px;"><b>⚠ À vérifier</b> [tiret long] normalement toujours renseigné(s), actuel |
| NEXUS-Verify-v1.html | 3879 | return '<div class="histo-quart-detail-synthese">Aucune caisse validée pour l'instant sur ${stV.caissesAttendues} attendue(s).</div>'; |
| NEXUS-Verify-v1.html | 3883 | return '<div class="histo-quart-detail-synthese">${stV.caissesValidees}/${stV.caissesAttendues} caisse(s) validée(s) · ${mot} : ${fmtHeureFuseau(stV.d |
| nexus-achats-import.js | 171 | const h = ['stock théorique Decenium' + (dT ? ' du ' + dateFr(dT) : ', date inconnue') + (ageStock !== null ? ' (' + ageStock + ' jours)' : '')]; |
| nexus-achats-import.js | 172 | if (donneesAnciennes) h.push('données anciennes : plus de ' + seuil + ' jours'); |
| nexus-achats-import.js | 185 | delai: qualifie(delai, ESTIME, ['délai fournisseur inconnu : ' + delai + ' jours supposés']), |
| nexus-achats-import.js | 660 | : qualifie(num(vj.valeur) * fenetre, ESTIME, (vj.hypotheses \|\| []).concat(['ventes par jour de la période (' + jours + ' jours) prolongées sur ' + f |
| nexus-achats-moteur.js | 527 | ['délai fournisseur inconnu : ' + DELAI_FOURNISSEUR_SUPPOSE + ' jours supposés'], |
| nexus-achats-moteur.js | 701 | const hyp = ['stock initial repris du dernier relevé du ' + r.date_releve + ' (' + age + ' jours)']; |
| nexus-achats-moteur.js | 1070 | ventes_fenetre: Object.assign(montant(coutVentes, f, []), { libelle: 'Ventes sur ' + fenetre + ' jours', precision: 'au coût d\'achat HT' }), |
| nexus-achats-moteur.js | 1147 | return { commun: distincts[0], variable: false, suppose, libelle: 'délai fournisseur ' + (suppose ? 'supposé' : 'connu') + ' : ' + distincts[0] + ' jo |
| nexus-achats-moteur.js | 1181 | hypHorizon = ['délai fournisseur inconnu : ' + DELAI_FOURNISSEUR_SUPPOSE + ' jours supposés']; |
| nexus-achats-moteur.js | 1294 | const hyp = ['ventes observées sur ' + total + ' jours avant le relevé']; |
| nexus-achats-moteur.js | 1353 | ['projection : ventes par jour constantes sur ' + h + ' jours (hypothèse)']); |
| nexus-achats-moteur.js | 1474 | marqueur_fin: { jour: h, date: ajouterJours(o.date_releve, h), libelle: 'Horizon de ' + h + ' jours (hypothèse)' }, |
| nexus-achats-moteur.js | 1501 | const a = 'à l\'horizon de ' + h + ' jours'; |
| nexus-app-donnees.js | 206 | situation: '${meilleur.article} a une marge de ${meilleur.margePct.toFixed(1)} %, contre ${meilleur.medianeGroupe.toFixed(1)} % pour les ${meilleur.ta |
| nexus-badge-etat.js | 67 | function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } |
| nexus-brief-donnees.js | 89 | situation: '${meilleur.article} a une marge de ${meilleur.margePct.toFixed(1)} %, contre ${meilleur.medianeGroupe.toFixed(1)} % pour les ${meilleur.ta |
| nexus-brief-evolution.js | 151 | return v + (m.etat === 'partiel' ? ' (partiel, ${m.nbJours} jours sur ${m.joursDuMois})' : jours); |
| nexus-brief-evolution.js | 169 | const desc = 'Évolution mensuelle en indice base 100 sur ${nbM} mois, litres piste, CA FDJ et marge boutique. Chaque barre part de la ligne 100 : au-d |
| nexus-brief-performance.js | 319 | cibles.push({ x: c, y: top, html: '<b>${echapper(s.lib)}</b> · ${echapper(p.lib)}<br><b>${echapper(formater(s, p.v))}</b>${partiel ? '<br>mois partiel |
| nexus-brief-performance.js | 333 | cibles.push({ x: px, y: py, html: lib + (partiel ? '<br>mois partiel : ${p.j} jours sur ${p.n}' : '') }); |
| nexus-campagne-achats.js | 23 | function cle(s) { return String(s \|\| '').trim().toLowerCase(); } |
| nexus-campagne-stock.js | 15 | function cle(s) { return String(s \|\| '').trim().toLowerCase(); } |
| nexus-campagne-stock.js | 17 | function cleResolue(resoudre) { return s => cle((resoudre ? resoudre(s) : null) \|\| s); } |
| nexus-campagne-stock.js | 80 | const cl = s => { const c = resoudre ? resoudre(s) : null; return String(c \|\| s \|\| '').trim().toLowerCase(); }; |
| nexus-campagnes.js | 93 | message: 'Impact non encore mesurable [tiret long] il faut au moins ${MIN_JOURS_COMPARABLES} jours avant et ${MIN_JOURS_COMPARABLES} jours pendant la  |
| nexus-campagnes.js | 187 | message: 'Panier moyen non encore mesurable [tiret long] il faut au moins ${MIN_JOURS_COMPARABLES} jours avant et ${MIN_JOURS_COMPARABLES} jours penda |
| nexus-carburant-commande-moteur.js | 933 | motif = 'Volume complété sur le(s) carburant(s) déjà urgent(s), au plus près de la limite de remplissage, pour atteindre le minimum de commande.'; |
| nexus-carburant-commande-moteur.js | 1216 | libelle: 'Analyse incomplète [tiret long] contrôle(s) de caisse manquant(s)', |
| nexus-carburant-commande-moteur.js | 1217 | action: 'Compléter le(s) contrôle(s) Verify manquant(s) avant de qualifier cet écart', |
| nexus-carburant-marqueur-calendrier.js | 17 | function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } |
| nexus-carburant-marqueur-calendrier.js | 59 | return 'Dans ' + delta + ' jours'; |
| nexus-catalogue-bureau.js | 96 | function norm(s) { return String(s \|\| '').toLowerCase(); } |
| nexus-controle-catalogue.js | 19 | function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); } |
| nexus-dates-courtes-donnees.js | 76 | decision: '${n} produit${pluriel(n, ' arrive', 's arrivent')} à date limite d’ici ${SEUIL_PROCHE_JOURS} jours.', |
| nexus-dates-courtes-donnees.js | 86 | pourquoi: derniereTourneeLe ? 'Aucune tournée terminée depuis ${age} jours (seuil : 15 jours, à la cadence des passations de commande fournisseurs).'  |
| nexus-dates-courtes-rapprochements.js | 172 | function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); } |
| nexus-fdj-moteur.js | 1718 | const lignes = ['${nbQuartsControlesJour}/${FDJ_QUARTS_ATTENDUS_PAR_JOUR} quarts FDJ clôturés aujourd'hui.']; |
| nexus-import-moteur.js | 264 | if (lignesRejetees > 0) causes.push({ code: 'lignes_rejetees', libelle: '${lignesRejetees} ligne(s) rejetée(s)', nb: lignesRejetees }); |
| nexus-import-moteur.js | 265 | if ((referencesInconnues \|\| []).length > 0) causes.push({ code: 'references_inconnues', libelle: '${referencesInconnues.length} référence(s) non rec |
| nexus-import-moteur.js | 266 | if (lignesDoublonsFichier > 0) causes.push({ code: 'doublons_fichier', libelle: '${lignesDoublonsFichier} doublon(s) dans le fichier', nb: lignesDoubl |
| nexus-import-moteur.js | 267 | if ((joursManquants \|\| []).length > 0) causes.push({ code: 'jours_manquants', libelle: '${joursManquants.length} jour(s) manquant(s) sur la période' |
| nexus-import-moteur.js | 315 | return '${ctx.nbJoursChevauchement} jour(s) se chevauchent. ${ctx.nbLignesConnues} ligne(s) sont déjà connues ; elles ne seront pas dupliquées.'; |
| nexus-import-moteur.js | 321 | return '${ctx.nbReferencesInconnues} référence(s) ne sont pas encore reliées à une désignation connue.'; |
| nexus-import-moteur.js | 327 | return 'Fichier cohérent. ${ctx.nbNouvellesLignes} nouvelle(s) ligne(s) seront publiées et ${ctx.nbMoteurs} moteur(s) recalculés.'; |
| nexus-import-moteur.js | 373 | a_confirmer: { message: '${extra \|\| 0} colonne(s) à confirmer', couleur: 'ambre' }, |
| nexus-import-moteur.js | 374 | doublons: { message: '${extra \|\| 0} ligne(s) déjà connues [tiret long] elles ne seront pas dupliquées', couleur: 'ambre' }, |
| nexus-inventaire-conditionnement-stock-localise.js | 37 | input.value=String(f);input.readOnly=true;input.title='Conditionnement NEXUS : ${f} paquet(s) par cartouche'; |
| nexus-inventaire-conditionnement-stock-localise.js | 44 | input.value=String(f);input.readOnly=true;input.title='Conditionnement NEXUS : ${f} paquet(s) par cartouche'; |
| nexus-inventaire-manager-reassort-cigarettes-v1.js | 119 | return '<div class="nirmc compact"><div class="nirmc-head"><div class="nirmc-icon">🚬</div><div><div class="nirmc-title">Réassort cigarettes</div><div  |
| nexus-inventaire-manager-reassort-cigarettes-v1.js | 125 | ${aMaj.length?'<div class="nirmc-note">NEXUS n'affirme pas une rupture à partir d'un ancien comptage : ${aMaj.length} référence(s) ont un stock absent |
| nexus-inventaire-manager-reassort-cigarettes-v2.js | 58 | if(!bes.length)return '<div class="nirc2 compact"><div class="nirc2h"><div>🚬</div><div><div class="nirc2t">Réassort cigarettes</div><div class="nirc2s |
| nexus-inventaire-manager-reassort-cigarettes-v3.js | 101 | if(!bes.length)return '<div class="nirc3 compact"><div class="nirc3h"><div>🚬</div><div><div class="nirc3t">Réassort cigarettes</div><div class="nirc3s |
| nexus-inventaire-missions-donnees.js | 396 | ${alertesQuart.length ? '<div class="conseiller-remarque"><b>${alertesQuart.length} événement(s) de quart</b> restent néanmoins à traiter.</div>' : '' |
| nexus-inventaire-mode-test.js | 273 | <div class="progression-globale">${jauge.faits} sur ${jauge.total} références prévues</div> |
| nexus-inventaire-parametres-reassort-v1.js | 55 | <span class="nipr-unit">Cible boutique</span><input class="nipr-input nipr-cible" type="number" min="0.1" step="0.1" value="${cible}"><span class="nip |
| nexus-inventaire-parametres-reassort-v1.js | 56 | <span class="nipr-sep"></span><span class="nipr-unit">Urgent sous</span><input class="nipr-input nipr-urgence" type="number" min="0" step="0.1" value= |
| nexus-inventaire-reassort-boutique-v1.js | 164 | const proposition=s.conditionnements!=null?'<b>${s.conditionnements} cartouche${s.conditionnements>1?'s':''}</b> (${s.quantite} paquets)':'<b>${s.quan |
| nexus-inventaire-stock-transfert-v2.js | 142 | stockBox.innerHTML='Stock réel connu au départ : <b>${s.q}</b> unité(s). Destination : <b>${d.q}</b>. Le total global restera inchangé.'; |
| nexus-inventaire-stock-transfert-v2.js | 179 | if(Number.isFinite(connu) && base>connu) return alert('Stock insuffisant au départ : ${connu} unité(s) connues.'); |
| nexus-inventaire-transferts-internes.js | 150 | const qAff = m.quantite_saisie != null ? '${m.quantite_saisie} ${m.unite_saisie \|\| 'unité'}' : '${m.quantite} unité(s)'; |
| nexus-journal-jour.js | 108 | return 'Il y a ' + n + ' jours'; |
| nexus-lectures-brief.js | 22 | const applicablesPerf = tous.filter(s => lecture(s).performance.etat !== 'sans_objet'); |
| nexus-lectures-brief.js | 23 | const perfMesurees = applicablesPerf.filter(s => lecture(s).performance.etat === 'mesuree'); |
| nexus-lectures-brief.js | 24 | const perfNon = applicablesPerf.filter(s => lecture(s).performance.etat !== 'mesuree'); |
| nexus-lectures-brief.js | 25 | const perfLignes = perfMesurees.map(s => ({ secteur: s.id, nom: nom(s), texte: lecture(s).performance.texte })); |
| nexus-lectures-brief.js | 32 | const applicablesMait = tous.filter(s => lecture(s).maitrise.etat !== 'sans_objet'); |
| nexus-lectures-brief.js | 33 | const controles = applicablesMait.filter(s => lecture(s).maitrise.etat === 'mesuree'); |
| nexus-lectures-brief.js | 34 | const nonControles = applicablesMait.filter(s => lecture(s).maitrise.etat !== 'mesuree'); |
| nexus-lectures-brief.js | 36 | controles.forEach(s => (lecture(s).maitrise.anomalies \|\| []).forEach(a => anomalies.push({ secteur: s.id, nom: nom(s), texte: a.texte, nombre: a.nom |
| nexus-lectures-brief.js | 38 | controles.forEach(s => ((lecture(s).maitrise.aConfirmer) \|\| []).forEach(x => aConfirmer.push(nom(s) + ' : ' + x))); |
| nexus-lectures-brief.js | 53 | const dates = tous.map(s => ({ secteur: s.id, nom: nom(s), date: lecture(s).donnees && lecture(s).donnees.date ? lecture(s).donnees.date : null, dateV |
| nexus-lectures-brief.js | 57 | if (l.performance.etat === 'non_mesuree') nonMesurees.push(nom(s) + ' : performance non mesurée'); |
| nexus-lectures-brief.js | 58 | if (l.maitrise.etat === 'non_mesuree') nonMesurees.push(nom(s) + ' : maîtrise non mesurée'); |
| nexus-lectures-brief.js | 63 | const sansDate = mesures.filter(s => !(lecture(s).donnees && lecture(s).donnees.date)).map(nom); |
| nexus-marge-officielle.js | 141 | return mois + ', partiel : ' + carte.joursCouverts + ' jours sur ' + carte.joursDuMois; |
| nexus-mise-en-route.js | 222 | + '<p class="mer-carte-grand" data-statut="' + statut(s) + '">' + esc(phraseEtapes(s)) + '</p>' |
| nexus-objectifs-ecran.js | 124 | else realise = '<span class="ob-mono">' + esc(valeurAvecUnite(c.realise, src)) + '</span><span class="ob-lib">' + c.joursMesures + ' jours mesurés sur |
| nexus-objectifs-ecran.js | 229 | return alerte + rendreAnnee(vue, 'anneeObjectifs') + '<p class="ob-lib" data-calendrier>' + esc(vue.libelleCalendrier) + ' : ' + vue.joursOuverts + '  |
| nexus-objectifs-simulation.js | 211 | const avecResultats = (sim) => { const s = clone(sim); s.resultats = calculer(s); return s; }; |
| nexus-objectifs-simuler.js | 59 | if (cles.length < 12) return { mode, estime: false, annuelle: null, mois: new Array(12).fill(null), couverture: Object.assign(couv, { debut: null, fin |
| nexus-objectifs-simuler.js | 250 | ? '<p data-marge="chiffree"><b>Marge brute boutique simulée</b> : <span class="ob-mono">' + esc(E().formaterUnites(m.cible, 2)) + ' €</span><span clas |
| nexus-objectifs-simuler.js | 251 | : '<p data-marge="non_chiffree"><b>Marge brute boutique</b> : non chiffrée. ' + (m.raison === 'rapport_non_mesurable' ? 'Marge non chiffrée : ' + m.ra |
| nexus-objectifs-simuler.js | 276 | const jo = '<p class="ob-lib" data-calendrier-simuler>' + (cal.renseigne ? (cal.joursFermes.length ? 'Ouverte tous les jours sauf : ' + esc(Mo().liste |
| nexus-pages-consultees.js | 65 | return '<details class="pc-aide"><summary>' + esc(A.titre) + '</summary><ul>' + [A.utilisateurs, A.retention, A.duree, A.minimum, A.tranche, premiere] |
| nexus-paye-moteur.js | 846 | ? '${serie.jours.length} jours de caisse ou de piste planifiés sans audit Verify · si c'est une absence, déclarez un événement RH pour ne plus la revo |
| nexus-paye-moteur.js | 926 | + (contradiction ? ' · ${joursAvecPreuve.length} jour(s) avec présence constatée' : ''), |
| nexus-paye-moteur.js | 964 | + (item.historique.length ? ' · ${item.historique.length} saisie(s) précédente(s) conservée(s)' : ''); |
| nexus-paye-moteur.js | 1065 | impact_paye: 'information', commentaire: '${f.joursConfirmes.size} jour(s) confirmé(s)', |
| nexus-paye-regularisations.js | 365 | function esc(s) { return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m])); } |
| nexus-paye-regularisations.js | 441 | ${c.enAttente.nb ? '<div class="regul-note" data-mesure="en-attente">${c.enAttente.nb} écart(s) de la période non clôturé(s) (${fmt(c.enAttente.manque |
| nexus-paye-regularisations.js | 446 | ${s.operationsHorsUnivers ? '<div class="emp-bandeau-inhabituel">${s.operationsHorsUnivers} opération(s) de la période portent sur des écarts hors de  |
| nexus-planning-sheets-moteur.js | 225 | 'la colonne « ${nom} » porte ${n} affectation(s) et ne correspond a personne dans NEXUS : declarez un alias, ou corrigez l'en-tete.', |
| nexus-politique-tarifaire-ecran.js | 101 | var motif = 'coût ambigu dans le relevé : ' + e.n + ' lignes, PA de ' + f(e.min) + ' à ' + f(e.max); |
| nexus-politique-tarifaire-ecran.js | 1647 | '<div><h2 class="sc-h">Scanner tarifaire</h2><div class="sc-methode">' + esc((etat.site ? etat.site + ' · ' : '') + libellePeriode(s.periode) + ' · '  |
| nexus-produits-mesure.js | 513 | + ' (rayon : ' + m.position_taux.rayon.references + ' références, P25 ' + pct(m.position_taux.rayon.p25) + ', P75 ' + pct(m.position_taux.rayon.p75) + |
| nexus-produits-mesure.js | 515 | if (!m.eligible && m.eligibilite.minimum !== null) l.push('Ventes insuffisantes : ' + (m.eligibilite.unites === null ? 0 : m.eligibilite.unites) + ' u |
| nexus-produits-mesure.js | 518 | const dur = ' (' + c.duree_actuelle_jours + ' jours contre ' + c.duree_precedente_jours + ' jours)'; |
| nexus-progression.js | 405 | if (taux >= 0.9) return { statut: 'Sous contrôle', detail: '${nbEcarts} écart(s) sur ${attribuables.length} service(s) en solo' }; |
| nexus-progression.js | 406 | if (taux >= 0.7) return { statut: 'À surveiller', detail: '${nbEcarts} écart(s) sur ${attribuables.length} service(s) en solo' }; |
| nexus-progression.js | 407 | return { statut: 'À corriger', detail: '${nbEcarts} écart(s) sur ${attribuables.length} service(s) en solo' }; |
| nexus-progression.js | 437 | return { statut: 'Non noté', detail: '${retards.length} retard(s) sur ${total} pointage(s)', nbRetards: retards.length, total }; |
| nexus-progression.js | 452 | return { statut, detail: '${terminees.length}/${total} mission(s) assignée(s) terminée(s)', taux, enRetard }; |
| nexus-progression.js | 461 | return { statut, detail: '${conformes}/${total} contrôle(s) conforme(s)', taux }; |
| nexus-progression.js | 478 | return { statut, detail: '${notes.length} évaluation(s) prise(s) en compte', moyenne }; |
| nexus-progression.js | 495 | return { etoiles, detail: '${exploitables.length}/${Object.keys(competences).length} compétence(s) avec assez de données' }; |
| nexus-progression.js | 576 | constat: 'Les données indiquent ${statutPonctualiteVal.nbRetards} retard(s) sur vos ${statutPonctualiteVal.total} derniers pointages.', |
| nexus-progression.js | 891 | return { texte: 'Encore ${niveau.progression.manque} point(s) d'expérience avant « ${niveau.progression.nomSuivant} ».', atteint: false }; |
| nexus-rapport-direction-moteur.js | 129 | detail: chapitre1.nbDecisions > 0 ? '${chapitre1.nbDecisions} décision(s) enregistrée(s) sur la période.' : "Aucune décision n'a été enregistrée dans  |
| nexus-rapport-direction-moteur.js | 249 | phraseContribution = '${Math.round(partTop3 * 100)} % de la croissance commerciale provient de ${top3.length === 1 ? 'la catégorie' : '${top3.length}  |
| nexus-rapport-direction-moteur.js | 475 | constatsSectoriels.push({ secteur: 'Marge', libelle: '${chapitreMarge.classement.destructeurs.length} catégorie(s) sous la moyenne de marge du magasin |
| nexus-rapport-direction-moteur.js | 478 | constatsSectoriels.push({ secteur: 'Opérations', libelle: '${inventaire.openDiscrepancies} écart(s) inventaire encore ouvert(s).' }); |
| nexus-rapport-direction-moteur.js | 481 | constatsSectoriels.push({ secteur: 'Opérations', libelle: '${inventaire.missingCounts} comptage(s) manquant(s) sur la période.' }); |
| nexus-rapport-direction-moteur.js | 485 | if (enBaisse.length) constatsSectoriels.push({ secteur: 'Commerce', libelle: '${enBaisse.length} catégorie(s) en recul : ${enBaisse.slice(0, 3).map(c  |
| nexus-rapport-direction-moteur.js | 587 | impact: '${operations.verify.parStatut.anomalie + operations.verify.parStatut.critique} contrôle(s) en anomalie ou critique sur ${operations.verify.to |
| nexus-rapport-direction-moteur.js | 757 | ? 'Effet observé disponible sur ${decisionsMargeAvecEffet.length} décision(s) Marge+ (comparaison de la marge % de la catégorie avant/après la décisio |
| nexus-rapport-moteur.js | 183 | ? ' [tiret long] ${e.fdj.nbQuartsControles}/${e.fdj.nbQuartsTotal} quarts finalisés, ${quartsNonInclus} non inclus (en attente de validation)' |
| nexus-rayons-familles.js | 85 | return redresser(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() |
| nexus-regularisation-groupe.js | 214 | <div><b>${eur(g.montant)}</b> · ${esc(nomEmploye(g.employee_id) \|\| '[tiret long]')} · ${esc(g.domaine === 'fdj' ? 'FDJ' : 'Verify')} · ${g.nb_affect |
| nexus-scanner-tarifaire.js | 299 | return 'Taux ${pctSimple(e.margePct)}, médiane du groupe ${pctSimple(e.medianeGroupe)} sur ${e.tailleGroupe} références comparables : écart à vérifier |
| nexus-secteurs-moteur.js | 622 | dernierControleTxt = joursEcoules <= 1 ? 'dernier contrôle intégré : hier' : 'dernier contrôle intégré il y a ${joursEcoules} jours'; |
| nexus-secteurs-moteur.js | 750 | comparaison = ' Taux d'anomalies de pointage ${tauxTxt}, ${sens} vs ${tauxPrecTxt} sur les ${fenetrePointageJours()} jours précédents.'; |
| nexus-secteurs-moteur.js | 754 | const detail = 'Ponctualité mesurée sur ${domaineEquipe.totalPointages} pointages sur ${fenetrePointageJours()} jours.${comparaison} Équipe non notée  |
| nexus-tempo.js | 857 | return { disponible: false, message: 'Corrélation vacances scolaires non encore mesurable [tiret long] il faut au moins ${SEUILS.MIN_OCCURRENCES_VACAN |
| nexus-tempo.js | 1027 | return { disponible: false, message: 'Corrélation météo non encore mesurable [tiret long] il faut au moins ${SEUILS.MIN_OCCURRENCES_METEO} jours pluvi |
| nexus-tempo.js | 1136 | return { disponible: false, message: 'Corrélation stock non encore mesurable [tiret long] il faut au moins ${SEUILS.MIN_OCCURRENCES_STOCK} jours avec  |
| nexus-tempo.js | 1269 | historiqueLabel: '${a.nbQuarts} quarts observés ce jour', |
| nexus-tempo.js | 1619 | pourquoi: 'Historique insuffisant pour comparer les jours de la semaine : il faut au moins ${c.occurrencesMin} journées complètes de chaque jour sur l |
| nexus-tempo.js | 1629 | pourquoi: 'Fait mesuré sur les ${c.fenetreSemaines} dernières semaines (${c.fenetreSemaines * 7} jours) : le ${f.nom} vend en moyenne ${fmtL(f.moyenne |
| nexus-tempo.js | 1915 | if (Math.max(dE, dR) / Math.max(1, Math.min(dE, dR)) > SEUIL_RAPPORT_DUREES) raisons.push({ critere: 'durees', texte: 'durées très différentes (' + dE |
| nexus-tempo.js | 2670 | if (semaines.some(w => w.jours.length < JOURS_SEMAINE_MIN)) return nonEval('il faut ' + total + ' semaines d\'historique avec au moins ' + JOURS_SEMAI |
| nexus-verify-moteur.js | 652 | if (noms(m[champ]).some(x => cle(x) === cle(nom))) rendu.push({ nom, poste, quartPoste: String(m.quart).trim() }); |
| nexus-vocabulaire.js | 400 | var p = nbProduits === 0 ? 'sans produit précisé' : (nbProduits === 1 ? 'avec 1 produit en promotion' : 'avec ' + nbProduits + ' produits en promotion |
| nexus-vocabulaire.js | 467 | graphSousTitre: function (n) { return 'CA moyen par jour · comparaison avec les ' + n + ' jours de référence retenus'; }, |
| nexus-vocabulaire.js | 590 | colonnesManquantes: function (l) { return 'Colonne(s) non détectée(s) : ' + l + '.'; }, |
| nexus-vocabulaire.js | 626 | departReleveParArticle: function (n, sans) { return n + ' article(s) repris avec la date de leur propre relevé' + (sans ? ', ' + sans + ' sans relevé  |
| nexus-vocabulaire.js | 628 | departReleveAVerifier: function (n) { return n + ' article(s) sans relevé, à vérifier : désignation ambiguë et aucun code-barres concordant.'; }, |
| nexus-vocabulaire.js | 629 | departReleveSeulementPosterieur: function (n) { return 'Seuls des relevés postérieurs au début de la promotion existent (' + n + ' article(s)). Aucun  |
| nexus-vocabulaire.js | 630 | departReprendrePosterieurs: function (n) { return 'Reprendre aussi ' + (n > 1 ? 'les ' + n + ' relevés postérieurs' : 'le relevé postérieur') + ' au d |
| nexus-vocabulaire.js | 729 | return 'Comparaison impossible : il faut au moins ' + min + ' jours avant et ' + min + ' jours pendant (' + nbAvant + ' avant, ' + nbPendant + ' penda |
| nexus-vocabulaire.js | 802 | valide: n => n === 1 ? 'Objectif validé (1 produit).' : 'Objectifs validés (' + n + ' produits).', |
| nexus-vocabulaire.js | 977 | colMensuel: (n) => 'Ventes par mois pour récupérer en ' + n + ' mois', |
| nexus-vocabulaire.js | 1049 | ? moisNb(p.moyenne) + a.suffixe + ' par jour sur ' + p.effectif + ' jours complets, ' + (p.ecartPct != null ? pctSigne(p.ecartPct) + ' par rapport aux |
| nexus-vocabulaire.js | 1059 | texte: liste => 'Rythme potentiel : ' + liste.map(r => r.nom + ' (' + r.nb + ' jours complets sur ' + r.occurrences + ' hors norme, ' + (r.sens === 'a |
| nexus-vocabulaire.js | 1132 | ? 'Fenêtre : du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + ' (' + semaines + ' semaines closes au plus, limitée au début des données de cette  |
| nexus-vocabulaire.js | 1133 | : 'Fenêtre : ' + semaines + ' semaines closes, du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + '.', |
| nexus-vocabulaire.js | 1194 | ? 'Fenêtre : du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + ' (' + semaines + ' semaines closes au plus, limitée au début des données de ces so |
| nexus-vocabulaire.js | 1195 | : 'Fenêtre : ' + semaines + ' semaines closes, du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + '.', |
| nexus-vocabulaire.js | 1240 | ? 'Fenêtre : du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + ' (' + semaines + ' semaines closes au plus, limitée au début des données).' |
| nexus-vocabulaire.js | 1241 | : 'Fenêtre : ' + semaines + ' semaines closes, du ' + dateLongue(debut) + ' au ' + dateLongue(fin) + '.', |

### Après le gel (non touchés)

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-Dates-Courtes-v1.html | 457 | '<li>Nature fiscale : ' + (nf.determinee ? 'déterminée' : 'non déterminée') + ' (' + nb(nf.comparables) + ' articles comparables' + (nf.ecart_median ! |
| NEXUS-Dates-Courtes-v1.html | 588 | if (aCert && t.anomalies > 0) h += '<div class="sv-actions"><button type="button" class="sv-btn" data-ouvrir="' + esc(t.id) + '">Voir ' + (t.anomalies |
| NEXUS-Inventaire-Manager-v1.html | 1257 | if (erreurs > 0) alert('${erreurs} alerte(s) n'ont pas pu être validée(s) [tiret long] réessayez si besoin.'); |
| NEXUS-Inventaire-Manager-v1.html | 1724 | ${nbEcarts ? '${nbEcarts} écart(s) sur la journée complète' : 'Aucun écart journalier significatif'}${nbNonCalculables ? ' · ${nbNonCalculables} compt |
| NEXUS-Inventaire-Manager-v1.html | 2020 | ? 'Le quart du <b>${quartLabel}</b> a été clôturé avec <b>${synthese.manquants} produit(s) non comptés</b>${detail}.' |
| NEXUS-Inventaire-Manager-v1.html | 2021 | : 'Le quart du <b>${quartLabel}</b> n'est pas clôturable : <b>${synthese.manquants} produit(s)</b> restent à compter${detailCategories ? ', dont ${det |
| NEXUS-Inventaire-Manager-v1.html | 2029 | remarques.push('<b>${alertesOuvertes.length} écart(s) à contrôler</b> sur ce quart${nbCritiques ? ', dont <b>${nbCritiques} critique(s)</b>' : ''}.'); |
| NEXUS-Inventaire-Manager-v1.html | 2047 | remarques.push('Mode de comptage à l'aveugle actif pour <b>${modesAveugleActifs.length} employé(s)</b>.'); |
| NEXUS-Inventaire-Manager-v1.html | 3195 | return '<div class="snapshot-bilan"><strong>Stock : ${b.nbRetrouves} article(s) vendu(s) sur ${b.nbVendus} retrouvé(s).</strong>' + |
| NEXUS-Inventaire-Manager-v1.html | 3196 | (r.nbNegatifs ? ' ${r.nbNegatifs} ligne(s) à stock négatif écartée(s).' : '') + |
| NEXUS-Inventaire-Manager-v1.html | 3583 | if (!confirm('Valider les ${nbEnBloc} alerte(s) ouverte(s) de ce quart ?${nbReservees > 0 ? ' ${nbReservees} alerte(s) (clôture incomplète, démarque)  |

## Point 3 : « vs » (motif : le mot « vs » dans une chaîne affichée)

**37 ligne(s) concernée(s), 2 ligne(s) gelée(s).**

### Pages et fichiers concernés

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-API-v1.html | 381 | <div class="domain-desc">Résultat d'un comptage terrain : quantité théorique vs. quantité réellement comptée pour un article donné.</div> |
| NEXUS-Brief-v1.html | 1679 | const evolTxt = c.evolution != null ? ' <span style="color:${c.evolution >= 0 ? 'var(--green)' : 'var(--red)'};">${c.evolution >= 0 ? '↗' : '↘'} ${c.e |
| NEXUS-Carburant-Reception-v1.html | 354 | let derogationGlobaleCompartiments = null; // { nom, motif, le } si un manager a levé l'anomalie compartiments vs BL |
| NEXUS-FDJ-Analyse-v1.html | 599 | document.getElementById('labelPeriodeComparaison').textContent = 'vs ${periodeResolue.labelComp} (${periodeResolue.compDebut.toLocaleDateString('fr-FR |
| NEXUS-FDJ-Analyse-v1.html | 800 | <div class="stat-row"><div class="stat-label">vs ${periodeResolue.labelComp.toLowerCase()}</div><div class="stat-value ${classeEvolution(evolCa)}">${f |
| NEXUS-FDJ-Analyse-v1.html | 801 | <div class="stat-row"><div class="stat-label">Tickets vs ${periodeResolue.labelComp.toLowerCase()}</div><div class="stat-value ${classeEvolution(evolT |
| NEXUS-FDJ-Analyse-v1.html | 802 | <div class="stat-row"><div class="stat-label">vs moyenne glissante 4 semaines</div><div class="stat-value ${classeEvolution(vsMoyenne4Semaines)}">${vs |
| NEXUS-FDJ-Analyse-v1.html | 803 | <div class="stat-row"><div class="stat-label">vs même jour de semaine</div><div class="stat-value ${classeEvolution(vsMemeJourSemaine)}">${nbJoursPeri |
| NEXUS-FDJ-Analyse-v1.html | 930 | if (evol !== null && evol <= -0.15) tendanceTexte = 'en recul sur les 4 dernières occurrences (${fmtEvolution(evol)} vs moyenne antérieure)'; |
| NEXUS-FDJ-Analyse-v1.html | 931 | else if (evol !== null && evol >= 0.15) tendanceTexte = 'en progression sur les 4 dernières occurrences (${fmtEvolution(evol)} vs moyenne antérieure)' |
| NEXUS-FDJ-Analyse-v1.html | 968 | <div class="section-titre">Matin (Quart 1) vs Soir (Quart 2) [tiret long] période sélectionnée</div> |
| NEXUS-FDJ-Analyse-v1.html | 1331 | ${synthese.evolution != null ? '<div class="stat-row"><div class="stat-label">Évolution du thème vs ${periodeResolue.labelComp.toLowerCase()}</div><di |
| NEXUS-FDJ-Analyse-v1.html | 1897 | <div class="stat-row"><div class="stat-label">Évolution vs ${periodeResolue.labelComp.toLowerCase()}</div><div class="stat-value ${classeEvolution(evo |
| NEXUS-Missions-v1.html | 701 | evolutionHtml = '<div class="journee-evolution ${classe}">${icone} ${signe}${delta} pt${Math.abs(delta) > 1 ? 's' : ''} vs votre dernier service compa |
| NEXUS-Rapport-v1.html | 655 | rapport.ligneCle('Évolution vs mois précédent', fmt.fmtPct(R.trajectoire.evolutionMoisPrecedent)); |
| NEXUS-Rapport-v1.html | 656 | rapport.ligneCle('Évolution vs moyenne récente', fmt.fmtPct(R.trajectoire.evolutionVsMoyenne3Mois)); |
| NEXUS-Rapport-v1.html | 657 | rapport.ligneCle('Évolution vs même mois N-1', R.trajectoire.disponibleN1 ? fmt.fmtPct(R.trajectoire.evolutionN1) : 'Donnée insuffisante'); |
| NEXUS-Rayon-v1.html | 613 | <div class="section-label">Réalité vs instinct</div> |
| NEXUS-Tempo-v1.html | 523 | ${carte('En progression', 'var(--cyan)', jourProgression, jourProgression ? '${fmtPct(jourProgression.evolutionCombinee)}<br>vs historique' : '')} |
| NEXUS-Tempo-v1.html | 865 | <div class="section-note">Écart pluie vs sec : ${fmtPct(ecartPiste)} en piste, ${fmtPct(ecartBoutique)} en boutique [tiret long] sur la période observ |
| NEXUS-Tempo-v1.html | 1055 | ? 'Écart pluie/sec mesuré (${analyseMeteo.joursPluie.nbJours} vs ${analyseMeteo.joursSecs.nbJours} jours)' |
| NEXUS-Verify-v1.html | 3663 | <div class="resume-line" style="margin-bottom:0;">${phraseComposant('Caisse piste (vs pupitre)', ecart_piste)}</div> |
| NEXUS-Verify-v1.html | 3673 | <div class="resume-line" style="margin-bottom:0;">${phraseComposant('Caisse boutique (vs Decenium)', ecart_boutique)}</div> |
| NEXUS-Verify-v1.html | 3771 | ${phraseComposant('Caisse piste (vs pupitre)', a.ecart_piste)}<br> |
| NEXUS-Verify-v1.html | 3772 | ${phraseComposant('Caisse boutique (vs Decenium)', a.ecart_boutique)} |
| nexus-coach-fdj-moteur.js | 606 | constat: 'Les signaux « ${FAMILLE_LABEL[progres.famille]} » sont passés de ${progres.nComp} à ${progres.nActuel} sur ${labelPeriode}, vs ${labelComp}. |
| nexus-fdj-moteur.js | 377 | constat: 'CA grattage en recul de ${Math.round(Math.abs(d.evolCa) * 100)} % sur ${labelPeriode}, vs ${labelComp}.', |
| nexus-fdj-moteur.js | 378 | preuve: 'Comparaison des vues d'agrégation FDJ (période actuelle vs période comparable précédente).', |
| nexus-fdj-moteur.js | 391 | preuve: 'Comparaison des vues d'agrégation FDJ (période actuelle vs période comparable précédente).', |
| nexus-rapport-moteur.js | 81 | : 'CA ${directionCa === 'En hausse' ? 'en hausse' : directionCa === 'En baisse' ? 'en baisse' : 'stable'} à ${formaterEuros(ca.valeur)} (${evolutionCa |
| nexus-rapport-moteur.js | 89 | : 'Marge à ${marge.tauxPct.toFixed(1)} % (${evolutionMargeTaux >= 0 ? '+' : ''}${evolutionMargeTaux.toFixed(1)} pt vs ${margeRef.periodeUtilisee ? mar |
| nexus-secteurs-moteur.js | 331 | ? 'Évolution du CA : ${facteurs.evolutionReelle >= 0 ? '+' : ''}${(facteurs.evolutionReelle * 100).toFixed(1)} % vs période précédente comparable.' |
| nexus-secteurs-moteur.js | 537 | const detail = 'CA FDJ : ${Math.round(caGrattage).toLocaleString('fr-FR')} € sur 7 jours${evolutionCa != null ? ' (${evolutionCa >= 0 ? '+' : ''}${(ev |
| nexus-secteurs-moteur.js | 750 | comparaison = ' Taux d'anomalies de pointage ${tauxTxt}, ${sens} vs ${tauxPrecTxt} sur les ${fenetrePointageJours()} jours précédents.'; |
| nexus-tempo.js | 1064 | historiqueLabel: '${pluie.length} jour${pluie.length > 1 ? 's' : ''} de pluie vs ${sec.length} jour${sec.length > 1 ? 's' : ''} sec${sec.length > 1 ?  |
| nexus-tempo.js | 1173 | historiqueLabel: '${sousSurveillance.length} jour${sousSurveillance.length > 1 ? 's' : ''} avec alerte vs ${sansAlerte.length} sans', |
| nexus-vocabulaire.js | 575 | gain: 'Marge vs habituel', |

### Après le gel (non touchés)

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-Inventaire-Manager-v1.html | 1719 | ${l.statut === 'non_calculable' ? 'Comptage manquant' : '${l.ecoulement} constaté vs ${l.venteJour} vendu'} |
| NEXUS-Inventaire-Manager-v1.html | 2108 | demarque_ventes: 'Démarque potentielle (vs Decenium)', |

## Point 5 : formats des nombres et des dates (motifs : toFixed sans conversion de la virgule, toLocale* sans langue, en-US ou en-GB)

**100 ligne(s) concernée(s), 0 ligne(s) gelée(s).**

### Pages et fichiers concernés

| Fichier | Ligne | Texte actuel |
|---|---|---|
| NEXUS-Achats-v1.html | 707 | for (let k = 0; k <= Math.round(ymax / pasY); k++) { const v = pasY * k; s += '<line class="ach-g-grille" x1="' + L + '" x2="' + (W - R) + '" y1="' +  |
| NEXUS-Achats-v1.html | 710 | s += '<line class="ach-g-valeur" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(gr.ligne_valeur).toFixed(1) + '" y2="' + Y(gr.ligne_valeur).toFixed(1)  |
| NEXUS-Achats-v1.html | 869 | s += '<line class="ach-g-achat" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g.achat_ht).toFixed(1) + '" y2="' + Y(g.achat_ht).toFixed(1) + '"/><text |
| NEXUS-App-v1.html | 3351 | const hm = new Intl.DateTimeFormat('en-GB', { timeZone: fuseauStation, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date( |
| NEXUS-Brief-v1.html | 1679 | const evolTxt = c.evolution != null ? ' <span style="color:${c.evolution >= 0 ? 'var(--green)' : 'var(--red)'};">${c.evolution >= 0 ? '↗' : '↘'} ${c.e |
| NEXUS-Campagne-v1.html | 475 | <span class="val">${impactPanier.moyPanierAvant.toFixed(2)} € → ${impactPanier.moyPanierPendant.toFixed(2)} € · ${fmtPct(impactPanier.evolutionPanierP |
| NEXUS-Carburants-Pilotage-v1.html | 1338 | const pct = '${evol >= 0 ? '+' : ''}${(evol * 100).toFixed(1)} %'; |
| NEXUS-Carburants-Pilotage-v1.html | 2293 | const pct = '${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} %'; |
| NEXUS-Carburants-Pilotage-v1.html | 4256 | ? '<div class="controle-ligne"><span>Prix d'achat appliqué</span><span>${Number(ligne.cout_achat_par_litre).toFixed(3)} €/L</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 4537 | if (evolMoteur != null) phrase += ' : ${evolMoteur >= 0 ? '+' : ''}${(evolMoteur * 100).toFixed(1)} %'; |
| NEXUS-Carburants-Pilotage-v1.html | 4554 | return '${NOM_CARBURANT[c]}${evolC != null ? ' (${evolC >= 0 ? '+' : ''}${(evolC * 100).toFixed(1)} %)' : ''}'; |
| NEXUS-Carburants-Pilotage-v1.html | 4581 | const fmtPct = (v) => v == null ? '[tiret long]' : '${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} %'; |
| NEXUS-Carburants-Pilotage-v1.html | 4790 | <div class="historique-neutralise-detail" id="comprendreSeuilsDetail" style="display:none;">Seuils d'écart : ± ${(M.SEUIL_ECART_PCT_SURVEILLER * 100). |
| NEXUS-Carburants-Pilotage-v1.html | 5248 | <div class="controle-ligne"><span>Écart médian à la réception</span><span>${(sig.mediane * 100).toFixed(1)} %</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 5249 | <div class="controle-ligne"><span>Dispersion habituelle</span><span>± ${(sig.dispersion * 100).toFixed(1)} %</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 5330 | const prixVenteTxt = prix && prix[cle] != null ? ' · Prix de vente : ${Number(prix[cle]).toFixed(3)} €/L' : ''; |
| NEXUS-Carburants-Pilotage-v1.html | 5344 | ? '<div class="controle-ligne"><span>Marge réelle du stock actuel</span><span>${effet.margeReelleStockHerite.toFixed(3)} €/L</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 5345 | <div class="controle-ligne"><span>Marge de référence (dernier coût)</span><span>${effet.margeReference.toFixed(3)} €/L</span></div>' |
| NEXUS-Carburants-Pilotage-v1.html | 5353 | <div class="controle-ligne"><span>Coût moyen pondéré (CMP)</span><span>${cmpData.cmp.toFixed(3)} €/L</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 5354 | <div class="controle-ligne"><span>Dernier coût d'achat connu</span><span>${cmpData.coutRemplacementActuel.toFixed(3)} €/L</span></div> |
| NEXUS-Carburants-Pilotage-v1.html | 5394 | return '<div class="controle-ligne"><span>${dateTxt}${estActif ? ' [tiret long] actif' : ''}</span><span>${Number(t.prix_achat_par_litre).toFixed(3)}  |
| NEXUS-Carburants-v1.html | 474 | const ecartPct = resultat.ecartRatio != null ? '${resultat.ecartRatio >= 0 ? '+' : ''}${(resultat.ecartRatio * 100).toFixed(1)} %' : '[tiret long]'; |
| NEXUS-Centre-Intelligence-v1.html | 267 | c.situation = '${c.article} reste à ${(c.contribution*100).toFixed(1)} % du chiffre d'affaires du rayon ${c.categorie} [tiret long] confirmé depuis vo |
| NEXUS-Centre-Intelligence-v1.html | 292 | return 'Cette contribution est structurelle : ${p.article} pèse <b>${(p.contribution*100).toFixed(1)} %</b> du rayon ${p.categorie} à chaque période,  |
| NEXUS-Mon-Evolution-v1.html | 393 | cumulEl.textContent = '${cumul >= 0 ? '+' : ''}${cumul.toFixed(2)} €'; |
| NEXUS-Mon-Evolution-v1.html | 408 | : '<div class="ecart-montant" style="color:${l.partage ? 'var(--text-dim)' : classifierEcart(Math.abs(l.ecart))};">${l.ecart >= 0 ? '+' : ''}${l.ecart |
| NEXUS-Paye-v1.html | 417 | const euros=c=>c==null?'[tiret long]':'${c>0?'+':''}${(c/100).toFixed(2)} €'; |
| NEXUS-Paye-v1.html | 463 | function itemMeta(i){const q=i.quantiteMinutes!=null?'${i.quantiteMinutes} min':'';const m=i.montantCentimes!=null?'${(i.montantCentimes/100).toFixed( |
| NEXUS-Progression-v1.html | 775 | const cumulTxt = '${synth.cumulValide >= 0 ? '+' : ''}${synth.cumulValide.toFixed(2)} €'; |
| NEXUS-Progression-v1.html | 796 | statItem('${syntheseCombActuelle.ecartValideCumule >= 0 ? '+' : ''}${syntheseCombActuelle.ecartValideCumule.toFixed(2)} €', 'Cumul validé du mois'), |
| NEXUS-Progression-v1.html | 816 | const fmtEuroSigne = v => v == null ? '[tiret long]' : '${v >= 0 ? '+' : ''}${v.toFixed(2)} €'; |
| NEXUS-Progression-v1.html | 859 | ? '<div class="caisse-jour-montant">${l.montant >= 0 ? '+' : ''}${l.montant.toFixed(2)} €</div>' |
| NEXUS-Rapport-v1.html | 478 | return '<span class="kpi-evol ${cls}">${evol >= 0 ? '+' : ''}${(evol * 100).toFixed(1)} %</span>'; |
| NEXUS-Rapport-v1.html | 527 | <span><span class="kpi-valeur">${c1.marge.disponible && c1.marge.tauxPct != null ? c1.marge.tauxPct.toFixed(1) + ' %' : '[tiret long]'}</span>${c1.evo |
| NEXUS-Rapport-v1.html | 615 | rapport.ligneCle('Marge %', tb.commerce.marge_pct != null ? tb.commerce.marge_pct.toFixed(1) + ' %' : '[tiret long]'); |
| NEXUS-Rapport-v1.html | 633 | rapport.ligneCle('Taux conforme', tb.operations.tauxConforme != null ? (tb.operations.tauxConforme * 100).toFixed(0) + ' %' : '[tiret long]'); |
| NEXUS-Rapport-v1.html | 643 | rapport.ligneCle('Ponctualité', tb.equipe.tauxPonctualite != null ? (tb.equipe.tauxPonctualite * 100).toFixed(0) + ' %' : '[tiret long]'); |
| NEXUS-Rapport-v1.html | 644 | rapport.ligneCle('Missions réalisées', '${tb.equipe.tauxMissions != null ? (tb.equipe.tauxMissions * 100).toFixed(0) + ' %' : '[tiret long]'}'); |
| NEXUS-Rapport-v1.html | 675 | nom: c.nom, ca: fmt.fmtEuros(c.ca_total), part: c.part_du_ca != null ? (c.part_du_ca * 100).toFixed(0) + ' %' : '[tiret long]', |
| NEXUS-Rapport-v1.html | 676 | evol: R.commerce.comparaisonDisponible ? fmt.fmtPct(c.evolution_ca) : '[tiret long]', marge: (c.marge_pct_moyenne * 100).toFixed(0) + ' %', |
| NEXUS-Rapport-v1.html | 686 | rapport.paragraphe('Ces ${R.produitsMoteurs.produitsMoteurs.length} références représentent ${R.produitsMoteurs.partMoteurs != null ? (R.produitsMoteu |
| NEXUS-Rapport-v1.html | 690 | R.produitsMoteurs.produitsPotentiel.forEach(p => rapport.paragraphe('• ${p.article} (${p.categorie}) [tiret long] marge ${(p.marge_pct * 100).toFixed( |
| NEXUS-Rapport-v1.html | 700 | rapport.ligneCle('Marge moyenne pondérée du magasin', (cl.margeMoyennePonderee * 100).toFixed(1) + ' %'); |
| NEXUS-Rapport-v1.html | 717 | if (R.carburants.mix[c] != null) rapport.ligneCle(NexusCarburantMoteur.NOM_CARBURANT_COURT[c], '${fmt.fmtL(R.carburants.mix[c].litres)} (${(R.carburan |
| NEXUS-Rapport-v1.html | 753 | rapport.ligneCle('Taux conforme', R.operations.piste.tauxConforme != null ? (R.operations.piste.tauxConforme * 100).toFixed(0) + ' %' : '[tiret long]' |
| NEXUS-Rapport-v1.html | 772 | rapport.ligneCle('Ponctualité', R.equipe.tauxPonctualite != null ? (R.equipe.tauxPonctualite * 100).toFixed(0) + ' %' : '[tiret long]'); |
| NEXUS-Rapport-v1.html | 774 | rapport.ligneCle('Conformité caisse', R.equipe.tauxConformeCaisse != null ? (R.equipe.tauxConformeCaisse * 100).toFixed(0) + ' %' : '[tiret long]'); |
| NEXUS-Rayon-v1.html | 256 | function fmtPct(v) { return (v*100).toFixed(1) + '%'; } |
| NEXUS-Rayon-v1.html | 567 | <span class="rank-val weak">${fmtEur(p.ca)} <span style="opacity:0.6; font-size:10.5px;">(${part.toFixed(1)}% du rayon)</span></span> |
| NEXUS-Tempo-v2-Quarts.html | 411 | const barre = (q, cls) => (q.moyenne !== null && max > 0 && q.suffisant) ? '<span class="barre ' + cls + '" style="width:' + (Math.max(q.moyenne, 0) / |
| NEXUS-Verify-v1.html | 1000 | return '${nom} : écart de ${abs.toFixed(2)} € (${sens}) [tiret long] à vérifier avant clôture.'; |
| NEXUS-Verify-v1.html | 2014 | if (v !== 0) previewChamps.push({ label, valeur: '${v.toFixed(2)} €' }); |
| NEXUS-Verify-v1.html | 2023 | if (vChq !== 0) previewChamps.push({ label: 'Boutique [tiret long] Chèque/SMCR', valeur: '${vChq.toFixed(2)} €' }); |
| NEXUS-Verify-v1.html | 3296 | remarques.push('L'écart total de ce quart (<b>${ecartAujourdhui.toFixed(2)} €</b>) est nettement plus élevé que la moyenne du quart ${auditActuel.quar |
| NEXUS-Verify-v1.html | 3298 | remarques.push('Écart total de ce quart : <b>${ecartAujourdhui.toFixed(2)} €</b>, nettement en dessous de la moyenne habituelle du quart ${auditActuel |
| NEXUS-Verify-v1.html | 3662 | <div class="ecart-montant" style="color:${Math.abs(ecart_piste)<=2?'var(--green)':'var(--red)'};">${ecart_piste>=0?'+':''}${ecart_piste.toFixed(2)} €< |
| NEXUS-Verify-v1.html | 3672 | <div class="ecart-montant" style="color:${Math.abs(ecart_boutique)<=2?'var(--green)':'var(--red)'};">${ecart_boutique>=0?'+':''}${ecart_boutique.toFix |
| NEXUS-Verify-v1.html | 3757 | <div class="histo-ecart" style="color:${Math.abs(ecP)<=2?'var(--green)':'var(--red)'};">${ecP>=0?'+':''}${ecP.toFixed(2)} €</div> |
| NEXUS-Verify-v1.html | 3766 | <div class="histo-ecart" style="color:${Math.abs(ecB)<=2?'var(--green)':'var(--red)'};">${ecB>=0?'+':''}${ecB.toFixed(2)} €</div> |
| NEXUS-Verify-v1.html | 3773 | ${a.litrage_gazole != null ? '<br><br>Litrage piste : GO ${Number(a.litrage_gazole).toFixed(2)} L · SP95 ${Number(a.litrage_sp95).toFixed(2)} L · GNR  |
| NEXUS-Verify-v1.html | 3774 | ${a.montant_ventes_piste != null ? '<br>Vente piste calculée depuis le ticket pupitre : ${Number(a.montant_ventes_piste).toFixed(2)} €' : ''} |
| nexus-app-donnees.js | 206 | situation: '${meilleur.article} a une marge de ${meilleur.margePct.toFixed(1)} %, contre ${meilleur.medianeGroupe.toFixed(1)} % pour les ${meilleur.ta |
| nexus-brief-donnees.js | 89 | situation: '${meilleur.article} a une marge de ${meilleur.margePct.toFixed(1)} %, contre ${meilleur.medianeGroupe.toFixed(1)} % pour les ${meilleur.ta |
| nexus-carburant-moteur.js | 541 | texte: '${NOM_CARBURANT_COURT[cle]} : écart physique/théorique de ${ecartTxt}${r.ecartRatio != null ? ' (${(r.ecartRatio * 100).toFixed(1)} % des vent |
| nexus-carburant-moteur.js | 782 | dtf = new Intl.DateTimeFormat('en-US', { |
| nexus-carburant-moteur.js | 1370 | return 'Coût moyen pondéré : ${cmpData.cmp.toFixed(3)} €/L, calculé sur ${n} livraison${n > 1 ? 's' : ''} coûtée${n > 1 ? 's' : ''}. Dernier coût d'ac |
| nexus-carburant-moteur.js | 1516 | return '${tarif.prix_achat_par_litre.toFixed(3)} €/L [tiret long] effet depuis ${dateTxt} (${sourceTxt})'; |
| nexus-conseiller.js | 355 | situation: 'Cette référence génère ${(contribution * 100).toFixed(1)} % des ventes du rayon ${p.categorie}.', |
| nexus-conseiller.js | 398 | situation: 'Les ventes moyennes par jour progressent de ${(evolution * 100).toFixed(1)} % sur la période.', |
| nexus-conseiller.js | 419 | situation: 'Les ventes moyennes par jour chutent de ${(evolution * 100).toFixed(1)} % sur la période.', |
| nexus-journal-jour.js | 86 | var p = new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) |
| nexus-paye-moteur.js | 760 | libelle: 'Écart ${e.activite} ${montantRetenu > 0 ? 'positif' : 'négatif'} [tiret long] ${montantRetenu > 0 ? '+' : ''}${montantRetenu.toFixed(2)} €', |
| nexus-paye-moteur.js | 981 | activite: e.activite \|\| null, libelle: 'Écart ${e.activite} non attribué [tiret long] ${montantRetenu > 0 ? '+' : ''}${montantRetenu.toFixed(2)} €', |
| nexus-politique-tarifaire-ecran.js | 1088 | (m !== null && c !== null ? '<span class="pt-objf-zone" style="left:' + pos(m) + '%;width:' + (pos(c) - pos(m)).toFixed(1) + '%"></span>' : '') + |
| nexus-progression.js | 563 | ? 'Un point d'attention a été identifié sur votre dernier service en solo (${Math.abs(ecartsAttribuablesVal[0].montant).toFixed(2)} €).' |
| nexus-progression.js | 610 | return 'Bonne nouvelle : votre écart moyen est passé de ${tendance.moyPrecedente.toFixed(2)} € à ${tendance.moyRecente.toFixed(2)} € sur les ${tendanc |
| nexus-progression.js | 1207 | return 'Un petit écart de ${Math.abs(montantEcart).toFixed(2)} € a été relevé sur ce contrôle. Il reste provisoire tant qu'un manager ne l'a pas valid |
| nexus-progression.js | 1222 | ? 'Un écart de ${Math.abs(montantEcart).toFixed(2)} € a été validé par votre manager sur ce contrôle.' |
| nexus-rapport-direction-moteur.js | 730 | ? 'Marge en progression depuis : ${fmtPts(deltaPoints)} (${margeRefPct.toFixed(1)} % → ${margeRecentePct.toFixed(1)} %).' |
| nexus-rapport-direction-moteur.js | 732 | ? 'Marge toujours en retrait depuis : ${fmtPts(deltaPoints)} (${margeRefPct.toFixed(1)} % → ${margeRecentePct.toFixed(1)} %).' |
| nexus-rapport-moteur.js | 81 | : 'CA ${directionCa === 'En hausse' ? 'en hausse' : directionCa === 'En baisse' ? 'en baisse' : 'stable'} à ${formaterEuros(ca.valeur)} (${evolutionCa |
| nexus-rapport-moteur.js | 88 | ? 'Marge de la période : ${marge.tauxPct.toFixed(1)} % (pas de référence comparable disponible).' |
| nexus-rapport-moteur.js | 89 | : 'Marge à ${marge.tauxPct.toFixed(1)} % (${evolutionMargeTaux >= 0 ? '+' : ''}${evolutionMargeTaux.toFixed(1)} pt vs ${margeRef.periodeUtilisee ? mar |
| nexus-rapport-moteur.js | 135 | ? 'CA : ${formaterEuros(chapitreSynthese.ca.valeur)}${chapitreSynthese.evolutionCa != null ? ' (${chapitreSynthese.evolutionCa >= 0 ? '+' : ''}${(chap |
| nexus-rapport-moteur.js | 143 | ? 'Marge : ${chapitreSynthese.marge.tauxPct.toFixed(1)} %${chapitreSynthese.evolutionMargeTaux != null ? ' (${chapitreSynthese.evolutionMargeTaux >= 0 |
| nexus-rapport-moteur.js | 188 | detail: 'CA FDJ : ${formaterEuros(e.fdj.caActuel)}${evol != null ? ' (${evol >= 0 ? '+' : ''}${(evol * 100).toFixed(1)} %)' : ''}${e.fdj.jeuMoteur ? ' |
| nexus-reception-moteur.js | 333 | const medianeTxt = '${(signature.mediane * 100).toFixed(1)} %'; |
| nexus-reception-moteur.js | 457 | return '${litres} (${(ecartRatio * 100).toFixed(1)} %)'; |
| nexus-risques-moteur.js | 186 | ? 'Impact mesuré (${impactMesure.toFixed(0)} €) sur ${recurrence} occurrences [tiret long] la répétition démontre le risque, même si le montant unitai |
| nexus-risques-moteur.js | 187 | : 'Impact mesuré de ${impactMesure.toFixed(0)} € [tiret long] suffisamment matériel pour être démontré même sans récurrence.', |
| nexus-risques-moteur.js | 198 | motif: 'Impact potentiel estimé à ${impactPotentiel.toFixed(0)} € si la situation perdure [tiret long] aucun impact mesuré à ce stade.', |
| nexus-secteurs-moteur.js | 267 | changement = 'Les volumes carburant ${evolution >= 0 ? 'progressent' : 'reculent'} de ${Math.abs(evolution * 100).toFixed(1)} % sur 7 jours${moteurTxt |
| nexus-secteurs-moteur.js | 331 | ? 'Évolution du CA : ${facteurs.evolutionReelle >= 0 ? '+' : ''}${(facteurs.evolutionReelle * 100).toFixed(1)} % vs période précédente comparable.' |
| nexus-secteurs-moteur.js | 335 | changement = 'Le chiffre d'affaires commerce ${facteurs.evolutionReelle >= 0 ? 'progresse' : 'recule'} de ${Math.abs(facteurs.evolutionReelle * 100).t |
| nexus-secteurs-moteur.js | 540 | changement = 'Le CA FDJ ${evolutionCa >= 0 ? 'progresse' : 'recule'} de ${Math.abs(evolutionCa * 100).toFixed(1)} % sur 7 jours.'; |
| nexus-station.js | 160 | const parts = new Intl.DateTimeFormat('en-GB', { |
| nexus-station.js | 338 | const jour = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, weekday: 'short' }).format(d); |
| nexus-theme.js | 97 | const parts = new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hour: '2-digit', minute: '2-digit', hour12: false }) |
| nexus-vocabulaire.js | 104 | NexusVocab.partCA = function (pct) { return 'représente ${(pct * 100).toFixed(1)} % du CA'; }; |
| nexus-vocabulaire.js | 237 | return 'Si la tendance se poursuit au même rythme, ce serait une évolution de l'ordre de ${evolutionPct >= 0 ? '+' : ''}${(evolutionPct * 100).toFixed |

### Après le gel (non touchés)

| Fichier | Ligne | Texte actuel |
|---|---|---|

## Point 6 : définitions au survol seulement (motif : attribut title de 30 caractères ou plus sur un élément non interactif, relevé sur une seule ligne)

| Fichier | Ligne | Élément | Début du texte |
|---|---|---|---|
| NEXUS-Carburants-Pilotage-v1.html | 2008 | div | ${detailCuves} [tiret long] capacité ${capacite.toLocaleString('fr-FR')} L [tiret long] voir le relevé de contrô |
| NEXUS-Carburants-Pilotage-v1.html | 2009 | span | Référence physique : ${refTxt} |
| NEXUS-Carburants-Pilotage-v1.html | 5084 | span | ${LIEN_INSITE360_LECTURE === 'erreur' ? 'Lien non lisible : réessayez' : 'Lien non renseig |
| NEXUS-FDJ-Analyse-v1.html | 556 | div | ${o.desactive ? 'Phase suivante [tiret long] pas encore construit' : ''} |
| NEXUS-FDJ-v1.html | 2107 | div | Déjà validé à l'ouverture du quart |
| NEXUS-Progression-v1.html | 872 | span | ${l.statut === 'provisoire' ? N.MENTION_PROTECTION_COURTE : ''} |
| NEXUS-Progression-v1.html | 892 | span | ${N.MENTION_PROTECTION_LONGUE} |
| nexus-politique-tarifaire-ecran.js | 1102 | span | ' + esc(c[3] + ' : ' + c[1]) + ' |

## Annexe après le gel : constats du gérant sur Contrôle inventaire (Q3)

Page gelée, aucun code : date `MM/JJ/AAAA` (champ natif), pourcentages `x.x%`, « Cible 1.5 j », « référence(s) » en dur ; hors DIR-5 : bouton « Vue bureau » sur la valeur « 14 jours ». Détail en section 13 de la fiche.
