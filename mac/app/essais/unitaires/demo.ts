// La vraie démo de la DS : son vidage par le moteur, et son fichier (mac/contrats/vecteurs/import/).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ICI = join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs', 'import');
export const DEMO = JSON.parse(readFileSync(join(ICI, 'demo.json'), 'utf8')) as Record<string, unknown>;
export const DEMO_SDS = new Uint8Array(readFileSync(join(ICI, 'demo.sds')));

/** La même, telle que l'écrivait une DS d'avant les samples : sa version 7, 2 736 octets. Prise à celle de la version 9
 * (essais/references/ : ses patchs avaient 40 réglages), qui ne faisait que suivre ces octets-là, sa version et sa taille
 * à part (source/coeur/projet.c). */
const REFERENCES = join(ICI, '..', '..', '..', '..', 'essais', 'references');
export const DEMO_SDS_7 = new Uint8Array(readFileSync(join(REFERENCES, 'demo_v9.sds'))).slice(0, 2736);
DEMO_SDS_7.set([7, 0, 2736 & 255, 2736 >> 8], 4);
const DEPUIS = [
  'samples',
  'samples2',
  'samples_futs',
  'grains',
  'places',
  'envers',
  'etouffe',
  'echo_grain',
  'avec_sample',
];
export const DEMO_7: Record<string, unknown> = {
  ...Object.fromEntries(Object.entries(DEMO).filter(([champ]) => !DEPUIS.includes(champ))),
  version: 7,
};
