// SCREENS : la mini-fenêtre, toujours devant, et l'écran de l'iPad, sur le Wi-Fi : les allumer, et de quoi y venir. L'app de
// l'iPad trouve ce Mac seule ; sans elle, son appareil photo lit le code.
import { qr } from '../../../composants/qr';
import { aquarium } from '../../../etat/aquarium.svelte';
import { mini } from '../../../pupitre/mini.svelte';
import { REGLAGES_DU_BUREAU as R } from '../../../textes/bureau-reglages';
import type { Contexte } from '../../page';
import { enPixels } from '../../pixels';
import { BLANC, CLAIR, FAIBLE, lib, MOT } from '../../traits';
import { CHOIX, ouiNon, uneLigne } from './pieces';

const T = R.ecrans;
const MOTS = [R.oui, R.non] as const;
/** Un module du code, en points de l'écran au moins ; ce qu'il lui faut de blanc autour. */
const [CODE, BLANC_AUTOUR] = [150, 4] as const;

export function ecrans(X: Contexte, l: number): void {
  const { E } = X;
  uneLigne(
    X,
    0,
    l,
    T.mini,
    ouiNon(MOTS, mini.ouverte, () => mini.basculer(), 'mini'),
  );
  for (const [i, dit] of T.miniAide.entries()) lib(E, CHOIX, 38 + i * 14, dit, { n: FAIBLE });

  const { ecoute, adresses, ecrans: n } = aquarium.etat;
  const allume = ecoute === 'oui';
  const [adresse = ''] = adresses;
  const seule = allume && adresses.length < 2 && !adresse.startsWith('127.');
  const etat =
    ecoute === 'pris' || ecoute === 'refuse'
      ? T.etat[ecoute]
      : !allume
        ? T.etat.non
        : seule
          ? T.etat.sansReseau
          : n === 0
            ? T.etat.attend
            : T.etat.regarde(n);
  const y = 96;
  uneLigne(
    X,
    y,
    l,
    T.ipad,
    ouiNon(MOTS, allume, (oui) => void aquarium.ecouter(oui), 'ipad'),
  );
  lib(E, CHOIX + 90, y + 11, etat, { n: n > 0 ? BLANC : MOT });
  lib(E, CHOIX, y + 38, T.ipadAide, { n: FAIBLE });
  if (!allume || adresse === '') return;

  leCode(X, CHOIX, y + 62, T.adresse(adresse).toLowerCase());
  const x = CHOIX + CODE + 24;
  for (const [i, dit] of T.etapes.entries()) {
    lib(E, x, y + 68 + i * 20, String(i + 1), { n: CLAIR });
    lib(E, x + 16, y + 68 + i * 20, dit, { n: CLAIR });
  }
  for (const [i, a] of adresses.slice(0, 2).entries()) lib(E, x, y + 160 + i * 14, T.adresse(a), { n: MOT });
  if (n === 0) lib(E, x, y + 196, T.autoriser, { n: FAIBLE });
}

/** Noir sur blanc, au pixel près : un appareil photo le lit. */
function leCode({ E }: Contexte, x: number, y: number, texte: string): void {
  const code = qr(texte);
  if (code === null) return;
  const n = code.length + 2 * BLANC_AUTOUR;
  enPixels(E, [x, y, CODE, CODE], (c, l) => {
    const pas = Math.max(Math.floor(l / n), 1);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, n * pas, n * pas);
    c.fillStyle = '#000';
    for (const [r, rangee] of code.entries())
      for (const [k, noir] of rangee.entries())
        if (noir) c.fillRect((k + BLANC_AUTOUR) * pas, (r + BLANC_AUTOUR) * pas, pas, pas);
  });
}
