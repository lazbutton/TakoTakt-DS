// SOUND › SOURCE (S421), devant le vrai moteur, à 844 × 390 : chaque molette du spirographe, du kaléidoscope et du boulier
// change le réglage attendu et s'annule ; la table qu'on touche devient l'onde ; OSC 2 montre ses valeurs à lui.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ETABLI_SOURCE as T, ETAPES_DU_SON } from '../../src/interface/textes/etabli-sound';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));

const a = (id: IdReglage) => ({ tranche: 0, rang: 0, id }) as const;
const TABLE = 5;

/** Ce que montre un écran, au pixel près. */
const dessin = (ecran: string): string => `document.querySelector('canvas[data-ecran="${ecran}"]').toDataURL()`;
/** Tire cette molette : le réglage change, le dessin suit, une annulation le rend, et rien d'autre n'a bougé. */
async function tourne(e: EtabliOuvert, ecran: string, molette: number, id: IdReglage, crans: number, choix = false) {
  const avant = await e.valeur(a(id));
  const morceau = await e.page<string>('JSON.stringify(window.etabliOuvert.atelier.projet.pistes[0].son.reglages)');
  const vu = await e.page<string>(dessin(ecran));
  await e.glisser(ecran, molette, crans, choix ? 22 : 5);
  const apres = await e.valeur(a(id));
  expect(apres, `${ecran}, ${id}`).not.toBe(avant);
  await e.attendre(`${ecran} suit ${id}`, `${dessin(ecran)} !== ${JSON.stringify(vu)}`);
  await e.annuler();
  expect(await e.valeur(a(id)), `${ecran}, ${id}, annulé`).toBe(avant);
  const rendu = await e.page<string>('JSON.stringify(window.etabliOuvert.atelier.projet.pistes[0].son.reglages)');
  expect(Object.entries(JSON.parse(rendu) as object).sort()).toEqual(
    Object.entries(JSON.parse(morceau) as object).sort(),
  );
}

describe('SOUND › SOURCE', () => {
  it('à 844 × 390 : les douze molettes, la table choisie en y touchant, OSC 2 et ses valeurs', async () => {
    const e = await ouvrirEtabli('source', TAILLES.iphone);
    await e.nom(ETAPES_DU_SON.source);
    expect(await e.ecrans()).toEqual(['spirographe', 'kaleidoscope']);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
    await photographier(e, 'source-iphone');

    const onde = await e.valeur(a('osc1.onde'));
    await tourne(e, 'spirographe', 0, 'osc1.onde', onde > 2 ? -1 : 1, true);
    await tourne(e, 'spirographe', 1, 'osc1.unisson', 2, true);
    await tourne(e, 'spirographe', 2, 'osc1.ecart', 20);
    await tourne(e, 'spirographe', 3, 'melange.sub', 20);

    // La table, et sa place : y toucher la prend pour onde, d'un seul geste.
    expect(onde).not.toBe(TABLE);
    await e.glisser('kaleidoscope', 1, 40);
    expect(await e.valeur(a('osc1.onde'))).toBe(TABLE);
    expect(await e.valeur(a('osc1.position'))).toBeGreaterThanOrEqual(40);
    await photographier(e, 'source-iphone-table');
    await e.annuler();
    expect([await e.valeur(a('osc1.onde')), await e.valeur(a('osc1.position'))]).toEqual([onde, 0]);
    await e.toucher('kaleidoscope', 0);
    expect(await e.valeur(a('osc1.onde'))).toBe(TABLE);
    await e.annuler();
    // La torsion vaut pour toute onde : elle ne change pas la forme.
    await tourne(e, 'kaleidoscope', 2, 'osc1.torsion', 1, true);
    await tourne(e, 'kaleidoscope', 3, 'osc1.quantite', 20);

    // OSC 2 : ses numéros restent là devant TUNE, et le boulier règle le même.
    await e.nom(T.oscs[1]);
    await e.nom(T.accord);
    expect(await e.ecrans()).toEqual(['spirographe', 'boulier']);
    expect(
      await e.page(
        `[...document.querySelectorAll('.feuillets [role=tab]')].map((b) => b.getAttribute('aria-label') + (b.getAttribute('aria-selected') === 'true' ? ' •' : ''))`,
      ),
    ).toEqual(['Osc •', 'Osc 1', 'Osc 2 •', 'Osc 3', 'Table', 'Tune •']);
    const [un, deux] = [await e.valeur(a('osc1.demi_tons')), await e.valeur(a('osc2.demi_tons'))];
    await e.glisser('boulier', 0, 7);
    expect(await e.valeur(a('osc1.demi_tons'))).toBe(un);
    expect(await e.valeur(a('osc2.demi_tons'))).toBeGreaterThanOrEqual(deux + 7);
    await photographier(e, 'source-iphone-tune');
    await e.annuler();
    await tourne(e, 'boulier', 1, 'osc2.fin', 12);
    const niveau = await e.valeur(a('melange.osc2'));
    await tourne(e, 'boulier', 2, 'melange.osc2', niveau > 50 ? -30 : 30);
    await tourne(e, 'boulier', 3, 'melange.mode', 1, true);
    await tourne(e, 'spirographe', 0, 'osc2.onde', (await e.valeur(a('osc2.onde'))) > 2 ? -1 : 1, true);
    expect(await e.debordements()).toEqual([]);
    expect(await e.cibles()).toEqual([]);
  });

  it.each(['ipad', 'mac'] as const)('%s : ses deux écrans tiennent', async (taille) => {
    const e = await ouvrirEtabli(`source-${taille}`, TAILLES[taille]);
    await e.nom(ETAPES_DU_SON.source);
    await e.nom(T.accord);
    expect(await e.ecrans()).toEqual(['spirographe', 'boulier']);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `source-${taille}`);
  });
});
