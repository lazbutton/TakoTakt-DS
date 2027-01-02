// CHORDS debout, la suite d'accords, devant le vrai moteur (S522) : chaque geste, un seul « défaire » ; un accord changé en
// jouant s'entend à sa place, mesuré au spectre ; quatre mille gestes au hasard, à deux tailles. Les photos :
// mac/build/bras-photos/chords-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CHORDS as T } from '../../src/interface/textes/bras-chords';
import { appliquer, auMorceau, type Projet } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts, type IPhone } from './bras';
import { auHasard, morceau } from './bras-hasard';
import { BASSE, laDemoReprise, passe, regle, s } from './parcours';
import { patient } from './patience';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photographier = async (b: BrasOuverts, nom: string): Promise<void> => {
  await b.image();
  copyFileSync(await b.photo(nom), join(PHOTOS, `chords-${nom}.png`));
};
async function ouvrir(nom: string, iphone: IPhone = IPHONES.pro, projet?: Projet): Promise<BrasOuverts> {
  const b = await ouvrirLesBras(nom, iphone, projet === undefined ? {} : { projet });
  await b.toucher('onglet chords');
  return b;
}
const fondamentale = (b: BrasOuverts, rang: number): Promise<number> =>
  b.valeur(auMorceau('accord.fondamentale', rang));

/** La démo, où la Basse est un sinus qui joue la fondamentale à chaque pas : le spectre dit alors quel accord elle suit. */
const SINUS: Projet = [
  regle(BASSE, 'osc1.onde', 3),
  regle(BASSE, 'osc1.phase', 1),
  regle(BASSE, 'melange.osc2', 0),
  regle(BASSE, 'melange.osc3', 0),
  // Le sub de cette basse est un carré : sa quinte passerait pour un autre accord.
  regle(BASSE, 'melange.sub', 0),
  regle(BASSE, 'filtre1.actif', 0),
  regle(BASSE, 'env_ampli.attaque', 5),
  regle(BASSE, 'env_ampli.relache', 5),
  regle(BASSE, 'motif.longueur', 16),
  ...Array.from({ length: 16 }, (_, i) => regle(BASSE, 'pas.actif', 1, i)),
  ...Array.from({ length: 16 }, (_, i) => regle(BASSE, 'pas.degre', 0, i)),
].reduce((p, o) => appliquer(p, o).projet, laDemoReprise());
/** Les bandes du spectre font un sixième d'octave. */
const [BANDES, DE_HZ, A_HZ] = [64, 20, 20_000];
const bande = (note: number): number =>
  Math.floor((BANDES * Math.log((440 * 2 ** ((note - 69) / 12)) / DE_HZ)) / Math.log(A_HZ / DE_HZ));
/** Cette bande, à une près, est-elle une octave de cette fondamentale ? */
const estSur = (b: number, f: number): boolean =>
  [1, 2, 3, 4, 5].some((o) => Math.abs(b - bande(12 * o + 12 + f)) <= 1);
interface Entendu {
  /** L'heure où la page le reçoit, en ms, et la place du morceau que le moteur dit avec lui, en pas : c'est à elle que se
   * juge ce qu'on entend. Sur une machine chargée, un relevé arrive un quart de seconde après l'autre, et n'est pas plus
   * vieux pour autant. */
  readonly t: number;
  readonly pas: number;
  readonly accord: number;
  /** La bande la plus forte de la Basse ; −1 : elle se tait. */
  readonly bande: number;
}

