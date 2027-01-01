// Un bras branché à l'entrée, sur l'iPhone et sur le Mac, devant le vrai moteur : son entrée est un câble qui lui ramène ce qu'il
// joue (moteur/src/materiel/cable.h). Le brancher, l'entendre, lire son retard, se taire devant un larsen, l'ôter ; et ce que
// disent l'export et la DS. Les photos : mac/build/bras-photos/entree-… et mac/build/bureau-photos/entree-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ENTREE as T } from '../../src/interface/textes/bras-entree';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

afterEach(toutFermer);
afterEach(toutFermerLesCoques);

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = { bras: join(BUILD, 'bras-photos'), bureau: join(BUILD, 'bureau-photos') } as const;
for (const ou of Object.values(PHOTOS)) mkdirSync(ou, { recursive: true });
const [MELODIE, LARSEN] = [3, 2] as const;
const entree = { tranche: MELODIE, rang: 0, id: 'piste.entree' } as const;
const machine = { op: 'regler', adresse: { ...entree, id: 'piste.machine' }, valeur: 1 } as const;
/** Deux sorties MIDI, comme si des machines étaient là : rien ne part. */
const BRANCHES = {
  type: 'midi_ports',
  entrees: [],
  sorties: [{ id: 'synthe', nom: 'Synthe' }, { id: 'autre', nom: 'Autre' }], // prettier-ignore
  sortie: '',
};
/** Le moteur n'a ici ni micro ni haut-parleur : on dit à l'écran ce qu'il dirait. */
const larsen = (ou: string): string =>
  `void (${ou}.brasEntree.dite = { type: 'entree_des_bras', etat: ${LARSEN}, retard: 21, tard: 0 })`;
const ETATS = (ou: string): string =>
  `[${ou}.brasEntree.etat, ${ou}.brasEntree.retard > 1 && ${ou}.brasEntree.retard < 200]`;

describe('sur l’iPhone', () => {
  const photo = async (b: BrasOuverts, nom: string): Promise<void> => {
    await b.image();
    copyFileSync(await b.photo(nom), join(PHOTOS.bras, `entree-${nom}.png`));
  };
  it('on le branche sous les types ; SOUND dit son retard, et pourquoi il se tait', async () => {
    const b = await ouvrirLesBras('entree', IPHONES.pro);
    await b.page(`${ETAT}.bras.choisir(${MELODIE})`);
    await b.page(`${ETAT}.bras.ouvrir('type')`);
    await b.image();
    await b.toucher('type entree');
    await b.attendre('l’entrée', `${ETAT}.brasEntree.retard > 1`);
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await photo(b, 'types');
    expect(await b.valeur(entree)).toBe(1);
    await b.page(`void (${ETAT}.bras.fermer(), ${ETAT}.bras.aller('sound'))`);
    await b.image();
    expect(await b.page(ETATS(ETAT))).toEqual(['ecoute', true]);
    expect([await b.hors(), await b.petites(/^touche/)]).toEqual([[], []]);
    await b.toucher('réglage piste.entree_gain@0');
    await b.glisser('réglage piste.entree_gain@0', 20);
    expect(await b.valeur({ ...entree, id: 'piste.entree_gain' })).toBeGreaterThan(1);
    await photo(b, 'son');
    await b.page(larsen(ETAT));
    await photo(b, 'larsen');
    await b.toucher('groupe filtre');
    await photo(b, 'filtre');
    await b.toucher('défaire');
    await b.toucher('défaire');
    expect(await b.valeur(entree)).toBe(0);
    await b.attendre('l’entrée se referme', `${ETAT}.brasEntree.etat === 'fermee'`);
  });
  it.each(['pro', 'petit'] as const)(
    'il joue une machine et l’entend, et dit son retard jusqu’à l’arrêt : %s',
    async (iphone) => {
      const b = await ouvrirLesBras(`entree-machine-${iphone}`, IPHONES[iphone]);
      await b.page(`${ETAT}.atelier.claviers.prendre(${JSON.stringify(BRANCHES)})`);
      await b.page(`void (${ETAT}.bras.choisir(${MELODIE}), ${ETAT}.bras.aller('sound'))`);
      await b.page(`void ${ETAT}.brasEntree.brancher(${MELODIE})`);
      await b.attendre('l’entrée', `${ETAT}.brasEntree.retard > 1`);
      await b.page(`${ETAT}.atelier.faireJouer()`);
      await b.attendre('elle joue', `${ETAT}.atelier.joue`);
      await b.page(`${ETAT}.atelier.faire(${JSON.stringify(machine)})`);
      await b.attendre('en retard', `${ETAT}.brasEntree.tard > 1`);
      for (const groupe of ['machine', 'entree']) {
        await b.toucher(`groupe ${groupe}`);
        await photo(b, `deux-${iphone}-${groupe}`);
        expect([await b.hors(), await b.petites(/^touche/)], groupe).toEqual([[], []]);
      }
      await b.page(`${ETAT}.atelier.basculerLecture()`);
      await b.attendre('à sa place', `!${ETAT}.atelier.joue && ${ETAT}.brasEntree.tard === 0`);
      await photo(b, `deux-${iphone}-place`);
    },
  );
});

