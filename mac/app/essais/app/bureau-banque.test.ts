// La banque de sons du Mac (S613), devant le vrai moteur et sous une vraie souris : on entend sans écrire ; refermer sans
// choisir rend le son d'avant ; prendre ne fait qu'un « défaire » ; VARY, BLEND, garder ; un kit fût par fût ; ce que coûte
// l'ouvrir. Les photos : mac/build/bureau-photos/banque-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { BUILD, s } from './parcours';
import { ETALONS, lenteur, MESURER } from './vitesse';

/** Ce qui est large comme une durée échappe aux 24 points : le bord d’une section, sur la carte, et un accord dans sa
 * règle, que la bande de la banque resserre. */
const DUREE = /^(bord|accord) \d+$/;

const PHOTOS = join(BUILD, '..', 'bureau-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> => {
  await new Promise((ok) => setTimeout(ok, 200));
  await b.image();
  copyFileSync(await b.photo(`banque-${nom}`), join(PHOTOS, `banque-${nom}.png`));
};
afterEach(toutFermer);

const A = `${ICI}.atelier`;
const [BASSE, KIT] = [1, 4];
const range = `(_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v`;
/** Les pistes écrites ; celles qu'on entend, essai compris. */
const pistes = (b: BureauOuvert): Promise<string> => b.app.page(`JSON.stringify(${A}.projet.pistes, ${range})`);
const essai = (b: BureauOuvert): Promise<string | null> =>
  b.app.page(`${A}.essai === null ? null : JSON.stringify(${A}.essai.pistes, ${range})`);
const noms = async (b: BureauOuvert): Promise<string[]> => (await b.cibles()).map((q) => q.nom);
const sonsVus = async (b: BureauOuvert): Promise<string[]> => (await noms(b)).filter((n) => /^son (?!d’)/.test(n));
const attendreLEssai = (b: BureauOuvert, sauf: string | null = null): Promise<unknown> =>
  b.attendre('un son s’entend', `${A}.essai !== null && JSON.stringify(${A}.essai.pistes, ${range}) !== ${s(sauf)}`);
const rendu = (b: BureauOuvert): Promise<unknown> => b.attendre('rien d’essayé', `${A}.essai === null`);
// La banque de COMPOSE est une bande, entre la grille et le son : refermée, il ne reste ni elle ni la feuille.
const ouverte = (b: BureauOuvert): Promise<boolean> =>
  b.app.page(`${ICI}.compose.banque || ${ICI}.bureau.feuille === 'banque'`);
const fermee = (b: BureauOuvert): Promise<unknown> =>
  b.attendre('refermée', `${ICI}.bureau.feuille === null && !${ICI}.compose.banque`);
/** Elle se rouvre par le nom du son, si elle ne l'est pas. */
const rouvrir = async (b: BureauOuvert): Promise<void> => {
  if (!(await ouverte(b))) await b.cliquer('la banque de sons');
};
/** Les familles sont derrière leur mot, dans la bande. */
const famille = async (b: BureauOuvert, nom: string): Promise<void> => {
  await b.cliquer('les familles');
  await b.cliquer(`famille ${nom}`);
};
async function ouvrir(
  nom: string,
  tranche = BASSE,
  taille: readonly [number, number] = TAILLES.portable,
  finesse = 1,
): Promise<BureauOuvert> {
  // prettier-ignore
  const b = await ouvrirLeBureau(nom, taille, { finesse, lieu: 'compose' });
  await b.app.page(`${ICI}.bureau.choisir(${tranche})`);
  await b.image();
  await b.cliquer('la banque de sons');
  return b;
}
const rienDeTravers = async (b: BureauOuvert): Promise<void> => {
  expect(await b.hors()).toEqual([]);
  expect(await b.petites(DUREE)).toEqual([]);
  expect(await b.plaintes()).toEqual([]);
};

