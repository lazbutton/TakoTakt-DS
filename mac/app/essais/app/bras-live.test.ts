// TOUCH et les gestes tenus de LIVE, devant le vrai moteur (S531) : un bras visé change, les autres non ; rien ne reste tenu
// quoi qu'il arrive au doigt, à la page ou au téléphone, lu au son qui sort ; des gestes au hasard à plusieurs doigts. Les
// photos : mac/build/bras-photos/live-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { LIVE as T } from '../../src/interface/textes/bras-live';
import type { Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type Doigt, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { DEUX_SINUS, ecouter, entendre, type Entendu } from './bras-sinus';
import { BASSE, BATTERIE } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `live-${nom}.png`));
};

async function ouvrir(nom: string, iphone: IPhone = IPHONES.pro, projet?: Projet): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, projet === undefined ? {} : { projet });
  await b.page(`${ETAT}.bras.aller('touch')`);
  await b.image();
  return b;
}
/** Un point de la surface, de 0 à 1 vers la droite et vers le haut. */
async function point(b: BrasOuverts, u: number, v: number, id = 1): Promise<Doigt> {
  const q = await b.ou('surface');
  const s = q.l / 256;
  return [q.x + (12 + 232 * u) * s, q.y + q.h / 2 - 4 * s + (q.h / 2 - 20 * s) * (1 - 2 * v), id];
}
const tenir = (nom: string): string => `tenir ${nom}`;
const DOSES = `Object.values(${ETAT}.live.doses)`;

