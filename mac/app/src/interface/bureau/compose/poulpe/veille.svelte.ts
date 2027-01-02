// Ce qui la tient éveillée : la main. Un appui, un glissé, une touche : elle regarde, et ses bras ondulent le temps du geste.
// Rien pendant une demi-minute, à l'arrêt : elle s'endort. Entre les deux, rien ne tourne : un réveil posé, pas une horloge.
import { atelier } from '../../../etat/atelier.svelte';
import { calme, lancer } from '../../mouvement';
import { heure } from '../../mouvement/registre';
import { ecran } from '../../ecran.svelte';
import type { Point } from '../../souris';

/** Le mouvement que lit sa zone. */
export const ELLE = 'elle bouge';
/** En secondes : ce qu'elle bouge après un geste ; ce qu'elle regarde ce qu'on a touché ; ce qu'elle met à s'endormir. */
export const [GESTE, REGARDE, ENDORT] = [2.6, 2.2, 4.5] as const;
/** En millisecondes : ce qu'elle attend, à l'arrêt, sans qu'on la touche. */
export const ATTEND = 30_000;

class Veille {
  dort = $state.raw(false);
  /** Ce qu'on vient de toucher, en unités de la fenêtre, et quand. */
  private touche: { readonly ou: Point; readonly n: number } | null = null;
  private reveil: ReturnType<typeof setTimeout> | null = null;
  private suivie = false;

  /** À appeler en dessinant : la première fois, elle se met à écouter. */
  suivre(): void {
    if (this.suivie || typeof window === 'undefined') return;
    this.suivie = true;
    window.addEventListener('pointerdown', this.pointer, { capture: true });
    window.addEventListener('pointermove', (e) => void (e.buttons !== 0 && this.pointer(e)), { capture: true });
    window.addEventListener('keydown', () => this.bouger(), { capture: true });
    this.armer();
  }
  private readonly pointer = (e: PointerEvent): void => {
    const [x, y] = ecran.enUnites(e.clientX, e.clientY);
    this.touche = { ou: { x, y }, n: heure() };
    this.bouger();
  };
  /** Il se passe quelque chose : elle se réveille, et vit le temps d'un geste. */
  bouger(): void {
    if (this.dort) this.dort = false;
    lancer(ELLE, GESTE);
    this.armer();
  }
  private armer(): void {
    if (this.reveil !== null) clearTimeout(this.reveil);
    this.reveil = setTimeout(() => this.sEndormir(), ATTEND);
  }
  /** Une demi-minute sans rien : elle dort, sauf si la musique joue. */
  sEndormir(): void {
    if (atelier.joue) return this.armer();
    if (this.dort || calme()) return;
    this.dort = true;
    lancer(ELLE, ENDORT);
  }
  /** Ce qu'elle regarde de ce qu'on a touché ; null : rien de récent. */
  get regarde(): Point | null {
    return this.touche === null || heure() - this.touche.n > REGARDE ? null : this.touche.ou;
  }
}
export const veille = new Veille();