describe('un instrument', () => {
  it('entendre n’écrit rien ; BACK, Échap, un autre bras, la refermer rendent le son d’avant', async () => {
    const b = await ouvrir('banque-rendre');
    const tout = await pistes(b);
    const sons = await sonsVus(b);
    // Une ligne par son : la famille entière se voit en la faisant défiler. La banque de COMPOSE est une bande, plus
    // courte que la feuille d'avant : sept lignes à cette taille.
    expect(sons.length).toBeGreaterThanOrEqual(7);
    // La bande s'ouvre sur le son qu'on joue : la famille se lit de son haut, où l'on remonte d'abord.
    await b.rouler(sons[2] ?? '', -2000);
    const vus = new Set(await sonsVus(b));
    for (let i = 0; i < 20 && vus.size <= 20; i++) {
      await b.rouler((await sonsVus(b))[2] ?? '', 120);
      for (const n of await sonsVus(b)) vus.add(n);
    }
    expect(vus.size).toBeGreaterThan(20);
    // Refermée puis rouverte, elle se montre de nouveau là où est le son.
    await b.cliquer('BACK');
    await fermee(b);
    await rouvrir(b);
    expect(await sonsVus(b)).toEqual(sons);
    await rienDeTravers(b);
    for (const [i, partir] of ['BACK', 'Escape', 'ligne 4', 'le nom du son', 'MIX', 'défaire'].entries()) {
      await b.app.page(`(${ICI}.bureau.aller('compose'), ${ICI}.bureau.choisir(${BASSE}))`);
      await b.image();
      await rouvrir(b);
      // Jamais deux fois de suite le même : Échap et le raccourci ne cliquent pas entre les deux, et ce serait un double clic,
      // qui prend.
      await b.cliquer(sons[3 + (i % 2)] ?? '');
      await attendreLEssai(b);
      expect(await pistes(b), partir).toBe(tout);
      if (partir === 'Escape') await b.frapper('Escape');
      else if (partir === 'le nom du son') await b.cliquer('la banque de sons');
      else await b.cliquer(partir);
      await rendu(b);
      expect(await pistes(b), partir).toBe(tout);
    }
    // Le moteur a bien retrouvé le sien : plus rien ne part vers lui en refermant une seconde fois.
    expect(await b.plaintes()).toEqual([]);
  });

  it('DONE, Entrée, un double clic prennent ; un seul « défaire » rend tout', async () => {
    const b = await ouvrir('banque-prendre');
    const tout = await pistes(b);
    for (const [i, comment] of (['DONE', 'Enter', 'double'] as const).entries()) {
      if (i > 0) await rouvrir(b);
      const nom = (await sonsVus(b))[4 + i] ?? '';
      if (comment === 'double') await b.cliquer(nom, { fois: 2 });
      else {
        await b.cliquer(nom);
        await attendreLEssai(b);
        if (comment === 'DONE') await b.cliquer('DONE');
        else await b.frapper('Enter');
      }
      await fermee(b);
      await b.attendre('le son est pris', `JSON.stringify(${A}.projet.pistes, ${range}) !== ${s(tout)}`);
      await b.image();
      await b.cliquer('défaire');
      expect(await pistes(b), comment).toBe(tout);
      expect(await noms(b), comment).not.toContain('défaire');
    }
    // Refermer sans rien avoir choisi n'écrit rien.
    await rouvrir(b);
    await b.cliquer('DONE');
    await fermee(b);
    expect(await pistes(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });

  it('taper cherche, les flèches passent d’un son à l’autre, Échap efface ; la molette défile', async () => {
    const b = await ouvrir('banque-chercher');
    for (const c of 'reese') await b.frapper(c);
    await b.image();
    expect((await sonsVus(b))[0]).toBe('son Reese');
    await photo(b, 'chercher');
    await b.frapper('Escape');
    await b.image();
    expect(await ouverte(b)).toBe(true);
    await famille(b, 'ALL');
    const haut = await sonsVus(b);
    await b.rouler(haut[8] ?? haut.at(-1) ?? '', 200);
    const bas = await sonsVus(b);
    expect(bas[0]).not.toBe(haut[0]);
    await b.frapper('ArrowDown');
    await attendreLEssai(b);
    const un = await essai(b);
    // Dans la bande, une seule colonne : ← et → restent à la page, qui change de section.
    await b.frapper('ArrowDown');
    await attendreLEssai(b, un);
    await rienDeTravers(b);
    await photo(b, 'tous');
  });

  it('VARY et BLEND partent de ce qu’on entend ; le garder ; rien n’est écrit avant DONE', async () => {
    const b = await ouvrir('banque-varier');
    const tout = await pistes(b);
    // Une variation du son qu'a le bras, sans en choisir un autre.
    await b.tirer('réglage VARY', 60, 0);
    await attendreLEssai(b);
    const varie = await essai(b);
    expect(await pistes(b)).toBe(tout);
    await b.cliquer('réglage VARY', { fois: 2 });
    await b.attendre('tel quel', `${A}.essai === null`);
    // Un autre son, mêlé à celui d'avant.
    expect(await noms(b)).not.toContain('réglage BLEND');
    await b.cliquer((await sonsVus(b))[6] ?? '');
    await attendreLEssai(b, varie);
    const nu = await essai(b);
    await b.tirer('réglage BLEND', 60, 0);
    await attendreLEssai(b, nu);
    expect(await pistes(b)).toBe(tout);
    await photo(b, 'meler');
    // Gardé sous un nom à soi, il est dans YOURS, et c'est lui qu'on prend.
    await b.cliquer('KEEP IN YOUR SOUNDS');
    await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
    for (const c of 'mine') await b.frapper(c);
    await b.frapper('Enter');
    await b.attendre('il est à moi', `${ICI}.ecran.cibles.some((q) => q.nom === 'son mine')`);
    expect(await pistes(b)).toBe(tout);
    await rienDeTravers(b);
    await photo(b, 'miens');
    await b.cliquer('DONE');
    await fermee(b);
    expect(await b.app.page(`${A}.projet.pistes[${BASSE}].son.nom || ${A}.projet.pistes[${BASSE}].son.origine`)).toMatch(/mine/i); // prettier-ignore
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    // Garder sous le nom proposé garde aussi.
    await rouvrir(b);
    await b.cliquer('KEEP IN YOUR SOUNDS');
    await b.attendre('le champ', `document.activeElement?.tagName === 'INPUT'`);
    await b.frapper('Enter');
    await b.attendre('deux à moi', `${ICI}.ecran.cibles.filter((q) => /^son (?!d’)/.test(q.nom)).length === 2`);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('un kit', () => {
  it('entier, ou fût par fût ; BACK rend, DONE prend, toucher un réglage prend', async () => {
    const b = await ouvrir('banque-kit', KIT);
    const tout = await pistes(b);
    const kits = (await noms(b)).filter((n) => n.startsWith('kit '));
    // Vingt et un kits d'usine : ceux qui tiennent dans la fenêtre, les autres en faisant défiler.
    expect(kits.length).toBeGreaterThanOrEqual(8);
    await b.cliquer(kits[2] ?? '');
    await attendreLEssai(b);
    const entier = await essai(b);
    await b.cliquer(`Snare de ${(kits[5] ?? '').slice(4)}`);
    await attendreLEssai(b, entier);
    expect(await pistes(b)).toBe(tout);
    await rienDeTravers(b);
    await photo(b, 'kits');
    await b.cliquer('BACK');
    await rendu(b);
    expect(await pistes(b)).toBe(tout);
    await rouvrir(b);
    await b.cliquer(kits[2] ?? '');
    await attendreLEssai(b);
    await b.cliquer(`Snare de ${(kits[5] ?? '').slice(4)}`);
    await attendreLEssai(b, entier);
    const compose = await essai(b);
    await b.cliquer('DONE');
    await fermee(b);
    expect(await pistes(b)).toBe(compose);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    // Régler un fût du kit qu'on essaie le prend, du même « défaire ».
    await rouvrir(b);
    await b.cliquer(kits[3] ?? '');
    await attendreLEssai(b);
    await b.tirer('réglage fut_huit.declin@1', 40, 0);
    expect(await essai(b)).toBe(null);
    expect(await pistes(b)).not.toBe(tout);
    await b.cliquer('défaire');
    expect(await pistes(b)).toBe(tout);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('le bras change pendant que le son se charge', () => {
  /** Clique cette cible, puis fait ceci dans la même tâche, ou « ms » plus tard : le fichier n'est pas lu, ou le bras se
   * baisse encore. */
  const cliquerPuis = (b: BureauOuvert, nom: string, ceci: string, ms: number): Promise<unknown> =>
    b.app.page(`(async () => { const { ecran, atelier, bureau } = ${ICI};
      const q = ecran.cibles.find((c) => c.nom === ${s(nom)});
      ecran.souris.appuyer(q.x + 4, q.y + 4, performance.now()); ecran.souris.lacher(false);
      if (${ms} > 0) await new Promise((ok) => setTimeout(ok, ${ms}));
      ${ceci}; await new Promise((ok) => setTimeout(ok, 250)); })()`);

  it.each([
    ['un son', BASSE, 'batterie', KIT],
    ['un kit', KIT, 'melodie', BASSE],
  ] as const)('%s ne va ni à un autre bras, ni au même devenu autre chose', async (_, tranche, sorte, autre) => {
    const b = await ouvrir(`banque-change-${sorte}`, tranche);
    // La batterie reste à sa tranche : c'est un second kit qui devient un instrument.
    if (tranche === KIT) {
      await b.app.page(`${A}.faire({ op: 'changer_sorte', tranche: 3, sorte: 'batterie' })`);
      await b.app.page(`${ICI}.bureau.choisir(3)`);
      await b.image();
      await rouvrir(b);
    }
    const ici = await b.app.page<number>(`${A}.piste`);
    const motif = tranche === KIT ? /^kit / : /^son (?!d’)/;
    const vus = (await noms(b)).filter((n) => motif.test(n));
    expect(vus.length).toBeGreaterThan(6);
    for (const [i, ms] of [0, 12].entries()) {
      await cliquerPuis(
        b,
        vus[i] ?? '',
        `atelier.faire({ op: 'changer_sorte', tranche: ${ici}, sorte: ${s(sorte)} })`,
        ms,
      );
      expect([await essai(b), await b.plaintes()], `${ms} ms, un autre type`).toEqual([null, []]);
      await b.app.page(`${A}.annuler()`);
      await b.image();
      await cliquerPuis(b, vus[i + 2] ?? '', `bureau.choisir(${autre})`, ms);
      expect([await essai(b), await b.plaintes()], `${ms} ms, un autre bras`).toEqual([null, []]);
      await b.app.page(`${ICI}.bureau.choisir(${ici})`);
      await b.image();
      await rouvrir(b);
    }
    // Rien n'est resté coincé : le suivant s'entend.
    await b.cliquer(vus[5] ?? '');
    await attendreLEssai(b);
    expect(await b.plaintes()).toEqual([]);
  });
});

/** Ouvrir la banque, jusqu'à la liste dessinée : ce que cela prend, en millisecondes. */
const OUVRIR = `(() => { const { compose, ecran: e } = ${ICI}, de = performance.now();
  compose.banque = true; e.image(); return performance.now() - de; })()`;

describe('à l’œil', () => {
  for (const nom of ['petite', 'portable', 'grande'] as const)
    it(`les photos à ${TAILLES[nom].join(' × ')}, et ce que coûte l’ouvrir`, async () => {
      const lancer = async (): Promise<BureauOuvert> => {
        const neuf = await ouvrirLeBureau(`banque-photos-${nom}`, TAILLES[nom], { finesse: 2, lieu: 'compose' });
        await neuf.app.page(`${ICI}.bureau.choisir(${BASSE})`);
        await neuf.image();
        return neuf;
      };
      let b = await lancer();
      // Les cinquante millisecondes valent sur le Mac ; une machine plus lente en a d'autant plus.
      const lente = lenteur(await b.app.page<number[]>(ETALONS));
      const borne = 50 * lente;
      // La toute première : rien n'est encore rangé. De 6 à 10 ms sur le Mac ; sur GitHub, moins de 50 à un passage, 64 au
      // suivant. Trop longue, elle se refait donc, et dans une app relancée : il n'y en a qu'une par lancement.
      const premieres = [await b.app.page<number>(OUVRIR)];
      while (premieres.length < 3 && Math.min(...premieres) >= borne) {
        await toutFermer();
        b = await lancer();
        premieres.push(await b.app.page<number>(OUVRIR));
      }
      await b.image();
      await b.cliquer((await sonsVus(b))[5] ?? '');
      await attendreLEssai(b);
      await photo(b, `basses-${nom}`);
      await rienDeTravers(b);
      await famille(b, 'ALL');
      await photo(b, `tous-${nom}`);
      await rienDeTravers(b);
      const cout = await b.app.page<Record<string, number>>(`(() => {
        const { compose, ecran: e } = ${ICI}, dit = {};
        compose.banque = false; e.image();
        // De quoi fermer et ouvrir : tout ce qui se calcule et se dessine, jusqu'à la liste à l'écran. Au pire de vingt.
        const auPire = () => {
          let pire = 0;
          for (let i = 0; i < 20; i++) {
            pire = Math.max(pire, ${OUVRIR});
            if (!e.cibles.some((q) => q.nom.startsWith('famille '))) throw new Error('pas ouverte');
            compose.banque = false; e.image();
          }
          return pire;
        };
        let pire = auPire();
        for (let i = 1; i < 3 && pire >= ${borne}; i++) pire = Math.min(pire, auPire());
        dit['ensuite, au pire'] = +pire.toFixed(2);
        compose.banque = true; e.image();
        e.souris.toutLacher();
        const mesurer = ${MESURER}(e);
        dit['tout'] = mesurer(() => { e.rangees = ''; });
        return dit;
      })()`);
      const dit = { 'la première fois': premieres.map((x) => Number(x.toFixed(1))), ...cout, 'machine, combien de fois plus lente que le Mac': Number(lente.toFixed(2)) }; // prettier-ignore
      writeFileSync(join(BUILD, '..', `bureau-banque-${nom}.txt`), `${s(dit)} ms, à ${TAILLES[nom].join(' × ')}, deux pixels par point\n`); // prettier-ignore
      expect(Math.min(...premieres)).toBeLessThan(borne);
      expect(cout['ensuite, au pire']).toBeLessThan(borne);
      expect(await b.plaintes()).toEqual([]);
    });
});
