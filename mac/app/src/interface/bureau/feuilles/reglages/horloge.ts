// CLOCK AND KEYS : ce qui est branché, ce qu'on en écoute, l'horloge, et les molettes d'un clavier (S632, S660). View ›
// Controllers y mène. Aucune machine n'y est dessinée ni nommée : un numéro, et une lueur quand on y touche.
import { NOMBRES } from '../../../../gen/registre';
import { HUIT_D_UN_INSTRUMENT, nomDeLaPiste } from '../../../../modele';
import { VERS } from '../../../etat/claviers.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { metronome } from '../../../etat/metronome.svelte';
import { MANETTES_DU_BUREAU as T } from '../../../textes/bureau-manettes';
import { poserUnDessin, type DessinDuHaut } from '../../dessin';
import type { Boite, Contexte, Zone } from '../../page';
import { BLANC, CLAIR, court, ETEINT, FAIBLE, grain, lib, MOT, mots, rond, trait, type OptionsDeBouton } from '../../traits'; // prettier-ignore
import { midi, type Entree } from './midi.svelte';
import { ouiNon, uneLigne } from './pieces';

const [DROITE, AIR, TETE, RANG] = [340, 40, 30, 46] as const;
const HORLOGE = { tranche: 255, rang: 0, id: 'morceau.horloge' } as const;
const ENVOI = { tranche: 255, rang: 0, id: 'morceau.envoi_horloge' } as const;

export function zonesDeLHorloge(b: Boite): readonly Zone[] {
  const l = b.l - DROITE - AIR;
  const xd = b.x + b.l - DROITE;
  const [z, yc] = [2.1, 324];
  return [
    { nom: 'les entrées', ...b, h: b.h - 110, l, air: [6, 4, 6, 0], dessiner: entrees },
    { nom: 'l’horloge', x: xd, y: b.y, l: DROITE, h: 180, air: [10, 4, 6, 0], dessiner: horloge },
    { nom: 'les molettes', x: xd, y: b.y + 190, l: DROITE, h: 130, air: [10, 0, 6, 0], dessiner: molettes },
    { nom: 'le métronome', x: b.x, y: b.y + b.h - 100, l: DROITE, h: 100, air: [6, 4, 6, 0], dessiner: laPrise },
    // Le coucou, s'il a la place : il dit d'où vient l'heure, et si elle part.
    ...(b.h < yc + 46 * z ? [] : [{ nom: 'le coucou', x: xd + (DROITE - 128 * z) / 2, y: b.y + yc, l: 128 * z, h: Math.min(64 * z, b.h - yc), dessiner: (X: Contexte) => poserUnDessin(X, COUCOU, 0, 0, z, { muet: true }) }]), // prettier-ignore
  ];
}
const COUCOU: DessinDuHaut = {
  ecran: 'coucou',
  molette: -1,
  tranche: 0,
  cle: 'coucou',
  etat() {
    const [ext, part] = [atelier.valeur(HORLOGE) !== 0, atelier.valeur(ENVOI) !== 0 && atelier.claviers.sortie !== ''];
    return { v: [ext ? 1 : 0, part ? 1 : 0, 0, part ? 1 : 0], recue: (atelier.claviers.horloge?.etat ?? 0) > 0 };
  },
};

function entrees(X: Contexte, l: number): void {
  const { E } = X;
  const la = midi.entrees;
  if (atelier.claviers.ports === null) return void lib(E, 0, TETE, T.sansMoteur, { n: MOT });
  if (la.length === 0) {
    lib(E, 0, TETE, T.aucune, { n: CLAIR });
    lib(E, 0, TETE + 18, T.aucuneAide, { n: FAIBLE });
    return;
  }
  lib(E, 0, 8, T.comment, { n: FAIBLE });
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
    const seul = e.vers !== VERS.choisie && e.vers !== VERS.canal;
    // Un bras à lui : le premier, puis d'un clic à l'autre.
    const { places } = atelier;
    const suivant = places[(places.indexOf(e.vers) + 1) % Math.max(places.length, 1)];
    const lui = seul ? court(nomDeLaPiste(atelier.projet, e.vers), 12) : T.autre;
    const choix: (readonly [string, (() => void) | null, OptionsDeBouton])[] = [
      [T.choisie, vers(VERS.choisie), { la: e.vers === VERS.choisie, nom: `entrée ${n} choisie` }],
      [T.canal, vers(VERS.canal), { la: e.vers === VERS.canal, nom: `entrée ${n} canal` }],
      [lui || T.autre, suivant === undefined ? null : vers(suivant), { la: seul, nom: `entrée ${n} bras` }],
      // Son horloge peut mener, quand le morceau en suit une.
      ...(atelier.valeur(HORLOGE) === 0 ? [] : [[T.mene, () => atelier.claviers.regler(e, { horloge: e.horloge === 0 }), { la: e.horloge !== 0, nom: `entrée ${n} mène` }] as const]), // prettier-ignore
    ];
    mots(X, 168, m - 14, 28, choix, { ecart: 13, n: MOT });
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
    const tempo = c.horloge?.tempo ?? 0;
    const dit = etat === 0 ? T.recoit.aucune : etat === 1 ? T.recoit.recue(tempo) : T.recoit.suivie(tempo);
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

/** Le métronome, la mesure comptée avant de partir, et REC au pas ou libre. */
function laPrise(X: Contexte, l: number): void {
  const bascule = (
    y: number,
    quoi: 'clic' | 'decompte' | 'libre',
    nom: string,
    mots_: readonly [string, string],
  ): void => {
    const la = metronome[quoi];
    // Le premier mot est celui qu'on a allumé : ON, ou AT STEP.
    const libre = quoi === 'libre';
    uneLigne(
      X,
      y,
      l,
      nom,
      ouiNon(mots_, libre ? !la : la, (oui) => void (metronome[quoi] = libre ? !oui : oui), nom),
    );
  };
  bascule(0, 'clic', T.clic, T.ouiNon);
  bascule(30, 'decompte', T.decompte, T.ouiNon);
  bascule(60, 'libre', T.rec, T.facons);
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
