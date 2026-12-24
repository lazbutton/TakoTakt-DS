// Ce que le suiveur d'une piste écoute, tiré du projet : les frappes des pas autour de la mesure qui joue.
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  aUnKit,
  BATTERIE,
  estUnKit,
  lesPistes,
  nomDeLaPiste,
  sourceDeLaPiste,
  trancheEcoutee,
  valeurParmi,
  type Pas,
  type Projet,
} from '../../../modele';
import { COMPO_KITS } from '../../textes/compo-kits';
import { frappesDeLaMesure, type Frappe } from './lois';

/** La vélocité, de 0 à 1, de chaque pas de ce que le suiveur écoute (suiveur.source) ; pour un kit, la plus forte
 * de ses fûts. */
function niveaux(projet: Projet, source: number): number[] {
  const tranche = trancheEcoutee(source);
  const p = projet.pistes[tranche];
  if (p === undefined) return [];
  const longueur = valeurParmi(p.motif, reglage('motif.longueur'));
  const de = (pas: readonly Pas[], actif: IdReglage, velocite: IdReglage): number[] =>
    Array.from({ length: longueur }, (_, i) => {
      const x = pas[i];
      if (x === undefined || valeurParmi(x.reglages, reglage(actif)) === 0) return 0;
      return valeurParmi(x.reglages, reglage(velocite)) / 127;
    });
  if (!estUnKit(tranche, p)) return de(p.pas, 'pas.actif', 'pas.velocite');
  // Seule la batterie s'écoute fût par fût : un kit de plus, en entier.
  const fut = source === sourceDeLaPiste(tranche) ? -1 : source - BATTERIE - 1;
  const futs = (fut < 0 ? p.futs : p.futs.slice(fut, fut + 1)).map((f) =>
    de(f.frappes, 'frappe.actif', 'frappe.velocite'),
  );
  return Array.from({ length: longueur }, (_, i) => Math.max(0, ...futs.map((f) => f[i] ?? 0)));
}

/**
 * Les noms de ce qu'un suiveur ou une Pompe peut écouter, quand ceux du registre tromperaient : dès qu'il y a un kit de
 * plus, « Kick » ne dit plus duquel. Il est à la batterie de la tranche 4, toujours ; l'autre s'écoute en entier, sous
 * son nom. undefined : ceux du registre vont (un seul kit).
 */
export function nomsDesEcoutes(p: Projet): readonly string[] | undefined {
  if (!lesPistes(p).some((x) => x.tranche !== BATTERIE && aUnKit(p, x.tranche))) return undefined;
  const nom = (tranche: number, choix: string): string => nomDeLaPiste(p, tranche) || choix;
  const batterie = nom(BATTERIE, reglage('suiveur.source').choix[BATTERIE] ?? '');
  return reglage('suiveur.source').choix.map((choix, source) => {
    const tranche = trancheEcoutee(source);
    return source === sourceDeLaPiste(tranche) ? nom(tranche, choix) : COMPO_KITS.futDe(choix, batterie);
  });
}

/** Ce qu'en montre une cellule : ces noms dans sa liste ; sur elle, trop étroite, un fût garde le sien seul. */
export function choixDEcoute(p: Projet, source: number): { choix?: readonly string[]; texte?: string } {
  const choix = nomsDesEcoutes(p);
  if (choix === undefined) return {};
  const unFut = source !== sourceDeLaPiste(trancheEcoutee(source));
  return { choix, ...(unFut ? { texte: reglage('suiveur.source').choix[source] ?? '' } : {}) };
}

export function frappesEcoutees(projet: Projet, source: number, mesure: number, tempo: number): Frappe[] {
  const p = projet.pistes[trancheEcoutee(source)];
  const division = p === undefined ? 0 : valeurParmi(p.motif, reglage('motif.division'));
  return frappesDeLaMesure(niveaux(projet, source), division, mesure, 15_000 / tempo);
}
