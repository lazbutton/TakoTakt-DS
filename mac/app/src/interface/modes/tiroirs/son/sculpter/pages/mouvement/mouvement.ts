// Ce que la page Mouvement calcule sans écran : la note d'un LFO, le sens de ses fils, les noms courts des réglages
// qu'on fait bouger, la barre d'un fil, les réglages qu'on peut lier. Essayé dans
// essais/unitaires/grille-sculpter-mouvement.test.ts.
import { GRILLE, MODULES, reglage, type IdReglage } from '../../../../../../../gen/registre';
import { ecrireCible, lireCible, reglageVise, type Effet, type Fil } from '../../../../../../../modele';
import { FORME } from '../../../../../../ecrans/modulation/lois';
import { lireFil } from '../../../../../../ecrans/modulation/sources';
import { MOUVEMENT as T } from '../../../../../../textes/sculpter-mouvement';
import { nomDeCible } from '../../noms';

/** Ce que montre la quatrième rangée : une enveloppe ou le suiveur, dans l'ordre du menu. */
export const MONTREES = ['env_mod', 'env_filtre', 'env_ampli', 'suiveur'] as const;
export type Montree = (typeof MONTREES)[number];

/** « libre, lent », « dessiné, au tempo », « au hasard » : ce que fait un LFO, en trois mots. */
export function noteDuLfo(forme: number, synchro: boolean, vitesse: number): string {
  const N = T.lfo.note;
  if (forme === FORME.hasard) return N.hasard;
  const temps = synchro ? N.tempo : N.libre;
  if (forme === FORME.dessin) return `${N.dessine}, ${temps}`;
  if (!synchro && vitesse < 5) return `${temps}, ${N.lent}`;
  if (!synchro && vitesse > 12) return `${temps}, ${N.rapide}`;
  return temps;
}

/** Le sens (0 : haut, 1 : autour) de tous les fils d'une source ; 'mixte' s'ils diffèrent, null sans fil. */
export function sensCommun(fils: readonly (Fil | null)[], source: string): 0 | 1 | 'mixte' | null {
  const sens = new Set(fils.filter((f) => f?.source === source).map((f) => lireFil((f as Fil).reglages).sens));
  if (sens.size === 0) return null;
  if (sens.size > 1) return 'mixte';
  return sens.has(1) ? 1 : 0;
}

/** Les places des fils d'une source. */
export const placesDe = (fils: readonly (Fil | null)[], source: string): number[] =>
  fils.flatMap((f, i) => (f?.source === source ? [i] : []));

/** « Coupure 1 », « Hauteur », « Pano » ; pour un effet ou un fût, le nom que dit « ce qui bouge ». */
export function cibleCourte(cible: string): string {
  const connu = T.fils.cibles[cible];
  if (connu !== undefined) return connu;
  const colonne = GRILLE.colonnes.find((c) => c.id === cible);
  if (colonne === undefined) return nomDeCible(cible);
  const numero = / (\d)$/.exec(colonne.groupe)?.[1];
  const nom = reglage(colonne.id as IdReglage).nom;
  return numero === undefined ? nom : T.fils.deModule(nom, numero);
}

/** La barre d'un fil, sur une course de 0 à 1 dont le milieu est 0,5 : d'où elle part, sa largeur. */
export function barre(quantite: number): { gauche: number; largeur: number } {
  const part = Math.min(Math.abs(quantite), 100) / 200;
  return { gauche: quantite < 0 ? 0.5 - part : 0.5, largeur: part };
}

/** Une cible qu'on propose à « Lier », et son groupe (le trait du menu). */
export interface CibleALier {
  readonly cible: string;
  readonly nom: string;
  readonly groupe: string;
}

/**
 * Les réglages de la piste qu'on propose d'emblée : les colonnes de la grille, puis ceux des effets posés. Tout autre
 * réglage se lie en le touchant, la source en main.
 */
export function ciblesALier(tranche: number, chaine: readonly (Effet | null)[], kit: boolean): CibleALier[] {
  const grille = GRILLE.colonnes
    .filter((c) => reglageVise(c.id, tranche, 'fil', kit) !== null)
    .map((c) => ({ cible: c.id, nom: cibleCourte(c.id), groupe: c.groupe }));
  const effets = chaine.flatMap((e, rang) => {
    if (e === null) return [];
    const m = MODULES.find((x) => x.module === e.sorte && x.famille !== null);
    if (m === undefined) return [];
    const prefixe = m.instances[0]?.prefixe ?? m.module;
    return m.reglages.flatMap((court) => {
      const cible = ecrireCible(`${prefixe}.${court}`, rang);
      return reglageVise(cible, tranche, 'fil', kit) === null
        ? []
        : [{ cible, nom: nomDeCible(cible), groupe: `effet ${rang}` }];
    });
  });
  return [...grille, ...effets];
}

/** Le rang d'un effet dans sa cible (« echo.melange@2 » : 2) ; 0 sans rang. */
export const rangDeCible = (cible: string): number => lireCible(cible).rang;
