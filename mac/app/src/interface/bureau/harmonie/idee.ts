// IDEA et PATTERN dans la ligne de COMPO (../compo/ligne.ts), et cette ligne tant qu'une idée attend qu'on la garde.
import { atelier } from '../../etat/atelier.svelte';
import { PAS } from '../../textes/bras-pas';
import { HARMONIE as T } from '../../textes/bureau-harmonie';
import { ecriture } from '../compo/etat.svelte';
import type { Contexte } from '../page';
import { BLANC, CLAIR, largeurMot, lib, mots, trait, type OptionsDeBouton } from '../traits';
import { cote } from './cote.svelte';
import { idee } from './idee.svelte';

export { idee } from './idee.svelte';

/** Ce que prend le mot IDEA. */
export const IDEE = 36;

/** Le mot IDEA, son pointillé dessous : il propose, il n'écrit pas. */
export function motIdee(X: Contexte, x: number, h: number): void {
  const cx = x + IDEE / 2;
  const [w, m] = [largeurMot(PAS.idee, 1.5) / 2, h / 2 - 5];
  lib(X.E, cx, m + 1.5, PAS.idee, { n: CLAIR, a: 'c' });
  trait(X.E, [[cx - w, m + 13], [cx + w, m + 13]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
  X.cible(x, 0, IDEE, h, {
    nom: PAS.idee,
    faire: () => {
      ecriture.lacher();
      idee.demander(ecriture.pas);
    },
  });
}
/** PATTERN, pour la liste de mots de la ligne. */
export const motPattern = (): readonly (readonly [string, () => void, OptionsDeBouton])[] =>
  atelier.projet.pistes[atelier.piste] === undefined
    ? []
    : [[T.motif, () => cote.basculer('motif'), { la: cote.nom === 'motif' }]];

/** La ligne, tant que l'idée n'est ni gardée ni rendue. */
export function ligneDIdee(X: Contexte, _l: number, h: number): void {
  const w = lib(X.E, 2, h / 2 - 3.5, T.gardeOnElle, { n: CLAIR });
  mots(
    X,
    w + 30,
    0,
    h,
    [
      [T.garder, () => idee.garder(), { n: BLANC }],
      [T.autre, () => idee.demander()],
      [T.revenir, () => idee.revenir()],
    ],
    { ecart: 26, z: 1.7 },
  );
}
