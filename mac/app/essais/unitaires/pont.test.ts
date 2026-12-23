// Le pont : ce que la fenêtre envoie est vérifié d'après le protocole, et regroupé.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { MessageDeLInterface } from '../../src/pont/api';
import { Regroupeur } from '../../src/pont/regroupeur';
import { presse } from '../../src/principal/telemetrie';
import { MessageRefuse, valider } from '../../src/pont/valider';
import { FausseHorloge } from './horloge';

const CONTRATS = join(import.meta.dirname, '..', '..', '..', 'contrats');
const lire = (chemin: string): unknown => JSON.parse(readFileSync(join(CONTRATS, chemin), 'utf8'));

describe('un message de la fenêtre', () => {
  const { messages } = lire('messages.json') as {
    messages: { nom: string; vers: string; champs: { nom: string; type: string }[] }[];
  };
  const { trames } = lire('vecteurs/trames.json') as { trames: { message: { type: string }; hexa: string }[] };
  const reserves = ['bonjour', 'au_revoir', 'ping', 'exporter', 'exporter_deroule'];

  it('passe s’il est un de ceux du protocole, et donne la trame attendue', () => {
    const vus = new Set<string>();
    for (const t of trames) {
      const sorte = messages.find((m) => m.nom === t.message.type);
      if (sorte?.vers !== 'moteur' || reserves.includes(sorte.nom)) continue;
      const m = { ...t.message } as Record<string, unknown>;
      for (const c of sorte.champs) {
        if (c.type === 'octets') m[c.nom] = new Uint8Array(Buffer.from(m[c.nom] as string, 'hex'));
      }
      expect(Buffer.from(coder(valider({ ...m, intrus: 1 }))).toString('hex')).toBe(t.hexa);
      vus.add(sorte.nom);
    }
    // Chaque message que l'interface peut envoyer a sa trame dans les vecteurs : aucun n'est oublié.
    const attendus = messages.filter((m) => m.vers === 'moteur' && !reserves.includes(m.nom)).map((m) => m.nom);
    expect([...vus].sort()).toEqual(attendus.sort());
  });

  it('est refusé dans les autres cas', () => {
    const reglage = { type: 'reglage', tranche: 0, rang: 0, id: 1, valeur: 1 };
    expect(valider(reglage)).toEqual(reglage);
    const faux: unknown[] = [
      null,
      'reglage',
      {},
      { type: 'toString' },
      { type: 'position' },
      ...reserves.map((type) => ({ type, protocole: 1, secret: 'x', app: 'x', jeton: 1, chemin: '/tmp/x' })),
      { ...reglage, tranche: 256 },
      { ...reglage, tranche: -1 },
      { ...reglage, rang: 0.5 },
      { ...reglage, id: '1' },
      { ...reglage, valeur: NaN },
      { ...reglage, valeur: Infinity },
      { type: 'reglage', tranche: 0, rang: 0, id: 1 },
      { type: 'molette', tranche: 0, quoi: 0, valeur: 1e39 },
      { type: 'reglages', tranche: 0, valeurs: {} },
      { type: 'reglages', tranche: 0, valeurs: [{ rang: 0, id: 0 }] },
      { type: 'reglages', tranche: 0, valeurs: Array(65536).fill({ rang: 0, id: 0, valeur: 0 }) },
      { type: 'ds_projet', sds: [1, 2, 3] },
      { type: 'sortie', id: 'x'.repeat(65536), frequence: 0, bloc: 0 },
    ];
    for (const f of faux) expect(() => valider(f), JSON.stringify(f)?.slice(0, 80)).toThrow(MessageRefuse);
  });
});

