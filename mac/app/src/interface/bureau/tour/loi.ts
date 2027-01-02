// Les lois du tour en six gestes (S829), sans écran : ses étapes, ce que chacune montre, quand son geste est fait, et
// où se pose sa carte. Les cibles se visent par leur nom : elles sont les mêmes d'un écran à l'autre.
import type { Boite } from '../place';
import type { Point } from '../souris';

export const ETAPES = ['lire', 'ecrire', 'son', 'reglage', 'section', 'exporter'] as const;
export type Etape = (typeof ETAPES)[number];

/** Les noms qu'une étape montre : le premier qui est à l'écran. « … * » : ce qui commence ainsi, dans le panneau de
 * droite. Les derniers de chaque liste sont le chemin, quand la page ouverte n'a pas la chose : les notes
 * derrière tout le son, COMPOSE depuis MIX ou LIVE, COMPO quand c'est l'ancienne page qu'on montre. */
export const VISEES: Readonly<Record<Etape, readonly string[]>> = {
  lire: ['lecture'],
  ecrire: ['grille', 'rendre les notes', 'COMPOSE', 'COMPO'],
  son: ['son d’après', 'la banque de sons', 'COMPOSE', 'COMPO'],
  reglage: ['réglage *', 'COMPOSE', 'COMPO'],
  section: ['section 1', 'scène 2', 'LIVE'],
  exporter: ['exporter', 'EXPORT THE SONG', 'MIX'],
};

export interface Vise extends Boite {
  readonly nom: string;
}
/** Sur MIX, « Export » n'est là qu'une fois choisie la tranche de ce qui sort : elle se montre avant. Ailleurs, le même
 * fader (celui de LIVE) ne mène à rien. */
export const SUR_MIX = 'volume ALL';

/** La cible que montre cette étape, parmi celles de l'écran ; « droite » : où commence le panneau de droite ; « lieu » :
 * la page ouverte. */
export function viser(cibles: readonly Vise[], etape: Etape, droite: number, lieu: string): Vise | null {
  const noms = VISEES[etape];
  const ici = etape === 'exporter' && lieu === 'mix' ? [...noms.slice(0, -1), SUR_MIX] : noms;
  for (const nom of ici) {
    let la: Vise | undefined;
    if (nom.endsWith('*')) {
      const debut = nom.slice(0, -1);
      // La plus haute : les molettes du son avant les lignes d'un effet.
      la = cibles.filter((q) => q.x >= droite && q.nom.startsWith(debut)).sort((a, b) => a.y - b.y || a.x - b.x)[0];
      // La dernière posée est dessus.
    } else la = cibles.findLast((q) => q.nom === nom);
    if (la !== undefined) return { nom: la.nom, x: la.x, y: la.y, l: la.l, h: la.h };
  }
  return null;
}

/** Ce qu'on regarde de l'app pour savoir si un geste est fait. */
export interface Releve {
  readonly joue: boolean;
  /** Les notes et les frappes de tous les bras. */
  readonly pas: string;
  /** Le son de chaque bras. */
  readonly sons: string;
  /** Tout ce qui se règle, sans les notes. */
  readonly reglages: string;
  /** La scène qu'on a demandée et qu'on n'entend pas encore ; null : aucune. */
  readonly demandee: number | null;
  /** À l'arrêt : la scène d'où l'on repartira. */
  readonly reprise: number;
  /** La section que montre COMPOSE ; null : on n'y est pas. */
  readonly section: number | null;
  readonly exporte: boolean;
}

/** Le geste de cette étape est-il fait, depuis ce qu'on a relevé en y arrivant ? */
export function faite(etape: Etape, avant: Releve, ici: Releve): boolean {
  switch (etape) {
    case 'lire':
      return ici.joue && !avant.joue;
    case 'ecrire':
      return ici.pas !== avant.pas;
    case 'son':
      return ici.sons !== avant.sons;
    case 'reglage':
      // Un autre son apporte ses réglages : ce n'est pas avoir tourné une molette.
      return ici.sons === avant.sons && ici.reglages !== avant.reglages;
    case 'section':
      return (
        (ici.demandee !== null && ici.demandee !== avant.demandee) ||
        (!ici.joue && !avant.joue && ici.reprise !== avant.reprise) ||
        (ici.section !== null && avant.section !== null && ici.section !== avant.section)
      );
    case 'exporter':
      return ici.exporte;
  }
}

const borne = (v: number, de: number, a: number): number => Math.min(Math.max(v, de), Math.max(de, a));

/** Le bord de la fenêtre qu'une carte laisse libre. */
const BORD = 8;

/**
 * Où se pose la carte, de « l » sur « h », à « ecart » de ce qu'elle montre, sans le couvrir : sous ce qui est en haut
 * (un mot de la barre, une section) ; au-dessus d'une chose large comme la grille ; sinon à sa gauche, à sa droite,
 * dessous, dessus. Une chose trop grande pour cela la garde dans son coin du bas. « dessousDAbord » : ce qui a des
 * voisins sur sa ligne (« Export » et « Close »).
 */
export function poserLaCarte(
  q: Boite,
  fenetre: { readonly L: number; readonly H: number; readonly barre: number },
  l: number,
  h: number,
  ecart: number,
  dessousDAbord = false,
): Boite {
  const { L, H } = fenetre;
  const enTravers = borne(q.x + q.l / 2 - l / 2, BORD, L - l - BORD);
  const enLong = borne(q.y + q.h / 2 - h / 2, BORD, H - h - BORD);
  const gauche = { x: q.x - ecart - l, y: enLong };
  const droite = { x: q.x + q.l + ecart, y: enLong };
  const dessous = { x: enTravers, y: q.y + q.h + ecart };
  const dessus = { x: enTravers, y: q.y - ecart - h };
  // De côté, le trait d'une chose du haut barrerait ses voisines, et la carte d'une chose large cacherait ses lignes.
  const places =
    dessousDAbord || q.y < H / 4
      ? [dessous, gauche, droite, dessus]
      : q.l > 1.5 * l
        ? [dessus, gauche, droite, dessous]
        : [gauche, droite, dessous, dessus];
  const tient = places.find((p) => p.x >= BORD && p.y >= BORD && p.x + l <= L - BORD && p.y + h <= H - BORD);
  const coin = {
    x: borne(q.x + q.l - l - ecart / 2, BORD, L - l - BORD),
    y: borne(q.y + q.h - h - ecart / 2, BORD, H - h - BORD),
  };
  return { ...(tient ?? coin), l, h };
}

/** Le trait qui montre : du bord de la carte au bord de la chose. */
export function leTrait(carte: Boite, q: Boite): readonly [Point, Point] {
  const dans = (x: number, y: number, b: Boite): Point => ({
    x: borne(x, b.x, b.x + b.l),
    y: borne(y, b.y, b.y + b.h),
  });
  const de = dans(q.x + q.l / 2, q.y + q.h / 2, carte);
  return [de, dans(de.x, de.y, q)];
}
