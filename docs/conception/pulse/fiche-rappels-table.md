### Fiche : page Paramètres > Rappels sur la table `rappels` (décision du gérant du 13/12/2026, lot 3)

Aucun code avant la réponse de Guardian. Le gérant demande : la page passe sur la table `rappels` (création, liste, fait ou non fait), on retire sa copie du calendrier et le localStorage, et une importation unique, proposée à l'ouverture, reprend les rappels manuels déjà enregistrés sur l'appareil.

#### Ce que la page porte aujourd'hui (`NEXUS-Parametres-Rappels-v1.html`)
| Bloc | Stockage | Lecteurs hors de la page |
|---|---|---|
| Calendrier fournisseurs (22 dates de 2026, `CALENDRIER`, l. 190) et bandeau « prochaine passation » | codé en dur dans la page | aucun (Pulse ne le lit plus depuis PULSE-04) |
| Rappels manuels : `{titre, date, heure, frequence}`, fréquences `une_fois`, `journalier`, `hebdomadaire`, `mensuel`, `annuel` | `localStorage` `nexus_rappels_manuels` | aucun : Pulse, Brief et Cockpit lisent la table |
| Suivi des fournisseurs par échéance (OUI ou NON, commentaire) | `localStorage` `nexus_suivi_fournisseurs` | aucun |
| Rappel système « Import Decenium » | RPC `import_cadence_etat`, rien de stocké | Pulse |
| Jaugeage carburant (historique) | `localStorage` `nexus_jaugeage_historique` | aucun |

La table `rappels` existe (créée le 28/07/2026) : `site`, `texte`, `date_echeance` (facultative), `fait`, `fait_le`, `cree_par`. Droits : lecture pour le site ; création, modification, suppression pour `manager` et `gerant` du même site. Elle est déjà écrite par le Cockpit (création, « fait ») et le Brief (« fait »), lue par Pulse, le Brief, le Cockpit et le Journal. Les dates futures du calendrier fournisseurs y sont versées par `docs/deploiement/pulse-rappels-fournisseurs-futurs.sql` (PULSE-04 c), à exécuter par Guardian.

#### Le point dur : la table ne sait ni répéter ni dater à l'heure
Les rappels manuels de la page ont une **fréquence** et une **heure** ; la table n'a ni l'une ni l'autre, et son « fait » porte sur la ligne entière (un rappel récurrent coché serait terminé pour toujours). Trois options :
- **A (proposée)** : la table porte des rappels **ponctuels** (texte, date d'échéance, fait). La page ne propose plus ni fréquence ni heure (aucun lecteur ne les utilise : Pulse trie par date d'échéance). Pour les rappels récurrents déjà enregistrés, l'importation propose **la prochaine occurrence** comme rappel ponctuel, et le dit à l'écran.
- B : migration ajoutant `frequence` et `heure`, plus une logique de « fait par occurrence » : lourd, et tous les lecteurs seraient à revoir.
- C : insérer N occurrences futures d'un rappel récurrent : bruit dans Pulse, durée arbitraire.

#### Ce qui change avec l'option A
- **Création** : texte, date d'échéance (facultative), `INSERT` dans `rappels` (site et `cree_par` de la personne connectée) ; réservée aux `manager` et `gerant` (la RLS le garantit, l'écran masque le formulaire pour les autres).
- **Liste** : rappels du site, non faits d'abord, triés par date ; une case « fait » (`fait = true`, `fait_le = now()`) et la possibilité de la décocher ; les rappels en retard sont signalés. La suppression reste possible. Le rappel système Decenium reste affiché, non supprimable.
- **Calendrier fournisseurs** : la copie codée en dur est retirée ; le bandeau « prochaine passation » et la liste lisent les rappels « Passation de commande fournisseurs » de la table (non faits, à venir). **Condition** : le script des dates futures doit avoir été exécuté (sur Test puis en Production) avant la fusion ; sinon la page n'afficherait aucune passation. Les dates passées de 2026 ne seront plus listées (elles n'ont plus d'usage).
- **localStorage** : `nexus_rappels_manuels` n'est plus lu ni écrit par la page, sauf par l'importation.
- **Importation unique** : à l'ouverture, si l'appareil porte des rappels manuels et que l'importation n'a pas été faite (drapeau local `nexus_rappels_importes_v1`), un bandeau propose « N rappels enregistrés sur cet appareil : les ajouter à NEXUS ? » avec « Importer » et « Ignorer ». Importer : fonction pure qui calcule ce qui est à créer (une_fois : sa date si elle n'est pas passée ; récurrent : prochaine occurrence à partir d'aujourd'hui), **sans doublon** (même site, même texte, même date que l'existant), insère, puis seulement si tout a réussi vide la clé locale et pose le drapeau. Échec : rien n'est effacé, le bandeau reste. « Ignorer » pose le drapeau sans rien effacer. Réservé aux `manager` et `gerant` (seuls autorisés à écrire).

#### Hors périmètre (à confirmer)
Le **suivi des fournisseurs** (OUI ou NON par échéance) et l'**historique de jaugeage** restent en `localStorage` : aucune table ne les accueille, les passer sur le serveur demande une migration. Je ne les touche pas, sauf demande : le suivi dépendait de la date de la prochaine passation, il lira désormais celle de la table.

#### Questions pour Guardian
1. **Option A** (rappels ponctuels, plus de fréquence ni d'heure) : acceptée ? Sinon B, avec une fiche de migration.
2. Le script des dates futures (`pulse-rappels-fournisseurs-futurs.sql`) a-t-il été exécuté en Production ? La fusion du lot 3 en dépend.
3. Suivi des fournisseurs et jaugeage : laissés en localStorage ?

#### Épreuves prévues
Fonction pure d'importation (prochaine occurrence par fréquence, dates passées, doublons, rappel vide) ; la page n'écrit ni ne lit plus `nexus_rappels_manuels` hors importation ; plus de `CALENDRIER` codé en dur ; création, « fait », décochage et suppression passent par `rappels` (et par aucune autre table) ; formulaire masqué hors `manager` et `gerant` ; échec d'insertion : clé locale intacte ; mutants (localStorage relu, importation sans dédoublonnage, clé effacée avant succès, calendrier recodé en dur).

#### Risques
La page change de comportement : plus de fréquence ni d'heure (annoncé à l'écran). L'importation est à usage unique par appareil ; un appareil jamais rouvert garde ses rappels locaux sans effet.
