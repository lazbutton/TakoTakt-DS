// Voir le son (S808) devant le vrai moteur, sous une vraie souris : les cinq vues dans SOUND, le filtre qu'on tire, ce que le
// moteur n'a pas à calculer quand personne ne regarde, et ce que coûte une image. Les photos : mac/build/compose-photos/voir-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, laDemoReprise, projetFait, regle, s } from './parcours';
import { MESURER } from './vitesse';

const PHOTOS = join(BUILD, '..', 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const SON = `${ICI}.son`;
const BASSE = 1;
/** Une basse dont tout bouge : deux LFO branchés, l'enveloppe et la force sur la coupure, un peu de résonance. */
const MORCEAU = projetFait(laDemoReprise(), [
  ...(
    [
      ['filtre1.actif', 1],
      ['filtre1.type', 0],
      ['filtre1.coupure', 900],
      ['filtre1.reso', 55],
      ['filtre1.env', 9],
      ['lfo2.forme', 4],
      ['lfo2.synchro', 1],
      ['lfo2.division', 3],
      ['lfo1.forme', 0],
      ['lfo1.vitesse', 5],
      ['env_ampli.attaque', 20],
      ['env_ampli.maintien', 60],
    ] as const
  ).map(([id, v]) => regle(BASSE, id as IdReglage, v)),
  { op: 'poser_fil', tranche: BASSE, rang: 28, fil: { source: 'lfo2', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 25, 'fil.sens': 1 } } }, // prettier-ignore
  { op: 'poser_fil', tranche: BASSE, rang: 29, fil: { source: 'lfo1', cible: 'ampli.pano', reglages: { 'fil.quantite': 30, 'fil.sens': 1 } } }, // prettier-ignore
]);
async function photo(b: BureauOuvert, nom: string): Promise<void> {
  await b.souris('mouseMoved', 4, 4, { button: 'none' });
  await new Promise((ok) => setTimeout(ok, 220));
  await b.image();
  copyFileSync(await b.photo(`voir-${nom}`), join(PHOTOS, `voir-${nom}.png`));
}
async function dansSound(b: BureauOuvert): Promise<void> {
  await b.app.page(`(${ICI}.bureau.choisir(${BASSE}), 0)`);
  await b.cliquer('SOUND');
}
async function jouer(b: BureauOuvert): Promise<void> {
  await b.cliquer('lecture');
  await b.attendre('le moteur dit l’onde', `${A}.regards.onde(${BASSE}, 2) !== null`);
}

const lire = async (b: BureauOuvert, ids: readonly IdReglage[]): Promise<number[]> => {
  const l: number[] = [];
  for (const id of ids) l.push(await b.valeur({ tranche: BASSE, rang: 0, id }));
  return l;
};

