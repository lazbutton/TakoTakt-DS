// Les bras de COMPOSE (S821), devant le vrai moteur et sous une vraie souris : tout ce que faisait la colonne se fait dans la
// console, huit bras tiennent dans la plus petite fenêtre, la pieuvre ne bouge que s'il y a de quoi, et ce que cela coûte.
// Les photos : mac/build/compose-photos/bras-*.png.
import { appendFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'compose-photos');
const A = `${ICI}.atelier`;
const volume = (tranche: number) => ({ tranche, rang: 0, id: 'tranche.volume' }) as const;
const muet = (tranche: number) => ({ tranche, rang: 0, id: 'tranche.muet' }) as const;
type Releve = Readonly<Record<string, readonly [number, number]>>;

afterEach(toutFermer);

const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  mkdirSync(PHOTOS, { recursive: true });
  copyFileSync(await b.photo(nom), join(PHOTOS, `bras-${nom}.png`));
};
/** Une mesure, gardée à côté des photos. */
function noter(s: string): void {
  mkdirSync(PHOTOS, { recursive: true });
  appendFileSync(join(PHOTOS, 'bras-mesures.txt'), `${s}\n`);
}
const images = (b: BureauOuvert): Promise<number> => b.app.page(`${ICI}.ecran.images`);
const releve = (b: BureauOuvert): Promise<Releve> => b.app.page(`${ICI}.ecran.releve`);
/** Attend que plus rien ne se dessine ; rend combien d'images en tout. */
async function auRepos(b: BureauOuvert): Promise<number> {
  for (let i = 0, avant = -1; i < 40; i++) {
    const ici = await images(b);
    if (ici === avant) return ici;
    avant = ici;
    await attendre(300);
  }
  throw new Error('la fenêtre ne se repose jamais');
}
/** Fait ce que dit cette ligne du menu d'une cible. */
const auMenu = async (b: BureauOuvert, cible: string, mot: string): Promise<string[]> => {
  // Le bras vient d'arriver : sa ligne, elle, à l'image d'après.
  await b.ou(cible);
  return b.app.page(`(() => { const l = ${ICI}.ecran.cibles.findLast((q) => q.nom === ${JSON.stringify(cible)}).menu();
    l.find((x) => x.mot === ${JSON.stringify(mot)})?.faire(); return l.map((x) => x.mot); })()`);
};
/** Jusqu'à huit bras, chacun son son. */
const aHuit = (b: BureauOuvert): Promise<unknown> =>
  b.app.page(`(() => { for (const tranche of [3, 1, 0]) ${A}.faire({ op: 'dupliquer_piste', tranche }); })()`);

