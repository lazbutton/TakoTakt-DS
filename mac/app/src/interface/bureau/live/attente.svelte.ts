// Dans combien de mesures part ce qui attend. Le moteur le dit pour une case et pour le morceau qu'on déroule ; pour la boucle
// (lue en venant de COMPO), il dit seulement qu'une scène attend : on retient alors la mesure où celle qui joue a commencé, et
// la loi de « morceau.depart » (Sequenceur::prochain_depart, moteur/src/sequence/sequenceur.cpp) fait le reste.
import type { MessageDuMoteur } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { TRANCHES_DE_PISTE } from '../../../modele';
import { avantDePartir } from './loi';

const AUCUNE = 255;
const PAR_MESURE = 16;

class Debut {
  /** La mesure du morceau où la scène de la boucle a commencé ; null : on ne l'a pas vue. */
  mesure = $state.raw<number | null>(null);
  private avant: { readonly scene: number; readonly suivante: number } | null = null;

  /** À chaque message : la fenêtre la lui passe, LIVE ouvert ou non. */
  readonly entendre = (m: MessageDuMoteur): void => {
    if (m.type !== 'position') return;
    const { avant } = this;
    if (m.lecture === 0) {
      this.avant = null;
      if (this.mesure !== null) this.mesure = null;
      return;
    }
    this.avant = { scene: m.scene, suivante: m.scene_suivante };
    if (avant === null) {
      // La lecture vient de partir : la scène a commencé avec elle, si l'on n'en est pas plus loin que son premier tour.
      this.mesure = m.pas_morceau < PAR_MESURE ? 0 : null;
      return;
    }
    // Elle attendait et n'attend plus : partie, si l'on est au tout début d'une mesure ; sinon on y a renoncé.
    const partie = avant.suivante !== AUCUNE && m.scene === avant.suivante && m.scene_suivante !== avant.suivante;
    if (avant.scene !== m.scene || (partie && m.pas_morceau % PAR_MESURE < 2)) this.mesure = m.mesure;
  };
}
export const debut = new Debut();
magasin.entendre(debut.entendre);

/** Les mesures avant la scène qui attend, celle qu'on entend comprise ; null : aucune n'attend, ou on ne le sait pas. */
export function avantLaScene(): number | null {
  if (atelier.demandee === null) return null;
  const { moment } = live;
  if (moment.quoi === 'morceau') return Math.max(moment.reste, 1);
  const { position } = magasin;
  if (position === null || debut.mesure === null) return null;
  return avantDePartir(
    position.mesure - debut.mesure,
    atelier.valeur({ tranche: AUCUNE, rang: 0, id: 'morceau.depart' }),
    moment.mesures,
  );
}
/** Avant ce qui attend ce bras seul : une case, ou une variation. */
export function avantLeBras(tranche: number): number | null {
  const { position, variations } = magasin;
  if (position === null || !atelier.joue) return null;
  const i = TRANCHES_DE_PISTE.indexOf(tranche);
  const lettre = (variations?.attendent[i] ?? AUCUNE) === AUCUNE ? null : variations?.mesures[i];
  const mesure = atelier.caseEnAttente(tranche)?.mesure ?? lettre;
  return mesure === null || mesure === undefined ? null : Math.max(mesure - position.mesure, 1);
}
