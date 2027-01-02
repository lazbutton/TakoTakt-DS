// La fenêtre du Mac, le vrai moteur, et deux faux appareils (faux-ports.ts) : l'aide de bureau-manettes.test.ts et de
// compose-manettes.test.ts. Aucun vrai port ne s'ouvre.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import type { NomDeLieu } from '../../src/interface/bureau/etat.svelte';
import type { Projet } from '../../src/modele';
import type { Envoi, Qui } from '../unitaires/duo';
import { ICI, ouvrirLeBureau, TAILLES, type BureauOuvert } from './bureau';
import { attendreUnFait, fauxPorts, type FauxPorts } from './faux-ports';
import { BUILD } from './parcours';

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const A = `${ICI}.atelier`;

export interface Duo extends BureauOuvert {
  readonly faux: FauxPorts;
  jouer(...l: readonly Envoi[]): Promise<void>;
  projetLu(): Promise<Projet>;
  dit<T>(quoi: string): Promise<T>;
  photoDe(nom: string): Promise<void>;
}
export async function ouvrirLeDuo(
  nom: string,
  projet: Projet,
  taille: readonly [number, number] = TAILLES.portable,
  lieu?: NomDeLieu,
): Promise<Duo> {
  const faux = fauxPorts(`bureau-${nom}`);
  const b = await ouvrirLeBureau(`manettes-${nom}`, taille, {
    projet,
    env: faux.env,
    ...(lieu === undefined ? {} : { lieu }),
  });
  const brancher = async (...qui: readonly Qui[]): Promise<void> => {
    faux.brancher(...qui);
    await attendreUnFait('les lumières', () => faux.lampes().apc.size > 0 && faux.lampes().minilab.size > 0);
  };
  await attendreUnFait('les ports ouverts', () => faux.dits().some((x) => x.quoi === 'ouvert'));
  await brancher('apc', 'minilab');
  return {
    ...b,
    faux,
    // Un repère à la fin de la file : quand il est joué, tout ce qui précède est arrivé à la page.
    async jouer(...l) {
      const avant = faux.dits().filter((x) => x.quoi === 'joue').length;
      faux.jouer(...l);
      await attendreUnFait('joués', () => faux.dits().filter((x) => x.quoi === 'joue').length >= avant + l.length);
      await new Promise((ok) => setTimeout(ok, 120));
      await b.image();
    },
    projetLu: () => b.app.page(`${A}.projet`),
    dit: (quoi) => b.app.page(quoi),
    async photoDe(photo) {
      await b.image();
      copyFileSync(await b.photo(`manettes-${photo}`), join(PHOTOS, `manettes-${photo}.png`));
    },
  };
}
