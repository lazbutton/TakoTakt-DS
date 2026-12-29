// MORE de l'iPhone debout devant le vrai moteur (S540) : le mélange d'un bras, son nom, une variante, comme il était, le
// garder ; un fichier de son sur un fût, coupé, retourné, et qu'on entend ; des gestes au hasard ; les photos.
// Les photos : mac/build/bras-photos/plus-…
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';
import { morceau } from './bras-hasard';
import { BASSE, BATTERIE, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `plus-${nom}.png`));
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore
const A = `${ETAT}.atelier`;
async function ouvrir(b: BrasOuverts, tranche: number): Promise<void> {
  await b.page(`${ETAT}.bras.choisir(${tranche})`);
  // Par TYPE, comme un doigt : le signe du bras, puis MORE.
  await b.toucher(`type du bras ${await b.page<number>(`${A}.placeDe(${tranche})`)}`);
  await b.toucher('MORE');
  expect(await b.page(`${ETAT}.bras.feuille`)).toBe('plus');
}
/** Un quart de seconde d'un sinus, 16 bits, mono, 44,1 kHz : monté au début, éteint à la fin. */
function wav(hz: number): Uint8Array {
  const n = 11_025;
  const o = Buffer.alloc(44 + 2 * n);
  o.write('RIFF', 0);
  o.writeUInt32LE(36 + 2 * n, 4);
  o.write('WAVEfmt ', 8);
  o.writeUInt32LE(16, 16);
  o.writeUInt16LE(1, 20);
  o.writeUInt16LE(1, 22);
  o.writeUInt32LE(44_100, 24);
  o.writeUInt32LE(88_200, 28);
  o.writeUInt16LE(2, 32);
  o.writeUInt16LE(16, 34);
  o.write('data', 36);
  o.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++)
    o.writeInt16LE(Math.round(20_000 * Math.sin((2 * Math.PI * hz * i) / 44_100) * (1 - i / n)), 44 + 2 * i);
  return new Uint8Array(o);
}

