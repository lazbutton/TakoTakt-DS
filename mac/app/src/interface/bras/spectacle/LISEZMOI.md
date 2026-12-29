# bras/spectacle : le téléphone couché (S533)

Couché, l'iPhone montre une vue du morceau en plein écran, et rien d'autre ; un toucher passe à la suivante. VIEW, debout (`../pages/view/`), la choisit.

| Fichier               | Quoi                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `couche.svelte.ts`    | ce que montre le téléphone couché, le spectacle ou l'établi, et quelle vue : gardé avec l'app, pas le morceau |
| `telephone.svelte.ts` | quelle interface va avec la façon dont on le tient ; `../poser.ts` les pose                                   |
| `vue.svelte.ts`       | le dessin : une vue, ou ce que l'app annonce, au milieu de ce que laisse l'encoche (`placer`)                 |
| `Spectacle.svelte`    | la toile, sa mesure, le toucher                                                                               |

## À savoir

- **TOOLS, dans VIEW**, c'est l'établi au lieu du spectacle : il est là depuis qu'il était seul à ouvrir, nommer et partager un morceau ; la feuille du morceau le fait depuis S540 (`../morceau/`), et il reste tant que l'utilisateur n'a pas tranché. Choisir une vue ramène le spectacle.
- **Depuis la page** : `window.brasCouche.montrer('etabli')` ou `'spectacle'` ; l'interface change tout de suite, même couchée. Dans `localStorage` : `bras.couche`, `bras.vue`. `window.spectacleOuvert` dit que c'est lui qu'on voit.
- **Le moteur parti pour de bon** : couché, c'est l'établi qui se montre, avec sa façon de le relancer.
- **Tourner** ne change que l'interface : ce qu'un doigt tenait se lâche, ce qui attend sa mesure part quand même. Une prise de REC se ferme, comme quand l'app passe derrière.
- **Douze vues**, celles de la maquette. Les douze sans la pieuvre (l'aurore, la ville…) restent à l'établi, LIVE › VIEW.

Essais : `essais/unitaires/bras-live.test.ts`, `essais/app/bras-view.test.ts` (tourné vingt fois en jouant ; ce que coûte une image de chaque vue, dans `mac/build/bras-photos/view-cout.txt`).
