// La colonne des bras : la pieuvre qui les tient tous, une ligne par bras, et ce qu'on fait de celui qu'on a choisi. Aux
// places de la maquette (`colonne` de source/compo.js).
//
// Sur une ligne : cliquer choisit, double-cliquer nomme, tirer de côté règle le volume (le trait dessous, et ce qu'on en
// entend sous lui), tirer vers le haut ou le bas la range ; le rond coupe, le bouton droit sur lui écoute seul ; « ··· », ou
// le bouton droit sur la ligne, dit le reste. La lettre est la variation qui joue ; en ambre, celle qui attend, et dans
// combien de mesures. La pieuvre joue ce qu'ils jouent, et la tirer de gauche à droite en choisit un. Ce que l'app annonce
// passe sur elle. Un fichier de son lâché du Finder sur une ligne : le bras le prend (depot.svelte.ts).
//
// COMPOSE n'a pas cette colonne : ses bras sont dans compose/console/ et compose/poulpe/.
import { estUneBoucle, mesuresDeLaBoucle, nomDeLaPiste } from '../../modele';
import { PAS, pasGardes } from '../bras/pages/tracks/pas';
import { attendue, jouee } from '../bras/pas/jouee';
import { couper, isoler, leVolume, reglerLeVolume, sEntend, typeDe } from '../bras/gestes';
import { enPhrase } from '../ecrans/pas/phrase';
import { atelier } from '../etat/atelier.svelte';
import { futs } from '../etat/futs.svelte';
import { sonEntendu } from '../etat/vues';
import { BOUCLE } from '../textes/bureau-boucle';
import { deplacer } from '../modes/zones/pistes/gestes';
import { quiJoue } from '../pupitre/pages';
import { BUREAU as T } from '../textes/bureau-socle';
import { nomDuFut } from './compo/kit';
import { enEntier, nomCoupe, points } from './compose/console/mots';
import { niveauDe } from './compose/console/niveau';
import { ceQuiLAttend, motDAttente } from './compose/console/vue.svelte';
import { depot, estUnVraiKit } from './depot.svelte';
import { poserUnDessin } from './dessin';
import { bureau } from './etat.svelte';
import { copierLeBras, estSeule, menuDuBras, nommerLeBras, oterLeBras, seCopie, sOte } from './gestes';
import type { Contexte, Zone } from './page';
import { BRAS_MAX, brasSous, ligneDuBras, PIEUVRE, rangeeDesMots, type Boite } from './place';
import {
  AMBRE,
  barre,
  BLANC,
  champ,
  CLAIR,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  grain,
  lib,
  MOT,
  mot,
  mots,
  plus,
  signe,
  sous,
  trait,
  voyant,
} from './traits';

/** Dans une ligne : le nom et le volume, le premier pas, ce qui reste au bout pour la lettre et le rond. */
const [NOM, PREMIER, BOUT] = [26, 96, 42];
/** Ce qui se touche déborde un peu à gauche : le filet du survol ne passe pas sur le signe. */
const BORD = 5;
/** La place d'un nom avant les pas. */
const LARGE = 62;

export function colonne(b: Boite): readonly Zone[] {
  const premiere = ligneDuBras(b, 0);
  const mots = rangeeDesMots(b);
  return [
    { nom: 'elle', ...b, h: 64 * PIEUVRE, air: [6, 4, 6, 4], dessiner: elle },
    { nom: 'bras', ...premiere, h: premiere.h * BRAS_MAX, air: [6, 0, 6, 0], dessiner: lignes },
    // Par-dessus, et à part : ce qui bouge à chaque image ne refait pas les huit lignes.
    { nom: 'niveaux des bras', ...premiere, x: b.x + NOM, l: b.l - NOM, h: premiere.h * BRAS_MAX, dessus: true, dessiner: niveaux }, // prettier-ignore
    { nom: 'actes', ...mots, air: [6, 0, 6, 0], dessiner: actes },
  ];
}

