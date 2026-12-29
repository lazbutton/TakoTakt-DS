// MIDI : ce qui est branché, ce qu'on en écoute, l'horloge, et les molettes d'un clavier (S632). View › Controllers l'ouvre.
// Aucune machine n'y est dessinée ni nommée : un numéro, et une lueur quand on y touche.
import { NOMBRES } from '../../../../gen/registre';
import { HUIT_D_UN_INSTRUMENT, nomDeLaPiste } from '../../../../modele';
import { VERS } from '../../../etat/claviers.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { MANETTES_DU_BUREAU as T } from '../../../textes/bureau-manettes';
import { bureau } from '../../etat.svelte';
import type { Contexte, Lieu } from '../../page';
import { BLANC, bouton, CLAIR, court, ETEINT, FAIBLE, grain, lib, MOT, mot, mots, rond, trait, type OptionsDeBouton } from '../../traits'; // prettier-ignore
import { midi, type Entree } from './etat.svelte';

const [DROITE, AIR, TETE, RANG] = [340, 40, 62, 46] as const;
const HORLOGE = { tranche: 255, rang: 0, id: 'morceau.horloge' } as const;
const ENVOI = { tranche: 255, rang: 0, id: 'morceau.envoi_horloge' } as const;

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  arriver: () => midi.ecouter(),
  zones(b) {
    const l = b.l - DROITE - AIR;
    const xd = b.x + b.l - DROITE;
    const y = b.y + 14;
    return [
      { nom: 'les entrées', x: b.x, y, l, h: b.h - 20, air: [6, 4, 6, 0], dessiner: entrees },
      { nom: 'l’horloge', x: xd, y, l: DROITE, h: 180, air: [10, 4, 6, 0], dessiner: horloge },
      { nom: 'les molettes', x: xd, y: y + 190, l: DROITE, h: 130, air: [10, 0, 6, 0], dessiner: molettes },
      { nom: 'revenir', x: xd, y: b.y + b.h - 44, l: DROITE, h: 34, air: [0, 0, 7, 0], dessiner: (X, w) => bouton(X, w - 60, 0, 60, 34, T.retour, () => bureau.fermer(), { a: 'd', z: 2 }) }, // prettier-ignore
    ];
  },
};

function entrees(X: Contexte, l: number): void {
  const { E } = X;
  mot(E, 0, 4, T.titre, { n: BLANC, z: 3 });
  const la = midi.entrees;
  if (atelier.claviers.ports === null) return void lib(E, 0, TETE, T.sansMoteur, { n: MOT });
  if (la.length === 0) {
    lib(E, 0, TETE, T.aucune, { n: CLAIR });
    lib(E, 0, TETE + 18, T.aucuneAide, { n: FAIBLE });
    return;
  }
  lib(E, 0, 38, T.comment, { n: FAIBLE });
  for (const [i, x] of la.entries()) uneEntree(X, TETE + i * RANG, l, i + 1, x);
}

function uneEntree(X: Contexte, y: number, l: number, n: number, x: Entree): void {
  const { E } = X;
  const m = y + RANG / 2;
  trait(E, [[0, y], [l, y]], 2, { gras: 0.5 }); // prettier-ignore
  const luit = midi.luit(x);
  rond(E, 8, m, 5, luit ? BLANC : x.sert ? MOT : ETEINT);
  if (luit) grain(E, 8, m, BLANC, 1.8);
  lib(E, 26, m - 4, T.entree(n), { n: x.sert ? BLANC : FAIBLE });
  lib(E, 100, m - 4, x.appareil !== null ? T.controleur : x.e.reseau !== 0 ? T.reseau : T.clavier, { n: x.sert ? MOT : FAIBLE }); // prettier-ignore
  if (x.appareil === null && x.sert) {
    const { e } = x;
    const vers = (v: number) => () => atelier.claviers.regler(e, { vers: v });
    const seule = e.vers !== VERS.choisie && e.vers !== VERS.canal;
    const choix: (readonly [string, () => void, OptionsDeBouton])[] = [
      [T.choisie, vers(VERS.choisie), { la: e.vers === VERS.choisie, nom: `entrée ${n} choisie` }],
      [T.canal, vers(VERS.canal), { la: e.vers === VERS.canal, nom: `entrée ${n} canal` }],
      ...(seule ? [[court(nomDeLaPiste(atelier.projet, e.vers) || T.autre, 12), vers(e.vers), { la: true, nom: `entrée ${n} bras` }] as const] : []), // prettier-ignore
    ];
    mots(X, 186, m - 14, 28, choix, { ecart: 18, n: MOT });
  }
  const mettre = (oui: boolean): (() => void) | null => (oui === x.sert ? () => undefined : () => midi.basculer(x));
  mots(X, l - 66, m - 14, 28, [[T.oui, mettre(true), { la: x.sert, nom: `entrée ${n} oui` }], [T.non, mettre(false), { la: !x.sert, nom: `entrée ${n} non` }]], { ecart: 18, n: MOT }); // prettier-ignore
}

