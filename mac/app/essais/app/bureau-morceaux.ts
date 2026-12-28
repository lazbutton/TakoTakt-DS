// Une trentaine de morceaux de la DS pour la nouvelle fenêtre : ceux du dépôt, et d'autres tirés d'eux, à la graine près.
// On change des octets dans le fichier lui-même (le nom, le tempo, la gamme, les pas, les réglages des sons), et c'est
// « atelier-moteur --importer » qui le relit, avec le code du jeu : ce qu'il refuse n'en est pas un.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { allumerLeContinu, avecLesMacrosDOffice, importerProjet, type Projet } from '../../src/modele';
import { MOTEUR } from './lancer';

const RACINE = join(import.meta.dirname, '../../../..');
export const DU_DEPOT = [
  'mac/contrats/vecteurs/import/demo.sds',
  'mac/contrats/vecteurs/import/samples.sds',
  'morceaux/red_blue.sds',
  'morceaux/moon_and_it_went_like.sds',
  'essais/references/demo_v9.sds',
  'essais/references/projet_v8.sds',
] as const;

/** Le nom, 24 octets ; le tempo, sur deux ; le swing, la tonique, le mode ; les pistes commencent plus loin
 * (source/coeur/projet.h). */
const [NOM, TEMPO, SWING, TONIQUE, MODE, PISTES] = [8, 32, 34, 35, 36, 144] as const;
const NOMS = ['Tekno 3', 'été', 'A', 'Un nom qui prend tout', '***', 'NUIT 2'];

export interface MorceauDeLaDs {
  readonly nom: string;
  readonly projet: Projet;
}
export function morceauxDeLaDs(dossier: string, combien = 30): MorceauDeLaDs[] {
  mkdirSync(dossier, { recursive: true });
  let g = 20261228;
  const al = (n: number): number => ((g = (g * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
  const lus: MorceauDeLaDs[] = [];
  const lire = (nom: string, sds: Uint8Array): void => {
    const chemin = join(dossier, `${nom}.sds`);
    writeFileSync(chemin, sds);
    const dit = execFileSync(MOTEUR, ['--importer', chemin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const vidage = JSON.parse(dit) as Record<string, unknown>;
    lus.push({ nom, projet: avecLesMacrosDOffice(allumerLeContinu(importerProjet(vidage, sds))) });
  };
  for (const f of DU_DEPOT) lire(basename(f, '.sds'), new Uint8Array(readFileSync(join(RACINE, f))));
  for (let essai = 0; lus.length < combien && essai < 10 * combien; essai++) {
    const de = DU_DEPOT[essai % DU_DEPOT.length] ?? DU_DEPOT[0];
    const o = new Uint8Array(readFileSync(join(RACINE, de)));
    o.fill(0, NOM, NOM + 24);
    o.set(new TextEncoder().encode(NOMS[al(NOMS.length)]).slice(0, 23), NOM);
    const tempo = 60 + al(140);
    o.set([tempo & 255, tempo >> 8], TEMPO);
    o[SWING] = 50 + al(26);
    o[TONIQUE] = al(12);
    o[MODE] = al(2);
    for (let i = 0; i < 200; i++) o[PISTES + al(o.length - PISTES)] = al(100);
    try {
      lire(`tire-${essai}`, o);
    } catch {
      // Le jeu lui-même n'en veut pas.
    }
  }
  return lus;
}