function elle(X: Contexte, l: number, h: number): void {
  poserUnDessin(
    X,
    {
      ecran: 'tablette-joue',
      molette: -1,
      tranche: atelier.piste,
      cle: 'qui joue',
      etat: (p, d) => ({ v: [0, 0, 0, 0], ...quiJoue(p, d, atelier.piste, atelier.joue) }),
    },
    0,
    0,
    PIEUVRE,
    { annonces: true },
  );
  X.cible(0, 0, l, h, {
    nom: 'elle',
    nue: true,
    suivre: (x) => {
      const { places } = atelier;
      const t = places[brasSous(x / PIEUVRE, places.length)];
      if (t !== undefined && t !== atelier.piste) bureau.choisir(t);
    },
  });
}

function lignes(X: Contexte, l: number, h: number): void {
  const r = h / BRAS_MAX;
  const { places } = atelier;
  for (const [i, t] of places.entries()) ligne(X, i * r, l, r, i + 1, t);
  if (places.length >= BRAS_MAX) return;
  const y = places.length * r;
  const m = y + r / 2 - 1;
  const la = bureau.feuille === 'neuf';
  plus(X.E, 9, m, la ? BLANC : CLAIR, 4.5);
  lib(X.E, NOM, m - 4, T.ajouter, { n: la ? BLANC : MOT });
  X.cible(-BORD, y, l + BORD, r, { nom: 'ajouter un bras', faire: () => bureau.ouvrir('neuf') });
}

/** Ce qu'on entend de chacun, sous son volume. */
function niveaux(X: Contexte, l: number, h: number): void {
  const r = h / BRAS_MAX;
  for (const [i, t] of atelier.places.entries()) {
    const n = niveauDe(X, 'colonne', t);
    const y = (i + 1) * r - 1.4;
    if (n > 0.01) trait(X.E, [[0, y], [n * l, y]], CLAIR, { teinte: couleurDuBras(i + 1), gras: 0.8 }); // prettier-ignore
  }
}

