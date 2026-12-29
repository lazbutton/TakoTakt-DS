// Le morceau entier : TEMPO, SWING, KEY, SCALE. KEY emmène les accords et ce qui est écrit en notes, SCALE garde leurs degrés :
// les lois de l'iPhone (../../../bras/chords/).
import { reglage } from '../../../../gen/registre';
import { auMorceau, valeurDe, type Projet } from '../../../../modele';
import { casesDesAccords } from '../../../bras/chords/cases';
import { montrer, regler, remettre, type Montre } from '../../../bras/sound/montre';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import type { Groupe } from '../reglage/groupe';

const TEMPO = auMorceau('morceau.tempo');
/** Le tempo se règle à l'unité ; revenu au départ, il a ses dixièmes. */
function leTempo(p: Projet): Montre {
  const m = montrer(p, TEMPO, { nom: T.tempo });
  return {
    ...m,
    id: TEMPO.id,
    dit: m.dit.replace(/\.0$/, ''),
    ecrire(place, depart) {
      if (place === depart?.place) return remettre(p, depart.projet, [TEMPO]);
      const { min, max } = reglage(TEMPO.id);
      const v = Math.round(min + place * (max - min));
      return v === valeurDe(p, TEMPO) ? null : regler(TEMPO, v);
    },
  };
}
const EMMENENT = ['morceau.tonique', 'morceau.mode'];

export const leMorceau: Groupe = {
  lire: (p) => [
    leTempo(p),
    { ...montrer(p, auMorceau('morceau.swing'), { nom: T.swing }), id: 'morceau.swing' },
    ...casesDesAccords(p).filter((m) => EMMENENT.includes(m.id)),
  ],
  // Remettre la tonalité est en changer : tout ce qui est écrit suit.
  remettre(p, m) {
    const { defaut } = reglage(m.adresse.id);
    if (valeurDe(p, m.adresse) === defaut) return null;
    return EMMENENT.includes(m.id) ? m.ecrire(defaut) : { op: 'regler', adresse: m.adresse, valeur: null };
  },
};
