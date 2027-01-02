// Jouer le son dans LIVE (S631), devant le vrai moteur et sous une vraie souris : le pavé, les bras qu'il touche, les huit effets
// qu'on tient, les vues. Et surtout : ce qu'on tient se lâche toujours. Ce qui part au moteur se lit à la sortie de l'app.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { GESTES } from '../../src/gen/registre';
import { EFFETS_TENUS } from '../../src/modele/manettes/types';
import { DEUX_SINUS, ecouter, entendre } from './bras-sinus';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { laDemoReprise, MELODIE } from './parcours';
import type { Projet } from '../../src/modele';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.app.page('new Promise((ok) => setTimeout(ok, 250))');
  copyFileSync(await b.photo(nom), join(PHOTOS, `live-${nom}.png`));
};
const A = `${ICI}.atelier`;
const NOMS = ['BREAK', 'ROLL', 'FREEZE', 'CHOP', 'BITS', 'FLANGER', 'GRAINS', 'INFINITE'];
const numero = (id: string): number => GESTES.find((g) => g.id === id)?.n ?? -1;

async function ouvrir(
  nom: string,
  projet: Projet = laDemoReprise(),
  taille: readonly [number, number] = TAILLES.portable,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { lieu: 'compose', projet });
  await b.app.page(`(${ICI}.bureau.aller('live'), window.doses = {}, ${ICI}.magasin.suivreEnvois((m) => { if (m.type === 'live_dose') window.doses[m.geste] = m.dose; }), null)`); // prettier-ignore
  await b.image();
  return b;
}
/** Le milieu d'une cible, en points. */
const milieu = async (b: BureauOuvert, nom: string): Promise<[number, number]> => {
  const q = (await b.cibles()).find((x) => x.nom === nom);
  if (q === undefined) throw new Error(`pas de ${nom}`);
  return [q.x + q.l / 2, q.y + q.h / 2];
};
const ecrireLeReleve = (x: unknown): void => writeFileSync(join(PHOTOS, 'live-pave.txt'), `${JSON.stringify(x)}\n`);
const appuyer = async (b: BureauOuvert, nom: string, dx = 0, dy = 0): Promise<[number, number]> => {
  const [x, y] = await milieu(b, nom);
  await b.souris('mouseMoved', x + dx, y + dy, { button: 'none' });
  await b.souris('mousePressed', x + dx, y + dy);
  await b.image();
  return [x + dx, y + dy];
};
/** Ce que le moteur tient encore, par numéro de geste. */
const tenus = (b: BureauOuvert): Promise<string[]> =>
  b.app.page(`Object.keys(window.doses).filter((k) => window.doses[k] > 0)`);

describe('les huit effets', () => {
  it('se prennent à l’appui, se lâchent au lever ; de l’un à l’autre sans lever', async () => {
    const b = await ouvrir('live-huit');
    await b.cliquer('lecture');
    for (const [k, nom] of NOMS.entries()) {
      const ou = await appuyer(b, `tenir ${nom}`);
      expect(await tenus(b), nom).toEqual([String(numero(EFFETS_TENUS[k] ?? ''))]);
      if (nom === 'FREEZE' || nom === 'GRAINS') await photo(b, `tenu-${nom.toLowerCase()}`);
      await b.souris('mouseReleased', ...ou);
      expect(await tenus(b), nom).toEqual([]);
    }
    // En glissant, le suivant se prend avant que le premier se lâche.
    await appuyer(b, 'tenir CHOP');
    const la = await milieu(b, 'tenir FREEZE');
    await b.souris('mouseMoved', ...la);
    expect(await tenus(b)).toEqual([String(numero('gel'))]);
    await b.souris('mouseReleased', ...la);
    expect(await tenus(b)).toEqual([]);
    await b.sansReproche();
  });

  const LACHER: readonly (readonly [string, (b: BureauOuvert) => Promise<unknown>])[] = [
    ['la souris se lève hors de la fenêtre', async (b) => {
      await b.souris('mouseMoved', -200, -150);
      expect((await tenus(b)).length).toBe(1);
      await b.souris('mouseReleased', -200, -150);
    }],
    ['l’app passe derrière', (b) => b.app.page(`void window.dispatchEvent(new Event('blur'))`)],
    ['on va à MIX', (b) => b.app.page(`void ${ICI}.bureau.aller('mix')`)],
    ['une feuille s’ouvre', (b) => b.app.page(`void ${ICI}.bureau.ouvrir('songs')`)],
    ['un autre morceau s’ouvre', (b) => b.app.page(`void ${A}.nouveau(() => Promise.resolve(${A}.projet))`)],
  ]; // prettier-ignore
  for (const quoi of ['tenir FREEZE', 'surface'])
    it(`${quoi} se lâche quoi qu’il arrive`, async () => {
      const b = await ouvrir(`live-lache-${quoi.length}`);
      await b.cliquer('lecture');
      for (const [nom, lacher] of LACHER) {
        await b.app.page(`void ${ICI}.bureau.aller('live')`);
        await b.image();
        const ou = await appuyer(b, quoi, quoi === 'surface' ? 90 : 0);
        expect((await tenus(b)).length, nom).toBe(1);
        await lacher(b);
        await b.attendre(`${nom} : lâché`, 'Object.values(window.doses).every((d) => d === 0)');
        // Le bouton encore appuyé ne reprend rien, ni en bougeant, ni en se levant.
        await b.souris('mouseMoved', ou[0] + 12, ou[1] + 3);
        await b.souris('mouseReleased', ou[0] + 12, ou[1] + 3);
        expect(await tenus(b), nom).toEqual([]);
      }
      await b.sansReproche();
    });
});

