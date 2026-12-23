// Ce que la page Effets calcule sans écran : les réglages d'un effet rangés en rangées de huit, les types de bande de
// l'Égaliseur, et les places de ses axes. Essayé dans essais/unitaires/grille-sculpter-mouvement.test.ts.
import { reglage, type IdReglage, type Module } from '../../../../../gen/registre';
import { EFFETS_SCULPTER as T } from '../../../../textes/sculpter-mouvement';
import { moduleDe } from '../../../../ecrans/effets/facade';

export const prefixeDe = (m: Module): string => m.instances[0]?.prefixe ?? m.module;

export const idDe = (m: Module, court: string): IdReglage => `${prefixeDe(m)}.${court}` as IdReglage;

export interface Reglage_ {
  readonly id: IdReglage;
  /** Calé sur le tempo, la division porte le nom de ce qu'elle remplace. */
  readonly nom?: string | undefined;
}

/**
 * Les réglages d'un effet, dans l'ordre du registre : la division remplace ce qu'elle cale quand sa bascule est mise ;
 * ceux qui sont retirés n'y sont pas.
 */
export function reglagesDe(m: Module, lire: (id: IdReglage) => number): Reglage_[] {
  const remplacants = new Set(
    m.reglages.flatMap((c) => {
      const s = reglage(idDe(m, c)).synchro;
      return s?.[1] === undefined ? [] : [s[1]];
    }),
  );
  return m.reglages.flatMap((court): Reglage_[] => {
    const id = idDe(m, court);
    const r = reglage(id);
    if (r.retire || remplacants.has(id)) return [];
    const [bascule, remplacant] = r.synchro ?? [];
    if (bascule !== undefined && remplacant !== undefined && lire(bascule as IdReglage) >= 0.5) {
      return [{ id: remplacant as IdReglage, nom: r.nom }];
    }
    return [{ id }];
  });
}

export interface RangeeDEffet {
  readonly nom: string;
  readonly note: string;
  readonly reglages: readonly Reglage_[];
}

const HUIT = 8;

/** Les rangées d'un effet : l'Égaliseur a les siennes (deux bandes par rangée), les autres se coupent par huit. */
export function rangeesDe(sorte: string, lire: (id: IdReglage) => number): RangeeDEffet[] {
  const m = moduleDe(sorte);
  if (m === undefined) return [];
  if (sorte === 'egaliseur') {
    const bandes = (a: number, b: number): RangeeDEffet => ({
      nom: a === 1 ? T.rangees.bandes12 : T.rangees.bandes34,
      note: [a, b].map((n) => noteDeBande(lire(idDe(m, `bande${n}_type`)))).join(', '),
      reglages: [a, b].flatMap((n) =>
        ['type', 'frequence', 'gain', 'largeur'].map((c) => ({ id: idDe(m, `bande${n}_${c}`) })),
      ),
    });
    const reste = m.reglages.filter((c) => !c.startsWith('bande')).map((c) => ({ id: idDe(m, c) }));
    return [bandes(1, 2), bandes(3, 4), { nom: T.rangees.reste, note: T.rangees.dose, reglages: reste }];
  }
  const tous = reglagesDe(m, lire);
  const rangees: RangeeDEffet[] = [];
  for (let i = 0; i < tous.length; i += HUIT) {
    const part = tous.slice(i, i + HUIT);
    rangees.push({
      nom: i === 0 ? T.rangees.reglages : T.rangees.reste,
      note: i === 0 ? (m.famille ?? '') : T.rangees.suite,
      reglages: part,
    });
  }
  return rangees;
}

export const noteDeBande = (type: number): string => T.egaliseur.notes[Math.round(type)] ?? '';

/** La place d'une fréquence sur un axe de 20 Hz à 20 kHz, de 0 à 1. */
export const placeDe = (hz: number): number => Math.log(Math.min(Math.max(hz, 20), 20_000) / 20) / Math.log(1000);
export const frequenceA = (u: number): number => 20 * 1000 ** Math.min(Math.max(u, 0), 1);

/** Le numéro de bande d'un réglage de l'Égaliseur (« egaliseur.bande3_gain » : 3) ; null sinon. */
export function bandeDe(id: string): number | null {
  const n = /\.bande(\d)_/.exec(id)?.[1];
  return n === undefined ? null : Number(n);
}
