# Fiche : droits de validation d'un écart de caisse

Request-45, partie A. Décision du gérant 7738290087, D4 de la fiche 1 et étape 1 de D3 (fiche 2).

**Document seul.** Aucun code applicatif, aucune migration, aucune lecture de Production. Les comptes de Production viennent tous de Guardian (lecture seule, comptes seulement). Je ne les ai pas relus. Le dépôt est public : aucun nom, aucun montant.

### Ce que change cette version (request-48, arbitrage du gérant 7739892748)

Consigne **Test seulement** : aucun GO Production, aucune migration Production.

- **Tranché** : Q1 déclencheur ; Q2/C1 le gérant, sinon « à examiner » ; Q3/C2 R3 vaut aussi pour le gérant ; Q4/C3 le créateur valide seulement s'il est manager ou gérant **du site** ; Q5/C5 l'auteur de l'audit est autorisé ; C10 FDJ : lot séparé, même principe. Voir §5 et §9.
- **Exigence 1** : l'habilitation se vérifie côté base au moment de la validation, et la signature vient de `auth.uid()`, jamais d'une valeur transmise. Le déclencheur refuse une signature différente et écrase celle qui n'a pas été transmise. §2 (R4, R6), §3.3 (projet SQL corrigé), §7.2 (V6, V11 à V15).
- **Exigence 4** : restaurer une ancienne version fait perdre leur effet aux validations précédentes ; elles restent consultables. Nouveau §6 bis : où l'historique est conservé, et ses limites. Aucune table ni colonne nouvelle n'est proposée.
- **Faille corrigée dans le projet SQL** : la version précédente ne contrôlait `valide_par_<c>` que si cette colonne changeait. Un `update` qui renouvelait `valide_le_<c>` sans transmettre `valide_par_<c>` gardait la signature d'une autre personne. Le projet corrigé l'écrase par `auth.uid()` (V11).

---

## 0. Le principe

Le gérant distingue cinq gestes. Ils ne se remplacent pas.

| Geste | Qui | Ce que le geste ne fait pas |
|---|---|---|
| **Constatation** | l'audit Verify (le compteur) | il ne dit pas qui est responsable |
| **Justification** | l'employé du quart, le manager | elle n'est pas une certification |
| **Validation** | un manager ou un gérant habilité, **qui n'a pas travaillé sur le quart** | elle n'est jamais un recouvrement financier |
| **Résolution** | la validation des deux côtés, ou le motif « Justifié », selon la fiche 1 | elle ne supprime pas l'historique |
| **Régularisation** | un versement (`ecarts_versements_regularisation`) | elle ne vaut pas validation |

Cette fiche ne traite que de la **validation** : qui a le droit de la poser, et où ce droit doit être tenu.

---

## 1. Ce qui existe aujourd'hui

### 1.1 La base

Relu dans les migrations du dépôt, pas dans la base.

- **Lecture** (`select_audits_caisse`, `20260728140338`, redéfinie par `20260914210000`) : même site, ou le créateur sur un site qui l'autorise.
- **Écriture** (`ecriture_manager_meme_site`, INSERT, et `modification_manager_meme_site`, UPDATE) : `current_employee_role()` dans (`manager`, `gerant`) **et** même site. L'UPDATE n'a pas de `WITH CHECK` explicite ; Postgres reprend alors l'expression `USING`.
- `current_employee_role()` lit `employees.role` pour `employees.id = auth.uid()`. Les rôles possibles sont `caissier`, `pompiste`, `renfort`, `vacataire`, `manager`, `gerant` (`employees_role_check`).
- **Déclencheurs** d'`audits_caisse` : revalidation (`20261008150000`), factures différées (`20261008140000`), régularisations. Aucun ne lit `valide_par` ni `valide_par_<c>`. Aucune fonction `security definer` du dépôt n'écrit les colonnes de validation.

**Ce que la RLS tient** : un compte caissier, pompiste, renfort ou vacataire ne peut ni lire ni écrire un audit.

**Ce qu'elle ne tient pas** :

1. Un manager du site peut valider **le quart où il a lui-même travaillé**.
2. Il peut écrire **n'importe quel identifiant** dans `valide_par_<c>` : la base ne vérifie pas que c'est lui.
3. La politique porte sur la ligne entière : un manager qui peut corriger un compte peut aussi poser, retirer ou réécrire une validation.

### 1.2 Verify

- `renderBlocValidationCaisse` (`NEXUS-Verify-v1.html:3804`) affiche « Valider », « Valider de nouveau » et « Corriger la validation » (`.btn-valider-audit`, `:3822`, `:3831`, `:3839`) **sans regarder le rôle** ni la présence sur le quart.
- `brancherValidationAudits` (`:3921`) écrit directement : `from('audits_caisse').update(patch)` (`:4009`). Le patch pose `valide_par_<c> = EMPLOYEE_ID` (`:3980`), et `valide_par` global quand l'autre côté est validé ou absent (`:3994`). `EMPLOYEE_ID` vaut `employee.id` (`:1232`), c'est-à-dire `auth.uid()`.
- La **restauration d'une version** (`restaurerVersion`, `:1387`, puis `:1403`) réapplique un ancien instantané **tel quel**, validations comprises (`construirePatchRestauration`, `nexus-verify-moteur.js:225`). Elle peut donc remettre une validation signée par une autre personne. Voir le conflit C7.
- La présence sur le quart s'affiche depuis `employes_piste`, `employes_boutique` et `employes_renfort`.
- Verify est une page de consultation pour l'employé (`NEXUS_PAGES_CONSULTATION`, `nexus-auth.js`) ; il y voit le bouton, mais sa tentative échoue sur la RLS.

