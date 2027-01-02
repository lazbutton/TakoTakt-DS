// Imprimer un bras (S642), l'app devant un faux moteur : ce qu'elle lui demande, ce qu'elle range, ce qui l'en empêche, et le
// passage du vivant à l'imprimé quand un plugin manque. Les lois : src/modele/imprimer.test.ts ; devant le vrai moteur et le
// synthé d'essai : essais/app/plugin-imprime.test.ts.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { decoder, type MessageVersMoteur } from '../../src/gen/protocole';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { PRESENCE } from '../../src/interface/etat/plugins';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { ETATS_MAX, pasDe, SYNTHE } from '../../src/modele';
import type { MessageDeLInterface, MessageDuMoteur, Pont } from '../../src/pont/api';
import { FausseHorloge } from './horloge';

const ID = '54414B4F455353414953594E00000001';
const SYNTH = { id: ID, nom: 'Essai Synth', editeur: 'TakoTakt', version: '1', genres: 'Instrument', chemin: '' };
const [BASSE, BATTERIE] = [1, 4];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function monter(plus: { readonly morceaux?: Pont['morceaux'] } = {}) {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  Object.assign(pont, plus);
  const m = new Magasin(h);
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const partis = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  const dire = (...lot: MessageDuMoteur[]): void => pont.dire(lot);
  const dit = (presence: number, pourquoi = ''): void =>
    dire({ type: 'plugin_dit', tranche: BASSE, emplacement: SYNTHE, id: ID, nom: SYNTH.nom, editeur: '', presence, pourquoi } as MessageDuMoteur); // prettier-ignore
  a.faire({ op: 'poser_pas', tranche: BASSE, rang: 0, pas: [pasDe({ 'pas.actif': 1 })] });
  a.plugins.poserUnSynthe(BASSE, SYNTH);
  dit(PRESENCE.la);
  // L'état qu'on relit avant d'imprimer : le moteur le redonne tel quel.
  const repondre = (): void => {
    for (const x of partis())
      if (x.type === 'plugin_etat_lire') dire({ type: 'plugin_etat_dit', tranche: BASSE, emplacement: SYNTHE, id: ID, etat: Uint8Array.of(1, 2) }); // prettier-ignore
  };
  repondre();
  /** Demande l'impression, et rend ce que le moteur en reçoit. */
  const demander = async (tranche = BASSE) => {
    const fin = a.impressions.imprimer(tranche);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    h.avancer(50);
    const lot = pont.lots.splice(0).flatMap((l) => l.lot);
    for (const x of lot) if (x.type === 'plugin_etat_lire') dire({ type: 'plugin_etat_dit', tranche: BASSE, emplacement: SYNTHE, id: ID, etat: Uint8Array.of(1, 2) }); // prettier-ignore
    await vi.advanceTimersByTimeAsync(10);
    const ordre = [...lot, ...partis()].find((x) => x.type === 'imprimer' || x.type === 'imprimer_lettres');
    return { fin, ordre };
  };
  const boucle = (jeton: number, variation = 0, octets = Uint8Array.of(9, 9, 9)): MessageDuMoteur => ({ type: 'imprimee', jeton, variation, impulsions: 384, trames: 384_000, tete: 4400, gain: -2, octets }); // prettier-ignore
  return { a, pont, partis, dire, dit, demander, boucle, repondre };
}
const types = (l: readonly MessageDeLInterface[]): string[] => l.map((x) => x.type);

