// L'iPhone debout à ses six tailles (S541) : chaque page, chaque feuille, un bras et une scène puis huit et huit, à l'arrêt
// et en jouant. Rien de coupé, rien l'un sur l'autre, rien sous l'encoche ni sous la barre ; ce qui reste sous 44 points est
// compté, et nommé. Une planche par taille, à regarder : mac/build/bras-photos/tailles-…png ; le tableau : tailles.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { afterEach, describe, expect, it } from 'vitest';

import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard } from './bras-hasard';
import { plein, poserLeJuge, TAILLES, toutVoir, vide, type Petite } from './bras-tailles';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });

/** Ce qui reste sous 44 points, et le moins qu'il ait le droit d'avoir, en points : les noires d'un piano d'une octave ;
 * SCENES au-delà de six bras, dont les cases se partagent la largeur, et ses lignes à huit scènes sur le plus petit. */
const RESTENT: readonly (readonly [RegExp, number, number])[] = [
  [/^touche .*#/, 33, 44],
  [/^(couper|case) [\d.]+$/, 38.5, 35],
  [/^scène \d$/, 60, 35],
];
const permise = (q: Petite): boolean =>
  RESTENT.some(([nom, l, h]) => nom.test(q.nom) && q.l >= l && q.h >= h && (q.nom.startsWith('touche') || q.ou.startsWith('SCENES'))); // prettier-ignore

/** Seize écrans de cette taille, côte à côte, à un tiers. */
const A_VOIR: readonly (readonly [string, string])[] = [
  ['tracks', `bras.aller('tracks')`],
  ['pas', `bras.choisir(p[0]); bras.aller('steps')`],
  ['mélodie', `bras.choisir(p[3]); bras.aller('steps')`],
  ['kit', `bras.choisir(p[4]); bras.aller('steps')`],
  ['boucle', `bras.choisir(p[7]); bras.aller('steps')`],
  ['son', `bras.choisir(p[1]); bras.aller('sound')`],
  ['effets', `await window.taper('groupe fx')`],
  ['accords', `bras.choisir(p[0]); bras.aller('chords')`],
  ['type', `bras.ouvrir('type')`],
  ['sons', `bras.fermer(); bras.aller('sound'); bras.ouvrir('sons')`],
  ['liste', `bras.fermer(); bras.ouvrir('effets')`],
  [
    'scènes',
    `bras.fermer(); bras.aller('scenes'); atelier.lire(); await window.images(30); await window.taper('scène 3')`,
  ],
  ['touch', `bras.aller('touch')`],
  ['mix', `bras.aller('mix')`],
  ['view', `bras.aller('view'); atelier.arreter()`],
  ['scène', `bras.aller('scenes'); await window.images(); ecran.cibles.find((q) => q.nom === 'scène 2').long()`],
];
async function planche(b: BrasOuverts, nom: string, { l, h }: IPhone): Promise<void> {
  const [L, H, N] = [Math.floor(l / 1.5), Math.floor(h / 1.5), A_VOIR.length / 2];
  const toute = new PNG({ width: N * (L + 4), height: 2 * (H + 4) });
  toute.data.fill(90);
  for (const [i, [, faire]] of A_VOIR.entries()) {
    await b.page(`(async () => { const { bras, atelier, ecran } = ${ETAT}, p = atelier.places; ${faire}; await window.images(4); })()`); // prettier-ignore
    const im = PNG.sync.read(readFileSync(await b.photo('planche')));
    const k = im.width / L;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < L; x++) {
        const vers = 4 * ((y + Math.floor(i / N) * (H + 4)) * toute.width + x + (i % N) * (L + 4));
        // Trois pixels pour un : la moyenne de ce qu'il couvre, sinon un trait fin s'y perd.
        for (let c = 0; c < 3; c++) {
          let [s, n] = [0, 0];
          for (let v = Math.floor(y * k); v < Math.floor((y + 1) * k); v++)
            for (let u = Math.floor(x * k); u < Math.floor((x + 1) * k); u++, n++)
              s += im.data[4 * (v * im.width + u) + c] ?? 0;
          toute.data[vers + c] = Math.min(255, (1.3 * s) / Math.max(n, 1));
        }
      }
  }
  for (let i = 3; i < toute.data.length; i += 4) toute.data[i] = 255;
  writeFileSync(join(PHOTOS, `tailles-${nom}.png`), PNG.sync.write(toute));
}

