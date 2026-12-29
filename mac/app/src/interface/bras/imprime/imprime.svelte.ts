// Les bras du Mac, à l'écran. Ce qu'on entend de chacun se dit sous son nom ; ce qui change ce qu'on entend, ou ne s'entend pas,
// se dit quand cela arrive : le son du Mac dans son bocal, à la place du dessin.
//
//   cas(tranche)          ce qu'on entend de lui (loi.ts) ; null : un bras ordinaire
//   dit(tranche)          les mots sous son nom ; null : aucun
//   direMuet(tranche)     le geste qu'on vient de faire ne s'y entend pas ; un toucher sur le bocal ôte l'impression
//   sortir(tranche)       il joue ses voix, l'impression s'en va : un « défaire » la rend
//
// Un réglage du son, un effet, une variante se voient d'eux-mêmes (suivre). Un geste qui ne change pas le morceau (un effet
// visé, un roulement) se dit par « direMuet ». Rien ne s'ôte jamais tout seul.
import { untrack } from 'svelte';

import type { Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { briques, type Passage } from '../../etabli/briques.svelte';
import { IMPRIME as T } from '../../textes/bras-imprime';
import { jouee } from '../pas/jouee';
import { sousLeDoigt } from '../sousledoigt.svelte';
import { casDuBras, enBoucles, estMuet, jeuDuBras, plugInParti, seMetAHacher, type Cas } from './loi';

const montre = (): Projet => atelier.essai ?? atelier.projet;

export const cas = (tranche: number): Cas | null =>
  casDuBras(atelier.projet, tranche, atelier.impressions.machine, jouee(tranche));

/** Ce que durent le bocal, et les mots sous le nom, en secondes. */
const [BOCAL, MOTS] = [3.6, 3];
/** Le bocal ne passe pas sur un dessin qu'un doigt tient : il attend qu'il le lâche, tout ce temps au plus. */
const [ENCORE, ATTENDRE] = [150, 8000];
type Annonce = keyof typeof T.annonces;

class Imprime {
  /** Le bras où l'on vient de faire un geste muet. */
  private muet = $state.raw<number | null>(null);
  private oubli: ReturnType<typeof setTimeout> | undefined;
  /** Ce qu'on a déjà dit de chaque bras de ce morceau ; « muet » se redit quand on revient au bras. */
  private dites: ReadonlySet<string> = new Set();
  /** Le bocal qui porte la sortie, et le bras qu'il sort. */
  private sortie: { readonly passage: Passage; readonly tranche: number } | null = null;
  private attente: ReturnType<typeof setTimeout> | undefined;

  dit(tranche: number): string | null {
    const c = cas(tranche);
    if (c === null) return null;
    return this.vientDEtreMuet(tranche) && enBoucles(c) ? T.muet : T.cas[c];
  }
  vientDEtreMuet(tranche: number): boolean {
    return this.muet === tranche;
  }

  direMuet(tranche: number): void {
    if (!enBoucles(cas(tranche))) return;
    clearTimeout(this.oubli);
    this.muet = tranche;
    this.oubli = setTimeout(() => (this.muet = null), MOTS * 1000);
    this.annoncer('muet', tranche);
  }
  sortir(tranche: number): void {
    if (atelier.projet.pistes[tranche]?.imprime === undefined) return;
    // Ce qu'un doigt tient encore s'écrit d'abord : l'impression s'ôte d'un seul « défaire ».
    sousLeDoigt.finir();
    atelier.impressions.retirer(tranche);
    briques.passage = null;
  }
  /** Ce que fait un toucher sur ce qui passe ; null : l'ôter, comme toute annonce. */
  toucher(passe: Passage): (() => void) | null {
    const s = this.sortie;
    return s !== null && s.passage === passe ? () => this.sortir(s.tranche) : null;
  }

  private annoncer(quoi: Annonce, tranche: number): void {
    const cle = `${quoi} ${tranche}`;
    if (this.dites.has(cle)) return;
    this.dites = new Set([...this.dites, cle]);
    const fin = performance.now() + ATTENDRE;
    const essayer = (): void => {
      const [mot, dessous] = T.annonces[quoi];
      if (briques.passer('bocal', { quoi: mot, nom: dessous }, BOCAL)) {
        this.sortie = quoi === 'muet' && briques.passage !== null ? { passage: briques.passage, tranche } : null;
      } else if (performance.now() < fin) this.attente = setTimeout(essayer, ENCORE);
    };
    clearTimeout(this.attente);
    essayer();
  }

  // --- Suivre le morceau -----------------------------------------------------------------------------------

  private avant: {
    readonly p: Projet;
    readonly ecrit: Projet;
    readonly cas: Readonly<Record<number, Cas | null>>;
  } | null = null;
  /** À lire dans un effet : ce que le dernier changement a fait de chaque bras. */
  regarder(): void {
    const p = montre();
    const ecrit = atelier.projet;
    const neuf = atelier.aAnnuler === null && atelier.aRefaire === null && atelier.essai === null;
    const { machine } = atelier.impressions;
    const ici = Object.fromEntries(p.places.map((t) => [t, jeuDuBras(p, t, machine, jouee(t))]));
    // « Défaire » rend ce qu'il y avait : on le sait déjà. (Tout autre changement du morceau vide ce qui était à refaire.)
    const rendu = atelier.aRefaire !== null && atelier.essai === null;
    untrack(() => {
      const la = this.avant;
      this.avant = { p, ecrit, cas: ici };
      if (neuf) return this.oublier();
      if (la === null || (rendu && la.p !== p)) return;
      // Tous ses bras imprimés hachent ensemble : une fois pour le morceau.
      const hache = p.places.find((t) => seMetAHacher(la.p, p, t, machine));
      if (hache !== undefined) return this.annoncer('tempo', 0);
      for (const t of p.places) {
        const [de, vers] = [la.cas[t] ?? null, ici[t] ?? null];
        if (estMuet(la.p, p, t, machine)) this.direMuet(t);
        // Un son qu'on parcourt n'ôte encore rien : seul compte ce qui est écrit.
        else if (plugInParti(la.ecrit, ecrit, t)) this.annoncer('parti', t);
        else if (enBoucles(de) && (vers === 'notes' || vers === 'lettre')) this.annoncer(vers, t);
      }
    });
  }
  private oublier(): void {
    clearTimeout(this.attente);
    clearTimeout(this.oubli);
    this.muet = null;
    this.sortie = null;
    this.dites = new Set();
  }
  /** On est passé à un autre bras : le premier geste muet s'y redira. */
  private changerDeBras(): void {
    this.dites = new Set([...this.dites].filter((x) => !x.startsWith('muet')));
  }
  /** Suit le morceau tant que les bras sont là (poser.ts) ; rend de quoi arrêter. */
  suivre(): () => void {
    const fin = $effect.root(() => {
      $effect(() => this.regarder());
      $effect(() => {
        void atelier.piste;
        untrack(() => this.changerDeBras());
      });
    });
    return () => {
      fin();
      this.oublier();
      this.avant = null;
    };
  }
}
export const imprime = new Imprime();
