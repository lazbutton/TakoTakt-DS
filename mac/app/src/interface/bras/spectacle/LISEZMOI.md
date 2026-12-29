# bras/spectacle : le téléphone couché (S533)

Couché, l'iPhone montre une vue du morceau en plein écran, et rien d'autre ; un toucher passe à la suivante. VIEW, debout (`../pages/view/`), la choisit.

| Fichier            | Quoi                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `couche.svelte.ts` | ce que montre le téléphone couché, quelle vue : gardé avec l'app, pas le morceau              |
| `telephone.ts`     | quelle interface va avec la façon dont on le tient ; `../poser.ts` les pose                   |
| `vue.svelte.ts`    | le dessin : une vue, ou ce que l'app annonce, au milieu de ce que laisse l'encoche (`placer`) |
| `Spectacle.svelte` | la toile, sa mesure, le toucher                                                               |

## À savoir

- **Jamais l'établi** : l'iPhone ne le pose plus, dans aucun sens (« Remplace-la », le 29 décembre 2026). Un choix gardé d'avant (`bras.couche`) s'oublie à l'ouverture. TOOLS est parti de VIEW.
- **Depuis la page** : `window.brasCouche.choisir('vue-danse')`. `window.spectacleOuvert` dit que c'est lui qu'on voit.
- **Le moteur parti pour de bon** : la pieuvre hausse les épaules à la place de la vue, et un toucher le relance. Debout, c'est la feuille `../feuilles/panne/`.
- **Tourner** ne change que l'interface : ce qu'un doigt tenait se lâche, ce qui attend sa mesure part quand même. Une prise de REC se ferme, comme quand l'app passe derrière.
- **Douze vues**, celles de la maquette. Les douze sans la pieuvre (l'aurore, la ville…) ne sont qu'à l'établi, sur l'iPad et le Mac.

Essais : `essais/unitaires/bras-live.test.ts`, `essais/app/bras-view.test.ts` (tourné vingt fois en jouant ; ce que coûte une image de chaque vue, dans `mac/build/bras-photos/view-cout.txt`).
