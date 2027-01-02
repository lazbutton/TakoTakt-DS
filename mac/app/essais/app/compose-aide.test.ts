// La bulle et le menu du clic droit, dans l'app (S826) : à la vraie souris d'abord, puis le tour de ce qui se touche, aux trois
// tailles : chaque cible a sa phrase et son menu, rien ne sort de la fenêtre, et une image reste sous 4 ms.
// Le relevé : mac/build/compose-aide.txt ; les photos : mac/build/compose-photos/aide-…
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { BORD, ditDe, type Ici } from '../../src/interface/bureau/aide/loi';
import { DANS_COMPOSE, EXACTS, HUIT, MENU } from '../../src/interface/textes/compose-aide';
import { REGLAGES } from '../../src/interface/textes/compose-aide-reglages';
import { ICI, ouvrirLeBureau, SUR_LE_MOT, TAILLES, toutFermer, type BureauOuvert } from './bureau';
import { laDemoReprise, projetFait, s } from './parcours';

afterEach(toutFermer);

const BUILD = join(import.meta.dirname, '../../../build');
const PHOTOS = join(BUILD, 'compose-photos');
mkdirSync(PHOTOS, { recursive: true });
const A = `${ICI}.atelier`;
const B = `${ICI}.bureau`;
/** Ce que dit le menu de « seulement ici ». */
const EXACT_ICI = DANS_COMPOSE.find(([la]) => la.test('seulement ici'))?.[1].clic ?? '';
const MENU_OUVERT = /^menu : /;
const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const photo = async (b: BureauOuvert, nom: string): Promise<void> =>
  copyFileSync(await b.photo('aide'), join(PHOTOS, `aide-${nom}.png`));

/** La phrase de la bulle ; null : il n'y en a pas. */
const laBulle = (b: BureauOuvert): Promise<string | null> =>
  b.app.page(`${ICI}.ecran.zones.find((z) => z.nom.startsWith('bulle : '))?.nom.slice(8) ?? null`);
const lesLignes = async (b: BureauOuvert): Promise<string[]> =>
  (await b.cibles()).filter((q) => MENU_OUVERT.test(q.nom)).map((q) => q.nom.slice(7));
const aller = (b: BureauOuvert, x: number, y: number): Promise<void> =>
  b.souris('mouseMoved', x, y, { button: 'none' });
async function seReposer(b: BureauOuvert, nom: string): Promise<void> {
  const { mx, my } = await b.ou(nom);
  await aller(b, mx, my);
}

