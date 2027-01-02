// CHORDS : la suite d'accords que suivent tous les bras (S522). De haut en bas : la suite, un accord large de ce qu'il dure
// (le toucher le choisit, le glisser l'allonge) ; les sept degrés de la gamme ; cinq couleurs ; BEATS, INVERT, KEY, SCALE ;
// le déplacer, l'ôter. Quand le morceau a plusieurs sections, d'abord : celle qu'on entend, dont on écrit les accords, avec qui
// elle les partage, et OWN CHORDS, qui lui donne les siens. En pointillé, les degrés qui iraient bien à cette place (../../chords/loi.ts).
import { accordsDeLaSuite, auMorceau, pisteVide, rangDAccord } from '../../../../modele';
import { Partition } from '../../../ecrans/pas/partition';
import { atelier } from '../../../etat/atelier.svelte';
import { ouSuite, surLaSection } from '../../../etat/suite.svelte';
import {
  avecQui,
  choisir,
  choisirLaPlace,
  fluteChoisie,
  laSection,
  mettreAPart,
  nombreDAccords,
  placeChoisie,
  rangAuPas,
  rangChoisi,
  type SectionEcrite,
} from '../../../etabli/sections/compose/chords/accords';
import { reglage } from '../../../../gen/registre';
import { pageDUnAccord } from '../../../pupitre/pages';
import { BRAS } from '../../../textes/bras-socle';
import { CHORDS as T } from '../../../textes/bras-chords';
import { actesDe, casesDesAccords, meneur } from '../../chords/cases';
import { laDecoupe } from '../../sound/decoupe.svelte';
import { dire } from '../../chords/dire';
import { enchainer } from '../../chords/enchainer';
import { chords } from '../../chords/etat.svelte';
import {
  ACCORDS_MAX,
  apres,
  COULEURS,
  couleurDe,
  degreDe,
  enCouleur,
  fondamentaleDe,
  lAccord,
  largeurs,
  lesDegres,
  nomDe,
  poser,
  quiIraient,
  qualiteDe,
  tempsDe,
  seVoient,
} from '../../chords/loi';
import { flecheSous, POTEAU } from '../../chords/poteau';
import { SEUILS, type Actes } from '../../doigts';
import { ecran } from '../../ecran.svelte';
import { bras } from '../../etat.svelte';
import type { Contexte, DessinDuHaut, Page } from '../../page';
import { mener } from '../../pas/mener';
import { DOIGT } from '../../place';
import { dessinerUneCase, LARGEUR } from '../../sound/case';
import { sousLeDoigt } from '../../sousledoigt.svelte';
import { montre, sound } from '../../sound/etat.svelte';
import type { Teinte } from '../../toile';
import {
  BLANC,
  choix,
  CLAIR,
  coupe,
  couleurDuBras,
  ETEINT,
  FAIBLE,
  FOND,
  grain,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  nombre,
  plus,
  sous,
  trait,
} from '../../traits';

const [MARGE, LARGE] = [4, 248];
/** Ce que prend le + au bout de la suite. */
const PLUS = 30;
/** La part de chaque rangée. */
const PARTS = [0.2, 0.225, 0.155, 0.235, 0.185];
/** La rangée de la section : un doigt ; et la part du geste qui la met à part. */
const [SECTION, A_PART] = [28, 84];
/** Un temps de plus, en unités de doigt. */
const PAR_TEMPS = 14;

export const page: Page = {
  besoins: () => ({
    page: 200 + (laSection(atelier.projet) === null ? 0 : SECTION),
    bande: laDecoupe(atelier.projet, atelier.piste) === null ? 58 : 60,
    rail: false,
  }),
  dessiner(X, y0, h0) {
    const teinte = couleurDuBras(bras.place);
    const doigt = DOIGT / X.E.s;
    const section = laSection(montre());
    const haut = section === null ? 0 : Math.max(SECTION, doigt);
    if (section !== null) laRangeeDeLaSection(X, y0, haut, section);
    const [y, h] = [y0 + haut, h0 - haut];
    // Chaque rangée a de quoi être touchée ; ce qui reste se partage.
    const mini = Math.min(doigt, h / PARTS.length);
    const reste = h - mini * PARTS.length;
    const r = PARTS.map((k) => mini + Math.max(reste, 0) * k);
    const Y = r.reduce<number[]>((l, k) => [...l, (l.at(-1) ?? 0) + k], [y]);
    const au = (i: number): [number, number] => [Y[i] ?? y, r[i] ?? 0];
    laSuite(X, ...au(0), doigt);
    lesSept(X, ...au(1), teinte);
    lesCouleurs(X, ...au(2), teinte);
    for (const [i, m] of casesDesAccords(montre()).slice(0, 4).entries())
      dessinerUneCase(X, MARGE + i * LARGEUR, ...au(3), m, sound.lieu, teinte, actesDe(m));
    lesActes(X, ...au(4));
  },
  dessin: () => (auPoteau() ? lePoteau() : laFlute()),
  surLeDessin: () => (auPoteau() ? surLePoteau() : surLaFlute()),
};

