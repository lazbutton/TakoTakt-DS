// Le panneau du son allégé (mac/PLAN-SIMPLE.md, S220). Dans la galerie, devant un faux moteur : ce qu'il montre, ce
// qu'Expert lui rend, les huit molettes d'un son qui suit la règle et d'un son qui ne la suit pas, et tout tient aux
// trois largeurs, pas tenu compris. Avec le vrai moteur : chaque « Vary » s'entend et s'annule, « Keep » range le son,
// ‹ › font le tour de la famille. Devant deux faux appareils : la molette du MiniLab suit la même liste que ‹ ›.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPOSER } from '../../src/interface/textes/composer';
import { FUTS_PANNEAU } from '../../src/interface/textes/futs-panneau';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { AIDE, SIMPLE_SON } from '../../src/interface/textes/simple-son';
import { HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT, lesPistes, lireIndex, suitLesHuit, type Projet } from '../../src/modele';
import { minilab } from '../unitaires/duo';
import { ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ouvrirCompoDuo } from './compo-duo';
import { MOTEUR } from './lancer';
import { BATTERIE, BUILD, enTrames, MELODIE, projetFait, regle, s, toutFermer } from './parcours';

const PETITE = [1180, 760] as const;
/** Les trois largeurs du panneau : 316, 348 et 392 ; la plus petite fenêtre, et une grande mais basse. */
const TAILLES = [PETITE, PORTABLE, [1920, 1080], [2560, 1440], [2560, 1080]] as const;

const ZONE = 'section[data-zone="son"]';
const dans = (selecteur: string): string => `${ZONE} ${selecteur}`;
const nomme = (nom: string): string => dans(`[aria-label=${s(nom)}]`);
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const existe = (selecteur: string): string => `${q(selecteur)} !== null`;
const NOM = dans('.identite .nom');
/** Au panneau d'un kit, le nom du kit est à son onglet. */
const DU_KIT = 'section[data-zone="fut"]';
const NOM_DU_SON = `${q(`${NOM}, ${DU_KIT} button.dit .nom`)}?.textContent`;
/** Les macros d'un kit sont à l'onglet « Kit » de son panneau. */
const LES_NOMS = `[...document.querySelectorAll('section:is([data-zone="son"], [data-zone="fut"]) .macros .nom')].map((e) => e.textContent)`;
const AIDE_DE = (cle: keyof typeof AIDE): string => dans(`[data-aide=${s(cle)}]`);
const VARY = AIDE_DE('son-vary');
const KEEP = AIDE_DE('son-keep');
const SUIVANT = AIDE_DE('son-suivant');
const PRECEDENT = AIDE_DE('son-precedent');
const CHOISIR = AIDE_DE('son-nom');
const FEUILLE = `${q('[data-feuille]')}?.dataset.feuille ?? null`;
const VOLET = '[data-volet-des-macros]';
const CHANGER = dans('.changer button');
const DE = nomme(FENETRE.dock.varier);

/** Ce qui se coupe dans la zone, et ce qui passe sous son bord. */
const COUPES = `(() => {
  const zone = ${q(ZONE)};
  const carte = zone.querySelector('.panneau');
  const bord = carte.getBoundingClientRect();
  const large = zone.getBoundingClientRect();
  const nom = (e) => e.getAttribute('aria-label') ?? (e.innerText || e.className.baseVal || e.className);
  const coupes = [];
  if (carte.scrollHeight > carte.clientHeight + 1) coupes.push('le panneau défile de ' + (carte.scrollHeight - carte.clientHeight));
  for (const e of carte.querySelectorAll('*')) {
    const liste = e.closest('.verrous');
    if (liste !== null && liste !== e) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || e.closest('svg') !== null) continue;
    if (r.bottom > bord.bottom + 0.5 || r.top < bord.top - 0.5) coupes.push('hors en hauteur : ' + nom(e));
    if (r.right > large.right + 0.5 || r.left < large.left - 0.5) coupes.push('hors en largeur : ' + nom(e));
  }
  for (const e of carte.querySelectorAll('[role=radio], .gestes button, .valeur')) {
    if (e.scrollWidth > e.clientWidth + 1) coupes.push('mot coupé : ' + nom(e));
  }
  return coupes;
})()`;

/** Le panneau du pas tenu : par son rôle aussi, parce que la rangée « Step » du motif porte le même mot. */
const LE_PAS = `section[data-zone="son"] [role="group"][aria-label=${s(COMPOSER.lePas)}]`;

