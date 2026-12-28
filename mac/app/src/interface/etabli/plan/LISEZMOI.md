# plan : le nom du morceau

`Feuille.svelte` est la feuille `plan` du socle (`etabli.ouvrir('plan')`) : les cinq sections, et sous chacune ses pages avec leur écran en petit, les mêmes briques que la page, avec les vraies valeurs. Le nom d'une section y mène ; une page aussi, en un toucher. Les vignettes prennent la plus grande taille qui tient sans défiler (`taille.ts`) ; le nom d'une section compte pour 44 points de haut, sa hauteur sous un doigt. Sur un iPhone SE à huit pistes, même les plus petites ne tenaient pas : elles se serrent alors davantage (`SERRE`, `MINI_BAS`, S450).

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
- **`brique`** : la page que lit sa `Brique`. Sans rien, la vignette est noire. **`dessin`** : son dessin, s'il n'est pas au Pupitre (le boulier de TUNE).
- **`libre`** : pour un écran qui n'est pas au Pupitre (la grille, le gué, l'arc), de quoi le peindre sur une toile de deux sur un ; `unites` : sa largeur en unités, 172 sans rien, 128 pour une dalle.
- **`pour`** : `'inst'` ou `'kit'`, pour une page qui n'est que pour l'un. **`rang`** : sa place parmi les pages de sa section (les étapes de SOUND sont un fichier chacune).
- Une section qui ne dit rien est au plan par son nom seul. **Chaque fiche d'une section doit dire ses pages**, sinon le plan ne les montre pas.

Le socle ne donne à une feuille qu'une rangée d'écrans de haut ; le plan mesure lui-même la place jusqu'à la bande (sur un téléphone, jusqu'en bas).