### 1.3 Ce que la validation déclenche ailleurs

- `_ecarts_regul_origine` (`20261008150000`) dit qu'un côté est **clos** quand `valide_le_<c>` est posé et sans revalidation. La clôture ouvre la régularisation.
- La fiche 1 (request-41) fait sortir un écart validé de `v_caisse_ecart_a_traiter`, donc du Cockpit, du Brief et de l'Accueil.

Une validation mal placée a donc deux effets : un écart disparaît des écrans, et une régularisation devient possible.

### 1.4 Comptes de Guardian (Production, lecture seule, 7738290087)

| Mesure | Compte |
|---|---|
| Audits validés | 35 |
| Validations au total (globales et par côté) | 105 |
| Validateurs de rôle `manager` | 105 / 105 (certains portent aussi le drapeau créateur) |
| Validateurs de rôle inconnu ou employé | 0 |
| Validateurs gérant | 0 |
| Validations par l'**auteur** de l'audit (`employee_id`) | 89 / 105 |
| Validations par une personne **présente sur le quart** | 0 |
| Critiques validés | 7, dont 0 auto-validé |
| Règle serveur contre l'auto-validation | aucune |
| Garde de rôle dans l'interface de Verify | aucune |

**Lecture.** Aucune validation existante ne violerait la règle proposée. Le risque n'est pas dans le passé, il est dans ce que la base laisse faire.

---

## 2. La règle proposée

**R1.** Seul un compte de rôle `manager` ou `gerant`, **du site de l'audit**, peut poser, renouveler ou retirer une validation.

**R2.** Un employé (caissier, pompiste, renfort, vacataire) déclare, explique et justifie. Il ne certifie jamais. Ses chemins restent le motif « Justifié » et la saisie d'explication ; ils ne touchent pas aux colonnes de validation.

**R3.** Un manager ou un gérant **présent sur le quart** ne valide pas l'écart de ce quart. « Présent » veut dire : son identifiant figure dans `employes_piste`, `employes_boutique` **ou** `employes_renfort` de **la ligne**. La présence se lit dans la ligne, pas dans `shifts.role` (le rôle du jour n'est pas contrôlé en base). La règle vaut pour les deux côtés : un manager présent en boutique ne valide pas non plus la piste du même quart.

**R4 (Exigence 1).** La signature est celle de la personne connectée, **lue par la base**, jamais reçue du client. Chaque fois qu'une validation est posée ou renouvelée (`valide_le_<c>` ou `valide_le` posé, ou changé vers une valeur non nulle) :
- si le client a transmis une signature (`valide_par_<c>` ou `valide_par` différent de l'ancienne valeur) et qu'elle n'est pas `auth.uid()`, l'écriture est **refusée** (`VALIDATION_SIGNATURE_AUTRUI`) ;
- sinon la base **écrase** `valide_par_<c>` (ou `valide_par`) par `auth.uid()`. Une ancienne signature restée dans la ligne ne survit donc jamais à un renouvellement.

Changer une signature sans poser de validation (`valide_par_<c>` modifié, `valide_le_<c>` inchangé et non nul) est refusé (`VALIDATION_SIGNATURE_SANS_VALIDATION`) : ce serait attribuer après coup une validation à une autre personne, ou à soi.

Le refus est préféré à l'écrasement quand une valeur différente est transmise : un écrasement silencieux masquerait un écran ou un script qui signe au nom d'un autre.

**R5.** Les écritures de maintenance (migrations, `service_role`, `postgres`), où `auth.uid()` est nul, passent. Elles sont tracées par la migration elle-même.

**R6.** Retirer une validation (remettre `valide_le_<c>` ou `valide_le` à nul) suit R1 et R3. La base remet alors la signature correspondante à nul : une signature sans validation n'a pas de sens. L'ancienne signature reste dans l'historique (§6 bis).

**Ce que la règle ne fait pas** : elle ne touche ni aux seuils, ni aux qualifications, ni à la revalidation, ni à la régularisation, ni aux écarts FDJ (`fdj_cash_controls`, qui ont leur propre chemin de validation).

---

## 3. Où la tenir

### 3.1 Option retenue : un déclencheur

Un déclencheur `before insert or update` sur `audits_caisse`, `trg_audits_caisse_droits_validation`, qui ne s'active **que si une colonne de validation change**. Il ne refait pas la RLS ; il l'ajoute.

- Il ne change aucun chemin d'écriture : Verify continue d'écrire par `update`. Aucun écran n'a besoin d'une RPC.
- Il couvre **toutes** les écritures, y compris la console et la restauration.
- Il est petit et ne lit que la ligne et `employees`.

### 3.2 Option écartée pour l'instant : une RPC

Une RPC `valider_ecart_caisse(audit_id, cote, ecart_valide, cause, commentaire)` avec, en face, le retrait du droit UPDATE **par colonne** sur les colonnes de validation pour `authenticated`. C'est plus strict : un seul chemin. Mais cela oblige à réécrire `brancherValidationAudits` et la restauration, et à revoir les privilèges par colonne (`excluded.*` exige SELECT, l'`upsert` de `:3449` vise toute la ligne). C'est un lot plus gros, à garder si le gérant veut aussi tracer chaque validation dans un journal à part.

### 3.3 Projet de migration

