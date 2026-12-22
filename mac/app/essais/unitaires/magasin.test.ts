// Le magasin, relié à un faux pont qui rejoue une télémétrie écrite d'avance.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { coder, decoder } from '../../src/gen/protocole';
import { reglage } from '../../src/gen/registre';
import { FauxPont, ARRET, LECTURE } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import type { MessageDeLInterface } from '../../src/pont/api';
import { FausseHorloge } from './horloge';

const coupure = reglage('filtre1.coupure').code;
const regler = (valeur: number, tranche = 0): MessageDeLInterface => ({
  type: 'reglage',
  tranche,
  rang: 0,
  id: coupure,
  valeur,
});

async function monter(): Promise<{ h: FausseHorloge; pont: FauxPont; m: Magasin }> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  m.brancher(pont);
  await Promise.resolve();
  return { h, pont, m };
}

afterEach(() => void vi.restoreAllMocks());

describe('la télémétrie écrite d’avance', () => {
  it('est faite de vrais messages du protocole', () => {
    for (const m of [...ARRET, ...LECTURE.flat()]) {
      if (m.type === 'inconnu') throw new Error('un message inconnu');
      expect(decoder(coder(m).subarray(4))).toEqual(m);
    }
    expect(LECTURE).toHaveLength(32);
  });
});

describe('le magasin', () => {
  it('suit la lecture : position, niveaux, voix, charge', async () => {
    const { h, pont, m } = await monter();
    expect(m.moteur.etat).toBe('attente');
    expect(m.position).toBeNull();
    pont.demarrer();
    expect(m.moteur.etat).toBe('pret');
    expect(m.position?.lecture).toBe(0);
    expect(m.envoyer({ type: 'transport', lecture: 1, mesure: 0 })).toBe(true);
    h.avancer(0);
    for (let pas = 0; pas < 40; pas++) {
      pont.avancer();
      expect(m.position?.pas_morceau).toBe(pas % 32);
      expect(m.niveaux?.tranches).toHaveLength(8);
      expect(m.voix?.total).toBe(m.voix?.pistes.reduce((a, b) => a + b));
      expect(m.charge?.part).toBeGreaterThan(0);
    }
    m.envoyer({ type: 'transport', lecture: 0, mesure: 0 });
    h.avancer(20);
    expect(m.position?.lecture).toBe(0);
  });

  it('regroupe ses envois : soixante lots par seconde au plus, la dernière valeur de chaque réglage', async () => {
    const { h, pont, m } = await monter();
    pont.demarrer();
    // Une seconde de deux curseurs tirés ensemble, mille fois par seconde, et une note au milieu.
    for (let i = 0; i < 1000; i++) {
      m.envoyer(regler(100 + i), regler(5000 - i, 1));
      if (i === 500) m.envoyer({ type: 'note', tranche: 0, note: 60, velocite: 100 });
      h.avancer(1);
    }
    expect(pont.lots.length).toBeLessThanOrEqual(60);
    expect(pont.lots.length).toBeGreaterThan(50);
    h.avancer(20);
    expect(pont.envoyes.length).toBeLessThan(130);
    expect(pont.envoyes.filter((x) => x.type === 'note')).toHaveLength(1);
    expect(pont.lots.at(-1)?.lot).toEqual([regler(1099), regler(4001, 1)]);
  });

  it('redonne tout le projet à chaque moteur neuf, et oublie ce que disait l’ancien', async () => {
    const { h, pont, m } = await monter();
    let version = 0;
    m.projetEntier = () => [{ type: 'projet_debut' }, regler(++version), { type: 'projet_fin' }];
    pont.demarrer();
    h.avancer(20);
    expect(pont.lots).toEqual([{ lancement: 1, lot: [{ type: 'projet_debut' }, regler(1), { type: 'projet_fin' }] }]);
    // Il tombe avec un réglage en attente : ce réglage est dans le projet, il ne part pas deux fois.
    m.envoyer(regler(9));
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(m.position).toBeNull();
    expect(m.niveaux).toBeNull();
    expect(m.envoyer(regler(10))).toBe(false);
    h.avancer(100);
    expect(pont.lots).toHaveLength(1);
    pont.demarrer('arrete');
    h.avancer(20);
    expect(pont.lots.at(-1)).toEqual({
      lancement: 2,
      lot: [{ type: 'projet_debut' }, regler(2), { type: 'projet_fin' }],
    });
    expect(pont.lots).toHaveLength(2);
  });

  it('ne redonne rien à un moteur muet qui revient', async () => {
    const { h, pont, m } = await monter();
    m.projetEntier = () => [{ type: 'projet_debut' }, { type: 'projet_fin' }];
    pont.demarrer();
    h.avancer(20);
    pont.changer({ etat: 'muet', lancement: 1 });
    expect(m.moteur.etat).toBe('muet');
    pont.changer({ etat: 'pret', version: 'x', reglages: 1, lancement: 1, apres: null });
    h.avancer(20);
    expect(pont.lots).toHaveLength(1);
  });

  it('prend l’état d’avant son arrivée, sauf si un changement en a dit plus', async () => {
    const pont = new FauxPont();
    pont.demarrer();
    const tard = new Magasin(new FausseHorloge());
    tard.brancher(pont);
    await Promise.resolve();
    expect(tard.moteur.etat).toBe('pret');
    // La réponse à « où en es-tu ? » est partie avant que le moteur ne tombe.
    const m = new Magasin(new FausseHorloge());
    m.brancher(pont);
    pont.changer({ etat: 'relance', raison: 'muet', essai: 1 });
    await Promise.resolve();
    expect(m.moteur.etat).toBe('relance');
  });

  it('suit un export, et dit une seule fois ce que le moteur ignore', async () => {
    const journal = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { pont, m } = await monter();
    pont.demarrer();
    pont.dire([{ type: 'export_avance', part: 0.5 }]);
    expect(m.exportAvance).toBe(0.5);
    pont.dire([{ type: 'export_fini', ok: 1, chemin: 'x.wav', texte: '' }]);
    expect(m.exportAvance).toBeNull();
    expect(m.exportFini?.ok).toBe(1);
    const ignore = { type: 'ignore', quoi: 1, tranche: 0, rang: 0, id: 22 } as const;
    pont.dire([ignore, ignore]);
    expect(journal).toHaveBeenCalledTimes(1);
  });

  it('se délie', async () => {
    const pont = new FauxPont();
    const m = new Magasin(new FausseHorloge());
    const fin = m.brancher(pont);
    pont.demarrer();
    fin();
    pont.changer({ etat: 'muet', lancement: 1 });
    expect(m.moteur.etat).toBe('pret');
    expect(m.envoyer(regler(1))).toBe(false);
  });
});
