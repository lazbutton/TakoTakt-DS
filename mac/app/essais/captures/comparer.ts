// TakoTakt Atelier : compare une capture de l'app à sa maquette (mac/maquettes/*.png), pixel par
// pixel (pngjs, pixelmatch).
//
//   const r = comparerAMaquette('build/captures/son.png', 'Main');
//   expect(r.part).toBeLessThan(0.02);
//
// Une capture se prend par capturePage, fenêtre cachée, à une image par pixel (le mode d'essai de
// l'app) : les maquettes sont photographiées de la même façon, par le même moteur de rendu.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

import type { PlancheGrille } from '../../src/interface/galerie/grille/types.ts';
import type { PlancheCompo } from '../../src/interface/modes/vues.ts';

/** Le dossier des photos de référence. */
export const MAQUETTES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'maquettes');

/** Les neuf planches : huit écrans de 1440 × 900 et la planche de style. */
export const PLANCHES = [
  'Main',
  'Modulation',
  'Effets',
  'Sonotheque',
  'Batterie',
  'Pas',
  'Mixage',
  'Importer',
  'Style',
] as const;
export type Planche = (typeof PLANCHES)[number];
/** Le second jeu : les 29 planches de la nouvelle interface, dans mac/maquettes/grille/. Elles se nomment
 * « grille/Main » ; leurs noms : PLANCHES_GRILLE de src/interface/galerie/grille/types.ts. */
export type { PlancheGrille };
/** Le troisième : les 17 planches de la fenêtre à deux modes, dans mac/maquettes/compo/. Elles se nomment
 * « compo/Compo » ; leurs noms, et la taille de fenêtre où chacune se photographie (1440 × 900, 1920 × 1080 ou
 * 2560 × 1440) : PLANCHES_COMPO et tailleDeLaPlanche de src/interface/modes/vues.ts. */
export type { PlancheCompo };
/** Toute planche à laquelle une capture se compare. */
export type UnePlanche = Planche | PlancheGrille | PlancheCompo;

/** Une part de l'image : en pixels, depuis le coin en haut à gauche. */
export interface Zone {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface Options {
  /** Ne compare que cette part des deux images. */
  zone?: Zone;
  /** L'écart de teinte toléré pour un pixel, de 0 (aucun) à 1 ; 0,1 si rien n'est dit. */
  seuil?: number;
  /** Où écrire l'image des écarts (en rouge), pour la regarder. */
  ecarts?: string;
}

export interface Ecart {
  largeur: number;
  hauteur: number;
  /** Le nombre de pixels qui diffèrent. */
  differents: number;
  /** Leur part, de 0 à 1. */
  part: number;
}

function decouper(image: PNG, zone: Zone | undefined): PNG {
  if (zone === undefined) return image;
  if (zone.x < 0 || zone.y < 0 || zone.x + zone.largeur > image.width || zone.y + zone.hauteur > image.height) {
    throw new Error(`la zone sort de l'image (${image.width} × ${image.height})`);
  }
  const part = new PNG({ width: zone.largeur, height: zone.hauteur });
  PNG.bitblt(image, part, zone.x, zone.y, zone.largeur, zone.hauteur, 0, 0);
  return part;
}

/** Compare deux images PNG de même taille (ou la même zone des deux). */
export function comparer(capture: Buffer, reference: Buffer, options: Options = {}): Ecart {
  const a = decouper(PNG.sync.read(capture), options.zone);
  const b = decouper(PNG.sync.read(reference), options.zone);
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`tailles différentes : ${a.width} × ${a.height} contre ${b.width} × ${b.height}`);
  }
  const ecarts = new PNG({ width: a.width, height: a.height });
  const differents = pixelmatch(a.data, b.data, ecarts.data, a.width, a.height, { threshold: options.seuil ?? 0.1 });
  if (options.ecarts !== undefined) {
    mkdirSync(dirname(options.ecarts), { recursive: true });
    writeFileSync(options.ecarts, PNG.sync.write(ecarts));
  }
  return { largeur: a.width, hauteur: a.height, differents, part: differents / (a.width * a.height) };
}

/** Compare une capture (un fichier PNG) à la photo d'une maquette. */
export function comparerAMaquette(capture: string, planche: UnePlanche, options: Options = {}): Ecart {
  return comparer(readFileSync(capture), readFileSync(join(MAQUETTES, `${planche}.png`)), options);
}

/** La taille de la photo d'une maquette : celle de la fenêtre à photographier pour s'y comparer. */
export function tailleDeLaMaquette(planche: UnePlanche): readonly [number, number] {
  const entete = readFileSync(join(MAQUETTES, `${planche}.png`)).subarray(16, 24);
  return [entete.readUInt32BE(0), entete.readUInt32BE(4)];
}
