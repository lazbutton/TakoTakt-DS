// La ligne d'aide de la barre (mac/PLAN-SIMPLE.md, S216) : tout ce qui se touche, dans chaque zone, chaque tiroir et
// chaque feuille, y a sa ligne ; chaque geste qu'elle écrit est joué ici par de vrais événements, et fait ce qu'elle
// dit ; elle ne coûte rien quand la souris ne bouge pas, et ne déplace rien dans la barre.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-aide --maxWorkers=1
//
// Toutes les lignes, endroit par endroit : mac/build/simple-aide.txt.
import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { decrire } from '../../src/interface/modes/aide/decrire';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { REPRISE } from '../../src/interface/textes/simple-reprise';
import { TEXTES_COMPOSANTS } from '../../src/interface/textes/composants';
import { MODULATION } from '../../src/interface/textes/modulation';
import { JOUER } from '../../src/interface/textes/jouer';
import { GESTES, type Geste, type GestesDUneSorte, type Sorte } from '../../src/interface/textes/simple-aide';
import { CLE_EXPERT } from '../../src/interface/etat/modes.svelte';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { GRAND, MOYEN, PORTABLE } from './compo';
import { BATTERIE, MELODIE, s } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const DOSSIER = join(BUILD, 'essais-app', `simple-aide-${process.pid}`);
const RELEVE = join(BUILD, 'simple-aide.txt');
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
const LIGNE = 'header [data-barre="aide"] p';

let g: GalerieOuverte;
beforeAll(async () => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(RELEVE, '');
  await construireGalerie(DOSSIER);
  g = await lancerGalerie(DOSSIER);
});
afterAll(async () => {
  await g.fermer();
});
afterEach(async () => {
  expect(await g.erreurs()).toEqual([]);
});

const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
const image = (): Promise<unknown> =>
  lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
/** Une page neuve à chaque fois : la fenêtre, devant un faux moteur, dans cet état. */
async function ouvrir(etat = '', [l, h]: readonly [number, number] = PORTABLE, vue = 'compo-Socle'): Promise<void> {
  expect(await g.ouvrir(vue, l, h)).toBe(false);
  await g.executer(POSEE);
  // Les vues des planches de la grille ne disent pas Expert, et leurs pages pourraient s'y cacher.
  if (vue.startsWith('grille-'))
    await lire(
      `void (localStorage.setItem(${s(CLE_EXPERT)}, 'oui'), window.dispatchEvent(new StorageEvent('storage', { key: ${s(CLE_EXPERT)}, newValue: 'oui' })))`,
    );
  if (etat !== '') await faire(etat);
}
const faire = async (code: string): Promise<void> => {
  await lire(`(async () => { const { atelier, futs, modes, lieux } = window.compo ?? window.sculpter; ${code} })()`);
  await image();
};
/** Ce que dit la ligne, d'un trait. */
const DITE = `(() => { const p = ${q(LIGNE)}; return p === null ? null : p.textContent.replace(/[\\s\\u00a0]+/g, ' ').trim(); })()`;

// --- Tout ce qui se touche a sa ligne ---------------------------------------------------------------------------

