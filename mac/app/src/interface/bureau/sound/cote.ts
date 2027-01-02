// À droite de SOUND, et sous la chaîne dans COMPOSE, de haut en bas : le nom du son, les pages de l'étape (les fûts d'un kit), ses réglages, ce qu'on fait
// d'un effet. Les réglages, leur dessin et la souris sont ceux de ../panneaux/reglage/.
import { FUTS, NOMBRES } from '../../../gen/registre';
import { aUnKit, joueLEntree, mesuresDeLaBoucle, SYNTHE } from '../../../modele';
import { estAllume } from '../../etabli/pieces/chaine/loi';
import { faireLeGeste, GESTES, sePeut } from '../../bras/sound/decoupe.svelte';
import { accorderAuMorceau, COUCHES_DU_FUT, laTonique } from '../../bras/sound/couches';
import { brancher, lesSorties, ouJoue } from '../../bras/sound/machine';
import { redireLeSample } from '../../bras/sound/mener';
import { ceQuIlEntend, niveauDeLEntree } from '../../bras/sound/entree';
import { atelier } from '../../etat/atelier.svelte';
import { brasEntree } from '../../etat/bras-entree.svelte';
import { futs } from '../../etat/futs.svelte';
import { ENTREE } from '../../textes/bras-entree';
import { SAMPLE } from '../../textes/bras-sample';
import { BOUCLE } from '../../textes/bureau-boucle';
import { SOUND as T } from '../../textes/bureau-sound';
import { MACHINE } from '../../textes/machine';
import { attraperEtChoisir } from '../boucle/attraper.svelte';
import { entendreUnFut } from '../compo/entendre';
import { nomDuFut } from '../compo/kit';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { ouVa } from '../panneaux/reglage/groupe';
import { HAUTEUR, LARGEUR, poserLesLignes } from '../panneaux/reglage/ligne';
import { LARGE, MARGE } from '../panneaux/reglage/place';
import { H_NOM, leNom } from '../panneaux/son/panneau';
import {
  BLANC,
  bouton,
  CLAIR,
  coupe,
  ETEINT,
  largeurMot,
  lib,
  MOT,
  mot,
  mots,
  trait,
  type OptionsDeBouton,
} from '../traits';
import { bougePar, ceQuIlMene, HAUT, onLie, reglagesALier } from './bouge';
import { emplacementDe, nomDuBus, type Etape } from './etapes';
import { montre, son } from './etat.svelte';
import { fabrique, TYPES } from './faire.svelte';
import { lesGreffons } from './greffons';

/** D'un rang de réglages à l'autre, au plus : trois se serrent un peu ; une rangée de mots. */
const [RANG, MOTS] = [46, 26];
const ACTES = MOTS + 2;
const DEBUT = 12;
const AIR = 4;