const choisir = (place: number): string => `${B}.choisir(${A}.places[${place}])`;
const bras = [0, 1, 2, 3, 4];
/** Où l'on passe. Ceux de COMPO et de SOUND y sont aussi : leurs pièces vont dans COMPOSE. */
const ETATS: readonly { readonly nom: string; readonly faire: string; readonly partout?: true }[] = [
  ...bras.map((i) => ({ nom: `COMPOSE ${i + 1}`, faire: `${B}.aller('compose'); ${choisir(i)}`, ...(i % 4 === 0 ? { partout: true as const } : {}) })), // prettier-ignore
  { nom: 'COMPOSE, la banque', faire: `${B}.aller('compose'); ${choisir(0)}; ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'la banque de sons')?.faire()` }, // prettier-ignore
  {
    nom: 'COMPOSE, la banque d’un kit',
    faire: `${ICI}.compose.banque = false; ${choisir(4)}; ${ICI}.compose.banque = true`,
  },
  {
    nom: 'COMPOSE, tout le son',
    faire: `${ICI}.compose.banque = false; ${B}.aller('compose'); ${choisir(0)}; ${ICI}.compose.etage = 'son'`,
  },
  { nom: 'COMPOSE, tout le son d’un kit', faire: `${ICI}.compose.etage = 'notes'; ${B}.aller('compose'); ${choisir(4)}; ${ICI}.compose.etage = 'son'` }, // prettier-ignore
  ...[5, 7].map((t) => ({ nom: `COMPOSE, le son de ${t}`, faire: `${ICI}.son.ouvrirLeBus(${t})` })),
  { nom: 'COMPOSE, un accord ouvert', faire: `${ICI}.compose.etage = 'notes'; ${B}.aller('compose'); ${choisir(0)}; ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'accord 1').faire()` }, // prettier-ignore
  { nom: 'COMPOSE, la tonalité ouverte', faire: `${ICI}.compose.accord = null; ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'la tonalité, sous la barre').faire()` }, // prettier-ignore
  ...[0, 4, 5, 6, 7].map((t) => ({ nom: `MIX ${t}`, faire: `${ICI}.compose.etage = 'notes'; ${B}.aller('mix'); ${ICI}.mix.choisir(${t})`, partout: true as const })), // prettier-ignore
  { nom: 'LIVE', faire: `${B}.aller('live'); ${choisir(0)}; ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'geste FILTER')?.faire()`, partout: true }, // prettier-ignore
  { nom: 'LIVE, KNOBS', faire: `${B}.aller('live'); ${ICI}.ecran.image(); ${ICI}.ecran.cibles.find((q) => q.nom === 'geste KNOBS')?.faire()` }, // prettier-ignore
  ...bras.map((i) => ({ nom: `COMPO ${i + 1}`, faire: `${B}.aller('compo'); ${choisir(i)}` })),
  ...(['motif', 'morceau', 'accord'] as const).map((x) => ({ nom: `COMPO, ${x}`, faire: `${B}.aller('compo'); ${choisir(2)}; ${ICI}.cote.montrer(${s(x)})` })), // prettier-ignore
  { nom: 'COMPO, des notes prises', faire: `${ICI}.cote.montrer('son'); ${B}.aller('compo'); ${choisir(3)}; ${ICI}.ecriture.prendre(${ICI}.ecriture.notes.slice(0, 2).map((x) => x.c))` }, // prettier-ignore
  ...(['osc', 'filtre', 'env', 'lfo', 'fx0'] as const).map((e) => ({ nom: `SOUND ${e}`, faire: `${B}.aller('sound'); ${choisir(0)}; ${ICI}.son.aller(${s(e)}, 0)` })), // prettier-ignore
  ...[0, 1, 2, 3, 4].map((k) => ({ nom: `SOUND HIT ${k}`, faire: `${B}.aller('sound'); ${choisir(4)}; ${ICI}.son.aller('fut', ${k})` })), // prettier-ignore
];

