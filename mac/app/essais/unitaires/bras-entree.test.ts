// Les bras branchés à l'entrée, côté écran (etat/bras-entree.svelte.ts), contre la fausse entrée : quand l'app ouvre le micro et
// quand elle ne le fait pas, ce que SOUND dit, et le silence qui s'explique.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atelier } from '../../src/interface/etat/atelier.svelte';
import { brasEntree } from '../../src/interface/etat/bras-entree.svelte';
import { entree } from '../../src/interface/etat/entree.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { casesDeLEntree, ceQuIlEntend, enUneLigne, partDuNiveau } from '../../src/interface/bras/sound/entree';
import { casesDe, groupesDe } from '../../src/interface/bras/sound/groupes';
import { etapesDe, groupeDe, pagesDe } from '../../src/interface/bureau/sound/etapes';
import { appliquer, brasDeLEntree, brancherLEntree, jouerUneMachine, joueLEntree, type Projet } from '../../src/modele';
import type { MomentDeVie } from '../../src/pont/api';
import { laDemoReprise } from '../app/parcours';

const BASSE = 1;
/** La tranche d'un bras de plus, que la démo n'a pas. */
const PARTI = 9;
let pont: FauxPont;
let fins: (() => void)[] = [];
/** Sans navigateur, aucun effet ne tourne : on le joue à sa place, le temps que l'app et le moteur se répondent. */
const calme = async (): Promise<void> => {
  for (let k = 0; k < 8; k++) {
    brasEntree.accorder();
    await new Promise((ok) => setTimeout(ok, 10));
  }
};
const envoyes = (type: string): number => pont.envoyes.filter((x) => x.type === type).length;
const entend = (etat: number, retard: number, tard = 0): void => pont.dire([{ type: 'entree_des_bras', etat, retard, tard }]); // prettier-ignore

beforeEach(() => {
  pont = new FauxPont();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('window', Object.assign(globalThis, { atelier: pont }));
  fins = [atelier.brancher(pont), magasin.brancher(pont), entree.brancher(), brasEntree.suivre()];
  pont.demarrer();
});
afterEach(() => {
  for (const f of fins) f();
  entree.fermer();
});

describe('l’entrée suit le morceau', () => {
  it('brancher un bras l’ouvre ; l’ôter la referme', async () => {
    await atelier.ouvrirImporte(laDemoReprise());
    await calme();
    expect(envoyes('entree_ouvrir')).toBe(0);
    await brasEntree.brancher(BASSE);
    await calme();
    expect(joueLEntree(atelier.projet, BASSE)).toBe(true);
    expect([envoyes('entree_ouvrir'), brasEntree.etat]).toEqual([1, 'ecoute']);
    // Un écran qui refermait l'entrée en partant ne fait pas taire le bras.
    entree.fermer();
    await vi.waitFor(() => {
      brasEntree.accorder();
      expect(brasEntree.etat).toBe('ecoute');
    });
    brasEntree.debrancher(BASSE);
    await calme();
    expect(brasDeLEntree(atelier.projet)).toEqual([]);
    expect(entree.ouverte).toBeNull();
  });
  it('un bras qui n’y est plus ne se branche pas : un « défaire » l’a ôté, l’écran le montrait encore', async () => {
    await atelier.ouvrirImporte(laDemoReprise());
    const avant = atelier.projet;
    expect(atelier.placeDe(PARTI)).toBeNull();
    await brasEntree.brancher(PARTI);
    await calme();
    expect(atelier.projet).toBe(avant);
    expect([envoyes('entree_ouvrir'), brasEntree.etat]).toEqual([0, 'fermee']);
  });
  it('un morceau qu’on ouvre ne fait jamais demander le micro', async () => {
    const demander = vi.fn(() => Promise.resolve('accordee' as const));
    pont.micro = { permission: () => Promise.resolve('a_demander'), demander };
    const p = laDemoReprise();
    await atelier.ouvrirImporte(p);
    atelier.faire(brancherLEntree(p, BASSE));
    await calme();
    expect([demander.mock.calls.length, envoyes('entree_ouvrir'), brasEntree.etat]).toEqual([0, 0, 'fermee']);
    expect(ceQuIlEntend()).toMatchObject({ mot: 'INPUT IS OFF', allumer: true });
    await brasEntree.allumer();
    await calme();
    expect([demander.mock.calls.length, brasEntree.etat]).toEqual([1, 'ecoute']);
  });
  it('derrière une autre app, n’insiste pas ; devant, redemande', async () => {
    let dire: (m: MomentDeVie) => void = () => undefined;
    pont.vie = { suivre: (f) => ((dire = f), () => undefined) };
    for (const f of fins.splice(2)) f();
    fins.push(entree.brancher(), brasEntree.suivre());
    await atelier.ouvrirImporte(laDemoReprise());
    await brasEntree.brancher(BASSE);
    await calme();
    dire('derriere');
    pont.dire([{ type: 'entree_ouverte', ouverte: 0, pourquoi: 0, id: '', nom: '', frequence: 0, canaux: 0, retard: 0, texte: '' }]); // prettier-ignore
    const avant = envoyes('entree_ouvrir');
    await calme();
    expect([envoyes('entree_ouvrir'), brasEntree.etat]).toEqual([avant, 'fermee']);
    dire('devant');
    await calme();
    expect(brasEntree.etat).toBe('ecoute');
  });
  it('dit le retard, le larsen, la prise qu’on tire', async () => {
    await atelier.ouvrirImporte(laDemoReprise());
    await brasEntree.brancher(BASSE);
    await calme();
    entend(1, 12.34);
    expect([ceQuIlEntend().suite, enUneLigne()]).toEqual(['MICROPHONE  12.3 MS IN TO OUT', '12.3 MS IN TO OUT']);
    entend(1, 12.34, 11.6);
    expect(ceQuIlEntend().suite).toBe('NOTES 12 MS LATE UNTIL YOU STOP');
    expect(enUneLigne()).toBe('NOTES 12 MS LATE UNTIL YOU STOP');
    const silences: number[] = [];
    brasEntree.auSilence = (t) => void silences.push(t);
    entend(2, 12.34);
    entend(2, 15);
    expect(silences).toEqual([BASSE]);
    expect([brasEntree.etat, ceQuIlEntend().mot, enUneLigne()]).toEqual(['larsen', 'SILENT', 'PLUG IN HEADPHONES']);
    expect(ceQuIlEntend().allumer).toBe(false);
    pont.entree.debrancher();
    await calme();
    expect([brasEntree.etat, brasEntree.retard, ceQuIlEntend().allumer]).toEqual(['partie', null, true]);
  });
});