describe('le pavé', () => {
  it('ferme la mélodie sans toucher à la basse, puis la rend', async () => {
    const b = await ouvrir('live-pave', DEUX_SINUS);
    const oreille = { page: b.app.page, attendre: b.attendre } as unknown as Parameters<typeof ecouter>[0];
    // La boucle, prise dans MIX : ici, lire jouerait le morceau, dont la première scène tait la mélodie, et celle de
    // COMPOSE se rend en arrivant dans LIVE.
    await b.app.page(`void ${ICI}.bureau.aller('mix')`);
    await b.image();
    await b.cliquer('lecture');
    await b.app.page(`void ${ICI}.bureau.aller('live')`);
    await b.image();
    await ecouter(oreille);
    await b.attendre('la lecture', `${ICI}.magasin.position?.pas_morceau > 6`);
    const avant = await entendre(oreille);
    const place = await b.app.page<number>(`${A}.placeDe(${MELODIE})`);
    await b.cliquer(`viser ${place}`);
    const q = (await b.cibles()).find((x) => x.nom === 'surface');
    const ou = await appuyer(b, 'surface', -(q?.l ?? 0) * 0.42);
    await photo(b, 'pave');
    const ferme = await entendre(oreille, 8, 14);
    await b.souris('mouseReleased', ...ou);
    const rendu = await entendre(oreille, 8, 14);
    // Ce que la basse met à elle seule dans la bande de la mélodie : fermée, il ne doit rien en rester de plus.
    await b.cliquer(`couper ${place}`);
    const seule = await entendre(oreille, 8, 14);
    await b.cliquer(`couper ${place}`);
    ecrireLeReleve({ avant, ferme, rendu, seule });
    expect(ferme.melodie).toBeLessThan(avant.melodie - 12);
    expect(ferme.melodie - seule.melodie).toBeLessThan(1);
    expect(Math.abs(ferme.basse - avant.basse)).toBeLessThan(0.1);
    expect(Math.abs(rendu.melodie - avant.melodie)).toBeLessThan(1);
    // CRUSH et BITS sont le même effet au moteur : BITS prend tout, et sans incliner.
    await b.cliquer('geste CRUSH');
    await b.souris('mouseReleased', ...(await appuyer(b, 'surface', 60, 40)));
    const bits = await appuyer(b, 'tenir BITS');
    expect(await b.app.page(`[${ICI}.live.vise('bits'), ${ICI}.live.doigt('bits')]`)).toEqual([null, { x: 0, y: 0 }]);
    await b.souris('mouseReleased', ...bits);
    await b.sansReproche();
  });
});

describe('les vues, les tailles, le hasard', () => {
  it('douze vues, une par clic ; tout tient dans la plus petite fenêtre et dans la plus grande', async () => {
    const b = await ouvrir('live-vues', laDemoReprise(), TAILLES.petite);
    await b.cliquer('lecture');
    const vues = new Set<string>();
    for (let k = 0; k < 12; k++) {
      await b.cliquer('la vue');
      vues.add(await b.app.page<string>(`localStorage.getItem('bras.vue')`));
    }
    expect(vues.size).toBe(12);
    for (const t of ['petite', 'grande'] as const) {
      await b.aLaTaille(TAILLES[t]);
      await photo(b, `entier-${t}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
    }
    await b.sansReproche();
  });

  it('trois mille gestes : aucune erreur, et rien ne reste tenu', async () => {
    const b = await ouvrir('live-tenus-hasard');
    await b.cliquer('lecture');
    const r = await b.app.page<Bilan>(hasard(Number(process.env['BUREAU_GRAINE'] ?? 64), 3000));
    expect(r.erreurs).toEqual([]);
    expect(r.dehors).toEqual([]);
    await b.app.page(`(${ICI}.ecran.souris.toutLacher(), ${ICI}.bureau.aller('mix'))`);
    await b.image();
    expect(await tenus(b)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});