describe('chaque élément qu’on touche a sa ligne', () => {
  /** Ce qui se touche, vu et pas recouvert d'un tiroir ou d'une feuille ; et les surfaces où l'on dessine. */
  const TOUCHABLES = `[...document.querySelectorAll('button, input, a[href], [tabindex="0"], [role=button], [role=slider], [role=switch], [role=radio], [role=option], [role=application], [data-zone=grille] .voie, [data-dessin].modifiable, [data-aide]')]
    .filter((e) => e.checkVisibility() && e.closest('[inert]') === null)`;
  /** Ce que la table connaît par son rôle ou sa place : lui doit toujours avoir sa ligne. */
  const CONNU =
    '[role=slider], [role=switch], [role=radio], [role=application], [data-zone=grille] .voie, [data-dessin].modifiable, .choisir, .lancer, [data-case], [data-accord], [data-emplacement] > .fond';
  /** La souris passe sur chacun ; rend ceux dont la ligne ne dit rien, et toutes les lignes. */
  const PASSER = `(async () => {
    const [sans, connus, lignes] = [[], [], []];
    for (const e of ${TOUCHABLES}) {
      e.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));
      await Promise.resolve();
      await new Promise((ok) => setTimeout(ok));
      const dite = ${DITE};
      const quoi = e.tagName.toLowerCase() + (e.className ? '.' + String(e.className.baseVal ?? e.className).split(' ')[0] : '') + ' ' + (e.getAttribute('aria-label') ?? e.textContent.trim().slice(0, 40));
      if (!dite) (e.matches(${s(CONNU)}) ? connus : sans).push(quoi);
      else if (!lignes.includes(dite)) lignes.push(dite);
      document.body.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
    }
    return { sans, connus, lignes };
  })()`;
  async function passer(ou: string): Promise<void> {
    const { sans, connus, lignes } = await lire<{ sans: string[]; connus: string[]; lignes: string[] }>(PASSER);
    // Un bouton sans nom qu'une autre fiche ajoute se nomme ici, et ne fait pas échouer : c'est à elle de l'écrire.
    const manquent = [...connus, ...sans].map((x) => `  SANS LIGNE : ${x}`);
    if (manquent.length > 0) console.log(`${ou}\n${manquent.join('\n')}`);
    appendFileSync(RELEVE, `\n${[ou, ...lignes.map((l) => `  ${l}`), ...manquent].join('\n')}\n`);
    expect(lignes.length, ou).toBeGreaterThan(0);
    expect(connus, ou).toEqual([]);
  }
  const EXPERT = 'modes.mettreExpert(true);';
  const KIT = `lieux.choisirPiste(${BATTERIE}); futs.choisir(0);`;
  const VERROU = `atelier.faire({ op: 'verrouiller', tranche: ${MELODIE}, pas: 0, cible: 'filtre1.coupure', valeur: 900 }); lieux.choisirPiste(${MELODIE}); lieux.tenir({ pas: 0, rangee: 3 });`;
  const page = (nom: string, kit = false): string =>
    `${EXPERT} lieux.choisirPiste(${kit ? BATTERIE : MELODIE}); atelier.noterEcran('sculpter.page${kit ? '.kit' : ''}', ${s(nom)}); modes.ouvrirTiroir('son');`;
  const feuille = (nom: string): string => `${EXPERT} lieux.choisirPiste(${MELODIE}); lieux.ouvrir(${s(nom)});`;

  const ENDROITS: readonly (readonly [string, string, (readonly [number, number])?, string?])[] = [
    ['Compo, la batterie', EXPERT],
    ['Compo, sans Expert', ''],
    ...[MELODIE, BATTERIE].map(
      (t) =>
        [
          `Compo, sans Expert, une grille vide (la piste ${t})`,
          `lieux.choisirPiste(${t}); atelier.faire({ op: 'vider_motif', tranche: ${t} });`,
        ] as const,
    ),
    ['Live, sans Expert', `modes.aller('live');`],
    ['Live, sans Expert, ses tranches', `modes.aller('live');`, MOYEN],
    ['le mixage, sans Expert', `modes.ouvrirTiroir('mixage');`],
    ['le son en grand, sans Expert', `lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`],
    ['un kit en grand, sans Expert', `lieux.choisirPiste(${BATTERIE}); modes.ouvrirTiroir('son');`],
    ['Compo, une mélodie, un pas verrouillé', EXPERT + VERROU],
    ['Compo, les accords', `${EXPERT} lieux.choisirPiste(0);`],
    ['Compo, le rouleau', `${EXPERT} lieux.choisirPiste(${MELODIE}); modes.voirMesures(4);`],
    // La batterie (mac/PLAN-BATTERIE.md) : chaque pièce de son écran, sans Expert.
    ['les fûts, une frappe tenue', `${KIT} lieux.tenir({ pas: 0, rangee: 0 });`],
    [
      'les fûts, un fût à sa longueur, Energy réglée',
      `${KIT} futs.choisir(6); atelier.regler({ tranche: ${BATTERIE}, rang: 6, id: 'fut_jeu.longueur' }, 12); atelier.regler({ tranche: ${BATTERIE}, rang: 0, id: 'motif.energie' }, 20);`,
    ],
    ['les fûts, l’entrée du Live', `${KIT} futs.scenes = false; futs.panneau = false; modes.aller('live');`],
    ['les fûts, Shape, avec Expert', `${EXPERT} ${KIT} futs.vue = 'forme';`],
    ['les fûts, l’onglet du kit', `${KIT} futs.onglet = 'kit';`],
    ['les fûts, les kits', `${KIT} futs.vue = 'kits';`],
    ['les fûts, Shape', `${KIT} futs.vue = 'forme';`],
    ['les fûts, le mixage', `${KIT} futs.mixage = true; modes.ouvrirTiroir('mixage');`],
    ['les fûts, en Live', `${KIT} futs.scenes = true; futs.panneau = true; modes.aller('live');`],
    ['Compo, une grande fenêtre, ses tranches et la voie', `${EXPERT} lieux.choisirPiste(${MELODIE});`, GRAND],
    ['Compo, la batterie, une grande fenêtre', EXPERT, GRAND],
    ['Live', `${EXPERT} modes.aller('live');`],
    ['Live, une fenêtre moyenne', `${EXPERT} modes.aller('live');`, MOYEN],
    ['le mixage', `${EXPERT} modes.ouvrirTiroir('mixage');`],
    ['les accords', `${EXPERT} modes.ouvrirTiroir('accords');`],
    ...['essentiel', 'source', 'filtres', 'mouvement', 'effets'].map(
      (p) => [`le son en grand, ${p}`, page(p)] as const,
    ),
    ...['essentiel', 'fut', 'mouvement', 'effets'].map((p) => [`un kit en grand, ${p}`, page(p, true)] as const),
    ['le son en grand, une chaîne pleine', '', PORTABLE, 'grille-SculpterEffets'],
    ['le son en grand, des formes dessinées', '', PORTABLE, 'grille-SculpterMouvement'],
    ...['sons', 'sons-complet', 'exporter', 'importer', 'manettes', 'piste', 'reglages'].map(
      (f) => [`la feuille ${f}`, feuille(f)] as const,
    ),
    ['la feuille importer, une carte lue', '', PORTABLE, 'grille-importer'],
  ];
  for (const [ou, etat, taille, vue] of ENDROITS)
    it(ou, async () => {
      await ouvrir(etat, taille ?? PORTABLE, vue);
      if (ou.startsWith('la feuille sons')) await lire('new Promise((ok) => setTimeout(ok, 800))');
      await passer(ou);
    });

  it('dans un kit, la ligne d’un pas se lit entière', async () => {
    for (const taille of TAILLES) {
      await ouvrir(KIT, taille);
      const [large, manque] = await lire<[number, number]>(`(async () => {
        document.querySelector('[data-piece="lignes"] [role="application"]')
          .dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));
        await new Promise((ok) => setTimeout(ok, 30));
        const p = ${q(LIGNE)};
        // Une fenêtre trop étroite n'a pas la place de la ligne d'aide.
        if (p === null) return [0, 0];
        // Les deux contrôleurs branchés, l'icône qui les relie lui prend encore ceci.
        p.style.maxWidth = p.clientWidth - 22 + 'px';
        return [p.clientWidth, p.scrollHeight - p.clientHeight];
      })()`);
      if (taille[0] >= PORTABLE[0])
        expect(manque, `${taille.join(' × ')} : ${large} px, ${manque} de trop`).toBeLessThanOrEqual(1);
    }
  });

  it('ce qui s’ouvre d’un geste : le menu d’une piste, une liste, le volet des macros, « Tout régler », une saisie', async () => {
    const clicDroit = async (selecteur: string): Promise<void> => {
      const [x, y] = await g.milieu(selecteur);
      for (const type of ['mousePressed', 'mouseReleased'])
        await g.commande('Input.dispatchMouseEvent', { type, x, y, button: 'right', clickCount: 1 });
      await image();
    };
    await ouvrir(EXPERT);
    await clicDroit('[data-zone=pistes] [data-tranche="1"] .choisir');
    expect(await lire(`${q('[data-menu-de-piste]')} !== null`)).toBe(true);
    await passer('le menu d’une piste');
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE});`);
    await clicDroit('[data-zone=son] [data-macro="0"] [role=slider]');
    expect(await lire(`${q('[data-volet-des-macros]')} !== null`)).toBe(true);
    await passer('le volet des macros');
    await ouvrir(EXPERT + VERROU);
    await lire(`${q('[data-zone=son] [data-tout-regler] button')}.click()`);
    await image();
    expect(await lire(`${q('[data-detail]')} !== null`)).toBe(true);
    await passer('« Tout régler »');
    await ouvrir(EXPERT);
    await lire(`${q('header .ton')}.click()`);
    await image();
    await passer('la liste des tonalités');
    // L'APC a changé de banque, puis Expert s'éteint : la bande dit laquelle, et rend les volumes.
    await ouvrir(EXPERT);
    await lire(
      `${q(`[data-zone=pistes] [role=radiogroup][aria-label=${s(COMPO_PISTES.fadersDit)}] [role=radio]:nth-child(3)`)}.click()`,
    );
    await faire('modes.mettreExpert(false);');
    await passer('la bande, une autre banque que les volumes');
  });

  it('les lignes que les autres fiches écrivent se disent mot pour mot', async () => {
    const dossier = join(import.meta.dirname, '../../src/interface/textes');
    const lignes: [string, string][] = [];
    for (const f of readdirSync(dossier).filter((n) => /^(simple|futs)(-[\w-]+)?\.ts$/.test(n))) {
      const { AIDE = {} } = (await import(join(dossier, f))) as { AIDE?: Record<string, string> };
      lignes.push(...Object.entries(AIDE));
    }
    const vues = new Set(
      readFileSync(RELEVE, 'utf8')
        .split('\n')
        .map((l) => l.trim()),
    );
    const jamais = lignes.filter(([, l]) => !vues.has(l)).map(([cle]) => cle);
    // Nommées, sans échouer : une fiche peut en ajouter une là où ce parcours ne passe pas encore.
    if (jamais.length > 0) console.log(`lignes de data-aide jamais rencontrées : ${jamais.join(', ')}`);
    expect(lignes.length - jamais.length).toBeGreaterThan(0);
  });
});

// --- Où elle se pose --------------------------------------------------------------------------------------------

describe('dans la barre', () => {
  it.each(TAILLES)('%i × %i : elle ne déplace rien, et tient dans sa place', async (l, h) => {
    const PLACES = `[...document.querySelectorAll('header button, header [role=radiogroup], header .position, header [data-barre]')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })`;
    for (const duo of [false, true]) {
      await ouvrir(`lieux.manettes = { apc: ${duo}, minilab: ${duo}, bcr: false, lies: true, reperes: false };`, [
        l,
        h,
      ]);
      const avant = await lire(PLACES);
      const [x, y] = await g.milieu(':is([data-zone=grille], [data-piece=lignes]) [role=application]');
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await image();
      expect(await lire(PLACES)).toEqual(avant);
      if (l <= 1250) {
        expect(await lire(DITE)).toBeNull();
        continue;
      }
      // La vue s'ouvre sur un kit : c'est la ligne d'un de ses pas, telle que l'écrit la table.
      const { nom, souris } = GESTES['pas-frappe'];
      const debut = `${nom} · ${souris[0].join(': ')}`;
      expect((await lire<string | null>(DITE))?.slice(0, debut.length)).toBe(debut);
      const debord = await lire<number>(
        `(() => { const [p, b] = [${q(LIGNE)}.getBoundingClientRect(), ${q('header [data-barre="aide"]')}.getBoundingClientRect()]; return Math.max(b.top - p.top, p.bottom - b.bottom, p.right - b.right, 0); })()`,
      );
      expect(debord).toBe(0);
      await g.photographier(join(DOSSIER, `barre-${l}-${h}${duo ? '-duo' : ''}.png`), l, h);
    }
  });
});

// --- Chaque geste écrit est vrai --------------------------------------------------------------------------------

type Main = 'souris' | 'clavier';
/** Les gestes joués, par « sorte/main/geste ». Le dernier essai du groupe compare à la table. */
const JOUES = new Set<string>();

describe('chaque geste écrit est vrai', () => {
  const E = '(window.compo ?? window.sculpter)';
  const A = `${E}.atelier`;
  const EXPERT = 'modes.mettreExpert(true);';
  type Point = readonly [number, number];

  /** Le morceau, ses champs dans l'ordre de l'alphabet : annuler rend les mêmes valeurs, pas toujours au même rang. */
  const projet = (): Promise<string> =>
    lire(`JSON.stringify(${A}.projet, (_, v) =>
      v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)`);
  const valeur = (tranche: number, id: string, rang = 0): Promise<number> =>
    lire(`${A}.valeur(${s({ tranche, rang, id })})`);
  const existe = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)} !== null`);
  const compter = (selecteur: string): Promise<number> => lire(`document.querySelectorAll(${s(selecteur)}).length`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}.getAttribute(${s(nom)})`);
  const attendre = async (quoi: string, code: string): Promise<void> => {
    for (let i = 0; i < 200; i++) {
      if (await lire<boolean>(code)) return;
      await new Promise((ok) => setTimeout(ok, 25));
    }
    throw new Error(`jamais : ${quoi}`);
  };
  const cliquer = async (selecteur: string, touches = {}, fois = 1): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, fois, touches);
    await image();
  };
  const clicDroit = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    for (const type of ['mousePressed', 'mouseReleased'])
      await g.commande('Input.dispatchMouseEvent', { type, x, y, button: 'right', clickCount: 1 });
    await image();
    await new Promise((ok) => setTimeout(ok, 30));
    await image();
  };
  /** Glisse d'un point à l'autre, en trois mouvements. */
  const tirer = async (de: Point, vers: Point, touches = {}): Promise<void> => {
    const a = (k: number): Point => [de[0] + (vers[0] - de[0]) * k, de[1] + (vers[1] - de[1]) * k];
    await g.glisser([de, a(0.3), a(0.7), vers], touches);
    await image();
  };
  const boite = (selecteur: string): Promise<{ x: number; y: number; l: number; h: number }> =>
    lire(`((r) => ({ x: r.x, y: r.y, l: r.width, h: r.height }))(${q(selecteur)}.getBoundingClientRect())`);
  const echap = async (): Promise<void> => {
    await g.touche('Escape');
    await image();
  };
  const annuler = async (): Promise<void> => {
    await lire(`void ${A}.annuler()`);
    await image();
  };
  /** Un geste qui change le morceau, ce qu'il a fait, puis une annulation, qui le rend tel qu'avant. */
  async function change(jouer: () => Promise<unknown>, voir: () => Promise<unknown>): Promise<void> {
    const avant = await projet();
    await jouer();
    await image();
    expect(await projet()).not.toBe(avant);
    await voir();
    await annuler();
    expect(await projet()).toBe(avant);
  }
  /** Un geste qui n'y change rien. */
  async function sansChanger(jouer: () => Promise<unknown>, voir: () => Promise<unknown>): Promise<void> {
    const avant = await projet();
    await jouer();
    await image();
    await voir();
    expect(await projet()).toBe(avant);
  }

  const gestesDe = (sorte: Sorte, main: Main): readonly Geste[] => {
    const l: GestesDUneSorte = GESTES[sorte];
    return main === 'souris' ? l.souris : (l.clavier ?? []);
  };
  /** Ce que la ligne doit dire de cette sorte, après le nom de l'élément. */
  const ecrite = (sorte: Sorte, main: Main): string =>
    gestesDe(sorte, main)
      .map(([geste, effet]) => `${geste}: ${effet}`)
      .join(' · ');
  /** La souris vient sur l'élément, ou le clavier : la ligne dit bien les gestes de cette sorte. */
  async function venir(sorte: Sorte, selecteur: string, main: Main = 'souris'): Promise<void> {
    await lire('void document.activeElement?.blur?.()');
    if (main === 'souris') {
      const [x, y] = await g.milieu(selecteur);
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1, button: 'none' });
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    } else {
      // Une touche d'abord : Chromium ne montre le focus qu'à qui se sert du clavier.
      await g.touche('Shift');
      await lire(`void ${q(selecteur)}.focus()`);
    }
    await image();
    const dite = await lire<string>(DITE);
    const nom = (GESTES[sorte] as GestesDUneSorte).nom;
    if (nom !== undefined) expect(dite.startsWith(nom), dite).toBe(true);
    expect(dite.endsWith(ecrite(sorte, main)), `${sorte}, ${main} : ${dite}`).toBe(true);
    // Avant les gestes, un nom.
    expect(dite.length, dite).toBeGreaterThan(ecrite(sorte, main).length);
  }
  /** Joue un geste de la table ; il faut qu'elle l'ait. */
  async function geste(sorte: Sorte, main: Main, nom: string, jouer: () => Promise<unknown>): Promise<void> {
    expect(
      gestesDe(sorte, main).map(([n]) => n),
      `${sorte}, ${main}`,
    ).toContain(nom);
    await jouer();
    JOUES.add(`${sorte}/${main}/${nom}`);
  }

  // --- La grille

  const GRILLE = ':is([data-zone=grille], [data-piece=lignes]) [role=application]';
  const pad = (r: number, c: number): string =>
    `:is([data-zone=grille] .pads > .colonne:nth-child(${c + 1}) > .case:nth-child(${r + 1}) .pad, [data-ligne-du-fut="${r}"] .pad:nth-child(${c + 1}))`;
  const tenu = (): Promise<{ pas: number; rangee: number } | null> => lire(`${E}.lieux.pasTenu`);
  const tenir = (pas: number, rangee: number): Promise<void> =>
    faire(`lieux.tenir({ pas: ${pas}, rangee: ${rangee} })`);
  const prendreLaGrille = async (): Promise<void> => {
    await g.touche('Shift');
    await lire(`void ${q(GRILLE)}.focus()`);
  };

  it('un pas de la batterie', async () => {
    await ouvrir('');
    const actif = async (r: number, c: number): Promise<boolean> =>
      (await valeur(BATTERIE, 'frappe.actif', r * 64 + c)) === 1;
    const de = 'pas-frappe';
    await venir(de, pad(5, 2));
    await geste(de, 'souris', 'click, drag', async () => {
      await change(
        () => cliquer(pad(5, 2)),
        async () => expect(await actif(5, 2)).toBe(true),
      );
      await change(
        () => cliquer(pad(0, 0)),
        async () => expect(await actif(0, 0)).toBe(false),
      );
      await change(
        async () => tirer(await g.milieu(pad(5, 1)), await g.milieu(pad(5, 4))),
        async () => expect(await Promise.all([1, 2, 3, 4].map((c) => actif(5, c)))).toEqual([true, true, true, true]),
      );
      await change(
        async () => tirer(await g.milieu(pad(0, 0)), await g.milieu(pad(0, 4))),
        async () => expect([await actif(0, 0), await actif(0, 4)]).toEqual([false, false]),
      );
    });
    await geste(de, 'souris', '⌥ drag', async () => {
      const avant = await valeur(BATTERIE, 'frappe.velocite', 4);
      const [x, y] = await g.milieu(pad(0, 4));
      await change(
        () => tirer([x, y], [x, y + 30], { option: true }),
        async () => expect(await valeur(BATTERIE, 'frappe.velocite', 4)).toBeLessThan(avant),
      );
    });
    await geste(de, 'souris', 'right-click, ⇧ drag', async () => {
      await sansChanger(
        () => clicDroit(pad(0, 8)),
        async () => expect(await tenu()).toEqual({ pas: 8, rangee: 0 }),
      );
      await sansChanger(
        async () => tirer(await g.milieu(pad(0, 0)), await g.milieu(pad(0, 5)), { maj: true }),
        async () => expect(await compter('[data-piece=lignes] .cadre')).toBe(2),
      );
    });

    await venir(de, GRILLE, 'clavier');
    await geste(de, 'clavier', 'arrows', async () => {
      await tenir(4, 0);
      await sansChanger(
        async () => {
          await g.touche('ArrowRight');
          await g.touche('ArrowDown');
        },
        async () => expect(await tenu()).toEqual({ pas: 5, rangee: 1 }),
      );
    });
    await tenir(5, 0);
    await geste(de, 'clavier', 'Enter', () =>
      change(
        () => g.touche('Enter'),
        async () => expect(await actif(0, 5)).toBe(true),
      ),
    );
    await tenir(4, 0);
    await geste(de, 'clavier', '⌥ ← →', () =>
      change(
        () => g.touche('ArrowRight', { option: true }),
        async () => expect([await actif(0, 4), await actif(0, 5)]).toEqual([false, true]),
      ),
    );
    await copierEtRedire(de, 4, 6, 0, (c) => actif(0, c));
  });

  /** ⌘C puis ⌘V ailleurs ; ⌘D juste après : les mêmes pour toute piste. */
  async function copierEtRedire(
    de: Sorte,
    plein: number,
    libre: number,
    rangee: number,
    actif: (c: number) => Promise<boolean>,
  ): Promise<void> {
    await geste(de, 'clavier', '⌘C ⌘V', async () => {
      await prendreLaGrille();
      // Lâche les pas choisis plus haut (⇧ et glisser) : avec eux, on collerait au premier d'entre eux.
      await tenir(plein, rangee);
      await g.touche('Escape');
      await g.touche('Escape');
      await tenir(plein, rangee);
      expect([await actif(plein), await actif(libre)]).toEqual([true, false]);
      await g.touche('c', { cmd: true });
      await tenir(libre, rangee);
      await change(
        () => g.touche('v', { cmd: true }),
        async () => {
          const joues: number[] = [];
          for (let c = 0; c < 16; c++) if (await actif(c)) joues.push(c);
          const longueur = await valeur(await lire<number>(`${A}.piste`), 'motif.longueur');
          expect(joues, `un motif de ${longueur} pas, ${s(await tenu())} tenu`).toContain(libre);
        },
      );
    });
    await geste(de, 'clavier', '⌘D', async () => {
      await tenir(plein, rangee);
      const avant = await lire<number>(
        `document.querySelectorAll(':is([data-zone=grille], [data-piece=lignes]) .pad.allume:not(.queue)').length`,
      );
      const choisis = await tenu();
      await change(
        () => g.touche('d', { cmd: true }),
        async () => {
          // La copie est tenue, après l'original.
          expect((await tenu())?.pas).toBeGreaterThan(choisis?.pas ?? 0);
          expect(
            await lire<number>(
              `document.querySelectorAll(':is([data-zone=grille], [data-piece=lignes]) .pad.allume:not(.queue)').length`,
            ),
          ).toBeGreaterThanOrEqual(avant);
        },
      );
    });
  }

  // La mélodie des planches : F#4 (rangée 3) au premier pas, longue de deux ; D#4 (rangée 5) au quatrième ; le neuvième
  // pas en a une, le cinquième est libre. Les accords : on les lit dans le morceau.
  it.each([
    ['pas-note', MELODIE],
    ['pas-accord', 0],
    ['pas-accord', 2],
  ] as const)('un pas qui a une durée : %s, la piste %i', async (de, piste) => {
    await ouvrir(`lieux.choisirPiste(${piste});`);
    const chante = de === 'pas-note';
    const actif = async (c: number): Promise<boolean> => (await valeur(piste, 'pas.actif', c)) === 1;
    /** Les notes et les vides de la première mesure, tels que la grille les montre : [colonne, rangée, sa dernière colonne]. */
    const { notes, vides } = await lire<{ notes: [number, number, number][]; vides: [number, number][] }>(`(() => {
      const colonnes = [...document.querySelectorAll('[data-zone=grille] .pads > .colonne')].map((c) => [...c.querySelectorAll('.pad')]);
      const est = (p, x) => p?.classList.contains(x) ?? false;
      const notes = [], vides = [];
      colonnes.forEach((c, k) => {
        const r = c.findIndex((p) => est(p, 'allume'));
        if (r >= 0) { let fin = k; while (est(colonnes[fin + 1]?.[r], 'queue')) fin++; notes.push([k, r, fin]); }
        else if (c.every((p) => !est(p, 'queue'))) vides.push([k, 3]);
      });
      return { notes, vides };
    })()`);
    const note = notes.find(([k, , fin]) => vides.some(([v]) => v === fin + 1) && k > 0) ?? notes[0];
    const vide = vides[0];
    if (note === undefined || vide === undefined) throw new Error('il faut une note, et un pas vide');
    const [k, r, fin] = note;
    const [libre, rl] = vide;
    expect([await actif(k), await actif(libre)]).toEqual([true, false]);

    await venir(de, pad(rl, libre));
    await geste(de, 'souris', 'click', async () => {
      await change(
        () => cliquer(pad(rl, libre)),
        async () => expect(await actif(libre)).toBe(true),
      );
      await change(
        () => cliquer(pad(r, k)),
        async () => expect(await actif(k)).toBe(false),
      );
    });
    await geste(de, 'souris', 'drag', async () => {
      const suite = vides.map(([v]) => v).filter((v) => vides.some(([w]) => w === v + 1));
      const v = suite[0];
      if (v !== undefined)
        await change(
          async () => tirer(await g.milieu(pad(rl, v)), await g.milieu(pad(rl, v + 1))),
          async () => expect([await actif(v), await actif(v + 1)]).toEqual([true, true]),
        );
      else {
        // Pas deux vides de suite : on en fait.
        await faire(`atelier.faire({ op: 'vider_motif', tranche: ${piste} })`);
        await change(
          async () => tirer(await g.milieu(pad(3, 2)), await g.milieu(pad(3, 4))),
          async () => expect(await Promise.all([2, 3, 4].map(actif))).toEqual([true, true, true]),
        );
        await annuler();
      }
      if (chante) {
        const hauteur = await valeur(piste, 'pas.note', k);
        await change(
          async () => tirer(await g.milieu(pad(r, k)), await g.milieu(pad(r - 1, k))),
          async () => expect([await actif(k), (await valeur(piste, 'pas.note', k)) > hauteur]).toEqual([true, true]),
        );
      } else
        await change(
          async () => tirer(await g.milieu(pad(r, k)), await g.milieu(pad(r, libre))),
          async () => expect(await actif(k)).toBe(false),
        );
    });
    await geste(de, 'souris', '⌥ drag', async () => {
      const avant = await valeur(piste, 'pas.velocite', k);
      const [x, y] = await g.milieu(pad(r, k));
      const sens = avant > 60 ? 30 : -30;
      await change(
        () => tirer([x, y], [x, y + sens], { option: true }),
        async () => expect(Math.sign(avant - (await valeur(piste, 'pas.velocite', k)))).toBe(Math.sign(sens)),
      );
    });
    await geste(de, 'souris', 'right-click', () =>
      sansChanger(
        () => clicDroit(pad(r, k)),
        async () => expect((await tenu())?.pas).toBe(k),
      ),
    );
    await geste(de, 'souris', 'drag its right edge', async () => {
      const avant = await valeur(piste, 'pas.duree', k);
      const b = await boite(pad(r, fin));
      await change(
        () => tirer([b.x + b.l - 3, b.y + b.h / 2], [b.x + b.l * 1.6, b.y + b.h / 2]),
        async () => expect(await valeur(piste, 'pas.duree', k)).toBeGreaterThan(avant),
      );
    });
    await geste(de, 'souris', '⇧ drag', () =>
      sansChanger(
        async () => {
          const b = await boite(GRILLE);
          await tirer([b.x + 4, b.y + 4], [b.x + b.l - 4, b.y + b.h - 4], { maj: true });
        },
        async () => expect(await compter('[data-zone=grille] .cadre')).toBeGreaterThan(1),
      ),
    );

    await venir(de, GRILLE, 'clavier');
    await geste(de, 'clavier', '← →', async () => {
      await tenir(k, r);
      await sansChanger(
        () => g.touche('ArrowRight'),
        async () => expect((await tenu())?.pas).toBe(k + 1),
      );
    });
    if (chante)
      await geste(de, 'clavier', '↑ ↓', async () => {
        await tenir(k, r);
        const avant = await valeur(piste, 'pas.note', k);
        await change(
          () => g.touche('ArrowUp'),
          async () => expect(await valeur(piste, 'pas.note', k)).toBeGreaterThan(avant),
        );
      });
    await geste(de, 'clavier', 'Enter', async () => {
      await tenir(libre, rl);
      await change(
        () => g.touche('Enter'),
        async () => expect(await actif(libre)).toBe(true),
      );
      await tenir(k, r);
      await change(
        () => g.touche('Enter'),
        async () => expect(await actif(k)).toBe(false),
      );
    });
    await geste(de, 'clavier', '⇧ ← →', async () => {
      await tenir(k, r);
      const avant = await valeur(piste, 'pas.duree', k);
      await change(
        () => g.touche('ArrowRight', { maj: true }),
        async () => expect(await valeur(piste, 'pas.duree', k)).toBe(avant + 1),
      );
    });
    // Sur un motif d'une seule note, que rien ne gêne.
    await faire(
      `atelier.faire({ op: 'vider_motif', tranche: ${piste} }); atelier.regler({ tranche: ${piste}, rang: 4, id: 'pas.actif' }, 1);`,
    );
    const [rangee] = await lire<number[]>(
      `[[...document.querySelectorAll('[data-zone=grille] .pads > .colonne:nth-child(5) .pad')].findIndex((p) => p.classList.contains('allume'))]`,
    );
    await prendreLaGrille();
    await tenir(4, rangee ?? 0);
    await geste(de, 'clavier', '⌥ ← →', () =>
      change(
        () => g.touche('ArrowRight', { option: true }),
        async () => expect([await actif(4), await actif(5)]).toEqual([false, true]),
      ),
    );
    // Un arpège peut n'avoir que huit pas : on colle avant sa fin.
    await copierEtRedire(de, 4, 6, rangee ?? 0, actif);
  });

  it('la voie de la force', async () => {
    await ouvrir(`lieux.choisirPiste(${MELODIE});`, GRAND);
    // La deuxième note des planches, au quatrième pas.
    const PAS = 3;
    const velocite = (): Promise<number> => valeur(MELODIE, 'pas.velocite', PAS);
    await venir('voie', '[data-zone=grille] .voie');
    const b = await boite('[data-zone=grille] .voie');
    const [x] = await g.milieu(pad(0, PAS));
    await geste('voie', 'souris', 'drag', () =>
      change(
        () => tirer([x, b.y + b.h * 0.6], [x, b.y + b.h - 6]),
        async () => expect(await velocite()).toBeLessThan(40),
      ),
    );
    await faire(`atelier.regler({ tranche: ${MELODIE}, rang: ${PAS}, id: 'pas.velocite' }, 30)`);
    await geste('voie', 'souris', '⌥ drag', () =>
      change(
        () => tirer([x, b.y + b.h - 6], [x + 4, b.y + b.h - 6], { option: true }),
        async () => expect(await velocite()).toBe(100),
      ),
    );
  });

  // --- Les pistes

  const places = (): Promise<number[]> => lire(`${A}.places`);
  const choisir = (tranche: number, ou = '[data-zone=pistes]'): string => `${ou} [data-tranche="${tranche}"] .choisir`;
  /** Les touches d'une place : la voisine, puis la mener. */
  async function auxFleches(de: 'piste' | 'tranche', ou: string): Promise<void> {
    await venir(de, choisir(1, ou), 'clavier');
    await geste(de, 'clavier', '← →', () =>
      sansChanger(
        () => g.touche('ArrowRight'),
        async () => expect(await lire(`${A}.piste`)).toBe(2),
      ),
    );
    await venir(de, choisir(1, ou), 'clavier');
    await geste(de, 'clavier', '⌥ ← →', async () => {
      const avant = await places();
      await change(
        () => g.touche('ArrowRight', { option: true }),
        async () => expect((await places()).indexOf(1)).toBe(avant.indexOf(1) + 1),
      );
    });
  }
  it.each([
    ['en places', PORTABLE],
    ['en tranches', MOYEN],
  ] as const)('une piste, la bande %s', async (_, taille) => {
    await ouvrir('', taille);
    await venir('piste', choisir(1));
    await geste('piste', 'souris', 'right-click', async () => {
      await sansChanger(
        () => clicDroit(choisir(1)),
        async () => expect(await existe('[data-menu-de-piste="1"]')).toBe(true),
      );
      await echap();
    });
    await geste('piste', 'souris', 'drag', async () => {
      const avant = await places();
      const [x, y] = await g.milieu(choisir(1));
      const [vers] = await g.milieu(choisir(2));
      await change(
        () => tirer([x, y], [vers + 20, y]),
        async () => expect((await places()).indexOf(1)).toBe(avant.indexOf(1) + 1),
      );
    });
    await auxFleches('piste', '[data-zone=pistes]');
    await venir('piste', choisir(1), 'clavier');
    await geste('piste', 'clavier', '⇧F10', async () => {
      await sansChanger(
        () => g.touche('F10', { maj: true }),
        async () => expect(await existe('[data-menu-de-piste="1"]')).toBe(true),
      );
      await echap();
    });
  });
  it('une tranche du mixage', async () => {
    await ouvrir(`${EXPERT} modes.ouvrirTiroir('mixage');`);
    await auxFleches('tranche', '[data-tiroir=mixage]');
  });

  // --- Ce qui se règle

  const combien = async (selecteur: string): Promise<number> => Number(await attribut(selecteur, 'aria-valuenow'));
  /** Tire vers le haut ; vers le bas s'il est déjà au bout. */
  async function pousser(selecteur: string, touches = {}, de = 24): Promise<void> {
    const avant = await combien(selecteur);
    const [x, y] = await g.milieu(selecteur);
    await tirer([x, y], [x, y - de], touches);
    if ((await combien(selecteur)) === avant) await tirer([x, y], [x, y + de], touches);
  }
  const annulerJusqua = async (avant: string): Promise<void> => {
    for (let i = 0; i < 8 && (await projet()) !== avant; i++) await annuler();
    expect(await projet()).toBe(avant);
  };
  const DEFAUT = async (selecteur: string, id: IdReglage): Promise<void> =>
    expect(await combien(selecteur)).toBeCloseTo(reglage(id).defaut, 3);

  /** Tous les gestes d'un réglage qui se tape, sur cet élément. */
  async function regler(de: 'reglage' | 'macro', selecteur: string, id: IdReglage): Promise<void> {
    const depart = await projet();
    const avant = await combien(selecteur);
    await venir(de, selecteur);
    let large = 0;
    await geste(de, 'souris', 'drag', async () => {
      await pousser(selecteur);
      large = Math.abs((await combien(selecteur)) - avant);
      expect(large).toBeGreaterThan(0);
      await annulerJusqua(depart);
    });
    await geste(de, 'souris', '⇧ drag', async () => {
      await pousser(selecteur, { maj: true });
      const fin = Math.abs((await combien(selecteur)) - avant);
      expect(fin).toBeLessThan(large / 2);
      await annulerJusqua(depart);
    });
    await geste(de, 'souris', 'double-click', async () => {
      await cliquer(selecteur, {}, 2);
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
      expect(await projet()).toBe(depart);
    });
    await geste(de, 'souris', '⌥ click', async () => {
      await pousser(selecteur);
      await cliquer(selecteur, { option: true });
      await DEFAUT(selecteur, id);
      await annulerJusqua(depart);
    });
    if (de === 'reglage')
      await geste(de, 'souris', 'click, then scroll', async () => {
        const [x, y] = await g.milieu(selecteur);
        await lire('void document.activeElement?.blur?.()');
        await g.rouler(x, y, 60);
        await image();
        // Sans l'avoir pris, on défile seulement.
        expect(await combien(selecteur)).toBe(avant);
        await g.cliquer(x, y);
        await g.rouler(x, y, 60);
        await image();
        if ((await combien(selecteur)) === avant) await g.rouler(x, y, -120);
        await image();
        expect(await combien(selecteur)).not.toBe(avant);
        await annulerJusqua(depart);
      });
    await venir(de, selecteur, 'clavier');
    await geste(de, 'clavier', 'arrows', async () => {
      await g.touche('ArrowUp');
      if ((await combien(selecteur)) === avant) await g.touche('ArrowDown');
      await image();
      large = Math.abs((await combien(selecteur)) - avant);
      expect(large).toBeGreaterThan(0);
      await annulerJusqua(depart);
    });
    await geste(de, 'clavier', '⇧ arrows', async () => {
      await g.touche('ArrowUp', { maj: true });
      if ((await combien(selecteur)) === avant) await g.touche('ArrowDown', { maj: true });
      await image();
      const fin = Math.abs((await combien(selecteur)) - avant);
      expect(fin).toBeGreaterThan(0);
      // Un réglage par crans n'a pas plus fin qu'un cran.
      if (reglage(id).genre === 'continu') expect(fin).toBeLessThan(large);
      await annulerJusqua(depart);
    });
    await geste(de, 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await image();
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
    });
    await geste(de, 'clavier', 'Delete', async () => {
      await g.touche('Shift');
      await lire(`void ${q(selecteur)}.focus()`);
      await g.touche('ArrowDown');
      await g.touche('ArrowDown');
      await g.touche('Delete');
      await image();
      await DEFAUT(selecteur, id);
      await annulerJusqua(depart);
    });
  }

  it('un réglage : la barre, le panneau du son, la bande', async () => {
    await ouvrir(`lieux.choisirPiste(${MELODIE});`);
    await regler('reglage', 'header .tempo [role=slider]', 'morceau.tempo');
    await regler('reglage', '[data-zone=son] [data-reglage="motif.humain"] [role=slider]', 'motif.humain');
    await regler('reglage', '[data-place="2"] [data-reglage="tranche.volume"] [role=slider]', 'tranche.volume');
  });
  it('un réglage : une tranche du mixage, le son en grand', async () => {
    await ouvrir(`${EXPERT} modes.ouvrirTiroir('mixage');`);
    const tranche = '[data-tiroir=mixage] [data-tranche="1"]';
    await regler('reglage', `${tranche} [data-reglage="tranche.volume"] [role=slider]`, 'tranche.volume');
    await regler('reglage', `${tranche} [data-reglage="tranche.envoi_echo"] [role=slider]`, 'tranche.envoi_echo');
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`);
    await regler('reglage', '[data-tiroir=son] [data-reglage="filtre1.coupure"] [role=slider]', 'filtre1.coupure');
  });
  it('une macro, dans le panneau et dans le son en grand', async () => {
    for (const [etat, selecteur] of [
      [`${EXPERT} lieux.choisirPiste(${MELODIE});`, '[data-zone=son] [data-macro="1"] [role=slider]'],
      [
        `${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`,
        '[data-tiroir=son] [data-reglage="macro.valeur"][data-rang="1"] [role=slider]',
      ],
    ] as const) {
      await ouvrir(etat);
      await regler('macro', selecteur, 'macro.valeur');
      await venir('macro', selecteur);
      await geste('macro', 'souris', 'right-click', () =>
        sansChanger(
          () => clicDroit(selecteur),
          async () => expect(await existe('[data-volet-des-macros]')).toBe(true),
        ),
      );
    }
  });
  it('un choix', async () => {
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`);
    const ids = await lire<IdReglage[]>(
      `[...document.querySelectorAll('[data-tiroir=son] .reglage[data-reglage]')].map((e) => e.dataset.reglage)`,
    );
    const id = ids.find((x) => reglage(x).genre === 'choix');
    if (id === undefined) throw new Error('aucun choix sur la page');
    const selecteur = `[data-tiroir=son] [data-reglage="${id}"] [role=slider]`;
    const depart = await projet();
    const avant = await combien(selecteur);
    const bouge = async (jouer: () => Promise<unknown>): Promise<void> => {
      await jouer();
      await image();
      expect(await combien(selecteur)).not.toBe(avant);
      await annulerJusqua(depart);
    };
    const liste = async (jouer: () => Promise<unknown>): Promise<void> => {
      await jouer();
      await image();
      expect(await compter('[role=listbox] [role=option]')).toBeGreaterThan(1);
      await echap();
    };
    const auDefaut = async (jouer: () => Promise<unknown>): Promise<void> => {
      await jouer();
      await image();
      await DEFAUT(selecteur, id);
      await annulerJusqua(depart);
    };
    await venir('choix', selecteur);
    await geste('choix', 'souris', 'drag', () => bouge(() => pousser(selecteur, {}, 60)));
    await geste('choix', 'souris', 'double-click', () => liste(() => cliquer(selecteur, {}, 2)));
    await geste('choix', 'souris', '⌥ click', () =>
      auDefaut(async () => {
        await pousser(selecteur, {}, 60);
        await cliquer(selecteur, { option: true });
      }),
    );
    await venir('choix', selecteur, 'clavier');
    await geste('choix', 'clavier', 'arrows', () =>
      bouge(async () => {
        await g.touche('ArrowUp');
        if ((await combien(selecteur)) === avant) await g.touche('ArrowDown');
      }),
    );
    await geste('choix', 'clavier', 'Enter', () => liste(() => g.touche('Enter')));
    await venir('choix', selecteur, 'clavier');
    await geste('choix', 'clavier', 'Delete', () =>
      auDefaut(async () => {
        await g.touche('ArrowUp');
        await g.touche('Delete');
      }),
    );
  });
  it('une bascule', async () => {
    // La page qui en montre une.
    const BASCULE = '[data-tiroir=son] [data-reglage] [role=switch]';
    for (const page of ['essentiel', 'source', 'filtres', 'mouvement', 'effets']) {
      await ouvrir(
        `${EXPERT} lieux.choisirPiste(${MELODIE}); atelier.noterEcran('sculpter.page', ${s(page)}); modes.ouvrirTiroir('son');`,
      );
      if (await existe(BASCULE)) break;
    }
    const mise = (): Promise<string | null> => attribut(BASCULE, 'aria-checked');
    const depart = await projet();
    const avant = await mise();
    await venir('bascule', BASCULE);
    await geste('bascule', 'souris', 'double-click', async () => {
      await cliquer(BASCULE, {}, 2);
      expect(await mise()).not.toBe(avant);
    });
    const id = await lire<IdReglage>(`${q(BASCULE)}.closest('[data-reglage]').dataset.reglage`);
    const defaut = String(reglage(id).defaut >= 0.5);
    await geste('bascule', 'souris', '⌥ click', async () => {
      if ((await mise()) === defaut) await cliquer(BASCULE, {}, 2);
      expect(await mise()).not.toBe(defaut);
      await cliquer(BASCULE, { option: true });
      expect(await mise()).toBe(defaut);
      await annulerJusqua(depart);
    });
    await venir('bascule', BASCULE, 'clavier');
    await geste('bascule', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await image();
      expect(await mise()).not.toBe(avant);
    });
    await geste('bascule', 'clavier', 'Delete', async () => {
      if ((await mise()) === defaut) await g.touche('Enter');
      await image();
      expect(await mise()).not.toBe(defaut);
      await g.touche('Delete');
      await image();
      expect(await mise()).toBe(defaut);
    });
  });
  it('un réglage verrouillé, et celui qui ne l’est pas encore', async () => {
    const verrous = (pas: number): Promise<Record<string, number>> =>
      lire(`${A}.projet.pistes[${MELODIE}].pas[${pas}].verrous`);
    const COUPURE = 'filtre1.coupure';
    await ouvrir(
      `${EXPERT} lieux.choisirPiste(${MELODIE});
       atelier.faire({ op: 'verrouiller', tranche: ${MELODIE}, pas: 0, cible: '${COUPURE}', valeur: 900 });
       lieux.tenir({ pas: 0, rangee: 3 });`,
    );
    const selecteur = `[data-zone=son] [data-verrou="${COUPURE}"] [role=slider]`;
    await venir('verrou', selecteur);
    await geste('verrou', 'souris', 'drag', () =>
      change(
        () => pousser(selecteur),
        async () => expect((await verrous(0))[COUPURE]).not.toBe(900),
      ),
    );
    await geste('verrou', 'souris', 'double-click', async () => {
      await cliquer(selecteur, {}, 2);
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
    });
    await geste('verrou', 'souris', '⌥ click', () =>
      change(
        () => cliquer(selecteur, { option: true }),
        async () => expect(await verrous(0)).toEqual({}),
      ),
    );
    await venir('verrou', selecteur, 'clavier');
    await geste('verrou', 'clavier', 'arrows', () =>
      change(
        () => g.touche('ArrowUp'),
        async () => expect((await verrous(0))[COUPURE]).toBeGreaterThan(900),
      ),
    );
    await geste('verrou', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await image();
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
    });
    await venir('verrou', selecteur, 'clavier');
    await geste('verrou', 'clavier', 'Delete', () =>
      change(
        () => g.touche('Delete'),
        async () => expect(await verrous(0)).toEqual({}),
      ),
    );

    // « Tout régler », sur un autre pas : le même réglage, libre.
    await faire('lieux.tenir({ pas: 3, rangee: 5 });');
    await cliquer('[data-zone=son] [data-tout-regler] button');
    const libre = '[data-detail] .verrou.libre [role=slider]';
    expect(await existe(libre)).toBe(true);
    const pose = async (): Promise<void> => expect(Object.keys(await verrous(3))).toHaveLength(1);
    await venir('verrou-libre', libre);
    await geste('verrou-libre', 'souris', 'drag', () => change(() => pousser(libre), pose));
    await venir('verrou-libre', libre, 'clavier');
    await geste('verrou-libre', 'clavier', 'arrows', () => change(() => g.touche('ArrowUp'), pose));
  });

  // --- Le live

  it('une scène, une case, un effet à tenir, un effet dosé', async () => {
    await ouvrir(`${EXPERT} modes.aller('live');`);
    const scene = '[data-scene="1"] > .lancer';
    const N = JOUER.scenes.actions;
    await venir('scene', scene);
    await geste('scene', 'souris', 'right-click', async () => {
      await clicDroit(scene);
      const options = await lire<string[]>(
        `[...document.querySelectorAll('[role=listbox] [role=option]')].map((o) => o.textContent.trim())`,
      );
      expect(options).toEqual([N.nommer, N.doubler, N.avancer, N.reculer, N.retirer]);
      await echap();
    });
    const joue = (scene_: number, colonne: number): Promise<string | null> =>
      attribut(`[data-case="${scene_}-${colonne}"]`, 'aria-pressed');
    await venir('case', '[data-case="1-1"]');
    const bascule = async (jouer: () => Promise<unknown>): Promise<void> => {
      const avant = await joue(1, 1);
      await change(jouer, async () => expect(await joue(1, 1)).not.toBe(avant));
    };
    await geste('case', 'souris', 'click', () => bascule(() => cliquer('[data-case="1-1"]')));
    await venir('case', '[data-case="1-1"]', 'clavier');
    await geste('case', 'clavier', 'Enter', () => bascule(() => g.touche('Enter')));
    await geste('case', 'clavier', 'arrows', async () => {
      await g.touche('ArrowRight');
      await g.touche('ArrowDown');
      expect(await lire(`document.activeElement.dataset.case`)).toBe('2-2');
    });

    const pad_ = '[data-live] button[data-effet="roulement"]';
    const tenu_ = async (oui: boolean): Promise<void> => {
      await image();
      expect(await attribut(pad_, 'aria-pressed')).toBe(String(oui));
    };
    await venir('tenir', pad_);
    await geste('tenir', 'souris', 'hold', async () => {
      const [x, y] = await g.milieu(pad_);
      const bouton = { x, y, button: 'left', clickCount: 1 };
      await g.commande('Input.dispatchMouseEvent', { type: 'mousePressed', ...bouton, buttons: 1 });
      await tenu_(true);
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseReleased', ...bouton });
      await tenu_(false);
    });
    await venir('tenir', pad_, 'clavier');
    await geste('tenir', 'clavier', 'hold Enter', async () => {
      const entree = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
      await g.commande('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...entree });
      await tenu_(true);
      await g.commande('Input.dispatchKeyEvent', { type: 'keyUp', ...entree });
      await tenu_(false);
    });

    const dose = '[data-live] [data-effet="echo"] [role=slider]';
    await venir('dose', dose);
    await geste('dose', 'souris', 'drag', async () => {
      await pousser(dose);
      expect(await combien(dose)).toBeGreaterThan(0);
    });
    await venir('dose', dose, 'clavier');
    await geste('dose', 'clavier', 'Delete', async () => {
      await g.touche('Delete');
      await image();
      expect(await combien(dose)).toBe(0);
    });
    await geste('dose', 'clavier', 'arrows', async () => {
      await g.touche('ArrowUp');
      await image();
      expect(await combien(dose)).toBe(5);
    });
    await geste('dose', 'clavier', '⇧ arrows', async () => {
      await g.touche('ArrowUp', { maj: true });
      await image();
      expect(await combien(dose)).toBe(6);
    });
  });

  // --- Les accords

  /** Combien de notes l'interface a fait sonner. */
  const notes = (): Promise<{ note: number; velocite: number }[]> =>
    lire(`${E}.pont.envoyes.filter((m) => m.type === 'note' && m.velocite > 0)`);
  /** Ce geste s'entend. */
  async function sEntend(jouer: () => Promise<unknown>): Promise<void> {
    const avant = (await notes()).length;
    await jouer();
    for (let i = 0; i < 40 && (await notes()).length === avant; i++) await new Promise((ok) => setTimeout(ok, 25));
    expect((await notes()).length).toBeGreaterThan(avant);
  }

  it('les accords : la progression, la palette, la couleur, un de plus', async () => {
    await ouvrir(`${EXPERT} modes.ouvrirTiroir('accords');`);
    const accord = (rang: number): string => `[data-tiroir=accords] [data-accord="${rang}"]`;
    const choisi = (): Promise<number> => lire(`${E}.lieux.accord`);
    const progression = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('[data-tiroir=accords] [data-accord] .nom')].map((e) => e.textContent)`);
    const duree = (rang: number): Promise<number> => valeur(255, 'accord.duree', rang);
    const depart = await progression();
    expect(depart).toHaveLength(3);

    await venir('accord', accord(1));
    await geste('accord', 'souris', 'click', () =>
      sansChanger(
        () => sEntend(() => cliquer(accord(1))),
        async () => expect(await choisi()).toBe(1),
      ),
    );
    await geste('accord', 'souris', 'drag', async () => {
      const [x, y] = await g.milieu(accord(0));
      const [fin] = await g.milieu(accord(2));
      await change(
        () => tirer([x, y], [fin + 10, y]),
        async () => expect(await progression()).toEqual([depart[1], depart[2], depart[0]]),
      );
    });
    await geste('accord', 'souris', 'drag its right edge', async () => {
      const b = await boite(accord(1));
      const avant = await duree(1);
      await change(
        () => tirer([b.x + b.l - 4, b.y + b.h / 2], [b.x + b.l + 44, b.y + b.h / 2]),
        async () => expect(await duree(1)).toBeGreaterThan(avant),
      );
    });
    const reprendre = async (): Promise<void> => {
      await faire('lieux.choisirAccord(1);');
      await venir('accord', accord(1), 'clavier');
    };
    await reprendre();
    await geste('accord', 'clavier', '← →', () =>
      sansChanger(
        () => g.touche('ArrowRight'),
        async () => expect(await choisi()).toBe(2),
      ),
    );
    await reprendre();
    await geste('accord', 'clavier', '⌥ ← →', () =>
      change(
        () => g.touche('ArrowRight', { option: true }),
        async () => expect(await progression()).toEqual([depart[0], depart[2], depart[1]]),
      ),
    );
    await reprendre();
    await geste('accord', 'clavier', '⇧ ← →', async () => {
      const avant = await duree(1);
      await change(
        () => g.touche('ArrowRight', { maj: true }),
        async () => expect(await duree(1)).toBe(avant + 1),
      );
    });
    await reprendre();
    await geste('accord', 'clavier', 'Delete', () =>
      change(
        () => g.touche('Delete'),
        async () => expect(await progression()).toEqual([depart[0], depart[2]]),
      ),
    );
    await faire('lieux.choisirAccord(1);');

    const ajouter = '[data-tiroir=accords] .progression > button';
    await venir('accord-a-ajouter', ajouter);
    await geste('accord-a-ajouter', 'souris', '⌥ click', () =>
      sansChanger(
        () => sEntend(() => cliquer(ajouter, { option: true })),
        async () => expect(await progression()).toEqual(depart),
      ),
    );
    await geste('accord-a-ajouter', 'souris', 'click', () =>
      change(
        () => sEntend(() => cliquer(ajouter)),
        async () => expect((await progression()).slice(0, 3)).toEqual(depart),
      ),
    );

    // Une tuile de la palette, une note de la couleur, puis « Autre accord ».
    const aPoser = async (selecteur: string): Promise<void> => {
      await faire('lieux.choisirAccord(1);');
      await venir('accord-a-poser', selecteur);
      await geste('accord-a-poser', 'souris', '⌥ click', () =>
        sansChanger(
          () => sEntend(() => cliquer(selecteur, { option: true })),
          () => Promise.resolve(),
        ),
      );
      await geste('accord-a-poser', 'souris', 'click', () =>
        change(
          () => sEntend(() => cliquer(selecteur)),
          () => Promise.resolve(),
        ),
      );
    };
    await aPoser('[data-tiroir=accords] .palette .rangee button[aria-pressed="false"][aria-label]');
    await aPoser('[data-tiroir=accords] .couleur [role=radiogroup]:first-of-type [role=radio][aria-checked="false"]');
    await cliquer('[data-tiroir=accords] .palette .autre');
    await aPoser('[data-tiroir=accords] .palette .tous button[aria-pressed="false"][aria-label]');
  });

  // --- Le son en grand

  const filsDe = (): Promise<string[]> =>
    lire(`${A}.projet.pistes[${MELODIE}].son.fils.flatMap((f) => (f === null ? [] : [f.source + ' ' + f.cible]))`);

  it('une source à lier, un fil', async () => {
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`);
    const source = '[data-tiroir=son] .rangee button[data-source]';
    const cible = '[data-tiroir=son] [data-reglage="filtre1.reso"][data-cible] [role=slider]';
    const nom = await attribut(source, 'data-source');
    const lie = async (): Promise<void> => expect(await filsDe()).toContain(`${nom} filtre1.reso`);
    expect(await filsDe()).not.toContain(`${nom} filtre1.reso`);
    await venir('source', source);
    await geste('source', 'souris', 'drag onto a setting', () =>
      change(async () => tirer(await g.milieu(source), await g.milieu(cible)), lie),
    );
    await geste('source', 'souris', 'click, then click a setting', () =>
      change(async () => {
        await cliquer(source);
        await cliquer(cible);
      }, lie),
    );
    await venir('source', source, 'clavier');
    await geste('source', 'clavier', 'Enter, then Enter on a setting', () =>
      change(async () => {
        await g.touche('Enter');
        await image();
        await lire(`void ${q(cible)}.focus()`);
        await g.touche('Enter');
      }, lie),
    );

    // Le premier de la liste : les derniers passent sous « Link », qui reste au bord.
    const dose = '.puce[data-fil="0"] .dose';
    const combienDeFils = (await filsDe()).length;
    const quantite = (): Promise<number> => valeur(MELODIE, 'fil.quantite', 0);
    const dosee = await quantite();
    const retire = async (): Promise<void> => expect((await filsDe()).length).toBe(combienDeFils - 1);
    await venir('fil', dose);
    let large = 0;
    await geste('fil', 'souris', 'drag', () =>
      change(
        () => pousser(dose),
        async () => {
          large = Math.abs((await quantite()) - dosee);
          expect(large).toBeGreaterThan(0);
        },
      ),
    );
    await geste('fil', 'souris', '⇧ drag', () =>
      change(
        () => pousser(dose, { maj: true }),
        async () => expect(Math.abs((await quantite()) - dosee)).toBeLessThan(large / 2),
      ),
    );
    await geste('fil', 'souris', 'double-click', async () => {
      await cliquer(dose, {}, 2);
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
    });
    await geste('fil', 'souris', '⌥ click', () => change(() => cliquer(dose, { option: true }), retire));
    await venir('fil', dose, 'clavier');
    await geste('fil', 'clavier', 'arrows', () =>
      change(
        () => g.touche('ArrowUp'),
        async () => expect(await quantite()).toBeGreaterThan(dosee),
      ),
    );
    await geste('fil', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await image();
      expect(await lire(`document.activeElement.tagName`)).toBe('INPUT');
      await echap();
    });
    await venir('fil', dose, 'clavier');
    await geste('fil', 'clavier', 'Delete', () => change(() => g.touche('Delete'), retire));
  });

  it('une poignée sur une courbe', async () => {
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`);
    const poignee = `[data-tiroir=son] [role=slider][aria-label=${s(TEXTES_COMPOSANTS.enveloppe.attaque)}]`;
    const attaque = (): Promise<number> => valeur(MELODIE, 'env_ampli.attaque');
    const avant = await attaque();
    const [x, y] = await g.milieu(poignee);
    let large = 0;
    await venir('poignee', poignee);
    await geste('poignee', 'souris', 'drag', () =>
      change(
        () => tirer([x, y], [x + 20, y]),
        async () => {
          large = Math.abs((await attaque()) - avant);
          expect(large).toBeGreaterThan(0);
        },
      ),
    );
    await geste('poignee', 'souris', '⇧ drag', () =>
      change(
        () => tirer([x, y], [x + 20, y], { maj: true }),
        async () => expect(Math.abs((await attaque()) - avant)).toBeLessThan(large / 2),
      ),
    );
    await faire(`atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'env_ampli.attaque' }, 300);`);
    const defaut = async (): Promise<void> => expect(await attaque()).toBe(reglage('env_ampli.attaque').defaut);
    await geste('poignee', 'souris', '⌥ click', () => change(() => cliquer(poignee, { option: true }), defaut));
    await venir('poignee', poignee, 'clavier');
    await geste('poignee', 'clavier', 'arrows', () =>
      change(
        () => g.touche('ArrowRight'),
        async () => {
          large = (await attaque()) - 300;
          expect(large).toBeGreaterThan(0);
        },
      ),
    );
    await geste('poignee', 'clavier', '⇧ arrows', () =>
      change(
        () => g.touche('ArrowRight', { maj: true }),
        async () => expect((await attaque()) - 300).toBeLessThan(large / 2),
      ),
    );
    await geste('poignee', 'clavier', 'Delete', () => change(() => g.touche('Delete'), defaut));
  });

  it('le petit clavier', async () => {
    await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); modes.ouvrirTiroir('son');`);
    const clavier = '[data-tiroir=son] [data-premiere]';
    const b = await boite(clavier);
    await venir('clavier', clavier);
    await geste('clavier', 'souris', 'click', async () => {
      const x = b.x + 8;
      await g.cliquer(x, b.y + b.h * 0.72);
      await g.cliquer(x, b.y + b.h - 3);
      await image();
      const [doux, fort] = (await notes()).slice(-2);
      expect(fort?.note).toBe(doux?.note);
      expect(fort?.velocite).toBeGreaterThan(doux?.velocite ?? 127);
    });
    await geste('clavier', 'souris', 'drag', async () => {
      const avant = (await notes()).length;
      await tirer([b.x + 8, b.y + b.h - 6], [b.x + b.l * 0.6, b.y + b.h - 6]);
      const jouees = (await notes()).slice(avant).map((n) => n.note);
      expect(new Set(jouees).size).toBeGreaterThan(2);
    });
    await venir('clavier', clavier, 'clavier');
    await geste('clavier', 'clavier', 'arrows', async () => {
      const avant = await combien(clavier);
      await g.touche('ArrowRight');
      await image();
      expect(await combien(clavier)).toBe(avant + 1);
    });
    await geste('clavier', 'clavier', 'Enter', async () => {
      await sEntend(() => g.touche('Enter'));
      expect((await notes()).at(-1)?.note).toBe(await combien(clavier));
    });
  });

  it('la forme d’un LFO : ses points, sa courbe, le crayon ; un fil de la table', async () => {
    await ouvrir('', PORTABLE, 'grille-SculpterMouvement');
    const dessin = '[data-dessin="lfo2"]';
    type Points = [number, number, number][];
    const points = (): Promise<Points> => lire(`${A}.projet.pistes[${MELODIE}].son.dessins.lfo2`);
    const crayon = `.rangee:has(${dessin}) button[aria-label^=${s(`${MODULATION.lfo.dessiner} :`)}]`;
    await cliquer(crayon);
    await venir('forme-au-crayon', dessin);
    const [x, y] = await g.milieu(dessin);
    await geste('forme-au-crayon', 'souris', 'drag', () =>
      change(
        () => tirer([x - 50, y - 20], [x + 30, y + 10]),
        () => Promise.resolve(),
      ),
    );
    await cliquer(crayon);
    // Trois points : une bosse au milieu.
    await faire(
      `atelier.faire({ op: 'dessiner', tranche: ${MELODIE}, lfo: 'lfo2', points: [[0, 0.2, 0], [0.5, 0.8, 0], [1, 0.2, 0]] });`,
    );
    await lire('new Promise((ok) => setTimeout(ok, 60))');
    expect(await compter(`${dessin} [data-point]`)).toBe(3);
    const milieu = `${dessin} [data-point="1"]`;
    await venir('point-de-forme', milieu);
    const [px, py] = await g.milieu(milieu);
    await geste('point-de-forme', 'souris', 'drag', () =>
      change(
        () => tirer([px, py], [px + 20, py + 20]),
        async () => {
          const p = (await points())[1];
          expect([(p?.[0] ?? 0) > 0.5, (p?.[1] ?? 1) < 0.8]).toEqual([true, true]);
        },
      ),
    );
    await geste('point-de-forme', 'souris', '⌥ click', () =>
      change(
        () => cliquer(milieu, { option: true }),
        async () => expect(await points()).toHaveLength(2),
      ),
    );
    const auPoint = (): Promise<void> => venir('point-de-forme', milieu, 'clavier');
    await auPoint();
    await geste('point-de-forme', 'clavier', 'arrows', () =>
      change(
        () => g.touche('ArrowDown'),
        async () => expect((await points())[1]?.[1]).toBeLessThan(0.8),
      ),
    );
    await auPoint();
    await geste('point-de-forme', 'clavier', 'Enter', () =>
      change(
        () => g.touche('Enter'),
        async () => expect(await points()).toHaveLength(4),
      ),
    );
    await auPoint();
    await geste('point-de-forme', 'clavier', 'Page ↑ ↓', () =>
      change(
        () => g.touche('PageUp'),
        async () => expect((await points())[1]?.[2]).toBeGreaterThan(0),
      ),
    );
    await auPoint();
    await geste('point-de-forme', 'clavier', 'Delete', () =>
      change(
        () => g.touche('Delete'),
        async () => expect(await points()).toHaveLength(2),
      ),
    );
    // Entre deux points, sur la courbe ; puis loin d'elle.
    const [ax, ay] = await g.milieu(`${dessin} [data-point="0"]`);
    const sur: Point = [(ax + px) / 2, (ay + py) / 2];
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1, button: 'none' });
    await venir('forme', `${dessin} > svg`);
    await geste('forme', 'souris', 'click', () =>
      change(
        () => g.cliquer(ax + 6, py),
        async () => expect(await points()).toHaveLength(4),
      ),
    );
    await geste('forme', 'souris', 'drag the line', () =>
      change(
        () => tirer(sur, [sur[0], sur[1] - 15]),
        async () => expect((await points())[0]?.[2]).not.toBe(0),
      ),
    );
    await faire(
      `atelier.faire({ op: 'dessiner', tranche: ${MELODIE}, lfo: 'lfo2', points: [[0, 0.2, 0.05], [0.5, 0.8, 0], [1, 0.2, 0]] });`,
    );
    await geste('forme', 'souris', '⌥ click the line', () =>
      change(
        () => g.cliquer(sur[0], sur[1], 1, { option: true }),
        async () => expect((await points())[0]?.[2]).toBe(0),
      ),
    );

    const ligne = 'tr[data-fil="0"] .qui';
    await venir('fil-en-liste', ligne, 'clavier');
    await geste('fil-en-liste', 'clavier', 'Delete', async () => {
      const avant = (await filsDe()).length;
      await change(
        () => g.touche('Delete'),
        async () => expect((await filsDe()).length).toBe(avant - 1),
      );
    });
    await regler('reglage', '[data-reglage="lfo1.montee"] [role=slider]', 'lfo1.montee');
  });

  it('la chaîne d’effets, dans le son en grand et dans le mixage ; l’égaliseur', async () => {
    await ouvrir('', PORTABLE, 'grille-SculpterEffets');
    const sortes = (t: number = MELODIE): Promise<(string | null)[]> =>
      lire(`${A}.projet.pistes[${t}].effets.map((e) => e?.sorte ?? null)`);
    const carte = (rang: number): string => `[data-emplacement="${rang}"] > .fond`;
    const depart = await sortes();
    const libre = depart.indexOf(null);
    expect(libre).toBeGreaterThan(4);
    await venir('effet', carte(4));
    await geste('effet', 'souris', 'click', () =>
      sansChanger(
        () => cliquer(carte(4)),
        async () => {
          expect(await attribut(carte(4), 'aria-pressed')).toBe('true');
          expect(await existe(`.sculpter .page .rangee [data-reglage^="${depart[4]}."]`)).toBe(true);
        },
      ),
    );
    await geste('effet', 'souris', 'drag', () =>
      change(
        async () => tirer(await g.milieu(carte(4)), await g.milieu(carte(0))),
        async () => expect((await sortes())[0]).toBe(depart[4]),
      ),
    );
    await geste('effet', 'souris', 'right-click', () =>
      sansChanger(
        () => clicDroit(carte(4)),
        async () => {
          expect(await compter('[role=listbox] [role=option]')).toBeGreaterThan(3);
          await echap();
        },
      ),
    );
    await venir('effet', carte(0), 'clavier');
    await geste('effet', 'clavier', '← →', () =>
      change(
        () => g.touche('ArrowRight'),
        async () => expect((await sortes()).slice(0, 2)).toEqual([depart[1], depart[0]]),
      ),
    );
    await venir('effet', carte(0), 'clavier');
    await geste('effet', 'clavier', 'Delete', () =>
      change(
        () => g.touche('Delete'),
        async () => expect((await sortes())[0]).toBeNull(),
      ),
    );
    const propose = async (): Promise<void> => {
      await image();
      expect(await compter('[role=listbox] [role=option]')).toBeGreaterThan(20);
      await echap();
    };
    await venir('effet-libre', carte(libre));
    await geste('effet-libre', 'souris', 'click', async () => {
      await cliquer(carte(libre));
      await propose();
    });
    await venir('effet-libre', carte(libre), 'clavier');
    await geste('effet-libre', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await propose();
    });

    // L'égaliseur, sa troisième bande.
    const eq = depart.indexOf('egaliseur');
    await cliquer(carte(eq));
    const bande = '.prise[data-bande="3"] [role=slider]';
    const lue = (quoi: string): Promise<number> => valeur(MELODIE, `egaliseur.bande3_${quoi}`, eq);
    const [f, db] = [await lue('frequence'), await lue('gain')];
    const [x, y] = await g.milieu(bande);
    let large = 0;
    await venir('bande', bande);
    await geste('bande', 'souris', 'drag', () =>
      change(
        () => tirer([x, y], [x - 60, y + (db > 0 ? 20 : -20)]),
        async () => {
          large = Math.abs((await lue('gain')) - db);
          expect([(await lue('frequence')) < f, large > 0]).toEqual([true, true]);
        },
      ),
    );
    await geste('bande', 'souris', '⇧ drag', () =>
      change(
        () => tirer([x, y], [x - 60, y + (db > 0 ? 20 : -20)], { maj: true }),
        async () => expect(Math.abs((await lue('gain')) - db)).toBeLessThan(large / 2),
      ),
    );
    await geste('bande', 'souris', 'scroll', async () => {
      const avant = await lue('largeur');
      await change(
        () => g.rouler(x, y, -120),
        async () => expect(await lue('largeur')).not.toBe(avant),
      );
    });
    const defaut = async (): Promise<void> => {
      expect(await lue('frequence')).toBeCloseTo(reglage('egaliseur.bande3_frequence').defaut, 3);
      expect(await lue('gain')).toBeCloseTo(reglage('egaliseur.bande3_gain').defaut, 3);
    };
    await geste('bande', 'souris', '⌥ click', () => change(() => cliquer(bande, { option: true }), defaut));
    await venir('bande', bande, 'clavier');
    await geste('bande', 'clavier', '← →', () =>
      change(
        () => g.touche('ArrowRight'),
        async () => expect([(await lue('frequence')) > f, await lue('gain')]).toEqual([true, db]),
      ),
    );
    await geste('bande', 'clavier', '↑ ↓', () =>
      change(
        () => g.touche('ArrowDown'),
        async () => expect([await lue('frequence'), (await lue('gain')) < db]).toEqual([f, true]),
      ),
    );
    await geste('bande', 'clavier', 'Delete', () => change(() => g.touche('Delete'), defaut));

    // La même chaîne, en liste, dans une tranche du mixage.
    await ouvrir(
      `${EXPERT} for (const [emplacement, sorte] of ['saturation', 'chorus'].entries()) atelier.faire({ op: 'poser_effet', tranche: 1, emplacement, effet: { sorte, reglages: {} } });
       modes.ouvrirTiroir('mixage');`,
    );
    const ligne = '[data-tranche="1"] .chaine button.effet[data-rang="0"]';
    await venir('effet-en-liste', ligne);
    await geste('effet-en-liste', 'souris', 'click', async () => {
      await cliquer(ligne);
      expect(await compter('[role=listbox] [role=option]')).toBeGreaterThan(2);
      await echap();
    });
    await venir('effet-en-liste', ligne, 'clavier');
    await geste('effet-en-liste', 'clavier', '⌥ ↑ ↓', () =>
      change(
        () => g.touche('ArrowDown', { option: true }),
        async () => expect((await sortes(1)).slice(0, 2)).toEqual(['chorus', 'saturation']),
      ),
    );
    await venir('effet-en-liste', ligne, 'clavier');
    await geste('effet-en-liste', 'clavier', 'Delete', () =>
      change(
        () => g.touche('Delete'),
        async () => expect((await sortes(1)).slice(0, 2)).toEqual([null, 'chorus']),
      ),
    );
  });

  // --- Les feuilles

  const fermee = (): Promise<void> => attendre('la feuille fermée', `${q('[data-feuille]')} === null`);
  const entendu = (): Promise<void> => attendre('un son à l’essai', `${A}.essai !== null`);
  const muet = (): Promise<void> => attendre('plus de son à l’essai', `${A}.essai === null`);

  it('les sons : une tuile, une variation, la carte, le point de « Cross », une réglette', async () => {
    const [entendre, prendre] = ['click', 'double-click'] as const;
    for (const [feuille, tuile] of [
      ['sons', '[data-feuille] [data-son="solos/banjo"]'],
      ['sons-complet', '[data-feuille] [data-son="solos/banjo"]'],
      ['sons-complet', '[data-feuille] [data-variation="2"]:not(:disabled)'],
    ] as const) {
      const ouvrirLa = async (): Promise<void> => {
        await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); lieux.ouvrir(${s(feuille)});`);
        await attendre(tuile, `${q(tuile)} !== null`);
        // La liste vient encore se caler sur le son de la piste.
        await new Promise((ok) => setTimeout(ok, 400));
      };
      await ouvrirLa();
      await venir('son', tuile);
      const avant = await projet();
      await geste('son', 'souris', entendre, async () => {
        await cliquer(tuile);
        await entendu();
        expect(await projet()).toBe(avant);
      });
      await ouvrirLa();
      await geste('son', 'souris', prendre, async () => {
        await cliquer(tuile, {}, 2);
        await fermee();
        expect(await projet()).not.toBe(avant);
      });
    }

    const CARTE = '.carte-des-sons';
    const laCarte = async (): Promise<void> => {
      await ouvrir(`${EXPERT} lieux.choisirPiste(${MELODIE}); lieux.ouvrir('sons-complet');`);
      await attendre('les points', `document.querySelectorAll('${CARTE} [data-point]').length > 3`);
      await muet();
    };
    const point = `${CARTE} circle.proche`;
    await laCarte();
    await venir('carte', CARTE);
    await geste('carte', 'souris', 'click a dot', async () => {
      await cliquer(point);
      await entendu();
    });
    await laCarte();
    await geste('carte', 'souris', 'double-click', async () => {
      await cliquer(point, {}, 2);
      await fermee();
    });
    await laCarte();
    await venir('carte', CARTE, 'clavier');
    await geste('carte', 'clavier', 'arrows', async () => {
      for (const t of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) await g.touche(t);
      await entendu();
    });
    await geste('carte', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await fermee();
    });

    const croise = async (): Promise<string | null> => attribut('[data-croiser]', 'aria-label');
    await laCarte();
    await venir('croiser', '[data-croiser]');
    await geste('croiser', 'souris', 'drag', async () => {
      const avant = await croise();
      const b = await boite('[data-croiser]');
      await tirer([b.x + b.l / 2, b.y + b.h / 2], [b.x + b.l * 0.8, b.y + b.h * 0.3]);
      expect(await croise()).not.toBe(avant);
      await entendu();
    });
    await venir('croiser', '[data-croiser]', 'clavier');
    await geste('croiser', 'clavier', 'arrows', async () => {
      const avant = await croise();
      await g.touche('ArrowLeft');
      await image();
      expect(await croise()).not.toBe(avant);
    });
    await geste('croiser', 'clavier', 'Enter', async () => {
      await g.touche('Enter');
      await fermee();
    });

    await laCarte();
    const reglette = '[data-curseur]';
    await venir('curseur', reglette);
    await geste('curseur', 'souris', 'drag', async () => {
      const avant = await combien(reglette);
      const b = await boite(reglette);
      await tirer([b.x + b.l / 2, b.y + b.h / 2], [b.x + b.l * 0.9, b.y + b.h / 2]);
      expect(await combien(reglette)).toBeGreaterThan(avant);
    });
    await venir('curseur', reglette, 'clavier');
    await geste('curseur', 'clavier', 'arrows', async () => {
      const avant = await combien(reglette);
      await g.touche('ArrowLeft');
      await image();
      expect(await combien(reglette)).toBeLessThan(avant);
    });
  });

  it('un morceau de la DS à reprendre, une piste de plus, un choix parmi d’autres', async () => {
    // Une carte avec la démo de la DS ; le morceau ouvert se quitte sans l'enregistrer.
    const fichier = { chemin: '/reprise/demo.sds', nom: 'demo', taille: 1, modifie: 0 };
    await ouvrir(
      `const { pont } = window.compo;
       pont.reponse = 'abandonner';
       pont.ds = { ...pont.ds,
         cartes: () => Promise.resolve([${s({ nom: 'R4', chemin: '/reprise', fichiers: [fichier] })}]),
         importer: () => Promise.resolve({ ok: true, projet: ${s(DEMO)}, sds: new Uint8Array(${s([...DEMO_SDS])}) }),
         apercu: () => new Promise(() => undefined) };
       lieux.ouvrir('importer');`,
    );
    const ligne = '[data-ligne]';
    await attendre('le morceau lu', `${q(ligne)} !== null`);
    await new Promise((ok) => setTimeout(ok, 200));
    await venir('projet', ligne);
    await geste('projet', 'souris', 'double-click', async () => {
      await cliquer(ligne, {}, 2);
      await fermee();
    });
    // Le morceau vient de la DS : son menu a une entrée de plus, qui se dit.
    await cliquer('header .projet');
    const original = await lire<string>(`(() => {
      const o = [...document.querySelectorAll('[role=option]')].find((x) => x.textContent.trim() === ${s(REPRISE.original.nom)});
      o.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));
      return new Promise((ok) => setTimeout(() => ok(${DITE}), 20));
    })()`);
    expect(original).toContain(REPRISE.original.nom);

    const type = '[data-feuille] button[data-sorte="basse"]';
    const laPiste = (): Promise<void> => ouvrir(`${EXPERT} lieux.ouvrir('piste');`);
    const uneDePlus = async (jouer: () => Promise<unknown>): Promise<void> => {
      const avant = (await places()).length;
      await jouer();
      await fermee();
      await attendre('la piste', `${A}.places.length === ${avant + 1}`);
    };
    await laPiste();
    await venir('sorte', type);
    await geste('sorte', 'souris', 'click', () => uneDePlus(() => cliquer(type)));
    await laPiste();
    await venir('sorte', type, 'clavier');
    await geste('sorte', 'clavier', 'arrows', async () => {
      await g.touche('ArrowRight');
      await image();
      expect(await lire(`document.activeElement.dataset.sorte`)).not.toBe('basse');
    });
    await geste('sorte', 'clavier', 'Enter', () => uneDePlus(() => g.touche('Enter')));

    await ouvrir(`${EXPERT}`);
    const force = `[data-piece=pied] [role=radiogroup][aria-label=${s(COMPO_GRILLE.voir)}] [role=radio][tabindex="0"]`;
    await venir('parmi', force, 'clavier');
    await geste('parmi', 'clavier', 'arrows', async () => {
      const avant = await lire(`${q(force)}.textContent.trim()`);
      await g.touche('ArrowRight');
      await image();
      expect(await lire(`${q(force)}.textContent.trim()`)).not.toBe(avant);
    });
  });

  it('toute la table a été jouée', () => {
    const table = (Object.keys(GESTES) as Sorte[]).flatMap((sorte) =>
      (['souris', 'clavier'] as const).flatMap((main) =>
        gestesDe(sorte, main).map(([nom]) => `${sorte}/${main}/${nom}`),
      ),
    );
    expect(table.filter((x) => !JOUES.has(x))).toEqual([]);
  });
});

