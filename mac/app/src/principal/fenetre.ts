// TakoTakt Atelier : la fenêtre retrouvée (S113). Sa taille, sa place, son plein écran et son grossissement se gardent
// dans fenetre.json, avec les données de l'app, et se retrouvent au lancement suivant. Les lois (où la remettre, quel
// cran y tient) : place.ts, sans Electron.
//
// Dans un essai, la fenêtre s'ouvre toujours à la taille d'origine, quoi qu'il y ait de gardé : seul ATELIER_ECRANS, qui
// dit les écrans de l'essai, la fait se retrouver. Elle ne passe jamais pour de vrai en plein écran, ce qui la
// montrerait : mettreEnPleinEcran le joue.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { app, screen, type BrowserWindow } from 'electron';

import type { CommandeMenu } from '../interface/textes/menus';
import { enEssai, env } from './mode';
import { cranQuiTient, cranVoisin, lesEcrans, placer, relire, type Cadre, type Gardee } from './place';

const fichier = (): string => join(app.getPath('userData'), 'fenetre.json');

/** La fenêtre du dernier lancement, remise dans les écrans qui sont là ; null : la première fois. Quand l'app est prête. */
export function retrouver(): Gardee | null {
  const ecrans = env('ATELIER_ECRANS');
  if (enEssai() && ecrans === undefined) return null;
  let texte: string;
  try {
    texte = readFileSync(fichier(), 'utf8');
  } catch {
    return null;
  }
  const gardee = relire(texte);
  if (gardee === null) return null;
  return { ...gardee, cadre: placer(gardee.cadre, ecrans === undefined ? lesVrais() : lesEcrans(ecrans)) };
}

/** Ce que chaque écran laisse à une fenêtre ; le principal d'abord. */
export function lesVrais(): Cadre[] {
  const principal = screen.getPrimaryDisplay().id;
  return screen
    .getAllDisplays()
    .sort((a, b) => Number(b.id === principal) - Number(a.id === principal))
    .map(({ workArea: { x, y, width, height } }) => ({ x, y, largeur: width, hauteur: height }));
}

/** Les fenêtres d'un essai qui se disent en plein écran. */
const joues = new WeakSet<BrowserWindow>();
export const estEnPleinEcran = (f: BrowserWindow): boolean => joues.has(f) || f.isFullScreen();
export function mettreEnPleinEcran(f: BrowserWindow, oui: boolean): void {
  if (!enEssai()) return f.setFullScreen(oui);
  if (oui) joues.add(f);
  else joues.delete(f);
  f.emit(oui ? 'enter-full-screen' : 'leave-full-screen');
}

/** Où sont les trois feux à la taille d'origine ; grossie, la barre l'est aussi, et ils restent en son milieu. */
export const FEUX = { x: 20, y: 18 } as const;
const MILIEU_DE_LA_BARRE = 26;

/** Suit la fenêtre ouverte : garde ce qu'elle devient, et tient son grossissement. */
export class LaFenetre {
  /** Le cran demandé. Celui qui s'applique redescend dans une fenêtre trop petite pour lui, et revient avec elle. */
  private voulu: number;
  private applique = 1;
  private finie = false;

  constructor(
    private readonly f: BrowserWindow,
    gardee: Gardee | null,
  ) {
    this.voulu = gardee?.grossissement ?? 1;
    f.on('resize', () => this.ajuster());
    // Chaque page arrive à sa taille d'origine, ou à celle que Chromium lui a gardée : la rechargée comme la première.
    f.webContents.on('did-navigate', () => this.poser(this.cran()));
    const garder = (): void => this.garder();
    f.on('resized', garder);
    f.on('moved', garder);
    f.on('enter-full-screen', garder);
    f.on('leave-full-screen', garder);
  }

  /** Une entrée du menu ; rend faux si la fenêtre s'y refuse, ce que la page dit alors. */
  faire(commande: CommandeMenu): boolean {
    const [largeur, hauteur] = this.mesures();
    const cran =
      commande === 'taille-normale' ? 1 : cranVoisin(this.applique, commande === 'grossir' ? 1 : -1, largeur, hauteur);
    if (cran === null) return false;
    this.voulu = cran;
    this.ajuster();
    this.garder();
    return true;
  }

  /** La fenêtre se ferme pour de bon : ce que macOS en fait ensuite (quitter le plein écran) n'est pas un choix. */
  finir(): void {
    this.garder();
    this.finie = true;
  }

  private mesures(): [number, number] {
    const [largeur = 0, hauteur = 0] = this.f.getContentSize();
    return [largeur, hauteur];
  }
  private cran(): number {
    return cranQuiTient(this.voulu, ...this.mesures());
  }
  private ajuster(): void {
    const cran = this.cran();
    if (cran !== this.applique) this.poser(cran);
  }
  private poser(cran: number): void {
    this.applique = cran;
    this.f.webContents.setZoomFactor(cran);
    const { x, y } = FEUX;
    this.f.setWindowButtonPosition({
      x: Math.round(x * cran),
      y: Math.round(MILIEU_DE_LA_BARRE * cran - (MILIEU_DE_LA_BARRE - y)),
    });
  }

  private garder(): void {
    if (this.finie || this.f.isDestroyed()) return;
    const pleinEcran = estEnPleinEcran(this.f);
    const { x, y, width, height } = pleinEcran ? this.f.getNormalBounds() : this.f.getBounds();
    const gardee: Gardee = {
      cadre: { x, y, largeur: width, hauteur: height },
      pleinEcran,
      grossissement: this.voulu,
    };
    try {
      writeFileSync(fichier(), JSON.stringify(gardee, null, 2));
    } catch (e) {
      // Il n'en coûte que la place de la fenêtre au prochain lancement.
      console.warn(`fenetre.json : ${String(e)}`);
    }
  }
}
