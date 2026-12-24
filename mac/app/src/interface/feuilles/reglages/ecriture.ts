// Ce que les réglages écrivent et décident, sans écran ni moteur (essais/unitaires/reglages-*).
import { FINE } from '../../../gen/registre';
import type { MsgSorties } from '../../../gen/protocole';

/** La sortie choisie. « id » vide : celle du système ; 0 : ce que la carte propose. */
export interface Choix {
  id: string;
  /** Son nom, pour la nommer quand elle est débranchée. */
  nom: string;
  frequence: number;
  bloc: number;
}
export const AU_CHOIX: Choix = { id: '', nom: '', frequence: 0, bloc: 0 };
/** Les blocs proposés, en échantillons ; 0 : celui de la carte. */
export const BLOCS = [0, 32, 64, 128, 256, 512, 1024] as const;

export function lireChoix(texte: string | null): Choix {
  if (texte === null) return AU_CHOIX;
  try {
    const v = JSON.parse(texte) as Partial<Record<keyof Choix, unknown>> | null;
    const nombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
    if (v === null || typeof v.id !== 'string' || typeof v.nom !== 'string') return AU_CHOIX;
    if (!nombre(v.frequence) || !nombre(v.bloc) || !Number.isInteger(v.bloc)) return AU_CHOIX;
    return { id: v.id, nom: v.nom, frequence: v.frequence, bloc: v.bloc };
  } catch {
    return AU_CHOIX;
  }
}

/** Rien à redire à un moteur neuf : il part déjà ainsi. */
export const parDefaut = (c: Choix): boolean => c.id === '' && c.frequence === 0 && c.bloc === 0;
export const presente = (c: Choix, liste: MsgSorties['liste']): boolean =>
  c.id === '' || liste.some((s) => s.id === c.id);

/** « 44,1 kHz » */
export const enKHz = (hz: number): string => `${String(Math.round(hz / 100) / 10).replace('.', ',')}${FINE}kHz`;
/** « 5,3 ms » : ce que dure un bloc. */
export const enMs = (bloc: number, frequence: number): string =>
  `${((bloc / frequence) * 1000).toFixed(1).replace('.', ',')}${FINE}ms`;

/** « Shift+CmdOrCtrl+S » comme macOS l'écrit : « ⇧⌘S ». */
export function enSymboles(raccourci: string): string {
  const touches = raccourci.split('+');
  const dite = touches.pop() ?? '';
  // Electron nomme « Plus » la touche dont le signe sépare les autres.
  const touche = { Plus: '+', '-': '−' }[dite] ?? dite;
  const ordre = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', CmdOrCtrl: '⌘' };
  return (
    Object.entries(ordre)
      .filter(([nom]) => touches.includes(nom))
      .map(([, signe]) => signe)
      .join('') + touche
  );
}

/** Une ligne du tableau « Ce que l'app embarque » de mac/TIERS.md. */
export interface Tiers {
  quoi: string;
  version: string;
  licence: string;
}

/** Lit ce tableau-là, et lui seul : les outils ne sont pas dans l'app. */
export function lireTiers(markdown: string): Tiers[] {
  const lignes = markdown.split('\n');
  const debut = lignes.findIndex(
    (l) => l.startsWith('## Ce que l’app embarque') || l.startsWith("## Ce que l'app embarque"),
  );
  if (debut < 0) return [];
  const rang: Tiers[] = [];
  for (const ligne of lignes.slice(debut + 1)) {
    if (ligne.startsWith('## ')) break;
    if (!ligne.startsWith('|')) continue;
    const [quoi = '', version = '', licence = ''] = ligne
      .split('|')
      .slice(1)
      .map((c) => c.replaceAll('`', '').trim());
    if (quoi === 'Quoi' || /^-+$/.test(quoi)) continue;
    rang.push({ quoi, version, licence });
  }
  return rang;
}
