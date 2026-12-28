# plan : le nom du morceau

`Feuille.svelte` est la feuille `plan` du socle (`etabli.ouvrir('plan')`) : toutes les pages, section par section, chacune avec son écran en petit, les mêmes briques que la page avec les vraies valeurs. On en touche une, on y est. Les vignettes prennent la plus grande taille qui tient sans défiler (`taille.ts`).

## Dire ses pages

Une section (ou une étape de SOUND) les dit dans son `<script module>` ; le plan les trouve seul, et grandit quand une section arrive :

```svelte
<script lang="ts" module>
  import { pageDe } from '../../../pupitre/pages';
  import type { PageDeSection } from '../../plan/pages';

  export const auPlan: readonly PageDeSection[] = [
    { nom: 'TIME', aller: () => etabli.amener('song', 0), brique: (p) => pageDe(p, tempo) },
  ];
</script>
```

- **`aller`** : ce qui amène l'écran à l'affiche (le volet, la rangée, l'étape). La section vient d'être ouverte.
- **`brique`** : la page que lit sa `Brique`. Sans rien, la vignette est noire.
- **`pour`** : `'inst'` ou `'kit'`, pour une page qui n'est que pour l'un. **`rang`** : sa place parmi les pages de sa section (les étapes de SOUND sont un fichier chacune).
- Une section qui ne dit rien est au plan sous son nom, et y mène.
