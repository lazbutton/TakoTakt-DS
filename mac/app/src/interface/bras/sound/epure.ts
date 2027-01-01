// Un dessin du Pupitre sans ses cartouches (le nom du son, celui de la piste : ils se lisent déjà sous lui), et qui écrit
// parfois autre chose que son nombre : l'iris compte en centièmes, on y lit des hertz. Rien ne se change dans ecrans/ :
// il se dessine sans ses mots, et ils se posent ensuite, à leur place et dans leur gris.
import { fin, largeurFin, largeurPetit, petit } from '../../etabli/lettres';
import { motsDe, type MotEcrit } from '../../etabli/toile';
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import { ECRANS, type Ecran, type Etat } from '../../pupitre/ecrans/tous.js';

/** Un cartouche : un cadre de huit points de haut, tracé d'un seul trait. L'écran n'a qu'un cadre, celui de ce qu'on a
 * choisi : aucun dessin n'y apporte le sien. */
const estUnCartouche = (P: Parameters<Fine['trait']>[0]): boolean => {
  const [a, b, c, , e] = P;
  return (
    P.length === 5 && !!a && !!b && !!c && !!e && c[1] - b[1] === 8 && b[1] === a[1] && b[0] > a[0] && e[0] === a[0]
  );
};
/** Dessine sans cartouche ; « mots » faux : sans rien écrire non plus, la toile retient ce qu'il aurait écrit. */
function nu(e: Ecran, T: Fine, etat: Etat, t: number, mots: boolean): void {
  const trait = T.trait.bind(T);
  T.trait = (P, ...reste) => (estUnCartouche(P) ? T : trait(P, ...reste));
  T.sansTexte = !mots;
  try {
    e.dessiner(T, { ...e.FICHE.repos, ...etat } as Etat, t);
  } finally {
    T.sansTexte = false;
    // Le sien, posé par-dessus celui de sa classe.
    delete (T as { trait?: Fine['trait'] }).trait;
  }
}
const leDessin = (nom: string): Ecran => {
  const e = ECRANS[nom];
  if (e === undefined) throw new Error(`pas d'écran « ${nom} »`);
  return e;
};
/** Le même dessin, sans ses cadres. */
export function sansCadre(nom: string): Ecran {
  const e = leDessin(nom);
  return { FICHE: e.FICHE, dessiner: (T, etat, t) => nu(e, T, etat, t, true) };
}
/** Le ciel : ses étoiles, la famille et le nom ; ni variation ni volume, qui ne se règlent pas là. */
export function cielEpure(): Ecran {
  const e = leDessin('ciel');
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      nu(e, T, etat, t, false);
      const famille = e.FICHE.molettes[0]?.choix?.[etat.v[0] ?? 0];
      for (const m of [...motsDe(T)])
        if (m.s !== '' && (m.s === famille || m.s === etat['nom'])) poser(T, m, m.s, m.s === famille ? 7 : 15);
    },
  };
}
/** Le ruban d'un fichier de son : son onde d'un bout à l'autre, son nom dessous à la place des molettes, et ce qu'on en dit
 * (sa durée, ses mesures) entre les deux paires de ciseaux. Dans l'état : « nom », « dit ». */
export function rubanDUnFichier(): Ecran {
  const e = leDessin('ciseaux');
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      nu(e, T, etat, t, false);
      const [nom, dit] = [String(etat['nom'] ?? ''), String(etat['dit'] ?? '')];
      if (dit !== '') petit(T, Math.round(64 - (largeurPetit(dit) - 1) / 2), 11, dit, 7);
      const r = largeurFin(nom, 2) <= 122 ? 2 : 1;
      const large = largeurFin(nom, r);
      if (large <= 124) enGrand(T, Math.round(64 - (large - 1) / 2), r === 2 ? 48 : 50, nom, r, 15);
      else petit(T, Math.max(Math.round(64 - (largeurPetit(nom) - 1) / 2), 1), 51, nom, 15);
    },
  };
}
const dansLeCartouche = (m: MotEcrit): boolean => m.h === 5 && m.y === 3 && m.x > 64;

/** Les gris d'un mot et d'un nombre : au repos ; celui qu'on tourne ; les autres pendant ce temps (lettres.js). */
const grisDe = (actif: number, i: number, nombre: boolean): number =>
  actif < 0 ? (nombre ? 15 : 7) : actif === i ? 15 : nombre ? 6 : 3;

/** La molette que nomme ce mot, écrit en entier ou en abrégé (« VEL » pour VELOCITY) ; −1 : ce n'en est pas un nom. */
function moletteDe(noms: readonly string[], mot: string): number {
  const i = noms.indexOf(mot);
  return i >= 0 || !/^[A-Z]{3,}$/.test(mot) ? i : noms.findIndex((nom) => nom.startsWith(mot));
}
/** La hauteur d'un titre : le nom d'un effet, en haut de son dessin. */
const TITRE = 13;
/** « ecrits » : par molette, ce qui s'écrit à la place du nombre ; dans l'état, sous ce nom. Un dessin
 * prêté à un autre a aussi « titre », à la place du sien, et « corps », la taille de ses nombres s'ils sont plus longs. */
