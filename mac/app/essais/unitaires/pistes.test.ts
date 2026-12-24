// Les pistes vues de l'app ouverte : leurs places, leur nom, leur teinte, la piste choisie qui reste juste quand on en
// retire une, qu'on annule ou qu'on déplace, ce que le moteur en apprend, et un projet qui n'a pas les cinq d'avant.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MsgMidiPorts } from '../../src/gen/protocole';
import { batterieDe } from '../../src/interface/ecrans/batterie/fut';
import { edition } from '../../src/interface/ecrans/pas/edition.svelte';
import { atelier, Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import { nomDuSon, quiJouent, sEntendent, voixAuPlus } from '../../src/interface/etat/vues';
import { GrilleDePiste } from '../../src/interface/lieux/composer/grille';
import { CADRE } from '../../src/interface/textes/cadre';
import { GARDE } from '../../src/interface/textes/garde';
import {
  appliquer,
  ecrireProjet,
  ErreurOperation,
  importerProjet,
  lireProjet,
  projetNeuf,
  trancheLibre,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const retirer = (tranche: number): Operation => ({ op: 'retirer_piste', tranche });
/** Un clavier branché, qui joue cette tranche ; 255 : la piste choisie. */
const clavier = (vers: number): MsgMidiPorts => ({
  type: 'midi_ports',
  entrees: [{ id: 'k', nom: 'Clavier', active: 1, vers, horloge: 0, reseau: 0 }],
  sorties: [],
  sortie: '',
});

async function monter(projet?: Projet): Promise<{ a: Atelier; pont: FauxPont; messages(): MessageDeLInterface[] }> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  // Un clavier branché : c'est à lui que l'app dit quelle piste jouer.
  pont.dire([clavier(255)]);
  if (projet !== undefined) a.ouvrirLe({ chemin: '/x/a.atelier', nom: 'a', texte: ecrireProjet(projet) });
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  messages();
  return { a, pont, messages };
}
const pistesDites = (m: readonly MessageDeLInterface[]): number[] =>
  m.flatMap((x) => (x.type === 'midi_piste' ? [x.tranche] : []));

describe('les places', () => {
  it('se lisent dans les deux sens, et suivent le projet', async () => {
    const { a } = await monter();
    expect(a.places).toEqual([0, 1, 2, 3, 4]);
    a.faire({ op: 'deplacer_piste', tranche: 4, place: 1 });
    expect(a.places).toEqual([4, 0, 1, 2, 3]);
    expect([a.placeDe(4), a.placeDe(3), a.placeDe(5)]).toEqual([1, 5, null]);
    expect([a.trancheDe(1), a.trancheDe(2), a.trancheDe(6), a.trancheDe(0)]).toEqual([4, 0, null, null]);
    a.annuler();
    expect(a.placeDe(4)).toBe(5);
  });

  it('une piste porte le nom et la teinte que dit le projet ; un retour, ceux du contrat', async () => {
    const { a, pont } = await monter();
    a.faire({ op: 'nommer', cible: { quoi: 'piste', tranche: 1 }, nom: 'Sub' });
    a.faire({ op: 'teinter_piste', tranche: 1, teinte: 'ambre' });
    expect([a.nomDe(1), a.teinteDe(1), a.nomDe(0), a.teinteDe(0)]).toEqual(['Sub', 'ambre', 'Accords', 'rose']);
    expect([a.nomDe(5), a.teinteDe(5), a.nomDe(7)]).toEqual(['Écho', null, 'Général']);
    pont.dire([{ type: 'son_ecarte', tranche: 1, etage: 0 }]);
    expect(a.annonce?.texte).toBe(GARDE.ecarte('Sub'));
  });
});

describe('la teinte des deux fenêtres', () => {
  it('est celle que le projet donne à la piste choisie', () => {
    atelier.faire({ op: 'teinter_piste', tranche: 1, teinte: 'ambre' });
    lieux.choisirPiste(1);
    modes.aller('compo');
    expect([modes.teinte, lieux.teinte]).toEqual(['ambre', 'ambre']);
    atelier.annuler();
    expect([modes.teinte, lieux.teinte]).toEqual(['bleu', 'bleu']);
  });
});

describe('la piste choisie', () => {
  it('ne bouge pas quand on déplace, et laisse la main à celle qui prend sa place quand on la retire', async () => {
    const { a, messages } = await monter();
    a.choisirPiste(1);
    a.faire({ op: 'deplacer_piste', tranche: 1, place: 5 });
    expect([a.piste, a.placeDe(a.piste)]).toEqual([1, 5]);
    a.annuler();
    messages();
    // Une autre s'en va : rien ne change. La sienne : la suivante arrive à sa place.
    a.faire(retirer(0));
    expect(a.piste).toBe(1);
    expect(pistesDites(messages())).toEqual([]);
    a.faire(retirer(1));
    expect(a.piste).toBe(2);
    expect(pistesDites(messages())).toEqual([2]);
    // La dernière : celle d'avant.
    a.choisirPiste(4);
    a.faire(retirer(4));
    expect(a.piste).toBe(3);
    for (let i = 0; i < 3; i++) a.annuler();
    expect([a.piste, a.places]).toEqual([3, [0, 1, 2, 3, 4]]);
  });

  it('une piste ajoutée qu’on avait choisie, puis annulée, rend la main', async () => {
    const { a } = await monter(faire(projetNeuf(''), retirer(2)));
    const tranche = trancheLibre(a.projet, 'basse') ?? -1;
    a.faire({ op: 'ajouter_piste', sorte: 'basse' });
    a.choisirPiste(tranche);
    a.annuler();
    expect(a.placeDe(a.piste)).toBe(4);
  });

  it('sans plus aucune piste, rien ne casse ; la première qui revient est choisie', async () => {
    const { a, messages } = await monter();
    for (const t of [0, 1, 2, 3, 4]) a.faire(retirer(t));
    expect(a.places).toEqual([]);
    expect(a.quiJouent).toEqual([false, false, false, false, false]);
    expect(a.aCapturer).toBe(false);
    messages();
    a.faire({ op: 'ajouter_piste', sorte: 'melodie' });
    expect(a.piste).toBe(0);
    expect(pistesDites(messages())).toEqual([0]);
  });

  it('à l’ouverture : celle que dit le projet, si elle y est, sinon la première place', async () => {
    const p = faire(projetNeuf(''), retirer(1), { op: 'deplacer_piste', tranche: 3, place: 1 });
    const avec = (piste: number): Projet => ({ ...p, ecran: { piste } });
    const { a } = await monter(avec(2));
    expect(a.piste).toBe(2);
    for (const piste of [1, 5, 99, -1, 0.5]) {
      a.ouvrirLe({ chemin: '/x/b.atelier', nom: 'b', texte: ecrireProjet(avec(piste)) });
      expect(a.piste, `${piste}`).toBe(3);
    }
    a.ouvrirLe({ chemin: '/x/c.atelier', nom: 'c', texte: ecrireProjet({ ...p, pistes: [], places: [] }) });
    expect(a.piste).toBe(0);
  });

  it('s’enregistre par sa tranche', async () => {
    const { a, pont } = await monter();
    let ecrit = '';
    pont.fichiers.enregistrerSous = (_, texte) => {
      ecrit = texte;
      return Promise.resolve({ ok: true, chemin: '/x/d.atelier', nom: 'd' });
    };
    a.choisirPiste(3);
    a.faire({ op: 'deplacer_piste', tranche: 3, place: 1 });
    await a.enregistrerSous();
    expect(lireProjet(ecrit)).toMatchObject({ places: [3, 0, 1, 2, 4], ecran: { piste: 3 } });
  });
});

describe('ce qu’on joue sur une piste au-delà des cinq', () => {
  it('se compte à sa tranche, et ne gêne pas les autres', async () => {
    const { a, pont } = await monter();
    const jouee = (tranche: number, note: number): void =>
      pont.dire([{ type: 'note_jouee', tranche, note, velocite: 90, pas_morceau: 2, lecture: 1, midi: 1 }]);
    jouee(2, 60);
    expect(a.prises.nombres).toEqual([0, 0, 1, 0, 0]);
    for (const note of [60, 64]) jouee(9, note);
    expect([a.prises.nombres[2], a.prises.nombres[8], a.prises.nombres[9]]).toEqual([1, 0, 2]);
    expect(a.prises.retirer(9)).toHaveLength(2);
    expect(a.prises.nombres).toEqual([0, 0, 1, 0, 0]);
  });
});

describe('un projet qui n’a pas les cinq pistes', () => {
  it('celle qui manque se choisit, vide, et le reste tant qu’elle ne revient pas', async () => {
    const { a } = await monter(faire(projetNeuf(''), retirer(1)));
    // La fenêtre d'aujourd'hui en montre la rangée.
    a.choisirPiste(1);
    a.reglerTempo(97, 1);
    expect([a.piste, a.placeDe(1), a.quiJouent[1]]).toEqual([1, null, false]);
    const g = new GrilleDePiste(a.projet, 1);
    expect(g.pas.every((x) => !g.actif(x))).toBe(true);
    expect(() => a.regler({ tranche: 1, rang: 0, id: 'pas.actif' }, 1)).toThrow(ErreurOperation);
    a.faire({ op: 'ajouter_piste', sorte: 'basse' });
    expect([a.piste, a.placeDe(1)]).toEqual([1, 5]);
  });

  it('sans aucune piste, chaque tranche a une grille et une édition vides', () => {
    const rien = faire(projetNeuf(''), ...[0, 1, 2, 3, 4].map(retirer));
    for (const t of [0, 4, 8, 10]) {
      const g = new GrilleDePiste(rien, t);
      expect(
        g.pas.some((x) => g.actif(x)),
        `${t}`,
      ).toBe(false);
      expect(g.mesure(0)).toBeDefined();
    }
    const avant = atelier.projet;
    atelier.projet = rien;
    expect(edition.motif.some((x) => Object.keys(x.reglages).length > 0)).toBe(false);
    expect(edition.partition.longueur).toBe(16);
    atelier.projet = avant;
    expect(batterieDe(rien).futs).toHaveLength(8);
  });

  const p = faire(projetNeuf(''), retirer(1));

  it('une tranche sans piste ne joue pas', () => {
    expect(quiJouent(p)).toEqual([true, false, true, true, true]);
    expect(quiJouent(p, [1, 1, 0, 1, 1])).toEqual([true, false, false, true, true]);
    expect(sEntendent(p)).toEqual([true, false, true, true, true]);
    expect(quiJouent(faire(p, retirer(4)))).toEqual([true, false, true, true, false]);
    const seule = faire(p, { op: 'regler', adresse: { tranche: 3, rang: 0, id: 'tranche.solo' }, valeur: 1 });
    expect(quiJouent(seule)).toEqual([false, false, false, true, false]);
    expect(voixAuPlus(p, 3)).toBe(32);
  });

  it('un bouton d’un clavier qui jouait la piste absente ne fait rien', async () => {
    const { a, pont } = await monter(p);
    pont.dire([clavier(1)]);
    a.claviers.apprendre(0);
    const avant = a.projet;
    pont.dire([{ type: 'controle_midi', entree: 'k', canal: 0, numero: 20, valeur: 0.5 }]);
    expect(a.projet).toBe(avant);
    expect(a.aAnnuler).toBeNull();
    pont.dire([clavier(2)]);
    pont.dire([{ type: 'controle_midi', entree: 'k', canal: 0, numero: 20, valeur: 0.5 }]);
    expect(a.aAnnuler).toMatchObject({ op: 'regler', adresse: { tranche: 2, id: 'macro.valeur' } });
  });

  it('une piste ajoutée à un projet de la DS ne se dit pas de la DS', () => {
    const demo = importerProjet(DEMO, DEMO_SDS);
    const q = faire(demo, retirer(1), { op: 'ajouter_piste', sorte: 'basse' });
    expect(nomDuSon(q, 1)).toBe(CADRE.pistes.son);
    expect(nomDuSon(demo, 1)).not.toBe(CADRE.pistes.son);
  });
});
