// Les accords, comme la DS les joue et les écrit (accord_notes et accord_nom de source/coeur/accords.c,
// refaits ici : l'interface n'a pas le cœur de la DS). essais/unitaires/noms-accords.json, écrit par le
// code de la DS, dit ce qu'il faut trouver.
import { NOMBRES, reglage } from '../../gen/registre';
import { auMorceau, valeurDe, valeurParmi, type Projet, type Reglages } from '../../modele';

const FONDAMENTALES = reglage('accord.fondamentale');
const QUALITES = reglage('accord.qualite');

/** Les intervalles de chaque qualité, au rang du choix « accord.qualite ». */
const INTERVALLES: readonly (readonly number[])[] = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 4, 7, 10],
  [0, 4, 7, 11],
  [0, 3, 7, 10],
  [0, 3, 6, 10],
  [0, 3, 6],
  [0, 3, 6, 9],
  [0, 4, 8],
  [0, 2, 7],
  [0, 5, 7],
  [0, 5, 7, 10],
  [0, 4, 7, 9],
  [0, 3, 7, 9],
  [0, 4, 7, 14],
  [0, 3, 7, 14],
  [0, 4, 7, 10, 14],
  [0, 4, 7, 11, 14],
  [0, 3, 7, 10, 14],
  [0, 3, 7, 11],
  [0, 7],
  [0, 3, 7, 10, 17],
  [0, 4, 7, 10, 21],
  [0, 5, 7, 10, 21],
  [0, 4, 7, 10, 13],
  [0, 4, 7, 10, 15],
  [0, 4, 8, 10, 15],
  [0, 4, 7, 11, 18],
  [0, 3, 7, 11, 14],
  [0, 4, 7, 9, 14],
  [0, 3, 7, 9, 14],
];
const DROP_2 = 1;
const OUVERT = 2;
const PLUS_BASSE = 3;
/** L'accord majeur ne dit pas sa qualité : « D », pas « Dmaj ». */
const MAJEUR = 0;

const trier = (n: number[]): number[] => n.sort((a, b) => a - b);

/** Les notes d'un accord, de la plus grave à la plus aiguë (C3 = 60). */
export function notesDe(accord: Reglages): number[] {
  const v = (id: 'fondamentale' | 'qualite' | 'renversement' | 'voicing' | 'octave'): number =>
    valeurParmi(accord, reglage(`accord.${id}`));
  const base = 60 + 12 * v('octave') + v('fondamentale');
  const n = (INTERVALLES[v('qualite')] ?? []).map((i) => base + i);
  // Un renversement : la plus grave monte d'une octave, autant de fois.
  for (let k = Math.min(v('renversement'), n.length - 1); k > 0; k--) {
    const bas = n.indexOf(Math.min(...n));
    n[bas] = (n[bas] ?? 0) + 12;
  }
  trier(n);
  const voicing = v('voicing');
  if (voicing === DROP_2 && n.length >= 3) n[n.length - 2] = (n[n.length - 2] ?? 0) - 12;
  else if (voicing === OUVERT) for (let i = 1; i < n.length; i += 2) n[i] = (n[i] ?? 0) + 12;
  else if (voicing === PLUS_BASSE) {
    const grave = Math.min(...n);
    let basse = base;
    while (basse >= grave) basse -= 12;
    n.push(basse);
  }
  return trier(n.map((x) => Math.min(Math.max(x, 0), 127)));
}

/** « Bm7 », « C/E » quand la note la plus grave n'est pas la fondamentale. */
export function nomDeLAccord(accord: Reglages): string {
  const fond = valeurParmi(accord, FONDAMENTALES);
  const qualite = valeurParmi(accord, QUALITES);
  const nom = `${FONDAMENTALES.choix[fond] ?? ''}${qualite === MAJEUR ? '' : (QUALITES.choix[qualite] ?? '')}`;
  const basse = (notesDe(accord)[0] ?? fond) % 12;
  return basse === fond ? nom : `${nom}/${FONDAMENTALES.choix[basse] ?? ''}`;
}

export interface AccordPlace {
  nom: string;
  /** En temps. */
  duree: number;
}

/** La progression : ses accords, dans l'ordre. */
export function progression(p: Projet): AccordPlace[] {
  const n = Math.min(valeurDe(p, auMorceau('morceau.nb_accords')), NOMBRES.accords);
  return p.morceau.accords
    .slice(0, n)
    .map((a) => ({ nom: nomDeLAccord(a), duree: valeurParmi(a, reglage('accord.duree')) }));
}

export interface AccordEntendu {
  nom: string;
  /** Le prochain qui change, et dans combien de temps ; null : la progression n'a que lui. */
  suivant: { nom: string; dans: number } | null;
}

/** L'accord de ce rang, quand il lui reste « reste » temps. Le même accord redit n'est pas un changement. */
function auRang(accords: readonly AccordPlace[], rang: number, reste: number): AccordEntendu {
  const nom = accords[rang]?.nom ?? '';
  let dans = reste;
  for (let k = 1; k < accords.length; k++) {
    const a = accords[(rang + k) % accords.length];
    if (a === undefined) break;
    if (a.nom !== nom) return { nom, suivant: { nom: a.nom, dans: Math.ceil(dans) } };
    dans += a.duree;
  }
  return { nom, suivant: null };
}

/** L'accord qui joue à ce pas du morceau (des doubles croches) ; la progression tourne. */
export function accordAuPas(accords: readonly AccordPlace[], pas: number): AccordEntendu | null {
  const total = accords.reduce((s, a) => s + a.duree, 0);
  if (total <= 0) return null;
  const temps = (Math.max(pas, 0) / 4) % total;
  let fin = 0;
  for (const [i, a] of accords.entries()) {
    fin += a.duree;
    if (temps < fin) return auRang(accords, i, fin - temps);
  }
  return null;
}

/** Tout ce que l'écran aura à montrer pendant un tour, au plus large : chaque accord à son début. */
export const gabaritsDe = (accords: readonly AccordPlace[]): AccordEntendu[] =>
  accords.map((a, i) => auRang(accords, i, a.duree));
