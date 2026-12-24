// Huit pistes pour les essais des raccords (S118) : le morceau des planches, qui en a six, et deux de plus, chacune sur
// sa tranche (9 et 10). Leurs noms portent ce qu'un nom de fichier refuse, et le double d'un autre.
import {
  appliquer,
  auMorceau,
  lesPistes,
  reglageDeScene,
  type Adresse,
  type Operation,
  type Projet,
} from '../../src/modele';
import { morceauCompo } from './compo-morceau';

export const NOM_DE_LA_SEPTIEME = 'Nappe / air: haute';

const faire = (p: Projet, operation: Operation): Projet => appliquer(p, operation).projet;
const regle = (p: Projet, adresse: Adresse, valeur: number): Projet => faire(p, { op: 'regler', adresse, valeur });

export function huitPistes(): Projet {
  let p = faire(morceauCompo(), { op: 'ajouter_piste', sorte: 'melodie', nom: NOM_DE_LA_SEPTIEME });
  p = faire(p, { op: 'ajouter_piste', sorte: 'accords', nom: 'Accords' });
  for (const tranche of [9, 10]) {
    for (const pas of [0, 4, 8, 12]) {
      p = regle(p, { tranche, rang: pas, id: 'pas.actif' }, 1);
      p = regle(p, { tranche, rang: pas, id: 'pas.note' }, 71);
    }
  }
  return p;
}

/** Huit pistes et deux mesures, où les huit jouent : de quoi écrire les pistes d'un coup, sans attendre. */
export function huitPistesCourtes(): Projet {
  let p = regle(huitPistes(), auMorceau('morceau.nb_scenes'), 1);
  p = regle(p, auMorceau('scene.cycle', 0), 2);
  for (const { tranche } of lesPistes(p)) {
    const id = reglageDeScene(tranche);
    if (id !== null) p = regle(p, auMorceau(id, 0), 1);
  }
  return p;
}
