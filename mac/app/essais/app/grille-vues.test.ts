// Chaque vue de la nouvelle interface contre sa planche (mac/maquettes/grille/), zone par zone. Les vues se trouvent
// seules : un « vue.ts » dans le dossier d'un lieu, d'une feuille, d'une page, ou de la fenêtre (outils/galerie.ts,
// vuesDeLaGrille). Une zone tient sous 1 % de pixels différents, ou sa tolérance porte sa raison (vue.ts).
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/grille-vues -t Jouer     une seule vue, pendant qu'on l'écrit
//
// Les captures et les images des écarts : mac/build/essais-app/grille-vues-<pid>/. Le relevé de toutes les zones :
// mac/build/ecarts-grille.txt. Toujours regarder l'image.
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, vuesDeLaGrille, type GalerieOuverte } from '../../outils/galerie';
import { PERMIS } from '../../src/interface/galerie/grille/types';
import { comparerAMaquette } from '../captures/comparer';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-vues-${process.pid}`);
const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'ecarts-grille.txt');
const vues = await vuesDeLaGrille();
let g: GalerieOuverte;

beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(RELEVE, '');
  await construireGalerie(DOSSIER);
  g = await lancerGalerie(DOSSIER);
});
afterAll(async () => {
  await g.fermer();
});
afterEach(async () => {
  expect(await g.erreurs()).toEqual([]);
});

describe('la nouvelle interface contre ses maquettes', () => {
  it.each(vues)('$nom contre $planche.png', async ({ nom, planche, hauteur = 900, zones }) => {
    expect(await g.ouvrir(`grille-${nom}`, 1440, hauteur)).toBe(false);
    await g.executer(POSEE);
    const photo = join(DOSSIER, `${nom}.png`);
    await g.photographier(photo, 1440, hauteur);
    const mesures: string[] = [];
    const trop: string[] = [];
    for (const [zone, z] of Object.entries(zones)) {
      const ecarts = join(DOSSIER, 'ecarts', `${nom}-${zone.replace(/[^\p{L}\d]+/gu, '-')}.png`);
      const r = comparerAMaquette(photo, planche, { zone: z, ecarts });
      const dit = `${zone} : ${(r.part * 100).toFixed(2).replace('.', ',')} %`;
      mesures.push(dit);
      if (r.part >= (z.permis ?? PERMIS)) trop.push(`${dit}, pour ${((z.permis ?? PERMIS) * 100).toFixed(2)} % permis`);
    }
    appendFileSync(RELEVE, `${nom} (${planche})\n  ${mesures.join('\n  ')}\n`);
    expect(trop, `${nom} : regarde ${photo}`).toEqual([]);
  });
});
