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
  /** Un moteur qui joue des scènes de tant de mesures, comme le vrai (moteur/src/sequence, « apres_la_scene ») : tenue, une
   * scène qui finit repart de son début. Rien ne lui arrive de l'app que ses messages ; « perdre » : ce qu'elle dit alors se
   * perd, et elle l'apprend. */
  class FauxMoteur {
    readonly dits: number[] = [];
    readonly partie: PartieQuiTourne;
    readonly fin: () => void;
    scene = 0;
    mesure = 0;
    fini = false;
    perdre = false;
    quoi: Moment['quoi'] = 'morceau';
    repris: readonly number[] | null = null;
    private lequel = 1;
    private tenue = 0;
    constructor(
      readonly cycles: readonly number[],
      compose = false,
    ) {
      this.partie = new PartieQuiTourne(
        { lireLeMorceau: (...ou) => void (this.repris = ou as readonly number[]) },
        () => ({ ...AU_DEBUT, quoi: this.quoi, scene: this.scene, mesure: this.mesure + 1 }),
        () => compose,
        {
          lequel: () => this.lequel,
          envoyer: (m) => {
            if (this.perdre || m.type !== 'partie_tenue') return false;
            this.tenue = m.laquelle;
            this.dits.push(m.laquelle);
            return true;
          },
        },
      );
      this.fin = this.partie.suivre();
    }
    /** Il tombe : un autre, vide, prend sa place et joue au même endroit. */
    tomber(): void {
      this.tenue = 0;
      this.lequel++;
      this.partie.dire();
    }
    /** Joue tant de mesures, et rend leurs scènes. (Sans page, les effets ne tournent pas : on dit à leur place.) */
    jouer(mesures: number): string {
      this.partie.dire();
      let joue = '';
      for (let m = 0; m < mesures && !this.fini; m++) {
        joue += String(this.scene);
        if (++this.mesure < (this.cycles[this.scene] ?? 1)) continue;
        this.mesure = 0;
        const derniere = this.scene + 1 >= this.cycles.length;
        if (this.tenue === 1 || (this.tenue === 2 && derniere)) continue;
        if (derniere) this.fini = true;
        else this.scene++;
      }
      return joue;
    }
  }
  const AU_DEBUT: Moment = { quoi: 'morceau', scene: 0, mesure: 1, mesures: 1, avance: 0, suivante: null, demandee: false, reste: 1 }; // prettier-ignore

  it('sans LOOP : le morceau traverse, et à COMPOSE la dernière partie tourne', () => {
    const m = new FauxMoteur([2, 1, 3], true);
    m.partie.montrer();
    expect(m.jouer(12)).toBe('001222222222');
    expect(new FauxMoteur([2, 1, 3]).jouer(12)).toBe('001222');
    // Relevé, l'iPhone montre les bras : l'établi garde sa section, mais on n'y est plus, et le morceau finit.
    const debout = new FauxMoteur([2, 1, 3], true);
    const oter = debout.partie.montrer();
    expect(debout.jouer(7)).toBe('0012222');
    oter();
    expect(debout.jouer(6)).toBe('22');
  });
  it('LOOP tient la partie, d’une mesure ou de plusieurs, et la rend quand on l’éteint', () => {
    const m = new FauxMoteur([2, 1, 3]);
    m.partie.montrer();
    m.partie.basculer();
    expect(m.jouer(9)).toBe('000000000');
    m.partie.basculer();
    expect(m.jouer(4)).toBe('0122');
    expect(m.dits).toEqual([1, 0]);
    const une = new FauxMoteur([1, 1]);
    une.partie.montrer();
    une.partie.basculer();
    expect(une.jouer(6)).toBe('000000');
  });
  it('LOOP tient sur un téléphone quand l’établi s’en va, et sur un moteur neuf ; sur le Mac, il s’en va avec lui', () => {
    const m = new FauxMoteur([1, 1, 1]);
    m.partie.partout = true;
    const oter = m.partie.montrer();
    m.partie.basculer();
    expect(m.jouer(3)).toBe('000');
    oter();
    expect(m.jouer(5)).toBe('00000');
    m.tomber();
    expect(m.jouer(5)).toBe('00000');
    expect(m.dits).toEqual([1, 1]);
    const mac = new FauxMoteur([1, 1, 1]);
    const fermer = mac.partie.montrer();
    mac.partie.basculer();
    expect(mac.jouer(3)).toBe('000');
    fermer();
    expect(mac.jouer(3)).toBe('012');
  });
  it('un message perdu, faute de moteur, se redit au suivant ; et rien ne se dit deux fois', () => {
    const m = new FauxMoteur([1, 1, 1]);
    m.partie.montrer();
    m.perdre = true;
    m.partie.basculer();
    m.partie.dire();
    m.perdre = false;
    m.tomber();
    expect(m.jouer(4)).toBe('0000');
    expect(m.dits).toEqual([1]);
    m.fin();
    expect(m.dits).toEqual([1, 0]);
  });
  it('la boucle jouait : le morceau reprend à la même mesure, et va plus loin', () => {
    const m = new FauxMoteur([4, 1]);
    m.partie.montrer();
    [m.quoi, m.mesure] = ['boucle', 2];
    expect(m.partie.tourne).toBe(true);
    m.partie.basculer();
    expect([m.repris, m.partie.oui]).toEqual([[0, 2], false]);
  });
});
