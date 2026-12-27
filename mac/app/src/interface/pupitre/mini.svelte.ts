// La mini-fenêtre du Pupitre : une petite fenêtre de deux sur un, toujours devant, qui montre ce qu'on fait et ce qui
// joue (regie.svelte.ts). Elle n'a ni barre ni bouton : on la prend n'importe où pour la déplacer, par un bord pour
// l'agrandir ; un clic passe à la vue suivante, deux la mettent en grand, et en petit. À l'arrêt, la pieuvre suit la souris
// des yeux, où qu'elle soit dans l'app, et le clic la fait rire.
//
// C'est la page qui la dessine : elle partage son programme (window.open), donc elle lit le morceau sans que rien ne
// voyage, et ne peut rien demander à l'app. Les dessins, un gros morceau de code, ne se chargent qu'à la première
// ouverture.
import { MINI } from './cadre';
import type { Regie } from './regie.svelte';

/** Au-delà, c'est qu'on la déplace, et non qu'on clique ; en points. */
const GLISSE = 4;
/** Un deuxième clic vient avant, en millisecondes. */
const DOUBLE = 230;
/** Soixante images par seconde au plus, même sur un écran qui en fait cent vingt. */
const IMAGE = 15;
/** Une image plus large ne se verrait pas. */
const LARGE = 2560;

export class Mini {
  ouverte = $state(false);
  /** Ce qui passe dedans ; null : elle est fermée, ou les dessins arrivent. */
  regie: Regie | null = null;
  private fenetre: Window | null = null;
  private fin: (() => void) | null = null;
  /** Où elle était avant d'être mise en grand. */
  private petite: { x: number; y: number; l: number } | null = null;

  basculer(): void {
    if (this.fenetre === null) void this.ouvrir();
    else this.fermer();
  }
  fermer(): void {
    const f = this.fenetre;
    this.refermee();
    f?.close();
  }

  async ouvrir(): Promise<void> {
    if (this.fenetre !== null) return;
    const f = window.open('about:blank', MINI);
    if (f === null) return;
    this.fenetre = f;
    this.ouverte = true;
    f.addEventListener('pagehide', () => {
      if (this.fenetre === f) this.refermee();
    });
    const [{ Regie }, { Projecteur }, { ToileCanvas }] = await Promise.all([
      import('./regie.svelte'),
      import('./projecteur'),
      import('./ecrans/toile-hd.js'),
    ]);
    // Refermée entre-temps.
    if (this.fenetre !== f) return;
    const d = f.document;
    const { dalle, lueur } = poser(d);
    const regie = new Regie();
    const autre = new ToileCanvas(document.createElement('canvas'));
    const projecteur = new Projecteur(regie, new ToileCanvas(dalle), autre);
    const debrancher = regie.brancher();
    this.regie = regie;
    const pinceau = lueur.getContext('2d');
    let largeur = 0;
    let derniere = -Infinity;
    const battre = (): void => {
      if (this.fenetre !== f) return;
      f.requestAnimationFrame(battre);
      const n = performance.now();
      if (n - derniere < IMAGE) return;
      derniere = n;
      // Elle change d'écran comme elle change de taille.
      const l = Math.min(Math.round(f.innerWidth * f.devicePixelRatio), LARGE);
      if (l !== largeur && l > 0) projecteur.tailler((largeur = l));
      projecteur.image(n);
      if (d.body.dataset['ecran'] !== regie.ecran) d.body.dataset['ecran'] = regie.ecran;
      pinceau?.drawImage(dalle, 0, 0, lueur.width, lueur.height);
    };
    this.manier(f, regie);
    battre();
    // La souris, dans l'une et l'autre fenêtre : sa place à l'écran dit de quel côté elle est.
    const suivre = (e: PointerEvent): void =>
      regie.viser(((e.screenX - f.screenX) / f.innerWidth) * 128, ((e.screenY - f.screenY) / f.innerHeight) * 64);
    window.addEventListener('pointermove', suivre, { passive: true });
    f.document.addEventListener('pointermove', suivre, { passive: true });
    const partir = (): void => f.close();
    window.addEventListener('pagehide', partir);
    this.fin = () => {
      debrancher();
      window.removeEventListener('pointermove', suivre);
      window.removeEventListener('pagehide', partir);
    };
  }