/** Dans la page : chaque cible survolée, puis son bouton droit ; ce qu'elle dit, ce que dit son menu, ce qui déborde. */
interface Vu {
  readonly nom: string;
  readonly bulle: string | null;
  readonly lignes: readonly string[];
  readonly travers: readonly string[];
}
const RELEVER = `async () => {
  const { ecran, clavier, bureau } = ${ICI};
  const vrai = window.setTimeout.bind(window);
  // La demi-seconde, essayée à la vraie souris, n'est pas à attendre mille fois.
  window.setTimeout = (f, ms, ...a) => vrai(f, ms === 500 ? 0 : ms, ...a);
  const souffler = () => new Promise((ok) => vrai(ok, 1));
  const dedans = (z, { L, H }) => z.x >= ${BORD} - 0.01 && z.y >= ${BORD} - 0.01 && z.x + z.l <= L - ${BORD} + 0.01 && z.y + z.h <= H - ${BORD} + 0.01;
  const l = [];
  try {
    ecran.survoler(null);
    ecran.image();
    const noms = [...new Set(ecran.cibles.map((q) => q.nom))];
    for (const nom of noms) {
      const q = ecran.cibles.findLast((x) => x.nom === nom);
      if (q === undefined) continue;
      // Un point d'elle que rien ne couvre : une blanche n'a que son bas.
      const ou = [0.5, 0.9, 0.1].flatMap((v) => [0.5, 0.9, 0.1].map((u) => ({ x: q.x + u * q.l, y: q.y + v * q.h })))
        .find((p) => ecran.cibles.findLast((x) => p.x >= x.x && p.x < x.x + x.l && p.y >= x.y && p.y < x.y + x.h)?.nom === nom);
      if (ou === undefined) continue;
      const travers = [];
      ecran.survoler(null);
      ecran.survoler(ou);
      await souffler();
      await souffler();
      ecran.montrer();
      const bulle = ecran.zones.find((z) => z.nom.startsWith('bulle : '));
      if (bulle !== undefined) {
        if (!dedans(bulle, ecran.place)) travers.push('sa bulle sort de la fenêtre');
        if (bulle.x < q.x + q.l && q.x < bulle.x + bulle.l && bulle.y < q.y + q.h && q.y < bulle.y + bulle.h) travers.push('sa bulle la couvre');
      }
      let lignes = ['direct'];
      if (q.droit === undefined || !/^(couper|seul) (?!fût )/.test(nom)) {
        ecran.souris.appuyer(ou.x, ou.y, performance.now(), undefined, true);
        ecran.montrer();
        ecran.image();
        const m = ecran.zones.find((z) => z.nom === 'menu, ses lignes');
        lignes = ecran.cibles.filter((x) => x.nom.startsWith('menu : ')).map((x) => x.nom.slice(7));
        if (ecran.zones.some((z) => z.nom.startsWith('bulle : '))) travers.push('la bulle reste devant le menu');
        if (m !== undefined && !dedans(m, ecran.place)) travers.push('son menu sort de la fenêtre');
        if (new Set(lignes).size !== lignes.length) travers.push('deux lignes du même mot');
        if (ecran.cibles.some((x) => x.nom.startsWith('menu : ') && x.h * ecran.place.s < 23.95)) travers.push('une ligne sous 24 points');
        // Un mot qui ne fait rien ment : TYPE A VALUE ouvre bien un champ.
        const taper = ecran.cibles.find((x) => x.nom === 'menu : ${MENU.taper}');
        if (taper !== undefined) {
          const { croix } = bureau;
          taper.faire();
          ecran.montrer();
          if (bureau.saisie === null) travers.push('« ${MENU.taper} » n’ouvre rien');
          bureau.saisie = null;
          bureau.croix = croix;
        } else clavier.enfoncer(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
        ecran.montrer();
        ecran.image();
        if (ecran.cibles.some((x) => x.nom.startsWith('menu'))) travers.push('Échap ne le referme pas');
      }
      l.push({ nom, bulle: bulle?.nom.slice(8) ?? null, lignes, travers });
    }
  } finally {
    window.setTimeout = vrai;
  }
  return l;
}`;

