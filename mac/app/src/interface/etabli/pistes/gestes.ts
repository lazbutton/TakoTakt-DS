// Ajouter, doubler, retirer une piste depuis la feuille des pistes : les opérations du modèle, donc l'annulation de
// l'app (⌘Z et les deux flèches), la piste choisie, et ce qu'elle en annonce.
import { placeDeLaTranche } from '../../../modele';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { etabli } from '../../etat/etabli.svelte';
import { annoncer } from '../annonces/annoncer';
import {
  apresRetrait,
  laNouvelle,
  operationDAjout,
  peutAjouter,
  seDuplique,
  seRetire,
  type Instrument,
} from './loi';

/** Elle n'en tient pas plus : la feuille se referme, et elle le dit. */
function complet(): void {
  etabli.fermer();
  annoncer('annonce-plateau', { quoi: 'TRACKS' });
}

/** La piste qu'on vient de faire : on la choisit, la feuille se referme, et elle la pousse à sa place. */
function venue(tranche: number): void {
  atelier.choisirPiste(tranche);
  etabli.fermer();
  annoncer('annonce-pousse', { rang: placeDeLaTranche(atelier.projet, tranche) });
}

/** Une piste attend son son : la suivante attend son tour. */
let enRoute = false;

export async function ajouter(i: Instrument): Promise<void> {
  if (enRoute) return;
  if (!peutAjouter(atelier.projet, i)) return complet();
  enRoute = true;
  try {
    const fichier = await sonotheque.fichier(i.son);
    // Le morceau a pu changer pendant la lecture du son.
    if (fichier === null || !peutAjouter(atelier.projet, i)) return;
    const avant = atelier.projet;
    atelier.faire(operationDAjout(avant, i, fichier));
    const tranche = laNouvelle(avant, atelier.projet);
    if (tranche !== null) venue(tranche);
  } finally {
    enRoute = false;
  }
}

export function dupliquer(tranche: number): void {
  if (!seDuplique(atelier.projet, tranche)) return complet();
  const avant = atelier.projet;
  atelier.faire({ op: 'dupliquer_piste', tranche });
  const nouvelle = laNouvelle(avant, atelier.projet);
  if (nouvelle !== null) venue(nouvelle);
}

/** La feuille reste ouverte ; ⌘Z rend la piste. */
export function retirer(tranche: number): void {
  if (!seRetire(atelier.projet, tranche)) return;
  const suite = apresRetrait(atelier.projet, tranche);
  atelier.faire({ op: 'retirer_piste', tranche });
  if (suite !== null) atelier.choisirPiste(suite);
}
