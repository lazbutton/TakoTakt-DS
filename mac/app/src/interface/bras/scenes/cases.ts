// Ce qui se règle d'une scène, en cases : sa place, sa longueur, son énergie ; et WHEN, quand part une scène qu'on lance,
// qui vaut pour tout le morceau. Les dessins du haut : le gué pour les deux premières, la grande roue pour les autres.
import { auMorceau, valeurDe, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { pageDeLOrdre, pageDesScenes } from '../../pupitre/pages';
import { SCENES as T } from '../../textes/bras-scenes';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { avancer, mener, type Meneur } from '../pas/mener';
import { montrer, type Montre } from '../sound/montre';
import { allonger, deplacer, ecrite } from './ecrire.svelte';

export function casesDeLaScene(p: Projet, k: number): readonly Montre[] {
  const une = (id: 'scene.cycle' | 'scene.energie', nom: string, page: Montre['dessin']['page']): Montre => ({
    ...montrer(p, auMorceau(id, k), { nom, dessin: { page } }),
    id,
  });
  const depart = montrer(p, auMorceau('morceau.depart'), {
    nom: T.cases.depart,
    dessin: { page: pageDesScenes(k, 1) },
  });
  return [
    {
      ...depart,
      id: 'place',
      nom: T.cases.place,
      choix: nombreDeScenes(),
      place: k,
      dit: String(k + 1),
      vain: nombreDeScenes() < 2,
      dessin: { page: pageDeLOrdre(k, 0) },
      ecrire: (vers) => (vers === k ? null : { op: 'deplacer_scene', de: k, vers }),
    },
    {
      ...une('scene.cycle', T.cases.mesures, pageDeLOrdre(k, 3)),
      dit: String(valeurDe(p, auMorceau('scene.cycle', k))),
    },
    une('scene.energie', T.cases.energie, pageDesScenes(k, 3)),
    tempo(p, k),
    { ...depart, id: 'morceau.depart', dit: T.departs[depart.place] ?? depart.dit },
  ];
}

/** Le tempo de la scène ; « SONG » : celui du morceau. Rien ne joue sous 40, et le doigt ne s'y arrête pas. */
function tempo(p: Projet, k: number): Montre {
  const m = montrer(p, auMorceau('scene.tempo', k), {
    nom: T.cases.tempo,
    dessin: { page: pageDeLOrdre(k, 3) },
  });
  return {
    ...m,
    id: 'scene.tempo',
    // Un tempo se dit en entier.
    dit: m.place === 0 ? m.dit : String(Math.round(valeurDe(p, auMorceau('scene.tempo', k)))),
    ecrire(vers, depart) {
      const o = m.ecrire(vers, depart);
      if (o === null || o.op !== 'regler' || o.valeur === null) return o;
      const v = o.valeur < 20 ? 0 : Math.max(Math.round(o.valeur), 40);
      return v === valeurDe(p, o.adresse) ? null : { ...o, valeur: v };
    },
  };
}

export const meneur: Meneur = {
  lire: (id) => casesDeLaScene(atelier.projet, ecrite.scene).find((m) => m.id === id) ?? null,
  ecrire(o, _, numero) {
    if (o.op === 'deplacer_scene') deplacer(o.de, o.vers, numero);
    else atelier.faire(o, numero);
  },
};
const [COURSE, CRAN] = [90 * 2, 14 * 8];
export const actesDeLaCase = (m: Montre): Actes => ({
  nom: m.id === 'scene.cycle' ? 'mesures' : `réglage ${m.id}`,
  faire() {
    const la = bras.croix === m.id;
    bras.croix = m.id;
    if (m.id === 'scene.cycle') allonger(ecrite.scene);
    else if (la && m.id !== 'place') avancer(meneur, m.id);
  },
  glisser(d, _, g) {
    bras.croix = m.id;
    mener(meneur, g.numero, m.id, d / (m.choix === null ? COURSE : CRAN));
  },
});
