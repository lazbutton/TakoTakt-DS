// Le dessin de TOUCH : l'effet, avec les valeurs que lui donne le moteur sous ce doigt ; sans doigt, celles du repos de la
// surface.
import { auMorceau, nomDeLaPiste, valeurDe } from '../../../modele';
import { LIVE } from '../../textes/bras-live';
import { sansCadre } from '../sound/epure';
import type { DessinDuHaut } from '../page';
import { demander, laReverbe, leFiltre, lEcho, lesBits, type GesteDuDoigt, type Place } from './loi';

/** Où se tient le rond quand personne ne le touche. */
export const REPOS: Place = [0.5, 0.5];
const GENERAL = 7;
/** Le type que dessine chacun, tel que le pose le moteur : LP 24 ou HP, HALL. */
const [LP24, HP, HALL, TAILLE] = [1, 2, 2, 70];
const DESSINS = {
  filter: ['cafe', sansCadre('cafe')],
  echo: ['ricochets', sansCadre('ricochets')],
  crush: ['colline', sansCadre('colline')],
  space: ['cathedrale', sansCadre('cathedrale')],
} as const;

export function dessinDuDoigt(geste: GesteDuDoigt, place: Place | null, vises: readonly number[]): DessinDuHaut {
  const q = demander(geste, place ?? REPOS);
  const [ecran, sien] = DESSINS[geste];
  const seul = vises.length === 1 ? vises[0] : undefined;
  return {
    ecran,
    sien,
    molette: -1,
    tranche: seul ?? GENERAL,
    cle: `doigt ${geste}`,
    etat(p) {
      const piste = seul === undefined ? '' : nomDeLaPiste(p, seul);
      if (geste === 'filter') {
        const f = leFiltre(q);
        return { v: [f.grave ? LP24 : HP, Math.round(f.hz), Math.round(f.reso), 0], piste };
      }
      if (geste === 'echo') {
        const e = lEcho(q);
        const tempo = valeurDe(p, auMorceau('morceau.tempo'));
        const mot = LIVE.temps[e.pas as keyof typeof LIVE.temps];
        return { v: [(e.pas * 15000) / tempo, Math.round(e.retour), 0, Math.round(e.part)], mot };
      }
      if (geste === 'crush') {
        const b = lesBits(q);
        return { v: [Math.round(b.bits), Math.round(b.hz), 0, Math.round(b.part)] };
      }
      const r = laReverbe(q);
      return { v: [HALL, TAILLE, Math.round(r.duree * 10) / 10, Math.round(r.part)], piste };
    },
  };
}
