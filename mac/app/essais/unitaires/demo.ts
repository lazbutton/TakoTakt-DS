// La vraie démo de la DS : son vidage par le moteur, et son fichier (mac/contrats/vecteurs/import/).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ICI = join(import.meta.dirname, '..', '..', '..', 'contrats', 'vecteurs', 'import');
export const DEMO = JSON.parse(readFileSync(join(ICI, 'demo.json'), 'utf8')) as Record<string, unknown>;
export const DEMO_SDS = new Uint8Array(readFileSync(join(ICI, 'demo.sds')));
