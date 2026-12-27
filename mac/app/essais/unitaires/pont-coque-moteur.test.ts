// Le moteur vu d'une page (pont-coque/moteur.ts), devant une coque en mémoire : le bonjour, les pings, et ce que
// devient chaque état d'EtatMoteur quand le tuyau se ferme et se rouvre. Le temps est celui de l'essai.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { coder, VERSION_PROTOCOLE, type MsgPosition } from '../../src/gen/protocole';
import type { EtatMoteur, MessageDuMoteur } from '../../src/pont/api';
import { CADENCE, MoteurDeCoque, type Cadence } from '../../src/pont-coque/moteur';
import { CADENCE as CADENCE_DU_MAC } from '../../src/principal/moteur';
import { FausseCoque } from './pont-coque-faux';

const POSITION: MsgPosition = {
  type: 'position',
  lecture: 1,
  mesure: 2,
  temps: 1,
  pas: 3,
  pas_morceau: 39.5,
  accord: 0,
  scene: 0,
  scene_suivante: 255,
  mesure_scene: 0,
  tempo: 124,
};

interface Monte {
  coque: FausseCoque;
  moteur: MoteurDeCoque;
  etats: EtatMoteur[];
  recus: MessageDuMoteur[];
  journal: string[];
}
function monter(cadence: Partial<Cadence> = {}): Monte {
  const coque = new FausseCoque();
  const etats: EtatMoteur[] = [];
  const recus: MessageDuMoteur[] = [];
  const journal: string[] = [];
  const moteur = new MoteurDeCoque({
    tuyau: coque.tuyau,
    versionApp: '1.2.3',
    change: (e) => etats.push(e),
    recu: (m) => recus.push(m),
    journal: (t) => journal.push(t),
    cadence,
  });
  return { coque, moteur, etats, recus, journal };
}
/** Fait passer ce temps, minuteries et promesses comprises. */
const passer = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
async function pret(cadence: Partial<Cadence> = {}): Promise<Monte> {
  const m = monter(cadence);
  m.moteur.lancer();
  await passer();
  expect(m.moteur.etat.etat).toBe('pret');
  return m;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('le moteur au bout du tuyau d’une coque', () => {
  it('dit bonjour avec le secret de la coque, et le moteur répond', async () => {
    const { coque, moteur, etats } = monter();
    expect(moteur.etat).toEqual({ etat: 'attente' });
    moteur.lancer();
    // Une seule demande, même si on insiste.
    moteur.lancer();
    await passer();
    expect(coque.ouvertures).toBe(1);
    expect(coque.bonjours).toEqual([
      { type: 'bonjour', protocole: VERSION_PROTOCOLE, secret: 'un secret', app: '1.2.3' },
    ]);
    // Le bonjour est le premier octet que le moteur reçoit.
    expect(coque.ecritures).toHaveLength(1);
    expect(etats).toEqual([{ etat: 'pret', version: '9.9.9', reglages: 543, lancement: 1, apres: null }]);
  });

  it('passe ce que dit le moteur, sauf le bonjour et les pongs ; un paquet ne suit pas les trames', async () => {
    const { coque, recus } = await pret();
    const trame = coder(POSITION);
    coque.donner(trame.subarray(0, 7));
    expect(recus).toEqual([]);
    coque.donner(trame.subarray(7));
    expect(recus).toEqual([POSITION]);
    await passer(CADENCE.ping * 3);
    expect(coque.pings).toBe(3);
    expect(recus).toEqual([POSITION]);
  });

  it('envoie un lot en une écriture, au moteur de ce lancement seulement', async () => {
    const { coque, moteur } = monter();
    const note = { type: 'note', tranche: 0, note: 60, velocite: 100 } as const;
    // Pas encore de moteur : rien ne part.
    expect(moteur.envoyer([note])).toBe(false);
    moteur.lancer();
    await passer();
    const avant = coque.ecritures.length;
    expect(moteur.envoyer([note, { type: 'tout_relacher' }], 1)).toBe(true);
    expect(coque.ecritures).toHaveLength(avant + 1);
    expect(coque.recus).toEqual([note, { type: 'tout_relacher' }]);
    expect(moteur.envoyer([note], 2)).toBe(false);
    expect(coque.recus).toHaveLength(2);
  });

  it('muet au bout de quatre pings sans réponse ; un signe de vie, et il est de nouveau prêt', async () => {
    const { coque, moteur, etats } = await pret();
    coque.fige = true;
    await passer(CADENCE.ping * CADENCE.muet);
    expect(moteur.etat.etat).toBe('pret');
    await passer(CADENCE.ping);
    expect(moteur.etat).toEqual({ etat: 'muet', lancement: 1 });
    coque.fige = false;
    coque.dire(POSITION);
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 1 });
    expect(etats.map((e) => e.etat)).toEqual(['pret', 'muet', 'pret']);
    expect(coque.ouvertures).toBe(1);
  });

  it('muet vingt pings : un moteur neuf est demandé, et la coque arrête l’ancien', async () => {
    const { coque, moteur, etats, journal } = await pret();
    coque.fige = true;
    await passer(CADENCE.ping * CADENCE.tue);
    expect(coque.ouvertures).toBe(1);
    await passer(CADENCE.ping);
    // La première relance part sans attendre (la fausse horloge, elle, compte une milliseconde pour une minuterie
    // posée par une autre).
    await passer(1);
    expect(coque.ouvertures).toBe(2);
    expect(etats.slice(1)).toEqual([
      { etat: 'muet', lancement: 1 },
      { etat: 'relance', raison: 'muet', essai: 1 },
      { etat: 'pret', version: '9.9.9', reglages: 543, lancement: 2, apres: 'muet' },
    ]);
    expect(journal.join('\n')).toMatch(/engine 1 down \(muet\)/);
    expect(moteur.etat).toMatchObject({ lancement: 2 });
  });

  it('le tuyau se ferme : un moteur neuf, vide, sous un autre numéro ; vingt pings plus tard, c’est loin', async () => {
    const { coque, moteur, etats } = await pret();
    coque.tomber('killed');
    expect(moteur.etat).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
    // Ce qu'on écrit pendant ce temps est jeté sans rien dire.
    expect(moteur.envoyer([{ type: 'tout_relacher' }])).toBe(false);
    await passer();
    expect(etats.at(-1)).toEqual({ etat: 'pret', version: '9.9.9', reglages: 543, lancement: 2, apres: 'arrete' });
    expect(coque.bonjours).toHaveLength(2);
    await passer(CADENCE.ping * CADENCE.stable);
    expect(etats.at(-1)).toEqual({ etat: 'pret', version: '9.9.9', reglages: 543, lancement: 2, apres: null });
    // Le compte des relances est reparti : la suivante est de nouveau la première.
    coque.tomber();
    expect(moteur.etat).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
  });

  it('une trame illisible : on ne devine pas la suite, un autre moteur est demandé', async () => {
    const { coque, moteur, recus } = await pret();
    // Une longueur impossible, puis une trame qui serait bonne.
    coque.donner(Uint8Array.of(1, 0, 0, 0, 9));
    expect(moteur.etat).toEqual({ etat: 'relance', raison: 'protocole', essai: 1 });
    coque.dire(POSITION);
    expect(recus).toEqual([]);
    await passer();
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 2, apres: 'protocole' });
  });

  it('la coque n’a pas de moteur à donner : absent, jusqu’à « relancer »', async () => {
    const { coque, moteur, etats } = monter();
    coque.refuse = 'no engine here';
    moteur.lancer();
    await passer();
    expect(etats).toEqual([{ etat: 'absent', raison: 'introuvable', detail: 'no engine here' }]);
    // Elle ne s'acharne pas.
    await passer(60_000);
    expect(coque.ouvertures).toBe(1);
    coque.refuse = null;
    moteur.relancer();
    expect(moteur.etat).toEqual({ etat: 'relance', raison: 'introuvable', essai: 1 });
    await passer();
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 2, apres: 'introuvable' });
  });

  it('pas de bonjour à temps : elle redemande, puis renonce quand il n’y a plus de relance', async () => {
    const { coque, moteur, etats } = monter({ depart: 100, relances: [0, 10, 10] });
    coque.sansBonjour = true;
    moteur.lancer();
    await passer(1000);
    expect(coque.ouvertures).toBe(4);
    expect(etats).toEqual([
      { etat: 'relance', raison: 'depart', essai: 1 },
      { etat: 'relance', raison: 'depart', essai: 2 },
      { etat: 'relance', raison: 'depart', essai: 3 },
      { etat: 'absent', raison: 'depart', detail: 'no hello in time' },
    ]);
    // « relancer » ne vaut que pour un moteur absent, et recommence du début.
    coque.sansBonjour = false;
    moteur.relancer();
    moteur.relancer();
    await passer();
    expect(coque.ouvertures).toBe(5);
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 5 });
  });

  it('une coque qui tarde à répondre : la réponse perdue ne compte plus, seule la dernière', async () => {
    const { coque, moteur } = monter({ depart: 100 });
    coque.retenue = true;
    moteur.lancer();
    await passer(150);
    expect(coque.ouvertures).toBe(2);
    expect(coque.bonjours).toEqual([]);
    coque.retenue = false;
    coque.repondre();
    await passer();
    // Un seul bonjour : celui du moteur qui compte.
    expect(coque.bonjours).toHaveLength(1);
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 2, apres: 'depart' });
  });

  it('app derrière, rien n’est surveillé ; elle revient, et le silence repart de zéro', async () => {
    const { coque, moteur } = await pret();
    await passer(CADENCE.ping * 2);
    const pings = coque.pings;
    // La coque a mis le moteur en veille : il ne répond plus.
    coque.fige = true;
    moteur.vivre('derriere');
    await passer(CADENCE.ping * CADENCE.tue * 3);
    expect(coque.pings).toBe(pings);
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 1 });
    // « memoire » n'y change rien.
    moteur.vivre('memoire');
    await passer(CADENCE.ping * 2);
    expect(coque.pings).toBe(pings);
    coque.fige = false;
    moteur.vivre('devant');
    await passer(CADENCE.ping * CADENCE.tue * 2);
    expect(moteur.etat).toMatchObject({ etat: 'pret', lancement: 1 });
    expect(coque.ouvertures).toBe(1);
    expect(coque.pings).toBeGreaterThan(pings);
  });

  it('un plugin qui se charge a droit à un long silence (le moteur du Mac, devant la coque d’essai)', async () => {
    const { coque, moteur } = await pret();
    coque.dire({ type: 'plugin_fenetre', tranche: 0, emplacement: 0, etat: 2, pourquoi: '' });
    coque.fige = true;
    await passer(CADENCE.ping * (CADENCE.tue + 5));
    expect(moteur.etat).toEqual({ etat: 'muet', lancement: 1 });
    expect(coque.ouvertures).toBe(1);
    await passer(CADENCE.ping * CADENCE.tuePlugin);
    await passer(1);
    expect(coque.ouvertures).toBe(2);
  });

  it('surveille comme le Mac : les mêmes délais que principal/moteur.ts', () => {
    const { arret: _arret, ...duMac } = CADENCE_DU_MAC;
    void _arret;
    expect(CADENCE).toEqual(duMac);
  });
});
