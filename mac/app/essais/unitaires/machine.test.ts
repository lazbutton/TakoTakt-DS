// Un bras joue une machine : où partent ses notes, ce que l'app en dit au moteur, ce qu'en montrent les deux écrans. Sans
// fenêtre ni moteur ; les notes elles-mêmes sont dans moteur/essais/sequence/dehors.cpp et lien/dehors.cpp.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EntreeMidi } from '../../src/gen/protocole';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { Claviers } from '../../src/interface/etat/claviers.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { nomDuSon, sonEntendu } from '../../src/interface/etat/vues';
import { casesDe, groupesDe } from '../../src/interface/bras/sound/groupes';
import { etapesDe, groupeDe, pagesDe } from '../../src/interface/bureau/sound/etapes';
import {
  appliquer,
  ecrireProjet,
  importerProjet,
  joueUneMachine,
  jouerUneMachine,
  lireProjet,
  versDs,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

const [BASSE, MELODIE, KIT] = [1, 3, 4];
const DEPART = importerProjet(DEMO, DEMO_SDS);
const faire = (p: Projet, o: Operation): Projet => appliquer(p, o).projet;
const dehors = (tranche: number): Projet => faire(DEPART, jouerUneMachine(tranche, true));

it('sous le nom du bras, on lit ce qu’il joue vraiment : la machine, l’entrée, ou son son', () => {
  const entree = { tranche: BASSE, rang: 0, id: 'piste.entree' } as const;
  expect(sonEntendu(DEPART, BASSE)).toBe(nomDuSon(DEPART, BASSE));
  expect(sonEntendu(faire(DEPART, { op: 'regler', adresse: entree, valeur: 1 }), BASSE)).toBe('INPUT');
  expect([sonEntendu(dehors(BASSE), BASSE), sonEntendu(dehors(BASSE), MELODIE)]).toEqual([
    'Machine',
    nomDuSon(DEPART, MELODIE),
  ]);
  expect(sonEntendu(faire(dehors(BASSE), { op: 'regler', adresse: entree, valeur: 1 }), BASSE)).toBe('Machine');
});

const clavier = (id: string, nom: string, reseau = 0): EntreeMidi => ({ id, nom, reseau, active: 1, vers: 255, horloge: 1 }); // prettier-ignore
const ports = (sorties: readonly (readonly [string, string])[], entrees: EntreeMidi[] = []): MessageDuMoteur => ({
  type: 'midi_ports',
  entrees,
  sorties: sorties.map(([id, nom]) => ({ id, nom })),
  sortie: '',
});

async function monter() {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const messages = (type: string): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot).filter((x) => x.type === type); // prettier-ignore
  };
  return { a, messages, dire: (...x: MessageDuMoteur[]) => pont.dire(x) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('le modèle', () => {
  it('se dit au morceau, s’ôte, et ne change pas la version du fichier', () => {
    const p = dehors(BASSE);
    expect([joueUneMachine(DEPART, BASSE), joueUneMachine(p, BASSE), joueUneMachine(p, MELODIE)]).toEqual([false, true, false]); // prettier-ignore
    expect(ecrireProjet(faire(p, jouerUneMachine(BASSE, false)))).toBe(ecrireProjet(DEPART));
    const ecrit = ecrireProjet(p);
    expect(JSON.parse(ecrit)).toMatchObject({ version: (JSON.parse(ecrireProjet(DEPART)) as { version: number }).version }); // prettier-ignore
    expect(joueUneMachine(lireProjet(ecrit), BASSE)).toBe(true);
  });
});

it('vers la DS : une perte de plus, dite avant l’envoi ; ses voix partent comme avant', () => {
  for (const tranche of [BASSE, KIT]) {
    const [avant, apres] = [versDs(DEPART), versDs(dehors(tranche))];
    const ligne = (v: typeof avant) => v.bras.find((b) => b.tranche === tranche);
    expect(ligne(avant)?.pertes).not.toContain('machine');
    expect(ligne(apres)).toEqual({
      ...ligne(avant),
      sort: 'sans_machine',
      pertes: [...(ligne(avant)?.pertes ?? []), 'machine'],
    });
    expect(apres.demande).toBe(avant.demande);
  }
});

describe('les deux écrans', () => {
  it('sur l’iPhone : la sortie et le canal, les huit contrôles, les molettes, les effets', () => {
    const p = dehors(BASSE);
    expect(groupesDe(false, false, true).map((g) => g.id)).toEqual(['machine', 'main', 'fx']);
    expect(groupesDe(true, false, true).map((g) => g.id)).toEqual(['machine', 'tout', 'fx']);
    const l = { tranche: BASSE, groupe: 'machine', fut: 0, place: 0 } as const;
    expect(casesDe(p, { ...l, page: 0 }).map((c) => c?.adresse.id)).toEqual(['piste.canal', undefined, undefined, undefined]); // prettier-ignore
    const ccs = casesDe(p, { ...l, page: 1 });
    expect(ccs.map((c) => c?.dit)).toEqual(['74', '71', '12', '13', '77', '75', '93', '91']);
    // Un contrôle se tourne, et OFF au bout.
    const q = faire(p, ccs[0]?.ecrire(0) as Operation);
    expect(casesDe(q, { ...l, page: 1 })[0]?.dit).toBe('Off');
    // Toutes les molettes servent, même celle qui ne mène rien ici.
    expect(casesDe(p, { ...l, groupe: 'main', page: 0 }).every((c) => c !== null && !c.vain)).toBe(true);
  });
  it('sur le Mac : une étape à la place des voix, puis les effets', () => {
    const avant = etapesDe(DEPART, BASSE).filter((e) => e.startsWith('fx'));
    expect(etapesDe(dehors(BASSE), BASSE)).toEqual(['machine', ...avant]);
    expect(etapesDe(dehors(KIT), KIT)[0]).toBe('machine');
    const ids = (page: number): readonly (string | undefined)[] =>
      groupeDe({ tranche: BASSE, etape: 'machine', page, fut: 0 }, dehors(BASSE)).lire(dehors(BASSE)).map((c) => c?.adresse.id); // prettier-ignore
    expect(pagesDe(dehors(BASSE), BASSE, 'machine')).toHaveLength(2);
    expect(ids(0)).toEqual([...Array.from({ length: 8 }, () => 'macro.valeur'), 'piste.canal']);
    expect(ids(1)).toEqual(Array.from({ length: 8 }, (_, k) => `piste.cc${k + 1}`));
  });
});

describe('la sortie', () => {
  it('le seul synthé branché se prend seul ; ni un contrôleur ni une session réseau n’en sont un', async () => {
    const { a, messages, dire } = await monter();
    dire(ports([['a', 'APC mini mk2'], ['n', 'Session 1'], ['t', 'TD-3']], [clavier('n', 'Session 1', 1)])); // prettier-ignore
    expect(a.claviers.sortiesDeMachine).toEqual([{ id: 't', numero: 3 }]);
    // Tant qu'aucun bras ne joue de machine, rien n'en part.
    expect(messages('piste_port')).toEqual([]);
    a.faire(jouerUneMachine(BASSE, true));
    expect(messages('piste_port')).toEqual([{ type: 'piste_port', tranche: BASSE, id: 't' }]);
    // Rien de neuf : rien n'est redit.
    dire(ports([['a', 'APC mini mk2'], ['t', 'TD-3']])); // prettier-ignore
    expect(messages('piste_port')).toEqual([]);
  });
  it('choisie pour un bras, le suivant la reprend ; deux branchées, aucune ne se prend seule', async () => {
    const { a, messages, dire } = await monter();
    dire(ports([['t', 'TD-3'], ['v', 'Volca']])); // prettier-ignore
    a.faire(jouerUneMachine(BASSE, true));
    expect([a.claviers.portDe(BASSE), messages('piste_port')]).toEqual(['', []]);
    a.claviers.choisirPort(BASSE, 'v');
    expect(messages('piste_port')).toEqual([{ type: 'piste_port', tranche: BASSE, id: 'v' }]);
    a.faire(jouerUneMachine(MELODIE, true));
    expect(messages('piste_port')).toEqual([{ type: 'piste_port', tranche: MELODIE, id: 'v' }]);
    // Débranchée, elle reste la sienne.
    dire(ports([['t', 'TD-3']])); // prettier-ignore
    expect([a.claviers.portDe(BASSE), messages('piste_port')]).toEqual(['v', []]);
  });
  it('se garde d’un lancement à l’autre, et se redit à un moteur neuf', async () => {
    const { a, dire } = await monter();
    dire(ports([['t', 'TD-3'], ['v', 'Volca']])); // prettier-ignore
    a.faire(jouerUneMachine(BASSE, true));
    const boite: Record<string, string> = {};
    const rangement = { getItem: (c: string) => boite[c] ?? null, setItem: (c: string, v: string) => void (boite[c] = v) }; // prettier-ignore
    new Claviers(a, rangement).choisirPort(BASSE, 'v');
    const c = new Claviers(a, rangement);
    expect(c.messages()).toContainEqual({ type: 'piste_port', tranche: BASSE, id: 'v' });
    boite['claviers'] = '{"machines":{"1":4,"99":"x"},"machine":3}';
    expect(new Claviers(a, rangement).portDe(BASSE)).toBe('');
  });
});

it('le dessin d’un bras vit des notes qui partent : plein à l’attaque, il tient, puis s’éteint', async () => {
  const { a } = await monter();
  let ici = 0;
  const c = new Claviers(a, null, () => ici);
  const joue = (velocite: number): void => c.prendre({ type: 'machine_joue', tranche: BASSE, note: 36, velocite });
  expect(c.force(BASSE)).toBe(0);
  joue(127);
  expect(c.force(BASSE)).toBe(1);
  ici = 2000;
  expect(c.force(BASSE)).toBeCloseTo(0.35, 2);
  joue(0);
  ici = 2500;
  expect([c.force(BASSE), c.force(MELODIE)]).toEqual([0, 0]);
});