it(
  'à la souris : la bulle après une demi-seconde, puis le menu, et ce que chaque ligne fait',
  { timeout: 300_000 },
  async () => {
    const b = await ouvrirLeBureau('compose-aide', TAILLES.portable, {
      projet: projetFait(laDemoReprise(), []),
      lieu: 'compose',
    });
    const point = (): Promise<boolean> => b.app.page(`${A}.point !== null`);

    // --- La bulle ---
    await aller(b, 700, 450);
    await b.image();
    await seReposer(b, 'lecture');
    await attendre(200);
    expect(await laBulle(b)).toBeNull();
    await b.attendre('la bulle', `${ICI}.ecran.zones.some((z) => z.nom.startsWith('bulle : '))`);
    expect(await laBulle(b)).toBe(EXACTS['lecture']?.dit);
    // Elle ne se touche pas, et s'en va avec la souris ; au premier geste aussi, et n'y revient pas.
    expect((await b.cibles()).some((q) => q.nom.startsWith('bulle'))).toBe(false);
    await seReposer(b, 'tempo');
    await b.image();
    expect(await laBulle(b)).toBeNull();
    await b.attendre('celle du tempo', `${ICI}.ecran.zones.some((z) => z.nom.startsWith('bulle : '))`);
    const tempo = { tranche: 255, rang: 0, id: 'morceau.tempo' } as const;
    const avant = await b.valeur(tempo);
    const { mx, my } = await b.ou('tempo');
    await b.app.demander({ faire: 'commande', nom: 'Input.dispatchMouseEvent', parametres: { type: 'mouseWheel', x: mx, y: my, deltaX: 0, deltaY: -40 } }); // prettier-ignore
    await b.image();
    expect(await b.valeur(tempo)).not.toBe(avant);
    expect(await laBulle(b)).toBeNull();
    await attendre(900);
    expect(await laBulle(b)).toBeNull();

    // --- Le menu ---
    await b.cliquer('return point', { droit: true });
    expect(await lesLignes(b)).toEqual([MENU.point]);
    expect(await point()).toBe(false);
    await photo(b, 'menu-point');
    await b.cliquer(`menu : ${MENU.point}`);
    expect(await point()).toBe(true);
    expect(await lesLignes(b)).toEqual([]);
    await b.cliquer('return point', { droit: true });
    expect(await lesLignes(b)).toEqual([MENU.point, MENU.revenirAuPoint]);
    await b.frapper('Escape');

    // Un clic ailleurs le referme, et ne fait rien d'autre.
    await b.cliquer('tempo', { droit: true });
    const joue = (): Promise<boolean> => b.app.page(`${A}.joue`);
    const q = await b.ou('lecture');
    await b.souris('mousePressed', q.mx, q.my);
    await b.souris('mouseReleased', q.mx, q.my);
    await b.image();
    expect([await lesLignes(b), await joue()]).toEqual([[], false]);
    // Le bouton droit ailleurs ouvre l'autre.
    await b.cliquer('tempo', { droit: true });
    await b.cliquer('lecture', { droit: true }).catch(() => undefined);
    expect(await lesLignes(b)).toEqual([EXACTS['lecture']?.clic]);
    // Une touche de l'app passe, et le referme.
    await b.frapper(' ');
    await b.attendre('elle joue', `${A}.joue`);
    expect(await lesLignes(b)).toEqual([]);
    await b.frapper(' ');
    await b.attendre('elle s’arrête', `!${A}.joue`);

    // Un réglage : il se remet, il se tape. Au clavier : ↓ et Entrée.
    await b.app.page(`${B}.aller('mix')`);
    await b.image();
    const nom = 'réglage tranche.largeur';
    const largeur = {
      tranche: await b.app.page<number>(`${ICI}.mix.choisie`),
      rang: 0,
      id: 'tranche.largeur',
    } as const;
    await b.app.page(`${A}.regler(${s(largeur)}, 40)`);
    await b.image();
    await b.cliquer(nom, { droit: true });
    expect(await lesLignes(b)).toEqual([MENU.remettre, MENU.taper]);
    await b.frapper('ArrowDown');
    await b.frapper('Enter');
    await b.image();
    expect(await b.valeur(largeur)).toBe(100);
    expect(await b.app.page(`${B}.saisie`)).toBeNull();
    // RESET rend ce que rendent deux clics sur son mot, où qu'on ait cliqué : sur le mot, sur le nombre, tout en bas.
    await b.app.page(`${A}.regler(${s(largeur)}, 40)`);
    await b.image();
    await b.cliquer(nom, { ...SUR_LE_MOT, fois: 2 });
    expect(await b.valeur(largeur)).toBe(100);
    for (const ou of [SUR_LE_MOT.ou, [0.5, 0.45], [0.5, 0.9]] as const) {
      await b.app.page(`${A}.regler(${s(largeur)}, 40)`);
      await b.image();
      await b.auMenu(nom, MENU.remettre, { ou });
      expect([await b.valeur(largeur), await b.app.page(`${B}.saisie`)], String(ou)).toEqual([100, null]);
    }
    await b.auMenu(nom, MENU.taper);
    await b.attendre('le champ', `${B}.saisie !== null`);
    await b.frapper('Escape');

    await b.app.page(`(${ICI}.reglages.montrer('raccourcis'), null)`);
    await b.image();
    await photo(b, 'raccourcis');
    await b.app.page(`(${ICI}.reglages.fermer(), null)`);
    await b.image();

    // Une des huit, à droite de tout le son : la même remise que par deux clics, et elle se tape.
    await b.app.page(`(${B}.aller('compose'), ${choisir(0)}, ${ICI}.compose.etage = 'son', null)`);
    await b.image();
    const reso = 'réglage à droite, macro.valeur@1';
    const sienne = { tranche: await b.app.page<number>(`${A}.piste`), rang: 1, id: 'macro.valeur' } as const;
    const rendue = async (par: () => Promise<void>): Promise<number> => {
      await b.app.page(`${A}.regler(${s(sienne)}, 87)`);
      await b.image();
      await par();
      return b.valeur(sienne);
    };
    const parDeux = await rendue(() => b.cliquer(reso, { ...SUR_LE_MOT, fois: 2 }));
    expect(parDeux).not.toBe(87);
    expect(await rendue(() => b.auMenu(reso, MENU.remettre))).toBe(parDeux);
    await b.auMenu(reso, MENU.taper);
    await b.attendre('le champ de la molette', `${B}.saisie !== null`);
    await b.frapper('Escape');
    await b.app.page(`(${ICI}.compose.etage = 'notes', ${B}.aller('mix'), null)`);
    await b.image();

    // Une ligne du menu posée hors de l'accord ouvert n'est pas un clic ailleurs : il reste ouvert.
    await b.app.page(`(${B}.aller('compose'), ${choisir(0)}, null)`);
    await b.image();
    await b.cliquer('accord 2');
    expect(await b.app.page(`${ICI}.compose.accord`)).toBe(1);
    const panneau = await b.ou('l’accord ouvert');
    await b.cliquer('seulement ici', { droit: true, ou: [0.5, 0.97] });
    const laLigne = await b.ou(`menu : ${EXACT_ICI}`);
    expect(laLigne.my).toBeGreaterThan(panneau.y + panneau.h);
    await b.cliquer(`menu : ${EXACT_ICI}`);
    expect(await b.app.page(`${ICI}.compose.accord`)).toBe(1);
    await b.app.page(`(${ICI}.compose.accord = null, ${B}.aller('mix'), null)`);
    await b.image();

    // M garde le sien, direct : il rend tous les bras, sans menu.
    const coupe = (await b.cibles()).find((x) => /^couper /.test(x.nom))?.nom ?? '';
    await b.cliquer(coupe);
    await b.cliquer(coupe, { droit: true });
    expect(await lesLignes(b)).toEqual([]);
    expect(await b.app.page(`${A}.places.some((t) => ${A}.valeur({ tranche: t, rang: 0, id: 'tranche.muet' }) === 1)`)).toBe(false); // prettier-ignore

    // Un bras, une scène : ce que disent les mots se fait.
    await b.app.page(`${B}.aller('live')`);
    await b.image();
    const scenes = { tranche: 255, rang: 0, id: 'morceau.nb_scenes' } as const;
    const n = await b.valeur(scenes);
    await b.auMenu('scène 1', MENU.copier);
    expect(await b.valeur(scenes)).toBe(n + 1);
    await b.cliquer('défaire');
    expect(await b.valeur(scenes)).toBe(n);
    await b.auMenu('choisir 2', MENU.ecouter);
    expect(await b.app.page(`${A}.valeur({ tranche: ${A}.places[1], rang: 0, id: 'tranche.solo' })`)).toBe(1);
    await b.auMenu('choisir 2', MENU.toutEcouter);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  },
);

