// Chaque vue de la nouvelle interface contre sa planche (mac/maquettes/grille/), zone par zone. Les vues se trouvent
// seules : un « vue.ts » dans le dossier d'un lieu, d'une feuille, d'une page, ou de la fenêtre (outils/galerie.ts,
// vuesDeLaGrille).
//
// Les planches ne jugent plus (mac/PLAN-SIMPLE.md, S200) : l'écran d'après ce plan n'est plus le leur (l'anglais,
// « Expert », ce qui sort de l'écran). L'essai relève toujours l'écart de chaque zone, et marque d'un « ! » celles qui
// passent ce que leur vue permettait (1 %, ou sa tolérance), mais n'échoue plus sur lui : il échoue si une vue ne
// s'ouvre pas, ne se pose pas, ne se photographie pas, ou fait une erreur dans la page.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/grille-vues -t Jouer     une seule vue, pendant qu'on l'écrit
//
// Les captures et les images des écarts : mac/build/essais-app/grille-vues-<pid>/. Le relevé de toutes les zones :
// mac/build/ecarts-grille.txt. Une interface se photographie et se regarde : toujours regarder l'image.
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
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

describe('les feuilles et les pages du son contre leurs maquettes : l’écart se relève, il ne juge plus', () => {
  it.each(vues)('$nom contre $planche.png', async ({ nom, planche, hauteur = 900, zones }) => {
    expect(await g.ouvrir(`grille-${nom}`, 1440, hauteur)).toBe(false);
    await g.executer(POSEE);
    const photo = join(DOSSIER, `${nom}.png`);
    await g.photographier(photo, 1440, hauteur);
    // La photo est celle de la fenêtre entière, à la taille demandée : c'est ce que l'essai juge encore.
    const image = PNG.sync.read(readFileSync(photo));
    expect([image.width, image.height], photo).toEqual([1440, hauteur]);
    const mesures: string[] = [];
    for (const [zone, z] of Object.entries(zones)) {
      const ecarts = join(DOSSIER, 'ecarts', `${nom}-${zone.replace(/[^\p{L}\d]+/gu, '-')}.png`);
      const r = comparerAMaquette(photo, planche, { zone: z, ecarts });
      const permis = z.permis ?? PERMIS;
      expect(Number.isFinite(r.part), `${nom}, ${zone}`).toBe(true);
      const dit = `${zone} : ${(r.part * 100).toFixed(2).replace('.', ',')} %`;
      // Relevé, plus jugé : au-delà de ce que la vue permettait, la ligne le dit.
      mesures.push(r.part >= permis ? `${dit} ! (${(permis * 100).toFixed(2).replace('.', ',')} % permis)` : dit);
    }
    appendFileSync(RELEVE, `${nom} (${planche})\n  ${mesures.join('\n  ')}\n`);
  });
});