describe('sur le Mac', () => {
  const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
    await b.app.page('new Promise((ok) => setTimeout(ok, 250))');
    copyFileSync(await b.photo(nom), join(PHOTOS.bureau, `entree-${nom}.png`));
  };
  it('USE THE INPUT le branche, REMOVE lui rend ses voix ; EXPORT et la DS le disent avant', async () => {
    const b = await ouvrirLeBureau('entree', TAILLES.portable);
    await b.app.page(`void (${ICI}.atelier.choisirPiste(${MELODIE}), ${ICI}.bureau.aller('sound'))`);
    await b.image();
    await b.cliquer('étape osc');
    await b.cliquer('jouer l’entrée');
    await b.attendre('l’entrée', `${ICI}.brasEntree.retard > 1`);
    await b.cliquer('étape entree');
    expect(await b.valeur(entree)).toBe(1);
    expect(await b.hors()).toEqual([]);
    await photo(b, 'son');
    await b.app.page(larsen(ICI));
    await photo(b, 'larsen');
    await b.app.page(`${ICI}.bureau.ouvrir('type')`);
    await photo(b, 'types');
    await b.app.page(`void (${ICI}.bureau.fermer(), ${ICI}.bureau.ouvrir('export'))`);
    await photo(b, 'export');
    await b.app.page(`void (${ICI}.bureau.fermer(), ${ICI}.bureau.ouvrir('ds'))`);
    await photo(b, 'ds');
    await b.app.page(`void (${ICI}.bureau.fermer(), ${ICI}.bureau.aller('sound'))`);
    await b.image();
    await b.cliquer('ôter l’entrée');
    expect(await b.valeur(entree)).toBe(0);
    expect(await b.plaintes()).toEqual([]);
    expect(T.oter).toBe('REMOVE');
  });
  it('il joue une machine et l’entend : USE THE INPUT est à l’étape MACHINE ; en retard, puis à sa place', async () => {
    const b = await ouvrirLeBureau('entree-machine', TAILLES.petite);
    await b.app.page(`void (${ICI}.atelier.choisirPiste(${MELODIE}), ${ICI}.bureau.aller('sound'))`);
    await b.image();
    await b.cliquer('étape osc');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await photo(b, 'osc-petite');
    await b.app.page(`${ICI}.atelier.faireJouer()`);
    await b.attendre('elle joue', `${ICI}.atelier.joue`);
    await b.cliquer('une machine');
    await photo(b, 'machine-seule');
    await b.cliquer('jouer l’entrée');
    await b.attendre('en retard', `${ICI}.brasEntree.tard > 1`);
    await b.cliquer('étape entree');
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    await photo(b, 'deux-tard');
    await b.app.page(`${ICI}.atelier.basculerLecture()`);
    await b.attendre('à sa place', `!${ICI}.atelier.joue && ${ICI}.brasEntree.tard === 0`);
    await photo(b, 'deux-place');
    await b.cliquer('étape machine');
    await photo(b, 'deux-machine');
    expect(await b.hors()).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
  it('tient dans la plus petite fenêtre', async () => {
    const b = await ouvrirLeBureau('entree-petite', TAILLES.petite);
    await b.app.page(`void (${ICI}.atelier.choisirPiste(${MELODIE}), ${ICI}.bureau.aller('sound'))`);
    await b.app.page(`void ${ICI}.brasEntree.brancher(${MELODIE})`);
    await b.attendre('l’entrée', `${ICI}.brasEntree.retard > 1`);
    await b.cliquer('étape entree');
    expect(await b.hors()).toEqual([]);
    await photo(b, 'petite');
    await b.app.page(`${ICI}.bureau.ouvrir('type')`);
    expect(await b.hors()).toEqual([]);
    await photo(b, 'types-petite');
  });
});
