// Les ondes des fûts (S303) : ce qui est demandé deux fois n'est calculé qu'une, un glissé ne laisse rien derrière lui,
// un moteur neuf refait ce qui manque. Devant le faux pont : l'onde vraie s'essaie dans le moteur, et ce qui se redessine
// quand elle arrive, dans l'app.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ondeDuSample } from '../../src/interface/ecrans/batterie/onde-du-sample';
import { versBase64 } from '../../src/modele';
import { fausseOnde } from '../../src/interface/etat/fausse-onde';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { Ondes } from '../../src/interface/etat/ondes.svelte';
import { preparerLesOndes } from '../../src/interface/modes/zones/futs/kits/preparer';
import { FausseHorloge } from './horloge';

const KICK = { 'fut.modele': 4, 'fut_corps.declin': 300, 'fut_corps.accord': 50 };

async function monter() {
  const h = new FausseHorloge();
  const m = new Magasin(h);
  /** Le sample du fût, tel que le dit le morceau. */
  const sample = { cle: 's1' };
  const ondes = new Ondes(m, (_, tranche = 4) => ({ tranche, cle: sample.cle }));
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
  return { ondes, pont, demandes, finir, sample };
}

describe('ondes', () => {
  it('un autre sample est une autre onde, sans que personne ne le dise ; sans sample, la piste ne compte pas', async () => {
    const { ondes, demandes, finir, sample } = await monter();
    const joue = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
    ondes.de(1, joue);
    ondes.de(1, joue, { tranche: 4 });
    ondes.de(1, KICK, { tranche: 4 });
    ondes.de(1, KICK, { tranche: 8 });
    await finir();
    expect(demandes().map((x) => x.type === 'fut_onde_lire' && x.tranche)).toEqual([4, 255]);
    sample.cle = 's2';
    ondes.de(1, joue);
    await finir();
    expect(demandes()).toHaveLength(3);
  });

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

describe('les ondes des kits, d’avance', () => {
  afterEach(() => void vi.useRealTimers());

  it('partent une à une, jamais devant une onde qu’on attend', async () => {
    const { ondes, demandes, finir } = await monter();
    vi.useFakeTimers();
    const ligne = Array.from({ length: 8 }, (_, f) => ({
      nom: '',
      sorte: 'kit' as const,
      de: '',
      reglages: { ...KICK, 'fut_corps.declin': 100 + f },
    }));
    const arreter = preparerLesOndes(ondes, [ligne], 40, () => true);
    vi.advanceTimersByTime(650);
    expect(demandes()).toHaveLength(0);
    // La loupe en demande une : rien d'autre ne part tant qu'elle n'est pas là.
    ondes.de(0, KICK, { place: 'loupe 0' });
    vi.advanceTimersByTime(500);
    expect(ondes.occupees).toBe(true);
    await finir();
    expect(demandes()).toHaveLength(1);
    for (let k = 1; k <= 8; k++) {
      vi.advanceTimersByTime(200);
      await finir();
      expect(demandes()).toHaveLength(1 + k);
    }
    expect(ondes.de(7, ligne[7]?.reglages ?? {}, { colonnes: 40, place: 'kits 0 7' })?.juste).toBe(true);
    vi.advanceTimersByTime(500);
    await finir();
    expect(demandes()).toHaveLength(9);
    arreter();
  });
});

describe('l’onde d’un sample que le moteur n’a pas', () => {
  it('est la crête de chaque colonne, entre ses bords, à l’endroit ou à l’envers', () => {
    // Huit trames stéréo : la voie de droite est la moitié de celle de gauche.
    const trames = [16000, -8000, 4000, -2000, 1000, -500, 0, 0];
    const mots = new Int16Array(trames.flatMap((x) => [x, x / 2]));
    const e = { nom: 'a', frequence: 48000, canaux: 2 as const, octets: versBase64(new Uint8Array(mots.buffer)) };
    expect([...ondeDuSample(e, {}, 4).points]).toEqual([-63, 127, -16, 32, -4, 8, 0, 0]);
    expect([...ondeDuSample(e, { 'fut_echantillon.sens': 1 }, 4).points]).toEqual([0, 0, -4, 8, -16, 32, -63, 127]);
    // Le second quart seul : il se dessine à sa crête à lui.
    const bords = { 'fut_echantillon.debut': 25, 'fut_echantillon.fin': 50 };
    expect([...ondeDuSample(e, bords, 2).points]).toEqual([0, 127, -63, 0]);
    expect(ondeDuSample(e, {}, 4)).toBe(ondeDuSample(e, {}, 4));
  });
});