function horloge(X: Contexte, l: number): void {
  const { E } = X;
  const c = atelier.claviers;
  lib(E, 0, 8, T.horloge, { n: CLAIR });
  const externe = atelier.valeur(HORLOGE) !== 0;
  mots(X, 0, 24, 28, [
    [T.interne, () => atelier.regler(HORLOGE, 0), { la: !externe, nom: 'horloge du Mac' }],
    [T.externe, () => atelier.regler(HORLOGE, 1), { la: externe, nom: 'horloge reçue' }],
  ], { ecart: 20, n: MOT }); // prettier-ignore
  if (externe) {
    const etat = c.horloge?.etat ?? 0;
    const dit = etat === 0 ? T.recoit.aucune : etat === 1 ? T.recoit.recue : T.recoit.suivie;
    lib(E, l, 34, dit, { n: MOT, a: 'd' });
  }
  lib(E, 0, 74, T.envoi, { n: CLAIR });
  const part = atelier.valeur(ENVOI) !== 0 && c.sortie !== '';
  const sorties = c.ports?.sorties ?? [];
  const choix: (readonly [string, (() => void) | null, OptionsDeBouton])[] = [
    [T.nulle, () => midi.envoyer(''), { la: !part }],
    ...sorties.map((x, i) => [T.sortie(i + 1), () => midi.envoyer(x.id), { la: part && x.id === c.sortie }] as const),
    ...(part && !sorties.some((x) => x.id === c.sortie) ? [[T.debranchee, null, { la: true }] as const] : []),
  ];
  // Trois par ligne.
  for (let i = 0; i < Math.min(choix.length, 9); i += 3)
    mots(X, 0, 90 + (i / 3) * 28, 28, choix.slice(i, i + 3), { ecart: 20, n: MOT });
}

/** Les huit molettes d'un son : on en touche une, puis on tourne un bouton, et il la mène. Un contrôleur que l'app connaît a
 * déjà les siennes. */
function molettes(X: Contexte, l: number): void {
  const { E } = X;
  const c = atelier.claviers;
  lib(E, 0, 8, T.molettes, { n: CLAIR });
  lib(E, l, 8, c.apprend === null ? T.apprendre : T.tourne, { n: c.apprend === null ? FAIBLE : BLANC, a: 'd' });
  const w = l / 4;
  for (let k = 0; k < NOMBRES.macros; k++) {
    const [x, y] = [(k % 4) * w, 28 + Math.floor(k / 4) * 44];
    const lie = c.lienDe(k) !== undefined;
    const attend = c.apprend === k;
    if (lie) grain(E, x + 5, y + 14, BLANC, 1.6);
    else rond(E, x + 5, y + 14, 3.4, attend ? BLANC : FAIBLE);
    lib(E, x + 14, y + 10, court(HUIT_D_UN_INSTRUMENT[k] ?? ''), { n: attend ? BLANC : lie ? CLAIR : MOT });
    if (lie) lib(E, x + 14, y + 23, T.oublier, { n: FAIBLE, z: 1.15 });
    X.cible(x - 6, y - 2, w - 4, 38, { nom: `molette ${k + 1}`, faire: () => (lie ? c.delier(k) : c.apprendre(attend ? null : k)) }); // prettier-ignore
  }
}
