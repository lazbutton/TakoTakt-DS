// Ce que la mental acid a demandé au moteur (S700), devant le vrai moteur, au doigt sur l'iPhone et à la souris sur le
// Mac : la bouche d'un filtre AOU à la place de CUTOFF, un LFO assez rapide pour s'entendre (SYNC › Fast), celui qui ne
// passe qu'une fois par note (START › Once), et le phrygien dominant. Les lois : essais/unitaires/bras-sound.test.ts ; le
// son : moteur/essais/voix/. Les photos : mac/build/aou-photos/.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { ETAT, ouvrirLesBras, toutFermerLesCoques } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer } from './bureau';

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'aou-photos');
mkdirSync(PHOTOS, { recursive: true });
const garder = (nom: string, photo: string): void => copyFileSync(photo, join(PHOTOS, `${nom}.png`));

const BASSE = 1;
const du = (id: string) => ({ tranche: BASSE, rang: 0, id: id as IdReglage });
const AOU = reglage('filtre1.type').choix.indexOf('AOU');
const DOMINANT = reglage('morceau.mode').choix.indexOf('Phryg. dom.');

afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});

describe('la bouche, le LFO rapide, la seule passe', () => {
  it('sur l’iPhone, au doigt', async () => {
    const b = await ouvrirLesBras('aou-iphone');
    await b.page(`${ETAT}.bras.choisir(${BASSE})`);
    await b.toucher('onglet sound');
    await b.toucher('groupe filtre');
    // TYPE fait le tour de ses choix, un toucher à la fois.
    for (let i = 0; i <= AOU + 1 && (await b.valeur(du('filtre1.type'))) !== AOU; i++)
      await b.toucher('réglage filtre1.type@0');
    expect(await b.valeur(du('filtre1.type'))).toBe(AOU);
    const noms = (await b.cibles()).map((q) => q.nom);
    expect(noms).toContain('réglage filtre1.bouche@0');
    expect(noms).not.toContain('réglage filtre1.coupure@0');
    await b.glisser('réglage filtre1.bouche@0', 160);
    expect(await b.valeur(du('filtre1.bouche'))).toBeGreaterThan(30);
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    garder('iphone-bouche', await b.photo('bouche'));

    await b.toucher('groupe lfo');
    const allure = async (): Promise<string> =>
      `${await b.valeur(du('lfo1.synchro'))}${await b.valeur(du('lfo1.rapide'))}`;
    for (let i = 0; i < 3 && (await allure()) !== '01'; i++) await b.toucher('réglage lfo1.synchro@0');
    expect(await allure()).toBe('01');
    for (let i = 0; i < 4 && (await b.valeur(du('lfo1.depart'))) !== 3; i++) await b.toucher('réglage lfo1.depart@0');
    expect(await b.valeur(du('lfo1.depart'))).toBe(3);
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    garder('iphone-lfo', await b.photo('lfo'));

    await b.page(`${ETAT}.atelier.regler({ tranche: 255, rang: 0, id: 'morceau.mode' }, ${DOMINANT})`);
    await b.toucher('onglet chords');
    garder('iphone-gamme', await b.photo('gamme'));
    expect(await b.hors()).toEqual([]);
  });

  it('sur le Mac, à la souris', async () => {
    const b = await ouvrirLeBureau('aou-mac', TAILLES.portable);
    const faire = (id: string, valeur: number): Promise<unknown> =>
      b.app.page(`${ICI}.atelier.regler({ tranche: ${BASSE}, rang: 0, id: '${id}' }, ${valeur})`);
    await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);
    await b.cliquer('SOUND');
    await b.cliquer('étape filtre');
    await faire('filtre1.type', AOU);
    await b.image();
    await b.tirer('réglage filtre1.bouche@0', 0, -60);
    expect(await b.valeur(du('filtre1.bouche'))).toBeGreaterThan(5);
    await new Promise((ok) => setTimeout(ok, 220));
    garder('mac-bouche', await b.photo('bouche'));
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);

    await b.cliquer('étape lfo');
    await faire('lfo1.rapide', 1);
    await faire('lfo1.synchro', 0);
    await faire('lfo1.vitesse', 2.8125);
    await faire('lfo1.depart', 3);
    await new Promise((ok) => setTimeout(ok, 220));
    await b.image();
    garder('mac-lfo', await b.photo('lfo'));
    expect([await b.hors(), await b.petites(), await b.plaintes()]).toEqual([[], [], []]);
  });
});
