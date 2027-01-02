// La banque dans COMPOSE : une bande entre la grille et le son. On voit ses notes en écoutant chaque son. C'est la même banque
// que la feuille (../../banque/) : ce qu'on y essaie, ce qu'on y cherche, ce qu'on y prend. Plus basse qu'elle, elle range ses
// familles derrière un mot : FAVORITES et RECENT à côté, les autres prennent la place de la liste quand on l'ouvre.
import { atelier } from '../../../etat/atelier.svelte';
import { lesKits } from '../../banque/kits';
import { A_COTE, laRangee, lesFamilles, lesMots, lesNoms, laZoneDeTete, TETE } from '../../banque/sons';
import { toucheDeLaBanque } from '../../banque/touches';
import { banque } from '../../banque/etat.svelte';
import type { Zone } from '../../page';
import type { Boite } from '../../place';
import { compose } from '../etat.svelte';
import type { Piece } from '../piece';
import { sonTire } from './tirer.svelte';

/** L'air de chaque côté : ses mots en dépassent un peu. */
const AIR = 10;
const RANGEE = 24;
let noms: Boite | null = null;

function laBande(tout: Boite): readonly Zone[] {
  // La tête compte huit unités d'air au-dessus d'elle : la feuille en a besoin, pas la bande.
  const b = { ...tout, x: tout.x + AIR, l: tout.l - 2 * AIR, y: tout.y - 4, h: tout.h + 4 };
  noms = null;
  if (atelier.kit) return lesKits(b);
  const y = b.y + 8 + TETE;
  const tete = [
    laZoneDeTete(b),
    { nom: 'banque, la famille', x: b.x, y, l: b.l, h: RANGEE, air: [8, 0, 7, 0], dessiner: laRangee } as const,
  ];
  const suite = y + RANGEE + 2;
  if (banque.choisitLaFamille) return [...tete, lesFamilles(b, suite + 4, A_COTE).zone];
  const mots = lesMots(b, suite);
  noms = { x: b.x, y: mots.y, l: b.l, h: b.y + b.h - mots.y };
  sonTire.noms = noms;
  return [...tete, mots.zone, { ...noms, nom: 'banque, les noms', air: [6, 0, 6, 0], dessiner: lesNoms }];
}

export const piece: Piece = {
  zones(C) {
    sonTire.place = C;
    if (C.banque === null || !banque.enBande) return [];
    const l = laBande(C.banque);
    if (compose.tire?.sorte !== 'son') return l;
    // Ce qu'on tire passe devant tout.
    const { poulpe, panneau, fil } = C;
    const partout = { x: poulpe.x, y: poulpe.y, l: panneau.x + panneau.l - poulpe.x, h: fil.y + fil.h - poulpe.y };
    return [
      ...l,
      {
        ...partout,
        nom: 'le son qu’on tire',
        dessus: true,
        dessiner: (X) => {
          if (sonTire.ou !== null) compose.tire?.dessiner(X, sonTire.ou.x - partout.x, sonTire.ou.y - partout.y);
        },
      },
    ];
  },
  touche: (e) => banque.enBande && toucheDeLaBanque(e, noms),
};
