# Fiche : droits de validation d'un écart de caisse

Request-45, partie A. Décision du gérant 7738290087, D4 de la fiche 1 et étape 1 de D3 (fiche 2).

**Document seul.** Aucun code applicatif, aucune migration, aucune lecture de Production. Les comptes de Production viennent tous de Guardian (lecture seule, comptes seulement). Je ne les ai pas relus. Le dépôt est public : aucun nom, aucun montant.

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

**R4.** La signature est celle de la personne connectée : `valide_par_<c>` et `valide_par` valent `auth.uid()` quand ils sont posés ou changés.

**R5.** Les écritures de maintenance (migrations, `service_role`, `postgres`), où `auth.uid()` est nul, passent. Elles sont tracées par la migration elle-même.

**R6.** Retirer une validation (remettre `valide_le_<c>` à nul) suit R1 et R3. R4 ne s'applique pas, puisque la signature disparaît.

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

  -- R4 : la signature posée ou changée est celle de la personne connectée.
  v_pose := (tg_op = 'INSERT' and new.valide_par_piste is not null)
         or (tg_op = 'UPDATE' and new.valide_par_piste is distinct from old.valide_par_piste and new.valide_par_piste is not null);
  if v_pose and new.valide_par_piste <> v_uid then
    raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
  end if;
  v_pose := (tg_op = 'INSERT' and new.valide_par_boutique is not null)
         or (tg_op = 'UPDATE' and new.valide_par_boutique is distinct from old.valide_par_boutique and new.valide_par_boutique is not null);
  if v_pose and new.valide_par_boutique <> v_uid then
    raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
  end if;
  v_pose := (tg_op = 'INSERT' and new.valide_par is not null)
         or (tg_op = 'UPDATE' and new.valide_par is distinct from old.valide_par and new.valide_par is not null);
  if v_pose and new.valide_par <> v_uid then
    raise exception 'VALIDATION_SIGNATURE_AUTRUI' using errcode = 'insufficient_privilege';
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
  'et la signe de son propre identifiant. auth.uid() nul (maintenance) : laissé passer.';
```

**Notes sur le projet.**

- L'ordre des déclencheurs `before` est alphabétique. `trg_audits_caisse_droits_validation` passe avant `trg_audits_caisse_revalidation`. Il ne modifie pas `new` ; l'ordre ne change donc rien au calcul de la revalidation.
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
- Si le serveur refuse quand même (`VALIDATION_ROLE_REFUSE`, `VALIDATION_QUART_TRAVAILLE`, `VALIDATION_SIGNATURE_AUTRUI`), le message d'erreur nomme la règle et non « erreur inconnue ». Aujourd'hui le refus de RLS d'un UPDATE est **muet** (0 ligne, pas d'erreur) : l'écran doit relire la ligne après écriture et dire « non enregistrée » si `valide_le_<c>` n'a pas bougé.
- La restauration (`restaurerVersion`) doit annoncer, avant d'écrire, qu'elle remet une validation signée par une autre personne. Voir C7.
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

---

## 6. Les validations existantes

**Aucune invalidation automatique.** Le déclencheur ne s'active que sur un changement ; il ne relit jamais le passé.

- Selon Guardian, **0** validation de Production n'a été faite par une personne présente sur le quart, **0** par un rôle autre que `manager`. Aucune ne viole R1 ou R3.
- R4 (signature) ne se vérifie pas après coup : on ne sait pas qui était connecté. On ne peut que constater que chaque `valide_par` désigne un manager.
- Les **89 validations faites par l'auteur de l'audit** restent valides selon la proposition C5. Si le gérant choisit R3 bis, leur sort lui revient : les garder (règle non rétroactive), ou les marquer « à revoir » sans les effacer.
- Les **validations rétroactives** sans `valide_par` (C12) : les compter sur Test (requête R3 de la fiche 1), puis les montrer au gérant. Elles ne se suppriment pas.

Le gérant arbitre ; rien ne s'efface.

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
| V6 | manager du site, absent | signe avec l'id d'un autre | `VALIDATION_SIGNATURE_AUTRUI` |
| V7 | manager d'un autre site | valide | refus (RLS) |
| V8 | gérant du site, absent | valide | accepté |
| V9 | manager présent | corrige `ecart_piste` sans toucher la validation | accepté, revalidation posée par le déclencheur existant |
| V10 | aucun (`auth.uid()` nul, rôle `postgres`) | pose une validation | accepté (R5) |

Chaque cas est une ligne de verdict. Les cas V1 et V7 se lisent en nombre de lignes modifiées, pas en erreur : **un refus de RLS sur UPDATE est muet**. Cela demande des comptes Auth de recette de chaque rôle sur Test, que je n'ai pas vérifiés.

### 7.3 Épreuve de dépôt (Node, sans base)

- La fonction pure `peutValiderEcart` : les mêmes cas que 7.2, sans base.
- Le texte de la migration : présence des trois colonnes `employes_*`, de `auth.uid()`, des trois codes ; absence de `update`, `insert`, `delete`, `grant` et `revoke ... on table`.

---

## 8. Ce que cette fiche n'a pas vérifié

- **Aucune lecture de base.** La RLS, les déclencheurs et les rôles viennent des migrations du dépôt. Les comptes de Production viennent de Guardian (7738290087).
- **La forme exacte de `pg_get_expr`** pour les politiques actuelles : D2 à D4 sont écrites d'après le texte des migrations. Il faudra les caler sur Test avant de les tenir pour vertes.
- **Les comptes Auth de recette** de chaque rôle sur Test, nécessaires à 7.2.
- **Le comportement d'un refus de déclencheur dans Verify** : le message que reçoit l'écran n'a pas été observé.
- **Le nombre de validations rétroactives** sans `valide_par` (C12).
- **Les autres chemins d'écriture hors dépôt** (console, scripts locaux) : le déclencheur les couvre tous dès qu'un utilisateur est connecté, mais pas les écritures en `service_role`, par construction (R5).

---

## 9. Points à arbitrer

| # | Question | Proposition |
|---|---|---|
| Q1 | Option : déclencheur (§3.1) ou RPC avec retrait par colonne (§3.2) | déclencheur |
| Q2 | C1, aucun validateur éligible | le gérant ; sinon « à examiner » |
| Q3 | C2, le gérant présent sur le quart | R3 s'applique |
| Q4 | C3, créateur | seulement s'il est manager ou gérant du site |
| Q5 | C5, l'auteur de l'audit | autorisé |
| Q6 | C7, restauration | retire les validations et demande une nouvelle validation |
| Q7 | §6, validations existantes | aucune invalidation ; rétroactives montrées au gérant |
| Q8 | C8, le motif « Justifié » vaut-il résolution, et R3 s'y applique-t-il | renvoyé à la fiche 1 |

**Ordre** (D3 du gérant, fiche 2) : cette fiche est l'étape 1. L'étape 2, la correction serveur et l'interface, ne commence qu'après la validation du périmètre par le gérant.