> **PROJET, NON EXÉCUTÉ.** Ni sur Test, ni en Production. Il ne doit pas être copié dans `supabase/migrations/` avant que le gérant ait tranché les conflits de §5. Nom proposé : `supabase/migrations/<horodatage>_audits_caisse_droits_validation.sql`.

```sql
-- PROJET, NON EXÉCUTÉ — docs/conception/cockpit/refonte-ux/fiche-droits-validation-caisse.md
-- Droits de validation d'un écart de caisse (gérant 7738290087, D4).
-- Ajoute une garde serveur ; n'écrit aucune ligne ; ne touche pas à la RLS.

create or replace function public.audits_caisse_droits_validation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_role    text;
  v_site    text;
  v_presents text[];
  v_change  boolean;
  v_pose    boolean;
  v_transmis boolean;
begin
  -- R5 : maintenance (migration, service_role) : pas d'utilisateur connecté.
  if v_uid is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_change := new.valide_le is not null or new.valide_par is not null
             or new.valide_le_piste is not null or new.valide_par_piste is not null
             or new.valide_le_boutique is not null or new.valide_par_boutique is not null;
  else
    v_change := new.valide_le         is distinct from old.valide_le
             or new.valide_par        is distinct from old.valide_par
             or new.valide_le_piste   is distinct from old.valide_le_piste
             or new.valide_par_piste  is distinct from old.valide_par_piste
             or new.valide_le_boutique  is distinct from old.valide_le_boutique
             or new.valide_par_boutique is distinct from old.valide_par_boutique;
  end if;

  if not v_change then
    return new;
  end if;

  select e.role, e.site_id into v_role, v_site
    from public.employees e where e.id = v_uid;

  -- R1 : manager ou gérant, du site de l'audit.
  if v_role is null or v_role not in ('manager', 'gerant') or v_site is distinct from new.site then
    raise exception 'VALIDATION_ROLE_REFUSE'
      using errcode = 'insufficient_privilege',
            hint = 'Seul un manager ou un gérant du site valide un écart de caisse.';
  end if;

  -- R3 : présent sur le quart (piste, boutique ou renfort de la ligne).
  select coalesce(array_agg(x), '{}') into v_presents
    from (
      select jsonb_array_elements_text(coalesce(new.employes_piste,   '[]'::jsonb))
      union all
      select jsonb_array_elements_text(coalesce(new.employes_boutique, '[]'::jsonb))
      union all
      select jsonb_array_elements_text(coalesce(new.employes_renfort,  '[]'::jsonb))
    ) t(x);
  if v_uid::text = any(v_presents) then
    raise exception 'VALIDATION_QUART_TRAVAILLE'
      using errcode = 'insufficient_privilege',
            hint = 'Une personne présente sur le quart ne valide pas son propre écart.';
  end if;

  -- R4 (Exigence 1) : la signature vient de auth.uid(), jamais du client.
  -- Même traitement pour les trois paires (piste, boutique, globale).
  -- Écrit en clair, paire par paire, pour que l'épreuve de dépôt (§7.3)
  -- puisse lire chaque branche.

  -- Piste.
  v_pose := new.valide_le_piste is not null
        and (tg_op = 'INSERT' or new.valide_le_piste is distinct from old.valide_le_piste);
  v_transmis := new.valide_par_piste is not null
        and (tg_op = 'INSERT' or new.valide_par_piste is distinct from old.valide_par_piste);
  if v_pose then
    if v_transmis and new.valide_par_piste <> v_uid then
      raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
    end if;
    new.valide_par_piste := v_uid;                       -- écrase toute signature restée
  elsif new.valide_le_piste is null then
    new.valide_par_piste := null;                        -- R6 : retrait
  elsif v_transmis or (tg_op = 'UPDATE' and new.valide_par_piste is null
                       and old.valide_par_piste is not null) then
    raise exception 'VALIDATION_SIGNATURE_SANS_VALIDATION' using errcode = 'insufficient_privilege';
  end if;

  -- Boutique.
  v_pose := new.valide_le_boutique is not null
        and (tg_op = 'INSERT' or new.valide_le_boutique is distinct from old.valide_le_boutique);
  v_transmis := new.valide_par_boutique is not null
        and (tg_op = 'INSERT' or new.valide_par_boutique is distinct from old.valide_par_boutique);
  if v_pose then
    if v_transmis and new.valide_par_boutique <> v_uid then
      raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
    end if;
    new.valide_par_boutique := v_uid;
  elsif new.valide_le_boutique is null then
    new.valide_par_boutique := null;
  elsif v_transmis or (tg_op = 'UPDATE' and new.valide_par_boutique is null
                       and old.valide_par_boutique is not null) then
    raise exception 'VALIDATION_SIGNATURE_SANS_VALIDATION' using errcode = 'insufficient_privilege';
  end if;

  -- Globale (colonnes atomiques, posées par Verify quand les deux côtés sont validés).
  v_pose := new.valide_le is not null
        and (tg_op = 'INSERT' or new.valide_le is distinct from old.valide_le);
  v_transmis := new.valide_par is not null
        and (tg_op = 'INSERT' or new.valide_par is distinct from old.valide_par);
  if v_pose then
    if v_transmis and new.valide_par <> v_uid then
      raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
    end if;
    new.valide_par := v_uid;
  elsif new.valide_le is null then
    new.valide_par := null;
  elsif v_transmis or (tg_op = 'UPDATE' and new.valide_par is null
                       and old.valide_par is not null) then
    raise exception 'VALIDATION_SIGNATURE_SANS_VALIDATION' using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

revoke all on function public.audits_caisse_droits_validation() from public;
revoke all on function public.audits_caisse_droits_validation() from anon;
revoke all on function public.audits_caisse_droits_validation() from authenticated;

create trigger trg_audits_caisse_droits_validation
before insert or update on public.audits_caisse
for each row execute function public.audits_caisse_droits_validation();

comment on function public.audits_caisse_droits_validation() is
  'Gérant 7738290087 D4 : seul un manager ou un gérant du site, absent du quart '
  '(employes_piste, employes_boutique, employes_renfort), pose ou retire une validation, '
  'et la signature est lue par la base (auth.uid()) : signature transmise différente refusée, '
  'signature restée écrasée, signature retirée avec la validation. auth.uid() nul (maintenance) : laissé passer.';
```

