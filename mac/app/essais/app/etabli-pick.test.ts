// SOUND : le fil des étapes et PICK (S420), devant le vrai moteur, à 844 × 390. Les photos vont dans
// mac/build/etabli-photos/ : elles se regardent, à côté de mac/maquettes/etabli/SoundPick….png.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ETABLI_SOUND as T, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const ETAT = 'window.etabliOuvert';
const COUPURE = { tranche: 0, rang: 0, id: 'filtre1.coupure' } as const;

/** Les onglets, avec un point pour ceux qu'on a touchés. */
const onglets = (e: EtabliOuvert): Promise<string[]> =>
  e.page(`[...document.querySelectorAll('[data-etape]')].map((b) => b.dataset.etape + (b.dataset.touche === 'true' ? ' •' : ''))`);

describe('SOUND, le fil des étapes', () => {
  it('six onglets pour un instrument, cinq pour un kit ; un point où l’on a touché ; COMPARE rend le son d’avant tant qu’on le tient', async () => {
    const e = await ouvrirEtabli('fil', TAILLES.iphone);
    expect(await onglets(e)).toEqual(['pick', 'source', 'tone', 'shape', 'motion', 'effects']);
    await e.nom(ETAPES_DU_SON.tone);
    expect(await e.ecrans()).toEqual(['iris', 'diapason']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // Rien n'a changé : ni COMPARE ni KEEP. CUTOFF tourné, son onglet le dit, et lui seul.
    const la = (nom: string): Promise<boolean> => e.page(`window.bouton(${JSON.stringify(nom)}) !== undefined`);
    expect(await la(T.dire.comparer)).toBe(false);
    const avant = await e.valeur(COUPURE);
    await e.glisser('iris', 0, -30);
    const apres = await e.valeur(COUPURE);
    expect(apres).toBeLessThan(avant);
    expect(await onglets(e)).toEqual(['pick', 'source', 'tone •', 'shape', 'motion', 'effects']);
    await photographier(e, 'fil-iphone');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);

    // Un kit a les siennes.
    await e.piste(5);
    expect(await onglets(e)).toEqual(['kit', 'hit', 'sample', 'feel', 'effects']);
    await e.nom(ETAPES_DU_SON.hit);
    expect(await e.ecrans()).toEqual(['goutte', 'ronds']);
    await photographier(e, 'fil-iphone-kit');
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    expect(await e.page(`${ETAT}.atelier.essai`)).toBeNull();
  });
});