it('elle demande un rendu tout prêt, suit où il en est, et range les boucles : une seule annulation', async () => {
  const { a, dire, demander, boucle, partis } = await monter();
  const avant = a.projet;
  expect(a.impressions.avant(BASSE)).toMatchObject({ pourquoi: null });
  const { fin, ordre } = await demander();
  expect(ordre).toMatchObject({ type: 'imprimer', tranche: BASSE, variations: 1 });
  if (ordre?.type !== 'imprimer') return;
  // Le projet qu'il reçoit est entier, et son bras est au synthé.
  const messages: MessageVersMoteur[] = [];
  const v = new DataView(ordre.projet.buffer, ordre.projet.byteOffset);
  for (let i = 0; i < ordre.projet.length; i += 4 + v.getUint32(i, true)) messages.push(decoder(ordre.projet.subarray(i + 4, i + 4 + v.getUint32(i, true))) as MessageVersMoteur); // prettier-ignore
  expect([messages[0]?.type, messages.at(-1)?.type]).toEqual(['projet_debut', 'projet_fin']);
  expect(messages.filter((x) => x.type === 'plugin_etat')).toHaveLength(1);
  dire({ type: 'impression_avance', jeton: ordre.jeton, part: 0.5 });
  expect(a.impressions.enCours).toEqual({ tranche: BASSE, part: 0.5 });
  // D'une autre demande : rien.
  dire(boucle(ordre.jeton + 1), { type: 'impression_finie', jeton: ordre.jeton + 1, ok: 1, texte: '' });
  dire(boucle(ordre.jeton), { type: 'impression_finie', jeton: ordre.jeton, ok: 1, texte: '' });
  expect(await fin).toEqual({ ok: true, poids: 4 });
  expect([a.impressions.enCours, a.impressions.etat(BASSE)]).toEqual([
    null,
    { perime: false, autresNotes: false, manque: [], poids: 4 },
  ]);
  // Le bras vivant joue toujours : le moteur n'a rien de neuf à savoir.
  expect(types(partis())).toEqual([]);
  a.annuler();
  expect(a.projet.pistes).toEqual(avant.pistes.map((x, t) => (t === BASSE ? { ...x, synthe: a.projet.pistes[BASSE]?.synthe } : x))); // prettier-ignore
  a.refaire();
  a.faire({ op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'motif.octave' }, valeur: 1 });
  expect(a.impressions.etat(BASSE)?.perime).toBe(true);
  a.impressions.retirer(BASSE);
  expect(a.impressions.etat(BASSE)).toBeNull();
});

it('une lettre d’après H se demande par le message qui les porte toutes, et sa boucle se range', async () => {
  const { a, dire, demander, boucle } = await monter();
  const pas = [pasDe({ 'pas.actif': 1 })];
  a.faire({ op: 'poser_pas', tranche: BASSE, rang: 15 * 16, pas });
  a.faire({ op: 'regler', adresse: { tranche: 255, rang: 0, id: 'morceau.nb_scenes' }, valeur: 2 });
  a.faire({ op: 'regler', adresse: { tranche: 255, rang: 1, id: 'scene.variation_basse' }, valeur: 16 });
  const { fin, ordre } = await demander();
  expect(ordre).toMatchObject({ type: 'imprimer_lettres', tranche: BASSE, variations: 0b1000_0000_0000_0001 });
  if (ordre?.type !== 'imprimer_lettres') return;
  dire(boucle(ordre.jeton), boucle(ordre.jeton, 15), { type: 'impression_finie', jeton: ordre.jeton, ok: 1, texte: '' }); // prettier-ignore
  expect(await fin).toMatchObject({ ok: true });
  expect(a.projet.pistes[BASSE]?.imprime?.boucles.map((b) => b.variation)).toEqual([0, 15]);
  expect(a.impressions.etat(BASSE)).toMatchObject({ perime: false, manque: [] });
});

