// LENGTH, son premier nombre : la longueur du motif, en pas. On la tourne pas par pas ; la toucher va à la mesure entière
// d'après, et la première après la dernière. Dans les deux cas, ce que le motif gagne redit ce qu'on y entendait
// (« allonger » de la grille du Mac) : rien ne change à l'oreille tant qu'on n'y écrit pas ; raccourci, ce qui dépasse dort.
import { NOMBRES, reglage } from '../../../../../gen/registre';
import type { Operation } from '../../../../../modele';
import { versCela, type Motif } from '../../../../ecrans/pas/motifs';
import { atelier } from '../../../../etat/atelier.svelte';
import { allonger } from '../../../../modes/zones/grille/gestes';
import { GrilleDePiste } from '../../../../modes/zones/grille/lois/grille';
import { tourner, type MoletteLibre } from '../../../brique';

export function molette(): MoletteLibre {
  const r = reglage('motif.longueur');
  /** Le motif d'avant le geste : le retourner en arrière rend ce qu'on avait. */
  let depart: { readonly geste: number; readonly tranche: number; readonly g: GrilleDePiste } | null = null;
  function donner(longueur: number, geste: number): void {
    const tranche = atelier.piste;
    if (depart?.geste !== geste || depart.tranche !== tranche)
      depart = { geste, tranche, g: new GrilleDePiste(atelier.projet, tranche, 0) };
    const { g } = depart;
    const ici: Motif = new GrilleDePiste(atelier.projet, tranche, 0).pas;
    const pas = versCela(tranche, ici, longueur > g.longueur ? allonger(g, g.pas, longueur) : g.pas);
    const regle: Operation = { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: longueur };
    atelier.faire(pas === null ? regle : { op: 'ensemble', nom: 'pas', operations: [pas, regle] }, geste);
  }
  const longueur = (): number => atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'motif.longueur' });
  return {
    tourner(crans, geste) {
      const vers = tourner(r, longueur(), crans);
      if (vers !== longueur()) donner(vers, geste);
    },
    toucher(_deux, geste) {
      const { colonnes } = new GrilleDePiste(atelier.projet, atelier.piste, 0);
      const vers = (Math.floor(longueur() / colonnes) + 1) * colonnes;
      donner(vers > NOMBRES.pas ? Math.min(colonnes, NOMBRES.pas) : vers, geste);
    },
  };
}