export function epure(nom: string): Ecran {
  const e = leDessin(nom);
  const noms = e.FICHE.molettes.map((m) => m.nom ?? '');
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      const siens = (etat['noms'] as readonly string[] | undefined) ?? [];
      const ecrits = (etat['ecrits'] as readonly (string | undefined)[] | undefined) ?? [];
      const corps = (etat['corps'] as number | undefined) ?? Infinity;
      nu(e, T, etat, t, false);
      // Un nombre suit toujours le nom de sa molette.
      let ici = -1;
      // Celle dont on vient d'écrire le nombre : récrit, il porte déjà ses secondes.
      let dite = -1;
      let sous = 0;
      for (const m of [...motsDe(T)]) {
        if (m.s === '' || dansLeCartouche(m) || (m.s === 'S' && ecrits[dite] !== undefined)) continue;
        // Les oiseaux écrivent leur note d'abord, en grand et sans la nommer.
        if (nom === 'oiseaux' && m.h === 17) ici = 1;
        const i = m.h === 5 ? moletteDe(noms, m.s) : -1;
        if (i >= 0) ici = i;
        const nomme = ici < 0 && m.h === TITRE ? String(etat['titre'] ?? m.s) : m.s;
        const s = i >= 0 ? siens[i] || m.s : ici >= 0 ? (ecrits[ici] ?? m.s) : nomme;
        const gris = ici >= 0 ? grisDe(etat.actif, ici, i < 0) : etat.actif < 0 ? 15 : 8;
        // D'un dessin prêté, un nombre se met sous son mot : il n'a plus d'unité à côté de lui.
        poser(T, m, s, gris, corps, corps < Infinity && i < 0 && ici >= 0 ? sous : undefined);
        if (i >= 0) sous = milieuDe(m);
        else [ici, dite] = [-1, ici];
      }
    },
  };
}
/** La prise, pour ce qui entre du dehors : ses perles disent des décibels et un côté (« ecrits »), pas des centièmes. Chacune
 * écrit son nombre, puis son nom ; le titre vient après elles. */
export function priseEcrite(): Ecran {
  const e = leDessin('prise');
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      nu(e, T, etat, t, false);
      const ecrits = (etat['ecrits'] as readonly (string | undefined)[] | undefined) ?? [];
      let i = 0;
      for (const m of [...motsDe(T)]) {
        if (m.s === '') continue;
        if (/^\d+$/.test(m.s)) poser(T, m, ecrits[i] ?? m.s, grisDe(etat.actif, i, true));
        else if (m.h === 5) poser(T, m, m.s, grisDe(etat.actif, i++, false));
        else poser(T, m, m.s, etat.actif < 0 ? 15 : 8);
      }
    },
  };
}
const OISEAUX = epure('oiseaux');
/** Le dessin d'un pas, sans ses cadres ; ce qu'il écrirait autrement (« ecrits ») : le rang d'une tranche, pas sa note. */
export function dessinDUnPas(nom: string): Ecran {
  const e = sansCadre(nom);
  if (nom !== 'oiseaux') return e;
  return {
    FICHE: e.FICHE,
    dessiner: (T, etat, t) => (etat['ecrits'] === undefined ? e : OISEAUX).dessiner(T, etat, t),
  };
}
/** L'écart entre deux grandes lettres d'un nom, et de quoi le dire : le type de « fin » ne le connaît pas. */
const SERRE = 2;
const enGrand = fin as (T: Fine, x: number, y: number, s: string, r: number, gris: number, ecart?: number) => void;
const milieuDe = (m: MotEcrit): number => m.x + (m.l - 1) / 2;
/** Écrit ce mot au milieu de la place qu'avait l'autre, ou de celle qu'on dit ; « corps » : pas plus grand que ça. */
function poser(T: Fine, m: MotEcrit, s: string, gris: number, corps = Infinity, milieu = milieuDe(m)): void {
  if (m.h === 5) {
    petit(T, s === m.s ? m.x : Math.max(Math.round(milieu - (largeurPetit(s) - 1) / 2), 0), m.y, s, gris);
    return;
  }
  const r = Math.min((m.h - 1) / 4, corps);
  const y = m.y + Math.round((m.h - 1 - 4 * r) / 2);
  // Un nom en haut d'un dessin serre ses lettres : le même écart qu'il avait.
  const ecart = largeurFin(m.s, r) === m.l ? undefined : SERRE;
  const x = s === m.s && y === m.y ? m.x : Math.max(Math.round(milieu - (largeurFin(s, r) - 1) / 2), 0);
  enGrand(T, x, y, s, r, gris, ecart);
}
