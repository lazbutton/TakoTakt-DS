// Sous la grille d'un kit, ce qui charge ou allège son rythme sans rien écrire : ENERGY, FILL EVERY, HOLD FOR A FILL, et
// WRITE IT DOWN, qui l'écrit. La maquette les range derrière PATTERN ; ici ils restent sous la grille, qui change pendant
// qu'on les tourne.
import { BATTERIE, ENERGIE_MAX, type Projet } from '../../../modele';
import { montrer, regler } from '../../bras/sound/montre';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { KIT as T } from '../../textes/bureau-batterie';
import { LIGNE } from '../../textes/compose-ligne';
import { partout } from '../compose/partout.svelte';
import { bureau } from '../etat.svelte';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import type { Contexte } from '../page';
import type { Groupe } from '../panneaux/reglage/groupe';
import { HAUTEUR, JAUGE, LARGEUR, poserUneLigne } from '../panneaux/reglage/ligne';
import { BLANC, bouton, couleurDuBras, grain, largeurMot, lib, MOT, sous, type Teinte } from '../traits';
import { jeu } from './jeu.svelte';

export const ENERGIE = 46;
/** « FILL EVERY » demande un peu plus large que les autres. */
const LARGE_FILL = 72;
/** La case de WRITE IT DOWN. */
const LARGE_MOT = 92;
/** À moins de tant du milieu, l'énergie s'y arrête : elle dit alors « comme c'est écrit ». */
export const AIMANT = 2;
export const direLEnergie = (v: number): string => (v === 0 ? T.ecrit : v > 0 ? `+${v}` : String(v));

/** HOLD FOR A FILL : tant qu'on appuie, la batterie joue le suivant de ses quatre fills. Éteint sans elle. */
export function tenirUnFill(
  X: Contexte,
  x: number,
  l: number,
  h: number,
  { tenu, teinte, peut = true }: { readonly tenu: boolean; readonly teinte: Teinte; readonly peut?: boolean },
): void {
  bouton(X, x, 0, l, h, T.tenir, peut ? () => undefined : null, {
    nom: 'tenir un fill',
    a: 'g',
    la: tenu,
    n: BLANC,
    teinte,
    tenir: () => {
      live.relancer(true);
      return () => live.relancer(false);
    },
  });
}

const IDS = ['motif.energie', 'motif.relance'] as const;
const groupe = (tranche: number): Groupe => ({
  lire(p: Projet) {
    const [energie, relance] = IDS.map((id) => montrer(p, { tranche, rang: 0, id }));
    if (energie === undefined || relance === undefined) return [];
    const v = Math.round(ENERGIE_MAX * (2 * energie.place - 1));
    return [
      {
        ...energie,
        id: IDS[0],
        nom: T.energie,
        dit: direLEnergie(v),
        ecrire(place, depart) {
          const vers = Math.round(ENERGIE_MAX * (2 * place - 1));
          const net = Math.abs(vers) <= AIMANT ? 0 : vers;
          return depart !== undefined && place === depart.place
            ? energie.ecrire(place, depart)
            : net === v
              ? null
              : regler(energie.adresse, net);
        },
      },
      { ...relance, id: IDS[1], nom: T.tousLes, dit: T.combien[relance.place] ?? '' },
    ];
  },
});

export function energie(X: Contexte, l: number, h: number): void {
  const t = atelier.piste;
  const g = groupe(t);
  const teinte = couleurDuBras(bureau.place);
  for (const [i, m] of g.lire(atelier.projet).entries()) if (m !== null) poserUneLigne(X, i * LARGEUR - 4, 0, m, g, { teinte, l: i === 1 ? LARGE_FILL : LARGEUR, ...(h < ENERGIE ? { h } : {}) }); // prettier-ignore
  const sienne = atelier.valeur({ tranche: t, rang: 0, id: 'motif.energie' });
  // La scène ou la main y ajoute la sienne : un point dit où l'énergie est vraiment.
  if (jeu.energie !== sienne) {
    const course = LARGEUR - 18;
    grain(
      X.E,
      5 + (course * (jeu.energie + ENERGIE_MAX)) / (2 * ENERGIE_MAX),
      h / 2 - HAUTEUR / 2 + JAUGE,
      BLANC,
      1.7,
      teinte,
    );
  }

  // Un fill ne se tient que sur la batterie : c'est le seul kit que le moteur relance à la main.
  const x = LARGEUR + LARGE_FILL + 10;
  const large = 104;
  const peut = t === BATTERIE;
  const tenu = live.fill !== null && peut;
  tenirUnFill(X, x, large, h, { tenu, teinte, peut });
  // Celui qui vient seul finit la mesure qui joue : jusque-là, il attend.
  if (jeu.fill !== null && !tenu) sous(X.E, x, x + 30, h / 2 + 9.5, { attend: true });
  bouton(
    X,
    x + large,
    0,
    LARGE_MOT,
    h,
    T.ecrire,
    enAttente.la || (sienne === 0 && jeu.energie === 0) ? null : () => jeu.ecrire(),
    {
      nom: 'écrire l’énergie',
      a: 'g',
    },
  );
  // De qui sont ces réglages : ceux du dessous sont d'un coup, ceux-ci de tout le kit ; dans COMPOSE, de toutes ses sections.
  // Sous la banque, un mot par ligne : d'un trait, il passerait sur « WRITE IT DOWN ».
  const deQui = partout.la ? LIGNE.partout : T.toutLeKit;
  const reste = l - (x + large + largeurMot(T.ecrire, 1.5) + 12);
  const lignes =
    largeurMot(deQui, 1.25) <= reste ? [deQui] : partout.la ? LIGNE.partoutCourt.split(' ') : deQui.split(' ');
  for (const [i, s] of lignes.entries())
    lib(X.E, l, h / 2 - 3 + (i - (lignes.length - 1) / 2) * 9, s, { a: 'd', n: MOT, z: 1.25 });
}
