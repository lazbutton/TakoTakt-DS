// FILES : les sons à soi, choisis comme les autres (S710). Trois rayons (des samples, des boucles, ce qu'on a fait au Lab), dix
// noms par page sur deux colonnes : un fichier a un long nom. Un doigt passe de l'un à l'autre et chacun s'entend ; le dernier
// est pris quand il se lève. Dessous, IMPORT ouvre le sélecteur du système ; dans LAB, OPEN LAB ouvre l'éditeur ; le rond rouge
// enregistre (../enregistrer/). En haut, le
// ruban du fichier.
import { estUneBoucle } from '../../../../modele';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { FICHIERS as T } from '../../../textes/bras-fichiers';
import { SOUND } from '../../../textes/bras-sound';
import { atelier } from '../../../etat/atelier.svelte';
import { bras } from '../../etat.svelte';
import { enregistreur } from '../../fichiers/enregistrer.svelte';
import { fichiers, PAR_PAGE } from '../../fichiers/fichiers.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { rubanDUnFichier } from '../../sound/epure';
import type { Teinte } from '../../toile';
import {
  BLANC,
  chevron,
  choix,
  CLAIR,
  couleurDuBras,
  coupe,
  ETEINT,
  FAIBLE,
  grain,
  largeurMot,
  mot,
  rond,
  ROUGE,
  sous,
} from '../../traits';

const [MARGE, LARGE, RANGEE] = [4, 248, 30];
/** Le rond de REC SAMPLE. */
const REC = 32;
const [COLONNES, LIGNES] = [2, PAR_PAGE / 2];
const RAYONS = ['sample', 'boucle', 'lab'] as const;
const RUBAN = rubanDUnFichier();
const FACONS = { decoupe: T.decouper, touches: T.touches } as const;
const PLAT = Array.from({ length: 56 }, () => 0.03);

export const feuille: Page = {
  besoins: () => ({ page: 7 * RANGEE, bande: 0, rail: true }),
  dessiner(X, y, h) {
    // Un bras de plus a déjà sa couleur.
    const teinte = couleurDuBras(fichiers.neuf ? Math.min(atelier.places.length + 1, 8) : bras.place);
    const doigt = DOIGT / X.E.s;
    const [hf, hb] = [Math.max(h * 0.135, doigt), Math.max(h * 0.145, doigt)];
    lesRayons(X, y, hf, teinte);
    lesNoms(X, y + hf, h - hf - hb, teinte);
    leBas(X, y + h - hb, hb, teinte);
  },
  dessin() {
    const la = fichiers.enHaut;
    const lu = la?.lu ?? null;
    const nom = la === null ? T.rayons[fichiers.rayon] : court(la.x.nom, 24);
    const dit = la === null ? '' : lu === null ? (fichiers.occupe ? T.enCours : '') : ceQuOnEnDit(lu);
    return {
      ecran: 'ciseaux',
      molette: -1,
      tranche: atelier.piste,
      cle: `fichier ${la?.x.chemin ?? ''}`,
      etat: () => ({ v: [0, 100, 0, 100], forme: lu?.forme ?? PLAT, lecture: -1, nom, dit }),
      sien: RUBAN,
    };
  },
};
function ceQuOnEnDit({ mesures, tempo, secondes }: NonNullable<NonNullable<typeof fichiers.enHaut>['lu']>): string {
  if (mesures !== null && tempo !== null) return `${T.mesures(mesures)} · ${T.bpm(tempo)}`;
  return secondes > 0 ? T.secondes(secondes) : '';
}

/** Les trois rayons ; et SOUNDS, qui revient aux sons de l'app. Une boucle et un bras de plus n'en ont pas. */
function lesRayons(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const retour = !fichiers.neuf && !estUneBoucle(atelier.projet, atelier.piste);
  const mots = [
    ...(retour
      ? [{ mot: SOUND.duFut.modeles, la: false, nom: 'les sons de l’app', faire: () => bras.ouvrir('sons') }]
      : []),
    ...RAYONS.map((r) => ({
      mot: T.rayons[r],
      la: r === fichiers.rayon,
      nom: `rayon ${r}`,
      faire: () => void (fichiers.rayon = r),
    })),
  ];
  const l = (LARGE - REC) / mots.length;
  // Le rond rouge, au bout : en faire un de plus.
  rond(X.E, MARGE + LARGE - REC / 2, y + h / 2 - 1, 7, CLAIR, { teinte: ROUGE });
  grain(X.E, MARGE + LARGE - REC / 2, y + h / 2 - 1, CLAIR, 3, ROUGE);
  X.cible(MARGE + LARGE - REC, y, REC, h, { nom: 'enregistrer', faire: () => enregistreur.ouvrir() });
  for (const [i, { mot: dit, la, nom, faire }] of mots.entries()) {
    choix(X.E, MARGE + (i + 0.5) * l, y + h / 2 - 6, dit, la, { teinte });
    X.cible(MARGE + i * l, y, l, h, { nom, faire });
  }
}

