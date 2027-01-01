// À droite de SOUND, de haut en bas : le nom du son, les pages de l'étape (les fûts d'un kit), ses réglages, ce qu'on fait
// d'un effet. Les réglages, leur dessin et la souris sont ceux de ../panneaux/reglage/.
import { FUTS, NOMBRES } from '../../../gen/registre';
import { mesuresDeLaBoucle, SYNTHE } from '../../../modele';
import { estAllume } from '../../etabli/pieces/chaine/loi';
import { faireLeGeste, GESTES, laDecoupe, sePeut } from '../../bras/sound/decoupe.svelte';
import { accorderAuMorceau, COUCHES_DU_FUT, laTonique } from '../../bras/sound/couches';
import { redireLeSample } from '../../bras/sound/mener';
import { ceQuIlEntend, niveauDeLEntree } from '../../bras/sound/entree';
import { atelier } from '../../etat/atelier.svelte';
import { brasEntree } from '../../etat/bras-entree.svelte';
import { futs } from '../../etat/futs.svelte';
import { ENTREE } from '../../textes/bras-entree';
import { SAMPLE } from '../../textes/bras-sample';
import { BOUCLE } from '../../textes/bureau-boucle';
import { SOUND as T } from '../../textes/bureau-sound';
import { attraperIci } from '../boucle/attraper.svelte';
import { entendreUnFut } from '../compo/entendre';
import { nomDuFut } from '../compo/kit';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { ouVa } from '../panneaux/reglage/groupe';
import { LARGEUR, poserLesLignes } from '../panneaux/reglage/ligne';
import { LARGE, MARGE } from '../panneaux/reglage/place';
import { H_NOM, leNom } from '../panneaux/son/panneau';
import {
  BLANC,
  bouton,
  CLAIR,
  coupe,
  couleurDuBras,
  ETEINT,
  largeurMot,
  lib,
  MOT,
  mot,
  mots,
  trait,
  type OptionsDeBouton,
} from '../traits';
import { bougePar, ceQuIlMene, HAUT, onLie, pointsQuiBougent, reglagesALier } from './bouge';
import { emplacementDe } from './etapes';
import { montre, son } from './etat.svelte';
import { fabrique, seFabrique, TYPES } from './faire.svelte';
import { lesGreffons } from './greffons';

/** D'un rang de réglages à l'autre, au plus : trois se serrent un peu ; une rangée de mots. */
const [RANG, MOTS] = [46, 26];
const ACTES = MOTS + 2;
const DEBUT = 12;