it('ce qui ne s’imprime pas le dit, et le morceau ne change pas', async () => {
  const { a, dire, dit, demander, boucle } = await monter();
  const avant = a.projet;
  expect(await a.impressions.imprimer(BATTERIE)).toMatchObject({ ok: false, raison: 'kit' });
  // Rien ne sonne ; le moteur échoue ; trop lourd ; arrêtée ; une seconde pendant la première.
  const jouer = async (suite: (jeton: number) => MessageDuMoteur[]): Promise<unknown> => {
    const { fin, ordre } = await demander();
    if (ordre?.type !== 'imprimer') throw new Error('pas demandé');
    expect(await a.impressions.imprimer(BASSE)).toMatchObject({ ok: false, raison: 'moteur' });
    dire(...suite(ordre.jeton));
    return fin;
  };
  const finie = (jeton: number, ok: number, texte = ''): MessageDuMoteur => ({ type: 'impression_finie', jeton, ok, texte }); // prettier-ignore
  expect(await jouer((j) => [finie(j, 1)])).toMatchObject({ raison: 'vide' });
  expect(await jouer((j) => [finie(j, 0, 'it crashed')])).toMatchObject({ raison: 'moteur', detail: 'it crashed' });
  expect(await jouer((j) => [boucle(j, 0, new Uint8Array(ETATS_MAX)), finie(j, 1)])).toMatchObject({ raison: 'lourd' });
  const { fin } = await demander();
  a.impressions.arreter();
  expect(await fin).toMatchObject({ ok: false, raison: 'arret' });
  expect([a.projet.pistes[BASSE]?.imprime, a.impressions.enCours]).toEqual([undefined, null]);
  expect(a.projet.morceau).toBe(avant.morceau);
  // Son plugin ne joue pas : rien à rendre.
  dit(PRESENCE.ecarte, 'it crashed');
  expect(a.impressions.avant(BASSE).pourquoi).toBe('plugin');
  expect(await a.impressions.imprimer(BASSE)).toMatchObject({ raison: 'plugin', detail: 'Essai Synth' });
});

it('le plugin manque : ses boucles jouent ; il revient : le bras vivant ; écarté, il ne se réessaie qu’à la demande', async () => {
  const { a, dire, dit, demander, boucle, partis } = await monter();
  const { fin, ordre } = await demander();
  if (ordre?.type !== 'imprimer') throw new Error('pas demandé');
  dire(boucle(ordre.jeton), { type: 'impression_finie', jeton: ordre.jeton, ok: 1, texte: '' });
  await fin;
  partis();
  const imprime = ['piste_imprimee', 'piste_synthe'];
  const passe = (): string[] => types(partis()).filter((t) => imprime.includes(t)).sort(); // prettier-ignore
  expect(a.impressions.joue(BASSE)).toBe(false);
  dit(PRESENCE.manque);
  expect([passe(), a.impressions.joue(BASSE)]).toEqual([imprime, true]);
  const liste = (...trouves: (typeof SYNTH)[]): MessageDuMoteur => ({ type: 'plugins_synthes', trouves });
  dire(liste());
  expect(passe()).toEqual([]);
  dire(liste(SYNTH));
  expect([passe(), a.impressions.joue(BASSE)]).toEqual([imprime, false]);
  dit(PRESENCE.ecarte, 'it crashed');
  expect(passe()).toEqual(imprime);
  dire(liste(SYNTH));
  expect(passe()).toEqual([]);
  a.plugins.chercher(true);
  expect([passe(), a.impressions.joue(BASSE)]).toEqual([imprime, false]);
  // L'écouter quand même, puis revenir : le plugin reste chargé, prêt ; seules les boucles viennent et s'en vont.
  a.impressions.ecouter(BASSE, true);
  expect([passe(), a.impressions.joue(BASSE)]).toEqual([['piste_imprimee'], true]);
  a.impressions.ecouter(BASSE, false);
  expect(passe()).toEqual(['piste_imprimee']);
});

it('sur un téléphone, il n’y a jamais de plugin : les boucles d’emblée, et le morceau qu’on enregistre garde tout', async () => {
  const { a, dire, demander, boucle, partis } = await monter({ morceaux: { suivre: () => () => undefined } as unknown as Pont['morceaux'] }); // prettier-ignore
  // (Fait ailleurs : ici, rien ne s'imprimerait.)
  expect(a.impressions.joue(BASSE)).toBe(false);
  const { ordre, fin } = await demander();
  if (ordre?.type === 'imprimer') {
    dire(boucle(ordre.jeton), { type: 'impression_finie', jeton: ordre.jeton, ok: 1, texte: '' });
    await fin;
  }
  const la = types(partis());
  expect(la.filter((t) => t === 'piste_imprimee')).toHaveLength(1);
  expect([a.impressions.joue(BASSE), a.projet.pistes[BASSE]?.synthe?.plugin?.id]).toEqual([true, ID]);
});