const tableau: string[] = [];
describe('les six tailles', () => {
  it.each(Object.entries(TAILLES))(
    '%s : rien de coupé, rien l’un sur l’autre',
    { timeout: 110_000 },
    async (nom, t) => {
      for (const [quoi, projet] of [
        ['plein', plein()],
        ['vide', vide()],
      ] as const) {
        // prettier-ignore
        const b = await ouvrirLesBras(`tailles-${nom}-${quoi}`, t, { projet });
        await poserLeJuge(b, t.bas);
        const { ecrans, fautes, petites } = await toutVoir(b);
        expect(fautes).toEqual([]);
        expect(petites.filter((q) => !permise(q))).toEqual([]);
        expect(ecrans.length).toBeGreaterThan(quoi === 'plein' ? 240 : 45);
        expect(b.journal()).not.toMatch(/bras, |TypeError/);
        const par: Record<string, Petite> = {};
        for (const q of petites) par[q.nom.replace(/[A-G]#\d/, 'noire').replace(/[\d.]+$/, 'n')] ??= q;
        tableau.push(`${nom}, ${quoi} (${ecrans.length} écrans) : ${Object.entries(par).map(([n, q]) => `${n} ${q.l.toFixed(0)} × ${q.h.toFixed(0)}`).join(', ') || 'rien sous 44 points'}`); // prettier-ignore
        writeFileSync(join(PHOTOS, `tailles-${nom}.txt`), `${tableau.filter((x) => x.startsWith(nom)).join('\n')}\n`);
        if (quoi === 'plein') await planche(b, nom, t);
        await b.fermer();
      }
    },
  );

  it('le juge voit un mot coupé, deux mots l’un sur l’autre, deux cibles qui se couvrent, une cible trop petite', async () => {
    const b = await ouvrirLesBras('tailles-juge', IPHONES.pro);
    await poserLeJuge(b, IPHONES.pro.bas);
    const vu = await b.page<{ fautes: { quoi: string }[]; petites: unknown[] }>(`(async () => {
      const B = ${ETAT}, sien = B.ecran.page;
      B.poserUnePage('tracks', { ...sien, dessiner(X, y, h) {
        const mots = (x, yy, s) => { const T = X.E.vue({ z: 2, x, y: yy }); T.textes.push({ x: 0, y: 0, l: 40, h: 5, s }); T.finir(); };
        mots(200, y + 10, 'COUPE'); mots(20, y + 40, 'UN'); mots(30, y + 42, 'DEUX');
        X.cible(20, y + 40, 60, 40, { nom: 'une' }); X.cible(70, y + 40, 60, 40, { nom: 'autre' }); X.cible(150, y + 40, 20, 20, { nom: 'petite' });
      } });
      await window.juger('faux'); return window.releve; })()`);
    expect([...new Set(vu.fautes.map((f) => f.quoi))].sort()).toEqual(['cibles', 'coupé', 'mots']);
    expect(vu.petites.length).toBe(1);
  });

  it.each(['375x667', '440x956'] as const)('%s : quatre mille gestes au hasard, huit bras, huit scènes', { timeout: 110_000 }, async (nom) => {
    // Sur chaque page à son tour : la plus serrée et la plus large.
    const b = await ouvrirLesBras(`tailles-hasard-${nom}`, TAILLES[nom], { projet: plein() });
    const l: string[] = [];
    for (const onglet of ['tracks', 'steps', 'sound', 'chords', 'scenes', 'touch', 'mix', 'view']) {
      await b.page(`${ETAT}.bras.aller('${onglet}')`);
      await b.image();
      const { erreurs, ms } = await auHasard(b, onglet, 0, 500, 41);
      expect([onglet, erreurs]).toEqual([onglet, []]);
      l.push(`${onglet} ${ms.toFixed(2)}`);
    }
    expect(b.journal()).not.toMatch(/bras, |TypeError/);
    writeFileSync(join(PHOTOS, `tailles-cout-${nom}.txt`), `une image, en ms de calcul : ${l.join(', ')}\n`);
  }); // prettier-ignore
});
