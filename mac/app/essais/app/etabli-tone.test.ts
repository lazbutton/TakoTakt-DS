// SOUND › TONE et SHAPE (S422), devant le vrai moteur, à 844 × 390 : chaque molette de l'iris, du diapason, des montagnes
// russes et du patineur change le réglage attendu et s'annule ; le type d'un filtre se touche et s'annule.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { margeDe } from '../../src/interface/etabli/brique';
import { ETABLI_SHAPE, ETABLI_TONE, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const a = (id: IdReglage, rang = 0) => ({ tranche: 0, rang, id }) as const;
/** Ce que montre un écran, au pixel près. */
const dessin = (ecran: string): string => `document.querySelector('canvas[data-ecran="${ecran}"]').toDataURL()`;
/** Tire cette molette du côté où il y a de la place : le réglage change, le dessin suit, une annulation le rend. */
async function tourne(e: EtabliOuvert, ecran: string, molette: number, id: IdReglage, rang = 0): Promise<void> {
  const r = reglage(id);
  const choix = r.genre === 'choix';
  const avant = await e.valeur(a(id, rang));
  const vu = await e.page<string>(dessin(ecran));
  const crans = (avant > (r.min + r.max) / 2 ? -1 : 1) * (choix ? 1 : 25);
  await e.glisser(ecran, molette, crans, choix ? 22 : 5);
  const apres = await e.valeur(a(id, rang));
  expect(Math.sign(apres - avant), `${ecran}, ${id}`).toBe(Math.sign(crans));
  await e.attendre(`${ecran} suit ${id}`, `${dessin(ecran)} !== ${JSON.stringify(vu)}`);
  await e.annuler();
  expect(await e.valeur(a(id, rang)), `${ecran}, ${id}, annulé`).toBe(avant);
}

describe('SOUND › TONE et SHAPE', () => {
  it('TONE : les huit molettes, FILTER 2, le type qu’on touche', async () => {
    const e = await ouvrirEtabli('tone', TAILLES.iphone);
    await e.nom(ETAPES_DU_SON.tone);
    expect(await e.ecrans()).toEqual(['iris', 'diapason']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'tone-iphone');
    await tourne(e, 'iris', 0, 'filtre1.coupure');
    await tourne(e, 'iris', 1, 'filtre1.reso');
    await tourne(e, 'iris', 2, 'filtre1.saturation');
    await tourne(e, 'iris', 3, 'melange.bruit');
    for (const i of [0, 1, 2, 3]) await tourne(e, 'diapason', i, 'macro.valeur', 4 + i);

    const typer = async (): Promise<void> => {
      const b = await e.brique('iris');
      const m = margeDe(b.l);
      await e.doigt(b.x + m + (10 / 128) * (b.l - 2 * m), b.y + m / 2 + (7 / 64) * (b.h - m));
    };
    const type = await e.valeur(a('filtre1.type'));
    await typer();
    expect(await e.valeur(a('filtre1.type'))).toBe((type + 1) % 10);
    await e.annuler();
    expect(await e.valeur(a('filtre1.type'))).toBe(type);

    // FILTER 2 a les siens ; celui de FILTER 1 n'a pas bougé.
    await e.nom(ETABLI_TONE.filtres[1]);
    const type2 = await e.valeur(a('filtre2.type'));
    const allume = (await e.valeur(a('filtre2.actif'))) === 1;
    await typer();
    // Éteint, le premier toucher l'allume sans changer son type.
    expect(await e.valeur(a('filtre2.actif'))).toBe(1);
    expect(await e.valeur(a('filtre2.type'))).toBe(allume ? type2 + 1 : type2);
    expect(await e.valeur(a('filtre1.type'))).toBe(type);
    await e.annuler();
    await tourne(e, 'iris', 0, 'filtre2.coupure');
    await photographier(e, 'tone-iphone-2');
  });

  it('SHAPE : AMP, FILTER et MOD, puis VOICE', async () => {
    const e = await ouvrirEtabli('shape', TAILLES.iphone);
    await e.nom(ETAPES_DU_SON.shape);
    expect(await e.ecrans()).toEqual(['montagnes', 'patineur']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'shape-iphone');
    for (const [i, env] of (['env_ampli', 'env_filtre', 'env_mod'] as const).entries()) {
      await e.nom(ETABLI_SHAPE.enveloppes[i] ?? '');
      await tourne(e, 'montagnes', 0, `${env}.attaque`);
      await tourne(e, 'montagnes', 1, `${env}.declin`);
      await tourne(e, 'montagnes', 2, `${env}.maintien`);
      await tourne(e, 'montagnes', 3, `${env}.relache`);
    }
    await tourne(e, 'patineur', 0, 'melange.jeu');
    await tourne(e, 'patineur', 1, 'melange.glisse');
    await tourne(e, 'patineur', 2, 'ampli.velocite');
    await tourne(e, 'patineur', 3, 'ampli.molette');
  });

  it.each(['ipad', 'mac'] as const)(
    '%s : les quatre écrans tiennent ; le plan montre toutes les pages du son',
    async (taille) => {
      const e = await ouvrirEtabli(`tone-${taille}`, TAILLES[taille]);
      for (const etape of ['tone', 'shape'] as const) {
        await e.nom(ETAPES_DU_SON[etape]);
        expect(await e.debordements()).toEqual([]);
        await photographier(e, `${etape}-${taille}`);
      }
      await e.nom('Every page');
      const pages = await e.page<string[]>(
        `[...document.querySelectorAll('[data-mene^="sound."]')].map((b) => b.dataset.mene)`,
      );
      expect(pages).toEqual(
        // Toutes les étapes d'un instrument, celles de S423 et S424 comprises.
        [
          'Pick',
          'Source',
          'Table',
          'Tune',
          'Tone',
          'Body',
          'Shape',
          'Voice',
          'Motion',
          'Link',
          'Effects',
          'Effect',
        ].map((n) => `sound.${n}`),
      );
      await photographier(e, `plan-${taille}`);
    },
  );
});
