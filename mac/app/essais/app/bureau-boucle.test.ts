// LOOP et ce qu'on joue en bas, dans COMPOSE (S614, S834), devant le vrai moteur et sous une vraie souris :
// attraper ce qui vient de passer, trop tôt et à l'arrêt ; mélanger, tirer, hausser, retourner ; jouer chaque sorte de bras à
// la souris, au clavier du Mac, et voir ce que joue un autre clavier ; des gestes au hasard, qui se défont tous.
// Les lois de la boucle, et ce qu'elle rend, sont essayées avec l'iPhone (bras-boucle.test.ts). Les photos :
// mac/build/bureau-photos/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { IdReglage } from '../../src/gen/registre';
import {
  ICI,
  ouvrirLeBureau,
  SUR_LE_MOT,
  TAILLES,
  toutFermer,
  type BureauOuvert,
  type OptionsDuBureau,
} from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { s } from './parcours';
import { MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));

afterEach(toutFermer);

const A = `${ICI}.atelier`;
/** La page où l'on compose : on y écrit dans une section, pas dans une lettre (S824). */
const ouvrir = (
  nom: string,
  taille: readonly [number, number] = TAILLES.portable,
  o: OptionsDuBureau = {},
): Promise<BureauOuvert> => ouvrirLeBureau(nom, taille, { ...o, lieu: 'compose' });
const [ACCORDS, BASSE, , MELODIE, KIT] = [0, 1, 2, 3, 4] as const;
const morceau = (b: BureauOuvert): Promise<string> =>
  b.app
    .page(`(() => { const r = (x) => Array.isArray(x) ? x.map(r) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, r(x[k])])) : x;
    const { ecran, ...p } = ${A}.projet; return JSON.stringify(r(p)); })()`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const choisir = async (b: BureauOuvert, t: number): Promise<void> => {
  await b.app.page(`void ${ICI}.bureau.choisir(${t})`);
  await b.image();
};
const position = `(${ICI}.magasin.position?.pas_morceau ?? 0)`;
/** La tranche que joue chacune des huit cases de A et B ; −1 : aucune. */
const cases = (b: BureauOuvert): Promise<number[]> =>
  b.app.page(`(() => { const d = 16 * ${ICI}.ecriture.depart(); return [0, 1, 2, 3, 4, 5, 6, 7].map((j) => ${A}.projet.pistes[${A}.piste].futs.findIndex((f) => f.frappes[d + j * 4]?.reglages['frappe.actif'] === 1)); })()`); // prettier-ignore
/** Attrape les deux dernières mesures, en un bras de plus. */
async function attraper(b: BureauOuvert): Promise<number> {
  const n = await b.app.page<number>(`${A}.places.length`);
  await b.app.page(`${A}.lire()`);
  await b.attendre('deux mesures passées', `${position} > 34`);
  await b.cliquer('ajouter un bras');
  await b.cliquer('type boucle');
  await b.attendre('la boucle', `${A}.places.length === ${n + 1}`);
  await b.attendre('sa feuille se referme', `${ICI}.bureau.feuille === null`);
  await b.image();
  return b.app.page(`${A}.piste`);
}
/** Dans la plus petite fenêtre, M et S de huit fûts font une vingtaine de points au lieu de vingt-quatre (S805, au plan). */
const SERRES = /^(couper|seul) fût \d 2\d\.\d × 2\d/;
const sain = async (b: BureauOuvert, serres = false): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  // Les bords des sections, sur la carte, sont fins exprès : ils se tirent le long d'une ligne (S820).
  const petites = await b.petites(/^bord \d+$/);
  expect(serres ? petites.filter((x) => !SERRES.test(x)) : petites).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};

