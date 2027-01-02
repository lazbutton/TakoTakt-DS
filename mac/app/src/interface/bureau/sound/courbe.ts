// Les courbes de SOUND, sans écran : un spectre du moteur, et la réponse des filtres d'un bras. La réponse vient des lois qui
// existent (../../ecrans/son/filtre.ts), comparées au moteur lui-même dans essais/unitaires/compose-voir.test.ts.
import type { IdReglage } from '../../../gen/registre';
import { valeurDe, type Projet } from '../../../modele';
import { enDb, reponse, TYPE, type Filtre } from '../../ecrans/son/filtre';

/** Les bandes du moteur : 64, de 20 Hz à 20 kHz. */
const [DE, A] = [20, 20000] as const;
/** Ce qu'on en montre, et la course en dB. */
export const [GRAVE, AIGU] = [40, 16000] as const;
export const [BAS, HAUT] = [-78, -2] as const;

export const placeDuHertz = (hz: number): number => Math.log(hz / GRAVE) / Math.log(AIGU / GRAVE);
export const hertzALaPlace = (u: number): number => GRAVE * (AIGU / GRAVE) ** u;
/** La courbe d'un spectre, de 0 à 1 dans chaque sens ; « bas » et « haut » : la course montrée, en dB. */
export function courbeDe(bandes: readonly number[], bas: number = BAS, haut: number = HAUT): [number, number][] {
  return bandes.flatMap((db, i): [number, number][] => {
    const x = placeDuHertz(DE * (A / DE) ** ((i + 0.5) / bandes.length));
    return x < 0 || x > 1 ? [] : [[x, Math.min(Math.max((db - bas) / (haut - bas), 0), 1)]];
  });
}
export const sonne = (bandes: readonly number[]): boolean => bandes.some((db) => db > BAS);

// --- Les filtres d'un bras ------------------------------------------------------------------------------------

export interface DeuxFiltres {
  readonly filtres: readonly [Filtre, Filtre];
  readonly parallele: boolean;
}
export function filtresDe(p: Projet, tranche: number): DeuxFiltres {
  const v = (id: IdReglage): number => valeurDe(p, { tranche, rang: 0, id });
  const un = (n: 1 | 2): Filtre => ({
    actif: v(`filtre${n}.actif`) >= 0.5,
    type: v(`filtre${n}.type`),
    coupure: v(`filtre${n}.coupure`),
    reso: v(`filtre${n}.reso`),
    voyelle: v(`filtre${n}.voyelle`),
    bouche: v(`filtre${n}.bouche`),
    melange: v(`filtre${n}.melange`),
  });
  return { filtres: [un(1), un(2)], parallele: v('filtres.routage') >= 0.5 };
}

/** La fréquence de calcul de la console, celle de sa table, et les bornes de sa coupure (moteur/src/voix/filtres/lois.h). */
const [CONSOLE, TABLE] = [33513982 / 1024, 32768] as const;
const [PLANCHER_DS, PLAFOND_DS] = [8.175798915643707, 0.45 * TABLE] as const;
const deLaDs = (type: number): boolean => type >= TYPE.dsBas && type <= TYPE.dsHaut;
/** Un filtre de la DS est calculé à 32 728,5 Hz : vers l'aigu, sa réponse s'étire comme une tangente. À la fréquence f, il fait
 * ce que ferait le même filtre sans calcul, réglé à cette coupure-là. */
function aLaConsole(x: Filtre, f: number): Filtre {
  if (!deLaDs(x.type)) return x;
  const g = Math.tan((Math.PI * Math.min(Math.max(x.coupure, PLANCHER_DS), PLAFOND_DS)) / TABLE);
  return { ...x, coupure: (f * g) / Math.max(Math.abs(Math.tan((Math.PI * f) / CONSOLE)), 1e-9) };
}
/** Ce que les deux filtres font d'un son à la fréquence f, en dB, à la coupure qu'ils affichent : ni l'enveloppe, ni la note, ni la
 * force n'y sont, et la saturation non plus, dont l'effet dépend du niveau du son. */
export const gainDesFiltres = ({ filtres: [a, b], parallele }: DeuxFiltres, f: number): number =>
  enDb(reponse([aLaConsole(a, f), aLaConsole(b, f)], parallele, f));
