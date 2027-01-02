// La bascule (S832) : COMPOSE est l'écran où l'on compose, et l'app s'ouvre dessus. L'écran entier, aux six tailles, sur un
// morceau à cinq sections. Les photos : mac/build/compose-photos/bascule-….
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appliquer, auMorceau, ecrireProjet, type Projet } from '../../src/modele';
import { ICI, ouvrirLeBureau, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { hasard, type Bilan } from './bureau-hasard';
import { morceauxDeLaDs } from './bureau-morceaux';
import { morceauDesSections } from './morceau-des-sections';
import { s } from './parcours';
import { MESURER } from './vitesse';

afterEach(toutFermer);

const PHOTOS = join(import.meta.dirname, '../../../build/compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo(`compose-bascule-${nom}`), join(PHOTOS, `bascule-${nom}.png`));
/** Celles du tour (bureau-tour) : la maquette, et l'écran de l'utilisateur. */
const SIX = [[1180, 760], [1280, 800], [1440, 900], [1531, 800], [1920, 1080], [2560, 1300]] as const; // prettier-ignore

const A = `${ICI}.atelier`;
const C = `${ICI}.compose`;
const choisir = (i: number): string => `${ICI}.bureau.choisir(${A}.places[${i}])`;

describe('l’écran entier', () => {
  it('se photographie aux six tailles, à l’arrêt et en lecture', { timeout: 300_000 }, async () => {
    const b = await ouvrirLeBureau('compose-bascule-photos', TAILLES.portable, {
      projet: morceauDesSections(5, 6),
      lieu: 'compose',
    });
    const etat = async (nom: string, faire: string, tailles: readonly (readonly [number, number])[]): Promise<void> => {
      await b.app.page(`(() => { ${faire}; })()`);
      for (const t of tailles) {
        await b.aLaTaille(t);
        await new Promise((ok) => setTimeout(ok, 450));
        await photo(b, `${nom}-${t[0]}`);
      }
    };
    const deux = [SIX[0], SIX[2]];
    await etat('arret', `${C}.choisir(1); ${choisir(1)}`, SIX);
    await etat('accord', `${C}.accord = 0`, deux);
    await etat('kit', `${C}.accord = null; ${choisir(4)}`, deux);
    await etat('accords', choisir(0), deux);
    await etat('banque', `${choisir(1)}; ${C}.banque = true`, deux);
    await etat('son', `${C}.banque = false; ${ICI}.son.ouvrir()`, deux);
    await etat('mix', `${ICI}.son.refermer(); ${ICI}.bureau.aller('mix')`, deux);
    await etat('live', `${ICI}.bureau.aller('live')`, deux);
    await b.app.page(`${ICI}.bureau.aller('compose'), true`);
    await b.aLaTaille(TAILLES.portable);
    await b.cliquer('lecture');
    await b.attendre('la lecture', `${A}.joue`);
    await etat('joue', '', deux);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('la lecture', () => {
  it('une section part à la barre, même quand LIVE attend huit mesures ; MIX rouvert lit comme COMPOSE', async () => {
    const projet = morceauDesSections(4);
    const avec = (ecran: Projet['ecran']): Projet => ({
      ...appliquer(projet, { op: 'regler', adresse: auMorceau('morceau.depart'), valeur: 3 }).projet,
      ecran,
    });
    // L'app s'ouvre dans MIX, où le morceau avait été gardé : LOOP y agit déjà.
    const b = await ouvrirLeBureau('compose-bascule-lecture', TAILLES.portable, {
      projet: avec({ 'bureau.lieu': 'mix', 'compose.section': 1 }),
    });
    expect(await b.app.page(`[${ICI}.bureau.lieu, ${ICI}.lecture.menee]`)).toEqual(['mix', true]);
    await b.app.page(`(window.vues = [], ${ICI}.magasin.entendre((m) => {
      if (m.type === 'position' && m.lecture === 1) window.vues.push([m.scene, m.pas_morceau]);
    }), null)`);
    await b.cliquer('lecture');
    await b.attendre('la deuxième section', 'window.vues.length > 0 && window.vues.at(-1)[1] % 16 > 4');
    expect(await b.app.page('window.vues[0][0]')).toBe(1);
    await b.cliquer('COMPOSE');
    await b.attendre('le milieu d’une mesure', 'window.vues.at(-1)[1] % 16 > 4 && window.vues.at(-1)[1] % 16 < 9');
    const ici = await b.app.page<number>('window.vues.at(-1)[1]');
    await b.cliquer('section 3');
    await b.attendre('la quatrième', `${ICI}.lecture.joue === 3`);
    const depart = await b.app.page<number>('window.vues.find(([s]) => s === 3)[1]');
    // À la barre qui suit, ou celle d'après si le clic est tombé tout au bout.
    expect(Math.floor(depart / 16) - Math.floor(ici / 16)).toBeLessThanOrEqual(2);
    expect(depart % 16).toBeLessThan(1);
    expect(await b.app.page(`${A}.modifie`)).toBe(false);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('les morceaux d’avant', () => {
  // Ceux de la DS, et ceux des contrats : toutes les versions du format.
  it('s’ouvrent, se lisent et se regardent sans qu’un octet change', { timeout: 300_000 }, async () => {
    const b = await ouvrirLeBureau('compose-bascule-ds', TAILLES.portable, { lieu: 'compose' });
    const VECTEURS = join(import.meta.dirname, '../../../contrats/vecteurs/projets');
    const textes = [
      ...morceauxDeLaDs(join(b.dossier, 'sds')).map(({ nom, projet }) => [nom, ecrireProjet(projet)] as const),
      ...readdirSync(VECTEURS)
        .filter((f) => f.endsWith('.atelier'))
        .map((f) => [basename(f, '.atelier'), readFileSync(join(VECTEURS, f), 'utf8')] as const),
    ];
    expect(textes.length).toBeGreaterThan(40);
    const refuses: string[] = [];
    for (const [nom, texte] of textes) {
      const lu = { ok: true, chemin: `/${nom}.atelier`, nom, texte };
      // Un contrat garde aussi de quoi se faire refuser.
      if (!(await b.app.page<boolean>(`${A}.ouvrirLe(${s(lu)})`))) {
        refuses.push(nom);
        continue;
      }
      const etat = `JSON.stringify([${A}.projet, ${A}.modifie, ${A}.aAnnuler])`;
      const avant = await b.app.page<string>(etat);
      await b.app.page(`void (${A}.joue || ${A}.lire())`);
      // Chaque bras dans chaque section, puis la banque et tout le son.
      await b.app.page(`(async () => {
        const { atelier, bureau, compose, son, ecran } = ${ICI};
        bureau.aller('compose');
        const nb = atelier.valeur({ tranche: 255, rang: 0, id: 'morceau.nb_scenes' });
        for (const t of atelier.places) {
          for (let k = 0; k < Math.min(nb, 4); k++) { compose.choisir(k, t); ecran.image(); }
          compose.accord = 0; ecran.image(); compose.accord = null;
          compose.banque = true; ecran.image(); compose.banque = false;
          son.ouvrir(); ecran.image(); son.refermer();
          await new Promise((ok) => setTimeout(ok, 0));
        }
      })()`);
      expect(await b.hors(), nom).toEqual([]);
      await b.app.page(`void (${A}.joue && ${A}.arreter())`);
      await b.attendre(`${nom} s’arrête`, `!${A}.joue`);
      expect((await b.app.page<string>(etat)) === avant, nom).toBe(true);
    }
    console.log(`refusés : ${refuses.join(', ') || 'aucun'}`);
    expect(refuses.filter((n) => /^(demo|samples|red_blue|moon|projet_v8|tire)/.test(n))).toEqual([]);
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('des gestes au hasard', () => {
  it('vingt mille, sans une erreur', { timeout: 900_000 }, async () => {
    const b = await ouvrirLeBureau('compose-bascule-hasard', TAILLES.portable, {
      projet: morceauDesSections(5, 6),
      lieu: 'compose',
    });
    const graine = Number(process.env['BUREAU_GRAINE'] ?? 832);
    for (let i = 0; i < 4; i++) {
      // Il repart de COMPOSE ; un geste sur deux va à ce qu'on y écrit, puis à la carte.
      await b.app.page(`${ICI}.bureau.aller('compose')`);
      const r = await b.app.page<Bilan>(hasard(graine + i, 5000, [null, 'grille', 'la carte', 'grille'][i]));
      expect(r.erreurs).toEqual([]);
      expect(r.dehors).toEqual([]);
      expect([r.n, r.moteur]).toEqual([5000, 'pret']);
      expect(r.vues.length, s(r.vues)).toBeGreaterThan(8);
    }
    expect(await b.plaintes()).toEqual([]);
  });
});

describe('ce que coûte l’écran', () => {
  const lieux: readonly (readonly [string, string])[] = [
    ['une basse', choisir(1)],
    ['un kit', choisir(4)],
    ['les accords', choisir(0)],
    ['la banque', `${choisir(1)}; ${C}.banque = true`],
    ['tout le son', `${C}.banque = false; ${ICI}.son.ouvrir()`],
    ['MIX', `${ICI}.son.refermer(); ${ICI}.bureau.aller('mix')`],
  ];
  it(
    'une image sous 4 ms, en lecture à 2560 × 1440 ; à l’arrêt, rien ne se redessine',
    { timeout: 300_000 },
    async () => {
      const b = await ouvrirLeBureau('compose-bascule-images', TAILLES.grande, {
        projet: morceauDesSections(8, 8),
        lieu: 'compose',
        finesse: 2,
      });
      const faire = (x: string): Promise<unknown> => b.app.page(`(() => { ${x}; })()`);
      await b.cliquer('lecture');
      await b.attendre('la lecture', `${ICI}.battement.direct?.pas > 2`);
      const couts: string[] = [];
      const lents: string[] = [];
      for (const [nom, x] of lieux) {
        await faire(x);
        await new Promise((ok) => setTimeout(ok, 500));
        const ms = await b.app.page<number>(`(() => {
        const { ecran: e } = ${ICI};
        const bougent = [...e.posees].filter(([, z]) => z.suit !== 'rien').map(([n]) => n);
        return ${MESURER}(e)(() => { e.dessinable.sale = true; bougent.forEach((n) => { const z = e.posees.get(n); if (z) z.sale = true; }); });
      })()`);
        couts.push(`${nom} : ${ms} ms`);
        if (!(ms < 4)) lents.push(`${nom} : ${ms} ms`);
      }
      await faire(`${ICI}.bureau.aller('compose')`);
      await b.cliquer('lecture');
      await b.attendre('l’arrêt', `!${A}.joue`);
      // Ce qui sonne encore (la traîne d'un écho, une douzaine de secondes ici) se voit ; puis plus rien ne bouge.
      const refaites = (ms: number): Promise<string[]> =>
        b.app.page<string[]>(`(async () => {
        const { ecran: e } = ${ICI}, avant = e.releve;
        await new Promise((ok) => setTimeout(ok, ${ms}));
        // Elle s'endort au bout d'une demi-minute sans geste : c'est le seul mouvement de l'arrêt (compose-bras).
        return Object.entries(e.releve).filter(([n, [k]]) => n !== 'elle' && n in avant && k !== avant[n][0]).map(([n, [k]]) => n + ' × ' + (k - avant[n][0]));
      })()`);
      for (let i = 0; i < 40 && (await refaites(500)).length > 0; i++);
      const bougent: string[] = [];
      for (const [nom, x] of lieux) {
        await faire(x);
        await new Promise((ok) => setTimeout(ok, 800));
        const r = await refaites(1000);
        if (r.length > 0) bougent.push(`${nom} : ${r.join(', ')}`);
      }
      // Un cran de volume refait la console, et rien de ce qui ne le montre pas (S827).
      await faire(`${choisir(1)}; ${ICI}.bureau.aller('compose'); ${ICI}.son.refermer()`);
      await new Promise((ok) => setTimeout(ok, 800));
      const cran = await b.app.page<string[]>(`(async () => {
      const { ecran: e } = ${ICI}, avant = e.releve;
      for (let i = 0; i < 20; i++) {
        ${A}.regler({ tranche: ${A}.places[1], rang: 0, id: 'tranche.volume' }, -20 + i / 2, 832);
        await new Promise((ok) => setTimeout(ok, 30));
      }
      return Object.entries(e.releve).filter(([n, [k]]) => k - (avant[n]?.[0] ?? 0) >= 10).map(([n]) => n);
    })()`);
      await faire(`${A}.annuler()`);
      expect(cran).toContain('les faders');
      expect(
        cran.filter((n) => /^(HARMONY|la ligne|la grille|les hauteurs|carte, les noms|carte, les cases)/.test(n)),
      ).toEqual([]);
      const t = [...couts, ...bougent.map((x) => `à l’arrêt, ${x}`)].join('\n');
      console.log(t);
      writeFileSync(join(PHOTOS, '../compose-bascule-images.txt'), `${t}\n`);
      expect(lents).toEqual([]);
      expect(bougent).toEqual([]);
      expect(await b.plaintes()).toEqual([]);
    },
  );
});