function ligne(X: Contexte, y: number, l: number, r: number, place: number, t: number): void {
  const { E } = X;
  const p = atelier.projet;
  const piste = p.pistes[t];
  const sorte = typeDe(t);
  if (piste === undefined || sorte === null) return;
  const m = y + r / 2 - 1;
  const la = t === atelier.piste && bureau.feuille !== 'neuf';
  const entend = sEntend(t);
  const teinte = couleurDuBras(place);
  const sienne = entend ? teinte : null;
  const nom = nomDeLaPiste(p, t);

  signe(E, estUneBoucle(p, t) ? 'boucle' : sorte, 9, m - 1, entend ? BLANC : FAIBLE, sienne);
  const s = bureau.saisie;
  if (la && s?.quoi === 'bras') champ(E, NOM, m - 12, s);
  else {
    (entend ? mot : barre)(E, NOM, m - 12, nomCoupe(court(nom, 24), LARGE, 2), {
      n: la ? BLANC : entend ? CLAIR : FAIBLE,
    });
    // Une boucle n'a pas de son : ce qu'elle dure.
    const son = sorte === 'boucle' ? BOUCLE.mesures(mesuresDeLaBoucle(p, t)) : sonEntendu(p, t);
    // Un fichier est au-dessus : ce que le lâcher fera.
    const vise = depot.vise === t;
    const dit = !vise ? court(son, 20) : estUnVraiKit(p, t) ? T.surLeFut(nomDuFut(piste, futs.choisi)) : T.surLeBras;
    // Ce qui l'attend passe avant le nom de son son : « A > B IN 2 ».
    const a = vise ? null : ceQuiLAttend(t);
    if (a !== null) lib(E, NOM, m + 1.4, motDAttente(a), { n: BLANC, z: 1.1, teinte: AMBRE });
    else {
      const { s: mots, z } = enEntier(dit, LARGE + 5, 1.25);
      lib(E, NOM, m + 1.4, mots, { n: vise ? BLANC : la ? CLAIR : FAIBLE, z });
    }
    if (vise) trait(E, [[NOM, m + 9], [NOM + LARGE, m + 9]], BLANC, { teinte, gras: 1.1, tirets: [2.4, 2.4] }); // prettier-ignore
  }

  // Son volume, sous sa ligne.
  const bas = y + r - 4.2;
  const course = l - NOM;
  const v = leVolume(t);
  trait(E, [[NOM, bas], [l, bas]], 2, { gras: 0.6 }); // prettier-ignore
  if (v > 0)
    trait(E, [[NOM, bas], [NOM + course * v, bas]], la ? BLANC : entend ? MOT : ETEINT, { gras: la ? 1.1 : 0.8, teinte: sienne }); // prettier-ignore

  // La mesure où l'on est, ou la première à l'arrêt, dans la variation qui joue.
  const lettre = jouee(t);
  const attend = attendue(t);
  const pas = X.joue ? X.pasEntier : -1;
  const forces = pasGardes(p.morceau, enPhrase(piste, lettre), t, Math.floor(Math.max(pas, 0) / PAS));
  const ecart = (l - PREMIER - BOUT) / PAS;
  if (s?.quoi !== 'bras' || !la)
    for (const [j, f] of forces.entries()) {
      const x = PREMIER + j * ecart;
      const ici = pas >= 0 && j === pas % PAS;
      if (f === 0) grain(E, x, m + 5, ici ? BLANC : ETEINT, 0.7);
      else
        trait(E, [[x, m + 5], [x, m + 2 - 9 * f]], ici ? BLANC : entend ? CLAIR : FAIBLE, { teinte: ici ? null : sienne }); // prettier-ignore
    }

  lib(E, l - 27, m - 4, T.lettres[attend ?? lettre] ?? '', {
    n: attend === null ? MOT : BLANC,
    a: 'c',
    teinte: attend === null ? null : AMBRE,
  });
  if (attend !== null) sous(E, l - 31, l - 23, m + 7, { attend: true });
  // Le rond, et dessous « ··· » : chacun la moitié de la ligne.
  voyant(E, l - 8, y + r / 4 + 1, entend, teinte);
  points(E, l - 8, y + (3 * r) / 4 - 3, la ? CLAIR : MOT);

  X.cible(-BORD, y, l - 20 + BORD, r, {
    nom: `ligne ${place}`,
    faire: () => bureau.choisir(t),
    double: () => nommerLeBras(t),
    menu: () => menuDuBras(t),
    viser: (q) => depot.viser(q === null ? null : t),
    deposer: (recus) => void depot.poser(t, recus),
    valeur: () => leVolume(t),
    glisser: (_, v0, g) => {
      if (atelier.piste !== t) bureau.choisir(t);
      if (g.sens === 'x') return reglerLeVolume(t, v0 + g.dx / course, g.numero);
      // Vers le haut ou le bas : elle prend la place qu'elle survole, et les autres se poussent.
      const vers = Math.min(Math.max(Math.floor(g.y / r) + 1, 1), atelier.places.length);
      deplacer(t, vers, g.numero);
    },
  });
  X.cible(l - 20, y, 22, r / 2, { nom: `couper ${place}`, faire: () => couper(t), droit: () => isoler(t) });
  X.cible(l - 20, y + r / 2, 22, r / 2, { nom: `··· ${place}`, curseur: 'pointer', menu: () => menuDuBras(t) });
}

function actes(X: Contexte, _l: number, h: number): void {
  const t = atelier.piste;
  if (bureau.place === 0) return;
  const A = T.actes;
  mots(
    X,
    0,
    0,
    h,
    [
      [A.type, () => bureau.ouvrir('type'), { la: bureau.feuille === 'type' }],
      [A.nommer, () => nommerLeBras(), { la: bureau.saisie?.quoi === 'bras' }],
      [A.seule, () => isoler(t), { la: estSeule(t) }],
      [A.copier, seCopie(t) ? () => copierLeBras(t) : null],
      [A.oter, sOte(t) ? () => oterLeBras(t) : null],
    ],
    { z: 1.25, ecart: 14, teinte: couleurDuBras(bureau.place) },
  );
}
