// ABOUT : la version, celle du moteur, et ce que l'app embarque, relu de mac/TIERS.md à la construction.
import tiers from '../../../../../../TIERS.md?raw';
import paquet from '../../../../../package.json';
import { magasin } from '../../../etat/magasin.svelte';
import { lireTiers } from '../../../feuilles/reglages/ecriture';
import { REGLAGES_DU_BUREAU } from '../../../textes/bureau-reglages';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, court, FAIBLE, lib, MOT, mot } from '../../traits';
import { lignesDe } from './pieces';

const T = REGLAGES_DU_BUREAU.apropos;
/** La police n'a ni « @ », ni virgule. */
const net = (s: string): string => court(s.replaceAll('@', '').replaceAll(', ', ' · '), 200);
const EMBARQUES = lireTiers(tiers);
const [QUOI, VERSION] = [0.5, 0.18] as const;

export function apropos({ E }: Contexte, l: number): void {
  mot(E, 0, 6, T.app, { n: BLANC, z: 3 });
  const version = paquet.version === '0.0.0' ? T.travail : T.version(paquet.version);
  const { moteur } = magasin;
  const dit = moteur.etat === 'pret' ? T.moteur(court(moteur.version, 40)) : REGLAGES_DU_BUREAU.sansMoteur;
  lib(E, 0, 34, `${version} · ${dit}`, { n: MOT });
  lib(E, 0, 84, T.dedans, { n: CLAIR });
  let y = 108;
  for (const t of EMBARQUES) {
    // Rien ne se coupe : une licence se lit en entier.
    const colonnes = [
      [0, QUOI * l - 14, t.quoi, CLAIR],
      [QUOI * l, VERSION * l - 14, t.version, FAIBLE],
      [(QUOI + VERSION) * l, (1 - QUOI - VERSION) * l, t.licence, MOT],
    ] as const;
    let n = 1;
    for (const [x, large, texte, gris] of colonnes) {
      const lignes = lignesDe(net(texte), large, 1.5);
      for (const [i, s] of lignes.entries()) lib(E, x, y + i * 14, s, { n: gris });
      n = Math.max(n, lignes.length);
    }
    y += n * 14 + 8;
  }
}
