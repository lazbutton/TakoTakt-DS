// CHORDS et CHORD : l'accord du morceau qu'on règle, le même pour l'arc et pour la flûte. Sans écran. Ce qui se pose passe
// par l'oreille (modele/oreille/) ou par les réglages de l'accord ; à l'arrêt, on l'entend, comme dans la palette du Mac.
import { reglage, type IdReglage } from '../../../../../gen/registre';
import {
  accordsDeLaSuite,
  auMorceau,
  oreille,
  rangDAccord,
  valeurDe,
  valeurParmi,
  type Projet,
} from '../../../../../modele';
import { atelier } from '../../../../etat/atelier.svelte';
import { etabli } from '../../../../etat/etabli.svelte';
import { ouSuite } from '../../../../etat/suite.svelte';
import { ecouter } from '../../../../modes/tiroirs/accords/palette/ecoute';
import { qualiteDuType, typeDeLaQualite, TYPES_DE_LA_FLUTE } from '../../../../pupitre/pages';
import { tourner, type Molette, type MoletteLibre } from '../../../brique';

/** L'arc en montre quatre à la fois. */
export const PAR_PAGE = 4;
/** Lequel on règle, gardé avec le morceau sous le nom de l'arc. */
const CLE = 'arc';

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const nombreDAccords = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_accords'));
/** Le rang de l'accord qu'on règle. */
export const rangChoisi = (): number => borne(etabli.quelDe(CLE), 0, nombreDAccords(atelier.projet) - 1);

/** Fait entendre l'accord qu'on règle ; en lecture, le morceau le dit. */
function faireEntendre(): void {
  const accord = atelier.projet.morceau.accords[rangChoisi()];
  if (!atelier.joue && accord !== undefined) ecouter(accord);
}
export function choisir(rang: number, { muet = false } = {}): void {
  const vers = borne(rang, 0, nombreDAccords(atelier.projet) - 1);
  if (vers !== rangChoisi()) etabli.regler(CLE, vers);
  if (!muet) faireEntendre();
}

/** Le rang de l'accord qui joue à ce pas du morceau (des doubles croches), dans la suite de la section qu'on entend ; la
 * progression tourne. */
export function rangAuPas(p: Projet, pas: number): number {
  const ou = ouSuite();
  const premier = rangDAccord(ou.suite, 0);
  const durees = accordsDeLaSuite(p, ou.suite).map((a) => 4 * valeurParmi(a, reglage('accord.duree')));
  const total = durees.reduce((s, x) => s + x, 0);
  let reste = total > 0 ? Math.max(pas - ou.depuis / 6, 0) % total : 0;
  for (const [k, x] of durees.entries()) {
    if (reste < x) return premier + k;
    reste -= x;
  }
  return premier;
}

/** Tire la corde jusqu'à cette tension : l'accord de la tonalité qui s'en approche le plus. */
export function tendre(tension: number, geste: number): void {
  const rang = rangChoisi();
  const a = oreille.accordALaTension(atelier.projet, tension);
  const ici = oreille.lesAccords(atelier.projet)[rang];
  if (a === null || (ici?.fondamentale === a.fondamentale && ici.qualite === a.qualite)) return;
  atelier.faire(oreille.poserLAccord(rang, a), geste);
  faireEntendre();
}
/** Prend l'accord que l'app essaierait à cette place. */
export function prendre(): void {
  const x = oreille.accordQuiIraitMieux(atelier.projet, rangChoisi());
  if (x === null) return;
  atelier.faire(x.operation);
  faireEntendre();
}

// --- La flûte : l'accord exact -----------------------------------------------------------------------------------------

/** Une molette d'un réglage de l'accord : on l'entend quand elle change. */
function duReglage(id: IdReglage): MoletteLibre {
  const r = reglage(id);
  const ecrire = (v: number, geste: number): void => {
    const a = auMorceau(id, rangChoisi());
    if (atelier.valeur(a) === v) return;
    atelier.regler(a, v, geste);
    faireEntendre();
  };
  const ici = (): number => atelier.valeur(auMorceau(id, rangChoisi()));
  return {
    choix: true,
    tourner: (crans, geste) => ecrire(tourner(r, ici(), crans), geste),
    toucher: (_deux, geste) => ecrire(ici() >= r.max ? r.min : ici() + 1, geste),
  };
}
/** TYPE : le dessin en a douze, l'app trente et une ; un accord d'un type que le dessin confond garde le sien tant qu'on n'y
 * touche pas. */
function duType(): MoletteLibre {
  const mener = (crans: number, tour: boolean, geste: number): void => {
    const a = auMorceau('accord.qualite', rangChoisi());
    const avant = typeDeLaQualite(atelier.valeur(a));
    const vers = tour ? (avant + crans) % TYPES_DE_LA_FLUTE : borne(avant + crans, 0, TYPES_DE_LA_FLUTE - 1);
    if (vers === avant) return;
    atelier.regler(a, qualiteDuType(vers), geste);
    faireEntendre();
  };
  return {
    choix: true,
    tourner: (crans, geste) => mener(crans, false, geste),
    toucher: (_deux, geste) => mener(1, true, geste),
  };
}
/** CHORD, ROOT, TYPE, INVERSION. Le premier choisit lequel : il n'écrit rien au morceau. */
export const molettesDeLaFlute = (): readonly Molette[] => [
  {
    choix: true,
    tourner: (crans) => choisir(rangChoisi() + crans),
    toucher: () => choisir((rangChoisi() + 1) % nombreDAccords(atelier.projet)),
  },
  duReglage('accord.fondamentale'),
  duType(),
  duReglage('accord.renversement'),
];
