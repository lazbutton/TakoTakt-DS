// Ce que montrent les deux écrans de MOTION : le bateau et la marionnette du Pupitre, tels que ../../../../../pupitre/pages.ts
// les donne à la mini-fenêtre, avec ce que l'établi a de plus à en dire : les quatre LFO sous leur nom, un lien là où le
// morceau a plusieurs fils, une vitesse libre en hertz, et ce que le moteur fait en ce moment.
import type { Projet } from '../../../../../../modele';
import type { Modulations } from '../../../../../etat/regards.svelte';
import { rangDuChoix, pageDe, pageDUnFil, type Page } from '../../../../../pupitre/pages';
import { ECRANS } from '../../../../../pupitre/ecrans/tous.js';
import { MOTION as T } from '../../../../../textes/etabli-motion';
import { courbeDe, ecrite, lienDe, LFOS, liensDe, nomDeLaSource, quantiteDe, rangDeLaSource, type Lien } from './liens';
import {
  estDessine,
  hertz,
  motDeLaVitesse,
  pasDeLaMarionnette,
  pasDuBateau,
  rangDeLaVitesse,
  Suite,
  tempsDe,
} from './lfo';

/** START, sa dernière place : une seule passe par note. */
const UNE_FOIS = 3;
const lfoDe = (k: number): (typeof LFOS)[number] => LFOS[k] ?? 'lfo1';
/** Le bateau n'a que huit buts ; un autre prend la place de CUTOFF le temps de s'écrire. */
const BUTS_DU_BATEAU = ECRANS['bateau']?.FICHE.molettes[3]?.choix ?? [];

/** Ce que le moteur dit des modulations d'une piste, suivi d'une image à l'autre. */
export class Mouvement {
  readonly #suites = LFOS.map(() => new Suite());
  #valeur = 0;
  constructor(private readonly dites: () => Modulations | null) {}

  /** Où en est ce LFO, en tours ; null : il ne tourne pas. « n » : la montre, en secondes. */
  tours(p: Projet, tranche: number, k: number, n: number): number | null {
    const t = tempsDe(p, tranche, lfoDe(k));
    const dite = this.dites()?.phases[k] ?? null;
    const tours = this.#suites[k]?.avancer(dite, hertz(t), n) ?? null;
    // Une seule passe : au bout de son tour il s'arrête, il ne file pas vers le suivant.
    return t.depart === UNE_FOIS && dite !== null && dite > 0.99 ? dite : tours;
  }
  /** Ce que vaut cette source en ce moment, de −1 à 1 ; null : le moteur n'en dit rien. */
  valeur(source: string): number | null {
    const m = this.dites();
    const k = LFOS.findIndex((l) => l === source);
    const v =
      k >= 0
        ? (m?.phases[k] ?? null) === null
          ? null
          : (m?.valeurs[k] ?? null)
        : source === 'suiveur'
          ? (m?.suiveur ?? null)
          : null;
    if (v === null) return null;
    // Le moteur parle une vingtaine de fois par seconde : on y va sans sauter.
    this.#valeur += (v - this.#valeur) * 0.45;
    return this.#valeur;
  }
}

/** LFO « k » (de 0 à 3) d'une piste. */
export function pageDuLfo(p0: Projet, tranche: number, k: number, m?: Mouvement): Page | null {
  const lfo = lfoDe(k);
  const base = pageDe(p0, { tranche, rang: 0, id: `${lfo}.forme` });
  if (base === null) return null;
  const mene = (p: Projet): Lien | null => lienDe(liensDe(p, tranche), lfo);
  return {
    ...base,
    cle: `bateau ${tranche} ${k}`,
    etat: (p, d) => {
      const [forme = 0] = base.etat(p, d).v;
      const l = mene(p);
      const vers = l === null ? 0 : rangDuChoix(BUTS_DU_BATEAU, l.but.nom);
      return {
        v: [forme, rangDeLaVitesse(tempsDe(p, tranche, lfo)), l === null ? 0 : Math.abs(ecrite(quantiteDe(l))), vers],
        lfo: k + 1,
      };
    },
    dits: (p) => {
      const mot = motDeLaVitesse(tempsDe(p, tranche, lfo));
      return [
        estDessine(p, tranche, lfo) ? T.dessine : undefined,
        mot === undefined ? undefined : 'hertz' in mot ? T.hertz(mot.hertz) : mot.division,
        undefined,
        mene(p)?.but.nom ?? T.rien,
      ];
    },
    ...(m === undefined
      ? {}
      : {
          pas: (p, d) => {
            const tours = m.tours(p, tranche, k, d.montre);
            return tours === null ? d.pas : pasDuBateau(tours, rangDeLaVitesse(tempsDe(p, tranche, lfo)));
          },
        }),
  };
}

/** LINK « k » (de 0 à 3) : un lien, ou une place vide. */
export function pageDuLien(tranche: number, k: number, m?: Mouvement): Page {
  const lien = (p: Projet): Lien | undefined => liensDe(p, tranche)[k];
  return {
    ...pageDUnFil(tranche, 0),
    cle: `marionnette ${tranche} ${k}`,
    etat: (p) => {
      const l = lien(p);
      return {
        v:
          l === undefined ? [0, 0, 0, 0] : [rangDeLaSource(l.source), l.but.dessin, ecrite(quantiteDe(l)), courbeDe(l)],
      };
    },
    dits: (p) => {
      const l = lien(p);
      return l === undefined ? [T.rien, T.rien] : [nomDeLaSource(l.source), l.but.nom];
    },
    ...(m === undefined
      ? {}
      : {
          pas: (p, d) => {
            const v = m.valeur(lien(p)?.source ?? '');
            return v === null ? d.pas : pasDeLaMarionnette(v);
          },
        }),
  };
}
