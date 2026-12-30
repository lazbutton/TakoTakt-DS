// Un sample sur son ruban : l'onde du fichier que joue un bras ou un fût, entre les deux paires de ciseaux, et ce qui y tourne.
// Le dessin est celui du Pupitre (ciseaux) ; dessous, un trait dit la boucle, sa flèche où elle revient. Sous un doigt qui
// vise, une demi-seconde seulement, autour de la coupe : une minute sur une dalle ne laisse voir aucune attaque.
import { dureeEnSecondes, FREQUENCE_VRAIE, type Echantillon, type Projet, type SampleDePiste } from '../../../modele';
import { echantillonsDuFut, sonDuSample, zoneDuMilieu } from '../../etat/serre.svelte';
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import type { Decoupe } from '../fichiers/decoupe';
import { epure } from './epure';
import type { Dessin } from './montre';

/** Le ruban sur la dalle : ses deux bouts, son haut, son bas ; ses crêtes. */
export const RUBAN = { x0: 8, x1: 119, haut: 21, bas: 41, cretes: 56 } as const;
const PLAT: readonly number[] = Array.from({ length: RUBAN.cretes }, () => 0.03);

/** Un sample déplié, une fois pour toutes. */
export interface Matiere {
  readonly secondes: number;
  /** La note qu'on y entend ; null : celle d'un fût ne se dit pas. */
  readonly racine: number | null;
  /** Il a sa boucle à lui : un son du Lab. */
  readonly tourne: boolean;
  /** Ses crêtes entre ces deux places, de 0 à 1. */
  readonly forme: (de: number, a: number) => readonly number[];
}
function deplier(x: Int16Array, canaux: number, frequence: number): Pick<Matiere, 'secondes' | 'forme'> {
  const n = Math.floor(x.length / canaux);
  const lire = (i: number): number => Math.abs(x[i * canaux] ?? 0) / 32_768;
  const cretes = (de: number, a: number): readonly number[] =>
    Array.from({ length: RUBAN.cretes }, (_, i) => {
      const au = (k: number): number => Math.floor((de + ((a - de) * k) / RUBAN.cretes) * n);
      const [d, f] = [au(i), Math.max(au(i + 1), au(i) + 1)];
      let haut = 0;
      for (let k = Math.max(d, 0); k < Math.min(f, n); k += Math.max(Math.floor((f - d) / 300), 1))
        haut = Math.max(haut, lire(k));
      return haut;
    });
  const entiere = cretes(0, 1);
  const fort = Math.max(...entiere, 1e-3);
  const faites = new Map<string, readonly number[]>();
  return {
    secondes: n / frequence,
    forme(de, a) {
      const cle = `${de} ${a}`;
      let l = faites.get(cle);
      if (l === undefined) {
        const la = de === 0 && a === 1 ? entiere : cretes(de, a);
        // De près, un passage doux se voit encore.
        const haut = Math.max(...la, fort / 8);
        l = la.map((x) => Math.max(x / haut, 0.03));
        if (faites.size > 24) faites.clear();
        faites.set(cle, l);
      }
      return l;
    },
  };
}
const depliees = new WeakMap<object, Matiere>();
const plate = (secondes: number): Matiere => ({ secondes, racine: null, tourne: false, forme: () => PLAT });
/** Le sample d'un instrument ; d'un son du Lab à plusieurs zones, celle du milieu. Un long sample qui se déplie est plat. */
export function matiereDuSample(s: SampleDePiste): Matiere {
  let m = depliees.get(s);
  if (m === undefined) {
    const lu = sonDuSample(s);
    const la = lu === null ? null : zoneDuMilieu(lu);
    if (lu === null || la === null) m = plate(1);
    else {
      const { zone, x } = la;
      const dite = { racine: zone.racine, tourne: zone.boucle > 0 };
      if (x === null) return { ...plate((zone.tete + zone.boucle) / lu.frequence), ...dite };
      m = { ...deplier(x, lu.canaux, lu.frequence), ...dite };
    }
    depliees.set(s, m);
  }
  return m;
}
export function matiereDuFut(e: Echantillon): Matiere {
  let m = depliees.get(e);
  if (m === undefined) {
    const x = echantillonsDuFut(e);
    if (x === null) return plate(dureeEnSecondes(e));
    m = { ...deplier(x, e.canaux, e.frequence), racine: null, tourne: false };
    depliees.set(e, m);
  }
  return m;
}

/** Un son découpé, en entier : ses coupes peuvent bouger, son onde reste. */
export function matiereDeLaDecoupe({ x, canaux, trames }: Decoupe): Matiere {
  if (x.length === 0) return plate(trames / FREQUENCE_VRAIE);
  let m = depliees.get(x);
  if (m === undefined) {
    m = { ...deplier(x, canaux, FREQUENCE_VRAIE), racine: null, tourne: false };
    depliees.set(x, m);
  }
  return m;
}

