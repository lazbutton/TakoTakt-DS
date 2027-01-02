// Les morceaux (S650, S653, S811) : une fiche chacun (son tempo, sa tonalité, sa durée, ses bras à leur teinte, la forme de
// ses sections, sa dernière ouverture, et où il est sur la DS, le téléphone et le Mac), qu'on trie et qu'on cherche ; celui
// qu'on regarde, et ce qu'on en fait. Le nom du morceau, dans la barre, l'ouvre.
import { atelier } from '../../../etat/atelier.svelte';
import { INCONNUE, nomDuDisque, TIENT } from '../../../etabli/sections/song/lois';
import { BUREAU_MORCEAUX as T } from '../../../textes/bureau-morceaux';
import { COMPOSE_MORCEAUX as F } from '../../../textes/compose-morceaux';
import { poserUnDessin } from '../../dessin';
import { VERS_LA_DS as T_DS } from '../../../textes/bureau-ds';
import { appareil, presence, type Appareil } from '../../appareils';
import { ditDeLaDs, ditDuTelephone } from '../../ds/devenir';
import { bureau } from '../../etat.svelte';
import { versLaDs } from '../ds/etat.svelte';
import type { Contexte, Lieu, Zone } from '../../page';
import type { Boite } from '../../place';
import {
  BLANC,
  bouton,
  cadre,
  champ,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  forme,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  mots,
  nombre,
  rond,
  trait,
  type OptionsDeBouton,
} from '../../traits';
import { reprise } from '../importer/etat.svelte';
import { reglages } from '../reglages/etat.svelte';
import { ouvrirLExport } from '../export/etat.svelte';
import { chansons, DEPARTS, type Ligne } from './etat.svelte';
import { duree, forme as laForme, leJour, leMoment, TRIS } from './loi';
import { ouvertures } from './ouvertures.svelte';

/** Le panneau de droite, l'air avant lui ; ce qui est au-dessus et au-dessous des fiches. */
const [DROITE, AIR, TETE, PIED] = [256, 24, 74, 40] as const;
/** Une fiche, ce qui les sépare ; au-dessous de cette largeur, une seule par rangée. */
const [FICHE, ENTRE, ETROITE] = [96, 10, 270] as const;
/** Les trois appareils, sur chaque fiche : leur place depuis sa droite. */
const APPAREILS: readonly (readonly [Appareil, number])[] = [
  ['ds', 66],
  ['telephone', 40],
  ['mac', 16],
];
/** Un nom à l'écran : la police n'a que des capitales, sans accent. */
const net = (s: string): string => court(s, 60);

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  zones(b): readonly Zone[] {
    const xd = b.x + b.l - DROITE;
    const g: Boite = { x: b.x, y: b.y + 8, l: b.l - DROITE - AIR, h: b.h - 8 - PIED };
    const z = DROITE / 128;
    return [
      { nom: 'chercher et trier', ...g, h: TETE, air: [2, 0, 2, 0], dessiner: tete },
      { nom: 'les morceaux', ...g, y: g.y + TETE, h: g.h - TETE, air: [8, 4, 14, 4], dessiner: lesFiches },
      { nom: 'le disque', x: xd, y: b.y + 8, l: DROITE, h: 64 * z, dessiner: (X) => disques(X, z) },
      { nom: 'le morceau choisi', x: xd, y: b.y + 8 + 64 * z + 10, l: DROITE, h: b.h - PIED - 64 * z - 18, air: [10, 0, 6, 0], dessiner: leChoisi }, // prettier-ignore
      { nom: 'ce qu’on en fait', x: b.x, y: b.y + b.h - PIED, l: b.l, h: PIED, air: [14, 0, 14, 0], dessiner: pied },
    ];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const { cherche, colonnes, tient } = chansons;
    const pas = { ArrowUp: -colonnes, ArrowDown: colonnes, ArrowLeft: -1, ArrowRight: 1, PageUp: -tient * colonnes, PageDown: tient * colonnes }[e.key]; // prettier-ignore
    if (pas !== undefined) chansons.choisir(chansons.rang + pas);
    else if (e.key === 'Enter') void (chansons.liste.length > 0 && chansons.ouvrir());
    else if (e.key === 'Escape' && cherche !== '') chansons.chercher('');
    else if (e.key === 'Backspace') {
      // Tenue, elle efface la recherche, et ne jette jamais un morceau.
      if (cherche !== '') chansons.chercher(cherche.slice(0, -1));
      else if (!e.repeat) void chansons.jeter();
    }
    // Ce qu'on tape cherche ; à vide, la barre d'espace reste à la lecture.
    else if (e.key.length === 1 && (e.key !== ' ' || cherche !== '')) chansons.chercher(cherche + e.key);
    else return false;
    return true;
  },
};