describe('la suite d’accords, debout', () => {
  it('chaque geste, un seul « défaire »', async () => {
    const b = await ouvrir('chords-gestes');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites(/^touche/)).toEqual([]);
    await b.toucher('accord 2');
    const avant = await morceau(b);
    const ici = await fondamentale(b, 1);
    const g = await b.page<number>(`(() => { const p = ${ETAT}.atelier.projet.morceau; return p.accords.length; })()`);
    expect(g).toBeGreaterThan(2);
    const gestes: readonly (readonly [string, () => Promise<void>])[] = [
      ['un autre degré', async () => b.toucher(`degré ${(await autreDegre(b, ici)) + 1}`)],
      ['relier', () => b.toucher(T.lier)],
      ['une couleur', () => b.toucher(`couleur ${T.couleurs[3] ?? ''}`)],
      ['un accord de plus', () => b.toucher('un accord de plus')],
      ['le déplacer', () => b.toucher(T.droite)],
      ['l’ôter', () => b.toucher(T.oter)],
      ['l’allonger', () => b.glisser('accord 2', 60)],
      ['BEATS', () => b.glisser('réglage accord.duree', 0, -60)],
      ['INVERT', () => b.glisser('réglage accord.renversement', 0, -60)],
      // La démo est en B, au bout de la course.
      ['KEY', () => b.glisser('réglage morceau.tonique', 0, 90)],
      ['SCALE', () => b.glisser('réglage morceau.mode', 0, -60)],
    ];
    for (const [nom, faire] of gestes) {
      await b.toucher('accord 2');
      expect([nom, (await morceau(b)) === avant]).toEqual([nom, true]);
      await faire();
      expect([nom, (await morceau(b)) !== avant]).toEqual([nom, true]);
      await b.toucher('défaire');
      expect([nom, (await morceau(b)) === avant]).toEqual([nom, true]);
    }
    // KEY et SCALE, partis et revenus sans lever le doigt : les notes d'avant.
    for (const [id, sens] of [
      ['morceau.tonique', -1],
      ['morceau.mode', 1],
    ] as const) {
      const q = await b.ou(`réglage ${id}`);
      await b.doigts('touchStart', [[q.mx, q.my]]);
      for (const y of [-20, -50, -90]) await b.doigts('touchMove', [[q.mx, q.my + sens * y]]);
      await b.image();
      // Tenu, on l'entend sans qu'il soit écrit.
      expect([id, await b.page(`${ETAT}.atelier.essai !== null`), (await morceau(b)) === avant]).toEqual([
        id,
        true,
        true,
      ]);
      for (const y of [-50, -20, 0]) await b.doigts('touchMove', [[q.mx, q.my + sens * y]]);
      await b.doigts('touchEnd', []);
      await b.image();
      expect([id, (await morceau(b)) === avant]).toEqual([id, true]);
    }
    // Le dessin : la deuxième colonne de la flûte est ROOT.
    await b.toucher('accord 3');
    await b.toucher('accord 2');
    const d = await b.ou('dessin');
    const x = d.x + d.l * 0.375;
    await b.doigts('touchStart', [[x, d.my]]);
    for (let i = 1; i <= 8; i++) await b.doigts('touchMove', [[x, d.my - (ici > 5 ? -i : i) * 12]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await fondamentale(b, 1)).not.toBe(ici);
    await b.toucher('défaire');
    expect(await morceau(b)).toBe(avant);
  });

  it('un accord changé en jouant s’entend à sa place', { timeout: 300_000 }, async () => {
    const b = await ouvrir('chords-entendu', IPHONES.pro, SINUS);
    await b.toucher('accord 2');
    await b.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }])`);
    await b.page(`(() => { const m = ${ETAT}.magasin; window.entendus = [];
      m.entendre((r) => { if (r.type !== 'spectres' || m.position?.lecture !== 1) return;
        const l = [...r.tranches[${BASSE}].points], haut = Math.max(...l);
        window.entendus.push({ t: performance.now(), pas: m.position.pas_morceau, accord: m.position.accord, bande: haut > -60 ? l.indexOf(haut) : -1 }); }); })()`);
    const vider = (): Promise<unknown> => b.page('void (window.entendus = [])');
    const lus = (): Promise<Entendu[]> => b.page('window.entendus');
    const nombre = await b.valeur(auMorceau('morceau.nb_accords'));
    const toutes = (): Promise<number[]> => Promise.all(Array.from({ length: nombre }, (_, r) => fondamentale(b, r)));
    const pasEnMs = 15_000 / (await b.valeur(auMorceau('morceau.tempo')));
    const [TOUR, VIDE] = [8200 / pasEnMs, 180 / pasEnMs];
    /** Un tour de la suite : chaque accord, passé le temps que le spectre se vide, est sur sa fondamentale. Au moins soixante
     * relevés en parlent : il en faut plus d'un tour quand une machine chargée en perd. */
    const unTour = async (quoi: string): Promise<string> => {
      const f = await toutes();
      await b.page(passe(`${ETAT}.magasin`));
      await vider();
      await b.attendre(
        `un tour, ${quoi}`,
        `((l) => {
          if (new Set(l.map((x) => x.accord)).size < ${nombre} || l.at(-1).pas - l[0].pas < ${TOUR}) return false;
          let [de, prets] = [NaN, 0];
          for (const [i, e] of l.entries()) {
            if (i > 0 && l[i - 1].accord !== e.accord) de = e.pas;
            if (e.pas - de > ${VIDE} && e.bande >= 0) prets++;
          }
          return prets > 60;
        })(window.entendus)`,
        patient(30_000),
      );
      const l = await lus();
      let [de, justes] = [-Infinity, 0];
      const faux: string[] = [];
      const retards: number[] = [];
      let attendu = false;
      for (const [i, e] of l.entries()) {
        const change = i > 0 && l[i - 1]?.accord !== e.accord;
        if (change) [de, attendu] = [e.pas, true];
        const juste = e.bande >= 0 && estSur(e.bande, f[e.accord] ?? -99);
        if (attendu && juste) {
          retards.push((e.pas - de) * pasEnMs);
          attendu = false;
        }
        if (de >= 0 && e.pas - de > VIDE && e.bande >= 0) {
          if (juste) justes++;
          else faux.push(`${e.accord} à ${((e.pas - de) * pasEnMs).toFixed(0)} ms : bande ${e.bande}`);
        }
      }
      expect([quoi, faux, justes > 60]).toEqual([quoi, [], true]);
      return `${quoi} : ${justes} relevés justes sur ${justes + faux.length}, l'accord s'entend au plus ${Math.max(...retards).toFixed(0)} ms après que le moteur l'a dit`;
    };
    await b.page(`${ETAT}.atelier.lire()`);
    const dit = [await unTour('avant')];
    // Un degré touché pendant que son accord joue : du doigt à ce qu'on entend. Une machine chargée se fige par moments, un
    // chemin trop long l'est à chaque fois : cinq au plus.
    let mieux = Infinity;
    for (let i = 0; i < 5 && mieux >= 600; i++) {
      const ici = await fondamentale(b, 1);
      const d = await autreDegre(b, ici);
      await b.attendre('l’accord 2', `${ETAT}.magasin.position?.accord === 1`, patient(30_000));
      const de = await b.page<number>('performance.now()');
      await b.toucher(`degré ${d + 1}`);
      const neuve = await fondamentale(b, 1);
      expect(neuve).not.toBe(ici);
      const voulues = [1, 2, 3, 4, 5].map((o) => bande(12 * o + 12 + neuve));
      const quand = await b.attendre<number>(
        'l’accord neuf',
        `window.entendus.find((x) => x.t > ${de} && ${s(voulues)}.some((v) => Math.abs(v - x.bande) <= 1))?.t ?? null`,
      );
      dit.push(`touché pendant qu'il joue, il s'entend ${(quand - de).toFixed(0)} ms après`);
      mieux = Math.min(mieux, quand - de);
    }
    expect(mieux).toBeLessThan(600);
    dit.push(await unTour('un degré changé'));
    // Allongé d'un temps, l'accord garde sa place, et ceux d'après la leur.
    await b.glisser('réglage accord.duree', 0, -30);
    dit.push(await unTour('un accord allongé'));
    await b.toucher(T.droite);
    dit.push(await unTour('un accord déplacé'));
    await photographier(b, 'suite-joue');
    writeFileSync(join(PHOTOS, 'chords-entendu.txt'), `${dit.join('\n')}\n`);
    console.log(dit.join('\n'));
  });

  for (const [nom, iphone] of [
    ['pro', IPHONES.pro],
    ['petit', IPHONES.petit],
  ] as const)
    it(`quatre mille gestes au hasard, ${nom}`, { timeout: 120_000 }, async () => {
      const b = await ouvrir(`chords-hasard-${nom}`, iphone);
      const bilan = await auHasard(b, 'chords', BASSE, 4000);
      expect(bilan.erreurs).toEqual([]);
      expect(b.journal()).not.toMatch(/Erreur|TypeError/);
      expect(await b.hors()).toEqual([]);
      writeFileSync(join(PHOTOS, `chords-cout-${nom}.txt`), `${bilan.ms.toFixed(2)} ms\n`);
    });

  it('les photos, à côté des planches', async () => {
    const b = await ouvrir('chords-photos');
    await photographier(b, 'suite');
    await b.toucher('accord 2');
    await b.toucher(`degré ${(await autreDegre(b, await fondamentale(b, 1))) + 1}`);
    await photographier(b, 'poteau');
    await b.toucher('réglage morceau.tonique');
    await photographier(b, 'key');
    for (let i = 0; i < 13; i++) await b.toucher('un accord de plus');
    expect(await b.valeur(auMorceau('morceau.nb_accords'))).toBe(16);
    expect(await b.hors()).toEqual([]);
    await photographier(b, 'seize');
    const petit = await ouvrir('chords-photos-petit', IPHONES.petit);
    await photographier(petit, 'petit');
    expect([await petit.hors(), await petit.petites(/^touche/)]).toEqual([[], []]);
  });
});

/** Un degré dont la fondamentale n'est pas celle-là, de 0 à 6. */
async function autreDegre(b: BrasOuverts, fond: number): Promise<number> {
  const [tonique, mode] = [await b.valeur(auMorceau('morceau.tonique')), await b.valeur(auMorceau('morceau.mode'))];
  // Le quatrième degré est une quarte juste au-dessus de la tonique dans presque toutes les gammes ; sinon, le premier.
  return mode >= 0 && (tonique + 5) % 12 !== fond && (tonique + 6) % 12 !== fond ? 3 : 0;
}
