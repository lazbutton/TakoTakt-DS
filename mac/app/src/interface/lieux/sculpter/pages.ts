// Les pages de Sculpter se posent seules : pages/<nom>/Page.svelte suffit, rien n'est à inscrire ici. Tant qu'une
// page manque, un mot tient sa place. Le mode d'emploi : LISEZMOI.md, « Écrire une page ».
import type { Component } from 'svelte';

import type { Page } from './etat.svelte';

const TROUVEES = import.meta.glob<{ default: Component }>('./pages/*/Page.svelte', { eager: true });

/** La page de ce nom ; undefined : sa fiche n'est pas faite. */
export const pageNommee = (nom: Page): Component | undefined => TROUVEES[`./pages/${nom}/Page.svelte`]?.default;
