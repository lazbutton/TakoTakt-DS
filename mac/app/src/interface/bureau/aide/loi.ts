// Ce que dit une cible, et où vont la bulle et le menu : des fonctions pures, sans écran.
//
//   ditDe(nom, ici)                      la phrase de cette cible et ses mots de menu ; null : personne ne l'a encore écrite
//   lIdDe(nom)                           « réglage osc1.onde@0 » : « osc1.onde » ; null : ce n'est pas un réglage
//   enLignes(s, large, mesure)           la phrase, coupée entre deux mots
//   aCote(q, x, l, h, F)                 la boîte de la bulle : hors de ce qu'elle explique, dans la fenêtre
//   sousLaSouris(p, l, h, F)             celle du menu
import { reglageNomme } from '../../../gen/registre';
import { lesHuit } from '../../../modele/huit';
import { A_PART, DANS_COMPOSE, EXACTS, GRILLE, HUIT, MENU, MOTIFS, type Dit } from '../../textes/compose-aide';
import { REGLAGES } from '../../textes/compose-aide-reglages';
import type { Boite } from '../place';
import type { Point } from '../souris';

/** Ce que l'app en sait à cet instant. */
export interface Ici {
  /** Ce qu'écrit la grille ; null : il n'y a pas de bras. */
  readonly sorte: keyof typeof GRILLE | null;
  /** Dans COMPOSE : une scène y est une section, et la carte a des noms que LIVE prend pour autre chose. */
  readonly compose: boolean;
  /** Le nom de cette macro du bras choisi, et si c'est un kit. */
  macro(rang: number): { readonly nom: string; readonly kit: boolean };
}

/** « à droite, » : une des huit du bras, quand tout le son est ouvert et qu'une autre du même réglage est sous la chaîne
 * (`lesHuit`, ../sound/etat.svelte.ts). C'est la même molette. */
const REGLAGE = /^réglage (?:à droite, )?([^@]+?)(?:@(\d+))?$/;
export const lIdDe = (nom: string): string | null => REGLAGE.exec(nom)?.[1] ?? null;

/** La phrase d'un réglage du registre ; null : il n'a pas la sienne, ou ce n'en est pas un. */
export function duRegistre(id: string): string | null {
  const r = reglageNomme(id);
  return r === undefined ? null : (REGLAGES[`${r.module}.${r.court}`] ?? null);
}
/** Une des huit, sous son nom ; un son réassigné à la main a les siens, dont on ne sait que ce qu'est une macro. */
function laMacro(rang: number, ici: Ici): string | null {
  const { nom, kit } = ici.macro(rang);
  const phrases: Readonly<Record<string, string>> = kit ? HUIT.kit : HUIT.instrument;
  return (lesHuit(kit)[rang] === nom ? phrases[nom] : undefined) ?? duRegistre('macro.valeur');
}
function dUnReglage(id: string, rang: number, ici: Ici): string | null {
  if (id === 'macro.valeur') return laMacro(rang, ici);
  const sien = A_PART[id] ?? duRegistre(id);
  // « lfo2.vers », « env_mod.quantite » : ce que mène une source, et de combien.
  return sien ?? A_PART[/^(?:lfo\d|env_mod)\.(vers|quantite)$/.exec(id)?.[1] ?? ''] ?? null;
}

export function ditDe(nom: string, ici: Ici): Dit | null {
  const m = REGLAGE.exec(nom);
  if (m !== null) {
    const dit = dUnReglage(m[1] ?? '', Number(m[2] ?? 0), ici);
    return dit === null ? null : { dit };
  }
  if (nom === 'grille') return ici.sorte === null ? null : { dit: GRILLE[ici.sorte], droit: MENU.oterIci };
  const sienne = ici.compose ? DANS_COMPOSE.find(([la]) => la.test(nom))?.[1] : undefined;
  return (
    sienne ?? (Object.hasOwn(EXACTS, nom) ? EXACTS[nom] : undefined) ?? MOTIFS.find(([la]) => la.test(nom))?.[1] ?? null
  );
}

// --- Où ------------------------------------------------------------------------------------------------------------------

/** Ce que la fenêtre laisse : ses bords, et la barre, dont les vides sont à macOS (un clic y déplace la fenêtre). */
export interface Fenetre {
  readonly L: number;
  readonly H: number;
  readonly barre: number;
}
/** Du bord de la fenêtre, et de ce qu'elle explique, en unités. */
export const [BORD, ECART] = [6, 6] as const;

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), Math.max(a, b));

/** Une phrase coupée entre deux mots, chaque ligne sous « large ». Un mot seul trop long garde sa ligne. */
export function enLignes(s: string, large: number, mesure: (s: string) => number): readonly string[] {
  const l: string[] = [];
  for (const mot of s.split(' ')) {
    const suite = `${l.at(-1) ?? ''} ${mot}`.trim();
    if (l.length > 0 && mesure(suite) <= large) l[l.length - 1] = suite;
    else l.push(mot);
  }
  return l;
}

/**
 * À côté de « q » : dessous, sinon dessus, sinon à droite, à gauche ; au droit de la souris (x), et jamais par-dessus. Une
 * cible qui prend toute la fenêtre ne laisse de place nulle part : la bulle se tient alors au bord le plus loin de la souris.
 */
export function aCote(q: Boite, souris: Point, l: number, h: number, F: Fenetre): Boite {
  const x = borne(souris.x - l / 2, BORD, F.L - BORD - l);
  const y = borne(souris.y - h / 2, BORD, F.H - BORD - h);
  const ou: readonly (readonly [number, number])[] = [
    [x, q.y + q.h + ECART],
    [x, q.y - ECART - h],
    [q.x + q.l + ECART, y],
    [q.x - ECART - l, y],
  ];
  const tient = ou.find(([u, v]) => u >= BORD && v >= BORD && u + l <= F.L - BORD && v + h <= F.H - BORD);
  const [u, v] = tient ?? [x, souris.y > F.H / 2 ? BORD : F.H - BORD - h];
  return { x: u, y: v, l, h };
}
/** Sous la souris, vers la droite ; au bord, il se retourne. Jamais sur la barre. */
export function sousLaSouris(p: Point, l: number, h: number, F: Fenetre): Boite {
  const x = p.x + l <= F.L - BORD ? p.x : p.x - l;
  const y = p.y + h <= F.H - BORD ? p.y : p.y - h;
  return { x: borne(x, BORD, F.L - BORD - l), y: borne(y, F.barre, F.H - BORD - h), l, h };
}
