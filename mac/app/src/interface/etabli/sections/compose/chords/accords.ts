// CHORDS et CHORD : l'accord qu'on règle, le même pour l'arc et pour la flûte, et pour l'iPhone. Sans écran. Ce qui se pose
// passe par l'oreille (modele/oreille/) ou par les réglages de l'accord ; à l'arrêt, on l'entend, comme dans la palette du Mac.
//
// C'est celui de la section qu'on entend (ouSuite). Un rang est l'adresse entière (modele/suites.ts) ; ce qui se garde avec le
// morceau est sa place dans sa suite : changer de section garde la place, et ne montre jamais les accords d'une autre. Un
// geste finit sur l'accord où il a commencé, même si la section change sous le doigt. Quelle section, et qui d'autre joue
// les mêmes : laSection ; lui donner les siens : mettreAPart.
import { NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
import {
  accordsDeLaSuite,
  accordsEntendus,
  auMorceau,
  detacher,
  IMPULSIONS,
  lesSections,
  nombreDAccords as nombreDansLaSuite,
  oreille,
  placeDeSuite,
  rangDAccord,
  scenesDeLaSuite,
  suiteDeLaScene,
  valeurParmi,
  vueDUnTrait,
  type PlaceDeSuite,
  type Projet,
} from '../../../../../modele';
import { atelier } from '../../../../etat/atelier.svelte';
import { etabli } from '../../../../etat/etabli.svelte';
import { ouSection, ouSuite } from '../../../../etat/suite.svelte';
import { ecouter } from '../../../../modes/tiroirs/accords/palette/ecoute';
import { nomsDesScenes } from '../../../../pupitre/morceau';
import {
  pageDUnAccord,
  qualiteDuType,
  typeDeLaQualite,
  TYPES_DE_LA_FLUTE,
  type Direct,
  type Page,
} from '../../../../pupitre/pages';
import { CHORDS as T } from '../../../../textes/bras-chords';
import { tourner, type Molette, type MoletteLibre } from '../../../brique';

/** L'arc en montre quatre à la fois. */
export const PAR_PAGE = 4;
/** Lequel on règle, gardé avec le morceau sous le nom de l'arc. */
const CLE = 'arc';

/** Une double croche, en impulsions. */
const PAS = IMPULSIONS.noire / 4;
const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** Combien en a la section qu'on entend. */
export const nombreDAccords = (p: Projet): number => nombreDansLaSuite(p, ouSuite().suite);
/** La place, dans sa suite, de l'accord qu'on règle ; et son rang entier. */
export const placeChoisie = (): number => borne(etabli.quelDe(CLE), 0, nombreDAccords(atelier.projet) - 1);
export const rangChoisi = (): number => rangDAccord(ouSuite().suite, placeChoisie());

/** Un geste (son numéro) tient l'accord où il a commencé. */
let tenu = { geste: NaN, rang: 0 };
function rangDuGeste(geste: number): number {
  if (tenu.geste !== geste) tenu = { geste, rang: rangChoisi() };
  return tenu.rang;
}

/** Fait entendre l'accord qu'on règle ; en lecture, le morceau le dit. */
function faireEntendre(): void {
  const accord = atelier.projet.morceau.accords[rangChoisi()];
  if (!atelier.joue && accord !== undefined) ecouter(accord);
}
/** L'accord à cette place de la section qu'on entend ; passé un bout, celui du bout. */
export function choisirLaPlace(k: number, { muet = false } = {}): void {
  const vers = borne(k, 0, nombreDAccords(atelier.projet) - 1);
  if (vers !== placeChoisie()) etabli.regler(CLE, vers);
  if (!muet) faireEntendre();
}
/** Celui de ce rang entier. */
export const choisir = (rang: number, options: { muet?: boolean } = {}): void =>
  choisirLaPlace(rang % NOMBRES.accords, options);

// --- La section ----------------------------------------------------------------------------------------------------------

export interface SectionEcrite {
  readonly rang: number;
  readonly nom: string;
  /** Les noms des autres qui jouent les mêmes accords ; aucun : ils sont à elle. */
  readonly avec: readonly string[];
}
/** Celle dont on écrit les accords : celle qu'on entend. null : le morceau n'en a qu'une, il n'y a rien à en dire. */
export function laSection(p: Projet): SectionEcrite | null {
  const sections = lesSections(p);
  const rang = Math.min(ouSection(), sections.length - 1);
  if (sections.length < 2) return null;
  const noms = nomsDesScenes(p);
  const avec = scenesDeLaSuite(p, suiteDeLaScene(p, rang)).flatMap((s) => (s === rang ? [] : [noms[s] ?? '']));
  return { rang, nom: noms[rang] ?? '', avec };
}
/** Avec qui elle les partage, en toutes lettres si cela tient, sinon combien elles sont ; et, si rien de cela ne tient, le
 * plus court. */
export function avecQui({ avec }: SectionEcrite, tient: (dit: string) => boolean): string {
  if (avec.length === 0) return T.seule;
  const [noms, autres] = [avec.join(' · '), T.autres(avec.length)];
  return [T.aussi(noms), T.aussi(autres), T.plus(noms), T.plus(autres)].find(tient) ?? T.plus(String(avec.length));
}
/** Lui donne ses accords à elle, d'un seul « défaire » : on entend les mêmes, et plus aucune autre ne change avec elle.
 * L'accord qu'on réglait le reste, où que sa copie l'ait mis. Rend faux si elle avait déjà les siens. */
export function mettreAPart(scene = ouSection()): boolean {
  const p = atelier.projet;
  const operation = detacher(p, scene);
  if (operation === null) return false;
  const rang = rangChoisi();
  const vers = accordsEntendus(p, scene).findIndex((x) => x.rang === rang);
  atelier.faire(operation);
  if (scene === ouSection()) choisirLaPlace(vers, { muet: true });
  return true;
}

/** La flûte, sur un accord d'une suite : son dessin ne sait compter que la suite A, on la lui donne à cette place. */
export function flute(ou: PlaceDeSuite, place: number, molette: number): Page {
  const page = pageDUnAccord(place, molette);
  const vue = (p: Projet): Projet => vueDUnTrait(p, { suite: ou.suite, depuis: 0, motifs: 0 });
  const la = <D extends { readonly pas: number }>(d: D): D =>
    ou.depuis === 0 ? d : { ...d, pas: Math.max(d.pas - ou.depuis / PAS, 0) };
  const { pas } = page;
  return {
    ...page,
    cle: ou.suite === 0 ? page.cle : `${page.cle} ${ou.suite}`,
    etat: (p, d) => page.etat(vue(p), la(d)),
    ...(pas === undefined ? {} : { pas: (p: Projet, d: Direct) => pas(vue(p), la(d)) }),
  };
}
/** Celle de l'accord qu'on règle. */
export const fluteChoisie = (molette: number): Page => flute(ouSuite(), placeChoisie(), molette);
/** Celle de cette scène, à son premier accord. */
export const fluteDeLaScene = (p: Projet, scene: number): Page =>
  flute({ ...placeDeSuite(p, scene, 0), depuis: scene === ouSection() ? ouSuite().depuis : 0 }, 0, -1);

/** Le rang de l'accord qui joue à ce pas du morceau (des doubles croches), dans la suite de la section qu'on entend ; la
 * progression tourne. */
export function rangAuPas(p: Projet, pas: number): number {
  const ou = ouSuite();
  const premier = rangDAccord(ou.suite, 0);
  const durees = accordsDeLaSuite(p, ou.suite).map((a) => 4 * valeurParmi(a, reglage('accord.duree')));
  const total = durees.reduce((s, x) => s + x, 0);
  let reste = total > 0 ? Math.max(pas - ou.depuis / PAS, 0) % total : 0;
  for (const [k, x] of durees.entries()) {
    if (reste < x) return premier + k;
    reste -= x;
  }
  return premier;
}

/** Tire la corde jusqu'à cette tension : l'accord de la tonalité qui s'en approche le plus. */
export function tendre(tension: number, geste: number): void {
  const rang = rangDuGeste(geste);
  const a = oreille.accordALaTension(atelier.projet, tension);
  if (a === null) return;
  const lu = (id: 'accord.fondamentale' | 'accord.qualite'): number => atelier.valeur(auMorceau(id, rang));
  if (lu('accord.fondamentale') === a.fondamentale && lu('accord.qualite') === a.qualite) return;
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
  const mener = (vers: (ici: number) => number, geste: number): void => {
    const a = auMorceau(id, rangDuGeste(geste));
    const ici = atelier.valeur(a);
    const v = vers(ici);
    if (v === ici) return;
    atelier.regler(a, v, geste);
    faireEntendre();
  };
  return {
    choix: true,
    tourner: (crans, geste) => mener((ici) => tourner(r, ici, crans), geste),
    toucher: (_deux, geste) => mener((ici) => (ici >= r.max ? r.min : ici + 1), geste),
  };
}
/** TYPE : le dessin en a douze, l'app trente et une ; un accord d'un type que le dessin confond garde le sien tant qu'on n'y
 * touche pas. */
function duType(): MoletteLibre {
  const mener = (crans: number, tour: boolean, geste: number): void => {
    const a = auMorceau('accord.qualite', rangDuGeste(geste));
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
    tourner: (crans) => choisirLaPlace(placeChoisie() + crans),
    toucher: () => choisirLaPlace((placeChoisie() + 1) % nombreDAccords(atelier.projet)),
  },
  duReglage('accord.fondamentale'),
  duType(),
  duReglage('accord.renversement'),
];
