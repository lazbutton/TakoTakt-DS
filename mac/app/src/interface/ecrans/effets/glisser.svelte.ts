// Glisser un effet : de la bibliothèque vers un emplacement, ou d'un emplacement vers un autre (ou vers la
// bibliothèque : il s'en va). Avec de vrais événements de pointeur, sans le glisser-déposer du navigateur.
// Un appui sans mouvement reste un clic.

/** Ce qu'on tient : un effet de la bibliothèque (« depuis » : null), ou celui d'un emplacement. */
export interface Tenu {
  readonly sorte: string;
  readonly depuis: number | null;
}

/** Où il tomberait : un emplacement, la bibliothèque, ou nulle part. */
export type Cible = number | 'bibliotheque' | null;

const SEUIL = 4;

export class Glisser {
  tenu = $state.raw<(Tenu & { x: number; y: number }) | null>(null);
  cible = $state.raw<Cible>(null);
  private depart: (Tenu & { x: number; y: number }) | null = null;
  /** Le clic qui suit un glissé n'en est pas un. */
  private vientDeGlisser = false;

  constructor(private readonly poser: (t: Tenu, cible: Cible) => void) {}

  appuyer(e: PointerEvent, sorte: string, depuis: number | null): void {
    if (e.button !== 0) return;
    e.preventDefault();
    this.depart = { sorte, depuis, x: e.clientX, y: e.clientY };
  }

  bouger = (e: PointerEvent): void => {
    const d = this.depart;
    if (d === null) return;
    if (this.tenu === null && Math.hypot(e.clientX - d.x, e.clientY - d.y) < SEUIL) return;
    this.tenu = { sorte: d.sorte, depuis: d.depuis, x: e.clientX, y: e.clientY };
    this.cible = sous(e.clientX, e.clientY);
  };

  lever = (e: PointerEvent): void => {
    const tenu = this.tenu;
    this.depart = null;
    if (tenu === null) return;
    const cible = sous(e.clientX, e.clientY);
    this.annuler();
    this.vientDeGlisser = true;
    setTimeout(() => (this.vientDeGlisser = false));
    this.poser(tenu, cible);
  };

  annuler(): void {
    this.depart = null;
    this.tenu = null;
    this.cible = null;
  }

  /** Vrai si le clic qui arrive finit un glissé. */
  get aGlisse(): boolean {
    return this.vientDeGlisser;
  }
}

function sous(x: number, y: number): Cible {
  const e = document.elementFromPoint(x, y);
  const place = e?.closest('[data-emplacement]')?.getAttribute('data-emplacement');
  if (place !== null && place !== undefined) return Number(place);
  return e?.closest('[data-bibliotheque]') ? 'bibliotheque' : null;
}
