// La lumière de la page (S442, SONG · SCREEN) : la sienne quand on s'en sert, celle du repos, et au bout de combien de
// minutes sans la toucher elle s'y met. Un réglage de l'app (localStorage), jamais du morceau. Au départ rien ne change :
// pleine lumière, et le repos ne vient qu'après dix minutes, la lecture arrêtée. On la touche : elle revient.
//
//   lumiere.regler('clair', 60)      BRIGHT ; 'repos', DIM ; 'veille', SLEEP, en minutes
//   lumiere.filtre                   ce que Etabli.svelte pose sur la page ; null : rien
import { atelier } from '../etat/atelier.svelte';

/** En dessous de tant, on ne retrouverait plus BRIGHT pour la remonter. */
const CLAIR_MIN = 20;
const BORNES = { clair: [CLAIR_MIN, 100], repos: [0, 100], veille: [1, 60] } as const;
export type QuelleLumiere = keyof typeof BORNES;
export const LUMIERE_D_ORIGINE: Readonly<Record<QuelleLumiere, number>> = { clair: 100, repos: 40, veille: 10 };
export const CLE_LUMIERE = 'etabli.lumiere';

function lire(): Record<QuelleLumiere, number> {
  const v = { ...LUMIERE_D_ORIGINE };
  try {
    const lu = JSON.parse(localStorage.getItem(CLE_LUMIERE) ?? '{}') as Record<string, unknown>;
    for (const q of Object.keys(BORNES) as QuelleLumiere[]) {
      const x = lu[q];
      if (typeof x === 'number' && Number.isInteger(x) && x >= BORNES[q][0] && x <= BORNES[q][1]) v[q] = x;
    }
  } catch {
    // Pas de rangement, ou n'importe quoi dedans : celle d'origine.
  }
  return v;
}

export class Lumiere {
  private v = $state.raw(lire());
  /** Personne n'y a touché depuis « veille » minutes. */
  dort = $state(false);
  private reveil: ReturnType<typeof setTimeout> | undefined;

  get clair(): number {
    return this.v.clair;
  }
  get repos(): number {
    return this.v.repos;
  }
  get veille(): number {
    return this.v.veille;
  }
  regler(quoi: QuelleLumiere, valeur: number): void {
    const [min, max] = BORNES[quoi];
    this.v = { ...this.v, [quoi]: Math.min(Math.max(Math.round(valeur), min), max) };
    try {
      localStorage.setItem(CLE_LUMIERE, JSON.stringify(this.v));
    } catch {
      // Un rangement plein : elle vaut pour cette fois.
    }
    this.toucher();
  }
  /** Ce qui s'applique à la page ; null : pleine lumière, rien à appliquer. */
  readonly filtre = $derived.by((): string | null => {
    const x = this.dort ? Math.min(this.v.clair, this.v.repos) : this.v.clair;
    return x >= 100 ? null : `brightness(${x}%)`;
  });

  /** On y touche : elle s'éveille, et le compte repart. */
  readonly toucher = (): void => {
    if (this.dort) this.dort = false;
    clearTimeout(this.reveil);
    this.reveil = setTimeout(() => {
      // Tant que la musique joue, la page se regarde.
      if (atelier.joue) this.toucher();
      else this.dort = true;
    }, this.v.veille * 60_000);
  };
  /** Suit les doigts tant que la page est là ; rend de quoi arrêter. */
  suivre(): () => void {
    const quoi = ['pointerdown', 'keydown', 'wheel'] as const;
    for (const q of quoi) window.addEventListener(q, this.toucher, { capture: true, passive: true });
    this.toucher();
    return () => {
      for (const q of quoi) window.removeEventListener(q, this.toucher, { capture: true });
      clearTimeout(this.reveil);
      this.dort = false;
    };
  }
}
export const lumiere = new Lumiere();
