// Bouchon de S801 (modele/sections.ts) : « lesSections » et « secondes », aux signatures convenues. À ôter quand le contrat
// arrive, en changeant les deux imports (songs/etat.svelte.ts, export/etat.svelte.ts et export/feuille.ts).
import { auMorceau, valeurDe, type Projet } from '../../../../modele';

export interface Section {
  readonly rang: number;
  readonly nom: string;
  readonly debut: number;
  readonly mesures: number;
}
export function lesSections(p: Projet): readonly Section[] {
  let debut = 0;
  return Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, rang) => {
    const mesures = valeurDe(p, auMorceau('scene.cycle', rang));
    const s = { rang, nom: p.morceau.scenes[rang]?.nom || String.fromCharCode(65 + rang), debut, mesures };
    debut += mesures;
    return s;
  });
}
/** Le tempo de chaque section compris (0 : celui du morceau ; le moteur ne joue rien sous 40). */
export function secondes(p: Projet, section?: number): number {
  const duree = ({ rang, mesures }: Section): number => {
    const propre = valeurDe(p, auMorceau('scene.tempo', rang));
    const tempo = propre === 0 ? valeurDe(p, auMorceau('morceau.tempo')) : Math.max(propre, 40);
    return (mesures * 240) / tempo;
  };
  return lesSections(p)
    .filter((s) => section === undefined || s.rang === section)
    .reduce((total, s) => total + duree(s), 0);
}
