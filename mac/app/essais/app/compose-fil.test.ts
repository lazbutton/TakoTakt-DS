// Le fil du son dans COMPOSE (S803), devant le vrai moteur : une note part sur le fil à l'heure où la lecture la touche, de sa
// hauteur dans la grille ; changer de bras change la teinte ; à l'arrêt et au calme, le fil seul. On relève ce qui se trace sur
// la toile du dessus, grain par grain. Les lois, sans fenêtre : essais/unitaires/compose-mouvement.test.ts.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { auMorceauDe, BASSE, BATTERIE, laDemoReprise, projetFait, regle } from './parcours';

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
afterEach(toutFermer);

const TEMPO = 120;
/** Le couplet de la démo, où jouent la basse et la batterie : son intro les fait taire. Son premier pas. */
const [COUPLET, DEBUT] = [1, 8 * 16] as const;
/** Deux notes de la basse, à une seconde l'une de l'autre : son octave, en haut, et sa quinte du dessous, tout en bas. */
const NOTES = [{ k: 0, degre: 4, ligne: 0 }, { k: 8, degre: 5, ligne: 5 }] as const; // prettier-ignore
function morceau(): Projet {
  const pas = Array.from({ length: 16 }, (_, k) => {
    const x = NOTES.find((y) => y.k === k);
    return { reglages: x === undefined ? {} : { 'pas.actif': 1, 'pas.degre': x.degre, 'pas.velocite': 100 }, verrous: {} }; // prettier-ignore
  });
  return projetFait(laDemoReprise(), [
    auMorceauDe('morceau.tempo', TEMPO),
    { op: 'vider_motif', tranche: BASSE },
    regle(BASSE, 'motif.longueur', 16),
    { op: 'poser_pas', tranche: BASSE, rang: 0, pas },
  ]);
}

/** L'éditeur, s'il n'est pas encore fait : sa grille, à sa place. Puis tout grain qui se peint dessus, avec l'heure. */
const RELEVER = `(() => {
  const B = ${ICI};
  window.place = null;
  B.poserUnePiece('editeur', { zones: (C) => { window.place = C; return C.grille === null ? [] : [{ nom: 'la grille', ...C.grille, dessiner: () => undefined }]; } });
  window.grains = [];
  const c = B.ecran.claire.c, arc = c.arc.bind(c);
  c.arc = (x, y, r, ...o) => {
    const m = c.getTransform(), k = B.ecran.claire.k;
    window.grains.push({ x: m.e / k + x, y: m.f / k + y, r, pas: B.battement.direct.pas, teinte: c.fillStyle });
    arc(x, y, r, ...o);
  };
})()`;
interface Grain {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly pas: number;
  readonly teinte: string;
}
interface Place {
  readonly fil: { readonly x: number; readonly y: number; readonly l: number; readonly h: number };
  readonly grille: { readonly y: number; readonly h: number };
}
const dormir = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const grains = (b: BureauOuvert): Promise<Grain[]> => b.app.page('window.grains.splice(0)');
const images = (b: BureauOuvert): Promise<number> => b.app.page(`${ICI}.ecran.images`);
const lire = async (b: BureauOuvert, oui = true): Promise<void> => {
  await b.app.page(`void ${ICI}.atelier.${oui ? 'faireJouer' : 'arreter'}()`);
  await b.attendre(oui ? 'la lecture' : 'l’arrêt', `${ICI}.atelier.joue === ${oui}`);
};