describe('ce que SOUND en montre', () => {
  const p = (): Projet => atelier.projet;
  it('sur l’iPhone : INPUT, FILTER, ENV, LFO, FX ; sur le Mac : les mêmes étapes', async () => {
    await atelier.ouvrirImporte(laDemoReprise());
    await brasEntree.brancher(BASSE);
    expect(groupesDe(false, false, false, true).map((g) => g.id)).toEqual(['entree', 'filtre', 'env', 'lfo', 'fx']);
    expect(etapesDe(p(), BASSE).slice(0, 4)).toEqual(['entree', 'filtre', 'env', 'lfo']);
    expect(pagesDe(p(), BASSE, 'env')).toEqual(['FILTER', 'MOD']);
    // Il joue en plus cette machine : où partent ses notes d'abord, puis par où revient son son.
    expect(groupesDe(false, false, true, true).map((g) => g.id)).toEqual([
      'machine',
      'entree',
      'filtre',
      'env',
      'lfo',
      'fx',
    ]);
    const deux = appliquer(p(), jouerUneMachine(BASSE, true)).projet;
    expect(etapesDe(deux, BASSE).slice(0, 5)).toEqual(['machine', 'entree', 'filtre', 'env', 'lfo']);
    const ids = (cases: readonly ({ readonly id: string } | null)[]) => cases.flatMap((c) => c?.id ?? []);
    const env = groupeDe({ tranche: BASSE, etape: 'env', page: 0, fut: 0 }, p()).lire(p());
    expect(ids(env)[0]).toBe('env_filtre.attaque@0');
    const lieu = { tranche: BASSE, groupe: 'env', page: 0, fut: 0, place: 0 } as const;
    expect(ids(casesDe(p(), lieu))).toEqual(
      ['attaque', 'declin', 'maintien', 'relache'].map((t) => `env_filtre.${t}@0`),
    );
  });
  it('GAIN et SIDE se règlent, et se lisent en décibels et en côtés', async () => {
    await atelier.ouvrirImporte(laDemoReprise());
    await brasEntree.brancher(BASSE);
    const [gain, cote] = casesDeLEntree(p(), BASSE);
    expect([gain?.nom, gain?.dit, cote?.nom, cote?.dit]).toEqual(['Gain', '0', 'Side', 'L+R']);
    const o = [gain?.ecrire(0.75), cote?.ecrire(2)];
    for (const x of o) if (x) atelier.faire(x);
    const [g2, c2] = casesDeLEntree(p(), BASSE);
    expect([g2?.dit, c2?.dit]).toEqual(['+12', 'R']);
    expect(g2?.dessin.ecrits?.(p())).toEqual(['+12', 'R']);
  });
  it('le niveau : rien en bas, tout à la saturation', () => {
    expect([partDuNiveau(0), partDuNiveau(1), partDuNiveau(2)]).toEqual([0, 1, 1]);
    expect(partDuNiveau(0.063)).toBeCloseTo(0.5, 1);
  });
});