it(
  'chaque cible a sa phrase et son menu, aux trois tailles ; une image reste sous 4 ms',
  { timeout: 600_000 },
  async () => {
    const b = await ouvrirLeBureau('compose-aide-tour', TAILLES.portable, { projet: projetFait(laDemoReprise(), []) });
    // De quoi défaire : sans rien, UNDO serait seul au menu de ce qui se dessine, et ne ferait rien.
    await b.app.page(`(${A}.regler({ tranche: 255, rang: 0, id: 'morceau.tempo' }, 133), null)`);
    const sans: string[] = [];
    const releve: string[] = [];
    let combien = 0;
    for (const [cle, taille] of [
      ['portable', TAILLES.portable],
      ['petite', TAILLES.petite],
      ['grande', TAILLES.grande],
    ] as const) {
      await b.aLaTaille(taille);
      for (const { nom: ou, faire, partout } of ETATS) {
        if (cle !== 'portable' && partout !== true) continue;
        await b.app.page(`(() => { ${faire}; return null; })()`);
        await b.image();
        await attendre(200);
        const ici = await b.app.page<{ sorte: Ici['sorte']; kit: boolean }>(`({ sorte: ${ICI}.ecriture.vue?.sorte ?? null, kit: ${A}.kit })`); // prettier-ignore
        const connu: Ici = { sorte: ici.sorte, compose: ou.startsWith('COMPOSE'), macro: (r) => ({ nom: Object.keys(ici.kit ? HUIT.kit : HUIT.instrument)[r] ?? '', kit: ici.kit }) }; // prettier-ignore
        const vus = await b.app.page<Vu[]>(`(${RELEVER})()`);
        // La liste des sons et le ciel sont là, mais rien n'est à l'écran tant que rien n'y est : au moins la barre.
        expect(vus.length, ou).toBeGreaterThan(6);
        combien += vus.length;
        for (const v of vus) {
          const la = `${taille.join(' × ')}, ${ou} : ${v.nom}`;
          if (v.bulle === null || ditDe(v.nom, connu) === null) sans.push(`${la} : sans phrase`);
          if (v.lignes.length === 0) sans.push(`${la} : sans menu`);
          if (v.lignes.includes(MENU.faire)) sans.push(`${la} : « ${MENU.faire} » ne dit rien`);
          sans.push(...v.travers.map((x) => `${la} : ${x}`));
          if (cle === 'portable') releve.push(`${ou} | ${v.nom} | ${v.bulle ?? '-'} | ${v.lignes.join(' · ')}`);
        }
      }
      // Les photos : la bulle d'une molette, et le menu d'un bras.
      await b.app.page(`(${B}.aller('compose'), ${choisir(0)}, null)`);
      await b.image();
      await aller(b, 300, 300);
      await seReposer(b, 'réglage macro.valeur@2');
      await attendre(900);
      expect(await laBulle(b)).toBe(HUIT.instrument.Drive);
      await photo(b, `bulle-${taille[0]}x${taille[1]}`);
      await b.app.page(`(${B}.aller('live'), null)`);
      await b.image();
      await b.cliquer('scène 2', { droit: true });
      await photo(b, `menu-${taille[0]}x${taille[1]}`);
      await b.frapper('Escape');
    }

    // Ce que coûte une bulle qui vient, à 2560 × 1440 et deux pixels par point, en lecture.
    await b.aLaTaille(TAILLES.grande, 2);
    await b.app.page(`(${B}.aller('compose'), ${choisir(0)}, ${A}.lire(), null)`);
    await b.attendre('elle joue', `${A}.joue`);
    const cout = await b.app.page<{ bulle: number; image: number; grille: number }>(`(async () => {
    const e = ${ICI}.ecran, l = [];
    let la = 0;
    for (let i = 0; i < 24; i++) {
      const q = e.cibles.findLast((x) => x.nom === 'réglage macro.valeur@' + (i % 8));
      e.survoler({ x: q.x + q.l / 2, y: q.y + q.h / 2 });
      await new Promise((ok) => setTimeout(ok, 560));
      const z = Object.entries(e.releve).find(([nom]) => nom.startsWith('bulle : '));
      if (z !== undefined) { la++; l.push(z[1][1] / z[1][0]); }
    }
    const [n, c] = [e.images, e.cout];
    await new Promise((ok) => setTimeout(ok, 1500));
    l.sort((a, b) => a - b);
    return { bulle: l[Math.floor(l.length / 2)], image: (e.cout - c) / (e.images - n), grille: la };
  })()`);
    writeFileSync(
      join(BUILD, 'compose-aide.txt'),
      `${[`${combien} cibles vues`, `une bulle dessinée : ${cout.bulle.toFixed(2)} ms ; une image en lecture, la bulle là : ${cout.image.toFixed(2)} ms`, ...sans, '', ...releve].join('\n')}\n`, // prettier-ignore
    );
    expect(sans).toEqual([]);
    expect(cout.grille).toBe(24);
    expect(cout.bulle).toBeLessThan(4);
    expect(cout.image).toBeLessThan(4);
    expect(Object.keys(REGLAGES).length).toBeGreaterThan(400);
    expect(await b.plaintes()).toEqual([]);
    await b.sansReproche();
  },
);
