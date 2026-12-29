// Le morceau du banc (S541) : ce que l'app a de plus lourd à jouer sans tricher. Huit pistes, chacune avec un son poussé et ses
// huit places d'effet prises, les deux retours, une batterie qui frappe à chaque pas. Les sons et l'ordre des effets sont
// ceux du banc du moteur (moteur/src/embarque/morceaux.cpp, « Full ») ; les notes, non : elles sont écrites ici.
import {
  appliquer,
  auMorceau,
  BATTERIE,
  EMPTY,
  projetDuDepart,
  type FichierSon,
  type Operation,
  type Projet,
  type Sorte,
} from '../../../modele';
import { effetDe, neuf, PLACES, poser } from '../../etabli/pieces/chaine/loi';

export const PISTES: readonly { readonly sorte: Sorte; readonly son: string }[] = [
  { sorte: 'basse', son: 'basses/reese_pousse' },
  { sorte: 'accords', son: 'nappes/super_scie_pousse' },
  { sorte: 'arpege', son: 'claviers/pluck_pousse' },
  { sorte: 'melodie', son: 'solos/flute_pousse' },
  { sorte: 'batterie', son: 'kits/neon' },
  { sorte: 'basse', son: 'basses/basse_acide_pousse' },
  { sorte: 'accords', son: 'claviers/stab_quinte_pousse' },
  { sorte: 'arpege', son: 'cloches/verre_pousse' },
];
// prettier-ignore
const EN_PLUS = ['compresseur', 'egaliseur', 'saturation', 'chorus', 'echo', 'phaser', 'reverbe', 'limiteur', 'distorsion',
  'flanger', 'fx_filtre', 'largeur', 'exciteur', 'tremolo', 'pli', 'rotatif'];
const PAS = 64;
/** Un pas sur combien : la basse et l'arpège à tous, un accord plaqué toutes les quatre doubles croches. */
const TOUS_LES: Readonly<Record<Sorte, number>> = { basse: 1, accords: 4, arpege: 1, melodie: 2, batterie: 1 };

/** « sons » : ceux de PISTES, déjà lus. */
export function morceauPlein(sons: ReadonlyMap<string, FichierSon>): Projet {
  let p = projetDuDepart({ ...EMPTY, pistes: PISTES }, sons);
  const faire = (o: Operation): void => void (p = appliquer(p, o).projet);
  const regler = (tranche: number, rang: number, id: string, valeur: number): void =>
    faire({ op: 'regler', adresse: { tranche, rang, id: id as never }, valeur });
  for (const [i, tranche] of p.places.entries()) {
    const sorte = PISTES[i]?.sorte ?? 'melodie';
    // Chaque piste commence ailleurs dans la liste : les seize effets servent tous.
    let suivant = 3 * i;
    for (let place = 0; place < PLACES; place++) {
      if (effetDe(p, tranche, place) !== null) continue;
      const pris = Array.from({ length: PLACES }, (_, k) => effetDe(p, tranche, k)?.sorte);
      while (pris.includes(EN_PLUS[suivant % EN_PLUS.length])) suivant++;
      faire(poser(tranche, place, neuf(tranche, EN_PLUS[suivant++ % EN_PLUS.length] ?? 'fx_filtre')));
    }
    if (tranche === BATTERIE)
      for (let f = 0; f < 8; f++) for (let k = f % 2; k < PAS; k += 2) regler(tranche, f * PAS + k, 'frappe.actif', 1);
    else {
      regler(tranche, 0, 'motif.longueur', PAS);
      for (let k = 0; k < PAS; k += TOUS_LES[sorte]) regler(tranche, k, 'pas.actif', 1);
    }
    regler(tranche, 0, 'tranche.envoi_echo', 20);
    regler(tranche, 0, 'tranche.envoi_reverbe', 20);
    // Huit effets à la file montent le niveau : le limiteur du général travaille sans écraser.
    regler(tranche, 0, 'tranche.volume', -12);
  }
  faire({ op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 125 });
  return p;
}