/** La recherche, l'ordre, où est le dossier, et ce que disent les trois signes. */
function tete(X: Contexte, l: number): void {
  const { E } = X;
  const { cherche, ou: la, sansDossier, liste, toutes, tri } = chansons;
  lib(E, 0, 10, F.chercher, { n: FAIBLE });
  const x = largeurMot(F.chercher) + 10;
  const dit = cherche === '' ? F.tapez : net(cherche);
  const w = lib(E, x, 10, coupe(dit, 190, 1.5), { n: cherche === '' ? ETEINT : BLANC }) - x;
  trait(E, [[x + (cherche === '' ? -4 : w + 3), 6], [x + (cherche === '' ? -4 : w + 3), 20]], CLAIR, { gras: 0.8 }); // prettier-ignore
  if (cherche !== '') bouton(X, x + w + 12, 0, 48, 28, F.efface, () => chansons.chercher(''), { a: 'g', n: MOT });
  const choix = TRIS.map((t) => [F.tris[t], () => chansons.trier(t), { la: tri === t, nom: `tri ${t}` }] as const);
  const large = choix.reduce((s, [nom]) => s + largeurMot(nom, 1.5), 0) + 3 * 16;
  lib(E, l - large - 12 - largeurMot(F.trier), 10, F.trier, { n: FAIBLE });
  mots(X, l - large, 0, 28, choix, { n: CLAIR, ecart: 16 });

  const ou = la === null && !sansDossier ? '' : la === null ? T.ou.rien : T.ou[la.sorte];
  const pourquoi = la === null || la.sorte === 'icloud' ? null : la.refuse ? T.ou.refuse : T.ou.sansICloud;
  lib(E, 0, 38, [F.compte(liste.length, toutes.length), ou].filter((s) => s !== '').join('   '), { n: MOT });
  if (pourquoi !== null) lib(E, 0, 54, coupe(pourquoi, 0.4 * l, 1.25), { n: FAIBLE, z: 1.25 });
  // Les trois signes, à droite, avec ce qu'il faut pour que chacun ait le morceau.
  let u = l;
  for (const [a] of [...APPAREILS].reverse()) {
    const par = a === 'telephone' && la?.sorte !== 'icloud' ? T_DS.par.sansTelephone : T_DS.par[a];
    const large_ = Math.max(largeurMot(T_DS.appareils[a]), largeurMot(par, 1.15)) + 24;
    u -= large_ + 10;
    appareil(E, a, u + 8, 46, CLAIR, null, 0.9);
    lib(E, u + 22, 38, T_DS.appareils[a], { n: CLAIR });
    lib(E, u + 22, 52, par, { n: FAIBLE, z: 1.15 });
  }
}

function lesFiches(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { liste, rang } = chansons;
  const colonnes = (l - ENTRE) / 2 >= ETROITE ? 2 : 1;
  const large = (l - ENTRE * (colonnes - 1)) / colonnes;
  const tient = Math.max(Math.floor((h + ENTRE) / (FICHE + ENTRE)), 1);
  chansons.tient = tient;
  chansons.colonnes = colonnes;
  const rangees = Math.ceil(liste.length / colonnes);
  const debut = Math.min(chansons.debut, Math.max(rangees - tient, 0));
  // La molette vaut entre les fiches aussi ; chacune, posée par-dessus, se clique et la laisse passer.
  const molette = (crans: number): void => chansons.defiler(-crans);
  X.cible(-6, -4, l + 12, h, { nom: 'les fiches', nue: true, molette });
  if (liste.length === 0) {
    lib(E, 0, 12, F.rien, { n: MOT });
    return;
  }
  for (let i = debut * colonnes; i < Math.min((debut + tient) * colonnes, liste.length); i++) {
    const q = liste[i] as Ligne;
    const x = (i % colonnes) * (large + ENTRE);
    const y = (Math.floor(i / colonnes) - debut) * (FICHE + ENTRE);
    fiche(E, x, y, large, q, i === rang);
    X.cible(x, y, large, FICHE, {
      nom: `morceau ${q.nom}`,
      faire: () => chansons.choisir(i),
      double: () => void chansons.ouvrir(q),
      molette,
    });
    // Son signe de la DS mène à ce qu'il y deviendrait.
    if (q.lu !== null && q.lu !== 'illisible' && !chansons.enRoute)
      X.cible(x + large - (APPAREILS[0]?.[1] ?? 0) - 12, y + 2, 24, 24, {
        nom: `${q.nom} vers la DS`,
        faire: () => {
          chansons.choisir(i);
          void chansons.versLaDs(q);
        },
        molette,
      });
  }
  if (rangees > tient) {
    const part = tient / rangees;
    const y = (debut / rangees) * h;
    trait(E, [[l + 9, y], [l + 9, y + part * h]], ETEINT, { gras: 1.2 }); // prettier-ignore
  }
}

