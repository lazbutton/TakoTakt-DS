// La bascule (S832), sans écran : COMPOSE, MIX et LIVE ; l'ancienne page, où l'on va et d'où l'on revient ; un morceau gardé
// dans l'une s'ouvre dans l'autre, et rien du morceau ne change.
import { beforeEach, describe, expect, it } from 'vitest';

import { commander } from '../../src/interface/bureau/commandes';
import { compose } from '../../src/interface/bureau/compose/etat.svelte';
import { bureau } from '../../src/interface/bureau/etat.svelte';
import { son } from '../../src/interface/bureau/sound/etat.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { ecrireProjet, importerProjet } from '../../src/modele';
import { DEMO, DEMO_SDS } from './demo';

const PROJET = importerProjet(DEMO, DEMO_SDS);
const ouvrir = (ecran: Record<string, string>): void => {
  atelier.ouvrirLe({ chemin: '/x/a.atelier', nom: 'a', texte: ecrireProjet({ ...PROJET, ecran }) });
};
beforeEach(() => {
  bureau.aller('compose');
  ouvrir({});
});

describe('les lieux', () => {
  it('l’app s’ouvre sur COMPOSE, les notes à l’écran', () => {
    expect([bureau.lieu, bureau.classique, compose.etage]).toEqual(['compose', false, 'notes']);
    expect(bureau.lieux).toEqual(['compose', 'mix', 'live']);
  });
  it('⌘1 à ⌘3, et Tab, font le tour de COMPOSE, MIX, LIVE', () => {
    for (const [c, lieu] of [
      ['mixer', 'mix'],
      ['jouer', 'live'],
      ['composer', 'compose'],
    ] as const) {
      // prettier-ignore
      expect(commander(c)).toBe(true);
      expect(bureau.lieu).toBe(lieu);
    }
    const vus = [1, 1, 1, -1].map((sens) => (bureau.voisin(sens as 1 | -1), bureau.lieu));
    expect(vus).toEqual(['mix', 'live', 'compose', 'live']);
  });
});

describe('l’ancienne page', () => {
  it('vient et s’en va d’un clic, le son ouvert comme on l’avait ; MIX et LIVE n’en changent pas', () => {
    commander('page-classique');
    expect([bureau.classique, bureau.lieu]).toEqual([true, 'compo']);
    son.ouvrir();
    expect(bureau.lieu).toBe('sound');
    commander('page-classique');
    expect([bureau.classique, bureau.lieu, compose.etage]).toEqual([false, 'compose', 'son']);
    commander('page-classique');
    expect([bureau.classique, bureau.lieu]).toEqual([true, 'sound']);
    bureau.aller('mix');
    expect(bureau.classique).toBe(true);
    commander('page-classique');
    expect([bureau.classique, bureau.lieu]).toEqual([false, 'mix']);
  });
});

describe('un morceau d’avant', () => {
  it('gardé dans COMPO s’ouvre sur les notes, dans SOUND sur tout le son ; il n’est pas dit modifié', () => {
    for (const [lieu, ici, etage] of [
      ['compo', 'compose', 'notes'],
      ['sound', 'compose', 'son'],
      ['mix', 'mix', 'notes'],
      ['live', 'live', 'notes'],
    ] as const) {
      // prettier-ignore
      ouvrir({ 'bureau.lieu': lieu });
      expect([lieu, bureau.lieu, compose.etage, atelier.modifie]).toEqual([lieu, ici, etage, false]);
      // Passé par MIX, il revient comme il était.
      bureau.aller('mix');
      bureau.aller('compose');
      expect([lieu, compose.etage]).toEqual([lieu, etage]);
      expect(ecrireProjet({ ...atelier.projet, ecran: {} })).toBe(ecrireProjet({ ...PROJET, ecran: {} }));
    }
  });
  it('gardé dans COMPOSE, il s’ouvre dans COMPO pour qui a choisi l’ancienne page', () => {
    bureau.aller('compo');
    ouvrir({ 'bureau.lieu': 'compose' });
    expect([bureau.classique, bureau.lieu]).toEqual([true, 'compo']);
  });
});