describe('les gestes, à 1440 × 900', () => {
  it('on tire le filtre : de côté ce qui l’ouvre, en hauteur la résonance, un « défaire » chacun', async () => {
    const b = await ouvrirLeBureau('voir-filtre', TAILLES.portable, { projet: MORCEAU });
    for (const lieu of ['sound', 'compose']) {
      await b.app.page(`(${ICI}.bureau.choisir(${BASSE}), ${ICI}.bureau.aller(${s(lieu)}))`);
      if (lieu === 'sound') await b.cliquer('étape filtre');
      const DEUX = ['filtre1.coupure', 'filtre1.reso'] as const;
      const [coupure, reso] = await lire(b, DEUX);
      const { l, h } = await b.ou('tirer le filtre');
      await b.tirer('tirer le filtre', l / 4, 2);
      const [c1 = 0, r1] = await lire(b, DEUX);
      // Un quart de l'axe, de 40 Hz à 16 kHz, moins les trois points du seuil : la poignée suit la souris.
      expect(Math.log(c1 / (coupure ?? 1)) / Math.log(400), lieu).toBeCloseTo((l / 4 - 3) / l, 2);
      expect(r1, lieu).toBe(reso);
      await b.cliquer('défaire');
      expect(await lire(b, DEUX), lieu).toEqual([coupure, reso]);
      await b.tirer('tirer le filtre', 2, -h / 5);
      const [c2, r2 = 0] = await lire(b, DEUX);
      expect(c2, lieu).toBe(coupure);
      expect(r2 - (reso ?? 0), lieu).toBeGreaterThan(12);
      await b.cliquer('défaire');
      expect(await lire(b, DEUX), lieu).toEqual([coupure, reso]);
      // Une voyelle n'a pas de coupure : c'est elle qu'on tire.
      await b.app.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'filtre1.type' }, 6)`);
      await b.image();
      await b.tirer('tirer le filtre', l / 4, 0);
      expect(await lire(b, ['filtre1.voyelle', 'filtre1.coupure']), lieu).toEqual([expect.closeTo(25, -1), coupure]);
      // Un filtre éteint s'allume.
      await b.app.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'filtre1.type' }, 0)`);
      await b.app.page(`${A}.regler({ tranche: ${BASSE}, rang: 0, id: 'filtre1.actif' }, 0)`);
      await b.image();
      await b.tirer('tirer le filtre', -l / 5, 0);
      expect(await lire(b, ['filtre1.actif']), lieu).toEqual([1]);
      for (let i = 0; i < 5; i++) await b.app.page(`${A}.annuler()`);
      await b.image();
      expect(await lire(b, ['filtre1.type', ...DEUX]), lieu).toEqual([0, coupure, reso]);
    }
    expect(await b.plaintes()).toEqual([]);
  });

  it('rien n’est demandé au moteur quand personne ne regarde ; un clic mène à ce qui bouge', async () => {
    const b = await ouvrirLeBureau('voir-regards', TAILLES.portable, { projet: MORCEAU });
    await b.app.page(`(${ICI}.bureau.choisir(${BASSE}), 0)`);
    const AUCUNE = 255;
    const demande = async (faire: string): Promise<[number, number]> => {
      await b.app.page(`(${faire}, 0)`);
      // Plus que ce qu'une vue garde avant de rendre son regard.
      await new Promise((ok) => setTimeout(ok, 500));
      return b.app.page(`[${A}.regards.sondes, ${A}.regards.effets]`);
    };
    const aller = (lieu: string): string => `${ICI}.bureau.aller(${s(lieu)})`;
    expect(await demande(aller('compo'))).toEqual([AUCUNE, AUCUNE]);
    expect(await demande(aller('compose'))).toEqual([BASSE, BASSE]);
    expect(await demande(`${ICI}.bureau.choisir(3)`)).toEqual([3, 3]);
    expect(await demande(`${ICI}.bureau.ouvrir('songs')`)).toEqual([AUCUNE, AUCUNE]);
    expect(await demande(`${ICI}.bureau.fermer()`)).toEqual([3, 3]);
    expect(await demande(aller('live'))).toEqual([AUCUNE, AUCUNE]);
    expect(await demande(`(${ICI}.bureau.choisir(${BASSE}), ${aller('sound')})`)).toEqual([BASSE, BASSE]);
    expect(await demande(aller('compo'))).toEqual([AUCUNE, AUCUNE]);

    await b.cliquer('SOUND');
    await b.cliquer('étape osc');
    await b.cliquer('qui lfo2 coupure');
    expect(await b.app.page(`[${SON}.etape, ${SON}.page, ${ICI}.bureau.croix]`)).toEqual(['filtre', 0, 'filtre1.coupure@0']); // prettier-ignore
    await b.cliquer('étape lfo');
    await b.cliquer('voir lfo 2');
    expect(await b.app.page(`[${SON}.etape, ${SON}.page]`)).toEqual(['lfo', 1]);
    // Le point est sur l'onde : ce que dit le moteur d'un sinus est le sinus de sa place.
    await jouer(b);
    await b.attendre('le LFO tourne', `${A}.regards.modulations(${BASSE})?.phases[1] != null`);
    const [place, vaut] = await b.app.page<[number, number]>(`(({ phases, valeurs }) => [phases[1], valeurs[1]])(${A}.regards.modulations(${BASSE}))`); // prettier-ignore
    expect(vaut).toBeCloseTo(Math.sin(2 * Math.PI * place), 1);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const t of ['petite', 'portable', 'grande'] as const)
    it(`les vues à ${TAILLES[t].join(' × ')}, et ce qu’elles coûtent`, async () => {
      const b = await ouvrirLeBureau(`voir-${t}`, TAILLES[t], { projet: MORCEAU, finesse: 2 });
      await dansSound(b);
      await jouer(b);
      for (const e of ['osc', 'filtre', 'env', 'lfo']) {
        await b.cliquer(`étape ${e}`);
        await photo(b, `${t}-${e}`);
        expect([await b.hors(), await b.petites()], e).toEqual([[], []]);
      }
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const e = ${ICI}.ecran, dit = {};
        const mesurer = ${MESURER}(e);
        for (const etape of ['osc', 'filtre', 'env', 'lfo']) {
          ${SON}.aller(etape);
          mesurer(() => {});
          const [n0, c0] = e.releve['le spectre'];
          dit['image, ' + etape] = mesurer(() => {});
          const [n1, c1] = e.releve['le spectre'];
          dit['les vues, ' + etape] = +((c1 - c0) / (n1 - n0)).toFixed(2);
        }
        return dit;
      })()`);
      await b.app.page(`${ICI}.bureau.aller('compose')`);
      await b.attendre('le moteur dit l’onde', `${A}.regards.onde(${BASSE}, 4) !== null`);
      await photo(b, `${t}-compose`);
      writeFileSync(join(BUILD, '..', `compose-voir-image-${t}.txt`), `${s(cout)} ms, à ${TAILLES[t].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      expect(await b.plaintes()).toEqual([]);
    });
});