  private refermee(): void {
    this.fin?.();
    this.fin = null;
    this.fenetre = null;
    this.regie = null;
    this.petite = null;
    this.ouverte = false;
  }

  private manier(f: Window, regie: Regie): void {
    let prise: { x: number; y: number; gauche: number; haut: number; bouge: boolean } | null = null;
    let clic: ReturnType<typeof setTimeout> | undefined;
    const d = f.document;
    d.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      d.body.setPointerCapture(e.pointerId);
      prise = { x: e.screenX, y: e.screenY, gauche: f.screenX, haut: f.screenY, bouge: false };
    });
    d.addEventListener('pointermove', (e) => {
      if (prise === null) return;
      const [dx, dy] = [e.screenX - prise.x, e.screenY - prise.y];
      if (!prise.bouge && Math.hypot(dx, dy) < GLISSE) return;
      prise.bouge = true;
      // On l'a prise en grand : elle est à une autre place, c'est là qu'elle reste.
      this.petite = null;
      f.moveTo(prise.gauche + dx, prise.haut + dy);
    });
    d.addEventListener('pointerup', () => {
      const clique = prise !== null && !prise.bouge;
      prise = null;
      clearTimeout(clic);
      if (!clique) return;
      // Elle rit tout de suite ; pour changer de vue, on attend de savoir si c'est un double clic.
      if (regie.attend) regie.suivante();
      else clic = setTimeout(() => regie.suivante(), DOUBLE);
    });
    d.addEventListener('pointercancel', () => (prise = null));
    d.addEventListener('dblclick', () => {
      clearTimeout(clic);
      this.grandir(f);
    });
    // Le menu de Chromium n'a rien à y faire.
    d.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** En grand, au milieu de son écran ; puis là où elle était. */
  private grandir(f: Window): void {
    if (this.petite !== null) {
      const { x, y, l } = this.petite;
      this.petite = null;
      f.resizeTo(l, l / 2);
      f.moveTo(x, y);
      return;
    }
    // Chromium les a ; le type d'un écran ne les dit pas.
    const e = f.screen as Screen & { readonly availLeft: number; readonly availTop: number };
    const l = Math.floor(Math.min(e.availWidth, e.availHeight * 2) / 2) * 2;
    this.petite = { x: f.screenX, y: f.screenY, l: f.outerWidth };
    f.resizeTo(l, l / 2);
    f.moveTo(e.availLeft + Math.round((e.availWidth - l) / 2), e.availTop + Math.round((e.availHeight - l / 2) / 2));
  }
}

/** Ce qu'il y a dedans : l'image, et sa lueur, la même en petit et floue, derrière les traits. */
function poser(d: Document): { dalle: HTMLCanvasElement; lueur: HTMLCanvasElement } {
  d.title = 'Pupitre';
  Object.assign(d.documentElement.style, { height: '100%', background: '#000' });
  Object.assign(d.body.style, {
    margin: '0',
    height: '100%',
    overflow: 'hidden',
    background: '#000',
    cursor: 'default',
    userSelect: 'none',
    touchAction: 'none',
  });
  const image = (style: Partial<CSSStyleDeclaration>): HTMLCanvasElement => {
    const c = d.createElement('canvas');
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', ...style });
    d.body.append(c);
    return c;
  };
  const lueur = image({ filter: 'blur(1.1vmin)', opacity: '0.5' });
  lueur.width = 256;
  lueur.height = 128;
  const dalle = image({ mixBlendMode: 'lighten' });
  dalle.setAttribute('role', 'img');
  dalle.setAttribute('aria-label', 'Pupitre');
  return { dalle, lueur };
}

export const mini = new Mini();
