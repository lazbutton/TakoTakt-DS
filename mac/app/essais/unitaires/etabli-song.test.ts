// SONG sur l'établi (S442), sans fenêtre : ce que dit une pochette, l'ordre de l'étagère et ses quinze disques, celui
// qu'on touche, une lettre posée dans un nom, le tempo qu'on tape ; l'ordre est celui du dessin, disque par disque.
import { describe, expect, it } from 'vitest';

import {
  debutDeLEtagere,
  direLesquels,
  disqueSous,
  enPetit,
  enPlume,
  INCONNUE,
  nomDuDisque,
  placeSous,
  pochetteDe,
  poserUnSigne,
  prendLaConsole,
  ranger,
  taper,
  TIENT,
  type Disque,
  type Pochette,
} from '../../src/interface/etabli/sections/song/lois';
import { appliquer } from '../../src/modele';
import { laDemoReprise, regle } from '../app/parcours';
import { morceauDesFuts } from './futs-morceau';

const disque = (nom: string, tempo: number, minutes = 4): Pochette => ({ nom, tempo, ton: 'C MIN', minutes });
const LISTE = [disque('SODIUM', 132), disque('HANGAR', 165), disque('OCTOPUS', 132), disque('2412', 172)];

describe('l’étagère', () => {
  it('une pochette dit le tempo, la tonalité et la durée du morceau', () => {
    // Six scènes de 8, 8, 16, 8, 16 et 8 mesures, à 170 : 256 temps, une minute et demie.
    const p = pochetteDe(morceauDesFuts());
    expect(p.tempo).toBe(170);
    expect(p.minutes).toBe(2);
    expect(p.ton).toMatch(/^[A-G]#? [A-Z]{3}$/);
    expect(nomDuDisque('Été à Orléans, la nuit (final)').length).toBeLessThanOrEqual(17);
    expect(nomDuDisque('夜')).toBe('-');
  });
  it('deux morceaux du même nom, un dans chaque dossier : on voit lequel est lequel', () => {
    const mis = (nom: string, partage: boolean): Disque => ({ ...INCONNUE, nom: nomDuDisque(nom), chemin: nom, partage }); // prettier-ignore
    const noms = (...liste: Disque[]): string[] => direLesquels(liste).map((d) => d.nom);
    expect(noms(mis('Low tide', false), mis('Low Tide', true), mis('Kelp', true))).toEqual(['HERE/LOW TIDE', 'SHARED/LOW TIDE', 'KELP']); // prettier-ignore
    // Du même côté, un numéro les distingue déjà ; et un long nom ne pousse pas le lieu dehors.
    expect(noms(mis('Kelp', true), mis('Kelp 2', true))).toEqual(['KELP', 'KELP 2']);
    const longs = noms(mis('The very long night', false), mis('The very long night', true));
    expect([longs[0]?.startsWith('HERE/THE'), longs[1]?.startsWith('SHARED/THE')]).toEqual([true, true]);
    expect(longs.every((n) => n.length <= 17)).toBe(true);
  });

  it('les trois ordres ; deux morceaux au même tempo ne s’échangent pas', () => {
    const noms = (tri: number): string[] => ranger(LISTE, tri).map((d) => d.nom);
    expect(noms(0)).toEqual(['SODIUM', 'HANGAR', 'OCTOPUS', '2412']);
    expect(noms(1)).toEqual(['2412', 'HANGAR', 'OCTOPUS', 'SODIUM']);
    expect(noms(2)).toEqual(['SODIUM', 'OCTOPUS', 'HANGAR', '2412']);
    // Le dessin range encore ce qu'on lui donne : rangé une seconde fois avec sa loi, rien ne bouge.
    const duDessin = [...ranger(LISTE, 2)].sort((a, b) => a.tempo - b.tempo);
    expect(duDessin).toEqual(ranger(LISTE, 2));
  });

  it('quinze à la fois, le choisi toujours dedans', () => {
    for (const combien of [1, 15, 16, 40])
      for (let i = 0; i < combien; i++) {
        const de = debutDeLEtagere(i, combien);
        expect(de).toBeGreaterThanOrEqual(0);
        expect(i - de).toBeGreaterThanOrEqual(0);
        expect(i - de).toBeLessThan(TIENT);
        expect(de + Math.min(combien, TIENT)).toBeLessThanOrEqual(combien);
      }
  });

  it('toucher une tranche, à droite de la pochette, l’amène ; ailleurs, la molette garde la main', () => {
    const l = Array.from({ length: 15 }, (_, i) => disque(`N${i}`, 120));
    // Quatre points par tranche : les quatorze de droite commencent à 72.
    expect(disqueSous(l, 0, 127, 40)).toBe(14);
    expect(disqueSous(l, 0, 73, 40)).toBe(1);
    expect(disqueSous(l, 0, 20, 40)).toBeNull();
    expect(disqueSous(l, 0, 100, 58)).toBeNull();
    expect(disqueSous(l, 14, 120, 40)).toBeNull();
  });

  it('un morceau dont une piste est à la console la prend pour s’exporter', () => {
    const p = laDemoReprise();
    expect(prendLaConsole(p)).toBe(false);
    expect(prendLaConsole(appliquer(p, regle(1, 'piste.cote', 0)).projet)).toBe(true);
  });
});

describe('la plume', () => {
  it('une lettre change à sa place, et rien d’autre ; au-delà, des blancs', () => {
    expect(poserUnSigne('Octopus', 1, 'a')).toBe('actopus');
    expect(poserUnSigne('Oc', 5, 'X')).toBe('Oc  X');
    expect(poserUnSigne('Oct', 3, ' ')).toBe('Oc');
    // Un nom plus long que la plume garde sa fin.
    expect(poserUnSigne('Route de nuit (final)', 1, 'D')).toBe('Doute de nuit (final)');
  });
  it('elle lit « é » comme « e », un signe par place, et suit la casse de la lettre d’avant', () => {
    expect(enPlume('Été-là')).toBe('Ete la');
    expect(enPlume('Route de nuit (final)')).toHaveLength(12);
    expect([enPetit('Oct', 1), enPetit('Oct', 2), enPetit('Oct', 5), enPetit('', 1)]).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect([placeSous(9, 45), placeSous(119, 45), placeSous(64, 60)]).toEqual([1, 12, null]);
  });
});

it('le tempo qu’on tape : la moyenne des derniers coups ; un silence recommence', () => {
  let r = taper([], 10);
  expect(r.tempo).toBeNull();
  for (const t of [10.5, 11, 11.5]) r = taper(r.coups, t);
  expect(r.tempo).toBe(120);
  expect(taper(r.coups, 20)).toEqual({ coups: [20], tempo: null });
  // Jamais hors de la course du réglage.
  expect(taper([0], 0.05).tempo).toBe(240);
});