describe('le fil du son', () => {
  it('une note part à son heure, de sa hauteur ; un autre bras, une autre teinte ; au calme et à l’arrêt, le fil seul', async () => {
    const b = await ouvrirLeBureau('compose-fil', TAILLES.portable, { lieu: 'compose', projet: morceau() });
    await b.app.page(`${ICI}.compose.choisir(${COUPLET}, ${BASSE})`);
    await b.app.page(RELEVER);
    await b.image();
    expect(await b.app.page(`${ICI}.ecriture.sorte`)).toBe('degre');
    expect(await grains(b)).toEqual([]);

    await lire(b);
    await b.attendre('deux tours', `${ICI}.battement.direct.pas > ${DEBUT + 34}`);
    const vus = await grains(b);
    const { fil, grille } = await b.app.page<Place>('({ fil: window.place.fil, grille: window.place.grille })');
    // Le premier grain de chaque image dit d'où la note est partie : son chemin est connu, et son âge, c'est la lecture.
    const tetes = vus.filter((g) => Math.abs(g.r - 2.6 / 1.5) < 1e-3);
    expect(tetes.length).toBeGreaterThan(60);
    const ecarts: number[] = [];
    for (const g of tetes) {
      const note = NOTES.findLast((x) => x.k <= g.pas % 16) ?? NOTES[0];
      const u = (((g.pas % 16) - note.k) * 15) / TEMPO / 0.55;
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
      const d = 1 - (1 - u) ** 3;
      const [m, bas, bout] = [fil.l / 2, fil.y + fil.h - 6, fil.l + 8];
      // Sur la descente, seulement : aux deux bouts, la hauteur ne dit plus rien.
      if (Math.abs(g.x - fil.x - m) > 0.01 || g.y > bas - 1 || d > 0.9) continue;
      const depart = (g.y + m - d * (bas + bout)) / (1 - d);
      ecarts.push(Math.abs(depart - (grille.y + ((note.ligne + 0.5) * grille.h) / 6)));
    }
    console.log(`${ecarts.length} images, écart de hauteur au pire : ${Math.max(...ecarts).toFixed(3)} unité`);
    expect(ecarts.length).toBeGreaterThan(30);
    expect(Math.max(...ecarts)).toBeLessThan(0.5);
    // Les deux notes sont passées, et la première dès le premier tour.
    expect(tetes.some((g) => g.pas < DEBUT + 4)).toBe(true);
    expect(tetes.some((g) => g.pas % 16 >= 8)).toBe(true);
    for (const [i, pas] of [0.6, 1.4, 9].entries()) {
      await b.attendre('la photo', `Math.abs(${ICI}.battement.direct.pas % 16 - ${pas}) < 0.5`);
      copyFileSync(await b.photo(`fil-${i + 1}`), join(PHOTOS, `fil-${i + 1}.png`));
    }

    // Tout le son ouvert : on ne voit plus la grille, tout entre par le haut.
    await b.app.page(`void (${ICI}.compose.etage = 'son')`);
    await b.image();
    await grains(b);
    await dormir(1200);
    const hauts = (await grains(b)).map((g) => g.y);
    expect(hauts.length).toBeGreaterThan(0);
    expect(Math.min(...hauts)).toBeLessThan(fil.y + fil.h / 2);
    await b.app.page(`void (${ICI}.compose.etage = 'notes')`);

    await b.app.page(`${ICI}.bureau.choisir(${BATTERIE})`);
    await b.image();
    await grains(b);
    await dormir(1200);
    const teintes = new Set((await grains(b)).map((g) => g.teinte));
    expect(teintes.size).toBe(1);
    expect(teintes.has(tetes[0]?.teinte ?? '')).toBe(false);

    // Coupé, il n'a plus rien à y mettre.
    await b.app.page(`${ICI}.atelier.regler({ tranche: ${BATTERIE}, rang: 0, id: 'tranche.muet' }, 1, 1)`);
    await b.attendre('coupé', `${ICI}.atelier.entendues[${BATTERIE}] === false`);
    await b.image();
    await grains(b);
    await dormir(700);
    expect(await grains(b)).toEqual([]);
    await b.app.page(`${ICI}.bureau.choisir(${BASSE})`);

    await b.moinsDeMouvement(true);
    await dormir(200);
    await grains(b);
    await dormir(1200);
    expect(await grains(b)).toEqual([]);
    await b.moinsDeMouvement(false);
    await b.attendre('il reprend', 'window.grains.length > 0');

    await lire(b, false);
    // La réverbe met une vingtaine de secondes à s'éteindre, et les niveaux la montrent. Le fil se refait avec ceux qu'il
    // touche, mais rien n'y passe plus : pas un grain jusqu'au repos.
    await b.image();
    await grains(b);
    const avant = await b.app.page<Record<string, [number, number]>>(`${ICI}.ecran.releve`);
    let dernieres = -1;
    for (let i = 0; i < 80 && dernieres !== (await images(b)); i++) {
      dernieres = await images(b);
      await dormir(500);
    }
    const apres = await b.app.page<Record<string, [number, number]>>(`${ICI}.ecran.releve`);
    const refaites = Object.keys(apres).filter((nom) => (apres[nom]?.[0] ?? 0) > (avant[nom]?.[0] ?? 0));
    console.log('après l’arrêt se refont encore un moment :', refaites.join(', '));
    expect(await images(b)).toBe(dernieres);
    expect(await grains(b)).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('à 2560 × 1440, en lecture : une image sous 4 ms, et il ne fait redessiner personne', async () => {
    const b = await ouvrirLeBureau('compose-fil-cout', TAILLES.grande, { lieu: 'compose' });
    await b.app.page(`${ICI}.compose.choisir(${COUPLET}, ${BATTERIE})`);
    await b.app.page(RELEVER);
    await lire(b);
    await dormir(500);
    const E = `({ ...${ICI}.ecran.releve, tout: [${ICI}.ecran.images, ${ICI}.ecran.cout] })`;
    const a = await b.app.page<Record<string, [number, number]>>(E);
    await dormir(3000);
    const z = await b.app.page<Record<string, [number, number]>>(E);
    const entre = (nom: string): { fois: number; ms: number } => {
      const [[f0, c0], [f1, c1]] = [a[nom] ?? [0, 0], z[nom] ?? [0, 0]];
      return { fois: f1 - f0, ms: (c1 - c0) / Math.max(f1 - f0, 1) };
    };
    const [sien, tout] = [entre('le fil'), entre('tout')];
    console.log(`le fil : ${sien.ms.toFixed(3)} ms, ${sien.fois} fois ; l'image entière : ${tout.ms.toFixed(2)} ms, ${tout.fois} images`); // prettier-ignore
    expect(sien.fois).toBeGreaterThan(60);
    expect(sien.ms).toBeLessThan(1);
    expect(tout.ms).toBeLessThan(4);
    expect(entre('la grille').fois).toBe(0);
    await lire(b, false);
    expect(await b.plaintes()).toEqual([]);
  });
});
