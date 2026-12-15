# Annexe A1 : audit de Tempo (code déployé)

Produit par lecture seule de `NEXUS-Tempo-v2.html` et des feuilles chargées. Les lignes marquées « ~ » sont approximatives (relevées par un agent de lecture, non revérifiées une à une). Les jetons, les lignes 177, 213 et les troncatures ont été revérifiées à la main. Abréviations : T = NEXUS-Tempo-v2.html, EN = nexus-entete.css, OB = nexus-objectifs-bouton.js, MV = nexus-mouvement.css, BS = nexus-banniere-station.js.

# Audit factuel du code déployé : NEXUS-Tempo-v2.html (worktree /private/tmp/wt-f, HEAD dbd88a3b)

Abréviations : T = NEXUS-Tempo-v2.html ; MV = nexus-mouvement.css ; EN = nexus-entete.css ; TH = nexus-theme.js ; OB = nexus-objectifs-bouton.js ; BS = nexus-banniere-station.js ; DK = nexus-desktop.js.

## 0. Ressources réellement chargées (T:6-22, 237-252)
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| Polices Google | IBM Plex Mono 400/500/600/700 ; IBM Plex Sans 400/500/600/700 ; Manrope 500 | T:18 |
| Feuilles | nexus-mouvement.css?v=20261214-1200 ; nexus-entete.css?v=20261214-1300 | T:19-20 |
| Script thème (head, synchrone) | nexus-theme.js?v=20261214-1600 | T:22 |
| Scripts en fin de page | supabase-js, nexus-build, nexus-diag-perf, nexus-auth, nexus-forfait, nexus-icones, nexus-desktop, nexus-banniere-station, nexus-jours-feries, nexus-vocabulaire, nexus-ecarts-moteur, nexus-produits-mesure, nexus-marge-officielle, nexus-tempo, nexus-periodes, nexus-objectifs-bouton | T:237-252 |
| NON chargés par T | nexus-skeleton.css, nexus-composants-pilotage.js, nexus-reveal.js (aucune occurrence dans T) | grep T : 0 occurrence |
| Classes MV `m-press`, `m-card`, `m-btn`, `m-in`, `m-count`, `m-bar` | aucune utilisée dans T (seules `nx-in` et `nx-trace` le sont) | grep T : 0 occurrence ; `nx-in` T:260-271, 276-281 |
| Appel NexusIcones dans T | aucun (le registre n'est appelé que par DK:77-78, 106, 1138) | grep T : 0 |
| Style de page | un seul bloc `<style>` | T:24-229 |

## 1. Jetons
Jetons --t-* définis dans T (pas dans nexus-theme.js). Nuit = `:root` (T:27-34) ; Jour = `:root[data-theme="jour"]` (T:35-41).
| Jeton | Nuit | Jour | fichier:ligne |
|---|---|---|---|
| --t-bg | #07131E | #F4F6F8 | T:28 / T:36 |
| --t-panel | #0D202E | #FFFFFF | T:28 / T:36 |
| --t-raised | #0F2433 | #EEF2F5 | T:28 / T:36 |
| --t-line | #254354 | #D5DCE3 | T:28 / T:36 |
| --t-text | #EDF1F5 | #0F172A | T:29 / T:37 |
| --t-mid | #9AA8B6 | #475569 | T:29 / T:37 |
| --t-cyan | #24D8E3 | #0B7285 | T:29 / T:37 |
| --t-green | #29C98A | #047857 | T:29 / T:37 |
| --t-amber | #F5A12A | #B45309 | T:29 / T:37 |
| --t-bar2 | #5B7A8E | #94A3B8 | T:29 / T:37 |
| --piste | #22C7B8 | #0F766E | T:30 / T:38 |
| --boutique | #C47A55 | #7A4A3A | T:30 / T:38 |
| --fdj | #A18BF2 | #6246C9 | T:30 / T:38 |
| --piste-rgb | 34,199,184 | 15,118,110 | T:31 / T:39 |
| --boutique-rgb | 196,122,85 | 122,74,58 | T:31 / T:39 |
| --fdj-rgb | 161,139,242 | 98,70,201 | T:31 / T:39 |
| --a-ico | .14 | .10 | T:32 / T:40 (déclaré ; aucune lecture `var(--a-ico)` dans T) |
| --t-mono | 'IBM Plex Mono',monospace (non redéfini en Jour) | idem | T:33 |
| --t-sans | 'IBM Plex Sans',sans-serif (idem) | idem | T:33 |
| --c-rgb (jeton local d'activité) | --piste-rgb / --boutique-rgb / --fdj-rgb via .a-piste/.a-boutique/.a-fdj | idem | T:89-91 |
| --fond (local) | var(--t-raised) sur .colonne.act ; sinon repli var(--t-panel) | idem | T:93-94 |

Jetons --h-* (EN:8-24, :root, dérivés des --t-*, aucune valeur Jour/Nuit propre) :
| Jeton | Valeur exacte | fichier:ligne |
|---|---|---|
| --h-cyan | var(--t-cyan, var(--cyan)) | EN:9 |
| --h-texte | var(--t-text, var(--text)) | EN:10 |
| --h-mid | var(--t-mid, var(--text-mid)) | EN:11 |
| --h-trait | var(--t-line, var(--hairline)) | EN:12 |
| --h-panneau | var(--t-panel, var(--panel)) | EN:13 |
| --h-bord | color-mix(in srgb, var(--h-trait) 75%, transparent) | EN:14 |
| --h-fond | linear-gradient(135deg, color-mix(in srgb, var(--h-cyan) 7%, var(--h-panneau)) 0%, var(--h-panneau) 62%) | EN:15 |
| --h-lueur | radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--h-cyan) 26%, transparent) 0%, transparent 55%) | EN:16 |
| --h-grille | color-mix(in srgb, var(--h-trait) 70%, transparent) | EN:17 |
| --h-verre | color-mix(in srgb, var(--h-panneau) 55%, transparent) | EN:18 |
| --h-police-titre | 'Manrope', 'IBM Plex Sans', system-ui, sans-serif | EN:19 |
| --t-service-fond / --t-service-bord / --t-service-bord-fort | dégradés/bordures dérivés de --h-cyan (20 %/6 % ; 42 % ; 85 %) ; déclarés, non lus dans T | EN:21-23 |

