// Les ondes des fûts (S303) : ce qui est demandé deux fois n'est calculé qu'une, un glissé ne laisse rien derrière lui,
// un moteur neuf refait ce qui manque. Devant le faux pont : l'onde vraie s'essaie dans le moteur, et ce qui se redessine
// quand elle arrive, dans l'app.
import { describe, expect, it } from 'vitest';

import { fausseOnde } from '../../src/interface/etat/fausse-onde';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Ondes } from '../../src/interface/etat/ondes.svelte';
import { FausseHorloge } from './horloge';

const KICK = { 'fut.modele': 4, 'fut_corps.declin': 300, 'fut_corps.accord': 50 };

async function monter() {
  const h = new FausseHorloge();
  const m = new Magasin(h);
  const ondes = new Ondes(m);
  const pont = new FauxPont();
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const demandes = () => pont.envoyes.filter((x) => x.type === 'fut_onde_lire');
  const finir = async () => {
    h.avancer(17);
    await Promise.resolve();
    await Promise.resolve();
  };
  return { ondes, pont, demandes, finir };
}

describe('ondes', () => {
  it('la même demande ne part qu’une fois', async () => {
    const { ondes, demandes, finir } = await monter();
    expect(ondes.de(0, KICK, { colonnes: 32 })).toBeNull();
    // Une valeur par défaut écrite n'en fait pas une autre.
    expect(ondes.de(0, { ...KICK, 'fut.note': 36 }, { colonnes: 32 })).toBeNull();
    await finir();
    expect(ondes.de(0, KICK, { colonnes: 32 })?.colonnes).toBe(32);
    expect(demandes()).toHaveLength(1);
  });

  it('un glissé : une place ne garde que la dernière, et montre celle d’avant en attendant', async () => {
    const { ondes, demandes, finir } = await monter();
    const de = (ms: number) => ondes.de(0, { ...KICK, 'fut_corps.declin': ms }, { place: 'loupe 0' });
    expect(de(300)).toBeNull();
    await finir();
    expect(de(300)?.juste).toBe(true);
    for (let ms = 301; ms <= 360; ms++) expect(de(ms)?.juste).toBe(false);
    await finir();
    expect(demandes()).toHaveLength(2);
    expect(de(360)).toMatchObject({ juste: true, duree: 360 });
    // Celle qui a été remplacée n'est jamais arrivée : lue de nouveau, elle se redemande.
    expect(de(330)?.juste).toBe(false);
    await finir();
    expect(de(330)?.duree).toBe(330);
  });

  it('une onde que deux endroits veulent survit au départ de l’un', async () => {
    const { ondes, finir } = await monter();
    ondes.de(0, KICK, { place: 'a' });
    ondes.de(0, KICK, { place: 'b' });
    ondes.de(1, KICK, { place: 'a' });
    await finir();
    expect(ondes.de(0, KICK, { place: 'b' })?.juste).toBe(true);
  });

  it('un moteur neuf refait ce qui n’était pas arrivé', async () => {
    const { ondes, pont, finir } = await monter();
    const muet = pont.moteur.envoyer;
    pont.moteur.envoyer = () => Promise.resolve([]);
    expect(ondes.de(2, KICK)).toBeNull();
    await finir();
    expect(ondes.de(2, KICK)).toBeNull();
    pont.moteur.envoyer = muet;
    pont.demarrer('arrete');
    expect(ondes.de(2, KICK)).toBeNull();
    await finir();
    expect(ondes.de(2, KICK)?.duree).toBe(300);
  });

  it('la fausse onde : sa crête vaut 127, une couche éteinte ne donne rien', () => {
    const m = { type: 'fut_onde_lire', jeton: 1, cle: 2, fut: 0, velocite: 127, colonnes: 64, duree: 0 } as const;
    const o = fausseOnde({ ...m, couche: 0, tranche: 255, reglages: [{ rang: 0, id: 0, valeur: 0 }] });
    expect(Math.max(...new Int8Array(o.colonnes.buffer).map((y) => Math.abs(y)))).toBe(127);
  });
});