/** Ce qu'on garde d'un sample, tel que le ruban le montre : des centièmes. */
export interface Coupes {
  readonly debut: number;
  readonly fin: number;
  /** 1 : à l'envers. */
  readonly sens: number;
  readonly niveau: number;
  /** Où la boucle revient ; null : il ne tourne pas. */
  readonly retour: number | null;
  /** Il va d'un bout à l'autre et revient. */
  readonly rebond: boolean;
  /** Les autres coupes d'une découpe. */
  readonly autres?: readonly number[];
}

const CISEAUX = epure('ciseaux');
/** Une flèche dont la pointe est là, tournée de ce côté. */
const fleche = (T: Fine, x: number, y: number, cote: 1 | -1, n: number): void => {
  T.trait([[x - 3 * cote, y - 2], [x, y], [x - 3 * cote, y + 2]], n); // prettier-ignore
};
const LE_RUBAN: Ecran = {
  FICHE: CISEAUX.FICHE,
  dessiner(T, etat, t) {
    CISEAUX.dessiner(T, etat, t);
    const l = (part: number): number => RUBAN.x0 + (RUBAN.x1 - RUBAN.x0) * part;
    for (const part of (etat['autres'] as readonly number[] | undefined) ?? [])
      if (part >= 0 && part <= 1) T.trait([[l(part), RUBAN.haut - 2], [l(part), RUBAN.bas + 2]], 6); // prettier-ignore
    const b = etat['tour'] as { readonly de: number; readonly a: number; readonly rebond: boolean } | null | undefined;
    if (b === null || b === undefined) return;
    const x = (part: number): number => RUBAN.x0 + (RUBAN.x1 - RUBAN.x0) * Math.min(Math.max(part, 0), 1);
    const [g, d, y] = [x(b.de), x(b.a), RUBAN.bas + 3];
    const n = etat.actif < 0 ? 15 : 9;
    if (d - g > 1) T.trait([[g, y], [d, y]], n); // prettier-ignore
    if (b.de >= 0 && b.de <= 1) {
      T.trait([[g, RUBAN.haut - 2], [g, y]], n); // prettier-ignore
      if (d - g > 7) fleche(T, g, y, -1, n);
    }
    if (b.rebond && b.a >= 0 && b.a <= 1 && d - g > 14) fleche(T, d, y, 1, n);
  },
};

/** Ce que montre le ruban de près, en secondes. */
export const DE_PRES = 0.5;
/** Des secondes, comme une case les écrit et comme la dalle a la place de le faire. */
export const enSecondes = (s: number): string => (s < 9.995 ? s.toFixed(2) : s.toFixed(1));

/** Le ruban de ce sample. « autour » : de près, autour de cette coupe. */
export function leRubanDuSample(
  tranche: number,
  cle: string,
  molette: number,
  lire: (p: Projet) => { readonly matiere: Matiere; readonly coupes: Coupes } | null,
  autour?: (c: Coupes) => number,
): Dessin {
  const ecrits = (p: Projet): readonly (string | undefined)[] => {
    const l = lire(p);
    if (l === null) return [];
    const s = (x: number): string => enSecondes((l.matiere.secondes * x) / 100);
    return [s(l.coupes.debut), s(l.coupes.fin)];
  };
  return {
    page: {
      ecran: 'ciseaux',
      molette,
      tranche,
      cle: `ruban ${tranche} ${cle}`,
      etat(p) {
        const l = lire(p);
        if (l === null) return { v: [0, 100, 0, 100], forme: PLAT, lecture: -1 };
        const { matiere: m, coupes: c } = l;
        let [de, large] = [0, 1];
        if (autour !== undefined && m.secondes > DE_PRES) {
          large = DE_PRES / m.secondes;
          // Par colonnes entières : l'onde défile sans trembler.
          const colonne = large / RUBAN.cretes;
          de = Math.min(Math.max(Math.round((autour(c) / 100 - large / 2) / colonne) * colonne, 0), 1 - large);
        }
        const part = (x: number): number => (x / 100 - de) / large;
        const v = (x: number): number => Math.round(Math.min(Math.max(part(x), 0), 1) * 100);
        return {
          v: [v(c.debut), v(c.fin), c.sens, Math.round(c.niveau)],
          forme: m.forme(de, de + large),
          lecture: -1,
          ecrits: ecrits(p),
          autres: (c.autres ?? []).map(part),
          tour: c.retour === null ? null : { de: part(c.retour), a: part(c.fin), rebond: c.rebond },
        };
      },
    },
    dessin: LE_RUBAN,
    ecrits,
  };
}