/** La fiche d'un morceau : son nom et ses trois signes, ses chiffres, la forme de ses sections, ses bras. */
function fiche(E: Contexte['E'], x: number, y: number, l: number, q: Ligne, la: boolean): void {
  if (la) cadre(E, x, y, l, FICHE);
  const [g, d] = [x + 10, x + l - 10];
  const s = bureau.saisie;
  const la_ = chansons.presence(q);
  for (const [a, depuis] of APPAREILS) {
    appareil(E, a, x + l - depuis - 10, y + 14, FAIBLE);
    presence(E, x + l - depuis + 2, y + 14, la_[a]);
  }
  const place = l - (APPAREILS[0]?.[1] ?? 0) - 44;
  if (la && s?.quoi === 'morceau') champ(E, g, y + 9, { ...s, texte: net(s.texte) });
  else mot(E, g, y + 9, coupe(net(q.nom), place, 2), { n: la ? BLANC : CLAIR });

  const lu = q.lu === null || q.lu === 'illisible' ? null : q.lu;
  const ouvert = ouvertures.de(q.chemin);
  const quand = q.ouvert ? T.quand.maintenant : ouvert !== null ? F.ouvert(leJour(ouvert)) : q.m === null ? '' : F.change(leJour(q.m.modifie)); // prettier-ignore
  const w = largeurMot(quand, 1.25);
  lib(E, d, y + 31, quand, { n: q.ouvert ? MOT : FAIBLE, z: 1.25, a: 'd' });
  const dit =
    q.m?.la === false && !q.ouvert
      ? T.dansICloud
      : q.lu === 'illisible'
        ? T.illisible
        : lu === null
          ? ''
          : F.fiche(Math.round(lu.tempo * 10) / 10, lu.ton, duree(lu.secondes));
  lib(E, g, y + 30, coupe(dit, l - w - 28, 1.4), { n: lu === null ? FAIBLE : CLAIR, z: 1.4 });
  if (q.m?.dedans === false) lib(E, g, y + 76, coupe(T.dans(net(q.m.ou)), l / 2, 1.25), { n: FAIBLE, z: 1.25 });
  if (lu === null) return;

  const blocs = laForme(
    lu.sections.map((q_) => q_.mesures),
    l - 20,
  );
  for (const [k, { x: bx, l: bl }] of blocs.entries()) {
    forme(E, g + bx, y + 47, bl, 17, FAIBLE, { r: 3 });
    // Une section sans nom s'appelle « SECTION 3 » : à l'étroit, son chiffre suffit.
    const dit = lu.sections[k]?.nom ?? '';
    const nom = [court(dit, 12), /^SECTION (\d+)$/.exec(dit)?.[1]].find((m) => m && largeurMot(m, 1.15) <= bl - 6);
    if (nom) lib(E, g + bx + bl / 2, y + 52, nom, { a: 'c', n: MOT, z: 1.15 });
  }
  for (const [k, place_] of lu.bras.entries()) {
    const cx = d - 6 - (lu.bras.length - 1 - k) * 15;
    rond(E, cx, y + 81, 4.5, BLANC, { teinte: couleurDuBras(place_), gras: 1.4 });
  }
}

/** L'étagère du Pupitre, une quinzaine de disques autour de celui qu'on regarde ; ses mots sont les nôtres : le dessin
 * compterait les siens, et dirait un ordre qu'on ne change pas ici. */
function disques(X: Contexte, z: number): void {
  const liste = chansons.liste.length > 0 ? chansons.liste : [chansons.ici];
  const rang = chansons.liste.length > 0 ? chansons.rang : 0;
  const debut = Math.min(Math.max(rang - (TIENT >> 1), 0), Math.max(liste.length - TIENT, 0));
  const morceaux = liste.slice(debut, debut + TIENT).map((q) => {
    const lu = q.lu === null || q.lu === 'illisible' ? INCONNUE : q.lu;
    return { nom: nomDuDisque(q.nom), tempo: Math.round(lu.tempo), ton: lu.ton, minutes: lu.minutes };
  });
  poserUnDessin(
    X,
    {
      ecran: 'disques',
      molette: -1,
      tranche: atelier.piste,
      cle: 'morceaux',
      etat: () => ({ v: [rang - debut, 0, 0, 0], morceaux, ouvert: nomDuDisque(atelier.titre) }),
      pas: (_, d) => d.pas + 12,
    },
    0,
    0,
    z,
    { muet: true },
  );
  const { E } = X;
  const { ici } = chansons;
  let nom = court(ici.nom, 40);
  const r = largeurNombre(nom, 3, z) <= DROITE ? 3 : 2;
  while (nom.length > 1 && largeurNombre(nom, r, z) > DROITE) nom = nom.slice(0, -1).trimEnd();
  nombre(E, 0, (r === 3 ? 1 : 3) * z, nom, { r, z });
  lib(E, 0, 57 * z, `${rang + 1}/${liste.length}`, { n: MOT, z: 2 });
  if (ici.lu === null || ici.lu === 'illisible') return;
  nombre(E, 127 * z, 51 * z, String(Math.round(ici.lu.tempo)), { r: 3, z, a: 'd' });
  // Dans l'étiquette que trace le dessin (disques.js).
  mot(E, (96 - largeurMot(ici.lu.ton, 1)) * z, 57 * z, ici.lu.ton, { n: MOT, z });
}

