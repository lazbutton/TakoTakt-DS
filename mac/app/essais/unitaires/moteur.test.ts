// L'app et son moteur : lancé, surveillé, relancé, arrêté. Le moteur est le faux
// (essais/app/faux-moteur.ts) : un vrai processus, la vraie prise, sans aucun son. À la fin, le vrai, sans carte son et
// devant de faux ports : l'ordre de ses adieux.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { EtatMoteur, MessageDuMoteur } from '../../src/pont/api';
import { Moteur, type Cadence } from '../../src/principal/moteur';
import { attendreLaFin, vivant } from '../app/processus';
import { BUILD, dossierDEssai, FAUX_MOTEUR } from './dossier';

const DOSSIER = dossierDEssai('moteur');
let n = 0;
const enCours: Moteur[] = [];

interface Suivi {
  moteur: Moteur;
  etats: EtatMoteur[];
  recus: MessageDuMoteur[];
  /** Attend que cette condition soit vraie. */
  quand(voir: () => boolean): Promise<void>;
  journal(): Record<string, unknown>[];
}

function monter(panne: string | null = null, cadence: Partial<Cadence> = {}, programme = FAUX_MOTEUR): Suivi {
  const journal = join(DOSSIER, `journal-${++n}`);
  process.env['FAUX_JOURNAL'] = journal;
  if (panne === null) delete process.env['FAUX_PANNE'];
  else process.env['FAUX_PANNE'] = panne;
  const etats: EtatMoteur[] = [];
  const recus: MessageDuMoteur[] = [];
  const moteur = new Moteur({
    programme,
    versionApp: '1',
    sansSon: true,
    change: (e) => etats.push(e),
    recu: (m) => recus.push(m),
    cadence: { ping: 20, relances: [0, 0, 0], ...PATIENT, ...cadence },
  });
  enCours.push(moteur);
  return {
    moteur,
    etats,
    recus,
    async quand(voir) {
      // Une attente qui échoue finit, et dit où en était le moteur.
      for (let t = 0; !voir(); t++) {
        if (t > 4000) throw new Error(`rien ne vient : ${JSON.stringify(etats)}`);
        await new Promise((suite) => setTimeout(suite, 5));
      }
    },
    journal: () =>
      existsSync(journal)
        ? readFileSync(journal, 'utf8')
            .trim()
            .split('\n')
            .map((l) => JSON.parse(l) as Record<string, unknown>)
        : [],
  };
}
/** Pour les essais qui n'y touchent pas : un Mac très chargé ne doit pas faire croire à un silence. */
const PATIENT = { muet: 100_000, tue: 200_000, stable: 100_000, depart: 60_000 };
const genres = (s: Suivi): string[] => s.etats.map((e) => e.etat);

afterEach(async () => {
  await Promise.all(enCours.splice(0).map((m) => m.arreter()));
});

