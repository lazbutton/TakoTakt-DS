// Les morceaux (S650, S653) : la liste, où en est chacun sur la DS, le téléphone et le Mac, celui qu'on regarde, et ce qu'on
// en fait. La planche `mac/maquettes/bureau/chansons.png`. Le nom du morceau, dans la barre, l'ouvre.
import { atelier } from '../../../etat/atelier.svelte';
import { lieux } from '../../../etat/lieux.svelte';
import { INCONNUE, nomDuDisque, TIENT } from '../../../etabli/sections/song/lois';
import { importer } from '../../../modes/actions';
import { BUREAU_MORCEAUX as T } from '../../../textes/bureau-morceaux';
import { poserUnDessin } from '../../dessin';
import { MANETTES_DU_BUREAU } from '../../../textes/bureau-manettes';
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
  champ,
  CLAIR,
  coupe,
  court,
  ETEINT,
  FAIBLE,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  mots,
  nombre,
  sous,
  trait,
  type OptionsDeBouton,
} from '../../traits';
import { ouvrirLExport } from '../export/etat.svelte';
import { chansons, DEPARTS, type Ligne } from './etat.svelte';
import { leJour, leMoment } from './loi';

/** Le panneau de droite, l'air avant lui ; une ligne ; ce qui est au-dessus et au-dessous de la liste. */
const MIDI = MANETTES_DU_BUREAU.titre;
const [DROITE, AIR, LIGNE, TETE, PIED] = [300, 40, 40, 66, 40] as const;
/** Où sont les trois colonnes, en part de la liste. */
const COLONNES: readonly (readonly [Appareil, number])[] = [
  ['ds', 0.62],
  ['telephone', 0.79],
  ['mac', 0.95],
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
      { nom: 'où ils sont', ...g, h: TETE, dessiner: ou },
      { nom: 'les morceaux', ...g, y: g.y + TETE, h: g.h - TETE, air: [6, 2, 14, 2], dessiner: laListe },
      { nom: 'le disque', x: xd, y: b.y + 8, l: DROITE, h: 64 * z, dessiner: (X) => disques(X, z) },
      { nom: 'le morceau choisi', x: xd, y: b.y + 8 + 64 * z + 10, l: DROITE, h: b.h - PIED - 64 * z - 18, air: [10, 0, 6, 0], dessiner: leChoisi }, // prettier-ignore
      { nom: 'ce qu’on en fait', x: b.x, y: b.y + b.h - PIED, l: b.l, h: PIED, air: [14, 0, 14, 0], dessiner: pied },
    ];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const pas = { ArrowUp: -1, ArrowDown: 1, PageUp: -chansons.tient, PageDown: chansons.tient }[e.key];
    if (pas !== undefined) chansons.choisir(chansons.rang + pas);
    else if (e.key === 'Enter') void chansons.ouvrir();
    else if (e.key === 'Backspace') void chansons.jeter();
    // Rien ne joue sous ses doigts pendant qu'on cherche un morceau : seule la barre d'espace passe.
    else return e.key !== ' ' && e.key !== 'Escape' && e.key !== 'Tab' && e.key.length === 1;
    return true;
  },
};

function ou({ E }: Contexte, l: number): void {
  const { ou: la, sansDossier } = chansons;
  for (const [a, part] of COLONNES) {
    const x = part * l;
    appareil(E, a, x, 14, CLAIR, null, 1.4);
    lib(E, x, 34, T_DS.appareils[a], { a: 'c', n: CLAIR });
    const par = a === 'telephone' && la?.sorte !== 'icloud' ? T_DS.par.sansTelephone : T_DS.par[a];
    lib(E, x, 46, par, { a: 'c', n: FAIBLE, z: 1.15 });
  }
  if (la === null && !sansDossier) return;
  const dit = la === null ? T.ou.rien : T.ou[la.sorte];
  lib(E, 0, 34, dit, { n: MOT });
  const pourquoi = la === null || la.sorte === 'icloud' ? null : la.refuse ? T.ou.refuse : T.ou.sansICloud;
  if (pourquoi !== null) lib(E, 0, 46, coupe(pourquoi, 0.5 * l, 1.25), { n: FAIBLE, z: 1.25 });
}

