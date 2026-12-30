// Un doigt qui règle : d'une case ou du dessin, le même geste. Il part de la photo du réglage prise en commençant, avance
// du chemin du doigt, et s'écrit sous un seul numéro : un seul « défaire ». Plusieurs doigts règlent à la fois.
import { atelier } from '../../etat/atelier.svelte';
import { avant } from '../../etabli/sections/sound/garde.svelte';
import { redire } from '../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { emmener, PLACES } from './chaine';
import { glisser, placeDe, saisir, suivante, type Prise } from './course';
import { casesDe, surUnRuban, type Lieu } from './groupes';
import { sousLeDoigt } from '../sousledoigt.svelte';
import type { Montre } from './montre';
import { choisie } from './decoupe.svelte';
import { freiner } from './frein';
import { saNote } from './sample';

interface Mene {
  readonly numero: number;
  readonly lieu: Lieu;
  readonly depart: Montre;
  prise: Prise;
  /** Le chemin déjà compté. */
  fait: number;
}
/** Cinq doigts au plus : au-delà, le plus vieux est fini depuis longtemps. */
const DOIGTS = 5;
let menes: readonly Mene[] = [];

const laCase = (lieu: Lieu, id: string): Montre | null =>
  casesDe(atelier.projet, lieu).find((c) => c?.id === id) ?? null;
function ecrire(lieu: Lieu, id: string, place: number, depart: Montre, numero?: number): void {
  if (depart.lourd === true) freiner(() => ecrireLa(lieu, id, place, depart, numero));
  else ecrireLa(lieu, id, place, depart, numero);
}
function ecrireLa(lieu: Lieu, id: string, place: number, depart: Montre, numero?: number): void {
  const la = choisie.ici(lieu.tranche);
  const o = laCase(lieu, id)?.ecrire(place, depart) ?? null;
  sousLeDoigt.ecrire(o, numero);
  if (o === null) {
    // Choisir une tranche n'écrit rien, et la fait entendre.
    if (choisie.ici(lieu.tranche) !== la) redireLeSample(lieu.tranche);
    return;
  }
  // À l'arrêt, le fût qu'on règle se frappe ; en lecture, la boucle le joue.
  if (lieu.groupe === 'fut') redire();
  else if (surUnRuban(atelier.projet, lieu)) redireLeSample(lieu.tranche);
}
/** À l'arrêt, le fichier qu'on taille se rejoue, à la note où il s'entend tel quel ; assez longtemps pour qu'une boucle tourne.
 * La dernière coupe s'entend toujours, même quand le doigt va plus vite. En ms. */
const [REDIRE, DUREE] = [320, 1800];
let dite = -Infinity;
let bientot: ReturnType<typeof setTimeout> | undefined;
export function redireLeSample(tranche: number): void {
  clearTimeout(bientot);
  if (atelier.joue) return;
  bientot = setTimeout(
    () => {
      dite = performance.now();
      if (atelier.piste === tranche) avant.entendre(tranche, saNote(atelier.projet, tranche) ?? undefined, DUREE);
    },
    Math.max(dite + REDIRE - performance.now(), 0),
  );
}

/** Le geste « numero » a fait « traversees » depuis son départ : le premier appel saisit ce réglage. */
export function mener(numero: number, lieu: Lieu, id: string, traversees: number): void {
  let m = menes.find((x) => x.numero === numero);
  if (m === undefined) {
    const depart = laCase(lieu, id);
    if (depart === null || depart.vain) return;
    m = { numero, lieu, depart, prise: saisir(depart.place), fait: 0 };
    menes = [...menes.slice(1 - DOIGTS), m];
  }
  m.prise = glisser(m.depart, m.prise, traversees - m.fait);
  m.fait = traversees;
  ecrire(m.lieu, m.depart.id, placeDe(m.depart, m.prise), m.depart, numero);
}
/** Un toucher sur un choix déjà pris : le suivant. */
export function avancer(lieu: Lieu, id: string): void {
  const m = laCase(lieu, id);
  if (m !== null && !m.vain && m.choix !== null) ecrire(lieu, id, suivante(m, m.place), { ...m, place: NaN });
}

// --- Emmener un effet -----------------------------------------------------------------------------------

let emmene: { readonly numero: number; ici: number } | null = null;
/** Tire l'effet de la place « de » jusqu'à « vers », sous ce geste ; rend où il est. */
export function deplacer(numero: number, tranche: number, de: number, vers: number): number {
  if (emmene?.numero !== numero) emmene = { numero, ici: de };
  const la = Math.min(Math.max(vers, 0), PLACES - 1);
  const o = emmener(tranche, emmene.ici, la);
  if (o !== null) atelier.faire(o, numero);
  emmene.ici = la;
  return la;
}
