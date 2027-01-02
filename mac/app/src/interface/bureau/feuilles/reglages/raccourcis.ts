// SHORTCUTS : ceux du menu de macOS, de la même table que lui (textes/menus.ts), et ceux de la fenêtre, ses deux
// gestes de la souris qu'on ne devine pas compris (../../aide/).
import { REGLAGES_DU_BUREAU } from '../../../textes/bureau-reglages';
import { GESTES } from '../../../textes/compose-aide';
import { COMMANDES, LIEUX_CLASSIQUES_DU_MENU, LIEUX_DU_MENU, type CommandeMenu } from '../../../textes/menus';
import { bureau } from '../../etat.svelte';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, court, lib, MOT } from '../../traits';

const T = REGLAGES_DU_BUREAU.raccourcis;
/** Ceux de la fenêtre d'avant. */
const AILLEURS: readonly string[] = ['dupliquer', 'accords', 'expert'];
const [RANG, TOUCHE] = [19, 104] as const;

/** « Shift+CmdOrCtrl+S » : « CMD SHIFT S ». La police n'a pas les signes de macOS. */
export function enMots(raccourci: string): string {
  const touches = raccourci
    .split('+')
    .map((t) => (Object.hasOwn(T.touches, t) ? T.touches[t as keyof typeof T.touches] : t));
  return touches.toSorted((a, b) => Number(b === T.touches.CmdOrCtrl) - Number(a === T.touches.CmdOrCtrl)).join(' ');
}
export function duMenu(): readonly (readonly [touches: string, quoi: string])[] {
  const dire = ({ nom, raccourci }: { nom: string; raccourci: string | null }): (readonly [string, string])[] =>
    raccourci === null ? [] : [[enMots(raccourci), court(nom.replace('…', ''), 40)]];
  const la = bureau.classique ? LIEUX_CLASSIQUES_DU_MENU : LIEUX_DU_MENU;
  // « Shape » n'est qu'à la page d'avant : COMPOSE ouvre le son sur place.
  const lieux: readonly string[] = Object.keys(LIEUX_CLASSIQUES_DU_MENU);
  return (Object.keys(COMMANDES) as CommandeMenu[]).flatMap((c) => {
    // Les lieux ensemble, dans l'ordre de la barre.
    if (c === lieux[0]) return Object.values(la).flatMap(dire);
    return AILLEURS.includes(c) || lieux.includes(c) ? [] : dire(COMMANDES[c]);
  });
}

export function raccourcis({ E }: Contexte, l: number): void {
  const colonne = (x: number, titre: string, liste: readonly (readonly [string, string])[]): void => {
    lib(E, x, 6, titre, { n: BLANC });
    for (const [i, [touches, quoi]] of liste.entries()) {
      lib(E, x, 32 + i * RANG, touches, { n: CLAIR });
      lib(E, x + TOUCHE, 32 + i * RANG, quoi, { n: MOT });
    }
  };
  colonne(0, T.menu, duMenu());
  colonne(l / 2, T.fenetre, [...T.liste, ...GESTES]);
}
