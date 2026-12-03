-- Retour arrière de 20261203110000 (S2-BOUTIQUE M2 : recalcul automatique à la déclaration d'une nature et au retrait de lignes).
-- Retire les déclencheurs et leurs fonctions. Aucune donnée n'est touchée : les tâches déjà créées restent dans le journal.
-- Perte : le résultat officiel ne suit plus les déclarations de nature ni les retraits de lignes (il ne change qu'à l'import).
drop trigger if exists produits_retrait_demande on public.products;
drop trigger if exists produits_nature_demande_insert on public.produits_nature_reference;
drop trigger if exists produits_nature_demande_update on public.produits_nature_reference;
drop trigger if exists produits_nature_demande_delete on public.produits_nature_reference;
drop function if exists public.produits_trigger_retrait();
drop function if exists public.produits_trigger_nature();
drop function if exists public.produits_trigger_nature_maj();
drop function if exists public.produits_trigger_nature_suppr();
drop function if exists public.produits_mois_de_reference(text, text, text);
