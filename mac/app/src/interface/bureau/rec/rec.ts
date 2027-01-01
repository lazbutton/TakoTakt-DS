// Le rond REC de la barre (../barre.ts). Ce qu'il fait : prise.svelte.ts.
import type { Rec } from '../page';
import { prise } from './prise.svelte';
import { aReprendre, reprendre } from './reprendre';

export const rec: Rec = {
  get enMarche() {
    return prise.ouverte;
  },
  get attend() {
    return prise.allume && !prise.ouverte;
  },
  basculer: () => prise.basculer(),
  get aReprendre() {
    return aReprendre();
  },
  reprendre,
};
