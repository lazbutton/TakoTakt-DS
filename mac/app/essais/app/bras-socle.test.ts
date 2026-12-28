// L'iPhone debout (S501) devant le vrai moteur, sous de vrais doigts : TRACKS sur un vrai morceau, un morceau repris de
// la DS, la feuille du type, trois doigts sur ce qu'on joue et ce qui les interrompt, le téléphone qu'on tourne, quatre
// mille gestes au hasard, et ce que coûte une image. Les photos aux trois tailles : mac/build/bras-photos/.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Adresse } from '../../src/modele';
import { ETAT, IPHONES, ouvrirLesBras, toutFermerLesCoques, type BrasOuverts } from './bras';
import { FICHIER_DEMO, laDemoReprise, projetFait, s } from './parcours';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bras-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BrasOuverts, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));

afterEach(toutFermerLesCoques);

const A = `${ETAT}.atelier`;
const volume = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.volume' });
const muet = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.muet' });
const pas = (b: BrasOuverts): Promise<number> => b.page<number>(`${ETAT}.battement.direct.pas`);
/** Ce que la page a dit d'elle-même : rien, si tout va bien. */
const plaintes = (b: BrasOuverts): string[] => b.journal().split('\n').filter((l) => /bras, |Error|erreur/i.test(l)); // prettier-ignore

/** Retient ce que le moteur dit avoir joué. */
const RECUS = `(() => { window.joues = []; ${ETAT}.magasin.entendre((m) => {
  if (m.type === 'note_jouee') window.joues.push([m.tranche, m.note, m.velocite]); }); })()`;
const tenues = (b: BrasOuverts): Promise<number[]> =>
  b.page(`(() => { const t = new Set(); for (const [p, n, v] of window.joues) v > 0 ? t.add(p + ':' + n) : t.delete(p + ':' + n); return [...t]; })()`); // prettier-ignore
/** Une page nue avec ce qu'on joue en bas, à la place de SOUND : ce fichier juge le socle, pas elle. */
const NUE = `${ETAT}.poserUnePage('sound', { besoins: () => ({ page: 150, bande: 58, rail: true }), dessiner() {}, dessin: () => null })`;

