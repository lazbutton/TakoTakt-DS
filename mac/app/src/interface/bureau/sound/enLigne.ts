// Les effets d'un bras, sous ses molettes, dans COMPO et dans COMPOSE : une ligne chacun. Son rond l'allume, son nom mène à son
// étape, où il se règle ; le trait dose ce qu'on en entend. Dessous, de quoi en ajouter un.
import { deNorme, reglage, versNorme } from '../../../gen/registre';
import { estAllume, effetDe, partDe, PLACES } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { SOUND as T } from '../../textes/bureau-sound';
import { SON } from '../../textes/compose-son';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, bouton, CLAIR, coupe, court, FAIBLE, grain, lib, MOT, plus, trait, voyant } from '../traits';
import { etapeDe, nomDeLEffet, pris } from './etapes';
import { montre, son } from './etat.svelte';

/** ALL SETTINGS ; une ligne, au plus. */
const [TOUT, LIGNE] = [26, 24];
/** Le trait d'une dose. */
const [DOSE, COURSE] = [160, 84];

/** « b » : ce qui reste du panneau. « tout » : ALL SETTINGS au-dessus d'eux. */
export function lesEffets(b: Boite, tout = true): readonly Zone[] {
  const y = b.y + (tout ? TOUT : 0);
  const h = b.y + b.h - y;
  const zones: Zone[] = tout ? [{ nom: 'tous les réglages', ...b, h: TOUT, dessiner: tousLesReglages }] : [];
  return [...zones, { nom: 'les effets', ...b, y, h, air: [2, 0, 4, 0], dessiner: lignes }];
}
function tousLesReglages(X: Contexte, l: number, h: number): void {
  // Tout le son est déjà à la place des notes : le même mot les rend.
  const la = son.visible;
  const faire = (): void => void (la ? son.refermer() : son.ouvrir());
  bouton(X, l - 106, 0, 98, h, la ? SON.retour : T.tout, faire, { a: 'd', n: MOT, nom: 'tous les réglages' });
}
function lignes(X: Contexte, l: number, h: number): void {
  const p = montre();
  const { tranche } = son;
  const ceux = pris(p, tranche);
  // La hauteur d'une ligne est celle d'une chaîne pleine : en ajouter un ne déplace pas les autres.
  const r = Math.min(LIGNE, h / (PLACES + 1));
  for (const [k, i] of ceux.entries()) ligne(X, k * r, r, tranche, i);
  if (ceux.length >= PLACES) return;
  const m = (ceux.length + 0.5) * r;
  plus(X.E, 14, m, CLAIR, 4);
  lib(X.E, 30, m - 4, T.ajouter, { n: MOT });
  X.cible(4, m - r / 2, l - 12, r, {
    nom: 'un effet de plus',
    faire: () => {
      if (son.ouvrir()) son.choisir('ajouter');
    },
  });
}
function ligne(X: Contexte, y: number, r: number, tranche: number, i: number): void {
  const { E } = X;
  const p = montre();
  const m = y + r / 2;
  const allume = estAllume(p, tranche, i);
  const { teinte } = son;
  voyant(E, 14, m, allume, teinte);
  X.cible(3, y, 22, r, { nom: `allumer l’effet ${i}`, faire: () => son.basculer(i) });
  lib(E, 30, m - 4, coupe(court(nomDeLEffet(p, tranche, i), 20), 116, 1.5), { n: allume ? CLAIR : FAIBLE });
  X.cible(26, y, 122, r, {
    nom: `finir l’effet ${i}`,
    faire: () => {
      if (son.ouvrir()) son.aller(etapeDe(i));
    },
  });
  const id = partDe(effetDe(p, tranche, i)?.sorte ?? '');
  if (id === null) return;
  const dose = reglage(id);
  const a = { tranche, rang: i, id } as const;
  const v = versNorme(dose, atelier.valeur(a));
  const x = DOSE + COURSE * v;
  trait(E, [[DOSE, m], [DOSE + COURSE, m]], 3, { gras: 0.6 }); // prettier-ignore
  if (v > 0.01) trait(E, [[DOSE, m], [x, m]], allume ? CLAIR : FAIBLE, { gras: 1, teinte: allume ? teinte : null }); // prettier-ignore
  grain(E, x, m, allume ? BLANC : MOT, 1.6);
  X.cible(DOSE - 6, y, COURSE + 12, r, {
    nom: `dose de l’effet ${i}`,
    curseur: 'ew-resize',
    molette: true,
    valeur: () => versNorme(dose, atelier.valeur(a)),
    glisser: (d, v0, g) => atelier.regler(a, deNorme(dose, Math.min(Math.max(v0 + d / COURSE, 0), 1)), g.numero),
    double: (g) => atelier.regler(a, dose.defaut, g.numero),
  });
}
