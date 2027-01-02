// Ce que dit le clic droit d'une cible. Dans l'ordre :
//
//   1. son « menu » à elle (Actes.menu, ../souris.ts), si elle en a un : il dit tout, rien ne s'y ajoute ;
//   2. ce que faisait son bouton droit : toujours la première ligne ;
//   3. ce qu'on sait faire d'un bras, d'une scène, d'une grille, d'un réglage (plus bas) ;
//   4. son clic, son double clic, ce qu'elle joue, sous les mots de textes/compose-aide.ts.
//
// Une pièce qui écrit son « menu » l'emporte donc d'office sur ce qui est ici, et sa part d'ici peut s'en aller.
import { NOMBRES } from '../../../gen/registre';
import { couper, estSeule, isoler, sEntend } from '../../bras/gestes';
import { DOIGTS } from '../../bras/live/loi';
import { surface } from '../../bras/live/tenus.svelte';
import {
  copier as copierLaScene,
  oter as oterLaScene,
  plein,
  sOte as laSceneSOte,
} from '../../bras/scenes/ecrire.svelte';
import { lancer } from '../../bras/scenes/jeu.svelte';
import { nouveauGeste } from '../../composants/gestes';
import { annulation } from '../../etabli/defaire';
import { atelier } from '../../etat/atelier.svelte';
import { deplacerLaScene, nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { LIVE as DOIGT } from '../../textes/bras-live';
import { MENU as M, type Dit } from '../../textes/compose-aide';
import { COMMANDES, LIEUX_CLASSIQUES_DU_MENU, LIEUX_DU_MENU, type LieuxDuMenu } from '../../textes/menus';
import { coller, copier, couper as couperLesNotes, doubler, effacer, seColle, toutPrendre } from '../compo/actes';
import { ecriture } from '../compo/etat.svelte';
import { ecran } from '../ecran.svelte';
import { bureau } from '../etat.svelte';
import { enMots } from '../feuilles/reglages/raccourcis';
import { copierLeBras, oterLeBras, seCopie, sOte } from '../gestes';
import { nommer as nommerLaScene } from '../live/scenes';
import type { Cible, Geste, LigneDeMenu } from '../souris';
import { nommerLeBras } from '../gestes';
import { leDit } from './ici';
import { lIdDe } from './loi';

/** M et S gardent leur bouton droit tel quel, quand ils en ont un, sans menu : le M d'un bras l'écoute seul, celui de MIX les rend tous. */
const DIRECT = /^(couper|seul) (?!fût )/;
export const estDirect = (q: Cible): boolean => q.droit !== undefined && q.menu === undefined && DIRECT.test(q.nom);

const ligne = (mot: string, faire: () => void, touche?: string): LigneDeMenu => ({
  mot,
  faire,
  ...(touche === undefined ? {} : { touche }),
});
/** La même, redessinée depuis : ce qu'elle sait faire a pu changer. */
const laMeme = (nom: string): Cible | undefined => ecran.cibles.findLast((q) => q.nom === nom);

// --- Un bras, une scène, une grille ------------------------------------------------------------------------------------

/** « nommer » : la ligne où l'on écrit son nom est à l'écran. */
function dUnBras(tranche: number, nommer: boolean): readonly LigneDeMenu[] {
  const choisir = (puis: () => void) => () => {
    bureau.choisir(tranche);
    puis();
  };
  return [
    ligne(estSeule(tranche) ? M.toutEcouter : M.ecouter, () => isoler(tranche)),
    ligne(sEntend(tranche) ? M.couper : M.rendre, () => couper(tranche)),
    ...(nommer ? [ligne(M.renommer, choisir(nommerLeBras))] : []),
    ligne(
      M.type,
      choisir(() => bureau.feuille === 'type' || bureau.ouvrir('type')),
    ),
    ...(seCopie(tranche) ? [ligne(M.copier, () => copierLeBras(tranche))] : []),
    ...(sOte(tranche) ? [ligne(M.oter, () => oterLeBras(tranche))] : []),
  ];
}
function dUneScene(k: number): readonly LigneDeMenu[] {
  /** À l'arrêt, le morceau repartira de celle qu'on vient de bouger, là où elle est. */
  const bouger = (vers: number) => () => {
    deplacerLaScene(k, vers);
    atelier.partirDe(vers);
  };
  return [
    ligne(M.lancer, () => lancer(k)),
    ligne(M.renommer, () => nommerLaScene(k)),
    ...(plein() ? [] : [ligne(M.copier, () => copierLaScene(k))]),
    ...(k > 0 ? [ligne(M.monter, bouger(k - 1))] : []),
    ...(k < nombreDeScenes() - 1 ? [ligne(M.descendre, bouger(k + 1))] : []),
    ...(laSceneSOte() ? [ligne(M.oter, () => oterLaScene(k))] : []),
  ];
}
function desNotes(): readonly LigneDeMenu[] {
  const prises = ecriture.sel.length > 0;
  return [
    ...(prises
      ? [
          ligne(M.copierLesNotes, copier, M.touches.copier),
          ligne(M.couperLesNotes, couperLesNotes, M.touches.couper),
          ligne(M.doubler, doubler, M.touches.doubler),
          ligne(M.effacer, effacer, M.touches.effacer),
        ]
      : []),
    ...(seColle() ? [ligne(M.coller, coller, M.touches.coller)] : []),
    ...(ecriture.notes.length > 0 ? [ligne(M.toutPrendre, toutPrendre, M.touches.toutPrendre)] : []),
  ];
}
function voisin(sens: 1 | -1): void {
  const { places } = atelier;
  const t = places[(Math.max(places.indexOf(atelier.piste), 0) + sens + places.length) % places.length];
  if (t !== undefined) bureau.choisir(t);
}

/** D'après le nom ; null : rien à en dire de plus. */
function siennes(q: Cible): readonly LigneDeMenu[] | null {
  const n = Number(/ (\d+)$/.exec(q.nom)?.[1] ?? 0) - 1;
  const tranche = atelier.places[n];
  if (/^ligne \d+$/.test(q.nom) && tranche !== undefined) return dUnBras(tranche, true);
  if (/^choisir \d+$/.test(q.nom) && tranche !== undefined) return dUnBras(tranche, false);
  if (/^scène \d+$/.test(q.nom) && n < NOMBRES.scenes) return dUneScene(n);
  // À l'arrêt, son clic écrit, comme la première ligne.
  if (/^case \d+\.\d+$/.test(q.nom) && bureau.lieu === 'live')
    return atelier.joue ? [ligne(M.lancerCeBras, () => q.faire?.(gesteNeuf(q)))] : [];
  switch (q.nom) {
    case 'grille':
    case 'forces':
      return desNotes();
    case 'return point':
      // Sans point, son clic est déjà la première ligne : il le pose.
      return atelier.point === null ? [] : [ligne(M.revenirAuPoint, () => atelier.revenirAuPoint())];
    case 'surface':
      return DOIGTS.map((g) => ligne(DOIGT.doigt[g][0], () => surface.choisir(g)));
    case 'elle':
      return [ligne(M.brasSuivant, () => voisin(1)), ligne(M.brasAvant, () => voisin(-1))];
  }
  // MIX : ce que M et S font de cette colonne.
  const colonne = /^(?:tranche|volume) (.+)$/.exec(q.nom)?.[1];
  if (colonne === undefined) return null;
  return [
    ['couper', M.couperOuRendre],
    ['seul', M.ecouterOuTout],
  ].flatMap(([quoi, mot]) => {
    const la = laMeme(`${quoi} ${colonne}`);
    return la?.faire === undefined || mot === undefined ? [] : [ligne(mot, () => la.faire?.(gesteNeuf(la)))];
  });
}

// --- Un réglage --------------------------------------------------------------------------------------------------------

/** Son dessin règle celui qu'on a choisi. */
const leDessine = (): Cible | undefined => (bureau.croix === null ? undefined : laMeme(`réglage ${bureau.croix}`));
/** Sur son mot, en haut de sa ligne, où que soit la souris : sur son nombre, un clic et un double clic ouvrent le champ. */
const surSonMot = (q: Cible, g: Geste): Geste => ({
  ...g,
  ...(q.vers?.(q.x + q.l / 2, q.y + 0.5) ?? {}),
  numero: nouveauGeste(),
});
/** Un nombre qui ne se tape pas : un bouton de plug-in, ce que la banque change du son. */
const SANS_CHAMP = /^emplacement\.p\d|^plugin\.bouton|^(VARY|BLEND)$/;
function dUnReglage(q: Cible, g: Geste): readonly LigneDeMenu[] {
  const { nom, double } = q;
  const id = nom.slice('réglage '.length);
  const choisir = (): Cible | undefined => {
    if (bureau.croix !== id) laMeme(nom)?.faire?.(surSonMot(q, gesteNeuf(q)));
    // Choisi, il sait se taper : sa ligne se redessine d'abord.
    ecran.montrer();
    return laMeme(nom);
  };
  const choix = double === undefined && q.faire !== undefined;
  return [
    ...(double === undefined ? [] : [ligne(M.remettre, () => double(surSonMot(q, g)), M.touches.deux)]),
    ...(double === undefined || SANS_CHAMP.test(id) ? [] : [ligne(M.taper, () => choisir()?.taper?.(), M.entree)]),
    ...(choix ? [ligne(M.suivant, () => choisir()?.faire?.(gesteNeuf(q)))] : []),
  ];
}

// --- Le reste ------------------------------------------------------------------------------------------------------------

const gesteNeuf = (q: Cible): Geste => ({
  ...(q.vers?.(q.x + q.l / 2, q.y + q.h / 2) ?? { x: 0, y: 0 }),
  ...{ maj: false, alt: false, cmd: false, numero: nouveauGeste(), dx: 0, dy: 0, sens: null },
});
/** Une note brève ; une mesure entière de ce qui se tient. */
const BREVE = 250;
const mesure = (): number =>
  (4 * 60_000) / Math.max(atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.tempo' }), 40);
const SE_TIENT = /^tenir |^comparer$/;
/** Ce qu'on joue d'ici, à lâcher si la souris reprend la main. */
let joue: (() => void) | null = null;
export function lacherCeQuiJoue(): void {
  const rendre = joue;
  joue = null;
  rendre?.();
}
function jouer(q: Cible): void {
  lacherCeQuiJoue();
  const rendre = laMeme(q.nom)?.tenir?.(100);
  if (rendre === undefined) return;
  const fin = setTimeout(() => lacherCeQuiJoue(), SE_TIENT.test(q.nom) ? mesure() : BREVE);
  joue = () => {
    clearTimeout(fin);
    rendre();
  };
}
function laTouche(d: Dit | null): string | undefined {
  if (d?.commande === undefined) return d?.touche;
  const lieux: LieuxDuMenu = bureau.classique ? LIEUX_CLASSIQUES_DU_MENU : LIEUX_DU_MENU;
  const r = lieux[d.commande]?.raccourci ?? COMMANDES[d.commande].raccourci;
  return r === null ? undefined : enMots(r);
}

/** « g » : le clic, tel que la cible veut le recevoir. */
export function lignesDe(q: Cible, g: Geste): readonly LigneDeMenu[] {
  const aElle = q.menu?.(g) ?? [];
  if (aElle.length > 0) return aElle;
  if (q.nom === 'le dessin du réglage') {
    const r = leDessine();
    if (r !== undefined) return lignesDe(r, gesteNeuf(r));
  }
  const d = leDit(q.nom);
  const { droit, faire, double, tenir, molette } = q;
  const neuf = (): Geste => ({ ...g, numero: nouveauGeste() });
  const dabord = droit === undefined ? [] : [ligne(d?.droit ?? M.faire, () => droit(neuf()))];
  const deplus = lIdDe(q.nom) === null ? siennes(q) : dUnReglage(q, g);
  const l = [
    ...dabord,
    // Ce que « siennes » a dit d'un bras ou d'une scène contient déjà son clic et son double clic.
    ...(deplus !== null && !/^(tranche|volume) /.test(q.nom)
      ? deplus
      : [
          ...(faire === undefined || tenir !== undefined || (d?.clic === undefined && (droit ?? double) !== undefined)
            ? []
            : [ligne(d?.clic ?? M.faire, () => faire(neuf()), laTouche(d))]),
          ...(double === undefined ? [] : [ligne(d?.double ?? M.remettre, () => double(neuf()), M.touches.deux)]),
          ...(tenir === undefined ? [] : [ligne(SE_TIENT.test(q.nom) ? M.tenir : M.jouer, () => jouer(q))]),
          ...(deplus ?? []),
        ]),
  ];
  if (l.length > 0) return l;
  if (typeof molette === 'function')
    return [ligne(M.versLeHaut, () => molette(4, neuf())), ligne(M.versLeBas, () => molette(-4, neuf()))];
  // Rien à y faire d'un clic : elle se tire ou se dessine. Ce qu'on vient d'y faire se défait.
  return [
    ligne(M.annuler, () => annulation.defaire(), enMots(COMMANDES.annuler.raccourci)),
    ligne(M.refaire, () => annulation.refaire(), enMots(COMMANDES.refaire.raccourci)),
  ];
}
