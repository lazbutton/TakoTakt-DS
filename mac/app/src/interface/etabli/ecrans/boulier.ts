// SOUND · TUNE : un boulier. Trois tiges, les trois oscillateurs ; sur chacune une perle. Sa hauteur est sa note : la barre
// du milieu, c'est la note jouée, un cran plus haut un demi-ton, les encoches du montant une octave. Sa taille est son
// niveau. On lit d'un coup l'intervalle qui les sépare. Quand le deuxième agit sur le premier (SYNC, FM, RING), un fil
// pointillé va de sa perle à l'autre.
// Portée de outils/maquettes_etabli/ecrans/boulier.js, sans rien y changer. Sa `FICHE` en fait un dessin comme ceux du
// Pupitre : ses quatre molettes sont les quatre colonnes du bas, que la brique sait toucher.
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Fiche } from '../../pupitre/ecrans/tous.js';
import { arc, borne, fin, finAuCentre, grisMot, grisNombre, largeurFin, mel, petit, petitAuCentre } from './outils.js';

const MELANGES = ['MIX', 'SYNC', 'FM', 'RING'];

export const FICHE: Fiche = {
  titre: 'SOUND · TUNE',
  figure: 'un boulier',
  molettes: [
    { nom: 'SEMI', de: -24, a: 24 },
    { nom: 'FINE', de: -50, a: 50 },
    { nom: 'LEVEL', de: 0, a: 100 },
    { nom: 'BLEND', choix: MELANGES },
  ],
  repos: {
    v: [7, 0, 60, 0],
    osc: 1,
    tous: [
      [0, 0, 100],
      [7, 0, 60],
      [-12, 6, 40],
    ],
    t: 0,
  },
};

const X = [48, 64, 80];
const HAUT = 2;
const BAS = 40;
const MILIEU = 21;
const G = 37;
const D = 91;
const yDe = (demi: number, ecart = 0): number => MILIEU - (demi + ecart / 100) * (17 / 24);

export interface Etat {
  /** Les quatre molettes : demi-tons, centièmes, niveau, mélange. */
  readonly v: readonly number[];
  /** La molette qu'on tourne ; −1 : aucune. */
  readonly actif: number;
  /** L'oscillateur qu'on règle. */
  readonly osc: number;
  /** Les demi-tons, les centièmes et le niveau des trois. */
  readonly tous: readonly (readonly number[])[];
}

export function dessiner(T: Fine, { v, actif, osc, tous }: Etat): void {
  const libre = actif < 0;
  const melange = v[3] ?? 0;
  const lui = (k: number): readonly number[] => (k === osc ? v : (tous[k] ?? [0, 0, 0]));
  const encadre = libre ? 7 : 4;
  // le cadre, ses encoches d'octave, et la barre de la note jouée
  T.trait(
    [
      [G, HAUT],
      [D, HAUT],
      [D, BAS],
      [G, BAS],
      [G, HAUT],
    ],
    encadre,
  );
  for (const o of [-24, -12, 12, 24])
    T.trait(
      [
        [G, yDe(o)],
        [G + 2, yDe(o)],
      ],
      encadre,
    );
  T.trait(
    [
      [G, MILIEU],
      [D, MILIEU],
    ],
    libre || actif === 0 ? 9 : 5,
  );
  // d'un oscillateur à l'autre, quand l'un agit sur l'autre
  if (melange) {
    const [a0 = 0, a1 = 0] = lui(1);
    const [b0 = 0, b1 = 0] = lui(0);
    T.trait(
      [
        [X[1] as number, yDe(a0, a1)],
        [X[0] as number, yDe(b0, b1)],
      ],
      actif === 3 ? 15 : libre ? 9 : 5,
      { tirets: [1.5, 1.5] },
    );
  }
  X.forEach((x, k) => {
    const [demi = 0, centiemes = 0, niveau = 0] = lui(k);
    const choisi = k === osc;
    const y = yDe(demi, centiemes);
    const n = choisi ? 15 : libre ? 7 : 4;
    const rx = mel(2.6, 6, borne(niveau / 100));
    const perle = arc(x, y, rx, 2.4);
    T.trait(
      [
        [x, HAUT],
        [x, BAS],
      ],
      choisi ? (libre ? 9 : 6) : libre ? 5 : 3,
    );
    T.cacher(perle);
    T.trait(perle, niveau ? n : n * 0.5, niveau ? {} : { tirets: [1, 1] });
    // d'où elle s'écarte, quand elle n'est pas juste
    if (choisi && centiemes)
      T.trait(
        [
          [x + rx + 1.5, yDe(demi)],
          [x + rx + 3.5, yDe(demi)],
        ],
        actif === 1 ? 15 : 7,
      );
  });
  petit(T, 1, 1, `OSC ${osc + 1}`, libre ? 7 : 4);
  const [demi = 0, centiemes = 0, niveau = 0] = v;
  const mots = [(demi > 0 ? '+' : '') + demi, (centiemes > 0 ? '+' : '') + centiemes, String(niveau)];
  FICHE.molettes.forEach(({ nom = '' }, i) => {
    const x = 16 + i * 32;
    petitAuCentre(T, x, 45, nom, grisMot(actif, i));
    const mot = mots[i];
    if (mot !== undefined) finAuCentre(T, x, 51, mot, 3, grisNombre(actif, i));
    else {
      const texte = MELANGES[melange] ?? '';
      fin(T, Math.round(x - (largeurFin(texte, 2) - 1) / 2), 53, texte, 2, grisNombre(actif, i));
    }
  });
}