/** Ce qui est rangé dans « Mes sons », par son nom. */
const NOMS_DES_MIENS = `JSON.parse(localStorage.getItem('mes-sons') ?? '[]').map((m) => JSON.parse(m.fichier).nom)`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(BUILD, `simple-son-${process.pid}`);
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(async () => {
    await g.fermer();
  });
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  const lire = <T>(code: string): Promise<T> => g.executer<T>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)))');
  const quand = (expression: string): Promise<unknown> =>
    lire(`new Promise((ok, non) => {
      let k = 0;
      const voir = () => {
        let v; try { v = (${expression}); } catch { v = false; }
        if (v) ok(true); else if (++k > 800) non(new Error(${s(expression)})); else setTimeout(voir, 10);
      };
      voir();
    })`);
  const cliquer = async (selecteur: string): Promise<void> => {
    expect(await lire(existe(selecteur)), selecteur).toBe(true);
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const clicDroit = async (selecteur: string): Promise<void> => {
    await lire(
      `void ${q(selecteur)}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
    );
    await image();
  };
  async function ouvrir(piste: number, taille: readonly [number, number] = PORTABLE, expert = false): Promise<void> {
    expect(await g.ouvrir('compo-Son', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    await lire(`void window.compo.modes.mettreExpert(${expert})`);
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    await image();
  }
  const toutLeProjet = (): Promise<unknown> => lire('window.compo.atelier.projet');
  const annuler = async (): Promise<void> => {
    await lire('void window.compo.atelier.annuler()');
    await image();
  };
  /** Les noms de « Mes sons » : chacun y est rangé comme le texte de son fichier. */
  const mesSons = (): Promise<string[]> => lire(NOMS_DES_MIENS);
  const feuille = (): Promise<string | null> => lire(FEUILLE);
  const fermer = async (): Promise<void> => {
    await lire('void window.compo.lieux.fermer()');
    await image();
  };

  it('‹ le nom ›, ses deux mots, « Vary » et « Keep » ; le nom ouvre la feuille ; ni Changer ni dé', async () => {
    await ouvrir(MELODIE);
    for (const element of [PRECEDENT, CHOISIR, SUIVANT, VARY, KEEP])
      expect(await lire(existe(element)), element).toBe(true);
    expect(await lire(`${q(VARY)}.textContent.trim()`)).toBe(SIMPLE_SON.vary);
    expect(await lire(`${q(KEEP)}.textContent.trim()`)).toBe(SIMPLE_SON.keep);
    expect(await lire(`${q(CHOISIR)}.getAttribute('aria-label')`)).toBe(
      CADRE.onglets.choisir(await lire<string>(NOM_DU_SON)),
    );
    expect(await lire(`${q(dans('.mots'))}.textContent`)).not.toBe('');
    expect([await lire(existe(CHANGER)), await lire(existe(DE))]).toEqual([false, false]);
    // Chaque élément neuf porte une ligne d'aide, et chaque ligne a son élément.
    expect(
      await lire(`[...document.querySelectorAll('${dans('[data-aide^="son-"]')}')].map((e) => e.dataset.aide).sort()`),
    ).toEqual(Object.keys(AIDE).sort());
    await cliquer(CHOISIR);
    await quand(`(${FEUILLE}) === 'sons'`);
    await fermer();
    expect(await feuille()).toBeNull();
    // « Sculpter » reste en tête.
    await cliquer(dans('.sculpter'));
    expect(await lire(`${q('section[data-tiroir]')}?.dataset.tiroir`)).toBe('son');
  });

  it('‹ et › changent de son dans sa famille ; une annulation chacun', async () => {
    await ouvrir(MELODIE);
    const avant = await toutLeProjet();
    const depart = await lire<string>(NOM_DU_SON);
    for (const bouton of [SUIVANT, PRECEDENT]) {
      await cliquer(bouton);
      await quand(`${NOM_DU_SON} !== ${s(depart)}`);
      await annuler();
      expect(await toutLeProjet()).toEqual(avant);
    }
  });

  it('« Vary » pose une autre version sur place, sans ouvrir d’écran ; « Keep » la range dans « Mes sons »', async () => {
    await ouvrir(MELODIE);
    const avant = await toutLeProjet();
    const depart = await lire<string>(NOM_DU_SON);
    const noms: string[] = [];
    for (let i = 0; i < 3; i++) {
      await cliquer(VARY);
      await quand(`${NOM_DU_SON} !== ${s(noms.at(-1) ?? depart)}`);
      noms.push(await lire<string>(NOM_DU_SON));
      expect(await feuille()).toBeNull();
    }
    expect(new Set(noms).size).toBe(3);
    const gardes = (await mesSons()).length;
    await cliquer(KEEP);
    const miens = await mesSons();
    expect(miens).toHaveLength(gardes + 1);
    expect(miens.at(-1)).toContain(noms[2] ?? '?');
    // Trois appuis, trois annulations : le son d'origine revient.
    for (let i = 0; i < 3; i++) await annuler();
    expect(await toutLeProjet()).toEqual(avant);
  });

  it('les huit molettes : les noms de huit.ts quand le son suit la règle, les siens sinon', async () => {
    for (const [piste, kit, huit] of [
      [MELODIE, false, HUIT_D_UN_INSTRUMENT],
      [BATTERIE, true, HUIT_D_UN_KIT],
    ] as const) {
      await ouvrir(piste);
      await lire(`void (window.compo.futs.onglet = 'kit')`);
      await image();
      // Un son fabriqué qui ne suit pas la règle : une de ses macros à son nom à lui.
      await lire(`void window.compo.atelier.faire({ op: 'nommer',
        cible: { quoi: 'macro', tranche: ${piste}, rang: 0 }, nom: 'Brillance' })`);
      await image();
      const siens = await lire<string[]>(LES_NOMS);
      expect(siens).toHaveLength(8);
      expect(siens[0]).toBe('Brillance');
      expect(suitLesHuit(siens, kit)).toBe(false);
      expect(siens).toEqual(await lire(`window.compo.atelier.projet.pistes[${piste}].son.macros.map((m) => m.nom)`));
      // Un son fabriqué qui suit la règle.
      await lire(`(() => {
        ${s(huit)}.forEach((nom, rang) =>
          window.compo.atelier.faire({ op: 'nommer', cible: { quoi: 'macro', tranche: ${piste}, rang }, nom }));
      })()`);
      await image();
      expect(await lire<string[]>(LES_NOMS)).toEqual([...huit]);
      expect(suitLesHuit(await lire<string[]>(LES_NOMS), kit)).toBe(true);
    }
  });

  it('Expert rend Changer, le dé et le volet des macros ; le quitter le referme', async () => {
    await ouvrir(MELODIE);
    const molette = dans('[data-macro="0"]');
    // Sans Expert, ni bouton au survol ni volet au clic droit ; la bulle dit toujours ce que mène la molette.
    expect(await lire(existe(dans('.lier')))).toBe(false);
    await clicDroit(molette);
    expect(await lire(existe(VOLET))).toBe(false);
    expect(await lire(`${q(molette)}.title`)).toContain(':');

    await lire('void window.compo.modes.mettreExpert(true)');
    await image();
    expect([await lire(existe(CHANGER)), await lire(existe(DE)), await lire(existe(dans('.lier')))]).toEqual([
      true,
      true,
      true,
    ]);
    await cliquer(CHANGER);
    expect(await feuille()).toBe('sons-complet');
    await fermer();
    await cliquer(DE);
    expect(await feuille()).toBe('sons-complet');
    expect(await lire('window.compo.lieux.feuille.pour')).toBe('varier');
    await fermer();
    await clicDroit(molette);
    await quand(existe(VOLET));
    await lire('void window.compo.modes.mettreExpert(false)');
    await image();
    expect(await lire(existe(VOLET))).toBe(false);
    expect([await lire(existe(CHANGER)), await lire(existe(DE))]).toEqual([false, false]);
  });

  it.each(TAILLES)('%i × %i : tout tient sans défiler, pas tenu et trois verrous compris', async (l, h) => {
    for (const expert of [false, true]) {
      // Le panneau d'un kit a son essai, aux mêmes largeurs (futs-panneau).
      for (const piste of [MELODIE]) {
        await ouvrir(piste, [l, h], expert);
        const ici = `piste ${piste}, ${l} × ${h}, Expert ${expert}`;
        expect(await lire(COUPES), ici).toEqual([]);
        const pas = await lire<number>(`(async () => {
          for (let pas = 0; pas < 64; pas++) {
            window.compo.lieux.pasTenu = { pas, rangee: 0 };
            await new Promise((ok) => requestAnimationFrame(ok));
            if (${existe(LE_PAS)}) return pas;
          }
          return -1;
        })()`);
        expect(pas, ici).toBeGreaterThanOrEqual(0);
        await lire(`(() => {
          for (let rang = 0; rang < 3; rang++)
            window.compo.atelier.faire({ op: 'verrouiller', tranche: ${piste}, pas: ${pas},
              cible: rang === 0 ? 'macro.valeur' : 'macro.valeur@' + rang, valeur: 74 });
        })()`);
        await image();
        expect(await lire(COUPES), `${ici}, un pas à trois verrous`).toEqual([]);
        await lire('void (window.compo.lieux.pasTenu = null)');
        await image();
        // Lâché, le pas rend sa place au motif.
        expect(
          [await lire(existe(LE_PAS)), await lire(existe(dans(`[aria-label=${s(COMPOSER.leMotif)}]`)))],
          ici,
        ).toEqual([false, true]);
        if (piste === MELODIE)
          await g.photographier(join(DOSSIER, `son-${l}-${h}-${expert ? 'expert' : 'simple'}.png`), l, h);
      }
    }
  });
});

describe('avec le vrai moteur', () => {
  const DOSSIER = join(BUILD, `simple-son-moteur-${process.pid}`);
  let rendus = 0;
  afterEach(toutFermer);
  afterAll(() => {
    rmSync(DOSSIER, { recursive: true, force: true });
  });

  /** Deux mesures rendues par le moteur, sans carte ni app. */
  async function rendre(projet: Projet): Promise<Float32Array> {
    mkdirSync(DOSSIER, { recursive: true });
    const fichier = join(DOSSIER, `rendu-${++rendus}.wav`);
    const options = ['--rendre', '-', fichier, '--messages', '--format', '32', '--mesures', '2'];
    const moteur = spawn(MOTEUR, options, { stdio: ['pipe', 'ignore', 'pipe'] });
    let plaintes = '';
    moteur.stderr.on('data', (d: Buffer) => (plaintes += d.toString()));
    moteur.stdin.end(enTrames(projet));
    const code = await new Promise<number | null>((ok, non) => {
      moteur.on('error', non);
      moteur.on('close', ok);
    });
    expect([code, plaintes]).toEqual([0, '']);
    const b = readFileSync(fichier);
    rmSync(fichier);
    let o = 12;
    while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
    return new Float32Array(new Uint8Array(b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4))).buffer);
  }
  /** Une seule piste, à l'Atelier. */
  const seule = (p: Projet, tranche: number): Projet =>
    projetFait(p, [
      ...lesPistes(p).filter((x) => x.tranche !== tranche).map((x) => ({ op: 'retirer_piste', tranche: x.tranche }) as const), // prettier-ignore
      regle(tranche, 'piste.cote', 1),
    ]);
  const energie = (a: Float32Array): number => a.reduce((e, x) => e + x * x, 0);
  /** Ce qui les sépare, en dB sous le premier ; −∞ : rien, au bit près. */
  function ecart(a: Float32Array, b: Float32Array): number {
    let e = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++) e += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
    return 10 * Math.log10(e / energie(a));
  }

  const nomDuSon = (c: Compo): Promise<string> => c.app.page(NOM_DU_SON);
  /** Appuie, et attend que le panneau dise un autre nom. */
  async function presser(c: Compo, selecteur: string): Promise<string> {
    const avant = await nomDuSon(c);
    await c.cliquer(selecteur);
    return c.attendre<string>('un autre son au panneau', `((n) => n !== ${s(avant)} && n)(${NOM_DU_SON})`);
  }
  const choisirPiste = async (c: Compo, tranche: number): Promise<void> => {
    await c.cliquer(`section [data-tranche="${tranche}"] .choisir`);
    await c.attendre(
      `la piste ${tranche}`,
      `${q(`section [data-tranche="${tranche}"] .choisir`)}.ariaPressed === 'true'`,
    );
  };

  it('chaque « Vary » s’entend, et change ce qu’on entend ; annulé, il ne reste rien', async () => {
    const c = await ouvrirCompo('simple-son-vary');
    await choisirPiste(c, MELODIE);
    await c.lire();
    await c.sonne(MELODIE, 20);
    const depart = (await c.enregistrer('depart')).projet;
    let avant = await rendre(seule(depart, MELODIE));
    expect(energie(avant)).toBeGreaterThan(0);
    for (let k = 1; k <= 3; k++) {
      await presser(c, VARY);
      await c.entendre(MELODIE, true);
      const son = await rendre(seule((await c.enregistrer(`vary-${k}`)).projet, MELODIE));
      expect(energie(son), `l’appui ${k} sonne`).toBeGreaterThan(0);
      expect(ecart(avant, son), `l’appui ${k} change le son`).toBeGreaterThan(-60);
      avant = son;
    }
    for (let k = 0; k < 3; k++) await c.annuler();
    const rendu = (await c.enregistrer('rendu')).projet;
    expect(rendu.pistes[MELODIE]?.son).toEqual(depart.pistes[MELODIE]?.son);
    await c.arreter();
    await c.sansReproche();
  });

  it('‹ et › font le tour de la famille ; « Keep » y range un son de plus', async () => {
    const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
    const famille = INDEX.filter((x) => x.famille === 'kits' && x.pousseDe === '').map((x) => x.nom);
    expect(famille.length).toBeGreaterThan(3);
    const c = await ouvrirCompo('simple-son-famille');
    await choisirPiste(c, BATTERIE);
    await c.cliquer(`${DU_KIT} .tete [role=radio]:nth-child(2)`);
    await c.attendre('l’onglet du kit', existe(`${DU_KIT} button.dit`));
    const [SUIVANT_DU_KIT, PRECEDENT_DU_KIT] = [FUTS_PANNEAU.kitSuivant, FUTS_PANNEAU.kitPrecedent].map((nom) => `${DU_KIT} [aria-label=${s(nom)}]`) as [string, string]; // prettier-ignore
    const depart = await nomDuSon(c);
    const tour = async (n: number): Promise<string[]> => {
      const vus = [];
      for (let i = 0; i < n; i++) vus.push(await presser(c, SUIVANT_DU_KIT));
      return vus;
    };
    const vus = await tour(famille.length);
    expect(vus.at(-1), 'on revient au départ').toBe(depart);
    expect([...vus].sort()).toEqual([...famille].sort());
    // ‹ prend le tour à rebours.
    expect(await presser(c, PRECEDENT_DU_KIT)).toBe(vus.at(-2));
    await presser(c, SUIVANT_DU_KIT);
    // « Keep » : le son de la piste, dans « Mes sons », qui est de la famille comme les autres.
    await c.cliquer(`${DU_KIT} [data-aide="son-keep"]`);
    const miens = await c.attendre<string[]>('le son gardé', `((l) => l.length === 1 && l)(${NOMS_DES_MIENS})`);
    const tourAvecLui = await tour(famille.length + 1);
    expect(tourAvecLui.at(-1)).toBe(depart);
    expect([...tourAvecLui].sort()).toEqual([...famille, ...miens].sort());
    await c.sansReproche();
  });

  it('la molette du MiniLab suit la même liste que ‹ ›, et l’appui la garde', async () => {
    const d = await ouvrirCompoDuo('simple-son', PORTABLE, { qui: ['minilab'] });
    await choisirPiste(d, MELODIE);
    const depart = await nomDuSon(d);
    const aLaMain = [];
    for (let i = 0; i < 3; i++) aLaMain.push(await presser(d, SUIVANT));
    for (let i = 0; i < 3; i++) await d.annuler();
    await d.attendre('le son d’avant', `${NOM_DU_SON} === ${s(depart)}`);

    const aLaMolette: string[] = [];
    for (let i = 0; i < 3; i++) {
      const avant = await nomDuSon(d);
      d.jouer(minilab.centrale(1));
      aLaMolette.push(
        await d.attendre<string>('le son écouté au panneau', `((n) => n !== ${s(avant)} && n)(${NOM_DU_SON})`),
      );
    }
    expect(aLaMolette).toEqual(aLaMain);
    // Le repère de la molette du son reste sur le bloc du son, celui des huit sur les macros.
    expect(await d.app.page(existe(dans('.bloc.repere .identite')))).toBe(true);
    expect(await d.app.page(existe(dans('.macros.repere [data-macro]')))).toBe(true);
    // Appuyer le garde : la piste l'a, d'une annulation.
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await d.attendre('chargé', `window.bouton(${s(CADRE.barre.annuler)}) !== undefined`);
    expect(await nomDuSon(d)).toBe(aLaMain[2]);
    await d.annuler();
    await d.attendre('rendu', `${NOM_DU_SON} === ${s(depart)}`);
    await d.sansReproche();
  });
});