describe('le moteur', { timeout: 60_000 }, () => {
  it('se lance, parle, et s’arrête sans rien laisser', async () => {
    const s = monter();
    s.moteur.lancer();
    s.moteur.lancer(); // sans effet : il y en a déjà un
    await s.quand(() => s.moteur.etat.etat === 'pret');
    expect(s.etats).toEqual([{ etat: 'pret', version: '0.0.0-faux', reglages: 495, lancement: 1, apres: null }]);
    await s.quand(() => s.recus.length >= 4);
    expect(s.recus[0]?.type).toBe('position');
    // Un lot part en une fois, dans l'ordre.
    expect(
      s.moteur.envoyer([
        { type: 'note', tranche: 1, note: 40, velocite: 100 },
        { type: 'note', tranche: 1, note: 40, velocite: 0 },
      ]),
    ).toBe(true);
    // Un lot écrit pour un autre moteur est jeté.
    expect(s.moteur.envoyer([{ type: 'tout_relacher' }], 7)).toBe(false);
    const pid = s.moteur.pid ?? 0;
    const prise = s.moteur.dossierDePrise ?? '';
    expect(existsSync(prise)).toBe(true);
    await s.moteur.arreter();
    expect(vivant(pid)).toBe(false);
    expect(existsSync(prise)).toBe(false);
    expect(s.moteur.envoyer([{ type: 'tout_relacher' }])).toBe(false);
    expect(genres(s)).toEqual(['pret']);
    const faits = s.journal();
    expect(faits.map((f) => f['fait'])).toEqual(['lance', 'bonjour', 'recu', 'recu', 'au_revoir']);
    expect(faits[0]?.['args']).toContain('--sans-son');
    expect(faits[1]?.['juste']).toBe(true);
  });

  it('tué, il est relancé, et l’état dit pourquoi ; puis on n’en parle plus', async () => {
    const s = monter(null, { stable: 3 });
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'pret');
    const premier = s.moteur.pid ?? 0;
    process.kill(premier, 'SIGKILL');
    await s.quand(() => s.moteur.etat.etat === 'pret' && s.moteur.pid !== premier);
    expect(s.etats[1]).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(s.etats[2]).toMatchObject({ etat: 'pret', lancement: 2, apres: 'arrete' });
    await s.quand(() => s.etats.length === 4);
    expect(s.etats[3]).toMatchObject({ etat: 'pret', lancement: 2, apres: null });
  });

  it('qui tombe à chaque fois : l’app renonce, et recommence quand on le lui demande', async () => {
    for (const [panne, raison] of [
      ['depart', 'arrete'],
      ['bonjour', 'arrete'],
      ['illisible', 'protocole'],
    ] as const) {
      const s = monter(panne);
      s.moteur.lancer();
      await s.quand(() => s.moteur.etat.etat === 'absent');
      expect(genres(s)).toEqual(['relance', 'relance', 'relance', 'absent']);
      expect(s.moteur.etat).toMatchObject({ raison });
      expect(s.journal().filter((f) => f['fait'] === 'lance')).toHaveLength(4);
      delete process.env['FAUX_PANNE'];
      s.moteur.relancer();
      await s.quand(() => s.moteur.etat.etat === 'pret');
      expect(s.moteur.etat).toMatchObject({ lancement: 5 });
    }
  });

  it('qui se tait parce qu’un plugin se charge a plus de temps, mais pas toujours', async () => {
    const s = monter('charge', { muet: 3, tue: 10, tuePlugin: 40, relances: [] });
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'absent');
    expect(genres(s)).toEqual(['pret', 'muet', 'absent']);
    expect(s.moteur.etat).toMatchObject({ raison: 'muet', detail: expect.stringContaining('40 pings') as string });
  });

  it('qui se tait est dit muet, puis tué et relancé', async () => {
    const s = monter('fige', { muet: 3, tue: 10, relances: [0] });
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'absent');
    expect(genres(s)).toEqual(['pret', 'muet', 'relance', 'pret', 'muet', 'absent']);
    expect(s.etats[2]).toMatchObject({ raison: 'muet' });
    for (const f of s.journal()) expect(await attendreLaFin(f['pid'] as number)).toBe(true);
  });

  it('qui se tait un moment puis revient n’est pas relancé', async () => {
    const s = monter(null, { muet: 5 });
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'pret');
    const pid = s.moteur.pid ?? 0;
    process.kill(pid, 'SIGSTOP');
    await s.quand(() => s.moteur.etat.etat === 'muet');
    process.kill(pid, 'SIGCONT');
    await s.quand(() => s.moteur.etat.etat === 'pret');
    expect(s.moteur.pid).toBe(pid);
    expect(s.moteur.etat).toMatchObject({ lancement: 1 });
  });

  it('qui ne dit jamais bonjour est tué', async () => {
    const s = monter('sourd', { depart: 1500, relances: [] });
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'absent');
    expect(s.moteur.etat).toMatchObject({ raison: 'depart' });
  });

  it('qui manque : l’app le dit aussitôt, sans insister', async () => {
    const s = monter(null, {}, '/nulle/part/atelier-moteur');
    s.moteur.lancer();
    await s.quand(() => s.moteur.etat.etat === 'absent');
    expect(s.etats).toHaveLength(1);
    expect(s.moteur.etat).toMatchObject({ raison: 'introuvable' });
  });

  it('s’arrête à n’importe quel moment : au lancement, figé, ou entre deux relances', async () => {
    const lance = monter();
    lance.moteur.lancer();
    const pid = lance.moteur.pid ?? 0;
    await lance.moteur.arreter();
    expect(vivant(pid)).toBe(false);

    const fige = monter(null, { arret: 50 });
    fige.moteur.lancer();
    await fige.quand(() => fige.moteur.etat.etat === 'pret');
    const autre = fige.moteur.pid ?? 0;
    process.kill(autre, 'SIGSTOP');
    await fige.moteur.arreter();
    expect(vivant(autre)).toBe(false);

    const entre = monter('depart', { relances: [3_600_000] });
    entre.moteur.lancer();
    await entre.quand(() => entre.moteur.etat.etat === 'relance');
    await entre.moteur.arreter();
    entre.moteur.lancer();
    expect(entre.journal().filter((f) => f['fait'] === 'lance')).toHaveLength(1);
    expect(genres(entre)).toEqual(['relance']);
  });
});

