// La ligne d'aide d'un élément reconnu (sortes.ts) : ce qu'il est, puis ses gestes. Rien ici ne demande une mise en
// page au navigateur (ni innerText, ni place) : on n'y lit que des attributs et des textes.
import { GESTES, type Geste, type GestesDUneSorte, type Sorte } from '../../textes/simple-aide';
import type { Cible } from './sortes';

export interface Ligne {
  readonly nom: string;
  readonly gestes: readonly Geste[];
}

/** Le premier texte écrit dans cet élément : le nom d'un bouton qui n'en porte pas d'autre. */
function premierTexte(e: Element): string {
  const textes = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const t = textes.currentNode.nodeValue?.trim() ?? '';
    if (t !== '') return t;
  }
  return '';
}

/** Le nom que porte l'élément : celui que lit un lecteur d'écran. */
function nommer(e: Element): string {
  const dit = e.getAttribute('aria-label')?.trim() ?? '';
  if (dit !== '') return dit;
  const champ = e instanceof HTMLInputElement ? e.labels?.[0] : undefined;
  return champ ? premierTexte(champ) : premierTexte(e);
}

/** Sa bulle ; celle de ce qui n'entoure que lui, s'il n'en a pas (le volet des macros). */
function bulle(e: Element): string {
  const autour = e.parentElement;
  return (
    e.getAttribute('title') ??
    (autour?.childElementCount === 1 ? autour.getAttribute('title') : null) ??
    ''
  ).trim();
}

/** Un nom, et sa bulle si elle en dit plus. */
function avecSaBulle(e: Element): string {
  const [nom, plus] = [nommer(e), bulle(e)];
  if (plus === '' || plus === nom) return nom;
  // « Expert », et « Expert is off: only the essentials are shown » : la seconde suffit.
  return nom === '' || plus.startsWith(nom) ? plus : `${nom}: ${plus}`;
}

/** Une ligne écrite d'un trait par une autre fiche : « Idea · hover: listen · click: write ». */
function lire(ligne: string): Ligne {
  const [nom = '', ...gestes] = ligne.split(' · ');
  return {
    nom,
    gestes: gestes.map((g): Geste => {
      const i = g.indexOf(': ');
      return i < 0 ? [g, ''] : [g.slice(0, i), g.slice(i + 2)];
    }),
  };
}

/** Les sortes qui ne se nomment pas par leur seul aria-label. Celui d'une source dit déjà son geste (« LFO 1: drag onto
 * a setting ») : on lit son nom écrit. */
const NOMS: Partial<Record<Sorte, (e: Element) => string>> = { simple: avecSaBulle, source: premierTexte };

/** Ce que dit la ligne de cette cible, à la souris ou au clavier ; null : elle n'a rien à dire. */
export function decrire(
  c: Cible,
  auClavier: boolean,
  lignes: Readonly<Record<string, string>>,
  expert = false,
): Ligne | null {
  if (typeof c.sorte !== 'string') return lire(lignes[c.sorte.cle] ?? '');
  const s: GestesDUneSorte = GESTES[c.sorte];
  const nom = s.nom ?? (NOMS[c.sorte] ?? nommer)(c.element);
  // Un choix parmi quelques-uns ne dit rien sans son groupe : « Show: 2 ».
  const groupe = c.element.getAttribute('role') === 'radio' ? groupeDe(c.element) : '';
  const cache = expert ? [] : (s.enExpert ?? []);
  const gestes = (auClavier ? (s.clavier ?? []) : s.souris).filter(([geste]) => !cache.includes(geste));
  if (nom === '' && groupe === '' && gestes.length === 0) return null;
  return { nom: [groupe, nom].filter((x) => x !== '').join(': '), gestes };
}
/** Le groupe d'un choix : « Show » pour « 2 ». */
const groupeDe = (e: Element): string => e.closest('[role="radiogroup"]')?.getAttribute('aria-label') ?? '';

/** La même ligne, mot pour mot ? */
export const memeLigne = (a: Ligne | null, b: Ligne | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.nom === b.nom &&
    a.gestes.length === b.gestes.length &&
    a.gestes.join() === b.gestes.join());