/** Où aller ensuite ; un réglage qu'on choisit a son dessin d'abord. */
const auPoteau = (): boolean => chords.poteau && bras.croix === null;

/** Choisir, poser, déplacer : ce qu'on réglait ne l'est plus. */
function regarder(rang: number, poteau = false): void {
  bras.croix = null;
  chords.poteau = poteau;
  if (rang === rangChoisi()) dire();
  else choisir(rang);
}

/** La section qu'on entend : c'est la sienne qu'on écrit. */
function laRangeeDeLaSection(X: Contexte, y: number, h: number, section: SectionEcrite): void {
  const { E } = X;
  const partagee = section.avec.length > 0;
  const large = LARGE - (partagee ? A_PART : 0) - 6;
  const m = y + h / 2;
  mot(E, MARGE + 2, m - 11, coupe(section.nom, large, 1.8), { n: BLANC, z: 1.8 });
  const dit = avecQui(section, (s) => largeurMot(s, 1.3) <= large);
  lib(E, MARGE + 2, m + 3, dit, { n: MOT, z: 1.3 });
  if (!partagee) return;
  const x = MARGE + LARGE - A_PART;
  lib(E, x + A_PART / 2, m - 5, T.lesSiens, { n: CLAIR, a: 'c' });
  X.cible(x, y, A_PART, h, {
    nom: T.lesSiens,
    faire() {
      // Ce qu'un autre doigt tient encore est à la suite d'avant : il s'écrit d'abord.
      sousLeDoigt.finir();
      bras.croix = null;
      chords.poteau = false;
      mettreAPart(section.rang);
    },
  });
}

function laSuite(X: Contexte, y: number, h: number, doigt: number): void {
  const { E } = X;
  const p = montre();
  const n = nombreDAccords(p);
  const debut = chords.debut;
  const de = rangDAccord(ouSuite().suite, 0);
  const vus = Array.from({ length: Math.min(n, seVoient(n)) }, (_, i) => de + debut + i);
  const temps = vus.map((k) => tempsDe(lAccord(p, k)));
  const ls = largeurs(temps, n < ACCORDS_MAX ? LARGE - PLUS : LARGE, doigt);
  const pas = X.joue ? X.pasEntier : -1;
  const joue = pas < 0 ? -1 : rangAuPas(p, pas);
  const bas = y + h - 5;
  const m = y + h / 2 - 2;
  let x = MARGE;
  for (const [i, k] of vus.entries()) {
    const l = ls[i] ?? 0;
    const a = lAccord(p, k);
    const la = k === rangChoisi();
    const nom = nomDe(fondamentaleDe(a), qualiteDe(a));
    const encre = la || k === joue ? BLANC : MOT;
    // Toujours en lettres fines, si serré que ce soit : les petites capitales écriraient « m7 » comme « M7 ».
    const z = Math.min(2, (l - 9) / largeurNombre(nom, 2, 1));
    nombre(E, x + 5, m - 4.5 * z, nom, { z, n: encre });
    const gris = la ? BLANC : k === joue ? CLAIR : FOND;
    trait(E, [[x + 1, bas - 4], [x + 1, bas], [x + l - 4, bas]], gris, { gras: la ? 1.1 : 0.8 }); // prettier-ignore
    if (k === joue) grain(E, x + 1 + (l - 6) * partFaite(p, pas), bas, BLANC, 1.4);
    // Il y en a d'autres de ce côté : un point au bord.
    if ((i === 0 && debut > 0) || (i === vus.length - 1 && k < de + n - 1))
      grain(E, i === 0 ? 2 : x + l - 1, m, CLAIR, 1);
    const duree = auMorceau('accord.duree', k);
    X.cible(x, y, l, h, {
      nom: `accord ${k - de + 1}`,
      faire: () => regarder(k),
      valeur: () => tempsDe(a),
      glisser(d, v0, g) {
        if (k !== rangChoisi()) return;
        const r = reglage('accord.duree');
        const v = Math.min(Math.max(Math.round(v0 + d / PAR_TEMPS), r.min), r.max);
        sousLeDoigt.ecrire(v === atelier.valeur(duree) ? null : { op: 'regler', adresse: duree, valeur: v }, g.numero);
      },
    });
    x += l;
  }
  if (n >= ACCORDS_MAX) return;
  plus(E, x + PLUS / 2, m, CLAIR);
  X.cible(x, y, 256 - x, h, {
    nom: 'un accord de plus',
    faire: () => {
      const rang = rangChoisi();
      atelier.faire({ op: 'inserer_accord', rang: rang + 1, accord: apres(atelier.projet, rang) });
      regarder(rang + 1, true);
    },
  });
}
/** Où en est l'accord qui joue, de 0 à 1. */
function partFaite(p: ReturnType<typeof montre>, duMorceau: number): number {
  const { suite, depuis } = ouSuite();
  const pas = Math.max(duMorceau - depuis / 6, 0);
  const durees = accordsDeLaSuite(p, suite).map((a) => 4 * tempsDe(a));
  let reste =
    pas %
    Math.max(
      durees.reduce((s, x) => s + x, 0),
      1,
    );
  for (const d of durees) {
    if (reste < d) return reste / d;
    reste -= d;
  }
  return 0;
}