function lesNoms(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const l = fichiers.liste;
  if (l.length === 0) return void mot(E, 128, y + h / 2 - 5, T.vide[fichiers.rayon], { n: FAIBLE, a: 'c', z: 1.5 });
  const { page, sien } = fichiers;
  const [lc, r] = [LARGE / COLONNES, h / LIGNES];
  const ici = l.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE);
  for (const [i, x] of ici.entries()) {
    const [c, k] = [Math.floor(i / LIGNES), i % LIGNES];
    const nom = court(x.nom, 40);
    const z = Math.min(1.6, Math.max((lc - 10) / largeurMot(nom, 1), 1.2));
    const [gauche, m] = [MARGE + c * lc + 4, y + (k + 0.5) * r];
    const la = fichiers.facon === 'touches' ? fichiers.coches.includes(x) : x === sien;
    const w = mot(E, gauche, m - 2.5 * z - 1, coupe(nom, lc - 10, z), { z, n: la ? BLANC : CLAIR });
    if (la) sous(E, gauche, gauche + w, m + 8, { n: BLANC, teinte });
  }
  X.cible(MARGE, y, LARGE, h, {
    nom: 'les noms',
    suivre(u, v, debut) {
      const [a, b] = [(u - MARGE) / LARGE, (v - y) / h];
      const dedans = a >= 0 && a < 1 && b >= 0 && b < 1;
      const rang = Math.floor(a * COLONNES) * LIGNES + Math.floor(b * LIGNES);
      fichiers.viser(dedans ? (ici[rang] ?? null) : null, debut, a < -0.02 || a > 1.02 || b < -0.05 || b > 1.05);
    },
    lacher: (annule) => fichiers.lacher(annule),
  });
}

/** DONE, ce qui en ramène d'autres, et les pages. */
function leBas(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { E } = X;
  const m = y + h / 2 - 5;
  const { combien, page, occupe, rayon } = fichiers;
  const pages = combien > 1 ? 80 : 0;
  // CHOP est à côté de ce qu'on importe : il dit ce qu'on fera du nom qu'on touche.
  const facons = rayon === 'lab' ? [] : rayon === 'boucle' ? (['decoupe'] as const) : (['decoupe', 'touches'] as const);
  const z = facons.length > 1 ? 1.5 : 2;
  const fini = (LARGE - pages) / (2 + facons.length);
  const milieu = LARGE - pages - fini * (1 + facons.length);
  for (const [i, f] of facons.entries()) {
    const x = MARGE + (1 + i) * fini;
    choix(E, x + fini / 2, m, FACONS[f], fichiers.facon === f, { teinte });
    X.cible(x, y, fini, h, { nom: `façon ${f}`, faire: () => fichiers.vouloir(f) });
  }
  mot(E, MARGE + fini / 2, m, T.fini, { n: CLAIR, a: 'c', z });
  X.cible(MARGE, y, fini, h, { nom: 'fini', faire: () => bras.fermer() });
  const lab = rayon === 'lab';
  const x0 = MARGE + LARGE - pages - milieu;
  if (fichiers.facon === 'touches') {
    const n = fichiers.coches.length;
    mot(E, x0 + milieu / 2, m, T.prendre(n), { n: n === 0 || occupe ? ETEINT : BLANC, a: 'c', z });
    if (n > 0 && !occupe)
      X.cible(x0, y, milieu, h, { nom: 'prendre les touches', faire: () => void fichiers.prendreLesTouches() });
  } else mot(E, x0 + milieu / 2, m, lab ? T.lab : T.importer, { n: occupe ? ETEINT : BLANC, a: 'c', z });
  if (!occupe && fichiers.facon !== 'touches')
    X.cible(x0, y, milieu, h, {
      nom: lab ? 'ouvrir le Lab' : 'importer',
      faire: () => void (lab ? fichiers.ouvrirLeLab() : fichiers.importer()),
    });
  if (pages === 0) return;
  const x = MARGE + LARGE - pages;
  const [avant, apres] = [page > 0, page < combien - 1];
  chevron(E, x + 15, y + h / 2, -1, avant ? CLAIR : ETEINT);
  chevron(E, x + pages - 15, y + h / 2, 1, apres ? CLAIR : ETEINT);
  mot(E, x + pages / 2, m + 1, `${page + 1}/${combien}`, { a: 'c', z: 1.5 });
  if (avant) X.cible(x, y, 40, h, { nom: 'page d’avant', faire: () => void fichiers.page-- });
  if (apres) X.cible(x + pages - 40, y, 40, h, { nom: 'page d’après', faire: () => void fichiers.page++ });
}
