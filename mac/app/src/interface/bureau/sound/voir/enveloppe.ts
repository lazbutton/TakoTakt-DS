// L'enveloppe : sa courbe, chaque temps écrit sous son segment, et un point qui y court à chaque note. La courbe est la loi du
// moteur ; le point, ce qu'il en dit (communs.ts : il ne le dit pas encore). Les temps n'ont pas la même échelle d'un bout à
// l'autre, sans quoi une attaque de deux millisecondes ne se verrait pas à côté d'une relâche de dix secondes.
import { ecrire, reglage, type IdReglage } from '../../../../gen/registre';
import { joueLEntree, valeurDe, type Projet } from '../../../../modele';
import { ENVELOPPES } from '../../../ecrans/son/piste';
import type { Enveloppe } from '../../../ecrans/son/loiEnveloppe';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, ETEINT, FAIBLE, grain, largeurMot, lib, MOT, trait } from '../../traits';
import { montre, son } from '../etat.svelte';
import { ouEnEstLEnveloppe, TITRE, titre } from './communs';
import { courbeDeLEnveloppe, segmentsDe, surLEnveloppe, type Segment } from './loi';
import { regarder } from './regarder.svelte';

const Z = 1.2;
/** Entre les mots de deux temps voisins : moins, et ils n'en feraient qu'un. */
const AIR = 6;
type Rang = 0 | 1 | 2;

/** Celle que montre la page ENV ; ailleurs, le volume. */
function laquelle(p: Projet, tranche: number): Rang {
  if (son.etape !== 'env') return 0;
  return Math.min(son.page + (joueLEntree(p, tranche) ? 1 : 0), 2) as Rang;
}
function lire(p: Projet, tranche: number, rang: Rang): Enveloppe {
  const de = (court: string): number =>
    valeurDe(p, { tranche, rang: 0, id: `${ENVELOPPES[rang]}.${court}` as IdReglage });
  return {
    delai: de('delai'),
    attaque: de('attaque'),
    palier: de('palier'),
    declin: de('declin'),
    maintien: de('maintien'),
    relache: de('relache'),
    courbe: de('courbe'),
    courbe_attaque: de('courbe_attaque'),
    boucle: de('boucle'),
  };
}
/** « 2 MS », « 1.2 S », « 60 % ». À l'étroit : « 2 », « 1.2S », puis arrondi ; jamais un nombre coupé, qui en dirait un autre. */
export function dit({ nom, vaut }: Segment, place: number): string {
  const { texte, unite } = ecrire(reglage(`env_ampli.${nom}`), vaut);
  const court = unite === 's' ? 'S' : '';
  const choix = [`${texte} ${unite}`.toUpperCase(), texte + court, `${Math.round(Number(texte))}${court}`];
  return choix.find((mot) => largeurMot(mot, Z) <= place) ?? '';
}

export function lEnveloppe(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { tranche, teinte } = son;
  regarder({ sondes: tranche });
  const p = montre();
  const rang = laquelle(p, tranche);
  const e = lire(p, tranche, rang);
  titre(X, l, T.enveloppes[rang], e.boucle >= 0.5 ? T.boucle : '', MOT);
  // Le nom d'un temps n'a sa ligne que s'il reste de quoi dessiner.
  const deux = h > 74;
  const pied = deux ? 20 : 11;
  const [haut, sol] = [TITRE + 3, h - pied];
  const segments = segmentsDe(e);
  const y = (v: number): number => sol - v * (sol - haut);
  trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore
  for (const s of segments) {
    const [a, b] = [s.de * l, s.a * l];
    if (s.de > 0) trait(E, [[a, haut], [a, sol + 3]], 2, { gras: 0.5 }); // prettier-ignore
    const [m, place] = [(a + b) / 2, b - a - AIR];
    lib(E, m, sol + 4, dit(s, place), { n: BLANC, a: 'c', z: Z });
    const nom = T.temps[s.nom];
    if (deux) lib(E, m, sol + 13, largeurMot(nom, 1.05) <= place ? nom : nom.slice(0, 1), { n: FAIBLE, a: 'c', z: 1.05 }); // prettier-ignore
  }
  const points = courbeDeLEnveloppe(e, segments).map(([x, v]) => [x * l, y(v)] as const);
  trait(E, points, CLAIR, { teinte, gras: 1 });
  const ou = ouEnEstLEnveloppe(tranche, rang);
  const x = ou === null ? null : surLEnveloppe(segments, ou.temps, ou.part);
  if (ou !== null && x !== null) grain(E, x * l, y(ou.niveau), BLANC, 2.2);
}