describe('TRACKS', () => {
  it('un vrai morceau s’ouvre, se lit, se coupe, se mélange', async () => {
    const b = await ouvrirLesBras('bras-tracks');
    expect(await b.page(`${ETAT}.bras.onglet`)).toBe('tracks');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);

    await b.toucher('lecture');
    await b.attendre('la lecture avance', `${ETAT}.battement.direct.pas > 3`);
    // Le volume d'un bras se glisse ; un glissé, un seul « défaire ».
    const avant = await b.valeur(volume(1));
    await b.glisser('ligne 2', 60);
    const apres = await b.valeur(volume(1));
    expect(apres).toBeGreaterThan(avant);
    expect(await b.page(`${A}.piste`)).toBe(1);
    await b.toucher('défaire');
    expect(await b.valeur(volume(1))).toBe(avant);
    expect((await b.cibles()).some((q) => q.nom === 'défaire')).toBe(false);
    await b.toucher('refaire');
    expect(await b.valeur(volume(1))).toBe(apres);

    // Couper par le rond, par un doigt qui reste sur le nom ; le moteur le dit.
    await b.toucher('couper 3');
    expect(await b.valeur(muet(2))).toBe(1);
    await b.attendre('le moteur la tait', `${A}.entendues[2] === false`);
    await b.tenir('ligne 3');
    expect(await b.valeur(muet(2))).toBe(0);
    // Un doigt sur la pieuvre choisit un bras.
    const d = await b.ou('dessin');
    await b.doigts('touchStart', [[d.x + d.l * 0.88, d.my]]);
    await b.doigts('touchEnd', []);
    await b.image();
    expect(await b.page(`${A}.placeDe(${A}.piste)`)).toBe(5);
    await b.toucher('SOLO');
    await b.attendre('les autres se taisent', `${A}.entendues.filter((x) => x).length <= 4 && ${A}.entendues[0] === false`); // prettier-ignore
    await b.toucher('SOLO');

    await b.toucher('lecture');
    await b.attendre('elle s’arrête', `${A}.joue === false`);
    expect(plaintes(b)).toEqual([]);
  });

  it('ajouter, copier, ôter ; à huit bras, un neuvième ne se demande pas', async () => {
    const b = await ouvrirLesBras('bras-ajouter');
    const combien = (n: number): Promise<unknown> => b.attendre(`${n} bras`, `${A}.places.length === ${n}`);
    await b.toucher('ajouter un bras');
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe('neuf');
    // LOOP attend S511.
    expect((await b.cibles()).filter((q) => q.nom.startsWith('type ')).map((q) => q.nom)).toHaveLength(5);
    await b.toucher('type melodie');
    await combien(6);
    expect(await b.page(`[${A}.placeDe(${A}.piste), ${ETAT}.bras.feuille]`)).toEqual([6, null]);
    await b.toucher('COPY');
    await combien(7);
    await b.toucher('ajouter un bras');
    await b.toucher('type basse');
    await combien(8);
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('ajouter un bras');
    expect((await b.cibles()).map((q) => q.nom)).not.toContain('COPY');
    expect(await b.hors()).toEqual([]);
    expect(await b.petites()).toEqual([]);
    await b.toucher('REMOVE');
    await combien(7);
    await b.toucher('défaire');
    await combien(8);
    // Le rail d'une feuille : un toucher choisit, tenir coupe.
    await b.toucher('type du bras 1');
    await b.toucher('bras 2');
    expect(await b.page(`[${A}.piste, ${ETAT}.bras.feuille]`)).toEqual([1, 'type']);
    await b.tenir('bras 4');
    expect(await b.valeur(muet(3))).toBe(1);
    await b.toucher('DONE');
    expect(plaintes(b)).toEqual([]);
  });

  it('un morceau repris de la DS s’ouvre et se lit', async () => {
    // Deux bras de moins dans celui qu'il remplace : on voit qu'il est arrivé.
    const projet = projetFait(laDemoReprise(), [
      { op: 'retirer_piste', tranche: 2 },
      { op: 'retirer_piste', tranche: 3 },
    ]);
    const b = await ouvrirLesBras('bras-sds', IPHONES.pro, { projet });
    expect(await b.page(`${A}.places.length`)).toBe(3);
    await b.systeme.donner('repris.sds', readFileSync(process.env['BRAS_SDS'] ?? FICHIER_DEMO));
    await b.attendre('le morceau repris', `${A}.places.length === 5`);
    await b.image();
    const n = await b.page<number>(`${A}.places.length`);
    expect((await b.cibles()).filter((q) => q.nom.startsWith('ligne '))).toHaveLength(n);
    await b.toucher('lecture');
    await b.attendre('il se lit', `${ETAT}.battement.direct.pas > 2 && Math.max(...${ETAT}.battement.direct.niveaux) > 0.05`); // prettier-ignore
    await photo(b, 'repris-de-la-ds');
    expect(plaintes(b)).toEqual([]);
  });
});

