// Ce que les fils d'une piste balaient sur un réglage, pour la jauge de sa cellule (et le « Vers » d'un LFO) :
// les mêmes lois que l'écran Modulation. La valeur de repos est celle du réglage : le point de la jauge y reste,
// le moteur n'envoyant pas encore où en est une source (S19, S29). Essayé dans essais/unitaires/son-modulations.test.ts.
import { ecrire, reglage, versNorme, type IdReglage } from '../../../gen/registre';
import { valeurParmi, type Fil } from '../../../modele';
import type { Modulation } from '../../composants';
import { deuxSignes, doser, filsDe, mener, nomDuBut, type Colonne, type ReglagesFil } from '../modulation/lois';

const lireFil = (f: Fil): ReglagesFil & { minimum: number; maximum: number } => ({
  quantite: valeurParmi(f.reglages, reglage('fil.quantite')),
  courbe: valeurParmi(f.reglages, reglage('fil.courbe')),
  sens: valeurParmi(f.reglages, reglage('fil.sens')),
  decalage: valeurParmi(f.reglages, reglage('fil.decalage')),
  minimum: valeurParmi(f.reglages, reglage('fil.minimum')),
  maximum: valeurParmi(f.reglages, reglage('fil.maximum')),
});

const borne = (v: number): number => Math.min(Math.max(v, 0), 1);

/** Ce que balaient les fils qui visent « cible » autour de « base » ; rien : aucun fil. Le « via » n'est pas compté :
 * c'est l'étendue la plus large. */
export function balayage(fils: readonly (Fil | null)[], cible: IdReglage, base: number): Modulation | undefined {
  const poses = fils.filter((f): f is Fil => f !== null && f.cible === cible);
  if (poses.length === 0) return undefined;
  const r = reglage(cible);
  const apports = poses.map((f) => {
    const x = lireFil(f);
    const bouts = deuxSignes(f.source) ? [-1, 1] : [0, 1];
    const doses = bouts.map((v) => doser(x, f.source, v));
    return { x, bas: Math.min(...doses), haut: Math.max(...doses) };
  });
  const vers = (bout: 'bas' | 'haut'): number =>
    mener(
      r,
      base,
      apports.map((a) => ({ dose: a[bout], minimum: a.x.minimum, maximum: a.x.maximum })),
    );
  const de = borne(versNorme(r, vers('bas')));
  const a = borne(versNorme(r, vers('haut')));
  return { de: Math.min(de, a), a: Math.max(de, a), ici: borne(versNorme(r, base)) };
}

/** Le premier fil d'un LFO, dit en une cellule : le nom de son but, et de combien il le pousse. */
export interface Vers {
  but: string;
  /** « ±34 » ou « +25 ». */
  quantite: string;
  unite: string;
  /** La place de la jauge, de 0 à 1. */
  place: number;
}

export function versDuLfo(fils: readonly (Fil | null)[], lfo: string, colonnes: readonly Colonne[]): Vers | null {
  const [premier] = filsDe(fils, lfo, colonnes);
  if (premier === undefined) return null;
  const cible = premier.fil.cible as IdReglage;
  const x = lireFil(premier.fil);
  const r = reglage(cible);
  const signe = x.sens === 1 ? '±' : x.quantite < 0 ? '−' : '+';
  // Une hauteur se dit dans son unité (des centièmes), le reste en part de la course.
  const etendue = r.etendueMod !== null && r.etendueMod > 0;
  const montant = Math.abs(etendue ? (x.quantite / 100) * (r.etendueMod ?? 0) : x.quantite);
  const unite = etendue ? ecrire(r, 0).unite : ecrire(reglage('fil.quantite'), 1).unite;
  return {
    but: nomDuBut(cible).nom,
    quantite: `${signe}${Math.round(montant)}`,
    unite,
    place: borne(Math.abs(x.quantite) / 100),
  };
}
