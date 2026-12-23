// Retirer des prises une note qu'on n'a fait qu'écouter, sans rien perdre des autres (ecoute.ts). Une fonction pure.
import type { MsgNoteJouee } from '../../../gen/protocole';
import type { NotePrise } from '../../etat/capture';

/**
 * Ce qu'il faut redire aux prises pour qu'elles aient les mêmes notes, moins la dernière de cette piste à cette
 * hauteur. Dans l'ordre où elles ont commencé : une note d'avant la précédente ferait croire à une autre lecture.
 */
export function sansLaDerniere(prises: readonly NotePrise[], tranche: number, note: number): MsgNoteJouee[] {
  const rang = prises.findLastIndex((n) => n.tranche === tranche && n.note === note);
  return prises
    .filter((_, i) => i !== rang)
    .sort((a, b) => a.debut - b.debut)
    .flatMap((n) => {
      const dit: MsgNoteJouee = {
        type: 'note_jouee',
        tranche: n.tranche,
        note: n.note,
        velocite: n.velocite,
        midi: 1,
        lecture: 1,
        pas_morceau: n.debut,
      };
      return n.fin === null ? [dit] : [dit, { ...dit, velocite: 0, pas_morceau: n.fin }];
    });
}
