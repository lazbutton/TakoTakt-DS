// Les noms de ce qui bouge : une source, le réglage qu'elle mène, de combien. Des fonctions pures, essayées dans
// essais/unitaires/grille-sculpter.test.ts.
import {
  ecrire,
  FINE,
  FUTS,
  GRILLE,
  MODULES,
  NOMBRES,
  reglage,
  reglageNomme,
  SOURCES,
  type Reglage,
} from '../../../gen/registre';
import { BATTERIE, lireCible, reglageVise, valeurParmi, type Fil } from '../../../modele';
import { nomDuBut } from '../../ecrans/modulation/lois';
import { lireFil } from '../../ecrans/modulation/sources';
import { SCULPTER } from '../../textes/sculpter';

const T = SCULPTER.bouge;

/** Le rang (0 à 7) de la macro qu'est cette source ; null : ce n'en est pas une. */
export const macroDe = (source: string): number | null => {
  const n = /^macro([1-8])$/.exec(source)?.[1];
  return n === undefined ? null : Number(n) - 1;
};

/** « LFO 1 », « Force », « Macro 1 ». */
export function nomDeSource(source: string): string {
  const macro = macroDe(source);
  if (macro !== null) return T.macro(macro + 1, '');
  return T.noms[source] ?? SOURCES.find((s) => s.id === source)?.nom ?? source;
}

/** Le module d'un réglage, tel qu'on le nomme : « Osc 1 », « Écho », « Corps ». */
const moduleDe = (r: Reglage): string =>
  MODULES.flatMap((m) => m.instances).find((i) => i.prefixe === r.prefixe)?.nom ?? '';

const dansLaGrille = (cible: string): boolean => GRILLE.colonnes.some((c) => c.id === cible);

/** « Coupure », « Coupure · Filtre 2 », « Mélange · Écho », « Accord · Kick ». */
export function nomDeCible(cible: string): string {
  if (dansLaGrille(cible)) {
    const { nom, groupe } = nomDuBut(cible);
    return T.but(nom, groupe);
  }
  const { id, rang } = lireCible(cible);
  const r = reglageNomme(id);
  if (r === undefined) return cible;
  if (r.portee === 'tranche') return r.nom;
  return T.but(r.nom, r.portee === 'fut' ? (FUTS[rang]?.[0] ?? '') : moduleDe(r));
}

/** En un mot, pour dire ce que mène une macro : la dose d'un effet porte le nom de l'effet. */
export function nomCourt(cible: string): string {
  if (dansLaGrille(cible)) return nomDuBut(cible).nom;
  const r = reglageNomme(lireCible(cible).id);
  if (r === undefined) return cible;
  return r.portee === 'effet' && r.court === 'melange' ? moduleDe(r) : r.nom;
}

/** Ce que mène une macro (0 à 7) : les réglages de ses fils, et les sources des fils qu'elle dose (« via »). */
export function ceQueMene(fils: readonly (Fil | null)[], macro: number): string[] {
  const source = `macro${macro + 1}`;
  const noms: string[] = [];
  for (const f of fils) {
    if (f === null) continue;
    const nom =
      f.source === source ? nomCourt(f.cible) : lireFil(f.reglages).via === macro + 1 ? nomDeSource(f.source) : null;
    if (nom !== null && !noms.includes(nom)) noms.push(nom);
  }
  return noms;
}

const NOMBRE = (v: number): string =>
  Math.abs(v).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(v) < 10 ? 1 : 0 });

/** De combien un fil pousse son réglage : « +38 % », « ±34 c », « +7 dt ». */
export function combien(fil: Fil, tranche: number): string {
  const x = lireFil(fil.reglages);
  const quantite = valeurParmi(fil.reglages, reglage('fil.quantite'));
  const r = reglageVise(fil.cible, tranche, 'fil')?.r;
  const etendue = r?.etendueMod ?? 0;
  // Une hauteur se dit dans son unité : des centièmes, puis des demi-tons.
  const enHauteur = r !== undefined && r.unite === 'c' && etendue > 0;
  const v = enHauteur ? (quantite * etendue) / 100 : quantite;
  const [montre, unite] = !enHauteur
    ? [v, ecrire(reglage('fil.quantite'), 1).unite]
    : Math.abs(v) >= 100
      ? [v / 100, reglage('osc1.demi_tons').unite]
      : [v, r.unite];
  const texte = NOMBRE(montre);
  const signe = texte === '0' ? '' : x.sens === 1 ? '±' : v < 0 ? '−' : '+';
  return `${signe}${texte}${FINE}${unite}`;
}

const MOUVEMENT = ['lfo1', 'lfo2', 'lfo3', 'lfo4', 'env_mod', 'env_filtre', 'env_ampli'];
const JEU = ['velocite', 'note', 'molette', 'toucher', 'hasard'];

/** Les sources qu'on peut prendre sur cette piste, par groupes : la batterie n'a ni enveloppes ni LFO. */
export const sourcesDe = (tranche: number): { mouvement: string[]; jeu: string[]; macros: string[] } => ({
  mouvement: [...(tranche === BATTERIE ? [] : MOUVEMENT), 'suiveur'],
  jeu: JEU,
  macros: Array.from({ length: NOMBRES.macros }, (_, i) => `macro${i + 1}`),
});
