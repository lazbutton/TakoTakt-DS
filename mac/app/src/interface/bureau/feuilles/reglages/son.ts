// SOUND : par où sort le son, par où il entre (REC SAMPLE), sa fréquence, son bloc, et ce qu'il en est en ce moment. Le choix se garde et se redit au
// moteur par feuilles/reglages/sortie.svelte.ts, le même que dans la fenêtre d'avant.
import { entree } from '../../../etat/entree.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { BLOCS, presente } from '../../../feuilles/reglages/ecriture';
import { sortie } from '../../../feuilles/reglages/sortie.svelte';
import { REGLAGES_DU_BUREAU } from '../../../textes/bureau-reglages';
import type { Contexte } from '../../page';
import { BLANC, court, lib, MOT } from '../../traits';
import { CHOIX, HAUT, uneLigne, type UnChoix } from './pieces';

const T = REGLAGES_DU_BUREAU.son;
const ENTRE = 14;

export function son(X: Contexte, l: number): void {
  const { sorties, charge, voix, fils } = magasin;
  if (sorties === null) return void lib(X.E, 0, 8, REGLAGES_DU_BUREAU.sansMoteur, { z: 1.7, n: MOT });
  const { choix } = sortie;
  const { liste } = sorties;
  const absente = !presente(choix, liste);
  const net = (nom: string): string => court(nom, 40);

  const cartes: UnChoix[] = [
    [T.duMac, () => sortie.choisir({ ...choix, id: '', nom: '', frequence: 0 }), { la: choix.id === '', nom: 'sortie du Mac' }],
    ...liste.map((s, i): UnChoix => [
      net(s.nom),
      // Une fréquence que cette carte n'a pas ne la suit pas.
      () => sortie.choisir({ ...choix, id: s.id, nom: s.nom, frequence: s.frequences.includes(choix.frequence) ? choix.frequence : 0 }),
      { la: choix.id === s.id, nom: `sortie ${i + 1}` },
    ]),
    ...(absente ? [[T.debranchee(net(choix.nom)), null, { la: true }] as const] : []),
  ]; // prettier-ignore
  let y = uneLigne(X, 0, l, T.sortie, cartes) + ENTRE;

  const { choix: entrees, choisie } = entree;
  y = uneLigne(X, y, l, T.entree, [
    [T.duMac, () => void entree.choisir(''), { la: choisie === '', nom: 'entrée du Mac' }],
    ...entrees.map((e, i): UnChoix => [net(e.nom), () => void entree.choisir(e.id), { la: choisie === e.id, nom: `entrée ${i + 1}` }]),
    ...(choisie === '' || entrees.some((e) => e.id === choisie) ? [] : [[T.partie, null, { la: true }] as const]),
  ]) + ENTRE; // prettier-ignore

  // Celles de la carte qui joue.
  const jouee = liste.find((s) => s.id === sorties.id);
  const frequences = [0, ...(jouee?.frequences ?? [])];
  y = uneLigne(X, y, l, T.frequence, frequences.map((f) => [f === 0 ? T.auto : T.khz(f), () => sortie.choisir({ ...choix, frequence: f }), { la: choix.frequence === f, nom: `fréquence ${f}` }])) + ENTRE; // prettier-ignore
  y = uneLigne(X, y, l, T.bloc, BLOCS.map((b) => [b === 0 ? T.auto : String(b), () => sortie.choisir({ ...choix, bloc: b }), { la: choix.bloc === b, nom: `bloc ${b}` }])) + ENTRE + 10; // prettier-ignore

  const dire = (nom: string, dit: string, blanc = false): void => {
    lib(X.E, 0, y, nom, { z: 1.7, n: MOT });
    lib(X.E, CHOIX, y, dit, { z: 1.7, n: blanc ? BLANC : MOT });
    y += HAUT * 0.8;
  };
  if (sortie.refusee) dire(T.maintenant, T.refusee, true);
  else if (jouee !== undefined) {
    dire(T.maintenant, `${net(jouee.nom)} · ${T.khz(sorties.frequence)} · ${T.echantillons(sorties.bloc)}`);
    if (sorties.frequence > 0) dire(T.latence, T.ms(sorties.bloc, sorties.frequence));
  }
  if (charge !== null) dire(T.charge, T.calcul(Math.round(charge.part * 100), voix?.total ?? 0));
  if ((charge?.decrochages ?? 0) > 0) dire('', T.coupures(charge?.decrochages ?? 0), true);
  if (fils !== null) {
    dire('', T.fils(fils.hors_groupe, fils.fils), true);
    dire('', T.filsAide);
  }
}
