// PARTS (S430), sans écran : ce que chaque geste change aux scènes du morceau, et son annulation à l'octet près ; la
// partie qui tourne, contre un moteur qu'on joue soi-même. Devant le vrai : essais/app/etabli-parts.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PartieQuiTourne } from '../../src/interface/etabli/boucle.svelte';
import {
  allonger,
  copier,
  empiler,
  ici,
  laProposee,
  lesParties,
  plein,
  poser,
  retirer,
  toucher,
} from '../../src/interface/etabli/sections/compose/parts/gestes';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import type { Moment } from '../../src/interface/etat/live.svelte';
import { ecrireProjet, oreille } from '../../src/modele';
import { morceauCompo } from './compo-morceau';

const pile = (scene: number): readonly number[] => oreille.quiJoueDans(atelier.projet, scene);
const combien = (): number => lesParties(atelier.projet).length;

describe('les gestes', () => {
  beforeEach(async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    await atelier.ouvrirImporte(morceauCompo());
  });
  afterEach(() => void vi.unstubAllGlobals());

  function geste(faire: () => void, voir: () => void): void {
    const avant = ecrireProjet(atelier.projet);
    faire();
    expect(ecrireProjet(atelier.projet)).not.toBe(avant);
    voir();
    atelier.annuler();
    expect(ecrireProjet(atelier.projet)).toBe(avant);
  }

  it('à l’arrêt : toucher une pierre y va, et le morceau repartira d’elle', () => {
    expect(ici()).toBe(0);
    toucher(2);
    expect([ici(), atelier.reprise]).toEqual([2, { scene: 2, mesure: 0 }]);
    toucher(99);
    expect(ici()).toBe(2);
  });

  it('le nombre règle le cycle ; COPY recopie juste après et y va ; REMOVE la retire', () => {
    toucher(1);
    const avant = lesParties(atelier.projet);
    geste(
      () => allonger(1),
      () =>
        expect(lesParties(atelier.projet)[1]?.mesures).toBe(
          { 4: 8, 8: 16, 16: 32, 32: 4 }[avant[1]?.mesures ?? 0] ?? 8,
        ),
    );
    geste(copier, () => {
      expect([combien(), ici()]).toEqual([avant.length + 1, 2]);
      expect(pile(2)).toEqual(pile(1));
    });
    toucher(1);
    geste(retirer, () => expect([combien(), ici()]).toEqual([avant.length - 1, 1]));
    toucher(avant.length - 1);
    geste(retirer, () => expect(ici()).toBe(avant.length - 2));
  });

  it('tirer la pile ajoute ou retire des pistes, et redescendre rend celles qu’on avait', () => {
    for (let scene = 0; scene < combien(); scene++) {
      const avant = ecrireProjet(atelier.projet);
      const depart = pile(scene);
      const n = atelier.projet.places.length;
      const tirer = empiler(scene);
      tirer(-1000);
      expect(pile(scene).length).toBe(n);
      tirer(1000);
      expect(pile(scene).length).toBe(1);
      tirer(-300);
      tirer(0);
      expect(pile(scene)).toEqual(depart);
      // Un seul geste, une seule annulation, même s'il est revenu à son départ.
      tirer(-1000);
      if (depart.length < n) atelier.annuler();
      expect(ecrireProjet(atelier.projet)).toBe(avant);
    }
  });

  it('la pierre en pointillé se pose au bout ; à huit, il n’y en a plus', () => {
    while (!plein()) {
      const x = laProposee(atelier.projet);
      if (x === null) {
        copier();
        continue;
      }
      const n = combien();
      poser();
      const posee = lesParties(atelier.projet)[n];
      expect([combien(), ici(), posee?.mesures, posee?.energie]).toEqual([n + 1, n, x.mesures, x.energie]);
    }
    expect([combien(), laProposee(atelier.projet)]).toEqual([8, null]);
    copier();
    expect(combien()).toBe(8);
  });
});

describe('la partie qui tourne', () => {
  /** Un moteur qui joue des scènes de tant de mesures, comme le vrai : relancée, une scène repart de son début au plus
   * tard à la fin de son cycle ; demandée deux fois, elle s'annule. Rend les scènes jouées, mesure par mesure. */
  function jouer(
    cycles: readonly number[],
    mesures: number,
    regler: (p: PartieQuiTourne, mesure: number) => void,
    compose = true,
  ): string {
    let [scene, mesure, fini] = [0, 0, false];
    let demandee: number | null = null;
    /** Ce que l'app entend du moteur, avec un message de retard. */
    const lire = (): Moment => {
      const cycle = cycles[scene] ?? 1;
      const suivante = demandee ?? (scene + 1 < cycles.length ? scene + 1 : null);
      return {
        quoi: fini ? 'arret' : 'morceau',
        scene,
        mesure: mesure + 1,
        mesures: cycle,
        avance: mesure / cycle,
        suivante,
        demandee: demandee !== null,
        reste: demandee === null ? cycle - mesure : 1,
      };
    };
    let dit = lire();
    const p = new PartieQuiTourne(
      { lancerScene: (s) => void (demandee = demandee === s ? null : s), lireLeMorceau: () => undefined },
      () => dit,
      () => compose,
    );
    let joue = '';
    for (let m = 0; m < mesures && !fini; m++) {
      regler(p, m);
      joue += String(scene);
      // Le moteur redit sa position seize fois par mesure ; ce qu'on lui demande n'y paraît qu'au message d'après.
      for (let k = 0; k < 16; k++) {
        const neuf = lire();
        p.tenir();
        dit = neuf;
      }
      const suite: number | null = demandee;
      if (suite !== null) [scene, mesure, demandee] = [suite, 0, null];
      else if (++mesure >= (cycles[scene] ?? 1)) {
        mesure = 0;
        if (scene + 1 < cycles.length) scene++;
        else fini = true;
      }
    }
    return joue;
  }

  it('sans LOOP : le morceau traverse, et à COMPOSE la dernière partie tourne', () => {
    expect(jouer([2, 1, 3], 12, () => undefined)).toBe('001222222222');
    expect(jouer([2, 1, 3], 12, () => undefined, false)).toBe('001222');
  });
  it('LOOP tient la partie, d’une mesure ou de plusieurs, et la rend quand on l’éteint', () => {
    const allume = (p: PartieQuiTourne, m: number): void => void (m === 0 && (p.oui = true));
    expect(jouer([2, 1, 3], 9, allume)).toBe('000000000');
    expect(jouer([1, 1], 6, allume, false)).toBe('000000');
    const eteint = (p: PartieQuiTourne, m: number): void => {
      if (m === 0 || m === 5) p.basculer();
    };
    expect(jouer([2, 1, 3], 10, eteint)).toMatch(/^0{6}12+$/);
  });
});