function leChoisi(X: Contexte, l: number): void {
  const { E } = X;
  if (chansons.neuf) {
    lib(E, 0, 4, T.partirDe, { n: FAIBLE });
    for (const [i, { nom, style }] of DEPARTS.entries()) {
      const y = 18 + i * 30;
      bouton(X, 0, y, l, 28, net(nom), chansons.enRoute ? null : () => void chansons.commencer(style), {
        nom: `départ ${nom}`,
        z: 2,
        a: 'g',
        n: BLANC,
      });
    }
    return;
  }
  if (chansons.liste.length === 0) return;
  const { ici, enRoute } = chansons;
  const lu = ici.lu === null || ici.lu === 'illisible' ? null : ici.lu.ailleurs;
  if (lu !== null) {
    const commun = chansons.ou?.sorte === 'icloud' && ici.m?.dedans === true;
    const lignes: readonly (readonly [Appareil, string])[] = [
      ['mac', T_DS.pistes(lu.bras)],
      ['telephone', lu.telephone.ouvre && !commun ? T_DS.horsDuDossier : ditDuTelephone(lu)],
      ['ds', ditDeLaDs(lu)],
    ];
    for (const [k, [a, dit]] of lignes.entries()) {
      const m = 10 + k * 24;
      appareil(E, a, 14, m, CLAIR);
      lib(E, 40, m - 4, T_DS.appareils[a], { n: CLAIR });
      lib(E, 92, m - 4, coupe(dit, l - 92, 1.5), { n: MOT });
    }
  }
  const y = 82;
  const lisible = ici.lu !== 'illisible' && !enRoute;
  bouton(X, 0, y, 70, 30, T.ouvrir, lisible ? () => void chansons.ouvrir() : null, {
    z: 2,
    n: BLANC,
    a: 'g',
    marge: 8,
  });
  bouton(X, 86, y, 130, 30, versLaDs.peut ? T_DS.envoyer : T_DS.voir, lu !== null && !enRoute ? () => void chansons.versLaDs() : null, { z: 2, n: BLANC, a: 'g', marge: 8 }); // prettier-ignore
  const avant = ici.m?.avant ?? null;
  if (avant !== null)
    bouton(X, 0, y + 34, l, 28, T.revenir(leMoment(avant)), enRoute ? null : () => void chansons.revenir(), {
      nom: 'la version d’avant',
      a: 'g',
    });
}

function pied(X: Contexte, l: number, h: number): void {
  const { ici, enRoute, neuf } = chansons;
  const si = (faire: () => void): (() => void) | null => (enRoute ? null : faire);
  const aLui = chansons.liste.length > 0 && (ici.chemin !== null || ici.ouvert);
  const jeter = !aLui || ici.ouvert ? null : si(() => void chansons.jeter());
  const sur = chansons.aJeter !== null && chansons.aJeter === ici.chemin;
  const liste: (readonly [string, (() => void) | null, OptionsDeBouton?])[] = [
    [T.neuf, si(() => (chansons.neuf = !neuf)), { la: neuf }],
    [T.renommer, aLui ? si(() => chansons.renommer()) : null],
    [T.copier, aLui ? si(() => void chansons.copier()) : null],
    [sur ? T.jeterVraiment : T.jeter, jeter, { la: sur, nom: T.jeter }],
    [T.deLaDs, si(() => reprise.montrer())],
    [T.dUnFichier, si(() => void chansons.dUnFichier())],
    [T.exporter, si(ouvrirLExport)],
    [T.reglages, si(() => reglages.montrer(reglages.onglet))],
  ];
  // Tout tient avant l'autre moitié, quelle que soit la fenêtre.
  const large = liste.reduce((s, [nom]) => s + largeurMot(nom, 1.8), 0);
  mots(X, 0, (h - 32) / 2, 32, liste, { ecart: Math.min(24, (l - large) / (liste.length - 1)), z: 1.8 });
}
