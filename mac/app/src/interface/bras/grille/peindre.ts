// Un doigt sur la grille : ce qu'il peint s'écrit à mesure, sous un seul numéro ; à l'arrêt, on l'entend. Sur ce que la
// pieuvre propose, il retouche la proposition : le morceau, lui, attend KEEP.
import { vibration } from '../../etabli/bande/vibration.svelte';
import type { Operation } from '../../../modele';
import { versCela } from '../../ecrans/pas/motifs';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { FORCES } from '../../ecrans/morceau/force';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { idee } from '../idee';
import { ici } from '../pas/ici.svelte';
import { fenetre } from './fenetre.svelte';
import { commencer, noteDeLaLigne, suivre, type Trait, type Vue } from './loi';

interface Doigt {
  readonly numero: number;
  readonly v: Vue;
  trait: Trait;
  /** Ce qu'on proposait quand il s'est posé. */
  readonly proposee: Operation | null;
}
/** Un trait à la fois : un second doigt posé sur la grille n'y fait rien. */
let doigt: Doigt | null = null;
let poses = 0;

/** « l », « c » : où est le doigt, en fractions de case. */
export function peindre(vue: () => Vue | null, l: number, c: number, debut: boolean, numero: number): void {
  if (debut) {
    poses++;
    const v = doigt === null ? vue() : null;
    if (v === null) return;
    const proposee = enAttente.la ? (enAttente.ici?.operation ?? null) : null;
    doigt = { numero, v, trait: commencer(v, l, c), proposee };
    ecrire(doigt, v.pas);
    montrer(doigt, null);
    // Une fois par trait : la suite glisse.
    if (!doigt.trait.efface) vibration.coup();
    return;
  }
  if (doigt === null || doigt.numero !== numero) return;
  const avant = doigt.trait;
  doigt.trait = suivre(doigt.v, avant, l, c);
  if (doigt.trait.pas !== avant.pas) ecrire(doigt, avant.pas);
  montrer(doigt, avant);
}
export function lever(): void {
  poses = Math.max(poses - 1, 0);
  if (poses === 0) doigt = null;
}

function ecrire({ numero, v, trait, proposee }: Doigt, avant: Vue['pas']): void {
  if (proposee === null) {
    // Seulement ce que ce mouvement change : un autre doigt peut régler un pas pendant ce temps.
    const o = versCela(v.tranche, avant, trait.pas);
    if (o !== null) atelier.faire(o, numero);
    return;
  }
  const o = versCela(v.tranche, v.pas, trait.pas);
  fenetre.tenir();
  idee.retoucher(v.tranche, o === null ? proposee : { op: 'ensemble', nom: 'pas', operations: [proposee, o] });
}
/** Le pas sous le doigt est celui qu'on règle ; ce qu'on pose s'entend, une fois par case. */
function montrer({ v, trait }: Doigt, avant: Trait | null): void {
  const { l, c } = trait.ici;
  if (avant?.ici.l === l && avant.ici.c === c) return;
  if (v.kit && futs.choisi !== l) futs.choisir(l);
  ici.pas = c;
  if (!trait.efface && (avant === null || avant.pas !== trait.pas)) sonner(v, l);
}

// --- Entendre -----------------------------------------------------------------------------------------------

/** Ce que dure ce qu'on fait entendre ainsi, en ms. */
const DUREE = 260;
let taire: (() => void) | null = null;
let minuterie: ReturnType<typeof setTimeout> | undefined;
/** La note, le fût de cette ligne ; en lecture, la boucle s'en charge. Cela ne compte pas pour ce qu'on joue. */
export function sonner(v: Vue, l: number): void {
  clearTimeout(minuterie);
  taire?.();
  taire = null;
  if (atelier.joue || !atelier.magasin.pret) return;
  const n = v.kit ? l : noteDeLaLigne(v, l);
  atelier.prises.ecarter(v.tranche, n);
  if (v.kit) atelier.jeu.frapper(v.tranche, n, FORCES.fort, false);
  else atelier.jeu.jouer(v.tranche, n, FORCES.fort);
  taire = () => (v.kit ? atelier.jeu.lever(n) : atelier.jeu.relacher(n));
  minuterie = setTimeout(() => {
    taire?.();
    taire = null;
  }, DUREE);
}