// --- Ce qu'elle suit, et ce qu'elle coûte -----------------------------------------------------------------------

describe('elle suit la souris et le clavier', () => {
  const mener = async (x: number, y: number): Promise<void> => {
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await image();
  };
  const sur = async (selecteur: string): Promise<string> => {
    await mener(...(await g.milieu(selecteur)));
    return lire<string>(DITE);
  };
  const LIRE = 'header .lecture';

  it('vide quand rien n’est survolé ; le nom change avec l’élément ; ce qui se ferme sous la souris ne reste pas dit', async () => {
    await ouvrir('');
    expect(await lire(DITE)).toBe('');
    // Le fond de la fenêtre, entre deux zones.
    await sur('header .ton');
    expect(await lire(DITE)).not.toBe('');
    await mener(6, 400);
    expect(await lire(DITE)).toBe('');

    // La lecture s'arrête d'ailleurs : la souris n'a pas bougé, le bouton a changé de nom.
    const joue = await sur(LIRE);
    await lire(`void window.compo.atelier.basculerLecture()`);
    await new Promise((ok) => setTimeout(ok, 120));
    await image();
    expect(await lire(`${q(LIRE)}.getAttribute('aria-label')`)).not.toBe(joue);
    expect(await lire(DITE)).toBe(await lire(`${q(LIRE)}.getAttribute('aria-label')`));

    // Une feuille se ferme sous la souris.
    await faire(`lieux.ouvrir('exporter')`);
    const dite = await sur('[data-feuille] [role=radio]');
    expect(dite).not.toBe('');
    await faire('lieux.fermer()');
    await new Promise((ok) => setTimeout(ok, 120));
    await image();
    expect(await lire(DITE)).not.toBe(dite);
  });

  it('le clavier passe devant la souris, qui passe devant lui dès qu’elle bouge ; un geste en cours garde sa ligne', async () => {
    await ouvrir('');
    const piste = await sur('[data-zone=pistes] [data-tranche="1"] .choisir');
    expect(piste).toContain('right-click: menu');
    await g.touche('Tab', { ctrl: true });
    await image();
    const grille = await lire<string>(DITE);
    expect(grille).toMatch(/^Step · arrows: another step/);
    expect(await sur('[data-zone=pistes] [data-tranche="2"] .choisir')).toContain('drag: move the track');
    // La souris s'en va dans le vide : ce qui a le focus se dit de nouveau.
    await mener(6, 400);
    expect(await lire(DITE)).toBe(grille);

    // Un fader qu'on tire au-dessus d'autre chose.
    const fader = '[data-place="2"] [data-reglage="tranche.volume"] [role=slider]';
    const dite = await sur(fader);
    const [x, y] = await g.milieu(fader);
    const bouton = { button: 'left', clickCount: 1 };
    await g.commande('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, ...bouton, buttons: 1 });
    await g.commande('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: x - 200,
      y: y - 300,
      button: 'left',
      buttons: 1,
    });
    await image();
    expect(await lire(DITE)).toBe(dite);
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x - 200, y: y - 300, ...bouton });
  });

  it('une clé de data-aide dit sa ligne ; une clé que personne n’a écrite ne cache pas l’élément', async () => {
    const lignes = { 'grille-idee': 'Idea · hover: listen · click: write' };
    // La lecture d'une ligne n'a pas besoin de la page.
    expect(decrire({ element: {} as Element, sorte: { cle: 'grille-idee' } }, false, lignes)).toEqual({
      nom: 'Idea',
      gestes: [
        ['hover', 'listen'],
        ['click', 'write'],
      ],
    });
    await ouvrir('');
    const avant = await sur(LIRE);
    await mener(6, 400);
    await lire(`void (${q(LIRE)}.dataset.aide = 'personne')`);
    expect(await sur(LIRE)).toBe(avant);
  });

  it('elle ne coûte rien : d’un pad à l’autre rien ne se redessine, et un passage de souris reste loin d’une image', async () => {
    // Deux mesures à la triple croche, toutes les notes sur deux octaves : la grille la plus chargée (compo-grille).
    await ouvrir(
      `lieux.choisirPiste(${MELODIE}); atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'motif.division' }, 4); atelier.noterEcran('compo.notes', 1);`,
      GRAND,
    );
    await sur('[data-zone=grille] .pad');
    expect(await lire(DITE)).toMatch(/^Step · click/);
    // La souris immobile : la ligne n'écrit rien, trente images durant.
    const ecrits = await lire<{ immobile: number; dePadEnPad: number; pads: number }>(`(async () => {
      let n = 0;
      const vu = new MutationObserver((l) => (n += l.length));
      vu.observe(${q(LIGNE)}, { subtree: true, childList: true, characterData: true, attributes: true });
      for (let i = 0; i < 30; i++) await new Promise((ok) => requestAnimationFrame(ok));
      const immobile = n;
      const pads = [...document.querySelectorAll('[data-zone=grille] .pad')];
      for (const p of pads) p.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));
      await new Promise((ok) => requestAnimationFrame(ok));
      return { immobile, dePadEnPad: n - immobile, pads: pads.length };
    })()`);
    expect(ecrits.pads).toBeGreaterThan(1000);
    expect([ecrits.immobile, ecrits.dePadEnPad]).toEqual([0, 0]);

    // Le temps de calcul du fil, en étalons (un calcul toujours le même, compo-grille.test.ts) : pas à l'horloge.
    await g.commande('Performance.enable', { timeDomain: 'threadTicks' });
    const calcul = async (): Promise<number> => {
      const { metrics } = await g.commande<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics');
      return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? NaN) * 1000;
    };
    const mesurer = async (code: string): Promise<number> => {
      const avant = await calcul();
      await lire(`void (() => { ${code} })()`);
      return (await calcul()) - avant;
    };
    const ETALON = `let h = 1; const t = Array.from({ length: 64 }, (_, k) => ({ v: k }));
      for (let k = 0; k < 100000; k++) { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + k) | 0; t[k & 63].v = h; } window.etalon = t;`;
    const PASSAGES = `for (const p of document.querySelectorAll('[data-zone=grille] .pad')) p.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));`;
    let [etalon, passage] = [Infinity, Infinity];
    for (let i = 0; i < 10; i++) {
      etalon = Math.min(etalon, await mesurer(ETALON));
      passage = Math.min(passage, (await mesurer(PASSAGES)) / ecrits.pads);
    }
    // Au relevé : Vitest tait ce que dit un essai qui passe.
    appendFileSync(
      RELEVE,
      `\npasser sur un pad : ${(passage * 1000).toFixed(1)} µs, ${(passage / etalon).toFixed(4)} étalon de ${etalon.toFixed(2)} ms ; ${ecrits.pads} pads\n`,
    );
    // La souris change de pad quelques fois par image, au plus.
    expect(passage / etalon).toBeLessThan(0.05);
  });
});