export function leCote(b: Boite): readonly Zone[] {
  const { etape, lesPages, lier } = son;
  const i = emplacementDe(etape) ?? (etape === 'synthe' ? SYNTHE : null);
  const zones: Zone[] = [];
  let y = b.y;
  const zone = (nom: string, h: number, dessiner: Zone['dessiner']): void => {
    zones.push({ nom: `sound, ${nom}`, x: b.x, y, l: b.l, h, dessiner });
    y += h;
  };
  if (i === null) zone('le nom', H_NOM, etape === 'boucle' ? leNomDeLaBoucle : leNom);
  if (etape === 'fut') zone('les fûts', MOTS, lesFuts);
  if (lesPages.length > 0) zone('les pages', MOTS, lesPagesDeLEtape);
  // Sous le fichier d'un bras : ce que le Lab sait en tirer.
  const faire = etape === 'osc' && son.page === 0 && lier === null && window.atelier.lab !== undefined && seFabrique(montre(), atelier.piste); // prettier-ignore
  // Sous un fichier coupé (CHOP) : ce qu'on fait de ses coupes, à côté de SLICE et CUT.
  const coupes = etape === 'osc' && son.page === 0 && lier === null && laDecoupe(montre(), atelier.piste) !== null;
  // Sa hauteur ne dépend que de l'étape et de son fichier : tourner un réglage ne déplace rien.
  const dessous =
    (etape === 'osc' && lesGreffons() !== null ? ACTES : 0) + (faire ? ACTES : 0) + (coupes ? ACTES : 0) + 8 + HAUT; // prettier-ignore
  const rang = Math.min(RANG, Math.floor((b.y + b.h - y - dessous) / son.rangs));
  zone('les réglages', son.rangs * rang + 4, (X) => lesReglages(X, rang));
  if (coupes) zone('les coupes', ACTES, lesCoupes);
  if (faire) zone('fabriquer', ACTES, lesFabriques);
  if (i !== null && lier === null) zone('l’effet', ACTES, (X, _, h) => lesActes(X, h, i));
  else if (etape === 'entree' && lier === null) zone('ce qu’il entend', ACTES + 52, lEntree);
  else if (etape === 'boucle') zone('attraper', 42, (X) => attraperIci(X, MARGE, 0, 124, 42));
  else if (etape === 'osc' && lesGreffons() !== null && lier === null) zone('un synthé', ACTES, unSynthe);
  y += 4;
  if (lier !== null) zone('relier', HAUT, (X, l) => onLie(X, l, lier));
  else if (etape === 'lfo') zone('ce qu’il mène', b.y + b.h - y, ceQuIlMene);
  else zone('bougé par', HAUT, bougePar);
  return zones;
}
function lesReglages(X: Contexte, rang: number): void {
  const g = son.groupe;
  const cases = g.lire(montre());
  if (son.lier !== null) return reglagesALier(X, cases, rang, son.lier);
  poserLesLignes(X, MARGE, 0, cases, g, { teinte: couleurDuBras(bureau.place), h: rang });
  // Le corps d'un fût : au bout de son dernier rang, l'accorder au morceau.
  if (son.etape === 'fut' && COUCHES_DU_FUT[son.page - 1] === 'corps') {
    const { rang: r, colonne, part } = ouVa(cases.length, g.cinq);
    const x = MARGE + colonne * LARGEUR * part;
    accorder(X, x, r * rang, MARGE + LARGE - x, rang);
  }
  pointsQuiBougent(X, cases, rang);
}
function leNomDeLaBoucle(X: Contexte, _: number, h: number): void {
  mot(X.E, 128, h / 2 - 5, BOUCLE.mesures(mesuresDeLaBoucle(atelier.projet, atelier.piste)), { n: BLANC, a: 'c' });
}
function lesPagesDeLEtape(X: Contexte, l: number, h: number): void {
  const { etape, lesPages, page } = son;
  mots(
    X,
    DEBUT,
    0,
    h,
    lesPages.map((nom, k) => [nom, () => son.aller(etape, k), { la: k === page, nom: `page ${k + 1}` }]),
    { ecart: Math.min(26, Math.max(20 + (4 - lesPages.length) * 3, 14)), teinte: couleurDuBras(bureau.place), n: MOT },
  );
  void l;
}
/** Les huit fûts : la grille de COMPO n'est pas là pour en choisir un. Toucher son nom le fait entendre. */
function lesFuts(X: Contexte, l: number, h: number): void {
  const w = (l - 2 * MARGE) / NOMBRES.futs;
  const teinte = couleurDuBras(bureau.place);
  const piste = montre().pistes[atelier.piste];
  for (let f = 0; f < NOMBRES.futs; f++) {
    const o: OptionsDeBouton = { nom: `fût ${FUTS[f]?.[0] ?? f}`, la: f === futs.choisi, teinte, z: 1.2, n: MOT };
    bouton(X, MARGE + f * w, 0, w, h, coupe(nomDuFut(piste, f), w - 5, 1.2), () => prendreLeFut(f), o);
  }
}
/** La taille de ses lettres : le mot et la note tiennent en deux places. */
const Z = 1.35;
/** TUNE TO KEY, et la note où il va ; souligné quand il y est, éteint pour un fût dont on ne sait pas la note. */
function accorder(X: Contexte, x: number, y: number, l: number, h: number): void {
  const tranche = atelier.piste;
  const a = accorderAuMorceau(montre(), tranche, futs.choisi);
  const faire = (): void => {
    const o = accorderAuMorceau(montre(), tranche, futs.choisi)?.operation ?? null;
    if (o === null) return;
    // On essaie un kit de la banque : y toucher, c'est le prendre.
    const essaye = son.groupe.avant?.(atelier.projet) ?? null;
    atelier.faire(essaye === null ? o : { op: 'ensemble', nom: 'accorder', operations: [essaye, o] });
    son.groupe.apres?.();
  };
  const la = a !== null && a.operation === null;
  const note = laTonique(montre());
  const [w, ecart] = [largeurMot(T.accorder, Z), 10];
  const debut = x + (l - w - ecart - largeurMot(note, Z)) / 2;
  const o: OptionsDeBouton = {
    nom: 'accorder au morceau',
    la,
    teinte: couleurDuBras(bureau.place),
    a: 'g',
    z: Z,
    marge: 5,
  };
  bouton(X, debut, y, l, h, T.accorder, a === null ? null : faire, o);
  mot(X.E, debut + w + ecart, y + h / 2 - 2.5 * Z, note, { n: a === null ? ETEINT : MOT, z: Z });
}
function prendreLeFut(f: number): void {
  const { croix } = bureau;
  futs.choisir(f);
  // Le même réglage, sur l'autre fût.
  if (croix !== null) bureau.croix = croix.replace(/@\d+$/, `@${f}`);
  if (atelier.essai === null) entendreUnFut(atelier.piste, f);
}
function lesActes(X: Contexte, h: number, i: number): void {
  const [p, { piste: tranche }] = [montre(), atelier];
  const siens = lesGreffons()?.actes?.(tranche, i) ?? [];
  const synthe = i === SYNTHE;
  mots(
    X,
    DEBUT,
    0,
    h,
    [
      ...siens.map((a) => [a.mot, a.faire, { la: a.la === true, ...(a.fort === true ? { n: BLANC } : {}) }] as const),
      ...(synthe
        ? []
        : ([[estAllume(p, tranche, i) ? T.eteindre : T.allumer, () => son.basculer(i), { nom: 'allumer' }]] as const)),
      [T.changer, () => son.choisir(synthe ? 'synthe' : 'remplacer'), { nom: 'changer' }],
      [T.oter, () => son.oter(i), { nom: 'ôter' }],
    ],
    siens.length > 0 ? { ecart: 11, z: 1.3 } : { ecart: 20 },
  );
}
/** SPLIT, JOIN, EVEN, HITS, SHUFFLE : les gestes de l'iPhone sur la tranche que SLICE montre. */
function lesCoupes(X: Contexte, _: number, h: number): void {
  const tranche = atelier.piste;
  mots(
    X,
    DEBUT,
    0,
    h,
    GESTES.map((g) => {
      const faire = (): void => {
        faireLeGeste(tranche, g);
        redireLeSample(tranche);
      };
      return [SAMPLE.gestes[g], sePeut(montre(), tranche, g) ? faire : null, { nom: `geste ${g}` }] as const;
    }),
    { ecart: 20 },
  );
}
function lesFabriques(X: Contexte, _: number, h: number): void {
  const { enRoute } = fabrique;
  mot(X.E, DEBUT, h / 2 - 5, T.faire.mot, { n: MOT });
  if (enRoute !== null) {
    mot(X.E, DEBUT + 52, h / 2 - 5, `${T.faire.enRoute} ${T.faire.types[enRoute]}`, { n: BLANC });
    return;
  }
  mots(
    X,
    DEBUT + 52,
    0,
    h,
    TYPES.map((t) => [T.faire.types[t], () => void fabrique.faire(t), { nom: `faire ${t}` }]),
    { ecart: 20 },
  );
}
/** Ce qu'entend un bras branché : l'état, d'où ça vient et de combien ça tarde, son niveau ; puis ce qu'on en fait. */
function lEntree(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { mot: dit, suite, allumer } = ceQuIlEntend();
  const fin = l - DEBUT;
  mot(E, DEBUT, 8, dit, { n: BLANC });
  lib(E, DEBUT, 24, coupe(suite, fin - DEBUT, 1.4), { n: CLAIR, z: 1.4 });
  trait(E, [[DEBUT, 40], [fin, 40]], ETEINT, { gras: 0.6 }); // prettier-ignore
  const part = niveauDeLEntree();
  if (part > 0) trait(E, [[DEBUT, 40], [DEBUT + (fin - DEBUT) * part, 40]], BLANC, { teinte: couleurDuBras(bureau.place) }); // prettier-ignore
  const t = atelier.piste;
  mots(X, DEBUT, h - MOTS, MOTS, [
    ...(allumer
      ? ([[ENTREE.allumer, () => void brasEntree.allumer(), { nom: 'allumer l’entrée', n: BLANC }]] as const)
      : []),
    [ENTREE.oter, () => brasEntree.debrancher(t), { nom: 'ôter l’entrée' }],
  ]);
}
function unSynthe(X: Contexte, _: number, h: number): void {
  const t = atelier.piste;
  mots(X, DEBUT, 0, h, [
    [T.unSynthe, () => son.choisir('synthe'), { nom: 'un synthé' }],
    [ENTREE.utiliser, () => void brasEntree.brancher(t), { nom: 'jouer l’entrée' }],
  ]);
}
