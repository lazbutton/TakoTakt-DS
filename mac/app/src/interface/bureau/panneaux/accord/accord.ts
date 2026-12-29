// Les réglages de l'accord choisi : ses quatre lignes, et sur la flûte ce qu'il est (ROOT, TYPE). Les cases sont celles de
// l'iPhone (../../../bras/chords/cases.ts).
import { auMorceau, type Projet } from '../../../../modele';
import { casesDesAccords } from '../../../bras/chords/cases';
import { dire } from '../../../bras/chords/dire';
import { montrer, type Dessin, type Montre } from '../../../bras/sound/montre';
import { rangChoisi } from '../../../etabli/sections/compose/chords/accords';
import { pageDUnAccord } from '../../../pupitre/pages';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import type { Groupe } from '../reglage/groupe';

/** Combien ont une ligne ; les suivants ne se règlent que sur la flûte. */
export const LIGNES = 4;

function lire(p: Projet): readonly Montre[] {
  const rang = rangChoisi();
  /** La flûte sans molette allumée : elle n'écrit ni la durée, ni l'écart, ni l'octave. */
  const nue = (): Dessin => ({ page: pageDUnAccord(rang, -1) });
  const siennes = casesDesAccords(p);
  const la = (id: string): readonly Montre[] => siennes.filter((m) => m.id === id);
  const un = (id: 'accord.voicing' | 'accord.octave', nom: string): Montre => ({
    ...montrer(p, auMorceau(id, rang), { nom, dessin: nue() }),
    id,
  });
  return [
    ...la('accord.duree').map((m) => ({ ...m, dessin: nue() })),
    ...la('accord.renversement'),
    un('accord.voicing', T.ecart),
    un('accord.octave', T.octave),
    ...la('accord.fondamentale'),
    ...la('accord.qualite'),
  ];
}
export const lAccordChoisi: Groupe = { lire, apres: dire };
