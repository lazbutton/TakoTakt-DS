// La ligne HARMONY (S822), sous le nom des sections : les degrés de chacune, là où ils tombent. La même suite qu'à gauche, et le trait
// continue, comme pour les motifs. Cliquer montre la section ; tirer sa ligne sur une autre lui donne ses accords. Au bout de la console, la
// tonalité : un clic ouvre KEY, SCALE, SWING et TAP dessous (ouvert.ts). D'après la maquette (vivant.js, « harmonie »).
import { reglage } from '../../../../gen/registre';
import { auMorceau } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { CHORDS } from '../../../textes/bras-chords';
import { ACCORDS as T } from '../../../textes/compose-accords';
import { accord } from '../../harmonie/accord.svelte';
import { corde, SECTIONS, trace } from '../../mouvement';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, coupe, FAIBLE, FOND, largeurMot, lib, MOT, trait } from '../../traits';
import { carte } from '../carte/etat.svelte';
import { colonnesDeLaCarte, type Colonne } from '../carte/loi';
import { vue as laCarte } from '../carte/vue.svelte';
import { compose } from '../etat.svelte';
import { lecture } from '../lecture.svelte';
import type { PlaceDeCompose } from '../place';
import { dit } from './dit.svelte';
import { ouvert, suiteTiree } from './etat.svelte';
import type { LigneVue } from './lire';
import { vue } from './vue.svelte';

/** Où commence le nom d'un bras dans la console (../console/) : HARMONY s'y aligne. */
const NOM = 25;
/** De haut en bas : les lettres, le trait. Une petite fenêtre y a 22 points. */
const [LETTRES, TRAIT] = [3.4, 13.5] as const;
const TIRETS = [2, 2.7] as const;
/** L'air après un degré, pour une taille de 1 : deux voisins ne se lisent pas comme un seul. */
const AIR = 3.8;
/** Un temps, au plus large ; la taille d'un degré quand il a sa place, et serré. */
const [TEMPS, GRAND, PETIT] = [12, 1.25, 1] as const;
const TONIQUES = reglage('morceau.tonique').choix;

/** La tonalité, telle qu'elle s'écrit ; et où elle est, pour ce qui s'ouvre dessous. */
export const motDeLaTonalite = (): string =>
  `${TONIQUES[atelier.valeur(auMorceau('morceau.tonique'))] ?? ''} ${CHORDS.gammes[atelier.valeur(auMorceau('morceau.mode'))] ?? ''}`;
const aDroite = (C: PlaceDeCompose): number => C.console.l - 4;

export function laLigne(C: PlaceDeCompose, X: Contexte, h: number): void {
  const H = Math.max(C.cible, h);
  const y = (h - H) / 2;
  const ton = motDeLaTonalite();
  const w = largeurMot(ton, GRAND);
  const x = aDroite(C) - w;
  lib(X.E, x, LETTRES, ton, { n: ouvert.tonalite ? BLANC : CLAIR, z: GRAND });
  X.cible(x - 5, y, w + 10, H, { nom: 'la tonalité, sous la barre', faire: () => ouvert.basculerLaTonalite() });
  // Ce que vient de faire un geste se lit à la place du mot.
  const s = dit.mot;
  lib(X.E, NOM, LETTRES, coupe(s ?? T.harmonie, x - NOM - 8, GRAND), { n: s === null ? MOT : BLANC, z: GRAND });
  const cols = colonnesDeLaCarte(laCarte.mesures, C.carte.l, carte.propose !== null);
  X.dans(C.carte.x - C.harmonie.x, 0, (Y) => {
    for (const [k, c] of cols.entries()) uneSection(Y, C, cols, k, c, y, H);
  });
}

function uneSection(
  X: Contexte,
  C: PlaceDeCompose,
  cols: readonly Colonne[],
  k: number,
  c: Colonne,
  y: number,
  H: number,
): void {
  // prettier-ignore
  const { E } = X;
  const propose = carte.propose !== null;
  const { tient } = suiteTiree;
  // Ce qu'on tire d'une autre section s'y voit déjà, en pointillé : il n'est pas écrit.
  const vise = tient !== null && carte.vise?.section === k && k !== tient.de;
  const l: LigneVue | undefined = vue.ligne[vise ? tient.de : k];
  if (l === undefined) return;
  const { section } = compose;
  const gauche = cols[k - 1];
  const continue_ = !vise && gauche !== undefined && vue.ligne[k - 1]?.suite === l.suite;
  const la = !propose && k === section;
  const pareille = !propose && vue.ligne[section]?.suite === l.suite;
  const blanche = vise || la || (accord.avec && pareille);
  const ne = propose ? trace(X, 'proposition', k, SECTIONS) : 1;
  const x0 = continue_ ? gauche.x + gauche.w : c.x;
  const fin = c.x + c.w * ne;
  if (vise || propose) trait(E, [[x0, TRAIT], [fin, TRAIT]], blanche ? BLANC : CLAIR, { gras: 0.7, tirets: TIRETS }); // prettier-ignore
  else corde(X, `harmonie ${k}`, x0, c.x + c.w, TRAIT, blanche ? BLANC : pareille ? MOT : FOND, { gras: blanche ? 0.8 : 0.6 }); // prettier-ignore

  const parTemps = Math.min((c.w - 4) / l.temps, TEMPS);
  const lieu = (t: number): number => c.x + 1 + t * parTemps;
  // Leurs noms, chacun là où il tombe ; trop serrés pour cela, l'un après l'autre, tant qu'il y en a la place.
  const place = (i: number): number => (l.accords[i + 1] === undefined ? c.x + c.l : lieu(l.accords[i + 1]?.de ?? 0));
  const aSaPlace = l.accords.every((a, i) => largeurMot(a.dit, GRAND) + AIR * GRAND <= place(i) - lieu(a.de));
  const z = aSaPlace ? GRAND : PETIT;
  const ici = !propose && !vise && lecture.joue === k ? vue.entendu : -1;
  let suivant = c.x;
  for (const a of l.accords) {
    const xa = lieu(a.de);
    if (xa > fin) break;
    const vif = a.k === ici;
    trait(E, [[xa, TRAIT - 2], [xa, TRAIT + 2]], vif || blanche ? BLANC : pareille ? MOT : FAIBLE, { gras: 0.6 }); // prettier-ignore
    const u = aSaPlace ? xa : suivant;
    const apres = u + largeurMot(a.dit, z) + AIR * z;
    // Sans sa place, il se tait : son trait reste, et la règle le nomme.
    if (apres > c.x + c.l + 1) continue;
    suivant = apres;
    lib(E, u, LETTRES + 2.5 * (GRAND - z), a.dit, { z, n: vif || blanche ? BLANC : pareille || propose ? CLAIR : MOT });
  }
  if (propose) return;
  X.cible(c.x - 2.5, y, c.l, H, {
    nom: `harmonie ${k}`,
    curseur: 'grab',
    faire: () => compose.choisir(k),
    glisser: (_d, _v, g) => suiteTiree.mener(k, { x: C.carte.x + g.x, y: C.harmonie.y + g.y }),
    lacher: () => suiteTiree.lacher(),
  });
}
