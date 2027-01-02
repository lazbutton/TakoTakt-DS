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
      writeFileSync(join(BUILD, '..', `compose-voir-image-${t}.txt`), `${s(cout)} ms, à ${TAILLES[t].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      expect(await b.plaintes()).toEqual([]);
    });
});