**Notes sur le projet.**

- L'ordre des déclencheurs `before` est alphabétique. `trg_audits_caisse_droits_validation` passe avant `trg_audits_caisse_revalidation`. Il modifie `new`, mais **seulement les colonnes `valide_par*`**. Le déclencheur de revalidation ne lit que `valide_le_<c>` et les écarts (`20261008150000`, lignes 58 à 80, relu dans le dépôt) : l'ordre ne change donc rien au calcul de la revalidation.
- **Les six validations sans signature** (comptes de Guardian, §6) : une écriture qui ne touche aucune colonne de validation sort au premier test (`v_change` faux). Le déclencheur ne leur attribue donc jamais une signature après coup. Si quelqu'un renouvelle l'une d'elles, la signature posée est la sienne, à la date de son geste : c'est une nouvelle validation, pas une régularisation de l'ancienne.
- Un renouvellement sans signature transmise est accepté et signé par la base : c'est le cas où Verify, un jour, n'enverrait plus `valide_par_<c>`. Aujourd'hui Verify envoie toujours `EMPLOYEE_ID` (`NEXUS-Verify-v1.html:3980`, `:3994`), qui vaut `auth.uid()` pour un compte connecté.
- `raise exception` dans un déclencheur annule bien l'écriture : c'est l'instruction SQL qui échoue, pas un script psql. (Le piège de `ON_ERROR_STOP` ne concerne que les scripts d'épreuve, §7.)
- Le déclencheur lit `employees` en `security definer`, comme `current_employee_role()`. Il ne s'appuie pas sur la RLS d'`employees`.
- **Pas de `revoke` ni de `grant`** sur la table : la RLS reste celle d'aujourd'hui.
- Avant toute application, la migration rougira les épreuves de manifeste et d'empreinte des migrations. C'est attendu pour tout lot de migrations.

---

## 4. La garde d'interface de Verify

Le serveur tient la règle. L'écran ne fait que l'annoncer, pour qu'on ne découvre pas le refus après avoir rempli le formulaire.

| Situation | Ce que Verify affiche à la place du bouton |
|---|---|
| Rôle autre que `manager` ou `gerant` | aucun bouton ; le bloc de validation reste en lecture : « Validation par un manager ou le gérant. » |
| Manager ou gérant présent sur le quart (piste, boutique ou renfort) | bouton absent ; « Vous avez travaillé sur ce quart : la validation revient à un autre manager ou au gérant. » |
| Manager ou gérant d'un autre site | aucun bouton (cas déjà impossible par la RLS de lecture) |
| Habilité | les boutons d'aujourd'hui, inchangés |

- La condition se calcule par une **fonction pure** dans `nexus-verify-moteur.js` (par exemple `peutValiderEcart(employe, audit)`), éprouvée sans DOM, et appelée par `renderBlocValidationCaisse`. Elle reprend R1 et R3, rien de plus.
- Si le serveur refuse quand même (`VALIDATION_ROLE_REFUSE`, `VALIDATION_QUART_TRAVAILLE`, `VALIDATION_SIGNATURE_AUTRUI`, `VALIDATION_SIGNATURE_SANS_VALIDATION`), le message d'erreur nomme la règle et non « erreur inconnue ». Aujourd'hui le refus de RLS d'un UPDATE est **muet** (0 ligne, pas d'erreur) : l'écran doit relire la ligne après écriture et dire « non enregistrée » si `valide_le_<c>` n'a pas bougé.
- La restauration (`restaurerVersion`) annonce, avant d'écrire, que les validations de la version restaurée ne seront pas reprises et qu'une nouvelle validation sera nécessaire. Voir C7 et §6 bis.
- Aucune autre page n'écrit les colonnes de validation : le Cockpit et le Brief n'écrivent que `commentaire` et `commentaire_le` (`NEXUS-Cockpit-v2.html:2015`, `NEXUS-Brief-v1.html:2390`). Ce motif « Justifié » n'est pas une validation et n'est pas touché par cette fiche. **Point à arbitrer Q8.**

---

## 5. Conflits avec les délégations existantes (à trancher AVANT réalisation)

Chaque conflit est une question au gérant. Aucune réponse n'est présumée dans le projet SQL, sauf mention.

