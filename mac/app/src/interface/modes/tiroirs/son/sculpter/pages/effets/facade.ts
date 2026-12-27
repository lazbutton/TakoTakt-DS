// La façade d'un effet, tirée du registre : ses huit cases, ce qu'elles deviennent quand le temps se cale
// sur le tempo, et les bascules qui n'ont pas de case (elles vont au menu de la poignée). Rien ici ne
// nomme un effet : un effet ajouté au registre s'affiche sans toucher à l'écran.
import { MODULES, reglage, type IdReglage, type Module, type Reglage } from '../../../../../../../gen/registre';

/** Une case de la façade : un réglage, ou le choix d'une page (les bandes de l'Égaliseur). */
export type Case =
  | { readonly sorte: 'reglage'; readonly id: IdReglage; readonly legende: string | undefined }
  | { readonly sorte: 'page'; readonly page: string; readonly nom: string; readonly nombre: number };

/** La famille des effets et leur nom : ce que la bibliothèque montre. */
export interface Famille {
  readonly nom: string;
  readonly effets: readonly Module[];
}

export const EFFETS_DU_REGISTRE: readonly Module[] = MODULES.filter((m) => m.famille !== null).toSorted(
  (a, b) => (a.instances[0]?.code ?? 0) - (b.instances[0]?.code ?? 0),
);

/** Les familles dans l'ordre des codes : Couleur, Mouvement, Espace, Dynamique. */
export const FAMILLES: readonly Famille[] = [...new Set(EFFETS_DU_REGISTRE.map((m) => m.famille ?? ''))].map((nom) => ({
  nom,
  effets: EFFETS_DU_REGISTRE.filter((m) => m.famille === nom),
}));

export const moduleDe = (sorte: string): Module | undefined => EFFETS_DU_REGISTRE.find((m) => m.module === sorte);

const prefixeDe = (m: Module): string => m.instances[0]?.prefixe ?? m.module;
const complet = (m: Module, court: string): IdReglage => `${prefixeDe(m)}.${court}` as IdReglage;

/** La page montrée, de 0 à nombre − 1. */
export type Pages = Readonly<Record<string, number>>;

/** La bascule et le réglage qui remplacent celui-ci quand elle est mise, ou null. */
function synchroDe(r: Reglage): readonly [IdReglage, IdReglage] | null {
  const [bascule, remplacant] = r.synchro ?? [];
  return bascule !== undefined && remplacant !== undefined ? [bascule as IdReglage, remplacant as IdReglage] : null;
}

export function casesDeFacade(m: Module, pages: Pages, lire: (id: IdReglage) => number): Case[] {
  return m.facade.map((nom) => {
    if (nom.startsWith('@')) {
      const page = nom.slice(1);
      const p = m.pages[page];
      return { sorte: 'page', page, nom: p?.nom ?? page, nombre: p?.nombre ?? 1 };
    }
    const court = nom.replace(/\{(\w+)\}/g, (_, p: string) => String((pages[p] ?? 0) + 1));
    const id = complet(m, court);
    const s = synchroDe(reglage(id));
    // Calé sur le tempo, c'est la division qui se règle, sous le nom de ce qu'elle remplace.
    if (s !== null && lire(s[0]) >= 0.5) return { sorte: 'reglage', id: s[1], legende: reglage(id).nom };
    return { sorte: 'reglage', id, legende: undefined };
  });
}

/** Les noms courts que la façade peut montrer, pages et synchro comprises. */
function montrables(m: Module): Set<string> {
  const tous = new Set<string>();
  const pages = Object.entries(m.pages);
  for (const nom of m.facade) {
    if (nom.startsWith('@')) continue;
    let formes = [nom];
    for (const [page, { nombre }] of pages) {
      formes = formes.flatMap((f) =>
        f.includes(`{${page}}`) ? Array.from({ length: nombre }, (_, i) => f.replace(`{${page}}`, String(i + 1))) : [f],
      );
    }
    for (const court of formes) {
      tous.add(court);
      const s = synchroDe(reglage(complet(m, court)));
      if (s !== null) tous.add(s[1].slice(s[1].indexOf('.') + 1));
    }
  }
  return tous;
}

/** Les bascules que la façade ne montre pas : le menu de la poignée les coche. */
export function basculesHorsFacade(m: Module): IdReglage[] {
  const vus = montrables(m);
  return m.reglages
    .filter((court) => !vus.has(court))
    .map((court) => complet(m, court))
    .filter((id) => reglage(id).genre === 'bascule' && !reglage(id).retire);
}

/** Les réglages de ce module qu'on ne peut atteindre ni par la façade ni par le menu : il n'y en a aucun. */
export function inatteignables(m: Module): IdReglage[] {
  const vus = montrables(m);
  const coches = new Set(basculesHorsFacade(m));
  return m.reglages
    .filter((court) => !vus.has(court))
    .map((court) => complet(m, court))
    .filter((id) => !coches.has(id) && !reglage(id).retire);
}
