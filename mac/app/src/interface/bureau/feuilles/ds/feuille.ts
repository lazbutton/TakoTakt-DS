// Avant d'envoyer un morceau à la DS : qui va à chacune de ses cinq places, ce que chacun devient, et ce qui se perd. Rien ne
// part d'ici sans que tout cela se soit vu.
import { FUTS } from '../../../../gen/registre';
import { nomDeLaPiste, SORTES } from '../../../../modele';
import { VERS_LA_DS as T } from '../../../textes/bureau-ds';
import { poserUnDessin } from '../../dessin';
import { candidats, variationsPour, type Candidat } from '../../ds/choisir';
import { motsDe } from '../../ds/devenir';
import { bureau } from '../../etat.svelte';
import type { Contexte, Lieu, Zone } from '../../page';
import {
  BLANC,
  bouton,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  largeurMot,
  lib,
  MOT,
  mot,
  mots,
  signe,
  trait,
  type OptionsDeBouton,
  type Teinte,
} from '../../traits';
import { versLaDs } from './etat.svelte';

const [DROITE, AIR, TETE, PIED] = [300, 40, 44, 44] as const;
/** Dans une place : son signe, son nom, et où commence ce qu'on y choisit. */
const [NOM, CHOIX] = [26, 92] as const;
/** Entre deux pertes : la police n'a pas de virgule. */
const ENTRE = 14;

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  zones(b): readonly Zone[] {
    const l = b.l - DROITE - AIR;
    const [y, h] = [b.y + 8 + TETE, b.h - 16 - TETE - PIED];
    const r = h / T.places.length;
    const xd = b.x + b.l - DROITE;
    const z = DROITE / 128;
    return [
      { nom: 'vers la ds', x: b.x, y: b.y + 8, l, h: TETE, air: [6, 0, 4, 0], dessiner: tete },
      ...T.places.map((_, k): Zone => ({ nom: `place ${k}`, x: b.x, y: y + k * r, l, h: r, air: [6, 0, 6, 0], dessiner: (X, w, hh) => unePlace(X, w, hh, k) })), // prettier-ignore
      { nom: 'ceux qui restent', x: b.x, y: y + h, l, h: PIED, air: [6, 0, 4, 0], dessiner: ceuxQuiRestent },
      { nom: 'le pigeon', x: xd, y: b.y + 8, l: DROITE, h: 64 * z, dessiner: (X) => lePigeon(X, z) },
      { nom: 'le morceau entier', x: xd, y: b.y + 8 + 64 * z + 10, l: DROITE, h: b.h - 64 * z - 26, air: [6, 0, 6, 0], dessiner: leMorceau }, // prettier-ignore
    ];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key !== 'Escape') return e.key !== ' ' && e.key !== 'Tab' && e.key.length === 1;
    revenir();
    return true;
  },
};
/** On en vient toujours. */
const revenir = (): void => bureau.ouvrir('songs');

function tete(X: Contexte, l: number, h: number): void {
  const w = mot(X.E, 0, h / 2 - 9, coupe(court(versLaDs.nom, 40), l - 90, 3), { n: BLANC, z: 3 });
  lib(X.E, w + 14, h / 2 - 3, T.titre, { n: MOT });
}

const teinteDe = (tranche: number): Teinte => couleurDuBras(versLaDs.projet.places.indexOf(tranche) + 1);
const nomDe = (c: Candidat): string => {
  const nom = court(nomDeLaPiste(versLaDs.projet, c.tranche), 16);
  return c.imprime ? T.imprime(nom) : nom;
};