| # | Conflit | Ce qui existe | Question | Proposition |
|---|---|---|---|---|
| C1 | **Aucun validateur éligible** | un site où un seul manager travaille tous les quarts : R3 lui interdit tout | qui valide alors ? | le gérant, toujours éligible s'il n'est pas sur le quart ; sinon l'écart reste « à examiner » |
| C2 | **Le gérant est-il soumis à R3 ?** | le gérant n'a validé aucun audit en Production (0 / 105) | s'il a travaillé sur le quart, valide-t-il quand même ? | **oui, R3 s'applique aussi** : la règle porte sur le geste, pas sur le titre. À défaut, C1 n'a pas de fin |
| C3 | **Créateur** | `est_createur`, `acces_createur_autorise` ; certains validateurs de Production portent le drapeau | le créateur valide-t-il en tant que tel ? | non : il valide seulement s'il est `manager` ou `gerant` **du site**. Le drapeau donne la lecture, pas la certification. Le projet SQL suit cette proposition |
| C4 | **Habilitation par table** (Objectifs, `objectif_habilitation`, `20261127160000`) | dans ce module, « le rôle ne compte pas » : le droit vient d'une table nominative | faut-il le même modèle pour la caisse (une table des validateurs habilités) ? | non pour ce lot : le rôle suffit et reste cohérent avec la RLS. Une table pourra venir si le gérant veut nommer des validateurs |
| C5 | **L'auteur de l'audit** | 89 / 105 validations sont faites par la personne qui a saisi l'audit, sans avoir travaillé le quart | l'auteur du comptage peut-il valider ? | **oui** : R3 vise le travail sur le quart, pas le comptage. Le gérant peut l'interdire ; ce serait R3 bis, et 89 validations seraient alors hors règle |
| C6 | **Renfort sur un quart voisin** | Verify lit les `employes_renfort` des autres quarts du même jour (`:1540-1544`) | un renfort déclaré sur le quart voisin rend-il « présent » ? | non : seule la ligne de l'audit compte. Un renfort qui a touché la caisse doit figurer dans `employes_renfort` de **ce** quart |
| C7 | **Restauration d'une version** | `restaurerVersion` réécrit `valide_par_<c>` d'un ancien instantané | une restauration peut-elle remettre la signature d'une autre personne ? | avec R4, **non** : elle échouera. Deux sorties : (a) la restauration retire les validations et demande une nouvelle validation ; (b) la restauration est exemptée si elle remet exactement l'ancienne valeur. **(a)**, plus sûre |
| C8 | **Motif « Justifié »** du Cockpit et du Brief | un manager écrit `commentaire`, l'écart sort de la vue | est-ce une validation au sens de D4 ? | à trancher dans la fiche 1 : le gérant distingue justification et validation. Si le motif « résout », R3 doit s'y appliquer aussi |
| C9 | **Correction d'un compte par un manager présent** | la RLS laisse un manager présent corriger les montants de son quart ; la revalidation suit | doit-on aussi l'en empêcher ? | hors D4. La correction déclenche une revalidation par un autre ; c'est déjà une garde |
| C10 | **FDJ** | `fdj_cash_controls` a sa propre validation (`valide_le`, `valide_par`) | la même règle vaut-elle pour la caisse FDJ ? | hors lot. À ouvrir à part, même principe |
| C11 | **Rôle du jour** | `shifts.role` n'est pas contrôlé en base (dette connue) | doit-on lire la présence dans `shifts` plutôt que dans l'audit ? | non : l'audit est la source de la présence, elle est saisie à la clôture |
| C12 | **Validations rétroactives** | la migration `20260803152742` a posé des `valide_le` sans `valide_par` | que deviennent-elles ? | rien d'automatique, voir §6 |

**Décisions du gérant (7739892748, Test seulement).**

| # | Décision |
|---|---|
| C1 | **Le gérant** valide quand aucun manager n'est éligible ; s'il ne l'est pas non plus, l'écart reste **« à examiner »**. Aucun repli automatique. |
| C2 | **R3 vaut aussi pour le gérant.** Le projet SQL ne fait aucune exception de rôle à R3. |
| C3 | Le créateur valide **seulement s'il est `manager` ou `gerant` du site**. Le projet SQL ne lit ni `est_createur` ni `acces_createur_autorise`. |
| C5 | **L'auteur de l'audit est autorisé.** Pas de R3 bis ; les 89 validations de ce type (compte de Guardian) restent dans la règle. |
| C7 | Sortie **(a)** : la restauration retire les validations ; elles restent consultables. Exigence 4, §6 bis. |
| C10 | **FDJ : lot séparé, même principe** (habilitation vérifiée en base, signature lue par la base, présence sur le quart). Aucun texte de cette fiche ne s'applique à `fdj_cash_controls`. |

C4, C6, C8, C9, C11 et C12 n'ont pas reçu de décision nouvelle : les propositions restent celles du tableau. C8 reste renvoyé à la fiche 1 (Q8).

---

## 6. Les validations existantes

**Aucune invalidation automatique.** Le déclencheur ne s'active que sur un changement ; il ne relit jamais le passé.

