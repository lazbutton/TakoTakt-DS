// Chaque écran contre sa maquette, en entier (S42) : ce que mesure chaque zone de cadre.test.ts, et ce qui diffère
// hors de toutes ses zones, que rien ne comparait. Écrit le relevé dans build/ecarts-maquettes.txt.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, VUES_DU_CADRE, type GalerieOuverte } from '../../outils/galerie';
import { comparerAMaquette, MAQUETTES, type Planche, type Zone } from '../captures/comparer';
import { BUILD } from './parcours';

const DOSSIER = join(BUILD, `maquettes-${process.pid}`);
const PLANCHES = [...new Set(VUES_DU_CADRE.map((v) => v.planche))];
/** Ce qui diffère hors de toute zone, en part de l'image. Partout : les trois ronds de la fenêtre (272 points), que
 * macOS dessine et que la page n'a pas. Ailleurs qu'à Main, à Importer et au Mixage : la barre et la colonne, dont
 * cadre.test.ts dit les écarts, et la molette de modulation, à zéro. */
const AILLEURS: Readonly<Record<Planche, number>> = {
  Main: 0.0003,
  Importer: 0.0003,
  Mixage: 0.0003,
  Modulation: 0.0012,
  Effets: 0.0012,
  // Deux frappes de plus au motif de la carte Batterie : la vraie démo.
  Batterie: 0.0008,
  // La touche que joue la lecture : la maquette l'allume, l'app n'allume que ce qu'on tient à la main.
  Pas: 0.0022,
  // Une autre note tenue (C4 pour D4) : la scène de la galerie.
  Sonotheque: 0.0032,
  Style: 0,
};
let g: GalerieOuverte;
const lignes: string[] = [];

beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  await construireGalerie(DOSSIER);
  g = await lancerGalerie(DOSSIER);
});
afterAll(async () => {
  await g.fermer();
  writeFileSync(join(BUILD, '..', 'ecarts-maquettes.txt'), `${lignes.join('\n')}\n`);
});

const pourCent = (part: number): string => `${(100 * part).toFixed(2).replace('.', ',')} %`;

/** Les pixels qui diffèrent hors de ces zones, et où ils sont : des pavés de 40 points, du plus chargé au moins. */
function ailleurs(photo: string, planche: Planche, zones: readonly Zone[], ecarts: string) {
  const a = PNG.sync.read(readFileSync(photo));
  const b = PNG.sync.read(readFileSync(join(MAQUETTES, `${planche}.png`)));
  for (const z of zones)
    for (let y = z.y; y < z.y + z.hauteur; y++)
      a.data.copy(b.data, 4 * (y * a.width + z.x), 4 * (y * a.width + z.x), 4 * (y * a.width + z.x + z.largeur));
  const d = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, d.data, a.width, a.height, { threshold: 0.1, diffMask: true });
  writeFileSync(ecarts, PNG.sync.write(d));
  const paves = new Map<string, number>();
  for (let i = 0; i < a.width * a.height; i++)
    if ((d.data[4 * i + 3] ?? 0) > 0) {
      const cle = `${40 * Math.floor((i % a.width) / 40)},${40 * Math.floor(i / a.width / 40)}`;
      paves.set(cle, (paves.get(cle) ?? 0) + 1);
    }
  return { part: n / (a.width * a.height), n, paves: [...paves].sort((x, y) => y[1] - x[1]) };
}

describe('chaque planche, en entier', () => {
  it.each(PLANCHES)('%s', async (planche) => {
    const zones: Zone[] = [];
    let premiere = '';
    lignes.push(planche);
    for (const v of VUES_DU_CADRE.filter((x) => x.planche === planche)) {
      await g.ouvrir(v.vue);
      await g.executer(POSEE);
      await g.executer(`document.querySelectorAll('.gabarit').forEach((e) => e.remove())`);
      const photo = join(DOSSIER, `${v.vue}.png`);
      await g.photographier(photo);
      if (premiere === '') premiere = photo;
      for (const [nom, zone] of Object.entries(v.zones)) {
        const r = comparerAMaquette(photo, planche, { zone });
        lignes.push(`  ${nom.padEnd(44)} ${pourCent(r.part).padStart(8)}`);
        zones.push(zone);
      }
    }
    const reste = ailleurs(premiere, planche, zones, join(DOSSIER, `${planche}-ailleurs.png`));
    lignes.push(
      `  ${'(hors de toute zone)'.padEnd(44)} ${pourCent(reste.part).padStart(8)}   ${reste.n} px : ${reste.paves
        .slice(0, 12)
        .map(([c, n]) => `${c} (${n})`)
        .join(' ; ')}`,
    );
    expect(await g.erreurs()).toEqual([]);
    expect(reste.part, `${planche}, hors de toute zone`).toBeLessThan(AILLEURS[planche]);
  });

  it('dans la plus petite fenêtre, chaque écran se photographie', async () => {
    for (const { vue } of VUES_DU_CADRE) {
      await g.ouvrir(vue, 1180, 760);
      await g.executer(POSEE);
      await g.photographier(join(DOSSIER, `${vue}-petit.png`), 1180, 760);
      expect(await g.executer<number>('document.documentElement.scrollWidth - innerWidth'), vue).toBeLessThanOrEqual(0);
    }
    expect(await g.erreurs()).toEqual([]);
  });
});
