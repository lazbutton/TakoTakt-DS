// Ce que montrent et mènent les écrans d'aujourd'hui : soixante-quatre pas, quatre lettres, huit scènes. Le moteur, le projet
// et ses fichiers en ont le double depuis S730. S732 (les lettres) puis S733 (les scènes) ôteront ce fichier : ce qui s'en
// sert est ce qu'elles ont à revoir.
import {
  deNorme as versLaValeur,
  versNorme as versLaPlace,
  reglage,
  type IdReglage,
  type Reglage,
} from '../gen/registre';
import type { Operation, Pas } from '../modele';

export const PAS_A_L_ECRAN = 64;
export const LETTRES_A_L_ECRAN = 4;
export const SCENES_A_L_ECRAN = 8;

const BOUTS = new Map<string, number>([
  ['motif.longueur', PAS_A_L_ECRAN],
  ['fut_jeu.longueur', PAS_A_L_ECRAN],
  ['morceau.nb_scenes', SCENES_A_L_ECRAN],
] satisfies [IdReglage, number][]);
const MENES = new Map([...BOUTS].map(([id, max]) => [id, { ...reglage(id as IdReglage), max }]));
/** Un réglage tel que ses jauges le mènent : jusqu'où ces écrans savent le montrer. */
export const mene = (r: Reglage): Reglage => MENES.get(r.id) ?? r;
export const versNorme = (r: Reglage, v: number): number => versLaPlace(mene(r), v);
export const deNorme = (r: Reglage, place: number): number => versLaValeur(mene(r), place);

/** Ce qu'un écran règle, sans dépasser ce qu'il montre. */
export function dansLEcran(o: Operation): Operation {
  if (o.op === 'ensemble') {
    const operations = o.operations.map(dansLEcran);
    return operations.every((x, i) => x === o.operations[i]) ? o : { ...o, operations };
  }
  const bout = o.op === 'regler' ? BOUTS.get(o.adresse.id) : undefined;
  return o.op !== 'regler' || bout === undefined || o.valeur === null || o.valeur <= bout ? o : { ...o, valeur: bout };
}

const COUPES = new WeakMap<readonly Pas[], readonly Pas[]>();
/** Les pas d'une rangée que montrent ces écrans ; la même liste rend toujours la même. */
export function montres(pas: readonly Pas[]): readonly Pas[] {
  if (pas.length <= PAS_A_L_ECRAN) return pas;
  const deja = COUPES.get(pas);
  if (deja !== undefined) return deja;
  const l = pas.slice(0, PAS_A_L_ECRAN);
  COUPES.set(pas, l);
  return l;
}
