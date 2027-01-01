// SOUND d'une boucle : ‹ son nom › est celui de son fichier (../fichiers/), ou ce qu'elle dure si on l'a attrapée ; le toucher
// ouvre les boucles à soi. /2 et X2 changent son allure, ‹ START › d'où elle part ; CATCH en prend une autre, SHUFFLE la
// mélange, FIT la remet au tempo quand il a changé. Quatre réglages valent pour toutes ses tranches ; ses effets sont ceux de tout bras (FX).
import { mesuresDeLaBoucle, valeurDe } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { court } from '../../pupitre/ecrans/lettres.js';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { FICHIERS } from '../../textes/bras-fichiers';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { fichiers } from '../fichiers/fichiers.svelte';
import type { Contexte, DessinDuHaut } from '../page';
import { surLaDalle } from '../pas/doigt';
import { avancer, mener, type Meneur } from '../pas/mener';
import { dessinerLesCases } from '../pas/panneau';
import { enHaut } from '../sound/haut';
import type { Montre } from '../sound/montre';
import { DOIGT } from '../place';
import { BLANC, chevron, CLAIR, coupe, deroule, ETEINT, FAIBLE, lib, mot } from '../traits';
import { allure, departDe } from './allure.svelte';
import { laCapture } from './boucle';
import { casesDeToute, leRuban } from './cases';
import { dOu, laDuree, tailleDe } from './choix';
import { melangerLesTranches } from './gestes';
import { horsTempo } from './loi';

const toutes = (): readonly Montre[] => casesDeToute(atelier.projet, atelier.piste);
const meneur: Meneur = {
  lire: (id) => toutes().find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => atelier.faire(o, numero),
};
const choisie = (): Montre | null => toutes().find((m) => m.id === bras.croix) ?? null;

export function leNomDeLaBoucle(X: Contexte, y: number, h: number): void {
  const m = y + h / 2;
  const { nom } = atelier.projet.pistes[atelier.piste]?.son ?? { nom: '' };
  const mesures = FICHIERS.mesures(mesuresDeLaBoucle(atelier.projet, atelier.piste));
  const haut = nom === '' ? m : m - 5;
  const w = mot(X.E, 124, haut - 5, nom === '' ? mesures : coupe(court(nom, 24), 140, 2), { n: BLANC, a: 'c' });
  deroule(X.E, 124 + w / 2 + 7, haut - 2);
  X.cible(48, y, 160, h, { nom: 'la liste des sons', faire: () => fichiers.ouvrir() });
  if (nom === '') return;
  lib(X.E, 124, m + 5, mesures, { n: CLAIR, a: 'c', z: 1.32 });
  chevron(X.E, 14, m, -1);
  chevron(X.E, 242, m, 1);
  X.cible(4, y, 44, h, { nom: 'son d’avant', faire: () => void fichiers.voisin(-1) });
  X.cible(208, y, 44, h, { nom: 'son d’après', faire: () => void fichiers.voisin(1) });
}
export function laBoucleEntiere(X: Contexte, y: number, h: number): void {
  const tranche = atelier.piste;
  const p = atelier.projet;
  const r = Math.min(Math.max(h * 0.3, DOIGT / X.E.s), h / 3);
  lAllure(X, y, r, tranche);
  const recaler = horsTempo(p, tranche);
  const l = 248 / (recaler ? 5 : 4);
  const y2 = y + r;
  const m = y2 + r / 2;
  laCapture(X, 4, y2, l, r);
  laDuree(X, 4 + l, y2, l, r);
  dOu(X, 4 + 2 * l, y2, l, r);
  const z = tailleDe(l);
  mot(X.E, 4 + 3.5 * l, m - 4 - 2.5 * z, T.melanger, { a: 'c', n: CLAIR, z });
  lib(X.E, 4 + 3.5 * l, m + 5, T.tranches, { a: 'c', n: FAIBLE, z: 1.1 });
  X.cible(4 + 3 * l, y2, l, r, { nom: T.melanger, faire: () => melangerLesTranches(tranche) });
  if (recaler) {
    const tempo = valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' });
    mot(X.E, 4 + 4.5 * l, m - 9, T.recaler, { a: 'c', n: BLANC });
    lib(X.E, 4 + 4.5 * l, m + 5, T.auTempo(tempo), { a: 'c', n: CLAIR, z: 1.1 });
    X.cible(4 + 4 * l, y2, l, r, { nom: T.recaler, faire: () => allure.changer(tranche) });
  }
  dessinerLesCases(X, y + 2 * r, h - 2 * r, toutes(), meneur);
}
/** /2, X2, ‹ START ›. */
function lAllure(X: Contexte, y: number, r: number, tranche: number): void {
  const m = y + r / 2;
  const n = allure.occupe ? ETEINT : BLANC;
  for (const [i, dit, fois] of [
    [0, T.lent, 0.5],
    [1, T.vite, 2],
  ] as const) {
    mot(X.E, 4 + (i + 0.5) * 58, m - 6, dit, { a: 'c', n, z: 2.4 });
    X.cible(4 + i * 58, y, 58, r, { nom: dit, faire: () => allure.changer(tranche, { fois }) });
  }
  const [g, d] = [128, 252];
  chevron(X.E, g + 12, m, -1, n);
  chevron(X.E, d - 12, m, 1, n);
  // Attrapée, elle n'a pas de fichier où compter son départ : seulement plus tôt, plus tard.
  const depart = departDe(atelier.projet, tranche);
  mot(X.E, (g + d) / 2, depart === null ? m - 6 : m - 9, T.depart, { a: 'c', n: CLAIR });
  if (depart !== null) lib(X.E, (g + d) / 2, m + 5, T.doubles(depart), { a: 'c', n: FAIBLE, z: 1.1 });
  X.cible(g, y, 62, r, { nom: 'partir plus tôt', faire: () => allure.changer(tranche, { depart: -1 }) });
  X.cible(g + 62, y, 62, r, { nom: 'partir plus tard', faire: () => allure.changer(tranche, { depart: 1 }) });
}
/** Le ruban entier, sans rien de coupé, tant qu'on n'a rien choisi. */
export function dessinDeLaBoucle(): DessinDuHaut {
  const m = choisie();
  if (m !== null) return enHaut(m.dessin);
  const d = enHaut(leRuban(atelier.piste, -1, 0));
  const tranche = atelier.piste;
  return {
    ...d,
    etat: (p, direct) => ({
      ...d.etat(p, direct),
      v: [0, 100, valeurDe(p, { tranche, rang: 0, id: 'fut_echantillon.sens' }), 100],
    }),
  };
}
export const doigtDeLaBoucle = (): Actes =>
  surLaDalle(() => {
    const m = choisie();
    if (m === null) return null;
    return {
      glisser: (traversees, numero) => mener(meneur, numero, m.id, traversees),
      toucher: () => avancer(meneur, m.id),
    };
  });
