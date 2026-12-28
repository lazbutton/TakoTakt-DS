// ASK TAKO (S434), sans fenêtre : les quatre demandes sur le vrai morceau, la vraie grille et la vraie oreille. Rien ne
// s'écrit avant KEEP ; BACK et UNDO rendent le motif d'avant, à l'octet près.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnAttente } from '../../src/interface/etabli/sections/compose/attente.svelte';
import { LaGrille } from '../../src/interface/etabli/sections/compose/notes/gestes.svelte';
import { DEMANDES, Demandes } from '../../src/interface/etabli/sections/compose/tako/demandes.svelte';
import { pageDeLaDemande, reposDe } from '../../src/interface/etabli/sections/compose/tako/pages';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { secondes } from '../../src/interface/pupitre/morceau';
import type { Direct } from '../../src/interface/pupitre/pages';
import { oreille } from '../../src/modele';
import { morceauCompo } from './compo-morceau';
import { FausseHorloge } from './horloge';

const [MELODIE, BATTERIE] = [3, 4] as const;
const GRAINE = 434;
let atelier: Atelier;
let enAttente: EnAttente;
let laGrille: LaGrille;
const morceau = (): string => JSON.stringify(atelier.projet);
const neuves = (): Demandes => new Demandes(atelier, laGrille, enAttente, () => GRAINE);

beforeEach(async () => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  // Un moteur (faux) qui répond : sans lui, rien ne s'entendrait, et rien ne serait proposé.
  const m = new Magasin(new FausseHorloge());
  const pont = new FauxPont();
  atelier = new Atelier(m);
  atelier.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  await atelier.ouvrirImporte(morceauCompo());
  atelier.choisirPiste(MELODIE);
  enAttente = new EnAttente(atelier);
  laGrille = new LaGrille(atelier, { position: null, joue: false }, enAttente);
});
afterEach(() => void vi.unstubAllGlobals());

describe('les quatre demandes', () => {
  it.each([
    ['idees', MELODIE],
    ['varier', MELODIE],
    ['doubler', MELODIE],
    ['idees', BATTERIE],
    ['varier', BATTERIE],
  ] as const)('%s, sur la tranche %i : proposé sans rien écrire, rendu par UNDO, écrit par KEEP', (quoi, tranche) => {
    atelier.choisirPiste(tranche);
    const d = neuves();
    const avant = morceau();
    expect(d.demander(quoi)).toBe(true);
    expect([morceau(), enAttente.la]).toEqual([avant, true]);
    expect(JSON.stringify(atelier.essai)).not.toBe(avant);
    // UNDO rend d'abord ce qui est proposé, sans toucher à l'histoire du morceau.
    expect(d.demander('defaire')).toBe(true);
    expect([morceau(), atelier.essai, enAttente.la]).toEqual([avant, null, false]);
    // KEEP, puis UNDO : le geste entier se défait.
    d.demander(quoi);
    laGrille.garder();
    expect(morceau()).not.toBe(avant);
    expect(d.demander('defaire')).toBe(true);
    expect(morceau()).toBe(avant);
  });

  it('une autre demande prend la place de la précédente, et part du morceau', () => {
    const d = neuves();
    d.demander('idees');
    d.demander('varier');
    const x = oreille.varier(atelier.projet, MELODIE, GRAINE);
    expect(enAttente.ici?.operation).toEqual(x?.operation);
    expect(d.des).toEqual(oreille.des(GRAINE));
  });

  it('UNDO défait le dernier geste, quel qu’il soit', () => {
    const d = neuves();
    const volume = { tranche: 1, rang: 0, id: 'tranche.volume' } as const;
    const avant = atelier.valeur(volume);
    atelier.regler(volume, avant - 7);
    d.demander('defaire');
    expect(atelier.valeur(volume)).toBe(avant);
  });

  it('ce qui ne ferait rien est éteint, et le toucher ne fait rien', () => {
    const d = neuves();
    expect(d.possibles).toEqual(['idees', 'varier', 'doubler']);
    expect(d.demander('defaire')).toBe(false);
    atelier.choisirPiste(BATTERIE);
    expect(d.possibles).toEqual(['idees', 'varier']);
    expect(d.demander('doubler')).toBe(false);
    atelier.choisirPiste(MELODIE);
    atelier.faire({ op: 'vider_motif', tranche: MELODIE });
    expect(d.possibles).not.toContain('varier');
    expect(d.possibles).toContain('defaire');
    expect(d.faites).toEqual({});
  });
});

describe('leurs dessins', () => {
  it('se jouent une fois, puis restent à leur pose', () => {
    for (const quoi of DEMANDES) {
      const page = (depuis: number | undefined) =>
        pageDeLaDemande(quoi, {
          projet: atelier.projet,
          tranche: MELODIE,
          des: [2, 6],
          aAnnuler: null,
          propose: false,
          depuis,
        });
      const a = (depuis: number | undefined, montre: number): number =>
        secondes(page(depuis).pas?.(atelier.projet, { montre } as Direct) ?? NaN);
      expect(a(undefined, 50)).toBeCloseTo(reposDe(quoi));
      expect(a(50, 50)).toBeCloseTo(0);
      expect(a(50, 50.3)).toBeCloseTo(0.3);
      expect(a(50, 90)).toBeCloseTo(reposDe(quoi));
    }
  });
});