function unePlace(X: Contexte, l: number, h: number, place: number): void {
  const { E } = X;
  const { projet: p, choix, devient } = versLaDs;
  const ici = choix[place] ?? null;
  const teinte = ici === null ? null : teinteDe(ici.tranche);
  const m = Math.min(h * 0.24, 20);
  trait(E, [[0, 0], [l, 0]], 2, { gras: 0.5 }); // prettier-ignore
  signe(E, SORTES[place] ?? 'melodie', 9, m, ici === null ? FAIBLE : BLANC, teinte);
  lib(E, NOM, m - 3.5, T.places[place] ?? '', { n: ici === null ? FAIBLE : CLAIR });

  // Qui peut y aller ; celui qui y va est souligné, à sa teinte. Personne : la place part vide.
  const l_ = candidats(p, place);
  const est = (c: Candidat): boolean => ici?.tranche === c.tranche && ici.imprime === c.imprime;
  const liste: (readonly [string, () => void, OptionsDeBouton])[] = [
    ...l_.map((c) => [nomDe(c), () => versLaDs.asseoir(place, c), { la: est(c), teinte: teinteDe(c.tranche), nom: `place ${place} ${c.imprime ? 'imprimé' : 'bras'} ${c.tranche}` }] as const), // prettier-ignore
    [T.personne, () => versLaDs.asseoir(place, null), { la: ici === null, nom: `place ${place} personne` }],
  ];
  const large = liste.reduce((s, [nom]) => s + largeurMot(nom, 1.5) + 18, 0);
  mots(X, CHOIX, m - 12, 24, liste, { ecart: large > l - CHOIX ? 11 : 18, z: large > l - CHOIX ? 1.25 : 1.5, n: MOT });
  if (ici === null) return;

  // Ce qu'il devient, d'abord ; puis ce qu'il perd.
  const y = m + 14;
  const [sort, pertes] = motsDe(devient.bras.find((x) => x.tranche === ici.tranche) ?? { tranche: ici.tranche, place: null, sort: 'laisse', pertes: [] }); // prettier-ignore
  const w = lib(E, CHOIX, y + 4, sort, { n: BLANC, teinte });
  let u = CHOIX + w;
  let v = y + 4;
  for (const x of pertes) {
    const large_ = largeurMot(x, 1.5) + ENTRE;
    // Deux lignes : tout se lit.
    if (u + large_ > l && v < y + 16) [u, v] = [CHOIX, v + 13];
    u += lib(E, u + ENTRE, v, x, { n: MOT }) + ENTRE;
  }

  // Sa variation, et d'un kit, ses trois fûts.
  const yv = h - 26;
  const variations = variationsPour(p, place, ici);
  let x = CHOIX;
  if (variations.length > 1)
    x = mots(X, CHOIX, yv, 24, variations.map((k) => [T.variations[k] ?? '', () => versLaDs.varier(place, k), { la: k === ici.variation, teinte, nom: `place ${place} variation ${k}` }]), { ecart: 18, n: MOT }) + 34; // prettier-ignore
  if (ici.futs === undefined) return;
  mots(X, x, yv, 24, ici.futs.map((f, rang) => [court(FUTS[f]?.[0] ?? ''), () => versLaDs.changerLeFut(rang), { nom: `fût ${rang}` }]), { ecart: 20, n: CLAIR }); // prettier-ignore
}

function ceuxQuiRestent(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { projet: p, devient } = versLaDs;
  const la = devient.bras.filter((x) => x.place === null);
  trait(E, [[0, 0], [l, 0]], 2, { gras: 0.5 }); // prettier-ignore
  const m = h / 2 - 3.5;
  if (la.length === 0) return void lib(E, 0, m, T.toutVa, { n: MOT });
  lib(E, 0, m, T.restent, { n: BLANC });
  lib(E, CHOIX, m, coupe(la.map((x) => court(nomDeLaPiste(p, x.tranche), 16)).join('   '), l - CHOIX, 1.5), { n: MOT });
}

/** Le pigeon attend, la lettre à ses pieds. */
function lePigeon(X: Contexte, z: number): void {
  poserUnDessin(
    X,
    { ecran: 'pigeon', molette: -1, tranche: 0, cle: 'pigeon',
      // Il vient de se poser.
      pas: () => 16.4, etat: () => ({ v: [0, 0, 0, 0], nom: court(versLaDs.nom, 12) }) },
    0,
    0,
    z,
    { fige: true, muet: true },
  ); // prettier-ignore
}

function leMorceau(X: Contexte, l: number): void {
  const { E } = X;
  const { bras, morceau } = versLaDs.devient;
  const vont = bras.filter((x) => x.place !== null).length;
  mot(E, 0, 4, vont === bras.length ? T.toutes : T.sur(vont, bras.length), { n: BLANC });
  lib(E, 0, 30, T.duMorceau, { n: FAIBLE });
  const pertes = morceau.map((x): string => T.morceau[x]);
  for (const [i, dit] of (pertes.length === 0 ? [T.rien] : pertes).entries())
    lib(E, 66, 30 + i * 14, coupe(dit, l - 66, 1.5), { n: pertes.length === 0 ? ETEINT + 3 : CLAIR });
  bouton(X, l - 60, 96, 60, 30, T.annuler, revenir, { a: 'd', z: 2 });
}
