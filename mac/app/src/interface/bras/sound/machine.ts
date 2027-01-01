// Un bras qui joue une machine : ses notes partent par le MIDI, ses voix se taisent, et son dessin vit quand même. Ici, ses
// cases : le canal, et le contrôle qu'envoie chacune des huit molettes ; puis la sortie, qui n'est pas au morceau mais à
// l'appareil (etat/claviers.svelte.ts). Les mêmes lois servent au Mac (../../bureau/sound/).
import { controleDe, joueUneMachine, jouerUneMachine, valeurDe, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { instrumentDe } from '../../etabli/pistes/loi';
import { pageDeQuiJoue } from '../../pupitre/pages';
import { MACHINE as T } from '../../textes/machine';
import { lesHuitCases, type Case } from './instrument';
import { montrer, surLaMolette, type Dessin } from './montre';

/** La page des contrôles, après celle de la sortie. */
export const PAGES_DE_LA_MACHINE = 2;

/** Qui joue ce bras : la même créature, qui suit les notes parties. */
function leJoueur(p: Projet, tranche: number): Dessin {
  const page = pageDeQuiJoue(tranche, instrumentDe(p, tranche)?.dessin ?? 'joue-piano', () => atelier.joue);
  // Le nom de son son n'est plus celui qu'on entend.
  return { page: { ...page, etat: (q, d) => ({ ...page.etat(q, d), son: '' }) } };
}
export const leCanal = (p: Projet, tranche: number): Case =>
  montrer(p, { tranche, rang: 0, id: 'piste.canal' }, { nom: T.canal, dessin: leJoueur(p, tranche) });
/** Une case par molette, à son nom : le contrôle qu'elle envoie, ou OFF. */
export const lesControles = (p: Projet, tranche: number, kit: boolean): readonly Case[] =>
  lesHuitCases(p, tranche, kit).map(
    (m, k) =>
      m && montrer(p, { tranche, rang: 0, id: controleDe(k) }, { nom: m.nom, dessin: surLaMolette(m.dessin, -1) }),
  );
export const casesDeLaMachine = (p: Projet, tranche: number, kit: boolean, page: number): readonly Case[] =>
  page === 0 ? [leCanal(p, tranche), null, null, null] : lesControles(p, tranche, kit);

// --- La sortie ------------------------------------------------------------------------------------------

export interface UneSortie {
  readonly mot: string;
  readonly la: boolean;
  /** null : elle n'est plus branchée. */
  readonly choisir: (() => void) | null;
}
/** Les sorties qu'on peut prendre, celle qu'on a comprise, même débranchée. */
export function lesSorties(tranche: number): readonly UneSortie[] {
  const { claviers } = atelier;
  const ici = claviers.portDe(tranche);
  const l = claviers.sortiesDeMachine.map(({ id, numero }) => ({
    mot: T.sortie(numero),
    la: id === ici,
    choisir: () => claviers.choisirPort(tranche, id),
  }));
  return ici === '' || l.some((x) => x.la) ? l : [...l, { mot: T.debranchee, la: true, choisir: null }];
}
/** « OUT 2  CH 1 » : où joue ce bras ; ce qui manque, sinon. */
export function ouJoue(p: Projet, tranche: number): string {
  const sortie = lesSorties(tranche).find((x) => x.la);
  const canal = valeurDe(p, { tranche, rang: 0, id: 'piste.canal' });
  return sortie === undefined ? T.aucune : `${sortie.mot}  ${T.canalDe(canal)}`;
}

/** Le bras joue une machine, ou reprend ses voix : un « défaire ». Les voix d'ici finissent leur note d'elles-mêmes. */
export function brancher(tranche: number, oui: boolean): void {
  if (joueUneMachine(atelier.projet, tranche) !== oui) atelier.faire(jouerUneMachine(tranche, oui));
}
