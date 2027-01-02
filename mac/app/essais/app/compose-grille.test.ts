// La grille des notes (S804) devant le vrai moteur et sous une vraie souris : peindre les forces, changer de bras en
// filigrane, grossir ; rien ne se recouvre dans la plus petite fenêtre ; et ce que coûte une image, huit mesures pleines, en
// lecture. Les photos : mac/build/compose-photos/. Les lois, sans écran : essais/unitaires/compose-grille.test.ts.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { MENU } from '../../src/interface/textes/compose-aide';
import type { Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { laDemoReprise, projetFait, regle, s } from './parcours';
import { ETALONS, lenteur, MESURER } from './vitesse';

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(nom), join(PHOTOS, `${nom}.png`));
afterEach(toutFermer);

const [BASSE, MELODIE, BATTERIE] = [1, 3, 4] as const;
const E = `${ICI}.ecriture`;
/** La démo, et sa mélodie : à chaque pas « k » que garde « pose », une note de la gamme. */
function avec(n: number, pose: (k: number) => { note: number; force: number; duree?: number } | null): Projet {
  const pas = Array.from({ length: n }, (_, k) => {
    const x = pose(k);
    return { reglages: x === null ? {} : { 'pas.actif': 1, 'pas.note': x.note, 'pas.velocite': x.force, 'pas.duree': x.duree ?? 1 }, verrous: {} }; // prettier-ignore
  });
  return projetFait(laDemoReprise(), [
    { op: 'vider_motif', tranche: MELODIE },
    regle(MELODIE, 'motif.longueur', n),
    { op: 'poser_pas', tranche: MELODIE, rang: 0, pas },
  ]);
}
const GAMME = [60, 62, 64, 65, 67, 69, 71, 72];
/** Cent vingt-huit notes : huit mesures pleines. */
const plein = (): Projet => avec(128, (k) => ({ note: GAMME[(k * 3) % 8] ?? 60, force: 40 + ((k * 29) % 88) }));
/** Deux mesures qui se lisent : des longues, des courtes, des douces, des fortes. */
const phrase = (): Projet =>
  avec(32, (k) => {
    const l: Record<number, [number, number, number]> = { 0: [67, 100, 3], 4: [64, 45, 1], 6: [69, 80, 2], 10: [71, 118, 4], 16: [72, 30, 2], 19: [67, 72, 1], 22: [64, 127, 6], 29: [62, 60, 2] }; // prettier-ignore
    const [note, force, duree] = l[k] ?? [];
    return note === undefined || force === undefined || duree === undefined ? null : { note, force, duree };
  });