describe('le reste d’un bras', () => {
  it('le mélange, le nom, une variante, comme il était, le garder', async () => {
    const b = await ouvrirLesBras('plus-bras', IPHONES.pro);
    await ouvrir(b, BASSE);
    const neuf = await morceau(b);
    const v = (id: IdReglage): Promise<number> => b.valeur({ tranche: BASSE, rang: 0, id });
    await b.glisser('réglage tranche.pano', 40);
    expect(await v('tranche.pano')).toBeGreaterThan(0);
    await b.glisser('réglage tranche.envoi_echo', 40);
    expect(await v('tranche.envoi_echo')).toBeGreaterThan(0);
    await b.glisser('réglage tranche.envoi_reverbe', 40);
    expect(await v('tranche.envoi_reverbe')).toBeGreaterThan(0);
    await b.toucher('NAME');
    await b.commande('Input.insertText', { text: 'Low end' });
    for (const type of ['keyDown', 'keyUp'])
      await b.commande('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await b.image();
    expect(await b.page(`${A}.nomDe(${BASSE})`)).toBe('Low end');
    for (let i = 0; i < 4; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);

    // Une variante ; COMPARE rend le son d'avant tant qu'on le tient, et n'écrit rien.
    const son = `JSON.stringify((${A}.essai ?? ${A}.projet).pistes[${BASSE}].son.reglages)`;
    const avant = await b.page<string>(son);
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('COMPARE');
    await b.toucher('VARY');
    await b.attendre('une variante', `${son} !== ${s(avant)}`);
    const varie = await b.page<string>(son);
    const q = await b.ou('COMPARE');
    await b.doigts('touchStart', [[q.mx, q.my]]);
    await b.attendre('comme il était', `${son} === ${s(avant)}`);
    await b.doigts('touchEnd', []);
    await b.attendre('la variante', `${son} === ${s(varie)} && ${A}.essai === null`);
    await b.toucher('KEEP');
    expect(await b.page(`JSON.parse(localStorage.getItem('mes-sons') ?? '[]') !== null && localStorage.getItem('mes-sons') !== null`)).toBe(true); // prettier-ignore
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('un seul fût : son niveau s’entend, un « défaire » le rend', async () => {
    const b = await ouvrirLesBras('plus-fut', IPHONES.pro);
    await ouvrir(b, BATTERIE);
    const neuf = await morceau(b);
    // La grosse caisse, frappée seule : ce que dit le moteur de la batterie.
    const fort = async (): Promise<number> =>
      b.page(`(async () => { const { magasin, atelier } = ${ETAT}; let fort = -200;
        const fin = magasin.entendre((m) => { if (m.type === 'niveaux') fort = Math.max(fort, m.tranches[${BATTERIE}].crete_g); });
        atelier.jeu.frapper(${BATTERIE}, 0, 110, false); await new Promise((ok) => setTimeout(ok, 500));
        atelier.jeu.lever(0); fin(); await new Promise((ok) => setTimeout(ok, 700)); return fort; })()`);
    const avant = await fort();
    await b.glisser('réglage fut_couleur.volume', -60);
    const v = await b.valeur({ tranche: BATTERIE, rang: 0, id: 'fut_couleur.volume' });
    expect(v).toBeLessThan(70);
    const apres = await fort();
    expect(apres, `${avant} puis ${apres} dB`).toBeLessThan(avant - 3);
    await b.glisser('réglage fut_couleur.echo', 40);
    expect(await b.valeur({ tranche: BATTERIE, rang: 0, id: 'fut_couleur.echo' })).toBeGreaterThan(0);
    for (let i = 0; i < 2; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });

  it('un fichier de son sur un fût : chargé, entendu, coupé, retourné, défait', async () => {
    const b = await ouvrirLesBras('plus-sample', IPHONES.pro);
    await ouvrir(b, BATTERIE);
    const neuf = await morceau(b);
    // Le deuxième fût. Sans fichier, il n'y a rien à couper : c'est son niveau qu'on règle.
    await b.toucher('fût d’après');
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('réglage fut_echantillon.debut');
    b.systeme.choisir({ nom: 'Clack.wav', contenu: wav(440) });
    await b.toucher('LOAD');
    const fut = `${A}.projet.pistes[${BATTERIE}].futs[1]`;
    await b.attendre('chargé', `${fut}.echantillon?.nom === 'Clack'`);
    await b.image();
    await photo(b, 'sample');
    const charge = await morceau(b);
    const v = (id: IdReglage): Promise<number> => b.valeur({ tranche: BATTERIE, rang: 1, id });
    await b.glisser('réglage fut_echantillon.debut', 30);
    const debut = await v('fut_echantillon.debut');
    expect(debut).toBeGreaterThan(5);
    // La fin ne passe pas devant le début.
    await b.glisser('réglage fut_echantillon.fin', -330);
    expect(await v('fut_echantillon.fin')).toBeGreaterThan(debut);
    await b.toucher('réglage fut_echantillon.sens');
    await b.toucher('réglage fut_echantillon.sens');
    expect(await v('fut_echantillon.sens')).toBe(1);
    for (let i = 0; i < 3; i++) await b.toucher('défaire');
    expect(await morceau(b)).toBe(charge);
    // On l'entend, sous un pad.
    await b.page(`window.fort = -200; ${ETAT}.magasin.entendre((m) => { if (m.type === 'niveaux') window.fort = Math.max(window.fort, m.tranches[${BATTERIE}].crete_g); })`); // prettier-ignore
    await b.toucher('DONE');
    await b.toucher('onglet sound');
    await b.toucher('jouer SNARE');
    await b.attendre('il sonne', 'window.fort > -30');
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(neuf);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('à l’œil, et au hasard', () => {
  for (const nom of ['pro', 'petit'] as const)
    it(`à ${IPHONES[nom].l} × ${IPHONES[nom].h}`, async () => {
      const b = await ouvrirLesBras(`plus-photos-${nom}`, IPHONES[nom], { finesse: 3 });
      for (const [tranche, quoi] of [
        [BASSE, 'basse'],
        [BATTERIE, 'kit'],
      ] as const) {
        // prettier-ignore
        await ouvrir(b, tranche);
        await photo(b, `${quoi}-${nom}`);
        expect(await b.hors()).toEqual([]);
        expect(await b.petites()).toEqual([]);
        // Quatre cents doigts, sur tout ce qui s'y touche sauf ce qui ouvre un clavier ou un sélecteur.
        const erreurs = await b.page<string[]>(`(async () => {
          const { ecran, bras } = ${ETAT}, erreurs = []; let g = 5;
          const h = () => ((g = (g * 1103515245 + 12345) % 2147483648) / 2147483648);
          for (let i = 0; i < 400; i++) try {
            const la = ecran.cibles.filter((q) => !/^(NAME|LOAD|KEEP|onglet|le morceau|LIVE|bras|un bras|DONE|BACK)/.test(q.nom));
            const q = la[Math.floor(h() * la.length)], id = 1 + (i % 3);
            let [x, y] = [q.x + h() * q.l, q.y + h() * q.h];
            ecran.doigts.poser(id, x, y);
            for (let k = Math.floor(h() * 5); k > 0; k--) ecran.doigts.bouger(id, (x += (h() - 0.5) * 120), (y += (h() - 0.5) * 60));
            if (h() < 0.8) ecran.doigts.lever(id, h() < 0.1);
            if (i % 8 === 0) await new Promise((ok) => requestAnimationFrame(ok));
          } catch (x) { erreurs.push(String(x?.stack ?? x)); }
          ecran.doigts.toutLever(); return erreurs.slice(0, 5);
        })()`);
        expect(erreurs).toEqual([]);
        await b.page(`${ETAT}.bras.fermer()`);
        await b.toucher('onglet tracks');
      }
      expect(plaintes(b)).toEqual([]);
    });
});