function lesSept(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const p = montre();
  const rang = rangChoisi();
  const a = lAccord(p, rang);
  const ici = degreDe(p, a);
  const bons = quiIraient(p, rang);
  const l = LARGE / 7;
  const m = y + h / 2;
  for (const [d, x] of lesDegres(p, couleurDe(qualiteDe(a))).entries()) {
    const cx = MARGE + (d + 0.5) * l;
    const la = d === ici;
    const z = Math.min(1.6, (l - 7) / largeurNombre(x.nom, 2, 1));
    lib(E, cx, m - 16, BRAS.degres[d] ?? '', { n: la ? BLANC : FAIBLE, a: 'c' });
    nombre(E, cx, m + 4 - 4.5 * z, x.nom, { z, n: la ? BLANC : CLAIR, a: 'c' });
    if (la) sous(E, cx - 11, cx + 11, m + 15, { n: BLANC, teinte });
    else if (bons.includes(d)) trait(E, [[cx - 11, m + 15], [cx + 11, m + 15]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); // prettier-ignore
    X.cible(MARGE + d * l, y, l, h, {
      nom: `degré ${d + 1}`,
      faire: () => {
        if (!la || x.qualite !== qualiteDe(a)) atelier.faire(poser(rang, x.fondamentale, x.qualite));
        regarder(rang, true);
      },
    });
  }
}

function lesCouleurs(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const p = montre();
  const rang = rangChoisi();
  const a = lAccord(p, rang);
  const l = LARGE / COULEURS.length;
  for (const [c, nom] of T.couleurs.entries()) {
    choix(X.E, MARGE + (c + 0.5) * l, y + h / 2 - 6, nom, couleurDe(qualiteDe(a)) === c, { teinte, n: CLAIR });
    X.cible(MARGE + c * l, y, l, h, {
      nom: `couleur ${nom}`,
      faire: () => {
        const q = enCouleur(atelier.projet, a, c);
        if (q !== qualiteDe(a)) atelier.faire(poser(rang, fondamentaleDe(a), q));
        regarder(rang);
      },
    });
  }
}

function lesActes(X: Contexte, y: number, h: number): void {
  const [n, rang, place] = [nombreDAccords(montre()), rangChoisi(), placeChoisie()];
  const deplacer = (vers: number) => (): void => {
    atelier.faire({ op: 'deplacer_accord', de: rang, vers });
    regarder(vers);
  };
  const lier = (): void => {
    enchainer();
    bras.croix = null;
    chords.poteau = false;
  };
  // La colonne de chacun est à la taille de son mot : quatre égales collaient MOVE LEFT à MOVE RIGHT.
  const actes = [
    [T.lier, 0.7, n > 1 ? lier : null],
    [T.gauche, 1.15, place > 0 ? deplacer(rang - 1) : null],
    [T.droite, 1.25, place < n - 1 ? deplacer(rang + 1) : null],
    [
      T.oter,
      0.9,
      n > 1
        ? () => (atelier.faire({ op: 'retirer_accord', rang }), regarder(rang - Math.max(place - (n - 2), 0)))
        : null,
    ],
  ] as const;
  const part = LARGE / actes.reduce((s, [, p]) => s + p, 0);
  let x = MARGE;
  for (const [nom, p, faire] of actes) {
    const l = p * part;
    lib(X.E, x + l / 2, y + h / 2 - 5, nom, { n: faire === null ? ETEINT : CLAIR, a: 'c' });
    if (faire !== null) X.cible(x, y, l, h, { nom, faire });
    x += l;
  }
}

// --- Le dessin du haut -----------------------------------------------------------------------------------

/** La flûte : l'accord qu'on règle ; en lecture, tant qu'on n'a rien choisi, celui qu'on entend. KEY et SCALE ont le
 * métronome, qui les écrit. */
function laFlute(): DessinDuHaut {
  const m = casesDesAccords(montre()).find((x) => x.id === bras.croix);
  if (m !== undefined) return m.dessin.page;
  if (!atelier.joue) return fluteChoisie(-1);
  return surLaSection({
    ...pageDUnAccord(placeChoisie(), -1),
    cle: 'flûte jouée',
    // (Ici « p » est le morceau sous les accords de la section, et « d » s'y compte : un rang de là-dedans.)
    etat: (p, d) => pageDUnAccord(new Partition(p.morceau, pisteVide(0), 0).accordA(6 * d.pas).rang, -1).etat(p, d),
  });
}

/** Ses quatre colonnes : CHORD choisit, ROOT, TYPE et INVERT règlent ; une fois une case choisie, tout le dessin la règle. */
const DE_LA_FLUTE = [null, 'accord.fondamentale', 'accord.qualite', 'accord.renversement'] as const;
interface Doigt {
  readonly id: string | null;
  readonly x0: number;
  readonly y0: number;
  readonly place0: number;
  x: number;
  y: number;
  glisse: boolean;
}
let doigt: Doigt | null = null;
const surLaFlute = (): Actes => ({
  nom: 'dessin',
  suivre(x, y, debut, numero) {
    if (debut) {
      const id = bras.croix ?? DE_LA_FLUTE[Math.min(Math.max(Math.floor(x / 32), 0), 3)] ?? null;
      doigt = { id, x0: x, y0: y, x, y, place0: placeChoisie(), glisse: false };
      return;
    }
    if (doigt === null) return;
    if (!doigt.glisse) {
      const { dessin, s } = ecran.place;
      if (Math.hypot(x - doigt.x0, y - doigt.y0) * dessin.z * s < SEUILS.glisse) return;
      Object.assign(doigt, { x, y, glisse: true });
      if (doigt.id !== null) bras.croix = doigt.id;
      return;
    }
    const traversees = (x - doigt.x - (y - doigt.y)) / 128;
    if (doigt.id !== null) mener(meneur(), numero, doigt.id, traversees);
    else {
      const vers = Math.min(Math.max(doigt.place0 + Math.round(traversees * 8), 0), nombreDAccords(atelier.projet) - 1);
      if (vers !== placeChoisie()) choisirLaPlace(vers);
    }
  },
  lacher(annule) {
    const d = doigt;
    doigt = null;
    if (d === null || d.glisse || annule) return;
    const id = DE_LA_FLUTE[Math.min(Math.max(Math.floor(d.x0 / 32), 0), 3)] ?? null;
    if (bras.croix?.startsWith('morceau.') === true) return;
    bras.croix = id;
    dire();
  },
});

/** Le poteau : où aller après l'accord qu'on vient de poser. */
function lesSuites(): { readonly suivant: number; readonly degres: readonly number[] } {
  const p = montre();
  const suivant = rangDAccord(ouSuite().suite, (placeChoisie() + 1) % nombreDAccords(p));
  const ecrit = degreDe(p, lAccord(p, suivant));
  const bons = suivant === rangChoisi() ? [] : quiIraient(p, suivant);
  // Celui qui y est déjà a sa flèche, la première.
  return { suivant, degres: ecrit < 0 || suivant === rangChoisi() ? bons : [ecrit, ...bons].slice(0, 4) };
}
function lePoteau(): DessinDuHaut {
  const rang = rangChoisi();
  return {
    ecran: 'poteau',
    molette: -1,
    tranche: atelier.piste,
    cle: 'poteau',
    sien: POTEAU,
    etat(p) {
      const a = lAccord(p, rang);
      const { suivant, degres } = lesSuites();
      const sept = lesDegres(p, 0);
      const d = degreDe(p, a);
      const ecrit = degreDe(p, lAccord(p, suivant));
      return {
        v: [0, 0, 0, 0],
        accord: nomDe(fondamentaleDe(a), qualiteDe(a)),
        degre: BRAS.degres[d] ?? '',
        suites: degres.map((k) => [sept[k]?.nom ?? '', BRAS.degres[k] ?? '']),
        vient: degres.indexOf(ecrit),
      };
    },
  };
}
/** Toucher une flèche écrit cet accord à la place suivante, et y va ; ailleurs, la flûte revient. */
const surLePoteau = (): Actes => {
  let ou: readonly [number, number] = [0, 0];
  return {
    nom: 'dessin',
    suivre: (x, y) => void (ou = [x, y]),
    lacher(annule) {
      if (annule) return;
      const { suivant, degres } = lesSuites();
      const k = flecheSous(...ou, degres.length);
      const p = atelier.projet;
      const d = k === null ? undefined : lesDegres(p, couleurDe(qualiteDe(lAccord(p, suivant))))[degres[k] ?? -1];
      if (d === undefined) {
        chords.poteau = false;
        return;
      }
      if (degreDe(p, lAccord(p, suivant)) !== degres[k ?? 0]) atelier.faire(poser(suivant, d.fondamentale, d.qualite));
      regarder(suivant, true);
    },
  };
};
