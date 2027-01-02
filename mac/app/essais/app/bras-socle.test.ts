// L'iPhone debout (S501) devant le vrai moteur, sous de vrais doigts : TRACKS sur un vrai morceau, un morceau repris de
// la DS, la feuille du type, trois doigts sur ce qu'on joue et ce qui les interrompt, le téléphone qu'on tourne, quatre
// mille gestes au hasard, et ce que coûte une image. Les photos aux trois tailles : mac/build/bras-photos/.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Adresse } from '../../src/modele';
import {
  ETAT,
  hasard,
  IPHONES,
  ouvrirLesBras,
  plaintes,
  toutFermerLesCoques,
  type Bilan,
  type BrasOuverts,
} from './bras';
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
    // Les six types, et INPUT dessous.
    const types = (await b.cibles()).map((q) => q.nom).filter((nom) => nom.startsWith('type '));
    expect(types.map((nom) => nom.slice(5))).toEqual(['accords', 'basse', 'arpege', 'melodie', 'batterie', 'boucle', 'entree']); // prettier-ignore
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

describe('un bras qui s’en va sous les doigts', () => {
  it('défait, l’écran le montre encore une image : il ne se choisit plus, et rien ne s’y branche', async () => {
    const b = await ouvrirLesBras('bras-parti');
    await b.toucher('ajouter un bras');
    await b.toucher('type melodie');
    await b.attendre('6 bras', `${A}.places.length === 6`);
    await b.toucher('type du bras 6');
    // Tous dans la même image : l'écran n'a pas le temps de se refaire, et montre encore le bras qu'on vient de défaire.
    await b.page(`(() => {
      const { cibles } = ${ETAT}.ecran;
      for (const nom of ['défaire', 'type entree', 'bras 6', 'MORE']) cibles.findLast((q) => q.nom === nom).faire();
    })()`);
    await b.image();
    expect(await b.page(`[${A}.places.length, ${A}.placeDe(${A}.piste), ${ETAT}.bras.feuille]`)).toEqual([
      5,
      5,
      'plus',
    ]);
    // MORE montre celui qui a pris la suite.
    expect((await b.cibles()).map((q) => q.nom)).toContain('réglage tranche.pano');
    expect(plaintes(b)).toEqual([]);
  });

  it('le dernier, défait sous chaque feuille : celles qui parlent d’un bras laissent la place à un autre', async () => {
    const b = await ouvrirLesBras('bras-dernier');
    await b.page(`void ${A}.places.slice(1).forEach((tranche) => ${A}.faire({ op: 'retirer_piste', tranche }))`);
    // Toutes celles du dossier : une de plus y passera aussi.
    const feuilles = readdirSync(join(import.meta.dirname, '../../src/interface/bras/feuilles'));
    const vues = await b.page<Record<string, (string | null)[]>>(`(async () => {
      const { atelier, bras } = ${ETAT}, vues = {}, tranche = atelier.places[0];
      const image = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      for (const nom of ${s(feuilles)}) {
        const l = (vues[nom] = []);
        bras.fermer(); bras.ouvrir(nom); await image(); l.push(bras.feuille);
        atelier.faire({ op: 'retirer_piste', tranche }); await image(); l.push(bras.feuille);
        atelier.annuler(); await image(); l.push(bras.feuille);
      }
      return vues;
    })()`);
    const dUnBras = ['effets', 'plus', 'scene', 'scene-son', 'sons', 'type'];
    for (const nom of feuilles)
      expect([nom, ...(vues[nom] ?? [])]).toEqual([nom, nom, dUnBras.includes(nom) ? 'neuf' : nom, nom]);
    // Un autre à sa place : ce qui était ouvert ne se rouvre pas sur lui.
    await b.page(`void (${ETAT}.bras.fermer(), ${ETAT}.bras.ouvrir('plus'), ${A}.faire({ op: 'retirer_piste', tranche: ${A}.places[0] }))`); // prettier-ignore
    await b.toucher('type basse');
    await b.attendre('un bras', `${A}.places.length === 1`);
    expect(await b.page(`${ETAT}.bras.feuille`)).toBe(null);
    expect(plaintes(b)).toEqual([]);
  });

  it('4 000 gestes, dont plus d’un sur deux ajoute, ôte, défait ou choisit un bras', async () => {
    const { pro } = IPHONES;
    const b = await ouvrirLesBras('bras-hasard-partis', pro, { finesse: 1 });
    // Sans la règle d'au-dessus, cette graine s'arrêtait à chaque fois avant le cinq centième.
    const surtout = /^(bras \d|un bras de plus|défaire|refaire|REMOVE|MORE|COPY|BACK|type .*)$/;
    const r = await b.page<Bilan>(hasard(Number(process.env['BRAS_GRAINE'] ?? 24), 4000, pro.h - pro.bas, 'steps', true, surtout)); // prettier-ignore
    expect(r.erreurs).toEqual([]);
    expect([r.n, r.moteur]).toEqual([4000, 'pret']);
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
      expect(await b.page(`[${ETAT}?.ecran.doigts.nombre ?? 0, (${ETAT} ?? window.spectacleOuvert).atelier.jeu.notes.length]`)).toEqual([0, 0]); // prettier-ignore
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
    // Sous CHORDS, qui a déjà les degrés, c'est le piano ; et il joue sur le bras d'accords.
    await b.toucher('onglet chords');
    const sous = (await b.cibles()).filter((q) => /^(touche|jouer le degré) /.test(q.nom)).map((q) => q.nom);
    expect([sous.length, sous.every((n) => n.startsWith('touche '))]).toEqual([13, true]);
    await photo(b, 'chords-piano');
    await b.toucher(sous[0] ?? '');
    await b.attendre('la note, puis plus rien', `window.joues.some((x) => x[0] === 0 && x[2] === 0)`);
    await b.toucher('onglet sound');
    await b.page('void (window.joues = [])');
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
  it('couché, le spectacle ; debout, les bras ; et la lecture ne s’arrête pas', async () => {
    const b = await ouvrirLesBras('bras-tourner');
    await b.toucher('lecture');
    await b.attendre('la lecture avance', `${ETAT}.battement.direct.pas > 1`);
    const p0 = await pas(b);
    const { lances } = b.moteur();
    await b.tourner(true);
    await b.attendre('le spectacle', `document.querySelector('#spectacle canvas') !== null && !document.querySelector('.bras')`); // prettier-ignore
    expect(await b.page('window.spectacleOuvert.atelier.joue')).toBe(true);
    await b.tourner(false);
    await b.attendre('les bras', `document.querySelector('.bras') !== null && !document.querySelector('#spectacle')`);
    await b.attendre('elle n’a pas repris du début', `${ETAT}?.battement.direct.pas > ${p0}`);
    expect(await b.page(`${A}.joue`)).toBe(true);
    expect(b.moteur().lances).toBe(lances);
    expect(plaintes(b)).toEqual([]);
  });
});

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