function laListe(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { liste, rang } = chansons;
  const tient = Math.max(Math.floor(h / LIGNE), 1);
  chansons.tient = tient;
  const debut = Math.min(chansons.debut, Math.max(liste.length - tient, 0));
  // La liste entière est une cible pour la molette ; chaque ligne, posée par-dessus, se clique et la laisse passer.
  const molette = (crans: number): void => chansons.defiler(-crans);
  for (const [k, q] of liste.slice(debut, debut + tient).entries()) {
    const i = debut + k;
    const y = k * LIGNE;
    ligne(E, y, l, q, i === rang);
    X.cible(-6, y, l + 12, LIGNE, {
      nom: `morceau ${q.nom}`,
      faire: () => chansons.choisir(i),
      double: () => void chansons.ouvrir(q),
      molette,
    });
    // Son anneau sur la DS mène à ce qu'il y deviendrait.
    if (q.lu !== null && q.lu !== 'illisible' && !chansons.enRoute)
      X.cible((COLONNES[0]?.[1] ?? 0) * l - 26, y, 52, LIGNE, {
        nom: `${q.nom} vers la DS`,
        faire: () => {
          chansons.choisir(i);
          void chansons.versLaDs(q);
        },
        molette,
      });
  }
  if (liste.length > tient) {
    const part = tient / liste.length;
    const y = (debut / liste.length) * h;
    trait(E, [[l + 11, y], [l + 11, y + part * h]], ETEINT, { gras: 1.2 }); // prettier-ignore
  }
}
function ligne(E: Contexte['E'], y: number, l: number, q: Ligne, la: boolean): void {
  const m = y + LIGNE / 2;
  const s = bureau.saisie;
  const quand = q.ouvert ? T.quand.maintenant : q.m === null ? '' : leJour(q.m.modifie);
  // Le nom et la date tiennent avant la première colonne.
  const xd = (COLONNES[0]?.[1] ?? 1) * l - 34;
  const w = largeurMot(quand, 1.25);
  const nom = coupe(net(q.nom), xd - w - 14, 2);
  const la_ = chansons.presence(q);
  for (const [a, part] of COLONNES) presence(E, part * l, m, la_[a]);
  if (la && s?.quoi === 'morceau') champ(E, 0, m - 11, { ...s, texte: net(s.texte) });
  else {
    mot(E, 0, m - 11, nom, { n: la ? BLANC : CLAIR });
    if (la) sous(E, 0, largeurMot(nom), m + 14, { n: BLANC });
  }
  lib(E, xd, m - 5, quand, { n: q.ouvert ? MOT : FAIBLE, z: 1.25, a: 'd' });
  const dit =
    q.m?.la === false
      ? T.dansICloud
      : q.lu === 'illisible'
        ? T.illisible
        : q.lu === null
          ? ''
          : T.ligne(Math.round(q.lu.tempo * 10) / 10, q.lu.ton);
  const u = lib(E, 0, m + 3, dit, { n: FAIBLE, z: 1.25 });
  if (q.m?.dedans === false)
    lib(E, u + 12, m + 3, coupe(T.dans(net(q.m.ou)), xd - u - 14, 1.25), { n: FAIBLE, z: 1.25 });
}

/** L'étagère du Pupitre, une quinzaine de disques autour de celui qu'on regarde ; ses mots sont les nôtres : le dessin
 * compterait les siens, et dirait un ordre qu'on ne change pas ici. */
function disques(X: Contexte, z: number): void {
  const { liste, rang } = chansons;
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
  const aLui = ici.chemin !== null || ici.ouvert;
  const jeter = ici.ouvert ? null : si(() => void chansons.jeter());
  const sur = chansons.aJeter !== null && chansons.aJeter === ici.chemin;
  const liste: (readonly [string, (() => void) | null, OptionsDeBouton?])[] = [
    [T.neuf, si(() => (chansons.neuf = !neuf)), { la: neuf }],
    [T.renommer, aLui ? si(() => chansons.renommer()) : null],
    [T.copier, si(() => void chansons.copier())],
    [sur ? T.jeterVraiment : T.jeter, jeter, { la: sur, nom: T.jeter }],
    [T.deLaDs, si(importer)],
    [T.dUnFichier, si(() => void chansons.dUnFichier())],
    [T.exporter, si(ouvrirLExport)],
    [T.reglages, si(() => lieux.ouvrirPardessus('reglages', { page: 'son', sansClaviers: true }))],
    [MIDI, si(() => bureau.ouvrir('midi'))],
  ];
  // Tout tient avant l'autre moitié, quelle que soit la fenêtre.
  const large = liste.reduce((s, [nom]) => s + largeurMot(nom, 1.8), 0);
  mots(X, 0, (h - 32) / 2, 32, liste, { ecart: Math.min(24, (l - large) / (liste.length - 1)), z: 1.8 });
}
