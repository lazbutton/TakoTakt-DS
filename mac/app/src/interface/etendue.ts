// Ce que montrent et mènent les écrans restés à soixante-quatre pas, quatre lettres et huit scènes : l'ancienne fenêtre du
// Mac (modes/, composants/) et l'établi de l'iPad (etabli/). Les bras de l'iPhone (S732) et la fenêtre du Mac (S733, bureau/)
// montrent les cent vingt-huit pas, les huit lettres et les seize scènes du projet : ils n'importent rien d'ici. L'établi n'aligne aussi que huit kits.
import {
  deNorme as versLaValeur,
  versNorme as versLaPlace,
  reglage,
  type IdReglage,
  type Reglage,
} from '../gen/registre';
import type { Pas } from '../modele';

export const PAS_A_L_ECRAN = 64;
export const LETTRES_A_L_ECRAN = 4;
export const SCENES_A_L_ECRAN = 8;
/** La rangée de KIT, à l'établi. */
export const KITS_A_L_ECRAN = 8;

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