const forces = (b: BureauOuvert): Promise<number[]> => b.app.page(`${E}.notes.map((x) => x.velocite)`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((x) => x.nom);
/** La molette, avec ⌘ ou ⌥, ou de côté. */
async function rouler(
  b: BureauOuvert,
  [u, v]: readonly [number, number],
  dx: number,
  dy: number,
  modifiers = 0,
): Promise<void> {
  const q = await b.ou('grille');
  const [x, y] = [q.x + q.l * u, q.y + q.h * v];
  await b.app.demander({ faire: 'commande', nom: 'Input.dispatchMouseEvent', parametres: { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy, modifiers } }); // prettier-ignore
  await b.image();
}
const [ALT, CMD] = [1, 4] as const;
/** Deux zones de la grille ne se recouvrent jamais, ni deux de leurs cibles ; la tête, elle, passe par-dessus. */
const recouvertes = (b: BureauOuvert): Promise<string[]> =>
  b.app.page(`(() => { const e = ${ICI}.ecran, l = e.zones.filter((z) => z.dessus !== true), m = [];
    const sur = (a, c) => a.x + a.l > c.x + 0.01 && c.x + c.l > a.x + 0.01 && a.y + a.h > c.y + 0.01 && c.y + c.h > a.y + 0.01;
    l.forEach((a, i) => l.slice(i + 1).forEach((c) => { if (sur(a, c)) m.push(a.nom + ' / ' + c.nom); }));
    const la = e.cibles.filter((q) => /grille|forces|filigrane|phrase|derrière|hauteurs/.test(q.nom)).map((q) => ({ ...q, x: q.x + 4, l: q.l - 8 }));
    la.forEach((a, i) => la.slice(i + 1).forEach((c) => { if (sur(a, c)) m.push(a.nom + ' / ' + c.nom); }));
    return m; })()`);
/** Le bord d'une section, sur la carte, se tire : plus étroit que 24 points à dessein (S820). */
const BORD = /^bord \d+$/;
const propre = async (b: BureauOuvert): Promise<void> =>
  expect([await recouvertes(b), await b.hors(), await b.petites(BORD), await b.plaintes()]).toEqual([[], [], [], []]);

describe('à la souris, dans la plus petite fenêtre', () => {
  it('les forces d’un trait, un seul « défaire » ; le filigrane se choisit et mène à son bras ; le zoom', async () => {
    const b = await ouvrirLeBureau('compose-grille-petite', TAILLES.petite, {
      lieu: 'compose',
      projet: plein(),
      finesse: 2,
    });
    await b.cliquer('ligne 4');
    await photo(b, 'grille-petite-pleine');
    await propre(b);

    // Cent vingt-huit forces d'un trait, puis toutes rendues d'un coup.
    const avant = await forces(b);
    await b.cliquer('montrer les forces');
    await propre(b);
    const q = await b.ou('forces');
    await b.tirer('forces', q.l * 0.995, -q.h * 0.7, { ou: [0.001, 0.85] });
    const apres = await forces(b);
    expect(apres.filter((x, i) => x !== avant[i]).length).toBeGreaterThan(100);
    expect(apres.every((x, i) => i === 0 || x >= (apres[i - 1] ?? 0))).toBe(true);
    await photo(b, 'grille-petite-forces');
    await b.cliquer('défaire');
    expect(await forces(b)).toEqual(avant);
    await b.cliquer('montrer les forces');

    // D'office, les accords derrière une mélodie ; son nom ouvre les autres ; aucun, puis un autre.
    const derriere = (): Promise<number | undefined> =>
      b.app.page(`${ICI}.atelier.ecran['compose.filigrane']?.['${MELODIE}']`);
    expect(await noms(b)).toContain('filigrane');
    await b.cliquer('choisir le filigrane');
    await photo(b, 'grille-petite-choisir');
    await propre(b);
    await b.cliquer('derrière 5');
    expect(await derriere()).toBe(BATTERIE);
    await b.cliquer('choisir le filigrane');
    await b.cliquer('derrière aucun');
    expect(await noms(b)).not.toContain('filigrane');
    await propre(b);
    await b.cliquer('remettre un filigrane');
    await b.cliquer('derrière 5');
    await photo(b, 'grille-petite-batterie');
    await b.cliquer('filigrane');
    expect(await b.app.page(`${ICI}.atelier.piste`)).toBe(BATTERIE);
    await b.cliquer('ligne 4');

    // ⌘ molette : le pas sous la souris y reste. Un clic écrit là où l'on voit.
    await rouler(b, [0.5, 0.5], 0, -600, CMD);
    expect(await noms(b)).toContain('carte de la phrase');
    await propre(b);
    await photo(b, 'grille-petite-grossie');
    await b.auMenu('grille', MENU.oterIci, { ou: [0.5, 0.5] });
    const reste = await b.app.page<number[]>(`${E}.notes.map((x) => x.k)`);
    if (reste.length === 127) {
      const ote = Array.from({ length: 128 }, (_, k) => k).find((k) => !reste.includes(k)) ?? -1;
      expect([63, 64]).toContain(ote);
      await b.cliquer('défaire');
    }
    // ⌥ molette : moins de lignes ; SHOW ALL remontre tout.
    await rouler(b, [0.5, 0.5], 0, -120, ALT);
    await photo(b, 'grille-petite-haute');
    await propre(b);
    await b.cliquer('toute la phrase');
    expect(await noms(b)).not.toContain('carte de la phrase');
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('ce que coûte une image', () => {
  it('huit mesures pleines, le filigrane et les repères, à 2560 × 1440, en lecture : sous 4 ms', async () => {
    const b = await ouvrirLeBureau('compose-grille-vite', TAILLES.grande, {
      lieu: 'compose',
      projet: plein(),
      finesse: 2,
    });
    await b.cliquer('ligne 4');
    await b.cliquer('choisir le filigrane');
    await b.cliquer('derrière 5');
    expect(await noms(b)).toContain('filigrane');
    await b.cliquer('lecture');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 2`);
    const l = await b.app.page<{
      etalons: number[];
      image: number;
      pire: number;
      zones: Record<string, [number, number]>;
      pas: number;
    }>(`(async () => {
      const e = ${ICI}.ecran, etalons = ${ETALONS}, r0 = e.releve, p0 = ${ICI}.battement.direct.pas;
      const [n, k] = [e.images, e.cout];
      let pire = 0, avant = e.cout;
      const fin = performance.now() + 8000;
      while (performance.now() < fin) {
        await new Promise((ok) => requestAnimationFrame(ok));
        pire = Math.max(pire, e.cout - avant); avant = e.cout;
      }
      const r1 = e.releve;
      const zones = Object.fromEntries(Object.entries(r1).map(([nom, [f, c]]) => [nom, [f - (r0[nom]?.[0] ?? 0), +(c - (r0[nom]?.[1] ?? 0)).toFixed(1)]]));
      return { etalons, image: (e.cout - k) / (e.images - n), pire, zones, pas: ${ICI}.battement.direct.pas - p0 };
    })()`);
    await photo(b, 'grille-grande-pleine');
    const refaite = await b.app.page<number>(`(() => {
      const e = ${ICI}.ecran, mesurer = ${MESURER}(e), p = e.posees.get('la grille');
      return mesurer(() => { p.sale = true; });
    })()`);
    const lente = lenteur(l.etalons);
    const dit = { 'une image en lecture, ms': Number(l.image.toFixed(2)), 'la pire, ms': Number(l.pire.toFixed(1)), 'une image où la grille se refait, ms': refaite, 'pas joués': Number(l.pas.toFixed(1)), 'machine, combien de fois plus lente': Number(lente.toFixed(2)), zones: l.zones }; // prettier-ignore
    console.log(s(dit));
    writeFileSync(join(BUILD, 'compose-grille-vitesse.txt'), `${s(dit)}\n`);
    expect(l.image).toBeLessThan(4 * lente);
    // La lecture a passé des dizaines de pas : la grille ne s'est refaite qu'à un tour de la phrase, s'il y en a eu un.
    expect(l.pas).toBeGreaterThan(40);
    expect(l.zones['la grille']?.[0]).toBeLessThanOrEqual(1);
    expect(l.zones['la tête']?.[0]).toBeGreaterThan(100);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`une mélodie, une basse, des accords, à ${TAILLES[nom].join(' × ')}`, async () => {
      const b = await ouvrirLeBureau(`compose-grille-${nom}`, TAILLES[nom], {
        lieu: 'compose',
        projet: phrase(),
        finesse: 2,
      });
      await b.cliquer('ligne 4');
      await b.app.page(`${E}.prendre([0, 4, 6], true)`);
      await b.image();
      await photo(b, `grille-${nom}-prises`);
      await b.app.page(`${E}.lacher()`);
      await b.cliquer('lecture');
      await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 10.4`);
      await photo(b, `grille-${nom}-melodie`);
      await b.cliquer('ligne 2');
      expect(await b.app.page(`${ICI}.atelier.piste`)).toBe(BASSE);
      await photo(b, `grille-${nom}-basse`);
      await b.cliquer('ligne 1');
      await photo(b, `grille-${nom}-accords`);
      await propre(b);
      for (const lieu of ['compose'] as const) {
        await b.app.page(`${ICI}.bureau.aller('${lieu}')`);
        await b.cliquer('lecture');
        await b.image();
        await photo(b, `grille-${nom}-${lieu}`);
      }
    });
});