describe('ce qu’on joue', () => {
  it('trois doigts jouent ensemble ; rien ne reste après un geste interrompu', async () => {
    const b = await ouvrirLesBras('bras-jouer');
    await b.page(NUE);
    await b.page(RECUS);
    await b.toucher('onglet sound');
    // La mélodie : le piano.
    await b.toucher('bras 4');
    const touches = (await b.cibles()).filter((q) => q.nom.startsWith('touche '));
    expect(touches).toHaveLength(13);
    expect(await b.hors()).toEqual([]);
    // Au piano, les noires seules sont sous 44 points de large.
    expect((await b.petites(/^touche .*#/)).filter((x) => !x.startsWith('touche'))).toEqual([]);
    await photo(b, 'piano');
    const [do_, mi, sol] = [0, 2, 4].map((i) => touches[i]);
    if (do_ === undefined || mi === undefined || sol === undefined) throw new Error('pas de touches');
    const point = (q: typeof do_, id: number): [number, number, number] => [q.x + q.l / 2, q.y + q.h * 0.85, id];
    const accord = [point(do_, 1), point(mi, 2), point(sol, 3)];
    const poser = async (): Promise<void> => {
      await b.doigts('touchStart', accord);
      await b.attendre('trois notes', `window.joues.filter((x) => x[2] > 0).length >= 3`);
      expect(await tenues(b)).toHaveLength(3);
    };
    const rienNeReste = async (quoi: string): Promise<void> => {
      await b.attendre(`${quoi} : le moteur a tout lâché`, `window.joues.filter((x) => x[2] === 0).length >= 3`);
      expect(await tenues(b)).toEqual([]);
      // Tourné, la page n'est plus la même : le moteur, lui, a tout dit.
      expect(await b.page(`[${ETAT}?.ecran.doigts.nombre ?? 0, (${ETAT} ?? window.etabliOuvert).atelier.jeu.notes.length]`)).toEqual([0, 0]); // prettier-ignore
      await b.page('void (window.joues = [])');
    };
    await poser();
    await b.doigts('touchEnd', []);
    await rienNeReste('levés');
    const interruptions: [string, () => Promise<unknown>][] = [
      ['le système reprend les doigts', () => b.doigts('touchCancel', [])],
      ['la page perd la main', () => b.page(`void dispatchEvent(new Event('blur'))`)],
      ['l’app passe derrière', () => b.vie('derriere')],
      ['on tourne le téléphone', () => b.tourner(true)],
    ];
    for (const [quoi, faire] of interruptions) {
      await poser();
      await faire();
      await rienNeReste(quoi);
      await b.doigts('touchCancel', []).catch(() => undefined);
      if (quoi.startsWith('l’app')) await b.vie('devant');
      if (quoi.startsWith('on tourne')) await b.tourner(false);
      await b.image();
    }
    // Un doigt qui glisse joue ce qu'il traverse, et ne laisse que la dernière, puis rien.
    await b.doigts('touchStart', [point(do_, 1)]);
    for (let i = 1; i <= 12; i++)
      await b.doigts('touchMove', [[do_.x + do_.l / 2 + ((sol.x - do_.x) * i) / 12, do_.y + do_.h * 0.85, 1]]);
    await b.doigts('touchEnd', []);
    await b.attendre('la dernière se lâche', `window.joues.filter((x) => x[2] === 0).length >= 5`);
    expect(await tenues(b)).toEqual([]);

    // Les accords, puis les pads.
    await b.toucher('bras 1');
    await b.page('void (window.joues = [])');
    expect((await b.cibles()).filter((q) => q.nom.startsWith('jouer le degré'))).toHaveLength(7);
    await photo(b, 'accords');
    await b.toucher('jouer le degré 4');
    await b.attendre('un accord entier, puis plus rien', `window.joues.filter((x) => x[2] === 0).length >= 3`);
    expect(await tenues(b)).toEqual([]);
    await b.toucher('bras 5');
    await photo(b, 'pads');
    expect((await b.cibles()).filter((q) => q.nom.startsWith('jouer '))).toHaveLength(8);
    expect(await b.petites()).toEqual([]);
    await b.toucher('jouer SNARE');
    await b.attendre('le fût choisi', `window.joues.some(([, n]) => n === 1)`);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('le dessin du haut', () => {
  it('un écran qui n’est pas au Pupitre se dessine avec son état ; une annonce passe devant', async () => {
    const b = await ouvrirLesBras('bras-sien');
    await b.page(`(() => { window.vus = []; ${ETAT}.poserUnePage('sound', {
      besoins: () => ({ page: 150, bande: 0, rail: true }), dessiner() {},
      dessin: () => ({ ecran: 'pas au Pupitre', molette: 2, tranche: 0, cle: 'x', etat: () => ({ v: [1, 2, 3, 4] }),
        sien: { FICHE: { molettes: [], repos: { v: [] } }, dessiner: (T, e) => { window.vus.push([...e.v, e.actif]); T.trait([[0, 32], [127, 32]], 15); } } }) }); })()`);
    await b.toucher('onglet sound');
    const vus = await b.page<number[][]>('window.vus');
    expect(vus.at(-1)).toEqual([1, 2, 3, 4, 2]);
    // Son trait est bien sur la toile, au milieu de la dalle.
    const d = await b.ou('bras 1').then(() =>
      b.page<number>(`(() => { const e = ${ETAT}.ecran, p = e.place, k = devicePixelRatio;
      e.image(); const c = document.querySelector('.bras canvas').getContext('2d');
      return c.getImageData(innerWidth / 2 * k, (p.y0 + p.dessin.y + 32.5 * p.dessin.z) * p.s * k, 1, 1).data[0]; })()`),
    );
    expect(d).toBeGreaterThan(200);
    await b.page(`void (${ETAT}.briques.passer('annonce-oups', { quoi: 'X' }, 1), window.vus = [])`);
    await b.image();
    expect(await b.page('window.vus')).toEqual([]);
    expect(plaintes(b)).toEqual([]);
  });
});

describe('le téléphone qu’on tourne', () => {
  it('couché, l’établi ; debout, les bras ; et la lecture ne s’arrête pas', async () => {
    const b = await ouvrirLesBras('bras-tourner');
    await b.toucher('lecture');
    await b.attendre('la lecture avance', `${ETAT}.battement.direct.pas > 1`);
    const p0 = await pas(b);
    const { lances } = b.moteur();
    await b.tourner(true);
    await b.attendre('l’établi', `document.querySelector('.etabli-page .lieu') !== null && !document.querySelector('.bras')`); // prettier-ignore
    expect(await b.page('window.etabliOuvert.atelier.joue')).toBe(true);
    await b.tourner(false);
    await b.attendre('les bras', `document.querySelector('.bras') !== null && !document.querySelector('.etabli-page')`);
    await b.attendre('elle n’a pas repris du début', `${ETAT}?.battement.direct.pas > ${p0}`);
    expect(await b.page(`${A}.joue`)).toBe(true);
    expect(b.moteur().lances).toBe(lances);
    expect(plaintes(b)).toEqual([]);
  });
});

/** Des gestes au hasard, dans la page, sur le vrai pont : un, deux ou trois doigts, touchés, tenus, glissés, levés ou
 * repris. Après chacun, l'écran se refait, et tout ce qui se touche doit y être. */
const hasard = (graine: number, combien: number, h: number): string => `(async () => {
  const { ecran, atelier, bras, magasin } = ${ETAT};
  let g = ${graine} * 7919 + 13;
  const al = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const dehors = new Set(), vues = new Set(), erreurs = [];
  const dire = console.error;
  console.error = (...x) => { erreurs.push(x.map((y) => y?.stack ?? String(y)).join(' ').slice(0, 400)); };
  addEventListener('error', (e) => erreurs.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason?.stack ?? e.reason).slice(0, 400)));
  const attentes = [];
  Object.assign(ecran.doigts.autour, { attendre: (f) => attentes.push(f) - 1, renoncer: (i) => { attentes[i] = null; } });
  let n = 0;
  for (; n < ${combien} && erreurs.length === 0; n++) {
    ecran.image();
    const p = ecran.place, C = ecran.cibles;
    if (C.length === 0) erreurs.push('aucune cible');
    vues.add(bras.onglet + ' ' + (bras.feuille ?? '') + ' ' + atelier.places.length);
    for (const q of C) {
      const [x, y] = [(q.x + p.x0) * p.s, (q.y + p.y0) * p.s];
      if (!(x >= -0.5 && y >= 0 && x + q.l * p.s <= innerWidth + 0.5 && y + q.h * p.s <= ${h} + 0.5)) dehors.add(q.nom);
    }
    const doigts = 1 + Math.floor(al() * al() * 3);
    for (let i = 0; i < doigts; i++) {
      let q = C[Math.floor(al() * C.length)];
      // Sans cela, il ne resterait bientôt qu'un bras.
      if (q.nom === 'REMOVE' && al() < 0.7) q = C[0];
      ecran.doigts.poser(i, q.x + al() * q.l, q.y + al() * q.h);
    }
    // Tenir, sans attendre l'heure : quatre mille fois un tiers de seconde feraient plus d'une minute.
    if (al() < 0.05) for (const f of attentes.splice(0)) f?.();
    if (al() < 0.6) for (let k = 0; k < 4; k++)
      for (let i = 0; i < doigts; i++) ecran.doigts.bouger(i, al() * 256, al() * (${h} / p.s));
    if (al() < 0.1) ecran.doigts.toutLever();
    else for (let i = 0; i < doigts; i++) ecran.doigts.lever(i, al() < 0.1);
    if (ecran.doigts.nombre !== 0) erreurs.push('un doigt est resté');
    if (atelier.jeu.notes.length !== 0) erreurs.push('une note est restée');
    attentes.length = 0;
    if (n % 20 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  console.error = dire;
  return { n, vues: [...vues].length, dehors: [...dehors], erreurs, moteur: magasin.moteur.etat, bras: atelier.places.length };
})()`;
interface Bilan {
  n: number;
  vues: number;
  dehors: string[];
  erreurs: string[];
  moteur: string;
  bras: number;
}

describe('des gestes au hasard', () => {
  for (const [i, [nom, iphone]] of Object.entries(IPHONES).entries())
    it(`4 000 sur ${iphone.l} × ${iphone.h}`, async () => {
      const b = await ouvrirLesBras(`bras-hasard-${nom}`, iphone, { finesse: 1 });
      await b.page(NUE);
      const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 1) + i, 4000, iphone.h - iphone.bas));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([4000, 'pret']);
      // Il ne tourne pas en rond dans un coin (une page, une feuille, un nombre de bras) : 11 à 20 selon la graine.
      expect(r.vues).toBeGreaterThan(8);
      expect(plaintes(b)).toEqual([]);
    });
});

describe('à l’œil', () => {
  for (const [nom, iphone] of Object.entries(IPHONES))
    it(`les photos à ${iphone.l} × ${iphone.h}`, async () => {
      const b = await ouvrirLesBras(`bras-photos-${nom}`, iphone, { finesse: 3 });
      for (const t of ['melodie', 'batterie']) {
        await b.toucher('ajouter un bras');
        await b.toucher(`type ${t}`);
        await b.attendre('le bras', `${ETAT}.bras.feuille === null`);
      }
      await b.toucher('ligne 3');
      await b.toucher('lecture');
      await b.attendre('la seconde mesure', `${ETAT}.battement.direct.pas > 20`);
      await photo(b, `bras-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);

      // Ce que coûte une image à trois pixels par point : le calcul de la page, sans ce que fait la carte graphique.
      const cout = await b.page<Record<string, number>>(`(async () => {
        const e = ${ETAT}.ecran, dit = {};
        const mesurer = (avant, fois = 200) => { let t = 0; for (let i = 0; i < fois; i++) { avant(); const de = performance.now(); e.image(); t += performance.now() - de; } return +(t / fois).toFixed(2); };
        dit['le dessin seul'] = mesurer(() => {});
        dit['tout'] = mesurer(() => { e.posee = ''; });
        // Lire un pixel attend que l'image soit vraiment peinte.
        const c2 = document.querySelector('.bras canvas').getContext('2d');
        { let t = 0; for (let i = 0; i < 20; i++) { e.posee = ''; const de = performance.now(); e.image(); c2.getImageData(0, 0, 1, 1); t += performance.now() - de; } dit['tout, peint'] = +(t / 20).toFixed(2); }
        const [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        dit['en lecture, en moyenne'] = +((e.cout - c) / (e.images - n)).toFixed(2);
        return dit;
      })()`);
      writeFileSync(join(BUILD, `bras-image-${nom}.txt`), `${s(cout)} ms, à ${iphone.l} × ${iphone.h}, trois pixels par point\n`); // prettier-ignore
      expect(cout['tout']).toBeLessThan(16);

      await b.toucher('type du bras 3');
      await photo(b, `type-${nom}`);
      expect(await b.hors()).toEqual([]);
      expect(await b.petites()).toEqual([]);
      await b.toucher('DONE');
      await b.toucher('ajouter un bras');
      await b.image();
      await photo(b, `neuf-${nom}`);
      expect(await b.petites()).toEqual([]);
      expect(plaintes(b)).toEqual([]);
    });
});