Jetons --m-* (MV:5-26, :root) :
| Jeton | Valeur | fichier:ligne |
|---|---|---|
| --m-d-micro | 180ms | MV:6 |
| --m-d-press | 110ms | MV:7 |
| --m-d-fade | 320ms | MV:8 |
| --m-frame | 17ms | MV:9 |
| --m-d-min | 180ms | MV:10 |
| --m-d-reveal | 300ms | MV:11 |
| --m-d-count | 450ms | MV:12 |
| --m-d-bar | 1000ms | MV:13 |
| --m-d-sweep | 1800ms | MV:14 |
| --m-d-trace | 1600ms | MV:15 |
| --m-stagger | 60ms | MV:16 |
| --m-stagger-max | 360ms | MV:17 |
| --m-ease-out | cubic-bezier(.22,1,.36,1) | MV:18 |
| --m-ease-std | cubic-bezier(.2,0,0,1) | MV:19 |
| --m-ease-bar | cubic-bezier(.5,0,.5,1) | MV:20 |
| --m-lift-btn | 1px | MV:21 |
| --m-lift-card | 2px | MV:22 |
| --m-arrow | 3px | MV:23 |
| --m-press | .98 | MV:24 |
| --m-shadow | 0 2px 8px color-mix(in srgb,var(--t-bg,#000) 35%,transparent) | MV:25 |

Jetons --sk-* : aucun (nexus-skeleton.css non chargé ; aucune occurrence `--sk-` dans T, MV, EN).

Jetons nexus-theme.js (TH) injectés en Jour par `<style id="nexus-theme-jour">` (TH:122-126, 175-178) : JOUR (TH:43-49) et JOUR_COMPLEMENT (TH:53-72), valeurs Nuit SOMBRE (TH:32-38). Tempo ne lit pas ces jetons dans son propre CSS, sauf via .header qui les alias : `.header{--bg:var(--t-bg); --panel:var(--t-panel); --line:var(--t-line); --cyan:var(--t-cyan); --text:var(--t-text)}` (T:51), consommés par BS:CSS_ENTETE (--bg, --panel, --line, --text, --cyan, --mono).
| Jeton TH | Nuit (SOMBRE) | Jour (JOUR) | fichier:ligne |
|---|---|---|---|
| --bg | #0B0F14 | #F4F6F8 | TH:33 / TH:44 |
| --panel | #141B22 | #FFFFFF | TH:33 / TH:44 |
| --panel-raised | #1A222C | #EEF2F5 | TH:33 / TH:44 |
| --hairline | #242E38 | #D5DCE3 | TH:33 / TH:44 |
| --text | #EDF1F5 | #0F172A | TH:34 / TH:45 |
| --text-mid | #8A96A5 | #475569 | TH:34 / TH:45 |
| --text-dim | #57626F | #56657A | TH:34 / TH:45 |
| --cyan | #4FC3D9 | #0B7285 | TH:35 / TH:46 |
| --green | #34D399 | #047857 | TH:35 / TH:46 |
| --amber | #F5A623 | #B45309 | TH:36 / TH:47 |
| --red | #F0575A | #B91C1C | TH:36 / TH:47 |
| --gold | #D4AF37 | #8A6A00 | TH:37 / TH:48 |
| meta theme-color | #07131E en dur dans T ; TH:148 le remplace par #F4F6F8 (Jour) ou #0B0F14 (Nuit) | | T:15 ; TH:148 |
Note : Nuit `--t-cyan` (#24D8E3) ≠ Nuit `--cyan` TH (#4FC3D9) ; Jour identiques (#0B7285).

Déclenchement du thème : attribut `data-theme` sur `<html>` ; Auto = Jour de 6 h (inclus) à 18 h (exclu) heure de la station ; en vue bureau, réglage absent = Sombre (TH:8-17, 27-28, 85-91).

## 2. Secteurs et statuts
| Élément | Valeur exacte (Nuit / Jour) | fichier:ligne |
|---|---|---|
| Piste (turquoise) | --piste #22C7B8 / #0F766E ; rgb 34,199,184 / 15,118,110 | T:30-31, 38-39 |
| Boutique (cuivre) | --boutique #C47A55 / #7A4A3A ; rgb 196,122,85 / 122,74,58 | T:30-31, 38-39 |
| FDJ (violet) | --fdj #A18BF2 / #6246C9 ; rgb 161,139,242 / 98,70,201 | T:30-31, 38-39 |
| Valeurs en dur ailleurs pour ces teintes | aucune dans T ; tout passe par `--c-rgb` | T:89-91 |
| Cadre de carte d'activité `.act, .colonne.act, .tuile.act` | border:1.5px solid rgba(var(--c-rgb), .85) ; fond var(--fond, var(--t-panel)) ; position:relative | T:93 |
| Icône d'activité `.ico` | color:rgb(var(--c-rgb)) | T:101-102 |
| Barre quart 1 `.act .q1` | background:rgb(var(--c-rgb)) | T:105 |
| Barre quart 2 `.act .q2` | background:rgba(var(--c-rgb), .45) | T:106 |
| Pastille d'activité `.pastille` | color:rgb(var(--c-rgb)) ; fond transparent ; border:1px solid rgba(var(--c-rgb), .5) | T:108-109 |
| Bouton « Détail › » | color:rgb(var(--c-rgb)) | T:211 |
| Survol tuile disponible active | border-color:rgb(var(--c-rgb)) | T:178 |
| Cartes sans `.act` / carte croisée | `.tuile.croisee{border-color:var(--t-line)}` | T:112 |
| Commentaire de charte | « une couleur par activité, réservée à l'identité ; jamais sur un niveau, un statut, une évolution ou une attente » ; « cadre plein de 1,5 px à 85 % ; ni liseré haut, ni halo, ni fond teinté » | T:86-92 |
| Q1 hors `.act` | `.q1{background:var(--t-cyan)}` ; `.q2{background:var(--t-bar2)}` | T:144-145 |
| Vert statut (--t-green) | #29C98A / #047857 : `.niveau.mesure` color + fond color-mix(… 13 %, transparent) ; point OB `.ob-puce[data-ton="vert"]` | T:82 ; OB:62 |
| Ambre statut (--t-amber) | #F5A12A / #B45309 : `.pill.ambre` (color, border-color, fond color-mix 12 %), `.niveau.hypothese` (color + border:1px dotted), `.arbitrage` color ; point OB ambre | T:71, 85, 124 ; OB:62 |
| Rouge statut | aucun jeton --t-red dans T ; aucune règle rouge dans T | grep T : 0 |
| Cyan (--t-cyan) | `.niveau.relation` (color + fond 13 %), `.enbref{border-color}`, `.eyebrow`, `.lien-cockpit`, focus-visible, `.q1` hors activité | T:57, 78, 83, 46-48, 144 |
| Gris (--t-mid / --t-raised) | `.niveau.vide-niveau` : color var(--t-mid), fond var(--t-raised), border:1px dashed var(--t-line) | T:84 |

## 3. Typographie
| Rôle | Famille / taille / graisse / interlettrage / casse | fichier:ligne |
|---|---|---|
| Base page | font-family:var(--t-sans) (IBM Plex Sans) sur html,body | T:43 |
| Surtitre d'en-tête (« NEXUS · Comprendre ») | `.nx-entete .nx-surtitre` : var(--t-sans) 11px, 600, letter-spacing .16em, uppercase, color var(--h-cyan) ; ::after trait 28px × 1px opacity .7 (écrase `.eyebrow` .12em/400 par spécificité) | EN:29-30 ; T:57, 261 |
| `.eyebrow` (aussi « En bref » T:293) | var(--t-sans) 11px, letter-spacing .12em, uppercase, color var(--t-cyan) | T:57 |
| Titre de page « Tempo » | `.nx-entete .nx-titre` : Manrope 500 (--h-police-titre), 52px, letter-spacing -0.035em, line-height 1.04, margin 8px 0 0 ; ≤640px : 38px | EN:31, 69 |
| `.title` (classe aussi posée sur le titre) | 26px, 600, margin-top 4px ; ≤767px : 22px (la règle EN plus spécifique fixe la taille) | T:58, 197 |
| Signature | `.nx-signature` var(--t-sans) 15px, line-height 1.5, color --h-texte, max-width 520px ; `span` color --h-mid | EN:32-33 |
| `.subtitle` | 14px, --t-mid (déclarée ; aucun élément `.subtitle` dans le HTML de T) | T:59 |
| Étiquette de champ en-tête (`.nx-etiq`) | var(--t-sans) 10px, 600, .14em, uppercase, --h-mid | EN:56 |
| Valeur de champ (`.nx-val`) | var(--t-sans) 14px, --h-texte | EN:57 |
| Période étudiée `.nx-periode` | IBM Plex Mono (var(--t-mono)) 12.5px, --h-mid | EN:59 |
| Titre bande fiabilité `.nx-fiab-titre` | var(--t-sans) 10px, 600, .14em, uppercase, margin 0 0 8px | EN:63 |
| Ligne de confiance `.confiance-ligne` | var(--t-sans) 12.5px ; `.cf-nom` 600 ; `.cf-niveau` --t-mid ; `.cf-texte` 12px --t-mid ; ≤640px `.cf-niveau` 11.5px, `.cf-texte` 11px | T:63-69 ; EN:83, 86 |
| Titre de section `.titre-section` | var(--t-sans) 11px, letter-spacing .1em, uppercase, --t-mid, margin 28px 0 12px, ::after filet 1px | T:75-76 |
| « En bref » texte | `.enbref p` 14.5px, line-height 1.6 | T:79 |
| Titre de carte indicateur `.indicateur h3` | 13.5px, 600, margin 0 | T:117 |
| Titre quarts `.quarts h3` | 13.5px, 600, margin 0 0 4px | T:139 |
| `.colonne h4` | 12.5px, 600, margin-bottom 8px | T:134 |
| Chiffre principal `.valeur .nb` | var(--t-sans) 30px, 600, color --t-text, line-height 1.15 | T:97 |
| Unité `.valeur .unite` | var(--t-sans) 12.5px, 400, --t-mid, margin-left 6px | T:98 |
| `.valeur` (texte d'état, avant chiffre) | var(--t-sans) 15px, --t-mid, line-height 1.4 ; `.colonne > .valeur` 13px | T:120-121 |
| Écart de quart `.ecart-quart .nb` | var(--t-sans) 26px, 600, --t-text ; `.unite` 12.5px --t-mid ; gap 8px, align baseline | T:206-208 |
| `.evol-court` (tendance) | 14px, 600, --t-text, margin 6px 0 0 | T:204 |
| `.constat` | 13px, --t-mid, margin 6px 0 0 | T:205 |
| `.total`, `.evol`, `.periode` | var(--t-sans) 12.5px, --t-mid, margin-top 6px ; `.evol` color --t-text, 500 | T:119, 122-123 |
| `.arbitrage` | 12px, line-height 1.5, color --t-amber, margin-top 8px | T:124 |
| `.couverture` | 12px, --t-mid | T:210 |
| Lien de détail `.detail-btn` | font:600 13px var(--t-sans), color rgb(var(--c-rgb)), min 44×44, padding 0 10px, border 0, radius 8px | T:211 |
| Badge `.niveau` | var(--t-sans) 10.5px, letter-spacing .05em, uppercase, 600, padding 3px 9px, radius 20px | T:81 |
| Pastille `.pastille` | var(--t-sans) 10.5px, 600, .04em, uppercase, padding 3px 9px 3px 6px, radius 20px, gap 5px | T:108 |
| `.pill` | var(--t-sans) 11.5px, padding 6px 12px, radius 20px, border 1px solid --t-line, fond --t-panel, color --t-mid | T:70 |
| `.tuile .prep` | 11px, 500, --t-mid, fond --t-raised, padding 3px 9px, radius 20px | T:170 |
| Tuile d'analyse `.tuile` | 13.5px, 500, line-height 1.4 ; `.t-sous` 12px, 400, --t-mid, line-height 1.4 | T:167-168 |
| Découverte | `.decouverte h3` 14px 600 margin 10px 0 6px ; `.texte` 13px line-height 1.55 --t-mid ; `.source` var(--t-sans) 12px --t-mid margin-top 10px ; `.preuves` 13px --t-mid opacity .7 | T:155-158 |
| Summary comparabilité | 13.5px, 600 | T:127 |
| Pied de bloc / lien inactif | `.pied-bloc p` 13px --t-mid ; `.lien-inactif` 13px --t-mid opacity .7 | T:147-148 |
| Pied de page | `footer .regle` 13.5px --t-text (b 600) ; `.sources` var(--t-sans) 11px --t-mid margin-top 8px | T:187-189 |
| Fiche latérale | `.fiche h2` font:600 18px var(--t-sans) ; `.fiche summary` font:600 13.5px var(--t-sans) ; `.fiche-fermer` 16px | T:216-217, 220 |
| Bouton « Mes objectifs » | `.btn-obj-titre` 13.5px, 600 ; `.ob-puce` 11.5px --t-mid ; ≤480px `.btn-obj-titre` 13px | OB:59-60 ; T:56 |
| Chevron liste `.tuile.disponible::after` | content "\203A", 22px, line-height 1, --t-mid, opacity .8 | T:173 |
| Flèche mobile `.fleche` | font-size 30px, line-height 1, color --t-cyan | T:197 |
| font-variant-numeric / tabular-nums | aucun dans T, EN, OB. Seule occurrence parmi les fichiers chargés : `.m-count{font-variant-numeric:tabular-nums}` (classe non utilisée par T) | MV:65 |
| Chiffres | formatés par `toLocaleString('fr-FR')` (fmtNb T:~478, fmtPct) ; pas de police mono pour les chiffres (seule `.nx-periode` est en Plex Mono) | T:477-479 |

## 4. Surfaces, bordures, rayons, ombres
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| Fond page | background:var(--t-bg) sur html,body | T:43 |
| `.carte` | fond --t-panel ; border:1px solid var(--t-line) ; radius 14px ; padding 18px | T:74 |
| `.act` (cartes d'activité) | border:1.5px solid rgba(var(--c-rgb), .85) ; fond var(--fond, var(--t-panel)) | T:93 |
| `.colonne` | fond --t-raised ; border:1px solid --t-line ; radius 12px ; padding 14px ; `.colonne.act` --fond:var(--t-raised) | T:133, 94 |
| `.tuile` | fond --t-panel ; border:1px solid --t-line ; radius 14px ; padding 16px | T:168 |
| `details.compar` | fond --t-panel ; border:1px solid --t-line ; radius 14px ; margin-top 14px | T:126 |
| `.enbref` | border-color:var(--t-cyan) ; margin-top:18px | T:78 |
| En-tête `.nx-entete` | border:1px solid var(--h-bord) ; radius 16px ; fond var(--h-lueur), var(--h-fond) ; padding 28px 28px 22px ; margin-top 12px ; overflow hidden | EN:26 |
| Grille d'en-tête | `::before` grille 32px × 32px, masque to left black 0% → transparent 72%, opacity .55 | EN:28 |
| Champ vitré `.nx-champ` | border 1px solid --h-bord ; fond --h-verre ; radius 12px ; padding 6px 14px ; min-height 44px ; backdrop-filter blur(6px) | EN:55 |
| Bande fiabilité | `.nx-fiab` margin-top 18px ; padding-top 14px ; border-top:1px solid --h-bord | EN:62 |
| `.pill` | radius 20px ; border 1px solid --t-line | T:70 |
| `.niveau` | radius 20px ; `.vide-niveau` border 1px dashed --t-line ; `.hypothese` border 1px dotted --t-amber | T:81-85 |
| `.pastille` | radius 20px ; border 1px solid rgba(var(--c-rgb), .5) | T:108-109 |
| Piste de barre `.barre-piste` | height 10px ; radius 6px ; fond --t-raised ; border 1px solid --t-line ; overflow hidden | T:142 |
| `.barre-remplie` | height 100% ; width 0 (écrit en JS en %) ; radius 6px | T:143 ; JS T:~663-690 |
| Barre de confiance `.cf-barre` | height 4px ; radius 2px ; fond --t-line ; `span` fond --t-mid, largeur = rempli × 10 % | T:67-68 ; T:1018 |
| `.lien-inactif` | border 1px solid --t-line ; radius 10px ; min-height 44px ; padding 0 16px | T:148 |
| `.detail-btn` | radius 8px | T:211 |
| `.fiche-fermer` | border 1px solid --t-line ; fond --t-raised ; radius 10px ; 44×44 min | T:217 |
| `.fiche` | fond --t-panel ; border-left 1px solid --t-line ; largeur 520px ; max-width 100% ; padding 20px 22px 28px ; ≤767px : border-top 1px, radius 18px 18px 0 0, max-height 85vh | T:214 ; 225 |
| `.fiche-fond` | position fixed ; inset 0 ; z-index 50 ; background rgba(0,0,0,.28) | T:213 |
| `.fiche-poignee` (≤767px) | 40px × 4px ; radius 2px ; fond --t-line | T:226 |
| `.fiche details` | border-top 1px solid --t-line ; padding 10px 0 | T:219 |
| `.titre-section::after` / footer | filet 1px --t-line ; `footer` border-top 1px solid --t-line ; margin-top 32px ; padding-top 18px | T:76, 186 |
| `.btn-objectifs` | radius 12px ; border 1px solid color-mix(in srgb, var(--t-cyan) 38%, var(--t-line)) ; fond color-mix(--t-panel 60 %, transparent) ; backdrop-filter blur(8px) ; box-shadow 0 1px 2px rgba(0,0,0,.12) | OB:53 |
| Ombres | Tuile survolée : 0 6px 14px rgba(0,0,0,.18) (T:177) ; bouton objectifs survol : 0 4px 12px rgba(0,0,0,.18), 0 0 0 3px color-mix(--t-cyan 14 %) (OB:55) ; --m-shadow défini (MV:25) non utilisé par T. Aucune ombre au repos sur `.carte`/`.tuile`. | |
| Bannière station (si site équipé) | `.header` padding 18px 20px 14px, min-height 150px (260px en vue bureau), image masquée par dégradé | BS:CSS_ENTETE (lignes 112-134 du fichier) |

## 5. Espacements
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| `.app` | max-width 1100px ; padding env(safe-area-inset-top) 16px 40px ; flex column | T:49 |
| Reset | *{margin:0; padding:0; box-sizing:border-box} | T:42 |
| `.carte` | padding 18px | T:74 |
| `.colonne` | padding 14px | T:133 |
| `.tuile` | padding 16px | T:168 |
| `.indicateurs` / `.colonnes3` / `.decouvertes` | grid 3 colonnes `repeat(3,1fr)`, gap 14px ; `.indicateurs` et `.colonnes3` align-items stretch | T:116, 136, 150 |
| `.analyses` | grid 3 colonnes, gap 12px | T:160 |
| `.colonnes4` | grid 4 colonnes, gap 12px | T:132 |
| `.titre-section` | margin 28px 0 12px ; gap 10px | T:75 |
| `.enbref` | margin-top 18px | T:78 |
| `.tete-act` | gap 10px ; margin 10px 0 12px ; dans `.indicateur` : margin 8px 0 8px | T:99, 118 |
| `.pastilles` | gap 6px ; margin-bottom 10px | T:107 |
| `.pills` | gap 8px ; margin-top 14px | T:60 |
| `.confiances` | margin-top 12px ; gap 8px ; max-width 460px ; dans l'en-tête gap 14px, 3 colonnes `repeat(3, minmax(0,1fr))` | T:61 ; EN:64 |
| `.pied-carte` | flex space-between ; gap 10px ; margin-top auto ; padding-top 14px | T:209 |
| `.pied-bloc` | margin-top 16px ; gap 10px 18px | T:146 |
| `.barre` | margin-top 12px ; `.barre-etiquette` margin-bottom 5px | T:140-141 |
| `.compar-corps` | padding 0 18px 18px ; summary padding 12px 18px, gap 10px | T:127, 131 |
| `.nx-champs` | gap 10px 14px ; margin-top 16px | EN:54 |
| `.nx-entete` | padding 28px 28px 22px ; ≤640px 20px 18px 16px | EN:26, 68 |
| `footer` | margin-top 32px ; padding-top 18px | T:186 |
| `.reserve` | padding 60px 20px ; text-align center | T:191 |
| Hauteur tactile minimale | 44px (`summary`, `.tuile`, `.detail-btn`, `.lien-inactif`, `.preuves`, `.fiche-fermer`, `.fleche`, `.nx-champ`, `.btn-objectifs`) | T:127, 148, 158, 168, 197, 211, 217 ; EN:55 ; OB:53 |
| `.lien-cockpit` | padding 10px 2px ; margin -10px 0 | T:46 |

## 6. Composants
Tous locaux à la page (CSS dans T:24-229), sauf mention.
| Composant | Classe(s) CSS | Lignes | Origine |
|---|---|---|---|
| En-tête premium (grand) | `.header.nx-entete.nx-entete--grand` ; `.nx-courbe`, `.nx-surtitre`, `.nx-titre`, `.nx-signature`, `.nx-champs/.nx-champ/.nx-etiq/.nx-val`, `.nx-periode`, `.nx-fiab` | HTML T:258-285 ; CSS EN:26-65 | module partagé (EN, animations MV:91-98) ; `.header` (T:51) et `.eyebrow/.title` locaux |
| Illustration courbe SVG | `.nx-courbe` : viewBox 0 0 420 130, 4 `.nx-fin`, 1 `.nx-trait.nx-trace`, `.nx-halo`, `.nx-point`, `.nx-pointille`, 2 `.nx-cible` | T:260-270 ; EN:45-51 | partagé |
| Bannière station | `.am-banniere` (insérée en afterbegin de #enTete si site équipé) | T:731-734 ; BS:100-134 | partagé |
| Bouton « Mes objectifs » | `.btn-objectifs` + `.ob-icone`, `.btn-obj-texte/-titre/-chev`, `.ob-puce`, `.ob-point` | OB:53-64 ; monté T:739 | partagé (OB), CSS injectée par JS |
| Pill de comparabilité | `.pill`, `.pill.ambre`, `#pillComparabilite` | T:70-72, 282, 1041-1049 | local |
| Ligne de confiance | `.confiance-ligne .cf-tete/.cf-nom/.cf-niveau/.cf-barre/.cf-texte` | T:63-69 ; JS T:1005-1023 | local (disposition mobile dans EN:78-86) |
| Carte « En bref » | `.carte.enbref` | T:78-79, 292-297 | local |
| Titre de section | `.titre-section` | T:75-76 | local |
| Carte indicateur (valeur) | `.carte.indicateur.act.a-*` : `.niveau`, `.tete-act` (`.ico` + h3), `.valeur` (`.nb` + `.unite`), `.evol-court`, `.constat`, `.detail-source[hidden]`, `.pied-carte` | CSS T:93-124, 204-210 ; HTML T:302-342 | local |
| Bouton détail | `.detail-btn` (data-detail, aria-haspopup="dialog") | T:211 ; T:312, 328, 345 | local |
| Fiche latérale (dialog) | `.fiche-fond`, `.fiche`, `.fiche-poignee`, `.fiche-fermer`, `.fiche details/summary` ; role="dialog" aria-modal | CSS T:212-228 ; HTML T:230-236 ; JS T:527-575 | local |
| Barre horizontale | `.barre`, `.barre-etiquette`, `.barre-piste`, `.barre-remplie.q1/.q2` | T:140-145, 106 | local |
| Carte quarts | `.carte.quarts` > `.colonnes3` > `.colonne.act.a-*` avec `.ecart-quart` | T:136-139, 206-208 ; HTML T:354-395 | local |
| Badges de niveau | `.niveau.mesure / .relation / .vide-niveau / .hypothese` | T:81-85 | local |
| Pastilles d'activité | `.pastilles` / `.pastille.a-*` (icône 14px + texte) | T:107-110 | local |
| Accordéon comparabilité | `details.compar`, `summary`, `.compar-corps`, `.colonnes4`, `.colonne` | T:126-134 ; HTML T:345-362 | local |
| Carte découverte | `.carte.decouverte` (`.vide` masquée), `.texte`, `.source`, `.preuves`, `details.compar-ecartes` (aucune règle CSS pour `.compar-ecartes`) | T:150-158 ; JS T:690-719 | local |
| Tuile d'analyse | `.tuile`, `.tuile.croisee`, `.tuile.act`, `.tuile.disponible`, `.picto-p`, `.pastilles`, flèche `.fleche` | T:160-185, 193-201 ; HTML T:441-449 | local |
| Pied de bloc / liens inactifs | `.pied-bloc`, `.lien-inactif[aria-disabled]` | T:146-148, 399-401 | local |
| Lien Cockpit | `.lien-cockpit` | T:46-48 ; T:452 | local |
| Message réservé | `.reserve` | T:191 | local |
| Onglets | aucun composant d'onglets dans T | grep | n/a |
| Menu ☰ / barre latérale / sélecteur de thème | injectés par nexus-desktop.js (`.nexus-sidebar`, `.menu-btn` masqué en bureau : DK:121-123) | DK:120+ | partagé (hors page) |

## 7. Pictogrammes
| Icône | Usage / taille | fichier:ligne |
|---|---|---|
| Symboles SVG inline `#i-piste`, `#i-boutique`, `#i-fdj` (viewBox 24, fill none, stroke currentColor, stroke-width 1.8, round/round) | définis dans sprite `<svg width=0 height=0>` | T:255-259 |
| `.ico` 22 × 22 px (svg 22 × 22) | en-têtes de carte indicateur et quarts, couleur rgb(var(--c-rgb)) | T:101-104 ; T:303, 316, 330, 356, 369, 382 |
| `.pastille svg` 14 × 14 px | pastilles des tuiles | T:110 ; T:441-447 |
| Images premium `.picto-p` 48 × 48 (width/height 48, sizes 48px, srcset -48/-96/-144 .webp, src .svg), margin-bottom 8px | tuiles d'analyse : tempo-comparaison-quarts, tempo-performance-pompistes, tempo-jours-forts-faibles, tempo-mois-favorables, tempo-vacances, tempo-comparaison-quarts (6e tuile « PisteBoutique ») ; chemin assets/icones/tempo/premium/ | T:164, 441-447 |
| Découvertes `.picto-p` 48 × 48, margin 4px 0 8px | `tempo-evolution-masquee` ou `tempo-decouverte` (premium/) | T:166 ; T:697-706, 1287 |
| `.picto-s` 24 × 24, vertical-align middle, margin-right 6px | assets/icones/tempo/simple/tempo-comparaison-historique.svg (fiche) ; tempo-fiabilite-donnees.svg (pill) | T:165 ; T:549, 1044 |
| Icône cible « Mes objectifs » | SVG inline 24 × 24 (cercles r 9, 5, 1.2, trait 1.8) ; chevron 18 × 18 (masqué ≤480px) | OB:15-16, 63 |
| Glyphes texte | « ◷ » (`.attente-g5::before`, `.attente-ico`), « ▾ » (summary::after), « › » (`.tuile.disponible::after` \203A, `.fleche`, bouton « Détail ›»), « ✕ » (fermer) | T:95, 113, 129, 173, 235 |
| NexusIcones (ids `mod-*`) | non appelé par la page (voir §0) | |

## 8. Animations et mouvement
| Élément | Valeur exacte | fichier:ligne |
|---|---|---|
| Apparition en-tête `.nx-in` | animation nx-entree var(--m-d-reveal)=300ms var(--m-ease-out) backwards ; delay var(--nx-d,0ms) ; from opacity 0 + translateY(6px) → opacity var(--nx-o,1) | MV:93, 95 |
| Délais `--nx-d` posés dans T | 50ms (surtitre), 100ms (titre), 200ms (signature, champ station, période, fiabilité), 300/400/500/600ms (courbes fines), 900ms (halo), 1400ms (point), 1500ms (pointillé), 1700ms (cibles) | T:261-281 (lignes 260-270 courbes) |
| Tracé de la courbe `.nx-trace` | stroke-dasharray 1 ; animation nx-trace var(--m-d-trace)=1600ms var(--m-ease-std) delay var(--m-d-micro)=180ms backwards ; pathLength=1 | MV:94, 96 ; T:266 |
| Chiffres (compteur) | AUCUN : les chiffres sont écrits en JS par `textContent`, sans animation ni `nexus-reveal.js` ; `.m-count` non utilisé | T:577-590 |
| Barres de quart | largeur écrite en JS `style.width` (%), aucune transition CSS sur `.barre-remplie` | T:143 ; JS T:~663-690 |
| Survol tuile disponible (souris seulement : `@media (hover: hover) and (pointer: fine)`) | transform:translateY(-3px) scale(1.015) ; box-shadow:0 6px 14px rgba(0,0,0,.18) ; border-color var(--t-cyan) (rgb(var(--c-rgb)) si `.act`) ; ::after opacity 1 et color --t-text | T:176-180 |
| Transition tuile | transition:transform .2s ease, box-shadow .2s ease, border-color .2s ease | T:172 |
| Appui tuile | `:active` transform:scale(.99) ; filter:brightness(.95) | T:175 |
| Survol/appui bouton objectifs | transition transform .2s ease, box-shadow .2s ease ; hover translateY(-2px) ; chevron translateX(3px), transition transform .2s ease | OB:53, 55, 57 |
| Cartes d'indicateur, quarts, `.detail-btn`, `.pill`, `.niveau` | aucune transition ni survol | T:74, 93, 211 |
| Flèche du résumé comparabilité | `summary::after` transition:transform .2s ; `[open]` rotate(180deg) | T:129-130 |
| Fiche : entrée desktop | animation ficheEntree .22s ease : from translateX(24px) opacity 0 → none opacity 1 | T:214, 222 |
| Fiche : entrée mobile (≤767px) | animation ficheMontee .22s ease : from translateY(24px) opacity 0 | T:223, 225 |
| Bannière photo | `img.am-fondu` transition opacity 800ms ease | BS:119-121 |
| Scroll rangée analyses | `rang.scrollBy({left: pas, behavior:'smooth'})` | T:1310 |
| Squelette (skeleton) | aucun (feuille non chargée) | |
| prefers-reduced-motion | T:181-184 (`.tuile.disponible{transition:none}`, hover/active transform:none) ; T:228 (`.fiche{animation:none}`) ; MV:97 (`.nx-in,.nx-trace{animation:none}`) ; OB:64 ; BS (`am-fondu` transition none) | |
| print | `.nx-in,.nx-trace{animation:none!important}` | MV:98 |

## 9. États chargement / vide / erreur / indisponible
| État | Classe / texte exact | fichier:ligne |
|---|---|---|
| Chargement (HTML initial) | Pas de squelette ni spinner. Textes par défaut : « Donnée en cours de branchement » (cartes, colonnes, découvertes, en bref, pillPeriode via `<span class="vide">`), « Tendance non déterminée », « Non qualifié », « Total : donnée en cours de branchement », « Période : donnée en cours de branchement », « Évolution : donnée en cours de branchement » (`.attente-g5`, préfixe ◷) | T:277, 296, 305-338, 349-352, 367-390, 407-432 |
| Barres vides | `.barre-remplie` width:0 ; valeur « : » ; `.ecart-quart .nb` « : » | T:143, 357-390 |
| Hauteurs réservées | aucune hauteur fixe sur les cartes ; `.indicateurs`/`.colonnes3` align-items:stretch + `.pied-carte` margin-top:auto ; `.app` min-height 100vh ; `.nx-entete--standard` min-height 148px (non utilisé par T) ; BS : `.header` min-height 150px / 260px | T:116, 136-138, 209 ; BS |
| Découvertes vides | `.decouverte.vide{display:none}` ; « Découvertes en préparation » (`.decouvertes-attente`, affiché quand aucune carte n'est remplie) | T:151-154, 404 |
| Donnée absente | const ABSENT = 'Donnée absente' ; « Total : donnée absente » ; « Période : donnée absente » | T:476 ; T:614 ; T:593 |
| Historique insuffisant | valeur « Historique insuffisant » ; total « Jours complets : N (minimum M) » ; ligne quart « Historique insuffisant » | T:619-620, 673 |
| Évolution | « Comparaison non disponible » (`data-arbitrage="G5"`) ; « Évolution : historique insuffisant (au moins … jours complets de chaque jour de la semaine, dans chaque période) » ; « Évolution : non calculable (moyenne de référence nulle) » | T:594-595 ; ligneEvolution |
| Niveau | « Fait mesuré » (badge masqué si ok), « Non qualifié », « Hypothèse » (colonne FDJ fixe), « Relation observée » | T:577-579, 663, 375, T:1220 |
| Marge boutique, états officiels | attente : « Résultat officiel non publié » / « Aucun résultat de marge n'est encore publié pour les trois derniers mois. » ; refuse : « Réservé aux managers et au gérant » / « La lecture du résultat officiel de la marge est réservée aux managers et au gérant. » ; indisponible : « Résultat officiel indisponible » / « Le résultat officiel de la marge n'a pas pu être lu. Aucun calcul de remplacement n'est affiché. » ; non_mesure : « Mois non mesuré » / « Des imports du mois se chevauchent : aucune marge n'est additionnée. » ou « Le mois ne contient aucune ligne de vente mesurable. » | T:880-885 |
| Arbitrages affichés (ambre) | « Marge quotidienne non disponible pour cette période » (+ « · produits d'appel inclus » via #horsAppel) ; « Commissions FDJ non renseignées » ; « Règle de comparabilité en cours de définition » ; « Marge par quart non disponible » ; « Rattachement des tirages au quart à confirmer » ; « Critères de fiabilité en cours de définition » | T:322, 336, 358-360, 380, 387, 408-432 |
| Confiance | « Niveau non calculable : la boutique n'a pas de données par jour » ; « Niveau non disponible : lecture impossible » ; « N / M jours avant niveau X » ; « N jours d'historique : niveau maximal atteint » | T:1011-1020 |
| Écran refusé | `.reserve` : « Cet écran est réservé aux managers. » | T:727 |
| Fuseau indéterminé | `.reserve` : « Le fuseau horaire de la station est indéterminé : la période étudiée ne peut pas être datée. » | T:743 |
| Bouton objectifs | puce « État indisponible » (ton gris) si lecture en erreur ; bouton absent sans droit | OB:22, 38, 40 |
| Erreurs de lecture | `console.error('Chargement …')` seulement, pas d'affichage dédié (sauf cas ci-dessus) | T:812-826 |
| Pied de page | « Sources : donnée en cours de branchement · lecture seule · calculé le : : » | T:456 |

## 10. Responsive
| Règle | Valeur exacte | fichier:ligne |
|---|---|---|
| Container queries | aucune (`@container` absent de T, EN, MV) | grep |
| `@media (max-width:480px)` | `.header .btn-objectifs{padding:6px 10px; gap:8px}` ; `.btn-obj-titre{font-size:13px}` ; OB : `.btn-obj-chev{display:none}` | T:56 ; OB:63 |
| `@media (max-width:767px)` (principal) | `.indicateurs, .colonnes3, .decouvertes, .colonnes4{grid-template-columns:1fr}` ; `.analyses{display:flex; overflow-x:auto; gap:10px; padding-bottom:6px}` ; `.tuile{flex:0 0 220px}` ; `.fleche` visible (44px, dégradé) ; `.title{font-size:22px}` | T:193-201 |
| `@media (max-width:767px)` (fiche) | `.fiche` en bas : top auto, left 0, width 100%, max-height 85vh, radius 18px 18px 0 0 ; poignée visible | T:224-227 |
| `@media (hover: hover) and (pointer: fine)` | survol tuile | T:176-180 |
| JS `matchMedia('(min-width: 768px)')` | ouvre la section « Calcul et sources » de la fiche en bureau | T:536 |
| `@media (min-width:641px)` | `.nx-entete--grand .nx-champs{max-width:56%}` | EN:58 |
| `@media (max-width:640px)` | titre 38px ; padding 20px 18px 16px ; courbe width 78%, opacity .3 ; champs flex ; confiances en 1 colonne (grille 64px 56px 1fr) | EN:67-86 |
| `@media (max-width:599px)` | bannière téléphone : object-position | BS:124 |
| `.app` | max-width 1100px ; en vue bureau `body.nexus-desktop > .app{max-width:none !important; flex:1}` | T:49 ; DK:123-126 |
| Grilles | indicateurs 3 col (gap 14) ; quarts 3 col ; découvertes 3 col ; analyses 3 col (gap 12) ; comparabilité 4 col (gap 12) ; toutes 1 col ≤767px | T:116, 132, 136, 150, 160 |

## 11. Surcharges Jour/Nuit propres à Tempo
| Sélecteur | Contenu | fichier:ligne |
|---|---|---|
| `:root[data-theme="jour"]` | redéfinit --t-bg, --t-panel, --t-raised, --t-line, --t-text, --t-mid, --t-cyan, --t-green, --t-amber, --t-bar2, --piste, --boutique, --fdj, --piste-rgb, --boutique-rgb, --fdj-rgb, --a-ico | T:35-41 |
| Autres `[data-theme="jour"]` dans le CSS de T | aucun | grep T |
| Bannière (si présente) | `:root[data-theme="jour"] .header>.am-banniere::after` (dégradés var(--panel), opacity .96) ; `:root[data-theme="jour"] .header>.menu-btn` | BS:132-134 |
| Barre latérale en bureau | nombreuses règles `[data-theme="jour"]` avec hex en dur (#FFFFFF, #D5DCE3, #0F172A, #475569, #E3E9EE, #0B7285, #EAF4F6, #CFE8EE) | DK:379-392 (et 247, 288-292) |
| Thème par TH | `<style id="nexus-theme-jour">` avec `color-scheme:light` ; `:root[data-theme="sombre"]{color-scheme:dark}` | TH:124-125 |

## 12. #hex et rgba en dur
| Valeur | Lieu | fichier:ligne |
|---|---|---|
| #07131E | meta theme-color | T:15 |
| Hex jetons Nuit (#07131E #0D202E #0F2433 #254354 #EDF1F5 #9AA8B6 #24D8E3 #29C98A #F5A12A #5B7A8E #22C7B8 #C47A55 #A18BF2) | définitions :root | T:28-30 |
| Hex jetons Jour (#F4F6F8 #FFFFFF #EEF2F5 #D5DCE3 #0F172A #475569 #0B7285 #047857 #B45309 #94A3B8 #0F766E #7A4A3A #6246C9) | définitions Jour | T:36-38 |
| rgba(0,0,0,.18) | ombre tuile survolée | T:177 |
| rgba(0,0,0,.28) | voile de la fiche | T:213 |
| rgba(0,0,0,.12) ; rgba(0,0,0,.18) | ombres du bouton objectifs | OB:53, 55 |
| #000 (repli dans var) | --m-shadow | MV:25 |
| rgba(var(--c-rgb), .85 / .45 / .5) | non en dur (jeton) | T:93, 106, 109 |
| Autre hex/rgba dans le corps de T (HTML, JS) | aucun (grep `#hex`/`rgba(` : seules les lignes ci-dessus) | grep T |
| Hex en dur dans EN | aucun (commentaire « Aucune couleur en dur ») | EN:4 |
| Hex JOUR/SOMBRE/JOUR_COMPLEMENT | TH:33-72 (valeurs injectées, voir §1) | |
| Hex/rgba nombreux | DK (barre latérale : #0d131a, #242e38, #EDF1F5, …) ; BS (rgba(var(--cyan-rgb,34,211,238),.3)) | DK:121+ ; BS:124 |
