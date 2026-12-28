// Ce que montrent les deux écrans d'une chaîne : la guirlande et l'effet de la place choisie, d'après les pages du
// Pupitre (../../../pupitre/pages.ts). Celle des lampions ne connaît que les pistes, treize noms d'effets, et une dose qui
// ne bouge pas : ici les retours et le général ont la leur, chaque effet son nom, et la dose est un vrai réglage.
import { reglage, reglageNomme, versNorme } from '../../../../gen/registre';
import { valeurDe, type Projet } from '../../../../modele';
import { EFFETS_DESSINES } from '../../../pupitre/effets';
import { ECRANS } from '../../../pupitre/ecrans/tous.js';
import { LAMPIONS, pageDeLaChaine, pageDeLEffet, type Page } from '../../../pupitre/pages';
import { court } from '../../lettres';
import { doseDe, effetDe, estAllume, nomDe, partDe, PLACES } from './loi';

/** Dix grandes lettres tiennent au-dessus du fil. */
const LETTRES = 10;

export function pageDesLampions(tranche: number, place: number): Page {
  const cent = (p: Projet, rang: number, id: ReturnType<typeof doseDe>): number =>
    id === null ? 100 : Math.round(versNorme(reglage(id), valeurDe(p, { tranche, rang, id })) * 100);
  const base = pageDeLaChaine(tranche, place, -1);
  return {
    ...base,
    cle: `lampions ${tranche}`,
    etat: (p, d) => {
      const chaine = Array.from({ length: PLACES }, (_, i) => {
        const e = effetDe(p, tranche, i);
        if (e === null) return [0, 0, 0, 1];
        const allume = estAllume(p, tranche, i) && e.plugin === undefined ? 1 : 0;
        return [LAMPIONS[e.sorte] ?? 1, cent(p, i, doseDe(e.sorte)), cent(p, i, partDe(e.sorte)), allume];
      });
      const [sorte = 0, dose = 0, part = 0] = chaine[place] ?? [];
      return { ...base.etat(p, d), v: [place + 1, sorte, dose, part], chaine, nom: '' };
    },
    dits: (p) => {
      const e = effetDe(p, tranche, place);
      return [undefined, e === null ? undefined : court(nomDe(e), LETTRES)];
    },
  };
}

/** L'effet de cette place ; null : elle est vide. Un plugin ne montre que son nom et sa prise. */
export function pageDeLaPlace(p0: Projet, tranche: number, place: number): Page | null {
  const e = effetDe(p0, tranche, place);
  if (e === null) return null;
  const page = pageDeLEffet(tranche, place, e.sorte);
  if (page === null) return null;
  if (e.plugin === undefined) return { ...page, dits: (p) => motsQuiManquent(p, tranche, place, e.sorte) };
  return { ...page, etat: (p, d) => ({ ...page.etat(p, d), v: [50, 50, 50, 50], noms: ['', '', '', ''], fort: 0 }) };
}

/** Une lettre de moins à l'écran (« FORM », « RECT ») dit la même chose. */
const memeMot = (dessin: string, registre: string): boolean => {
  const [a, b] = [dessin, registre].map((x) => x.toUpperCase().replaceAll(' ', '')) as [string, string];
  return a === b || (/^[A-Z]{4,}$/.test(a) && b.startsWith(a));
};
/** Les choix d'un effet que son dessin n'a pas (le hachoir ne sait que six divisions, la pompe que douze pistes) : leur
 * nom du registre, à la place du mot d'à côté. */
function motsQuiManquent(p: Projet, tranche: number, place: number, sorte: string): readonly (string | undefined)[] {
  const dessin = EFFETS_DESSINES[sorte];
  return (dessin?.molettes ?? []).map((m, i) => {
    const r = reglageNomme(`${sorte}.${typeof m === 'string' ? m : (m?.[0] ?? '')}`);
    const siens = ECRANS[dessin?.ecran ?? '']?.FICHE.molettes[i]?.choix;
    if (r?.genre !== 'choix' || siens === undefined) return undefined;
    const nom = r.choix[valeurDe(p, { tranche, rang: place, id: r.id })] ?? '';
    return siens.some((x) => memeMot(x, nom)) ? undefined : nom;
  });
}