describe('une boucle', () => {
  it('à l’arrêt, rien ; trop tôt, elle écoute et vient d’elle-même ; les autres se taisent ; un seul « défaire »', async () => {
    const b = await ouvrir('bureau-boucle');
    const [neuf, avant] = [await morceau(b), await b.app.page<number[]>(`${A}.places`)];
    await b.cliquer('ajouter un bras');
    await b.cliquer('type boucle');
    await photo(b, 'boucle-arret');
    expect(await morceau(b)).toBe(neuf);
    await b.cliquer('lecture');
    await b.attendre('elle joue', `${position} > 6`);
    await b.cliquer('type boucle');
    await b.app.page('new Promise((ok) => setTimeout(ok, 300))');
    await photo(b, 'boucle-ecoute');
    expect(await morceau(b)).toBe(neuf);
    await b.attendre('elle vient', `${A}.places.length === ${avant.length + 1}`);
    expect(await b.app.page<number>(position)).toBeGreaterThan(32);
    await b.attendre('sa feuille se referme', `${ICI}.bureau.feuille === null`);
    const muets = `${A}.places.map((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0)`;
    expect(await b.app.page(muets)).toEqual([...avant.map(() => true), false]);
    const t = await b.app.page<number>(`${A}.piste`);
    await b.attendre('elle sonne', `${ICI}.battement.direct.niveaux[${t}] > 0.05`);
    await sain(b);
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(neuf);
    // Refermer la feuille, c'est ne plus rien attendre.
    await b.app.page(`${A}.arreter()`);
    await b.attendre('l’arrêt', `!${A}.joue`);
    await b.app.page(`${A}.lire()`);
    await b.attendre('elle repart', `${A}.joue && ${position} > 4 && ${position} < 20`);
    await b.cliquer('ajouter un bras');
    await b.cliquer('type boucle');
    await b.app.page('new Promise((ok) => setTimeout(ok, 200))');
    await b.frapper('Escape');
    await b.attendre('trois mesures', `${position} > 50`);
    expect(await morceau(b)).toBe(neuf);
  });

  it('SHUFFLE, SLICE, PITCH, WAY, d’une tranche ou de toutes ; CATCH la remplace ; en changer de type et revenir', async () => {
    const b = await ouvrir('bureau-boucle-regler', TAILLES.petite);
    const t = await attraper(b);
    await b.app.page(`${A}.arreter()`);
    const tout = await morceau(b);
    const un = async (faire: () => Promise<void>): Promise<void> => {
      await faire();
      expect(await morceau(b)).not.toBe(tout);
      await b.cliquer('défaire');
      expect(await morceau(b)).toBe(tout);
    };
    expect(await cases(b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    await photo(b, 'boucle');
    // Même avec PASTE, aucun mot de la ligne ne couvre son voisin.
    await b.app.page(
      `(() => { const e = ${ICI}.ecriture; e.toucher(0); e.prendre([0], true); ${ICI}.clavier.enfoncer(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', metaKey: true })); e.lacher(); })()`,
    );
    const y = (await b.ou('PASTE')).y;
    const ligne = (await b.cibles()).filter((q) => Math.abs(q.y - y) < 2).toSorted((p, q) => p.x - q.x);
    expect(ligne.flatMap((q, i) => { const p = ligne[i - 1]; return p !== undefined && q.x < p.x + p.l - 0.6 ? [`${p.nom} et ${q.nom}`] : []; })).toEqual([]); // prettier-ignore
    await photo(b, 'boucle-coller');
    await sain(b);
    await un(async () => {
      await b.cliquer('SHUFFLE');
      const l = await cases(b);
      expect(l).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(l.toSorted()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    });
    const v = (id: IdReglage, rang: number): Promise<number> => b.valeur({ tranche: t, rang, id });
    // Le troisième pavé : sa tranche, sa hauteur, son sens.
    await b.cliquer('grille', { ou: [9.5 / 32, 0.8] });
    await un(() => b.cliquer('réglage tranche').then(() => b.cliquer('réglage tranche')));
    await un(async () => {
      await b.tirer('réglage fut_huit.accord', 30, 0);
      expect(await v('fut_huit.accord', 2)).toBeGreaterThan(0);
      expect(await v('fut_huit.accord', 3)).toBe(0);
    });
    await un(async () => {
      await b.cliquer('réglage fut_echantillon.sens');
      await b.cliquer('réglage fut_echantillon.sens');
      expect([await v('fut_echantillon.sens', 2), await v('fut_echantillon.sens', 1)]).toEqual([1, 0]);
      await photo(b, 'boucle-envers');
    });
    // Toutes à la fois ; un double clic les remet toutes.
    await b.tirer('réglage fut_huit.accord@toutes', -30, 0);
    const bas = await Promise.all([0, 3, 7].map((f) => v('fut_huit.accord', f)));
    expect(bas[0]).toBeLessThan(0);
    expect(new Set(bas).size).toBe(1);
    await b.cliquer('réglage fut_huit.accord@toutes', { ...SUR_LE_MOT, fois: 2 });
    expect(await v('fut_huit.accord', 5)).toBe(0);
    await b.cliquer('défaire');
    await b.cliquer('défaire');
    expect(await morceau(b)).toBe(tout);
    // D'autres mesures ne changent pas la largeur d'une tranche.
    await b.cliquer('4 mesures');
    expect(await b.app.page(`${ICI}.ecriture.vue.tenue`)).toBe(4);
    await b.cliquer('défaire');
    // CATCH en prend une autre, à la même place.
    await b.app.page(`${A}.lire()`);
    await b.attendre('deux mesures passées', `${position} > 34 && ${A}.joue`);
    const places = await b.app.page(`${A}.places`);
    await un(async () => {
      await b.app.page(`void (window.une = ${A}.projet.pistes[${t}].futs[0].echantillon)`);
      await b.cliquer('CATCH');
      await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
      await photo(b, 'boucle-catch');
      await b.attendre('une autre', `${A}.projet.pistes[${t}].futs[0].echantillon !== window.une`);
      expect(await b.app.page(`${A}.places`)).toEqual(places);
    });
    // Un autre type, puis LOOP : elle revient telle quelle. TYPE est au menu de sa ligne.
    await b.auMenu(`ligne ${await b.app.page<number>(`${ICI}.bureau.place`)}`, 'TYPE');
    await b.cliquer('type melodie');
    await b.attendre('une mélodie', `${ICI}.ecriture.sorte === 'note'`);
    await b.cliquer('type boucle');
    await b.attendre('la boucle', `${ICI}.ecriture.sorte === 'tranche'`);
    expect(await cases(b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('huit mesures, un seul bras', () => {
  it('se choisissent sous LOOP ; lui seul se tait ; CATCH en reprend une, depuis le panneau', async () => {
    const b = await ouvrir('bureau-boucle-huit');
    await b.app.page(`${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 240)`);
    await b.app.page(`${A}.lire()`);
    await b.attendre('huit mesures ont passé', `${position} > ${8 * 16 + 6}`);
    const avant = await b.app.page<number[]>(`${A}.places`);
    await b.cliquer('ajouter un bras');
    for (let i = 0; i < 2; i++) await b.cliquer('combien de mesures');
    for (let i = 0; i <= avant.indexOf(BASSE); i++) await b.cliquer('d’où l’attraper');
    await photo(b, 'boucle-huit-choix');
    await sain(b);
    await b.cliquer('type boucle');
    await b.attendre('la boucle', `${A}.places.length === ${avant.length + 1}`);
    await b.attendre('sa feuille se referme', `${ICI}.bureau.feuille === null`);
    expect(await b.app.page(`${A}.valeur({ tranche: ${A}.piste, rang: 0, id: 'motif.longueur' })`)).toBe(128);
    expect(
      await b.app.page(`${A}.places.filter((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) !== 0)`),
    ).toEqual([BASSE]);
    // La grille les montre toutes, une mesure chacune.
    expect(await b.app.page(`${ICI}.ecriture.notes.map((n) => n.k)`)).toEqual([0, 16, 32, 48, 64, 80, 96, 112]);
    await b.app.page('new Promise((ok) => setTimeout(ok, 1500))');
    await photo(b, 'boucle-huit');
    await sain(b);
    for (const quoi of ['d’où l’attraper', 'combien de mesures']) await b.cliquer(quoi);
    await photo(b, 'boucle-huit-compo');
    await sain(b);
  });
});

describe('ce qu’on joue en bas', () => {
  it('chaque sorte de bras, à la souris : la note part, se voit, se lâche ; glisser passe à la suivante', async () => {
    const b = await ouvrir('bureau-jouer');
    const tout = await morceau(b);
    const tenu = (): Promise<[number[], number[]]> => b.app.page(`[${A}.jeu.notes, ${A}.jeu.futs]`);
    const tenir = async (de: string, vers: string, un: unknown, deux: unknown): Promise<void> => {
      const [p, q] = [await b.ou(de), await b.ou(vers)];
      const bas = (r: typeof p): number => r.y + r.h * 0.85;
      await b.souris('mousePressed', p.mx, bas(p));
      expect(await tenu(), de).toEqual(un);
      await b.image();
      await photo(b, `jouer-${de.replaceAll(/[^a-z0-9]/gi, '-')}`);
      await b.souris('mouseMoved', q.mx, bas(q), { buttons: 1 });
      expect(await tenu(), vers).toEqual(deux);
      await b.souris('mouseReleased', q.mx, bas(q));
      expect(await tenu()).toEqual([[], []]);
    };
    await choisir(b, MELODIE);
    const [premiere, ...autres] = (await noms(b)).filter((n) => n.startsWith('touche '));
    expect(autres).toHaveLength(24);
    const base = await b.app.page<number>(`${ICI}.touches.premiere(${MELODIE})`);
    await tenir(premiere ?? '', autres[1] ?? '', [[base], []], [[base + 4], []]);
    await sain(b);
    await choisir(b, ACCORDS);
    const degre = (d: number): Promise<number[]> => b.app.page(`${ICI}.touches.sept(${ACCORDS})[${d}]`);
    await tenir('jouer le degré 1', 'jouer le degré 5', [await degre(0), []], [await degre(4), []]);
    await sain(b);
    // Pendant qu'on règle un accord, ses notes se cherchent une à une.
    await b.cliquer('accord 2');
    expect((await noms(b)).filter((n) => n.startsWith('touche '))).toHaveLength(25);
    await choisir(b, KIT);
    // L'accord choisi s'est fait entendre.
    await b.attendre('il se tait', `${A}.jeu.notes.length === 0`);
    await tenir('jouer le fût 3', 'jouer le fût 4', [[], [2]], [[], [3]]);
    expect(await b.app.page(`${ICI}.futs.choisi`)).toBe(3);
    await sain(b);
    // Rien ne s'est écrit.
    expect(await morceau(b)).toBe(tout);
  });

  it('au clavier du Mac, ce qu’on voit ; Z et X décalent ; un autre clavier s’y allume, et les touches le suivent', async () => {
    const b = await ouvrir('bureau-jouer-clavier');
    const touche = (code: string, quoi: 'enfoncer' | 'lever'): Promise<unknown> =>
      b.app.page(`void ${ICI}.clavier.${quoi}(new KeyboardEvent('keydown', { code: ${s(code)}, key: 'q' }))`);
    const notes = (): Promise<number[]> => b.app.page(`${A}.jeu.notes`);
    await choisir(b, BASSE);
    const base = await b.app.page<number>(`${ICI}.touches.premiere(${BASSE})`);
    await touche('KeyA', 'enfoncer');
    expect(await notes()).toEqual([base]);
    await touche('KeyX', 'enfoncer');
    await touche('KeyA', 'lever');
    expect(await notes()).toEqual([]);
    await touche('KeyA', 'enfoncer');
    expect(await notes()).toEqual([base + 12]);
    await touche('KeyA', 'lever');
    await choisir(b, ACCORDS);
    await touche('KeyD', 'enfoncer');
    expect(await notes()).toEqual(await b.app.page(`${ICI}.touches.sept(${ACCORDS})[2]`));
    await touche('KeyD', 'lever');
    // Une note d'un clavier branché, telle que le moteur la dit.
    await choisir(b, MELODIE);
    const dehors = (note: number, velocite: number): Promise<unknown> =>
      b.app.page(`${A}.jeu.entendre({ type: 'note_jouee', tranche: ${MELODIE}, note: ${note}, velocite: ${velocite}, midi: 1, lecture: 0, pas_morceau: 0 }, ${MELODIE}, false)`); // prettier-ignore
    await dehors(100, 90);
    await b.image();
    const la = await b.app.page<number>(`${ICI}.touches.premiere(${MELODIE})`);
    expect(100 - la).toBeGreaterThanOrEqual(0);
    expect(100 - la).toBeLessThanOrEqual(24);
    await photo(b, 'jouer-dehors');
    await dehors(100, 0);
    expect(await notes()).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  // Chaque long tirage part d'une boucle fraîche : il fait plus de gestes que l'historique n'en garde, et tout défaire n'y
  // ramène pas toujours.
  for (const tirages of [[0, 1, 2], [3]])
    it(`quatre mille sur une boucle, sans erreur ; et tout défaire rend le morceau de départ (${tirages.join(', ')})`, async () => {
      const b = await ouvrir(`bureau-hasard-boucle-${tirages[0]}`);
      const t = await attraper(b);
      await b.app.page(`${A}.arreter()`);
      const de = await morceau(b);
      const graine = Number(process.env['BUREAU_GRAINE'] ?? 61);
      const defaire = `(() => { for (let n = 0; n < 20000 && ${A}.aAnnuler !== null && ${A}.aAnnuler !== window.laPrise; n++) ${A}.annuler(); ${ICI}.bureau.fermer(); ${ICI}.bureau.choisir(${t}); })()`;
      await b.app.page(`void (window.laPrise = ${A}.aAnnuler)`);
      for (const i of tirages) {
        const r = await b.app.page<Bilan>(hasard(graine + i, i < 2 ? 80 : 1900, 'grille'));
        expect(r.erreurs).toEqual([]);
        expect(r.dehors).toEqual([]);
        expect(r.vues.some((x) => x.endsWith('tranche'))).toBe(true);
        await b.app.page(defaire);
        if (i < 2) expect((await morceau(b)) === de, `tirage ${i}`).toBe(true);
      }
      expect(await b.plaintes()).toEqual([]);
    });
});

describe('à l’œil', () => {
  for (const [nom, taille] of Object.entries(TAILLES))
    it(`les photos à ${taille.join(' × ')}, et ce que coûte une image`, async () => {
      const b = await ouvrir(`bureau-jouer-${nom}`, taille, { finesse: 2 });
      for (const [quoi, t] of [
        ['melodie', MELODIE],
        ['basse', BASSE],
        ['accords', ACCORDS],
        ['kit', KIT],
      ] as const) {
        // prettier-ignore
        await choisir(b, t);
        await b.image();
        await photo(b, `bas-${quoi}-${nom}`);
        await sain(b, nom === 'petite');
      }
      await attraper(b);
      await photo(b, `bas-boucle-${nom}`);
      await sain(b, nom === 'petite');
      if (nom !== 'grande') return;
      const cout = await b.app.page<Record<string, number>>(`(async () => {
        const e = ${ICI}.ecran, mesurer = ${MESURER}(e);
        const tout = mesurer(() => { e.rangees = ''; }), [n, c] = [e.images, e.cout];
        await new Promise((ok) => setTimeout(ok, 1500));
        return { tout, 'en lecture, en moyenne': +((e.cout - c) / (e.images - n)).toFixed(2) };
      })()`);
      writeFileSync(join(BUILD, 'bureau-boucle-vitesse.txt'), `${s(cout)} ms, à 2560 × 1440, deux pixels par point, une boucle en lecture\n`); // prettier-ignore
      expect(cout['tout']).toBeLessThan(16);
    });
});
