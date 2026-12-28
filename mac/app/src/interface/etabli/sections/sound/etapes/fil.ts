// Ce que la section SOUND passe à chaque étape, et que l'étape rend tel quel à son « Lieu » : le nom du son, les
// onglets, les mots de droite (S420). Une étape s'écrit sans rien en savoir.
import type { ComponentProps } from 'svelte';

import type Lieu from '../../../Lieu.svelte';

export type Fil = Partial<
  Pick<ComponentProps<typeof Lieu>, 'gauche' | 'onglets' | 'droite' | 'etapes' | 'rangee' | 'feuille'>
>;