describe('le vrai moteur, devant de faux ports', { timeout: 120_000 }, () => {
  it('ses adieux sortent de l’app avant que son entrée ne se ferme, même s’il a du retard à lire', async () => {
    // En partant, l'app éteint les contrôleurs : ses adieux et l'au revoir, puis l'entrée standard du moteur fermée. Une
    // prise ne prend que quelques kilo-octets d'avance : devant un moteur qui n'a pas fini de lire, les adieux attendent
    // dans l'app. L'entrée fermée dans le même geste, il apprenait le départ sans les avoir, et finissait les pads
    // allumés (grille-duo, « quitter l'app éteint les deux appareils », sur la machine de la CI le 24 décembre 2026).
    const ports = join(DOSSIER, `ports-${++n}`);
    mkdirSync(ports, { recursive: true });
    writeFileSync(join(ports, 'ports.txt'), 's\tlampes\tUn appareil\n');
    // Le vrai, avec une option de plus : celui que lance l'app n'en sait rien (essais/app/faux-ports.ts).
    const programme = join(ports, 'moteur.sh');
    const vrai = join(BUILD, 'moteur', 'atelier-moteur');
    writeFileSync(programme, `#!/bin/sh\nexec "${vrai}" "$@" --faux-midi "${ports}"\n`, { mode: 0o755 });
    const recus: MessageDuMoteur[] = [];
    const moteur = new Moteur({
      programme,
      versionApp: '1',
      sansSon: true,
      change: () => undefined,
      recu: (m) => recus.push(m),
      adieux: () => [{ type: 'midi_envoyer', id: 'lampes', messages: Uint8Array.from([0x90, 0x01, 0x00]) }],
      // Arrêté un moment, il ne doit être ni dit muet ni tué.
      cadence: { ...PATIENT, arret: 100_000 },
    });
    enCours.push(moteur);
    const quand = async (voir: () => boolean): Promise<void> => {
      for (let t = 0; !voir(); t++) {
        if (t > 4000) throw new Error(`rien ne vient : ${JSON.stringify(moteur.etat)}`);
        await new Promise((suite) => setTimeout(suite, 5));
      }
    };
    moteur.lancer();
    await quand(() => moteur.etat.etat === 'pret');
    moteur.envoyer([{ type: 'midi_lire' }]);
    await quand(() => recus.some((m) => m.type === 'midi_ports' && m.sorties.length === 1));

    const pid = moteur.pid ?? 0;
    process.kill(pid, 'SIGSTOP'); // le nôtre, par son numéro : il ne lit plus rien
    // Bien plus que la prise n'en garde : la suite attend dans l'app.
    const LAMPES = 4000;
    const allumer = Uint8Array.from(Array.from({ length: 30 }, (_, i) => [0x90, i, 0x7f]).flat());
    moteur.envoyer(Array.from({ length: LAMPES }, () => ({ type: 'midi_envoyer', id: 'lampes', messages: allumer })));
    const arret = moteur.arreter();
    // Tout ce que l'app fait d'elle-même, elle l'a fait.
    for (let i = 0; i < 50; i++) await new Promise((suite) => setImmediate(suite));
    process.kill(pid, 'SIGCONT');
    // Le moteur repart seul, sans que l'app ait la main pour lui écrire la suite : s'il sait déjà qu'elle est partie, il
    // finit ici. Une demi-seconde au plus ; au-delà, c'est qu'il attend la suite, comme il se doit.
    const sommeil = new Int32Array(new SharedArrayBuffer(4));
    for (let t = 0; t < 100 && vivant(pid); t++) Atomics.wait(sommeil, 0, 0, 5);
    await arret;
    expect(vivant(pid)).toBe(false);
    const dits = readFileSync(join(ports, 'dit.txt'), 'utf8')
      .trim()
      .split('\n')
      .map((l) => l.split('\t'));
    const envois = dits.filter(([quoi]) => quoi === 'envoi').map(([, , , port, octets]) => [port, octets]);
    expect(envois).toHaveLength(LAMPES + 1);
    // Ses derniers mots : tout éteint.
    expect(envois.at(-1)).toEqual(['lampes', '900100']);
  });
});
