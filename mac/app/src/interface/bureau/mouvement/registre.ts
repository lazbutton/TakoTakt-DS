// Ce qui bouge en ce moment, et depuis quand : un registre ordinaire, sans Svelte ni écran. « lancer » y note un départ ;
// une zone qui dessine en lit l'âge, par Contexte.age, et se refait tant qu'il ne vaut pas null. Rien de lancé : rien ne tourne.

/** L'heure, en secondes : celle des images (battement.n) et de la page. */
export const heure = (): number => performance.now() / 1000;

let demande: MediaQueryList | null = null;
/** « Réduire les animations » de macOS, tel qu'il est à l'instant : on peut le changer app ouverte. */
export function calme(): boolean {
  if (demande === null && typeof globalThis.matchMedia === 'function')
    demande = globalThis.matchMedia('(prefers-reduced-motion: reduce)');
  return demande?.matches ?? false;
}

interface Lance {
  readonly t0: number;
  readonly duree: number;
  readonly force: number;
}
/** Au-delà, on jette ce qui est fini : une note posée laisse sa clé derrière elle. */
const PLEIN = 256;

export class Registre {
  private readonly lances = new Map<string, Lance>();
  private auditeurs: readonly ((cle: string) => void)[] = [];

  /** Ce mouvement part maintenant, pour tant de secondes ; lancé de nouveau, il repart de zéro. */
  lancer(cle: string, duree: number, force = 1, n = heure()): void {
    if (this.lances.size >= PLEIN) for (const [c, l] of this.lances) if (n - l.t0 >= l.duree) this.lances.delete(c);
    this.lances.set(cle, { t0: n, duree, force });
    for (const f of this.auditeurs) f(cle);
  }
  /** Son âge, en secondes ; null : pas lancé, ou fini. « duree » : ce que le lecteur en regarde, au plus. */
  age(cle: string, duree = Infinity, n = heure()): number | null {
    const l = this.lances.get(cle);
    if (l === undefined) return null;
    const a = Math.max(n - l.t0, 0);
    return a < Math.min(l.duree, duree) ? a : null;
  }
  force(cle: string): number {
    return this.lances.get(cle)?.force ?? 1;
  }
  /** Prévenu de chaque départ ; rend de quoi ne plus l'être. */
  entendre(f: (cle: string) => void): () => void {
    this.auditeurs = [...this.auditeurs, f];
    return () => void (this.auditeurs = this.auditeurs.filter((x) => x !== f));
  }
  /** Combien bougent encore. */
  vivants(n = heure()): number {
    let v = 0;
    for (const l of this.lances.values()) if (n - l.t0 < l.duree) v++;
    return v;
  }
  /** Tout s'arrête là. */
  vider(): void {
    this.lances.clear();
  }
}
export const mouvements = new Registre();
