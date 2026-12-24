// Parcourir la fenêtre à deux modes au clavier. Tab y échange Compo et Live, comme la gâchette de la DS ; le focus se mène
// donc autrement :
//   ⌃Tab, ⌃⇧Tab   d'une partie de la fenêtre à la suivante, à celle d'avant : la barre, le tiroir s'il y en a un, les zones
//   ⌥Tab, ⇧Tab    d'un élément au suivant, à celui d'avant (Chromium le fait seul, comme Safari)
//   les flèches   dans la grille, la bande, la matrice, un choix
// On revient dans une partie là où on l'a laissée ; la première fois, à ce qu'elle dit être son arrivée (data-arrivee, ou
// la case de la matrice où l'on est), sinon à son premier élément. Le mode d'emploi : LISEZMOI.md, « Au clavier ».

/** Ce qui prend le focus au clavier. */
const S_ATTEINT = 'button, input, textarea, [tabindex]';

const atteignable = (e: HTMLElement): boolean =>
  e.tabIndex >= 0 && !e.matches(':disabled') && e.closest('[inert]') === null && e.checkVisibility();

/** Où l'on était dans chaque partie, tant que c'est encore là. */
const laisses = new WeakMap<Element, HTMLElement>();
let derniere: Element | null = null;

/** Les parties de la fenêtre, dans l'ordre : un tiroir vient à la place de ce qu'il recouvre. */
function parties(fenetre: Element): Element[] {
  const [barre, tiroir] = [fenetre.querySelector('header'), fenetre.querySelector('section[data-tiroir]')];
  const zones = [...fenetre.querySelectorAll('section[data-zone]')].filter((z) => z.closest('[inert]') === null);
  return [barre, tiroir, ...zones].filter((x) => x !== null);
}

function entrer(partie: Element): boolean {
  const la = laisses.get(partie);
  const siens = [...partie.querySelectorAll<HTMLElement>(S_ATTEINT)].filter(atteignable);
  const vers =
    (la !== undefined && siens.includes(la) ? la : undefined) ??
    siens.find((e) => e.matches('[data-arrivee], [data-case]')) ??
    siens[0];
  vers?.focus();
  return vers !== undefined;
}

/** Va à la partie suivante (1) ou à celle d'avant (−1). Le focus n'est nulle part : à celle où l'on était, sinon au
 * milieu de la fenêtre. */
export function changerDePartie(fenetre: Element, sens: 1 | -1): void {
  const l = parties(fenetre);
  const ici = document.activeElement;
  const dans = l.findIndex((p) => ici !== null && p.contains(ici));
  if (dans < 0) {
    const perdue = derniere === null ? -1 : l.indexOf(derniere);
    const depart = l[perdue >= 0 ? perdue : 1];
    if (depart !== undefined && entrer(depart)) derniere = depart;
    return;
  }
  // Une partie où rien ne s'atteint se passe.
  for (let i = 1; i <= l.length; i++) {
    const p = l[(((dans + sens * i) % l.length) + l.length) % l.length];
    if (p === undefined || !entrer(p)) continue;
    derniere = p;
    return;
  }
}

/** Le focus a bougé, au clavier ou non : on saura y revenir. */
export function noterLeFocus(fenetre: Element, e: Event): void {
  const partie =
    e.target instanceof HTMLElement ? parties(fenetre).find((p) => p.contains(e.target as Node)) : undefined;
  if (partie === undefined) return;
  laisses.set(partie, e.target as HTMLElement);
  derniere = partie;
}

/** Ce qu'un tiroir ou une feuille ouverts au clavier rendent en se fermant : le focus à ce qui les a ouverts. À la souris,
 * rien n'a le focus : la barre d'espace reste à la lecture. */
export class Retour {
  private dOu: HTMLElement | null = null;
  /** Avant que la page ne change : ce qui s'ouvre va recouvrir ce qui a le focus. */
  noter(): void {
    const e = document.activeElement;
    if (this.dOu === null && e instanceof HTMLElement && e !== document.body && e.matches(':focus-visible'))
      this.dOu = e;
  }
  /** Ouvert au clavier ? */
  get duClavier(): boolean {
    return this.dOu !== null;
  }
  rendre(): void {
    const { dOu } = this;
    this.dOu = null;
    // Ce qu'on a choisi a pu mener le focus ailleurs, ou emporter ce qui l'avait.
    if (dOu?.isConnected === true && (document.activeElement === null || document.activeElement === document.body))
      dOu.focus();
  }
}

/** Entre dans le tiroir qu'on vient d'ouvrir au clavier. */
export function entrerDansLeTiroir(fenetre: Element): void {
  const tiroir = fenetre.querySelector('section[data-tiroir]');
  if (tiroir !== null && !tiroir.contains(document.activeElement)) entrer(tiroir);
}