/** « surPlace » : dans COMPOSE, le nom du son est au-dessus de ses molettes, pas ici. */
export function leCote(b: Boite, surPlace = false): readonly Zone[] {
  const { etape, lesPages, lier } = son;
  const i = emplacementDe(etape) ?? (etape === 'synthe' ? SYNTHE : null);
  const zones: Zone[] = [];
  let y = b.y;
  const zone = (nom: string, h: number, dessiner: Zone['dessiner']): void => {
    zones.push({ nom: `sound, ${nom}`, x: b.x, y, l: b.l, h, dessiner });
    y += h;
  };
  if (!surPlace && son.bus !== null) zone('le bus', H_NOM, leNomDuBus);
  else if (!surPlace && i === null)
    zone('le nom', H_NOM, etape === 'machine' ? leNomDeLaMachine : etape === 'boucle' ? leNomDeLaBoucle : leNom);
  if (etape === 'machine') zone('la sortie', MOTS, laSortie);
  if (etape === 'fut') zone('les fûts', MOTS, lesFuts);
  if (lesPages.length > 0) zone('les pages', MOTS, lesPagesDeLEtape);
  // Sous le fichier d'un bras : ce que le Lab sait en tirer.
  const faire = etape === 'osc' && son.page === 0 && lier === null && window.atelier.lab !== undefined && son.seFabrique; // prettier-ignore
  // Sous un fichier coupé (CHOP) : ce qu'on fait de ses coupes, à côté de SLICE et CUT.
  const coupes = etape === 'osc' && son.page === 0 && lier === null && son.seCoupe;
  // Sa hauteur ne dépend que de l'étape et de son fichier : tourner un réglage ne déplace rien.
  const dessous =
    (sesVoix(etape) || etape === 'machine' ? ACTES : 0) + (faire ? ACTES : 0) + (coupes ? ACTES : 0) + (etape === 'machine' ? 0 : HAUT); // prettier-ignore
  const reste = b.y + b.h - y - dessous;
  // L'air d'après eux, et celui d'avant le dernier : ils cèdent avant qu'un réglage n'ait plus sa hauteur.
  const serre = Math.min(HAUTEUR, Math.floor(reste / son.rangs));
  const rang = Math.min(RANG, Math.max(Math.floor((reste - 2 * AIR) / son.rangs), serre));
  const air = Math.min(AIR, Math.max((reste - son.rangs * rang) / 2, 0));
  zone('les réglages', son.rangs * rang + air, (X) => lesReglages(X, rang));
  if (coupes) zone('les coupes', ACTES, lesCoupes);
  if (faire) zone('fabriquer', ACTES, lesFabriques);
  if (i !== null && lier === null) zone('l’effet', ACTES, (X, _, h) => lesActes(X, h, i));
  else if (etape === 'boucle') zone('attraper', 42, lAttraper);
  else if (etape === 'machine' && lier === null) zone('jouer ici', ACTES, jouerIci);
  else if (etape === 'entree' && lier === null) zone('ce qu’il entend', ACTES + 52, lEntree);
  else if (sesVoix(etape) && lier === null) zone('un synthé', ACTES, unSynthe);
  y += air;
  if (lier !== null) zone('relier', HAUT, (X, l) => onLie(X, l, lier));
  else if (etape === 'lfo') zone('ce qu’il mène', b.y + b.h - y, ceQuIlMene);
  // Rien d'ici ne mène une molette jusqu'à la machine, ni un LFO ni une enveloppe ; un retour et ALL n'en ont pas.
  else if (etape !== 'machine' && son.bus === null) zone('bougé par', HAUT, bougePar);
  return zones;
}
function lesReglages(X: Contexte, rang: number): void {
  const g = son.groupe;
  const cases = g.lire(montre());
  if (son.lier !== null) return reglagesALier(X, cases, rang, son.lier);
  poserLesLignes(X, MARGE, 0, cases, g, { teinte: son.teinte, h: rang });
  // Le corps d'un fût : au bout de son dernier rang, l'accorder au morceau.
  if (son.etape === 'fut' && COUCHES_DU_FUT[son.page - 1] === 'corps') {
    const { rang: r, colonne, part } = ouVa(cases.length, g.cinq);
    const x = MARGE + colonne * LARGEUR * part;
    accorder(X, x, r * rang, MARGE + LARGE - x, rang);
  }
}
function lAttraper(X: Contexte, l: number, h: number): void {
  attraperEtChoisir(X, MARGE, l - 2 * MARGE, h);
}
function leNomDeLaBoucle(X: Contexte, _: number, h: number): void {
  mot(X.E, 128, h / 2 - 5, BOUCLE.mesures(mesuresDeLaBoucle(atelier.projet, son.tranche)), { n: BLANC, a: 'c' });
}
/** ECHO, REVERB ou ALL, et le chemin du retour. */
export function leNomDuBus(X: Contexte, l: number, h: number): void {
  mot(X.E, DEBUT, h / 2 - 5, nomDuBus(son.tranche), { n: BLANC });
  bouton(X, l - 110, 0, 102, h, T.retourAMix, () => bureau.aller('mix'), { a: 'd', n: MOT });
}
function lesPagesDeLEtape(X: Contexte, l: number, h: number): void {
  const { etape, lesPages, page } = son;
  mots(
    X,
    DEBUT,
    0,
    h,
    lesPages.map((nom, k) => [nom, () => son.aller(etape, k), { la: k === page, nom: `page ${k + 1}` }]),
    { ecart: Math.min(26, Math.max(20 + (4 - lesPages.length) * 3, 14)), teinte: son.teinte, n: MOT },
  );
  void l;
}
/** Les huit fûts : la grille de COMPO n'est pas là pour en choisir un. Toucher son nom le fait entendre. */
function lesFuts(X: Contexte, l: number, h: number): void {
  const w = (l - 2 * MARGE) / NOMBRES.futs;
  const teinte = son.teinte;
  const piste = montre().pistes[son.tranche];
  for (let f = 0; f < NOMBRES.futs; f++) {
    const o: OptionsDeBouton = { nom: `fût ${FUTS[f]?.[0] ?? f}`, la: f === futs.choisi, teinte, z: 1.2, n: MOT };
    bouton(X, MARGE + f * w, 0, w, h, coupe(nomDuFut(piste, f), w - 5, 1.2), () => prendreLeFut(f), o);
  }
}
/** La taille de ses lettres : le mot et la note tiennent en deux places. */
const Z = 1.35;
/** TUNE TO KEY, et la note où il va ; souligné quand il y est, éteint pour un fût dont on ne sait pas la note. */
function accorder(X: Contexte, x: number, y: number, l: number, h: number): void {
  const tranche = son.tranche;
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
    teinte: son.teinte,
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
  if (atelier.essai === null) entendreUnFut(son.tranche, f);
}
function lesActes(X: Contexte, h: number, i: number): void {
  const [p, { tranche }] = [montre(), son];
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
  const tranche = son.tranche;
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
  if (part > 0) trait(E, [[DEBUT, 40], [DEBUT + (fin - DEBUT) * part, 40]], BLANC, { teinte: son.teinte }); // prettier-ignore
  const t = atelier.piste;
  mots(X, DEBUT, h - MOTS, MOTS, [
    ...(allumer
      ? ([[ENTREE.allumer, () => void brasEntree.allumer(), { nom: 'allumer l’entrée', n: BLANC }]] as const)
      : []),
    [ENTREE.oter, () => brasEntree.debrancher(t), { nom: 'ôter l’entrée' }],
  ]);
}
/** Son son viendra de l'entrée : ses voix se taisent, ou la machine qu'il joue s'entend dans ses effets. */
const lEntreeIci = [
  ENTREE.utiliser,
  (): void => void brasEntree.brancher(atelier.piste),
  { nom: 'jouer l’entrée' },
] as const;
/** Là où naît le son d'un bras : ce qui peut jouer à sa place se choisit dessous. */
const sesVoix = (e: Etape): boolean => e === 'osc' || e === 'kit';
function unSynthe(X: Contexte, _: number, h: number): void {
  const osc = son.etape === 'osc';
  const machine = (): void => {
    brancher(atelier.piste, true);
    son.aller('machine');
  };
  // Sous les oscillateurs, ce qui peut sonner à leur place : trois noms, sur une seule rangée. Une de plus serrerait les
  // réglages dans une petite fenêtre.
  mots(
    X,
    DEBUT,
    0,
    h,
    [
      ...(osc && lesGreffons() !== null
        ? ([[T.unSynthe, () => son.choisir('synthe'), { nom: 'un synthé' }]] as const)
        : []),
      [lettres(osc ? MACHINE.mot : MACHINE.brancher), machine, { nom: 'une machine' }] as const,
      ...(osc ? ([[ENTREE.etape, lEntreeIci[1], lEntreeIci[2]]] as const) : []),
    ],
    { ecart: 24, z: osc ? 1.6 : 2 },
  );
}