describe('le doigt sur le son', () => {
  it('un bras visé change, les autres non ; le doigt levé, tout revient', async () => {
    const b = await ouvrir('live-viser', IPHONES.pro, DEUX_SINUS);
    expect([await b.hors(), await b.petites()]).toEqual([[], []]);
    const avant = await morceau(b);
    await ecouter(b);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 4`);
    const rien = await entendre(b);
    expect(Math.min(rien.basse, rien.melodie)).toBeGreaterThan(-45);
    const dits: string[] = [];
    const dire = (quoi: string, e: Entendu): readonly [number, number] => {
      const d = [e.basse - rien.basse, e.melodie - rien.melodie] as const;
      dits.push(`${quoi} : la basse ${d[0].toFixed(1)} dB, la mélodie ${d[1].toFixed(1)} dB`);
      return d;
    };
    const [BRIGHT, DARK] = [[1, 0.2], [0.1, 0.2]] as const; // prettier-ignore
    const mesurer = async (quoi: string, [u, v]: readonly [number, number]): Promise<readonly [number, number]> => {
      await b.doigts('touchStart', [await point(b, u, v)]);
      const e = await entendre(b);
      await b.doigts('touchEnd', []);
      return dire(quoi, e);
    };
    // Rien de choisi : tout ce qui sort. BRIGHT ôte le grave, DARK l'aigu.
    const tout = await mesurer('rien de visé, DARK', DARK);
    expect([Math.abs(tout[0]) < 2, tout[1] < -20]).toEqual([true, true]);
    expect((await mesurer('rien de visé, BRIGHT', BRIGHT))[0]).toBeLessThan(-20);
    // La Basse seule visée : BRIGHT la fait taire ; DARK n'ôte plus rien à la Mélodie.
    await b.toucher('viser 2');
    const elle = await mesurer('la Basse visée, BRIGHT', BRIGHT);
    expect([elle[0] < -20, Math.abs(elle[1]) < 1]).toEqual([true, true]);
    const autre = await mesurer('la Basse visée, DARK', DARK);
    expect([Math.abs(autre[0]) < 2, Math.abs(autre[1]) < 1]).toEqual([true, true]);
    // On change de bras sous le doigt posé.
    await b.doigts('touchStart', [await point(b, ...BRIGHT)]);
    await b.page(`(() => { const e = ${ETAT}.ecran; for (const n of ['viser 2', 'viser 4']) {
      const q = e.cibles.find((c) => c.nom === n); e.doigts.poser(9, q.x + 5, q.y + 5); e.doigts.lever(9); } })()`);
    const passe = dire('passée à la Mélodie sous le doigt, BRIGHT', await entendre(b));
    expect(Math.abs(passe[0])).toBeLessThan(2);
    await b.doigts('touchEnd', []);
    const apres = dire('le doigt levé', await entendre(b));
    expect(Math.max(...apres.map(Math.abs))).toBeLessThan(1);
    writeFileSync(join(PHOTOS, 'live-viser.txt'), `${dits.join('\n')}\n`);
    expect(await morceau(b)).toBe(avant);
  });

  it('rien ne reste tenu, quoi qu’il arrive : lu au son', { timeout: 110_000 }, async () => {
    const b = await ouvrir('live-lache', IPHONES.pro, DEUX_SINUS);
    await ecouter(b);
    const avant = await morceau(b);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 4`);
    const rien = await entendre(b);
    expect([rien.pisteBasse > -40, rien.batterie < -100]).toEqual([true, true]);
    const evenement = (nom: string): Promise<unknown> => b.page(`void window.dispatchEvent(new Event('${nom}'))`);
    const revenir = async (): Promise<void> => {
      await b.page(`${ETAT}.bras.aller('touch')`);
      await b.image();
    };
    const partir: readonly (readonly [string, () => Promise<unknown>])[] = [
      ['levé', () => b.doigts('touchEnd', [])],
      ['sorti de l’écran', () => b.doigts('touchMove', [1, 2, 3, 4].map((id) => [-60, 2000, id] as const)).then(() => b.doigts('touchEnd', []))], // prettier-ignore
      ['repris par le système', () => b.doigts('touchCancel', [])],
      ['la page sans la main', () => evenement('blur')],
      ['la page quittée', () => evenement('pagehide')],
      ['une notification, l’app derrière', () => b.vie('derriere').then(() => b.vie('devant'))],
      ['un autre onglet', () => b.page(`${ETAT}.bras.aller('steps')`)],
      ['COMPO', () => b.page(`${ETAT}.bras.passerEn('compo')`)],
      ['une feuille', () => b.page(`${ETAT}.bras.ouvrir('type')`)],
      ['le téléphone tourné', () => b.tourner(true).then(() => b.tourner(false)).then(() => b.attendre('les bras', `${ETAT}?.ecran.images > 0`))], // prettier-ignore
    ];
    const dits: string[] = [];
    for (const [quoi, faire] of partir) {
      const q = await Promise.all([T.tenus.break[0], T.tenus.roll[0], T.tenus.wash[0]].map((n) => b.ou(tenir(n))));
      // BREAK, ROLL, WASH, et le doigt au bout de DARK : la Basse se tait, la caisse roule, l'aigu s'en va.
      await b.doigts('touchStart', [await point(b, 0.05, 0.2), ...q.map((x, i) => [x.mx, x.my, i + 2] as const)]);
      const tenu = await entendre(b, 5, 6);
      expect([quoi, tenu.pisteBasse < -100, tenu.batterie > -40, tenu.melodie < rien.melodie - 12]).toEqual([quoi, true, true, true]); // prettier-ignore
      await faire();
      // Les doigts sont encore posés, eux, quand c'est la page qui est partie : ils ne tiennent plus rien.
      const l = await entendre(b, 5, 12);
      const ecart = Math.max(Math.abs(l.basse - rien.basse), Math.abs(l.melodie - rien.melodie));
      dits.push(`${quoi} : à ${ecart.toFixed(1)} dB d'avant, la batterie à ${l.batterie.toFixed(0)}`);
      expect([quoi, ecart < 3, l.batterie < -100]).toEqual([quoi, true, true]);
      await b.doigts('touchCancel', []).catch(() => undefined);
      await revenir();
    }
    // STUTTER et WASH tournent sans fin sur ce qu'ils ont pris : rendus et la lecture arrêtée, plus rien ne sort.
    const deux = await Promise.all([T.tenus.stutter[0], T.tenus.wash[0]].map((n) => b.ou(tenir(n))));
    await b.doigts('touchStart', deux.map((x, i) => [x.mx, x.my, i + 1] as const)); // prettier-ignore
    await entendre(b, 4, 4);
    await b.page(`${ETAT}.atelier.arreter()`);
    expect((await entendre(b, 5, 20)).sortie).toBeGreaterThan(-60);
    await b.doigts('touchEnd', []);
    await b.attendre('le silence', 'window.C.length > 0 && Math.max(...window.C.at(-1)) < -100', 20_000);
    writeFileSync(join(PHOTOS, 'live-lache.txt'), `${dits.join('\n')}\n`);
    expect(await morceau(b)).toBe(avant);
  });

  it('se sent : un pas posé, un trait, une scène qui part, un geste tenu ; ni un pas ôté, ni ce qu’on a coupé', async () => {
    const b = await ouvrir('live-vibration');
    let avant = b.vibrations();
    const senties = (): number => {
      const n = b.vibrations() - avant;
      avant += n;
      return n;
    };
    await b.toucher(tenir(T.tenus.wash[0]));
    expect(['tenu', senties()]).toEqual(['tenu', 1]);
    await b.page(`${ETAT}.bras.choisir(${ETAT}.atelier.places[0])`);
    await b.toucher('onglet scenes');
    await b.toucher('COMPO');
    await b.toucher('onglet steps');
    senties();
    const vide = await b.page<number>(
      `${ETAT}.atelier.projet.pistes[${ETAT}.atelier.piste].pas.findIndex((p) => p.reglages['pas.actif'] !== 1) + 1`,
    );
    await b.toucher(`pas ${vide}`);
    expect(['posé', senties()]).toEqual(['posé', 1]);
    await b.toucher(`pas ${vide}`);
    expect(['ôté', senties()]).toEqual(['ôté', 0]);
    // Un trait sur la grille : une fois, si long qu'il soit.
    await b.page(`${ETAT}.bras.choisir(${BATTERIE})`);
    await b.image();
    await b.glisser('grille', 90, 1);
    expect(senties()).toBeLessThanOrEqual(1);
    // Une scène demandée : rien au toucher, une fois quand elle part ; renoncer ne dit rien.
    await b.page(`${ETAT}.bras.aller('scenes')`);
    await b.page(`${ETAT}.atelier.menerLeMorceau?.()`);
    await b.toucher('lecture');
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 2`);
    senties();
    await b.toucher('scène 3');
    await b.attendre('elle attend', `${ETAT}.atelier.demandee === 2`);
    expect(['demandée', senties()]).toEqual(['demandée', 0]);
    await b.toucher('scène 3');
    await b.attendre('on y renonce', `${ETAT}.atelier.demandee === null`);
    expect(['renoncée', senties()]).toEqual(['renoncée', 0]);
    await b.toucher('scène 3');
    await b.attendre('elle part', `${ETAT}.atelier.demandee === null && ${ETAT}.live.moment.scene === 2`, 20_000);
    await b.image();
    expect(['partie', senties()]).toEqual(['partie', 1]);
    // Coupée (SONG, SCREEN, BUZZ) : plus rien.
    await b.page(`${ETAT}.vibration.oui = false`);
    await b.toucher(tenir(T.tenus.wash[0]));
    expect(['coupée', senties()]).toEqual(['coupée', 0]);
  });

  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    it(`quatre mille gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`live-hasard-${nom}`, iphone);
      const avant = await morceau(b);
      const bilan = await auHasard(b, 'touch', BASSE, 4000);
      expect(bilan.erreurs).toEqual([]);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
      expect([await b.hors(), await b.petites()]).toEqual([[], []]);
      // Rien n'est au morceau que les molettes qu'y ont tournées les KNOBS, et tout se défait ; les quatre autres mots n'y
      // écrivent jamais. Rien n'est tenu, et rien ne sonne plus.
      expect(await b.page(`${ETAT}.atelier.essai`)).toBeNull();
      const ecrit = await b.page<string[]>(`(() => {
        const a = ${ETAT}.atelier, vus = new Set();
        const voir = (o) => {
          if (o.op === 'ensemble') for (const x of o.operations) voir(x);
          else if (o.op === 'remettre') for (const n of o.noeuds) vus.add(n.chemin.filter(isNaN).join(' '));
          else vus.add(o.adresse?.id ?? o.cible?.split('@')[0] ?? o.op);
        };
        while (a.aAnnuler !== null) {
          voir(a.aAnnuler);
          a.annuler();
        }
        return [...vus].sort();
      })()`);
      expect(ecrit).toEqual(['macro.valeur', 'pistes son macros reglages macro.valeur']);
      expect(await morceau(b)).toBe(avant);
      expect(await b.page(`${DOSES}.every((d) => d === 0)`)).toBe(true);
      await ecouter(b);
      await b.attendre('le silence', 'window.C.length > 0 && Math.max(...window.C.at(-1)) < -100', 30_000);
      writeFileSync(join(PHOTOS, `live-cout-${nom}.txt`), `${bilan.ms.toFixed(2)} ms\n`);
    });

  it('les photos, à côté des planches', async () => {
    const b = await ouvrir('live-photos');
    await photographier(b, 'repos');
    for (const i of [1, 3, 4]) await b.toucher(`viser ${i}`);
    await b.page(`${ETAT}.atelier.lire()`);
    await b.attendre('la lecture', `${ETAT}.magasin.position?.pas_morceau > 6`);
    await b.doigts('touchStart', [await point(b, 0.27, 0.7)]);
    await photographier(b, 'touch');
    await b.doigts('touchEnd', []);
    const wash = await b.ou(tenir(T.tenus.wash[0]));
    for (const [g, u, v] of [
      ['ECHO', 0.66, 0.6],
      ['CRUSH', 0.7, 0.8],
      ['SPACE', 0.8, 0.6],
    ] as const) {
      await b.toucher(`geste ${g}`);
      await b.doigts('touchStart', [await point(b, u, v), [wash.mx, wash.my, 2]]);
      await photographier(b, g.toLowerCase());
      await b.doigts('touchEnd', []);
    }
    const petit = await ouvrir('live-photos-petit', IPHONES.petit);
    await photographier(petit, 'petit');
    expect([await petit.hors(), await petit.petites()]).toEqual([[], []]);
  });
});
