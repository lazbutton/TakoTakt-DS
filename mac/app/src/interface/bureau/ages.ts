// Ce qui bouge de soi-même, et depuis quand : une corde qu'on vient de pincer, une note qui s'éteint, un trait qui se trace.
// Un registre ordinaire, rien de Svelte : une zone qui dessine demande un âge (X.age, page.ts) et se refait tant qu'il vit ;
// un $state lu et écrit en dessinant la ferait tourner sans fin, ou ne la referait pas.
//
//   ages.lancer('corde 3')        elle part maintenant ; ce qui en lit l'âge se refait
//   ages.de('corde 3', maintenant)    son âge, en secondes ; null : jamais lancée
//
// « Réduire les animations » de macOS se décide avant d'ici (mouvement.ts) : ce qui n'est pas lancé ne bouge pas.

/** L'heure, en secondes : la même horloge que les images. */
export const maintenant = (): number => performance.now() / 1000;
/** Passé ce temps, plus aucun mouvement ne vit : on l'oublie. */
const OUBLI = 60;

class Ages {
  private readonly nes = new Map<string, number>();
  private suite: ((cle: string) => void) | null = null;

  /** Ce mouvement part, ou repart. */
  lancer(cle: string, t = maintenant()): void {
    if (this.nes.size > 200) for (const [k, ne] of this.nes) if (t - ne > OUBLI) this.nes.delete(k);
    this.nes.set(cle, t);
    this.suite?.(cle);
  }
  de(cle: string, t: number): number | null {
    const ne = this.nes.get(cle);
    return ne === undefined ? null : Math.max(t - ne, 0);
  }
  /** L'écran : appelé à chaque lancer. Rend de quoi cesser. */
  suivre(suite: (cle: string) => void): () => void {
    this.suite = suite;
    return () => {
      if (this.suite === suite) this.suite = null;
    };
  }
}
export const ages = new Ages();
