# annonces : ce qu'elle annonce d'un dessin

Quand on vient de faire quelque chose, un de ses quinze dessins (`dessins.ts`) passe une seconde ou deux sur le premier grand écran qu'on ne règle pas (sur l'étagère s'il y en a une), puis l'écran revient. Jamais un texte d'aide. Les briques le dessinent d'elles-mêmes (`../briques.svelte.ts`).

```ts
import { annoncer } from '../annonces/annoncer';

void annoncer('annonce-pousse', { rang: 6 }); // l'état que le dessin lit ; attend que la page soit reposée
annoncer('pieuvre-tape', { bpm: 124 }, 1.2, 'metronome'); // durée en secondes ; l'écran qu'on préfère
```

La feuille des pistes annonce la piste ajoutée (`annonce-pousse`) et les huit prises (`annonce-plateau`). Le reste est aux sections : `page.js` dit ce que chaque geste annonce.
