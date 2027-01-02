// Tout le son d'un bras, à la place des notes : sa chaîne d'un bord à l'autre, les réglages de l'étape où l'on est, et à côté ce
// qu'elle fait, pas après pas. Ce qui s'y fait est à ../../sound/, le même que dans SOUND ; ici, où cela va, et le clavier. On y
// entre par ALL SETTINGS, le nom d'un effet, MIX ; on en sort par Échap, NOTES ou le même mot.
import { lesGreffons } from '../../sound/greffons';
import { laChaine } from '../../sound/chaine';
import { leChoix, toucheDuChoix } from '../../sound/choix';
import { comparer } from '../../sound/comparer';
import { leCote } from '../../sound/cote';
import { son } from '../../sound/etat.svelte';
import { placeSurPlace, type PlaceSurPlace } from '../../sound/place';
import { leRuban, TITRE, titreDuRuban } from '../../sound/ruban';
import {
  laSortie,
  lEnveloppe,
  leFiltre,
  lesLfo,
  leSpectreSeul,
  lOnde,
  quiBougeQuoi,
  type Aller,
} from '../../sound/voir';
import { atelier } from '../../../etat/atelier.svelte';
import { SON as T } from '../../../textes/compose-son';
import { bureau } from '../../etat.svelte';
import type { Boite, Zone } from '../../page';
import { bouton, MOT } from '../../traits';
import { compose } from '../etat.svelte';
import type { Piece } from '../piece';
import { effetTire } from './tirer.svelte';

/** Le retrait de ce qu'on voit sous le panneau, et la hauteur de ce qui sort de tout le morceau. */
const [MARGE, SORTIE] = [12, 26] as const;

/** Un clic sur une vue mène à son réglage, sur place. */
const aller: Aller = ({ etape, page, id }) => {
  son.aller(etape, page);
  bureau.croix = id;
};
/** Ce que l'étape fait du son. */
const lEtape: Zone['dessiner'] = (X, l, h) => {
  const { etape, page } = son;
  if (etape === 'filtre') leFiltre(X, l, h, page === 1 ? 2 : 1);
  else if (etape === 'env') lEnveloppe(X, l, h);
  else if (etape === 'lfo') lesLfo(X, l, h, aller);
  else leSpectreSeul(X, l, h);
};

function lesVues(vues: NonNullable<PlaceSurPlace['vues']>): readonly Zone[] {
  const air = [3, 0, 3, 0] as const;
  const { ruban: r, liens, comparer: c } = vues;
  return [
    { nom: 'son, ce que fait l’étape', ...vues.etape, air, dessiner: lEtape },
    { nom: 'son, l’onde', ...vues.onde, air, dessiner: (X, l, h) => lOnde(X, l, h, son.etape) },
    ...(liens === null ? [] : [{ nom: 'son, qui bouge quoi', ...liens, air, dessiner: (X, l, h) => quiBougeQuoi(X, l, h, aller) } satisfies Zone]), // prettier-ignore
    ...(r === null || son.lier !== null
      ? []
      : ([
          { nom: 'le titre du ruban', ...r, h: TITRE, air: [0, 0, 4, 0], dessiner: titreDuRuban },
          { nom: 'le ruban', ...r, y: r.y + TITRE, h: r.h - TITRE, air: [1, 0, 2, 2], dessiner: leRuban },
        ] satisfies Zone[])),
    ...(c === null ? [] : [{ nom: 'comparer', ...c, dessiner: comparer } satisfies Zone]),
  ];
}
/** Sous le panneau : ce que le bras devient ailleurs, et PRINT ; d'un retour ou de ALL, ce qui sort. */
function dessousLePanneau(b: Boite): readonly Zone[] {
  if (son.bus === null) return lesGreffons()?.ailleurs?.(b) ?? [];
  const sortie = { x: b.x + MARGE, y: b.y + b.h - SORTIE, l: b.l - 2 * MARGE, h: SORTIE };
  return [{ nom: 'son, ce qui sort', ...sortie, air: [3, 0, 3, 0], dessiner: laSortie }];
}

export const piece: Piece = {
  zones(C) {
    if (C.son === null || atelier.places.length === 0) return [];
    const L = placeSurPlace(C.son, son.bus !== null);
    effetTire.chaine = L.chaine;
    const { poulpe, panneau, fil } = C;
    const partout = { x: poulpe.x, y: poulpe.y, l: panneau.x + panneau.l - poulpe.x, h: fil.y + fil.h - poulpe.y };
    return [
      ...laChaine(L, effetTire),
      {
        nom: 'son, rendre les notes',
        ...L.fermer,
        air: [0, 0, 4, 0],
        dessiner: (X, l, h) => bouton(X, 0, 0, l, h, T.notes, () => son.refermer(), { a: 'd', n: MOT, nom: 'rendre les notes' }), // prettier-ignore
      },
      ...(son.choix !== null
        ? leChoix(L.dessous)
        : [...leCote(L.cote, true), ...(L.vues === null ? [] : lesVues(L.vues))]),
      ...dessousLePanneau(C.mesures),
      // Ce qu'on tire passe devant tout.
      ...(compose.tire?.sorte !== 'effet'
        ? []
        : [
            {
              ...partout,
              nom: 'l’effet qu’on tire',
              dessus: true,
              dessiner: (X) => {
                const { ou } = effetTire;
                if (ou !== null) compose.tire?.dessiner(X, ou.x - partout.x, ou.y - partout.y);
              },
            } satisfies Zone,
          ]),
    ];
  },
  touche(e) {
    if (compose.etage !== 'son' || bureau.saisie !== null || bureau.feuille !== null) return false;
    if (e.key === 'Escape') {
      if (e.metaKey) return false;
      // Le plus proche d'abord : ce qu'on tire, la banque, le choix d'un effet, le réglage qu'on cherche ; puis tout le son.
      if (compose.tire !== null || compose.banque) return compose.refermer();
      if (son.choix !== null) return toucheDuChoix(e);
      if (son.lier !== null) son.finirDeLier();
      else if (son.bus !== null) return bureau.aller('mix');
      else son.refermer();
      return true;
    }
    if (son.choix !== null) return toucheDuChoix(e);
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    // ← et → : l'étape d'à côté, pas la section.
    if (e.key === 'ArrowLeft') son.voisine(-1);
    else if (e.key === 'ArrowRight') son.voisine(1);
    else return false;
    return true;
  },
};
