// Ce que les pages du son montrent du sample d'une piste (un son du Lab, repris avec un morceau de la DS) : il joue à la
// place de l'oscillateur 1, qui garde sa hauteur, son unisson et son niveau (moteur/src/voix/oscillateurs/sample.h).
import { sampleDeLaPiste, type SampleDePiste } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { sonDuSample, zoneDuMilieu } from '../../etat/serre.svelte';

export interface SampleMontre {
  readonly nom: string;
  /** Sa zone du milieu, du début à la fin, de −1 à 1 : les crêtes du haut et du bas, tour à tour. */
  readonly forme: Float32Array;
}

const POINTS = 200;

function montrer(s: SampleDePiste): SampleMontre & { readonly entier: boolean } {
  const son = sonDuSample(s);
  const forme = new Float32Array(POINTS);
  const la = son === null ? null : zoneDuMilieu(son);
  if (son === null || la === null) return { nom: son?.nom ?? s.nom, forme, entier: true };
  if (la.x === null) return { nom: son.nom, forme, entier: false };
  const { x: pcm, zone } = la;
  const trames = zone.tete + zone.boucle;
  let crete = 1;
  for (let i = 0; i < POINTS; i++) {
    const de = Math.floor((i * trames) / POINTS);
    const a = Math.max(de + 1, Math.floor(((i + 1) * trames) / POINTS));
    let x = 0;
    for (let k = de; k < a && k < trames; k++) {
      const v = pcm[son.canaux * k] ?? 0;
      x = i % 2 === 0 ? Math.max(x, v) : Math.min(x, v);
    }
    forme[i] = x;
    crete = Math.max(crete, Math.abs(x));
  }
  return { nom: son.nom, forme: forme.map((x) => x / crete), entier: true };
}

/** Le dernier lu : il pèse un demi-mégaoctet, et une page le redemande à chaque réglage qui bouge. */
let dernier: { readonly octets: string; readonly montre: SampleMontre } | null = null;

/** Le sample que joue la piste choisie ; null : ses oscillateurs. */
export function sampleMontre(): SampleMontre | null {
  const s = sampleDeLaPiste(atelier.projet, atelier.piste);
  if (s === undefined) return null;
  if (dernier?.octets === s.octets) return dernier.montre;
  const montre = montrer(s);
  // Un long sample qui se déplie encore est plat : il se redessinera.
  if (montre.entier) dernier = { octets: s.octets, montre };
  return montre;
}

/** Ce que l'oscillateur 1 a de réglages dont un sample ne fait rien. */
export const SANS_EFFET: readonly string[] = ['onde', 'phase', 'torsion', 'quantite', 'table', 'position'];