// --- Un bras qui joue une machine -----------------------------------------------------------------------

const lettres = (s: string): string => s.toUpperCase();
function leNomDeLaMachine(X: Contexte, _: number, h: number): void {
  mot(X.E, 128, h / 2 - 5, lettres(ouJoue(montre(), atelier.piste)), { n: BLANC, a: 'c' });
}
/** Les sorties MIDI, en numéros : ceux de la page de l'horloge. */
function laSortie(X: Contexte, _: number, h: number): void {
  const l = lesSorties(atelier.piste);
  if (l.length === 0) return void mot(X.E, DEBUT, h / 2 - 4, lettres(MACHINE.brancherLa), { n: MOT, z: 1.5 });
  mots(
    X,
    DEBUT,
    0,
    h,
    l.slice(0, 6).map((s, k) => [lettres(s.mot), s.choisir, { la: s.la, nom: `sortie ${k + 1}` }] as const),
    { ecart: 16, z: l.length > 4 ? 1.3 : 1.6, teinte: son.teinte, n: MOT },
  );
}
function jouerIci(X: Contexte, _: number, h: number): void {
  const p = montre();
  const sourd = !aUnKit(p, atelier.piste) && !joueLEntree(p, atelier.piste);
  mots(
    X,
    DEBUT,
    0,
    h,
    [
      [lettres(MACHINE.ici), () => brancher(atelier.piste, false), { nom: 'jouer ici' }] as const,
      ...(sourd ? [lEntreeIci] : []),
    ],
    { ecart: 20 },
  );
}
