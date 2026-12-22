// Ce que dit la boîte du son, à droite des onglets : le son de la piste ; à la batterie, le fût qu'on règle et son
// modèle (« Kick Rond »), puisque c'est lui que montrent les écrans dessous.
import { FUTS, NOMS_MODELES, reglage } from '../../gen/registre';
import { BATTERIE, valeurDe, type Projet } from '../../modele';
import { nomDuSon } from '../etat/vues';

export function nomDansLaBoite(p: Projet, tranche: number, fut: number): string {
  if (tranche !== BATTERIE) return nomDuSon(p, tranche);
  const nom = FUTS[fut]?.[0] ?? '';
  const modele = valeurDe(p, { tranche, rang: fut, id: 'fut.modele' });
  return `${nom} ${NOMS_MODELES[nom]?.[modele] ?? reglage('fut.modele').choix[modele] ?? ''}`.trim();
}
