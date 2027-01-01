# Annexe A2 : audit de Cockpit (code déployé)

Produit par lecture seule de `NEXUS-Cockpit-v2.html` (CK) et des feuilles et scripts chargés (EN, BE = nexus-badge-etat.js, SK = nexus-skeleton.css, TH = nexus-theme.js). Lignes « ~ » approximatives. Jetons, lignes 402, 419, 440, 446, 450, 488, 499, 1719, 1767, 1908 revérifiées à la main.

# Audit factuel du code déployé : NEXUS-Cockpit-v2.html
Dépôt /private/tmp/wt-f, HEAD dbd88a3b. Abréviations : CK = NEXUS-Cockpit-v2.html ; TH = nexus-theme.js ; EN = nexus-entete.css ; SK = nexus-skeleton.css ; SKJ = nexus-skeleton.js ; MV = nexus-mouvement.css ; BE = nexus-badge-etat.js ; BS = nexus-banniere-station.js ; IC = nexus-icones.js ; DK = nexus-desktop.js ; TP = NEXUS-Tempo-v2.html.
Aucun jugement : des faits relevés.

## 0. Ressources chargées (CK:6-26, 539-564)
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| Polices Google | IBM Plex Mono 400/500/600/700 + IBM Plex Sans 400/500/600/700 (Manrope n'est PAS chargée) | CK:18 |
| Feuilles | nexus-entete.css, nexus-mouvement.css, nexus-skeleton.css | CK:19-21 |
| Thème | nexus-theme.js (synchrone, head) | CK:23 |
| Pré-classe bureau | html.nexus-bureau-pre si localStorage nexus_vue_bureau = on | CK:26 |
| Scripts bas de page | supabase, nexus-build, nexus-skeleton.js, nexus-reveal.js, nexus-station, nexus-diag-perf, nexus-auth, nexus-pointage-regles, nexus-header-nav, nexus-banniere-station.js, nexus-icones.js, nexus-desktop.js, nexus-vocabulaire, nexus-periodes, moteurs, nexus-conseiller*, nexus-badge-etat.js, données | CK:539-564 |
| meta theme-color | #0B0F14 | CK:15 |
| Classes m-* de nexus-mouvement.css (m-card, m-press, m-btn, m-in, m-count) | aucune utilisée dans CK (grep vide) ; seuls les jetons --m-d-*, --m-ease-* sont lus par SK | grep CK |
| nx-in / nx-trace / nx-courbe | non utilisés dans CK | grep CK |
| font-variant-numeric / tabular-nums | absent de CK (présent seulement dans MV:`.m-count`, non utilisé) | grep CK ; MV:65 |

## 1. Jetons
### 1a. Définis localement dans le :root du Cockpit (CK:28-49) : valeurs Nuit
| Jeton | Valeur Nuit | Valeur Jour (TH) | fichier:ligne |
|---|---|---|---|
| --bg | #0B0F14 | #F4F6F8 | CK:29 ; TH:44 |
| --panel | #141B22 | #FFFFFF | CK:30 ; TH:44 |
| --panel-raised | #1A222C | #EEF2F5 | CK:31 ; TH:44 |
| --hairline | #242E38 | #D5DCE3 | CK:32 ; TH:44 |
| --text | #EDF1F5 | #0F172A | CK:33 ; TH:45 |
| --text-mid | #8A96A5 | #475569 | CK:34 ; TH:45 |
| --text-dim | #57626F | #56657A | CK:35 ; TH:45 |
| --green / --green-dim | #34D399 / #153629 | #047857 / #D1FAE5 | CK:36-37 ; TH:46 |
| --amber / --amber-dim | #F5A623 / #3A2E14 | #B45309 / #FEF3C7 | CK:38-39 ; TH:47 |
| --red / --red-dim | #F0575A / #3A1D1F | #B91C1C / #FEE2E2 | CK:40-41 ; TH:47 |
| --cyan | #4FC3D9 | #0B7285 | CK:42 ; TH:46 |
| --gold / --gold-dim | #D4AF37 / #332B12 | #8A6A00 / #FEF3C7 | CK:43 ; TH:48 |
| --on-green / --on-amber / --on-gold | #04141a / #2a1f05 / #241d0c | #FFFFFF (les trois) | CK:44 ; TH:56 |
| --cyan-rgb, --red-rgb, --green-rgb, --amber-rgb, --gold-rgb | 79,195,217 / 240,87,90 / 52,211,153 / 245,166,35 / 212,175,55 | 11,114,133 / 185,28,28 / 4,120,87 / 180,83,9 / 138,106,0 | CK:45 ; TH:54-55 |
| --shadow-rgb | 0,0,0 | 15,23,42 | CK:46 ; TH:60 |
| --ghost-faint | rgba(255,255,255,0.02) | rgba(15,23,42,0.02) | CK:46 ; TH:59 |
| --mono / --sans | 'IBM Plex Mono',monospace / 'IBM Plex Sans',sans-serif | idem | CK:47-48 |

### 1b. Alias --t-* définis localement (CK:137), mêmes valeurs que les jetons ci-dessus
| Jeton | Définition | Nuit | Jour (suit --bg etc. de TH) | fichier:ligne |
|---|---|---|---|---|
| --t-bg | var(--bg) | #0B0F14 | #F4F6F8 | CK:137 |
| --t-panel | var(--panel) | #141B22 | #FFFFFF | CK:137 |
| --t-raised | var(--panel-raised) | #1A222C | #EEF2F5 | CK:137 |
| --t-line | var(--hairline) | #242E38 | #D5DCE3 | CK:137 |
| --t-text | var(--text) | #EDF1F5 | #0F172A | CK:137 |
| --t-mid | var(--text-mid) | #8A96A5 | #475569 | CK:137 |
| --t-cyan | var(--cyan) | #4FC3D9 | #0B7285 | CK:137 |
| --t-amber | var(--amber) | #F5A623 | #B45309 | CK:137 |
| --t-red | var(--red) | #F0575A | #B91C1C | CK:137 |
Non définis dans CK : --t-green, --t-bar2, --t-mono, --t-sans (EN et SK les lisent avec repli : `var(--t-sans, var(--sans))`, EN:29 ; `var(--t-mono, var(--mono))`, EN:56).
Le jeton --t-* n'est pas défini par nexus-theme.js (grep : aucune occurrence de --t-bg dans TH).

### 1c. Écart avec les --t-* de Tempo (TP:28-39)
| Jeton | Cockpit Nuit | Tempo Nuit | Cockpit Jour | Tempo Jour | fichier:ligne |
|---|---|---|---|---|---|
| --t-bg | #0B0F14 | #07131E | #F4F6F8 | #F4F6F8 | CK:137 ; TP:28,36 |
| --t-panel | #141B22 | #0D202E | #FFFFFF | #FFFFFF | idem |
| --t-raised | #1A222C | #0F2433 | #EEF2F5 | #EEF2F5 | idem |
| --t-line | #242E38 | #254354 | #D5DCE3 | #D5DCE3 | idem |
| --t-text | #EDF1F5 | #EDF1F5 | #0F172A | #0F172A | idem |
| --t-mid | #8A96A5 | #9AA8B6 | #475569 | #475569 | idem |
| --t-cyan | #4FC3D9 | #24D8E3 | #0B7285 | #0B7285 | idem |
| --t-amber | #F5A623 | #F5A12A | #B45309 | #B45309 | idem |
| --t-green | non défini (Cockpit utilise --green #34D399 Nuit / #047857 Jour) | #29C98A | idem | #047857 | TP:29,37 |
| --t-red | #F0575A / #B91C1C | non défini | | | CK:137 |
| --t-bar2, --piste, --boutique, --fdj, --a-ico | non définis | #5B7A8E, #22C7B8, #C47A55, #A18BF2, .14 | | | TP:29-30,32 |
Constat : en Nuit, six jetons (bg, panel, raised, line, mid, cyan) et amber diffèrent de Tempo ; en Jour toutes les valeurs communes sont identiques.

### 1d. Jetons des feuilles partagées lus par CK
| Élément | Valeur | fichier:ligne |
|---|---|---|
| --h-cyan, --h-texte, --h-mid, --h-trait, --h-panneau | var(--t-cyan, var(--cyan)), var(--t-text,…), var(--t-mid,…), var(--t-line,…), var(--t-panel,…) | EN:8-12 |
| --h-bord | color-mix(in srgb, var(--h-trait) 75%, transparent) | EN:13 |
| --h-fond | linear-gradient(135deg, color-mix(cyan 7%, panneau) 0%, panneau 62%) | EN:14 |
| --h-lueur | radial-gradient(circle at 100% 0%, color-mix(cyan 26%, transparent) 0%, transparent 55%) | EN:15 |
| --h-grille | color-mix(trait 70%, transparent) | EN:16 |
| --h-police-titre | 'Manrope', 'IBM Plex Sans', system-ui, sans-serif | EN:19 |
| --sk-base | color-mix(in srgb,var(--t-mid) 15%,transparent) ; Jour 12% | SK:8,12 |
| --sk-hi | color-mix(in srgb,var(--t-cyan) 30%,transparent) ; Jour 24% | SK:9,13 |
| --nbe-* Nuit | attente #AAC3D7 ; verifier #FFC668 ; conforme #64DAB1 ; critique #FF8998 ; info #90E7EC ; accent #90E7EC ; on-accent #062A30 ; raised #1F2833 ; line #33414F ; secondary #ACB8C6 | BE:18 |
| --nbe-* Jour | attente #52677B ; verifier #865000 ; conforme #146445 ; critique #A82A3F ; info #15596C ; accent #15596C ; on-accent #FFF ; raised #E6EDF2 ; line #C7D5DF ; secondary #425466 | BE:19 |
| Jeton Jour --nbe-attente/verifier/conforme/critique redéfinis aussi par | #52677B, #865000, #146445, #A82A3F | TH:61 |
| Basculement Jour/Nuit | `:root[data-theme="jour"]` injecté par TH (cssJour) ; Nuit = valeurs du :root de la page | TH:122-126 |
| Jour automatique | 6 h inclus à 18 h exclu, heure de la station ; vue bureau sans réglage = Sombre | TH:36-37, 15-17 |

## 2. Typographie
Famille de base du corps : `font-family:var(--sans)` = IBM Plex Sans (CK:51). Aucun font-variant-numeric.
| Rôle | Famille | Taille | Graisse | Interlettrage | text-transform | line-height | fichier:ligne |
|---|---|---|---|---|---|---|---|
| Surtitre « NEXUS · Piloter » | var(--t-sans, var(--sans)) = Plex Sans | 11px | 600 | .16em | uppercase | (hérité) | EN:29 ; CK:571 |
| Titre « Cockpit » (.nx-titre) | 'Manrope' → repli Plex Sans (Manrope non chargée) | 52px (38px ≤640px) | 500 | -0.035em | aucun | 1.04 | EN:31, 69 ; CK:572 |
| Salutation (.greet) dans bandeau | Plex Sans (hérité) | 16px | 600 (de .greet) | aucun | aucun | 1.3 | CK:81, 359 |
| Badge poste (.role-badge) | Plex Mono | 9.5px | (normal) | 0.04em | uppercase | | CK:82-85 |
| Station (.station) | Plex Mono | 11.5px | (normal) | 0.02em | aucun | | CK:86 |
| Bouton « ☰ Menu » (.menu-btn) | Plex Mono | 10.5px | 600 | 0.03em | uppercase | | CK:64-69 |
| Date de synthèse (.brief-date) | Plex Mono | 10.5px | (normal) | 0.16em | uppercase (+ toUpperCase JS) | | CK:157, 1591 |
| Titre de synthèse (.synthese-titre) | var(--sans) | 13px | 700 | 0 | none | 17px | CK:410 |
| Phrase de synthèse (.synthese-phrase) | Plex Sans | 15px | (normal) ; `<b>` en Plex Mono couleur cyan | | | 1.5 | CK:406-407 |
| Lien « Pourquoi cette action en premier ? » | Plex Mono | 11px | (normal), souligné | | | | CK:415 |
| Texte « Pourquoi » (p) | Plex Sans | 12.5px | | | | 1.5 | CK:417 |
| Méta de synthèse (.synthese-meta) | Plex Mono | 10.5px | | | | 15px | CK:418 |
| Titre des urgences (.urgences-titre) | Plex Mono | 11px | (normal) | 0.1em | uppercase | 16px | CK:425 |
| Nombre d'urgences (.urgences-nb) | hérité (Plex Mono) | 11px | | | | | CK:426 |
| Domaine d'une carte d'urgence (.urg-domaine) | Plex Mono | 10px | | 0.06em | uppercase | | CK:440 |
| Qualification signal (.urg-qualif-texte) | Plex Mono | 9.5px | 700 | 0.04em | uppercase | | CK:443 |
| Qualification plan (badge NexusBadgeEtat) | Plex Sans | 11–12px selon axe (qualif 500 11px/1 ; badge gravité 600 12px/1 ; action 600 12px/1 ; consigne 500 12px/1.3) | | | | | BE:20, 27, 31, 33 |
| Intitulé d'urgence (.urg-intitule) | Plex Sans | 12.5px | 600 | | | 1.3 | CK:446 |
| Montant d'urgence (.urg-montant) | Plex Mono | 22px | 700 | | | 1.15 | CK:448 |
| Occurrences (.urg-occ) | Plex Mono | 10px | | | | 1.3 | CK:449 |
| Action d'urgence (.urg-action) | Plex Sans | 11.5px | | | | 1.35 | CK:450 |
| Titre du détail (.urg-detail-titre) | Plex Sans | 13px | 600 | | | | CK:460 |
| Nom de groupe (.groupe-nom) | Plex Mono | 10px | 700 | 0.05em | uppercase | | CK:477 |
| Compte de groupe (.groupe-compte) | Plex Mono | 26px | 700 | | | 1.1 | CK:481 |
| Aide de tuile (.groupe-aide) | Plex Sans | 11.5px | | | | 1.3 | CK:483 |
| Alerte de tuile (.groupe-alerte) | Plex Mono | 9.5px | | | | 1.3 | CK:484 |
| Titre de section (.section-title) | Plex Mono | 11px | | 0.12em | uppercase | | CK:180-183 |
| Badge de section (.section-title .badge) | Plex Mono | 9.5px | | 0.02em | | | CK:184-186 |
| Carte d'action : étiquette (.plan-etat) | Plex Mono | 9.5px | 700 | 0.05em | (aucun CSS ; texte passé en majuscules par .toUpperCase() JS) | | CK:269, 1216 |
| Carte d'action : teaser (.plan-action-teaser) | Plex Sans | 13.5px | 600 | | | 1.4 | CK:275 |
| Carte d'action : méta (.plan-meta) | Plex Mono | 10px | 400 | | | | CK:510 |
| Carte d'action : chevron | Plex Sans | 14px | | | | | CK:276 |
| Corps de plan (.plan-story) | Plex Sans | 12.5px | | | | 1.75 | CK:280 |
| Étiquette de plan (.story-label) | Plex Mono | 9.5px | | 0.06em | uppercase | | CK:282 |
| Impact (.plan-impact) | Plex Sans | 12px | | | | | CK:298 |
| Bouton valider/rappel fait | Plex Sans | 12.5px | 600 | | | | CK:305 |
| Lien d'action (.plan-lien) | Plex Mono | 11.5px | | | | | CK:331 |
| Lien assignations | Plex Mono | 11.5px | | | | | CK:521 |
| « Voir les N autres » / « Ajouter un rappel » | Plex Mono | 11.5px | | | | | CK:509 |
| Ligne de risque (.risque-text / niveau / action / meta) | Plex Sans 12.5px (niveau 600) ; action 11.5px ; meta Plex Mono 10px | | | | | 1.55 | CK:227-230 |
| Service ouvert (nom/meta) | Plex Sans 12.5px (600) ; meta Plex Mono 10px | | | | | 1.55 | CK:345-347 |
| Bandeau « chargement long » (.nsk-longload) | hérité | 13px | | | | | SK:64 |
| .nsk-chip | var(--t-mono,monospace) | 11.5px | | | | | SK:68 |
| Message d'état (.nsk-msg p) | | 13px | | | | | SK:30 |
| Sous-titre .groupe-vide / .sources-non-lues | Plex Sans | 12.5px | | | | | CK:505-506 |
Compte : Plex Mono est utilisé à 61 occurrences (`Plex Mono` ou `var(--mono)`) dans CK (grep). Textes avec text-transform:uppercase ET letter-spacing dans CK : .menu-btn (66), .role-badge (84), .story-indice-label (104), .sante-label (117), .brief-date (157), .brief-indice-label (159), .section-title (181), .bouclage-meta (236), .strategique-groupe-titre (261), .story-label (282), .urgences-titre (425), .urg-domaine (440), .urg-qualif-texte (443), .groupe-nom (477) = 14 règles dans CK ; plus EN:29 (.nx-surtitre) et BE:41 (.nbe-groupe-titre, non utilisé par CK). Règles sans text-transform mais passées en majuscules par JS : .plan-etat (CK:1216), date (CK:1591).

## 3. Surfaces, bordures, rayons, ombres
| Composant | Fond | Bordure | Rayon | Ombre | fichier:ligne |
|---|---|---|---|---|---|
| Page (body) | var(--bg) + radial-gradient(circle at 50% 0%, rgba(var(--cyan-rgb),0.07), transparent 45%) | | | | CK:51-55 |
| .phone | | border-left/right 1px solid var(--hairline) | | | CK:57-61 (max-width 430px) |
| Bandeau .nx-entete | background: var(--h-lueur), var(--h-fond) | 1px solid var(--h-bord) | 16px | aucune | EN:26 |
| Bandeau cockpit-bandeau | (idem) ; margin 12px 12px 0 ; padding 18px 18px 14px ; min-height 176px | | | | CK:353 |
| Grille fine du bandeau (::before) | lignes 1px, maille 32px, masque to left, opacité .55 | | | | EN:28 |
| Photo (.am-banniere) | img object-fit cover, masque dégradé | | | | BS:114-136 (CSS_ENTETE) |
| Logo-frame (bandeau) | transparent | 1px solid var(--hairline) | 14px (44x44) | | CK:71-76, 357 |
| Logo | 32x32 | | 9px | | CK:358 |
| Synthèse (.synthese / #briefMini) | aucun fond, aucune bordure | | | | CK:405 (padding 18px 20px 4px), 370 |
| Carte d'urgence (.urg-carte) | var(--t-panel) | 1px solid var(--t-line) ; ouverte : border-color var(--t-cyan) + fond var(--t-raised) | 12px | aucune ; survol : 0 6px 14px rgba(var(--shadow-rgb),0.18) | CK:435-436, 490 |
| Case d'attente (.urg-attente) | var(--t-panel) | 1px dashed var(--t-line) | 12px | | CK:386 |
| Détail d'urgence (.urg-detail) | var(--t-panel) | 1px solid var(--t-line) | 12px | | CK:458 |
| Tuile de groupe (.groupe-tuile) | var(--t-panel) ; ouverte : color-mix(accent 10%, var(--t-panel)) | 1px solid var(--t-line) ; ouverte : couleur du groupe (amber/cyan/green/gold) | 12px | survol idem urgence | CK:466, 472-475 |
| Panneau de groupe (.groupe-panneau) | aucun | aucune | | | CK:503 (padding 14px 20px 8px) |
| Carte d'action (.plan-card) | var(--panel) | 1px solid var(--hairline) + border-left 3px solid var(--hairline) (remplacée par .nbe-carte-* : critique/verifier/agir/neutre) | 12px | aucune ; survol identique aux tuiles | CK:267 ; BE:35-38 |
| plan-head | padding 14px 16px | | | | CK:268 |
| plan-body | padding 0 16px 16px | | | | CK:278 |
| Bouton « Voir autres / Ajouter rappel » | transparent | 1px solid var(--hairline) | 10px | | CK:509 |
| Bouton valider | var(--green) texte var(--on-green) | aucune | 8px | | CK:305 |
| Bouton service ouvert | var(--amber) texte var(--on-amber) | aucune | 8px | | CK:348 |
| Lien .plan-lien | transparent | 1px solid var(--hairline) | 8px | | CK:331 |
| Bloc .a-venir | | 1px solid var(--hairline) | 10px | | CK:301 |
| Dialogue de geste | var(--panel) | 1px solid var(--hairline) | 14px | | CK:304 |
| Fond du dialogue | var(--bg) opacité 0.85 | | | | CK:304 |
| Carte stratégique | var(--panel) | 1px + border-left 3px | 10px | | CK:251 |
| Succès (.succes-card) | gradient gold | 1px rgba(gold,0.35) | 16px | 0 6px 22px rgba(var(--gold-rgb),0.15) | CK:127-132 |
| Toast or | gradient gold-dim → on-gold | 1px rgba(gold,0.45) | 30px | 0 8px 28px rgba(gold,0.25) + inset | CK:119-125 |
| Message d'état (.nsk-msg) | var(--t-panel) | 1px solid var(--t-line) (error : var(--nbe-critique,…) ; unavailable : var(--t-amber)) | 12px | | SK:27, 31-32 |
| Bandeau chargement long | var(--t-panel) | 1px solid var(--t-amber) | 12px | | SK:64 |
| Pied de page footer | | border-top 1px solid var(--hairline) | | | CK:263-266 |

## 4. Espacements récurrents
| Élément | Valeur | fichier:ligne |
|---|---|---|
| Marge latérale de contenu | 20px (synthese, urgences, groupes-wrap, groupe-panneau, explorer, brief-mini) | CK:405, 423, 461, 503 |
| Marge du bandeau | 12px 12px 0 ; padding 18px 18px 14px | CK:353 |
| Synthèse | padding 18px 20px 4px ; .brief-date margin-bottom 6px ; synthese-entete margin-bottom 4px ; synthese-meta margin-top 4px | CK:405, 411, 408, 418 |
| Urgences | margin 12px 20px 0 ; titre margin-bottom 10px ; grille gap 8px | CK:423, 425, 427 |
| Carte d'urgence | padding 10px 12px ; gap 4px | CK:435 |
| Tuiles | gap 8px ; padding 12px 28px 12px 12px ; gap interne 12px ; min-height 76px | CK:462, 466 |
| groupes-wrap | padding 14px 20px 0 | CK:461 |
| Carte d'action | margin-bottom 10px ; head gap 8px 12px | CK:267, 514 |
| Section | padding 20px | CK:179 |
| Lignes de liste (risque, service, rappel, top) | padding 9-12px 0 | CK:192, 221, 241, 320, 342 |
| groupe-secondaire | margin-top 14px | CK:507 |
| Boutons tactiles | min-height 44px (voir-autres, a-venir summary, signal-geste, geste-actions) | CK:509, 301, 303, 304 |
| Pied de page | padding 16px 20px 24px | CK:264 |
| Réserve urgences (JS) | 38 + rangées*hauteur + (rangées-1)*8 | CK:628 |

## 5. Composants (classes)
| Composant | Classes / ids | Lignes CSS | Lignes HTML/JS | Partagé ou local |
|---|---|---|---|---|
| En-tête / bandeau | #nexus-header.header.nx-entete.nx-entete--grand.cockpit-bandeau.nsk-sec, .entete-texte, .nx-surtitre, .nx-titre, .cockpit-id, .logo-frame, .greet, .role-badge, .station, .menu-btn | CK:63-87, 353-359 | CK:569-582, 2240-2252 | .nx-* partagé (EN) ; photo partagée (BS) ; .cockpit-* local |
| Ligne cyan de chargement | .ch-ligne | SK:85-91 | CK:583 | partagé (SK) |
| Synthèse (briefMini) | #briefMini.synthese, .brief-date, .synthese-entete, .synthese-titre, .synthese-premiere, .synthese-phrase, .synthese-pourquoi (details), .synthese-meta | CK:315, 370, 405-419 | CK:615-620, 1614-1619 | local |
| Bandeau chargement long | #cockpitLongue, .nsk-longload | CK:392-396 ; SK:64-66 | CK:621 ; SKJ:112-118 | partagé (SK/SKJ), rangé localement |
| Urgences | #urgencesSection, .urgences, .urgences-titre, .urgences-nb, .urgences-suite, .urg-grille, .urg-carte, .urg-tete, .urg-domaine, .urg-qualif, .urg-qualif-texte, .urg-intitule, .urg-chiffres, .urg-montant, .urg-occ, .urg-action, .urg-details, .urg-detail, .urg-detail-titre, .urg-attente, #urgencesReserve.urg-reserve | CK:384-458 | CK:622-631, 1337-1391 | local (badge d'état partagé BE) |
| Tuiles | .groupes-wrap, .groupes-tuiles, .groupe-tuile, .groupe-picto, .groupe-texte, .groupe-nom, .groupe-compte, .groupe-aide, .groupe-alerte | CK:461-485 | CK:632-651, 1500-1509 | local |
| Panneaux | .groupe-panneau (#groupe-agir/organiser/developper/suivre), .groupe-vide, .sources-non-lues, .groupe-secondaire, .groupe-reste | CK:503-508 | CK:653-704, 1400-1417 | local |
| Cartes d'action | .plan-card, .plan-head, .plan-etat, .plan-action-teaser, .plan-meta, .plan-chevron, .plan-body, .plan-story, .plan-impact, .plan-valider, .plan-rappel-fait, .plan-lien, .caisse-justifie-row | CK:267-306, 331-337, 510-520 | CK:1192-1222 | local ; badge via NexusBadgeEtat (BE) |
| Signaux de risque | .risque-item, .risque-dot, .risque-text, .risque-niveau, .risque-action, .risque-meta, .pastille-etat, .signal-gestes, .signal-geste | CK:221-230, 302-303 | CK:1274-1298 | local |
| Services restés ouverts | #servicesOuvertsSection, .service-ouvert-item/dot/text/nom/meta/btn | CK:342-349 | CK:2126-2168 | local |
| Rappels | .rappel-ouvrir, .rappel-form, .rappel-item/check/texte/date/vide, #rappelForm | CK:320-330, 504, 509 | CK:674-679, 2270-2298 | local |
| À venir / Traités / Observation | details.a-venir, .a-venir-ligne/texte/date | CK:301 | CK:1310-1318, 1250-1264 | local |
| Nouvelles / Succès / Bouclage | #nouvellesWrap, #nouvellesTitle, .succes-card, .bouclage-card | CK:127-142, 232-238, 523-525 | CK:693-702, 1633-1660, 1926-1952 | local |
| Pire produit / Baisse | #risqueSection, #baisseSection, .risk-card, #cartePireProduit, #carteBaisse | CK:209-215 | CK:1695-1735, 1765 | local |
| Top ventes / Regard | #topVentesSection, .top-item, .strategique-* | CK:240-262 | CK:1799-1925 | local |
| Dialogue de geste | .geste-fond, .geste-dialogue, .geste-actions | CK:304 | CK:606-614 | local |
| Pied de page | footer « Cockpit NEXUS v2 » | CK:263-266 | CK:708 | local |
| Squelettes | .nsk, .ck-sq-* | SK:36-52 ; CK:372-383 | CK:574-577, 616-619, 652 | .nsk partagé ; .ck-sq-* local |
| Coquille bureau | body.nexus-desktop, .desktop-grid | DK:121-123, 337-338 ; CK:404, 528-537 | CK:567, 601 | partagé (DK) + préfigure locale |

## 6. Pictogrammes
| Usage | Id / glyphe | Taille | fichier:ligne |
|---|---|---|---|
| Tuile Agir | NexusIcones.img('mod-missions', 48, {decoratif:true, ancien:''}) | 48px (CSS 48x48) | CK:644, 648, 469-470 |
| Tuile Organiser | mod-planning | 48 | CK:644 |
| Tuile Développer | mod-evolution | 48 | CK:644 |
| Tuile Suivre | mod-radar | 48 | CK:644 |
| Source des fichiers (taille >24) | assets/icones/v2/<id>/<id>@1x.webp, srcset @1x/@2x/@3x ; ≤24 px : <id>-24.svg | | IC:24-25, 82-91 |
| Urgence plan caisse / stock / dates courtes | mod-verify, mod-scanner-stock, mod-dates-courtes | 20px | CK:1323, 1326, 439 |
| Urgence signal caisse / fdj / inventaire / carburant | mod-verify, mod-fdj, mod-inventaire, mod-carburants | 20px | CK:1324, 1326 |
| Pictos du badge d'état | SVG 24x24 stroke 1.8 (critique octogone, à vérifier triangle, information, conforme, en attente, exclu), rendus à 16px | 16px | BE:44-56, 21 |
| Chevron carte d'urgence / tuile | caractère « › » (\203A) en ::after | 22px | CK:441, 467 |
| Chevron carte d'action | caractère « › » | 14px | CK:1218, 276 |
| Emoji / glyphes dans CK | ☰ (menu, 581, 2252) ; 📊 (1198) ; ✓ (1203, 1314) ; 🏆 (1641) ; 📉 (1719, 1767, 1859...) ; 🔎 (1908) ; 💶 📦 💰 (1830-1832) ; 👉 (1835, 1846, 1862, 1869, 1880) ; 📅 (1845, 1873) ; 📈 (1859) ; ① (BE priorité, non utilisé par CK) ; → (liens 671, 1201, 1204) | | CK (lignes citées) |
| Écran initial (données chargées) | emoji visibles à l'ouverture d'un panneau : 📊 dans « Impact attendu » (carte ouverte), ☰ Menu (mobile) | | CK:1198, 581 |

## 7. Animations / mouvement
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| Survol carte d'urgence / tuile / carte d'action | `@media (hover:hover) and (pointer:fine)` : transition transform .2s ease, box-shadow .2s ease, border-color .2s ease ; hover : translateY(-3px) scale(1.015), box-shadow 0 6px 14px rgba(var(--shadow-rgb),0.18), border-color var(--t-cyan) | CK:488-490 |
| Survol urgence | border-color var(--t-red) | CK:491 |
| Survol tuile par groupe | agir : var(--t-amber) ; developper : var(--green) ; suivre : var(--gold) ; organiser : var(--t-cyan) (règle générique) | CK:492-494 |
| Chevron au survol | ::after opacity 1 couleur var(--t-text) ; plan-chevron translateX(2px) | CK:495-497 |
| Appui | .urg-carte/.groupe-tuile/.plan-card:active transform scale(.99) | CK:487 |
| Mouvement réduit | transition none ; hover/active transform none | CK:499-502 |
| Urgences : aucune animation | `#urgencesSection, #urgencesSection *{animation:none !important}` | CK:402 |
| Alerte de tuile | animation none, transition none (!important) | CK:403 |
| plan-chevron | transition .15s ; rotate(90deg) à l'ouverture | CK:276-277 |
| .explorer-toggle .chev | transition transform .2s ease | CK:171 |
| Entrées « story » / succès | storyIn .5s ease ; succesIn .5s ease (classes présentes, non rendues dans l'écran initial) | CK:94, 115, 131 |
| Toast | transition opacity .35s, transform .35s | CK:124 |
| Jetons durée MV | --m-d-micro 180ms ; --m-d-press 110ms ; --m-d-fade 320ms ; --m-d-reveal 300ms ; --m-d-count 450ms ; --m-d-bar 1000ms ; --m-d-sweep 1800ms ; --m-d-trace 1600ms | MV:6-16 |
| Jetons courbe MV | --m-ease-out cubic-bezier(.22,1,.36,1) ; --m-ease-std cubic-bezier(.2,0,0,1) ; --m-ease-bar cubic-bezier(.5,0,.5,1) | MV:18-20 |
| Lueur de squelette (loading) | linear-gradient(100deg, base 30%, hi 50%, base 70%), background-size 260% 100%, animation nsk-a 1800ms linear infinite | SK:50-51 |
| Apparition après chargement | nsk-in max(120ms, 320ms - d) cubic-bezier(.22,1,.36,1), translateY(2px)→0 ; fondu du squelette 300ms | SK:53-56 |
| Fondu du corps | .nsk-body transition opacity 320ms cubic-bezier(.2,0,0,1) | SK:18 |
| Ligne cyan d'en-tête | .ch-ligne h 2px, margin -2px 28px 0 ; ::after largeur 34%, animation ch-ligne 1800ms cubic-bezier(.5,0,.5,1) infinite | SK:85-88 |
| Photo thème | fondu opacity 800ms ease | BS:CSS_ENTETE ; BS:FONDU_MS=800 |
| Mouvement réduit (squelettes) | pas d'animation, fond fixe ; fondu 180ms linear ; ch-ligne fixe largeur 100% opacité .5 | SK:75-79, 90 |
| Impression | animations/transitions none | SK:80, 91 |

## 8. États de chargement, vide, erreur
| État | Texte exact / valeur | fichier:ligne |
|---|---|---|
| Racine #cockpitGroupes | data-state="wait" aria-busy="true" data-racine, min-height 70vh en wait/loading | CK:602, 368 |
| En-tête | data-state="wait" aria-busy="true" ; squelettes .ck-sq-logo (32x32), .ck-sq-greet (150px, max 60vw), .ck-sq-station (190px, max 70vw) ; min-height 176px | CK:569, 574-577, 380-382, 353 |
| Synthèse (squelette) | .ck-sq-date 150px (max 60%) ; .ck-sq-phrase 100% x 4.5em (1.5em bureau) ; .ck-sq-meta 70% x 2.2em (1.2em bureau) ; #briefMini min-height 160px (84px bureau) ; titre « Vos priorités opérationnelles » visible dès le HTML | CK:370-376, 616-619 |
| Liste d'actions (squelette) | .ck-sq-liste : 3 × .ck-sq-carte 100% x 84px, margin 0 0 10px, padding 14px 20px 8px, visible seulement en wait/loading | CK:377-379, 652 |
| Footer | visibility hidden tant que #cockpitGroupes est en wait/loading | CK:369 |
| Réserve urgences | #urgencesReserve height var(--urg-reserve) (moyen dès 700px ; large dès 1100px) en wait/loading ; calculée depuis localStorage nexus.cockpit.urgences {n} | CK:397-400, 623-630 |
| .ck-sq-stock | 100% x 48px, radius 12px, fond color-mix(text-mid 15%) | CK:383 |
| Case d'attente stock | « Lecture du stock en cours » (role=status) ; min-height 168px (136px dès 700px) ; bordure dashed ; Plex Mono 10.5px | CK:386-389, 1388 |
| Suite du titre des urgences | « · stock en cours de lecture » (.urgences-suite, var(--t-mid)) | CK:390, 1389 |
| Titre de synthèse en cours de stock | « Vos priorités opérationnelles : en cours, N pour l'instant (stock en lecture) » ou « Vos priorités opérationnelles : stock en cours de lecture » | CK:1590 |
| Bandeau « chargement long » | « Le chargement est plus long que prévu. Vos données arrivent peut-être encore. » + boutons « Réessayer », « Continuer d’attendre » ; délai LONG 5000 ms ; APPEAR 300 ms ; MIN 320 ms | SKJ:5, 114-116 ; CK:392-396 |
| États du composant | wait, loading, ready, partial, refresh, error, empty, unavailable | SKJ:7 |
| error | « Lecture impossible pour le moment. » + bouton « Réessayer » (relancer = location.reload()) | SKJ:42 ; CK:2315 |
| empty | « Aucune donnée à afficher. » | SKJ:43 |
| unavailable | « Donnée indisponible pour le moment. » + « Réessayer » | SKJ:44 |
| partial | posé si SOURCES_NON_LUES non vide ou CHARGEMENT_PARTIEL (services ouverts) | CK:2317, 2267 |
| Sortie d'attente | NexusSkeleton.charge(racine, …, {page:true, min:0, relancer}) ; en-tête passe en 'ready' | CK:2315-2319, 2253 |
| Sources non lues (noms) | « Ventes non lues », « Caisse non lue », « Stock réel non lu », « Rappels non lus », « Signaux de risque non lus », « Journal non lu », « Dates courtes non lues » | CK:783 |
| Synthèse sans lecture | « [sources] : l'état du jour ne peut pas être établi. » | CK:1594 |
| Synthèse vide | « Aucune priorité à traiter sur les lectures disponibles. » | CK:1596 |
| Panneau vide | « Rien à faire ici. » ; Suivre : « Aucune décision à réexaminer. » | CK:1410 |
| Panneau sources non lues | « [sources]. Les priorités ne peuvent pas être établies sans ces lectures. » | CK:1409 |
| Panneau Agir (tout en urgences) | « La seule action de ce groupe est affichée dans les urgences, en haut de page. » / « Les actions de ce groupe sont affichées dans les urgences, en haut de page. » | CK:1411 |
| Tuile initiale | compte « – » ; aides : « à traiter aujourd'hui », « cette semaine », « baisses de chiffre d'affaires », « à réexaminer » | CK:634-637 |
| Nouvelles vide | « Rien de particulier à signaler sur la dernière période de ventes. » / « Ventes non lues : rien ne peut être dit sur la dernière période de ventes. » | CK:701, 1941-1942 |
| Pire produit vide | « Ventes non lues : les risques sur les produits ne peuvent pas être mesurés. » / « Pas encore de période précédente de durée comparable pour mesurer une baisse fiable : dès qu'un nouvel import complet sera disponible, NEXUS pourra vérifier. » / « Aucun produit en forte baisse sur la dernière période de ventes. » | CK:1704-1706 |
| Services ouverts indisponible | « NEXUS n’a pas pu établir cette liste : … » | CK:2133 |
| Rappels vide | .rappel-vide (classe) | CK:326 |
| Bouton clôture | « Clôture en cours… » | CK:2162 |
| Erreur identité commerce | station = SITE_ACTUEL ou « Commerce non identifié » ; valeur initiale « Ma station » | CK:2230, 2233, 2146 (STATION_CONFIG) |
| Zone message d'erreur partagée | .nsk-msg-zone (absolute inset 0), .nsk-msg max-width 420px | SK:23-27 |

## 9. Responsive
| Seuil | Effet | fichier:ligne |
|---|---|---|
| .phone max-width | 430px (mobile) ; none en vue bureau | CK:58 ; CK:530 ; DK:123 |
| min-width:700px | .urg-grille : grid-auto-rows 136px, 3 colonnes ; .urg-attente min-height 136px ; .urg-carte devient grid (colonne 1fr auto, 4 rangées) ; .urg-chiffres en ligne | CK:428, 389, 451-457 |
| min-width:1100px | .urg-grille data-n=1 : minmax(0,420px) ; 2 : 2 col ; 3 : 3 col ; 4 à 9 : 4 col ; réserve --urg-reserve-large | CK:429-434, 399-400 |
| @container (min-width:560px) | .groupes-tuiles 4 colonnes (sinon 2) ; .groupes-wrap container-type inline-size | CK:461-463 |
| @container (min-width:700px) | body.nexus-desktop .plan-head en flex ligne unique (sinon grille badge/texte) ; .groupe-panneau container-type inline-size | CK:519-520 |
| max-width:520px | #cockpitLongue .nsk-longload flex-wrap:wrap | CK:396 |
| max-width:480px | #nouvellesTitle en colonne | CK:525 |
| max-width:640px | .nx-entete padding 20px 18px 16px ; titre 38px ; | EN:67-69 |
| max-width:599px | photo .am-tel cadrage téléphone | BS:CSS_ENTETE |
| min-width:641px | .nx-entete--grand .nx-champs max-width 56% | EN:58 |
| min-width:1600px | html.nexus-bureau-pre … ::before flex-basis 270px | CK:534 |
| body.nexus-desktop | justify-content flex-start ; .menu-btn display none ; .phone max-width none ; .desktop-grid column-count 2, column-gap 20px ; .cockpit-pleine column-span:all ; #briefMini min-height 84px ; .ck-sq-phrase 1.5em ; .ck-sq-meta 1.2em ; synthese-titre/meta nowrap + ellipsis | DK:121-123, 337-338 ; CK:371, 374, 376, 404, 419 |
| Préclasse bureau | html.nexus-bureau-pre body.nexus-desktop : barre latérale réservée 230px (270 dès 1600px ; 68px rail ; 0 caché avec marge 16px) ; desktop-grid column-count 2 | CK:526-537 |
| .header min-height | 150px (BS) ; 260px en bureau (BS) ; surchargé par #nexus-header.cockpit-bandeau min-height 176px | BS:CSS_ENTETE ; CK:353 |
| Hover | uniquement (hover:hover) and (pointer:fine) | CK:488 |
| Classes de plan-head | grille 2 lignes (badge, texte+chevron) en mobile ; flex en bureau ≥700px de conteneur | CK:514-520 |

## 10. Surcharges locales
| Surcharge | Valeur | fichier:ligne |
|---|---|---|
| !important | `.urg-reserve[hidden]{display:none !important}` | CK:385 |
| !important | `#urgencesSection, #urgencesSection *{animation:none !important}` | CK:402 |
| !important | `.groupe-alerte, .groupe-alerte *{animation:none !important; transition:none !important}` | CK:403 |
| !important | html.nexus-bureau-pre body.nexus-desktop{justify-content:flex-start !important} ; .menu-btn{display:none !important} ; > .phone{max-width:none !important; border-left:none !important} | CK:528-530 |
| !important (hors CK) | body.nexus-desktop justify-content, .menu-btn display none, .phone max-width | DK:121-124 |
| !important (SK) | .nsk color transparent!important, text-shadow none!important ; reduced-motion background/opacity/animation | SK:46, 73-77 |
| Redéfinition de jetons | :root{--t-bg:var(--bg); … --t-red:var(--red)} dans la page | CK:137 |
| [data-theme="jour"] dans CK | aucune règle (grep) ; le Jour vient de TH (:root[data-theme="jour"] injecté) | TH:122-126 |
| color-scheme | `color-scheme:dark` en dur sur input date de rappel (non suivi par le Jour) | CK:329 |
| Styles inline | display:none (694, 701) ; mono 10.5px text-dim (1687) ; border-color/background panel (1709) ; color text-dim (1710, 1775, 1895) ; padding 16px center (1895) | CK:694, 701, 1687, 1709-1710, 1775, 1895 |
| Cadre .header local vs bandeau | .header{padding:20px 20px 14px; display:flex; align-items:center; gap:12px} (CK:63) ; BS : .header{padding:18px 20px 14px; position:relative; min-height:150px; overflow:hidden} ; CK:353 : display:block; margin 12px 12px 0; padding 18px 18px 14px; min-height 176px | CK:63, 353 ; BS:CSS_ENTETE |
| .menu-btn | local, CK:64-70 (rgba cyan 0.1/0.3), redéfini par BS (.header>.menu-btn position:absolute top/right 18px, fond var(--panel)) | CK:64 ; BS:CSS_ENTETE |
| Jour : .am-banniere::after | background panel (jour) | BS:CSS_ENTETE |

## 11. #hex et rgba en dur dans CK
| Valeur | Contexte | fichier:ligne |
|---|---|---|
| #0B0F14 | meta theme-color | CK:15 |
| #0B0F14, #141B22, #1A222C, #242E38, #EDF1F5, #8A96A5, #57626F | :root | CK:29-35 |
| #34D399, #153629, #F5A623, #3A2E14, #F0575A, #3A1D1F, #4FC3D9, #D4AF37, #332B12 | :root | CK:36-43 |
| #04141a, #2a1f05, #241d0c | --on-green, --on-amber, --on-gold | CK:44 |
| rgba(255,255,255,0.02) | --ghost-faint | CK:46 |
| Aucun autre #hex ni rgba(chiffres) dans le CSS/HTML de CK (les rgba utilisent var(--*-rgb)) | | grep CK |
| Feuilles chargées : #000 (repli dans --m-shadow) | color-mix(in srgb,var(--t-bg,#000) 35%,transparent) | MV:25 |
| BE : 25 hex en dur (:root --nbe-*) | voir 1d | BE:18-19 |
| DK : #0d131a, #242e38, #EDF1F5 (barre latérale) | | DK:128-135 |
| TH : toutes les valeurs Jour/Nuit | | TH:32-61 |

## 12. Troncatures actuelles
| Endroit | Règle | fichier:ligne |
|---|---|---|
| Carte d'urgence : conteneur | overflow:hidden ; hauteur de ligne fixe 168px (136px ≥700px) ; width/height 100% | CK:435, 427-428 |
| Domaine (.urg-domaine) | overflow:hidden; text-overflow:ellipsis; white-space:nowrap (1 ligne) | CK:440 |
| Intitulé (.urg-intitule) | display:-webkit-box; -webkit-line-clamp:1; overflow:hidden | CK:446 |
| Occurrences (.urg-occ) | overflow:hidden; text-overflow:ellipsis; white-space:nowrap | CK:449 |
| Action (.urg-action) | -webkit-line-clamp:2; overflow:hidden ; padding-right 18px | CK:450 |
| Montant (.urg-montant) | aucune troncature | CK:448 |
| Titre des urgences | height:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis | CK:425 |
| Titre et méta de synthèse | white-space:nowrap; overflow:hidden; text-overflow:ellipsis en body.nexus-desktop seulement ; l'attribut title porte le texte complet (mobile : retour à la ligne) | CK:419, 1616, 1618 |
| Phrase de synthèse | aucune troncature | CK:406 |
| Carte d'action .plan-card | overflow:hidden (conteneur) ; .plan-action-teaser sans clamp, min-width:0 ; plan-meta sans troncature | CK:267, 275, 511 |
| .plan-etat | white-space:nowrap | CK:269 |
| Badges d'état (NexusBadgeEtat) | .nbe-badge, .nbe-action, .nbe-qualif : white-space:nowrap | BE:20, 27, 33 |
| .pastille-etat | white-space:nowrap | CK:302 |
| Bandeau (.nx-entete et .header) | overflow:hidden | EN:26 ; BS:CSS_ENTETE |
| .menu-btn | white-space:nowrap | CK:68 |
| Toast | white-space:nowrap | CK:124 |
| a-venir-texte | min-width:0 (sans ellipsis) | CK:301 |
| Tuile de groupe | pas de troncature (groupe-texte min-width:0) | CK:471 |

## 13. Textes affichés dans l'écran initial : techniques ou en majuscules espacées
Écran initial = bandeau + synthèse + urgences + 4 tuiles + panneau ouvert par défaut (Agir, ou premier groupe non vide).
| Texte | Nature | fichier:ligne |
|---|---|---|
| « NEXUS · Piloter » | majuscules espacées .16em (11px, 600) | EN:29 ; CK:571 |
| Date « JEUDI 15 DÉCEMBRE » | majuscules espacées .16em Plex Mono 10.5px | CK:157, 1591 |
| Rôle du poste (.role-badge) : valeur brute du poste du jour | majuscules .04em Plex Mono 9.5px | CK:82-85, 2247 |
| « ☰ MENU » | majuscules .03em (mobile) | CK:64-69, 2252 |
| « URGENCES QUALIFIÉES N » | majuscules .1em Plex Mono 11px | CK:425, 1389 |
| Domaine de chaque urgence (Caisse, Stock, Dates courtes, label domaine) | majuscules .06em Plex Mono 10px | CK:440, 1355 |
| Qualification de signal « Risque avéré / Anomalie / Signal faible / Exposition » | majuscules .04em Plex Mono 9.5px 700 | CK:443, 1325, 1348 |
| Noms de tuile « AGIR / ORGANISER / DÉVELOPPER / SUIVRE » | majuscules .05em Plex Mono 10px 700 | CK:477, 634-637 |
| « N occurrence(s) » | technique, Plex Mono 10px | CK:449, 1358 |
| Méta de synthèse : « Donnée la plus ancienne : JJ/MM (ventes/caisse/stock/signaux de risque). » ; « Date inconnue : … » ; « Ventes au JJ/MM, import en retard de N jour(s). » | technique, Plex Mono 10.5px | CK:1607-1612 |
| Titre de synthèse : « Vos priorités opérationnelles : N (x urgences, y interventions, z actions à organiser) » | libellé de comptage | CK:1583 |
| « stock en cours de lecture » / « Lecture du stock en cours » | état technique | CK:1388-1389 |
| Alerte de tuile : « Ventes non lues · Stock réel non lu … » | technique | CK:783, 1505 |
| Étiquette de carte d'action : « AUJOURD'HUI · <nature> » / « CETTE SEMAINE · <nature> » (toUpperCase JS) | majuscules .05em Plex Mono 9.5px (panneau ouvert) | CK:1216, 269 |
| Méta de carte : « Échéance : cette semaine · Source : ventes du JJ/MM au JJ/MM » ou « Échéance : <urgence> · Source : <Moteur> » ; « non précisée » | technique | CK:1217, 1187-1189 |
| Étiquettes de plan « PRODUITS / MARGE+ / TEMPO / SIGNAL / CAISSE / STOCK / RAPPEL / DATES COURTES » (.story-label, uppercase .06em) à l'ouverture | majuscules | CK:282, 983, 1195 |
| Méta de risque : « Confiance A · suivi depuis le … · dernière détection le … · Source : … » | technique Plex Mono 10px | CK:1295 |
| Titres de section « SERVICES RESTÉS OUVERTS », « PIRE PRODUIT EN BAISSE », « TOP VENTES », « SUR LA DERNIÈRE PÉRIODE DE VENTES » + badges « Mesuré », « fin non enregistrée » | majuscules .12em Plex Mono 11px | CK:180-186, 694, 1706, 1801, 2137 |
| « 📉 BAISSE », « 📉 EN BAISSE », « 🔎 CONSEILLER » | majuscules en dur dans le HTML JS avec emoji | CK:1719, 1767, 1908 |
| « Source : ventes », « Impact attendu » | technique | CK:1198, 1189 |
| Pied « Cockpit NEXUS v2 » | Plex Mono 10px, text-dim | CK:708, 264 |