- Selon Guardian, **0** validation de Production n'a été faite par une personne présente sur le quart, **0** par un rôle autre que `manager`. Aucune ne viole R1 ou R3.
- R4 (signature) ne se vérifie pas après coup : on ne sait pas qui était connecté. On ne peut que constater que chaque `valide_par` désigne un manager.
- Les **89 validations faites par l'auteur de l'audit** restent valides selon la proposition C5. Si le gérant choisit R3 bis, leur sort lui revient : les garder (règle non rétroactive), ou les marquer « à revoir » sans les effacer.
- Les **validations rétroactives** sans `valide_par` (C12) : Guardian en compte **6** en Production (7739760176), toutes des anomalies, aucune critique. La fiche de la vue (#618, Exigence 2) les présente une par une au gérant, à l'état « validation sans signature, à statuer ». Elles ne se suppriment pas, ne se régularisent pas, et **aucune signature ne leur est attribuée après coup** : le déclencheur ne s'active pas tant qu'on ne touche pas à leurs colonnes de validation (§3.3, notes).

Le gérant arbitre ; rien ne s'efface.

---

## 6 bis. Restauration et historique des validations (Exigence 4)

### Ce qui est décidé

Restaurer une ancienne version d'un audit **fait perdre leur effet** aux validations, celles de la version restaurée comme celles de la version remplacée. Après la restauration, l'écart des deux côtés est « non validé » ; il faut une nouvelle validation, par une personne habilitée au moment de son geste (R1, R3), signée par la base (R4).

Les validations précédentes **restent consultables** : qui, quand, quel côté. Rien n'est effacé.

### Où l'historique est conservé : la table existante `audits_caisse_versions`

Aucune table ni colonne nouvelle. Relu dans le dépôt (`20260829114753_audits_caisse_versions_snapshot_restauration.sql`, `NEXUS-Verify-v1.html` autour de `:1387`, `nexus-verify-moteur.js:225`) :

- `audits_caisse_versions` garde, pour chaque écriture de Verify, la **ligne complète avant l'écriture** dans `valeurs` (jsonb), avec `action` (`modification`, `validation_piste`, `validation_boutique`, `restauration`), `acteur_id`, `motif`, `created_at`, et le chaînage `version_precedente_id`.
- Avant une restauration, `restaurerVersion` exige un motif, relit la ligne actuelle et l'enregistre avec `action = 'restauration'`. Les validations en vigueur juste avant la restauration sont donc dans cette ligne : `valeurs->>'valide_par_piste'` et `valeurs->>'valide_le_piste'` (qui, quand, côté piste), idem boutique et global.
- Les validations plus anciennes sont dans les lignes `validation_piste` et `validation_boutique` qui suivent chaque validation, et dans les lignes de la version restaurée.
- Lecture : politique `select_audits_caisse_versions`, managers et gérant du site. Verify l'affiche déjà en chronologie (`construireTimelineVersions`).

### Ce qui change dans la restauration (étape 2, pas dans ce lot)

- `construirePatchRestauration` ne recopie plus les colonnes de validation de l'instantané : `valide_le_piste`, `valide_par_piste`, `valide_le_boutique`, `valide_par_boutique`, `valide_le` et `valide_par` passent à nul. C'est un **retrait** au sens de R6 : R1 et R3 s'appliquent à la personne qui restaure, et la base remet les signatures à nul de toute façon.
- `revalidation_requise_<c>_le` passe à nul par le déclencheur existant, puisque `valide_le_<c>` change. Il n'y a plus de validation à revalider ; l'état affiché est « non validé ».
- Les autres colonnes qui décrivent la validation (`ecart_<c>_valide`, `commentaire_validation_<c>`, `cause_code_<c>`, `premiere_validation_le_<c>`) : **à fixer à la réalisation**, colonne par colonne. Point d'attention : `ecart_<c>_valide` est lu par plusieurs moteurs (`nexus-caisse-source.js`, `nexus-progression.js`, `nexus-risques-moteur.js`) et par le déclencheur de revalidation, parfois sans regarder `valide_le_<c>`. Une restauration qui le laisse en place pourrait faire retenir un montant validé sans validation. Je ne l'ai pas tranché ; l'épreuve V15 le mesure.

### Limites de cet historique (dites, pas corrigées)

1. **L'instantané est écrit par le client**, avant l'écriture et sans la bloquer (`snapshotAuditAvantEcriture`). Si l'instantané échoue, l'écriture passe quand même et l'état précédent n'est pas gardé. Si l'écriture est refusée (par la RLS ou par le futur déclencheur), un instantané a pu être écrit pour une écriture qui n'a pas eu lieu.
2. **Le contenu est déclaratif.** La politique d'insertion ne contrôle que le site (`with check site = current_employee_site_id()`). `valeurs` et `acteur_id` sont transmis par le client : un compte du site peut insérer une ligne d'historique qui ne correspond à aucun état réel. Il n'y a pas de politique `update` ni `delete` : une ligne écrite ne se modifie pas par l'API.
3. Les écritures faites hors de Verify (console, scripts) ne laissent pas d'instantané.

Ces limites existent déjà ; la restauration selon (a) ne les aggrave pas, puisqu'elle **retire** des validations au lieu d'en recopier. Les corriger demanderait un instantané **écrit par la base** (déclencheur `after update` qui insère `old` dans `audits_caisse_versions`, `acteur_id = auth.uid()`). Ce serait une migration, sans nouvelle table ni colonne ; elle se justifierait si le gérant veut que l'historique des validations soit une preuve et non un journal d'écran. **Non proposée dans ce lot** ; à arbitrer (Q9).

---

## 7. Épreuves

### 7.1 Épreuve de forme : la RLS et les déclencheurs n'ont pas changé

Outil proposé : `outils/epreuve-droits-validation/garde-rls.sql`, **sur Test seulement**, lecture du catalogue. Elle rougit si la RLS change : une politique ajoutée, retirée, élargie, une RLS désactivée, ou le déclencheur de droits absent.

> **PROJET, NON EXÉCUTÉ.**

```sql
\set ON_ERROR_STOP on
begin transaction read only;

with pol as (
  select polname, polcmd, polpermissive,
         array(select rolname from pg_roles r where r.oid = any(p.polroles) order by 1) as roles,
         regexp_replace(coalesce(pg_get_expr(polqual, polrelid), ''), '\s+', ' ', 'g')      as using_,
         regexp_replace(coalesce(pg_get_expr(polwithcheck, polrelid), ''), '\s+', ' ', 'g') as check_
    from pg_policy p
   where polrelid = 'public.audits_caisse'::regclass
     and polname <> 'recette_ci_site_test'       -- Test seulement, contrôlée par D6
),
ecr as (
  select polname, (case polcmd when 'a' then check_ else using_ end) as expr
    from pol where polcmd in ('a', 'w', '*')
),
controles as (
  select 'D1 RLS active' as controle,
         (select relrowsecurity from pg_class where oid = 'public.audits_caisse'::regclass) as ok
  union all
  select 'D2 politiques nommées et commandes attendues',
         (select array_agg(polname || ':' || polcmd order by polname) from pol)
           = array['ecriture_manager_meme_site:a', 'modification_manager_meme_site:w', 'select_audits_caisse:r']
  union all
  select 'D3 écriture gardée par le rôle manager/gérant',
         not exists (select 1 from ecr where expr not like '%current_employee_role()%'
                                          or expr not like '%manager%' or expr not like '%gerant%')
  union all
  select 'D4 écriture gardée par le site',
         not exists (select 1 from ecr where expr not like '%current_employee_site_id()%')
  union all
  select 'D5 déclencheur de droits présent et actif',
         exists (select 1 from pg_trigger t
                  where t.tgrelid = 'public.audits_caisse'::regclass
                    and t.tgname = 'trg_audits_caisse_droits_validation'
                    and t.tgenabled = 'O' and not t.tgisinternal)
  union all
  select 'D6 politique de recette réservée à nexus_ci_recette',
         not exists (select 1 from pg_policy p
                      where polrelid = 'public.audits_caisse'::regclass and polname = 'recette_ci_site_test'
                        and exists (select 1 from pg_roles r where r.oid = any(p.polroles)
                                     and r.rolname <> 'nexus_ci_recette'))
  union all
  select 'D7 fonction de droits fermée à authenticated',
         not has_function_privilege('authenticated', 'public.audits_caisse_droits_validation()', 'execute')
)
select controle, ok from controles
union all
select 'VERDICT ' || case when bool_and(ok) then 'DROITS_VALIDATION_OK' else 'DROITS_VALIDATION_ROUGE' end,
       bool_and(ok)
  from controles;

rollback;
```

- Le verdict est **une ligne**, jamais un `raise` seul : un `raise` sans `ON_ERROR_STOP` ne bloque pas un script psql. Le lanceur (`executer.sh`) affirme la présence de `DROITS_VALIDATION_OK` et sort en erreur sinon.
- **Pour l'éprouver** (transaction en écriture, puis annulée) : `create policy essai on public.audits_caisse for update to authenticated using (true);` doit faire passer D2 et D3 au rouge ; `alter table public.audits_caisse disable trigger trg_audits_caisse_droits_validation;` doit faire passer D5 au rouge.
- Avant la migration, D5 est rouge : c'est l'état d'aujourd'hui, et c'est voulu.
- **Ce qu'elle ne couvre pas** : une comparaison de texte sur `pg_get_expr` est une épreuve de forme. Elle ne prouve pas qu'un compte est refusé. C'est le rôle de 7.2.

### 7.2 Épreuve de comportement (Test, transaction annulée)

Sur un site de recette, montants fictifs ronds, comptes de recette seulement. Dans une transaction, en se faisant passer pour un compte (`set local role authenticated`, `request.jwt.claims` avec `sub`) :

| # | Compte | Geste | Attendu |
|---|---|---|---|
| V1 | caissier du site | pose `valide_le_piste` | refus (RLS : 0 ligne) |
| V2 | manager du site, absent du quart | valide la piste en signant de son id | accepté |
| V3 | manager du site, présent en piste | valide la piste | `VALIDATION_QUART_TRAVAILLE` |
| V4 | manager du site, présent en boutique | valide la piste | `VALIDATION_QUART_TRAVAILLE` |
| V5 | manager du site, présent en renfort | valide la boutique | `VALIDATION_QUART_TRAVAILLE` |
| V6 | manager du site, absent | pose `valide_le_piste` en transmettant `valide_par_piste` = id d'un autre manager du site, habilité | `VALIDATION_SIGNATURE_AUTRUI` ; ligne relue inchangée. **C'est l'épreuve d'Exigence 1** : une signature au nom d'un autre est refusée, même si cet autre aurait eu le droit de valider |
| V7 | manager d'un autre site | valide | refus (RLS) |
| V8 | gérant du site, absent | valide | accepté |
| V9 | manager présent | corrige `ecart_piste` sans toucher la validation | accepté, revalidation posée par le déclencheur existant |
| V10 | aucun (`auth.uid()` nul, rôle `postgres`) | pose une validation | accepté (R5) |
| V11 | manager B du site, absent ; la piste a été validée par le manager A | renouvelle `valide_le_piste` **sans transmettre** `valide_par_piste` | accepté ; `valide_par_piste` relu = B (la signature de A n'a pas survécu) |
| V12 | manager du site, absent | change `valide_par_piste` seul (vers son id ou celui d'un autre), `valide_le_piste` inchangé | `VALIDATION_SIGNATURE_SANS_VALIDATION` |
| V13 | manager du site, absent | pose `valide_le` global en transmettant `valide_par` = id d'un autre | `VALIDATION_SIGNATURE_AUTRUI` |
| V14 | manager du site, absent | retire la validation piste (`valide_le_piste` à nul) en laissant `valide_par_piste` | accepté ; `valide_par_piste` relu nul |
| V15 | manager du site, absent | restauration d'une version validée par un autre (patch de `construirePatchRestauration` après l'étape 2) | accepté ; les six colonnes `valide_le*`/`valide_par*` relues nulles ; la ligne `restauration` d'`audits_caisse_versions` contient les signatures d'avant (qui, quand, côté) ; mesure de ce que les moteurs retiennent quand `ecart_<c>_valide` reste en place |
| V16 | gérant du site, **présent** sur le quart | valide | `VALIDATION_QUART_TRAVAILLE` (C2) |
| V17 | créateur sans rôle `manager`/`gerant` | valide | refus (RLS, 0 ligne) ou `VALIDATION_ROLE_REFUSE` (C3) |
| V18 | manager auteur de l'audit, absent du quart | valide | accepté (C5) |
| V19 | ligne fictive validée sans signature (`valide_le_piste` posé, `valide_par_piste` nul, comme les six de C12) | un manager corrige un champ qui n'est pas de validation | accepté ; `valide_par_piste` relu **nul** (aucune signature attribuée après coup) |

La ligne fictive de V19 se pose en rôle `postgres` (R5), comme une donnée de recette : posée par un compte connecté, le déclencheur la signerait. **Mutants à faire rougir** : retirer l'écrasement `new.valide_par_piste := v_uid` doit faire rougir V11 ; remplacer la condition `v_transmis` par `false` doit faire rougir V6 et V13.

Chaque cas est une ligne de verdict. Les cas V1 et V7 se lisent en nombre de lignes modifiées, pas en erreur : **un refus de RLS sur UPDATE est muet**. Cela demande des comptes Auth de recette de chaque rôle sur Test, que je n'ai pas vérifiés.

### 7.3 Épreuve de dépôt (Node, sans base)

- La fonction pure `peutValiderEcart` : les mêmes cas que 7.2, sans base.
- Le texte de la migration : présence des trois colonnes `employes_*`, de `auth.uid()`, des quatre codes, et des trois écrasements `new.valide_par_piste := v_uid`, `new.valide_par_boutique := v_uid`, `new.valide_par := v_uid` ; absence de `update`, `insert`, `delete`, `grant` et `revoke ... on table`.
- `construirePatchRestauration` (après l'étape 2) : sur un instantané validé des deux côtés, le patch porte les six colonnes `valide_le*`/`valide_par*` à nul et ne touche à aucun champ d'identité. Mutant : recopier `valide_par_piste` de l'instantané doit rougir.

---

## 8. Ce que cette fiche n'a pas vérifié

- **Aucune lecture de base.** La RLS, les déclencheurs et les rôles viennent des migrations du dépôt. Les comptes de Production viennent de Guardian (7738290087).
- **La forme exacte de `pg_get_expr`** pour les politiques actuelles : D2 à D4 sont écrites d'après le texte des migrations. Il faudra les caler sur Test avant de les tenir pour vertes.
- **Les comptes Auth de recette** de chaque rôle sur Test, nécessaires à 7.2.
- **Le comportement d'un refus de déclencheur dans Verify** : le message que reçoit l'écran n'a pas été observé.
- **Le nombre de validations rétroactives** sans `valide_par` (C12) : 6 selon Guardian (7739760176) ; je ne l'ai pas mesuré.
- **Les lecteurs de `ecart_<c>_valide`** quand `valide_le_<c>` est nul (§6 bis) : repérés par recherche de texte, pas analysés.
- **Le projet SQL corrigé n'a pas été exécuté**, même sur Test. Sa syntaxe n'est pas éprouvée.
- **Les autres chemins d'écriture hors dépôt** (console, scripts locaux) : le déclencheur les couvre tous dès qu'un utilisateur est connecté, mais pas les écritures en `service_role`, par construction (R5).

---

## 9. Points à arbitrer

| # | Question | État |
|---|---|---|
| Q1 | Option : déclencheur (§3.1) ou RPC avec retrait par colonne (§3.2) | **tranché : déclencheur** |
| Q2 | C1, aucun validateur éligible | **tranché : le gérant ; sinon « à examiner »** |
| Q3 | C2, le gérant présent sur le quart | **tranché : R3 s'applique** |
| Q4 | C3, créateur | **tranché : seulement s'il est manager ou gérant du site** |
| Q5 | C5, l'auteur de l'audit | **tranché : autorisé** |
| Q6 | C7, restauration | **tranché (Exigence 4)** : retire les validations, qui restent consultables dans `audits_caisse_versions` (§6 bis) |
| Q7 | §6, validations existantes | aucune invalidation ; les six sans signature sont présentées une par une par la fiche de la vue (#618, Exigence 2) |
| Q8 | C8, le motif « Justifié » vaut-il résolution, et R3 s'y applique-t-il | ouvert, renvoyé à la fiche 1 |
| Q9 | Instantané écrit par la base (§6 bis, limites) : faut-il que l'historique des validations soit une preuve ? | ouvert ; si oui, une migration sans table ni colonne nouvelle, à justifier |
| — | C10, FDJ | **tranché : lot séparé, même principe** |
| — | Exigence 1, signature | **tranché** : lue par la base ; refus d'une signature transmise différente, écrasement sinon (R4) |

**Ordre** (D3 du gérant, fiche 2) : cette fiche est l'étape 1. L'étape 2, la correction serveur et l'interface, ne commence qu'après la validation du périmètre par le gérant.
