// Ce que le suiveur d'une piste écoute, tiré du projet : les frappes des pas autour de la mesure qui joue.
import { reglage, type IdReglage } from '../../../gen/registre';
import { BATTERIE, valeurParmi, type Pas, type Projet } from '../../../modele';
import { frappesDeLaMesure, type Frappe } from './lois';

/** La tranche d'une source du suiveur : les quatre pistes, puis la batterie et ses fûts. */
export const trancheEcoutee = (source: number): number => Math.min(source, BATTERIE);

/** La vélocité, de 0 à 1, de chaque pas de ce que le suiveur écoute (suiveur.source) ; pour la batterie, la plus
 * forte de ses fûts. */
function niveaux(projet: Projet, source: number): number[] {
  const p = projet.pistes[trancheEcoutee(source)];
  if (p === undefined) return [];
  const longueur = valeurParmi(p.motif, reglage('motif.longueur'));
  const de = (pas: readonly Pas[], actif: IdReglage, velocite: IdReglage): number[] =>
    Array.from({ length: longueur }, (_, i) => {
      const x = pas[i];
      if (x === undefined || valeurParmi(x.reglages, reglage(actif)) === 0) return 0;
      return valeurParmi(x.reglages, reglage(velocite)) / 127;
    });
  if (trancheEcoutee(source) !== BATTERIE) return de(p.pas, 'pas.actif', 'pas.velocite');
  const fut = source - BATTERIE - 1;
  const futs = (fut < 0 ? p.futs : p.futs.slice(fut, fut + 1)).map((f) =>
    de(f.frappes, 'frappe.actif', 'frappe.velocite'),
  );
  return Array.from({ length: longueur }, (_, i) => Math.max(0, ...futs.map((f) => f[i] ?? 0)));
}

export function frappesEcoutees(projet: Projet, source: number, mesure: number, tempo: number): Frappe[] {
  const p = projet.pistes[trancheEcoutee(source)];
  const division = p === undefined ? 0 : valeurParmi(p.motif, reglage('motif.division'));
  return frappesDeLaMesure(niveaux(projet, source), division, mesure, 15_000 / tempo);
}