describe('le regroupeur', () => {
  type M = { cle?: string; v: number };
  const monter = (
    presse?: (m: M) => boolean,
  ): { h: FausseHorloge; lots: { t: number; lot: M[] }[]; r: Regroupeur<M> } => {
    const h = new FausseHorloge();
    const lots: { t: number; lot: M[] }[] = [];
    const r = new Regroupeur<M>(
      (m) => m.cle ?? null,
      (lot) => lots.push({ t: h.maintenant(), lot }),
      h,
      presse,
    );
    return { h, lots, r };
  };

  it('envoie tout de suite au repos, et ce qui vient d’un même geste ensemble', () => {
    const { h, lots, r } = monter();
    r.ajouter({ v: 1 });
    r.ajouter({ v: 2 });
    expect(lots).toEqual([]);
    h.avancer(0);
    expect(lots).toEqual([{ t: 0, lot: [{ v: 1 }, { v: 2 }] }]);
  });

  it('n’envoie jamais plus de soixante lots par seconde, et finit par la dernière valeur', () => {
    const { h, lots, r } = monter();
    // Dix secondes d'un curseur qui bouge mille fois par seconde.
    for (let v = 0; v < 10_000; v++) {
      r.ajouter({ cle: 'coupure', v });
      h.avancer(1);
    }
    h.avancer(100);
    for (const { t } of lots) {
      expect(lots.filter((l) => l.t >= t && l.t < t + 1000).length).toBeLessThanOrEqual(60);
    }
    expect(lots.length).toBeGreaterThan(550);
    expect(lots.every((l) => l.lot.length === 1)).toBe(true);
    expect(lots.at(-1)?.lot).toEqual([{ cle: 'coupure', v: 9999 }]);
  });

  it('ne perd ni ne déplace ce qui ne se remplace pas', () => {
    const { h, lots, r } = monter();
    r.ajouter({ v: 0 });
    h.avancer(0);
    r.ajouter({ cle: 'a', v: 1 });
    r.ajouter({ cle: 'b', v: 2 });
    r.ajouter({ cle: 'a', v: 3 });
    r.ajouter({ v: 4 }); // un effet posé, une note…
    r.ajouter({ cle: 'a', v: 5 });
    r.ajouter({ cle: 'a', v: 6 });
    h.avancer(20);
    expect(lots[1]?.lot).toEqual([{ cle: 'a', v: 3 }, { cle: 'b', v: 2 }, { v: 4 }, { cle: 'a', v: 6 }]);
  });

  it('tient la cadence même si ses minuteries sonnent trop tôt', () => {
    const { h, lots, r } = monter();
    h.avance = 5;
    for (let v = 0; v < 1000; v++) {
      r.ajouter({ v });
      h.avancer(1);
    }
    for (const [i, l] of lots.entries()) {
      if (i > 0) expect(l.t - (lots[i - 1]?.t ?? 0)).toBeGreaterThanOrEqual(1000 / 60);
    }
  });

  it('un message pressé n’attend pas son tour, emmène ce qui attendait devant lui, et la cadence reprend après', () => {
    const { h, lots, r } = monter((m) => m.cle === undefined && m.v < 0);
    r.ajouter({ cle: 'a', v: 1 });
    h.avancer(2);
    r.ajouter({ cle: 'a', v: 2 });
    h.avancer(3);
    r.ajouter({ v: -1 });
    r.ajouter({ v: -2 });
    r.ajouter({ cle: 'a', v: 3 });
    h.avancer(0);
    expect(lots).toEqual([
      { t: 0, lot: [{ cle: 'a', v: 1 }] },
      { t: 5, lot: [{ cle: 'a', v: 2 }, { v: -1 }, { v: -2 }, { cle: 'a', v: 3 }] },
    ]);
    r.ajouter({ cle: 'a', v: 4 });
    h.avancer(10);
    expect(lots.length).toBe(2);
    h.avancer(20);
    expect(lots.at(-1)?.lot).toEqual([{ cle: 'a', v: 4 }]);
    expect((lots.at(-1)?.t ?? 0) - 5).toBeGreaterThanOrEqual(1000 / 60);
  });

  it('seuls les pads et les touches d’un contrôleur pressent : une molette, un fader, un exclusif attendent', () => {
    const dit = (...message: number[]): boolean =>
      presse({ type: 'surface_midi', entree: 'x', heure: 0, message: Uint8Array.from(message) });
    expect([dit(0x99, 36, 100), dit(0x89, 36, 0), dit(0x90, 1, 127)]).toEqual([true, true, true]);
    expect([dit(0xb0, 74, 3), dit(0xa9, 36, 50), dit(0xe0, 0, 64), dit(0xf0, 0x47, 0xf7), dit()]).toEqual(
      Array(5).fill(false),
    );
    expect(presse({ type: 'largeur', commun: 1 })).toBe(false);
  });

  it('oublie ce qui attend quand on le vide', () => {
    const { h, lots, r } = monter();
    r.ajouter({ cle: 'a', v: 1 });
    r.vider();
    h.avancer(100);
    expect(lots).toEqual([]);
    const m: MessageDeLInterface = { type: 'tout_relacher' };
    expect(valider(m)).toEqual(m);
  });
});