describe('la console', () => {
  it('fait tout ce que faisait la colonne, un « défaire » chacun', async () => {
    const b = await ouvrirLeBureau('compose-bras', TAILLES.portable, { lieu: 'compose' });
    const places = (): Promise<number[]> => b.app.page(`[...${A}.places]`);
    const place = (): Promise<number> => b.app.page(`${ICI}.bureau.place`);
    const defaire = (): Promise<unknown> => b.frapper('z', { cmd: true });
    await b.ou('ligne 5');
    await photo(b, 'arret');

    // Choisir, par la ligne et par la pieuvre ; le fader, lui, ne choisit pas.
    await b.cliquer('ligne 2');
    expect(await place()).toBe(2);
    await b.cliquer('elle', { ou: [0.5, 0.97] });
    expect(await place()).toBe(5);
    await b.cliquer('elle', { ou: [0.45, 0.1] });
    expect(await place()).toBe(5);

    // Son volume : le fader suit la souris, ⇧ dix fois plus fin ; la molette ; un double clic le remet ; on le tape.
    const v0 = await b.valeur(volume(1));
    await b.tirer('volume 2', -20, 0);
    const v1 = await b.valeur(volume(1));
    expect(v1).toBeLessThan(v0);
    expect(await place()).toBe(5);
    await b.tirer('volume 2', -20, 0, { maj: true });
    const v2 = await b.valeur(volume(1));
    expect(v1 - v2).toBeLessThan((v0 - v1) / 2);
    await defaire();
    await defaire();
    expect(await b.valeur(volume(1))).toBe(v0);
    await b.rouler('volume 2', 100);
    expect(await b.valeur(volume(1))).not.toBe(v0);
    await b.cliquer('volume 2', { fois: 2 });
    expect(await b.valeur(volume(1))).toBe(0);
    await b.cliquer('valeur 2');
    await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
    for (const c of '-7.5') await b.frapper(c);
    await photo(b, 'taper');
    await b.frapper('Enter');
    expect(await b.valeur(volume(1))).toBe(-7.5);
    // Et de côté, sur la ligne, comme dans la colonne.
    await b.tirer('ligne 2', -20, 0);
    expect(await b.valeur(volume(1))).toBeLessThan(-7.5);
    expect(await place()).toBe(2);

    // La ranger, d'un seul « défaire ».
    const avant = await places();
    await b.tirer('ligne 1', 0, 2 * (await b.ou('ligne 1')).h);
    expect(await places()).toEqual([avant[1], avant[2], avant[0], ...avant.slice(3)]);
    await defaire();
    expect(await places()).toEqual(avant);

    // M, S, et le bouton droit sur M. Dans le Refrain, où tous jouent : l'Intro tait la basse et la batterie.
    await b.app.page(`(${ICI}.compose.choisir(2), 0)`);
    await b.frapper(' ');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 2`);
    await b.cliquer('couper 3');
    expect(await b.valeur(muet(2))).toBe(1);
    await b.attendre('le moteur la tait', `${A}.entendues[2] === false`);
    await attendre(1200);
    await photo(b, 'coupe');
    await b.cliquer('couper 3');
    for (const [cible, o] of [
      ['seul 1', {}],
      ['couper 1', { droit: true }],
    ] as const) {
      // prettier-ignore
      await b.cliquer(cible, o);
      await b.attendre('les autres se taisent', `${A}.entendues[0] !== false && ${A}.entendues[1] === false`);
      await b.cliquer(cible, o);
      await b.attendre('elles reviennent', `${A}.entendues[1] !== false`);
    }
    await b.frapper(' ');

    // Un double clic nomme, dans un vrai champ.
    await b.cliquer('ligne 2', { fois: 2 });
    await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
    for (const c of 'sub 2') await b.frapper(c);
    await b.frapper('Enter');
    expect(await b.app.page(`[${A}.nomDe(1), ${ICI}.bureau.place]`)).toEqual(['sub 2', 2]);

    // « ··· » et le bouton droit disent la même chose, d'un bras qui n'est pas le choisi.
    const mots = ['TYPE', 'NAME', 'SOLO', 'COPY', 'REMOVE'];
    expect(await auMenu(b, 'ligne 3', '')).toEqual(mots);
    expect(await auMenu(b, '··· 3', 'NAME')).toEqual(mots);
    await b.attendre('le nom du troisième', `${ICI}.bureau.saisie?.quoi === 'bras' && ${ICI}.bureau.place === 3`);
    await b.frapper('Escape');
    await auMenu(b, '··· 4', 'COPY');
    await b.attendre('six bras', `${A}.places.length === 6`);
    await auMenu(b, '··· 6', 'REMOVE');
    await b.attendre('cinq bras', `${A}.places.length === 5`);
    await auMenu(b, '··· 1', 'TYPE');
    expect(await b.app.page(`[${ICI}.bureau.feuille, ${ICI}.bureau.place]`)).toEqual(['type', 1]);
    await b.frapper('Escape');
    await b.cliquer('ajouter un bras');
    expect(await b.app.page(`${ICI}.bureau.feuille`)).toBe('neuf');
    await b.frapper('Escape');

    // Un son qu'on tire d'une autre pièce : la ligne le dit, et le prend ; lâché ailleurs, il n'est pas à elle.
    const tirer = async (ou: string, sorte: string): Promise<unknown> => {
      await b.app.page(
        `(() => { window.pris = null; ${ICI}.compose.tire = { sorte: '${sorte}', dessiner() {}, lacher: (x) => { window.pris = x; } }; })()`,
      );
      const q = await b.ou(ou);
      await b.souris('mousePressed', 5, 600);
      await b.souris('mouseMoved', q.mx, q.my, { buttons: 1 });
      await b.image();
      if (sorte === 'son') await photo(b, 'tirer');
      await b.souris('mouseReleased', q.mx, q.my);
      return b.app.page(`[window.pris, ${ICI}.compose.tire === null]`);
    };
    expect(await tirer('ligne 4', 'son')).toEqual([{ section: null, tranche: 3 }, true]);
    expect(await tirer('volume 2', 'effet')).toEqual([{ section: null, tranche: 1 }, true]);
    expect(await tirer('ligne 4', 'suite')).toEqual([null, false]);
    expect(await b.plaintes()).toEqual([]);
  });

  it('huit bras tiennent à toutes les tailles, à vingt-quatre points ; une image reste sous 4 ms', async () => {
    const b = await ouvrirLeBureau('compose-bras-huit', TAILLES.petite, { lieu: 'compose' });
    await aHuit(b);
    await b.app.page(`${A}.faireJouer()`);
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 2`);
    for (const nom of ['petite', 'portable', 'grande'] as const) {
      await b.aLaTaille(TAILLES[nom]);
      await attendre(1500);
      await photo(b, `huit-${nom}`);
      expect(await b.hors()).toEqual([]);
      const siennes = /^(ligne|couper|seul|volume|valeur|···|elle)/;
      expect((await b.petites()).filter((n) => siennes.test(n))).toEqual([]);
      expect((await noms(b)).filter((n) => n.startsWith('ligne '))).toHaveLength(8);
      expect(await noms(b)).not.toContain('ajouter un bras');
    }
    // Ce que coûte une image, à 2560 × 1440, les huit bras en mouvement.
    const cout = (): Promise<[number, number]> => b.app.page(`[${ICI}.ecran.images, ${ICI}.ecran.cout]`);
    const [r0, [i0, c0]] = [await releve(b), await cout()];
    await attendre(3000);
    const [r1, [i1, c1]] = [await releve(b), await cout()];
    const parImage = (c1 - c0) / (i1 - i0);
    const zones = Object.fromEntries(['elle', 'les niveaux', 'la console', 'les faders', 'ce qu’elle dit'].map((z) => [z, [(r1[z]?.[0] ?? 0) - (r0[z]?.[0] ?? 0), +(((r1[z]?.[1] ?? 0) - (r0[z]?.[1] ?? 0)) / (i1 - i0)).toFixed(3)]])); // prettier-ignore
    noter(`huit bras à 2560 × 1440 : ${parImage.toFixed(2)} ms par image ; ${JSON.stringify(zones)}`);
    expect(i1 - i0).toBeGreaterThan(30);
    expect(parImage).toBeLessThan(4);
    // En lecture, les mots et les faders ne se refont pas.
    expect([zones['la console']?.[0], zones['les faders']?.[0]]).toEqual([0, 0]);

    // La carte repliée : le seul bras choisi, et elle tient les autres contre elle.
    await b.aLaTaille(TAILLES.portable);
    await b.app.page(`${ICI}.compose.partage = 1000`);
    await attendre(1500);
    await photo(b, 'repliee');
    expect((await noms(b)).filter((n) => n.startsWith('ligne '))).toHaveLength(1);
    await b.app.page(`${ICI}.compose.partage = 0`);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('la pieuvre', () => {
  it('à l’arrêt rien ne tourne ; un geste la fait vivre un instant ; elle s’endort ; au calme, elle est immobile', async () => {
    const b = await ouvrirLeBureau('compose-poulpe', TAILLES.portable, { lieu: 'compose' });
    await auRepos(b);
    const repos = await images(b);
    await attendre(1000);
    expect(await images(b)).toBe(repos);

    // Un geste : sa zone vit deux à trois secondes, puis plus rien.
    const avant = await releve(b);
    await b.cliquer('ligne 1');
    await auRepos(b);
    const fois = async (zone: string, de: Releve): Promise<number> => ((await releve(b))[zone]?.[0] ?? 0) - (de[zone]?.[0] ?? 0); // prettier-ignore
    const vecu = await fois('elle', avant);
    noter(`un geste : elle se refait ${vecu} fois`);
    expect(vecu).toBeGreaterThan(40);
    expect(vecu).toBeLessThan(260);

    // Une demi-minute sans rien, comptée ici en un tiers de seconde.
    await b.app.page(`(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...x) => s(f, ms === 30000 ? 300 : ms, ...x); })()`); // prettier-ignore
    await b.cliquer('ligne 3');
    await attendre(5500);
    await auRepos(b);
    await photo(b, 'dort');
    await b.cliquer('ligne 2');
    await attendre(200);
    await photo(b, 'reveil');

    // « Réduire les animations » : en lecture, sa zone montre toujours la même image, tant que personne ne se coupe.
    await b.moinsDeMouvement(true);
    await b.frapper(' ');
    await b.attendre('la lecture avance', `${ICI}.battement.direct.pas > 4`);
    const sienne = (): Promise<string> =>
      b.app.page(`(() => { const e = ${ICI}.ecran, { s } = e.place, z = e.zones.find((x) => x.nom === 'elle');
        const c = document.createElement('canvas'); c.width = Math.round(z.l * s); c.height = Math.round(z.h * s);
        c.getContext('2d').drawImage(document.querySelector('canvas'), Math.round(z.x * s), Math.round(z.y * s), c.width, c.height, 0, 0, c.width, c.height);
        return c.toDataURL(); })()`);
    const figee = await sienne();
    for (let i = 0; i < 4; i++) {
      await attendre(170);
      expect(await sienne()).toBe(figee);
    }
    await b.moinsDeMouvement(false);
    await attendre(300);
    expect(await sienne()).not.toBe(figee);
    await b.frapper(' ');
    expect(await b.plaintes()).toEqual([]);
  });
});
