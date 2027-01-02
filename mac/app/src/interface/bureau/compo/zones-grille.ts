// La grille d'une mélodie, d'une basse, des accords, d'un arpège ou d'une boucle, en zones : la ligne d'état, les noms, les
// notes, ce qui est dessous ; et par-dessus, la tête de lecture. Un lieu lui donne sa boîte, et c'est tout (un kit :
// zones-kit.ts). Où va chaque chose : reperes/place.ts.
import type { Boite, Zone } from '../page';
import { bande } from './bande';
import { ecriture } from './etat.svelte';
import { bandeDesForces, coteDesForces } from './forces';
import { grille, hauteurs } from './grille';
import { reperes } from './reperes/choix.svelte';
import { coteDuFiligrane, leFiligrane } from './reperes/dessous';
import { ligneDEtat } from './reperes/etat';
import { placeDeLaGrille } from './reperes/place';
import { laTete } from './reperes/tete';

export function zonesDeLaGrille(b: Boite): readonly Zone[] {
  const { sorte } = ecriture;
  if (sorte === null || sorte === 'kit') return [];
  const P = placeDeLaGrille(b, reperes.dessous);
  const enLignes = sorte === 'note' || sorte === 'degre';
  const forces = reperes.dessous === 'forces';
  const d = (q: Boite): Boite => ({ ...q, x: q.x - b.x, y: q.y - b.y });
  const comptees = {
    etat: d(P.etat),
    noms: d(P.noms),
    notes: d(P.notes),
    dessous: P.dessous === null ? null : d(P.dessous),
    cote: null,
  };
  const zones: Zone[] = [{ nom: 'l’état de la grille', ...P.etat, air: [4, 0, 2, 0], dessiner: ligneDEtat }];
  if (enLignes) zones.push({ nom: 'les hauteurs', ...P.noms, air: [4, 0, 0, 0], dessiner: hauteurs });
  zones.push(
    enLignes
      ? { nom: 'la grille', ...P.notes, air: [0, 0, 2, 0], dessiner: grille }
      : { nom: 'la bande', ...P.notes, air: [0, 0, 2, 0], dessiner: bande },
  );
  if (P.dessous !== null && P.cote !== null)
    zones.push(
      { nom: 'le nom du dessous', ...P.cote, air: [4, 0, 0, 0], dessiner: forces ? coteDesForces : coteDuFiligrane },
      { nom: 'le dessous', ...P.dessous, air: [0, 0, 2, 0], dessiner: forces ? bandeDesForces : leFiligrane },
    );
  zones.push({ nom: 'la tête', ...b, air: [0, 0, 2, 0], dessus: true, dessiner: (X) => laTete(X, comptees) });
  return zones;
}
