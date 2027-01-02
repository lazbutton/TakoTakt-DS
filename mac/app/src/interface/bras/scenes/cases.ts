// Ce qui se règle d'une scène, en cases : sa place, sa longueur, son énergie, son tempo, ses accords ; et WHEN, quand part une
// scène qu'on lance, qui vaut pour tout le morceau. Les dessins du haut : le gué pour les deux premières, la grande roue pour les autres.
import {
  auMorceau,
  detacher,
  scenesDeLaSuite,
  suiteDeLaScene,
  suitesEcrites,
  valeurDe,
  type Projet,
} from '../../../modele';
import { fluteDeLaScene } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { pageDeLOrdre, pageDesScenes } from '../../pupitre/pages';
import { SCENES as T } from '../../textes/bras-scenes';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { avancer, mener, type Meneur } from '../pas/mener';
import { montrer, type Montre } from '../sound/montre';
import { sousLeDoigt } from '../sousledoigt.svelte';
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
    lesAccords(p, k),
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

/** Les accords que joue la scène : le numéro de leur suite. Deux scènes au même numéro les partagent ; on la mène d'une suite
 * écrite à l'autre, et une place de plus, au bout, lui donne les siens tant qu'elle les partage. */
function lesAccords(p: Projet, k: number): Montre {
  const suite = suiteDeLaScene(p, k);
  const suites = suitesEcrites(p);
  const partage = scenesDeLaSuite(p, suite).length > 1;
  const adresse = auMorceau('scene.suite', k);
  const choix = suites.length + (partage ? 1 : 0);
  return {
    ...montrer(p, adresse, { nom: T.cases.accords, dessin: { page: fluteDeLaScene(p, k) } }),
    id: 'scene.suite',
    choix,
    place: suites.indexOf(suite),
    centre: 0,
    dit: String(suite + 1),
    vain: choix < 2,
    ecrire(vers) {
      const la = suites[vers];
      if (la === undefined) return detacher(p, k);
      return la === suite ? null : { op: 'regler', adresse, valeur: la };
    },
  };
}

export const meneur: Meneur = {
  lire: (id) => casesDeLaScene(atelier.projet, ecrite.scene).find((m) => m.id === id) ?? null,
  ecrire(o, depart, numero) {
    if (o.op === 'deplacer_scene') deplacer(o.de, o.vers, numero);
    // D'une suite à l'autre, le doigt n'écrit qu'en se levant : passer par une suite neuve n'en laisse pas une de trop.
    else if (depart.id === 'scene.suite') sousLeDoigt.ecrire(o, numero);
    else atelier.faire(o, numero);
  },
  revenir: (numero) => sousLeDoigt.ecrire(null, numero),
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
