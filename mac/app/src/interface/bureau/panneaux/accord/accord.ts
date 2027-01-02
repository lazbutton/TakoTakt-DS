// Les réglages de l'accord choisi : ses quatre lignes, et sur la flûte ce qu'il est (ROOT, TYPE). Les mêmes à droite de COMPO et sur
// l'accord ouvert de COMPOSE. Ils se lisent dans la vue de sa suite (../../compose/accords/loi.ts) et s'écrivent dans la vraie : la
// section se met à part du même geste, quand il le faut.
import { reglage, type IdReglage } from '../../../../gen/registre';
import { auMorceau, valeurDe, type Operation, type Projet } from '../../../../modele';
import { COULEURS, fondamentaleDe, lAccord, nomDe, qualiteDe } from '../../../bras/chords/loi';
import { montrer, valeurALaPlace, type Dessin, type Montre } from '../../../bras/sound/montre';
import { ouSuite } from '../../../etat/suite.svelte';
import { pageDUnAccord } from '../../../pupitre/pages';
import { CHORDS } from '../../../textes/bras-chords';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import { enA, reglerLAccord, type Ecrit } from '../../compose/accords/loi';
import { accord } from '../../harmonie/accord.svelte';
import type { Groupe } from '../reglage/groupe';

/** Combien ont une ligne ; les suivants ne se règlent que sur la flûte. */
export const LIGNES = 4;
/** Les trente et une sortes, dans l'ordre de leurs cinq mots. */
const TYPES = COULEURS.flat();

/** Une double croche, en impulsions. */
const DOUBLE = 6;

/** Ce que vient de demander une ligne : elle le fait juste après, puis appelle « apres ». */
let dernier: Ecrit | null = null;
function ecrire(p: Projet, id: IdReglage, valeur: number): Operation | null {
  dernier = accord.ecrit(p, reglerLAccord({ [id]: valeur }));
  return dernier?.operation ?? null;
}

function lire(p: Projet): readonly Montre[] {
  const q = enA(p, accord.suiteDans(p));
  const k = accord.place;
  const a = lAccord(q, k);
  // La flûte lit la suite de la section ; sans molette allumée, elle n'écrit ni la durée, ni l'écart, ni l'octave.
  const flute = (molette: number): Dessin => {
    const page = pageDUnAccord(k, molette);
    const etat: typeof page.etat = (x, d) =>
      page.etat(enA(x, accord.suiteDans(x)), { ...d, pas: Math.max(d.pas - ouSuite().depuis / DOUBLE, 0) });
    return { page: { ...page, cle: `${page.cle} ${accord.suiteDans(p)}`, etat } };
  };
  const un = (id: IdReglage, nom: string | undefined, molette: number): Montre => {
    const adresse = auMorceau(id, k);
    return {
      ...montrer(q, adresse, { ...(nom === undefined ? {} : { nom }), dessin: flute(molette) }),
      id,
      // Un geste part toujours de la photo prise à l'appui : y revenir rend la valeur d'alors, à l'accord qu'elle est devenue.
      ecrire: (place, depart) =>
        ecrire(p, id, place === depart?.place ? valeurDe(depart.projet, depart.adresse) : valeurALaPlace(reglage(id), place)), // prettier-ignore
    };
  };
  return [
    un('accord.duree', CHORDS.temps, -1),
    un('accord.renversement', CHORDS.renversement, 3),
    un('accord.voicing', T.ecart, -1),
    un('accord.octave', T.octave, -1),
    un('accord.fondamentale', undefined, 1),
    {
      ...un('accord.qualite', undefined, 2),
      place: TYPES.indexOf(qualiteDe(a)),
      ecrire: (place) => {
        const sorte = TYPES[place];
        return sorte === undefined ? null : ecrire(p, 'accord.qualite', sorte);
      },
      dit: nomDe(fondamentaleDe(a), qualiteDe(a)),
    },
  ];
}
export const lAccordChoisi: Groupe = {
  lire,
  // La valeur de départ du registre, dans la suite de la section.
  remettre: (p, m) => ecrire(p, m.adresse.id, reglage(m.adresse.id).defaut),
  apres() {
    if (dernier !== null) accord.suivre(dernier);
    dernier = null;
    accord.dire();
  },
};
