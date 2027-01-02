// Un morceau de cinq sections qui jouent toutes la même chose, et ce qu'y jouent les autres que celle qu'on écrit : l'aide des
// essais de S828.
import type { IdReglage } from '../../src/gen/registre';
import {
  appliquer,
  longueurDuFut,
  longueurDuMotif,
  pasEcrit,
  reglageDeScene,
  tourDe,
  TRANCHES_DE_PISTE,
  variationDeScene,
  variationJouee,
  type Operation,
  type Pas,
  type Projet,
} from '../../src/modele';
import { ARPEGE, auMorceauDe, BASSE, BATTERIE, laDemoReprise, MELODIE, regle } from './parcours';

export const SECTIONS = ['INTRO', 'VERSE', 'DROP', 'BREAK', 'OUTRO'] as const;
export const [VERSE, DROP] = [1, 2] as const;
/** Leurs mesures, dans l'ordre. */
const MESURES = [1, 1, 4, 1, 1];

const deScene = (id: IdReglage | null, valeur: number, s: number): readonly Operation[] =>
  id === null ? [] : [auMorceauDe(id, valeur, s)];
/** « plus » : ce qui s'y change ensuite. */
export const cinqSections = (...plus: readonly Operation[]): Projet =>
  [
    auMorceauDe('morceau.nb_scenes', SECTIONS.length),
    auMorceauDe('morceau.depart', 0),
    auMorceauDe('morceau.repart', 1),
    ...MESURES.map((n, s) => auMorceauDe('scene.cycle', n, s)),
    ...SECTIONS.flatMap((nom, s): Operation[] => [
      { op: 'nommer', cible: { quoi: 'scene', rang: s }, nom },
      ...[0, BASSE, ARPEGE, MELODIE, BATTERIE].flatMap((t) => [
        ...deScene(reglageDeScene(t), 1, s),
        ...deScene(variationDeScene(t), 1, s),
      ]),
    ]),
    regle(MELODIE, 'motif.longueur', 16),
    regle(MELODIE, 'motif.suit', 0),
    regle(MELODIE, 'motif.sens', 5),
    ...plus,
  ].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());

/** Tout ce que jouent les autres sections, bras par bras, pas à pas ; et ce que joue celle-ci des autres bras. */
export const lesAutres = (p: Projet, section: number, tranche: number): string =>
  JSON.stringify(
    SECTIONS.flatMap((_, s) =>
      TRANCHES_DE_PISTE.flatMap((t) => {
        const piste = p.pistes[t];
        if (piste === undefined || (s === section && t === tranche)) return [];
        const de = variationJouee(p, t, s);
        const lus = (l: readonly Pas[], pas: number, tour: number): (Pas | undefined)[] =>
          Array.from({ length: pas }, (_, k) => l[pasEcrit(de, k, tour)]);
        const futs = piste.futs.map((f, i) => lus(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)));
        return [[s, t, lus(piste.pas, longueurDuMotif(piste), tourDe(piste)), futs]];
      }),
    ),
  );
/** Les pas qui jouent dans la phrase de cette section, et leur note. */
export function joues(p: Projet, section: number, tranche: number = MELODIE): readonly (readonly [number, number])[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const de = variationJouee(p, tranche, section);
  return Array.from({ length: longueurDuMotif(piste) }, (_, k) => k).flatMap((k) => {
    const r = piste.pas[pasEcrit(de, k, tourDe(piste))]?.reglages ?? {};
    return r['pas.actif'] === 1 ? [[k, Number(r['pas.note'] ?? 60)] as const] : [];
  });
}
