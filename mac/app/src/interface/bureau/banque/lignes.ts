// Une ligne de la banque : une étoile, le nom du son, ses deux mots, la forme de son volume, sa durée. Ce qu'on en sait est
// mesuré (mesures.svelte.ts) : la forme est celle d'une note tenue une seconde, sur 2,2 secondes.
import { couleurDuBras, BLANC, CLAIR, coupe, court, ETEINT, FAIBLE, grain, largeurMot, MOT, mot, trait } from '../traits'; // prettier-ignore
import type { Entree } from '../../ecrans/sonotheque/catalogue';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { COMPOSE_BANQUE as T } from '../../textes/compose-banque';
import { bureau } from '../etat.svelte';
import { sonTire } from '../compose/banque/tirer.svelte';
import type { Contexte, Geste } from '../page';
import type { Boite } from '../place';
import type { Toile } from '../../bras/toile';
import { banque } from './etat.svelte';
import { gardes } from './gardes.svelte';
import { nomDe, sesMots } from './liste';
import { mesures } from './mesures.svelte';

/** La plus petite hauteur d'une ligne : tout sur une, ou les deux mots sous le nom. */
export const HAUTE = { une: 22, deux: 26 } as const;
/** Ce que prend l'étoile, à gauche. */
const ETOILE = 22;
const Z = 1.6;
/** Où commencent les mots, la forme, et où elle finit : en parts de ce qui suit l'étoile. */
const LARGE = { mots: 0.33, forme: 0.68, fin: 0.89 } as const;
const ETROIT = { mots: 0, forme: 0.58, fin: 0.84 } as const;

/** Cinq branches : vide, elle attend ; allumée, elle est blanche et pleine. */
export function etoile(E: Toile, x: number, y: number, la: boolean, r = 5): void {
  const tour = Array.from({ length: 11 }, (_, k): [number, number] => {
    const [w, d] = [(k * Math.PI) / 5, k % 2 === 0 ? r : r * 0.45];
    return [x + d * Math.sin(w), y - d * Math.cos(w)];
  });
  trait(E, tour, la ? BLANC : FAIBLE, { gras: la ? 1 : 0.7 });
  if (la) grain(E, x, y, BLANC, r * 0.5);
}

/** « la » : celui du bras, ou celui qu'on essaie. « etroit » : dans la bande. */
export function laLigne(
  X: Contexte,
  e: Entree,
  b: Boite,
  la: boolean,
  etroit: boolean,
  defiler: (crans: number) => void,
): void {
  const { E } = X;
  const { x, y, l, h } = b;
  const { id } = e.son;
  const places = etroit ? ETROIT : LARGE;
  const [g, large] = [x + ETOILE, l - ETOILE];
  const teinte = couleurDuBras(bureau.place);
  const milieu = y + h / 2;
  etoile(E, x + 7, milieu, gardes.estFavori(id));

  const m = etroit ? milieu - 4 : milieu;
  const fin = (etroit ? places.forme : places.mots) * large - 10;
  const nom = coupe(court(nomDe(e), 24), fin, Z);
  const w = mot(E, g, m - 2.5 * Z - 1, nom, { z: Z, n: la ? BLANC : CLAIR });
  // En pointillé : on l'entend, il n'est pas écrit.
  if (la) trait(E, [[g, m + (etroit ? 5 : 6)], [g + w, m + (etroit ? 5 : 6)]], BLANC, { teinte, gras: 1.1, tirets: banque.tient ? [2.4, 2.4] : null }); // prettier-ignore

  const zm = etroit ? 1.15 : 1.3;
  const ou = etroit ? [g, milieu + 3.5] as const : [g + places.mots * large, milieu - 4] as const; // prettier-ignore
  mot(E, ou[0], ou[1], coupe(enDeuxMots(e, zm, (places.forme - places.mots) * large - 10), (places.forme - places.mots) * large - 8, zm), { z: zm, n: MOT }); // prettier-ignore

  const mesure = mesures.de(e, sonotheque.estPousse(e));
  const [f0, f1] = [g + places.forme * large, g + places.fin * large];
  const [bas, haut] = [milieu + 7, Math.min(h - 8, 16)];
  trait(E, [[f0, bas], [f1, bas]], ETEINT, { gras: 0.7 }); // prettier-ignore
  if (mesure !== null) {
    const n = mesure.forme.length - 1;
    trait(E, mesure.forme.map((v, k) => [f0 + ((f1 - f0) * k) / n, bas - (haut * v) / 100] as const), la ? BLANC : CLAIR, { teinte: la ? teinte : null, gras: 0.8 }); // prettier-ignore
    mot(E, x + l, milieu - 4, T.duree(mesure.duree), { z: 1.3, n: MOT, a: 'd' });
  }

  X.cible(g - 7, y, l - ETOILE + 13, h, {
    nom: `son ${e.son.nom}`,
    faire: () => void banque.essayer(e),
    double: () => void banque.essayer(e).then(() => banque.prendre()),
    molette: defiler,
    // Dans la bande, tirée sur un bras, elle le lui donne.
    ...(banque.enBande
      ? {
          glisser: (_: number, __: number, p: Geste) => sonTire.mener(e, p, () => banque.rendre()),
          lacher: (annule: boolean) => sonTire.lacher(annule),
          curseur: 'grab',
        }
      : {}),
  });
  X.cible(x - 5, y, ETOILE - 2, h, {
    nom: `étoile de ${e.son.nom}`,
    faire: () => gardes.basculer(id),
    molette: defiler,
  });
}

/** « WARM · DRIVEN » ; le second s'en va s'ils ne tiennent pas à deux. */
function enDeuxMots(e: Entree, z: number, l: number): string {
  const [un = '', deux] = sesMots(e);
  const s = deux === undefined ? un : `${un} · ${deux}`;
  return largeurMot(s, z) <= l ? s : un;
}
