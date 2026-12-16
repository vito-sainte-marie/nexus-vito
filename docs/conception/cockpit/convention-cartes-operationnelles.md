# Convention des cartes opérationnelles (Agir et Urgences)

Décision du gérant du 15/12/2026 (commentaire 7746698523, point C). Elle vaut pour les cartes d'action (Agir) et d'urgence du Cockpit et sert de référence au Design System commun (fiche #624 : composant montants ; la présente fiche est son document voisin).

## Une classe, des jetons

Une seule classe réutilisable : `.carte-op`. Elle ne porte aucune couleur en dur ; tout passe par des jetons définis une fois dans `:root` et résolus par le thème Jour ou Nuit.

| Jeton | Valeur | Rôle |
|---|---|---|
| `--carte-op-contour` | `var(--t-line)` | contour uniforme de 1 px, discret |
| `--carte-op-fond` | `var(--t-panel)` | fond de carte, légèrement distinct du fond de page (`--t-bg`) |
| `--carte-op-fond-actif` | `var(--t-raised)` | carte ouverte, survolée ou touchée |
| `--carte-op-duree` | `180ms` | transition (150 à 200 ms) |
| `--carte-op-elevation` | `-2px` | légère surélévation au survol |

## Règles

- Aucune bordure latérale colorée décorative : ni l'or des cartes Agir, ni les couleurs de secteur des urgences. L'attribut `data-secteur` reste dans le DOM, sans effet visuel.
- Les couleurs sémantiques sont réservées à la gravité, au statut et à l'échéance, et toujours doublées d'un texte écrit (qualification de l'urgence : « Risque avéré », « Anomalie », etc.).
- La pastille d'échéance d'une carte Agir est un texte léger (pas de fond ambré) ; l'échéance et le verbe ne sont dits qu'une fois.
- Survol (souris seulement) : surélévation du jeton, transition de `--carte-op-duree`, changement de fond. Ni halo, ni ombre prononcée, ni dégradé.
- Toucher : retour discret par le fond (`:active`), sans déplacement.
- `prefers-reduced-motion: reduce` : aucun déplacement ; seule la couleur de fond peut changer.

## Emploi

```html
<div class="plan-card carte-op">…</div>
<button type="button" class="urg-carte carte-op">…</button>
```

Les règles sont dans `NEXUS-Cockpit-v2.html` (bloc « CONVENTION DES CARTES OPÉRATIONNELLES »). Les épreuves `test_cockpit_r3b_action_urgences_20261215.js` (section 7) en figent les points : contour uniforme, aucune bordure latérale, aucune couleur en dur dans le bloc, mutants rouges.

## Répartition des urgences au bureau

Largeur minimale d'une carte : **240 px**. Raison : le montant (22 px, IBM Plex Sans à chiffres tabulaires, arbitrage du gérant du 15/12/2026, commentaire 7756524410), la qualification écrite et le contexte tiennent sans coupure gênante. Les colonnes sont celles que la largeur du bloc permet (requête de conteneur) : 2 dès 560 px, 3 dès 736 px (3 × 240 + 2 × 8), 4 dès 984 px, 5 dès 1232 px, avec une répartition équilibrée selon le nombre de cartes (par exemple 5 cartes : 3 + 2 plutôt que 4 + 1, et 5 colonnes seulement si la largeur le permet).
