// Le mixage de la fenêtre à deux modes (S107) : le tiroir, et la bande en tranches des grandes fenêtres. Dans la
// galerie, devant un faux moteur, avec de vrais événements : de la plus petite fenêtre à la plus grande, avec six
// pistes, huit ou aucune, rien n'est caché ni rogné ; chaque fader, envoi et bascule se défait d'une annulation, comme
// poser, déplacer ou retirer un effet ; les spectres ne se demandent que le temps où ils se voient, et les mesures des
// tranches 8 à 10 arrivent à l'écran. Avec le vrai moteur : tout cela s'entend. Les vues contre les planches :
// compo-vues.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { MIXER } from '../../src/interface/textes/mixer';
import { lesPistes, type Projet } from '../../src/modele';
import { HORS_D_ATTEINTE, morceauCompo, ouvrirCompo, PORTABLE, type Compo } from './compo';
import {
  ACCORDS,
  BASSE,
  BATTERIE,
  ECHO,
  GENERAL,
  MUETTE,
  projetFait,
  regle,
  REVERBE,
  s,
  SONNE,
  toutFermer,
} from './parcours';
import { patient } from './patience';

const ACIDE = 8;
const TIROIR = 'section[data-tiroir="mixage"]';
const BANDE = 'section[data-zone="pistes"]';
const PETITE = [1180, 760] as const;
const GRANDE = [2560, 1440] as const;

const tranche = (ou: string, t: number): string => `${ou} [data-tranche="${t}"]`;
const fader = (ou: string, t: number): string => `${tranche(ou, t)} [data-reglage="tranche.volume"] [role=slider]`;
const molette = (ou: string, t: number, id: string): string => `${tranche(ou, t)} [data-reglage="${id}"] [tabindex]`;
const couper = (ou: string, t: number): string => `${tranche(ou, t)} button.couper`;
const seule = (ou: string, t: number): string => `${tranche(ou, t)} button.seule`;
const effet = (ou: string, t: number, rang: number): string => `${tranche(ou, t)} button.effet[data-rang="${rang}"]`;
const ajouter = (ou: string, t: number): string => `${tranche(ou, t)} button.ajouter`;
const limiteur = (ou: string): string => `${tranche(ou, GENERAL)} button.effet[aria-label*=${s(MIXER.ronds.limiteur)}]`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-mixage-${process.pid}`);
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

  const lire = <R>(code: string): Promise<R> => g.executer<R>(code);
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  const existe = (selecteur: string): Promise<boolean> => lire(`document.querySelector(${s(selecteur)}) !== null`);
  async function attendre(quoi: string, code: string): Promise<void> {
    const vu = await lire(`new Promise((ok) => {
      const fin = Date.now() + ${patient(20_000)};
      const voir = () => ((${code}) ? ok(true) : Date.now() > fin ? ok(false) : setTimeout(voir, 10));
      voir();
    })`);
    expect(vu, `jamais vu : ${quoi}`).toBe(true);
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  async function ouvrir(taille: readonly [number, number] = PORTABLE): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', taille[0], taille[1]);
    expect(await g.ouvrir('compo-Socle', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    // La banque des faders, les chaînes, la largeur et les volets ne sont qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    await g.executer('void window.compo.modes.mettreExpert(true)');
    await g.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
    await image();
  }
  const A = 'window.compo.atelier';
  const M = 'window.compo.modes';
  const projet = (): Promise<unknown> => lire(`${A}.projet`);
  const annuler = async (): Promise<void> => {
    await lire(`void ${A}.annuler()`);
    await image();
  };
  /** Où sont les tranches à cette taille : le tiroir, qu'on déplie, ou la bande, qui les porte déjà. */
  async function deplier(): Promise<string> {
    if (await lire<boolean>(`${M}.taille.bande === 'tranches'`)) return BANDE;
    await lire(`void ${M}.deplierLeMixage()`);
    await attendre('le tiroir', `document.querySelector(${s(TIROIR)}) !== null`);
    await image();
    return TIROIR;
  }
  /** Le nombre de pistes voulu : on en retire, on en ajoute, sans passer par l'écran. */
  async function compter(n: number): Promise<void> {
    await lire(`(() => {
      const a = ${A};
      while (a.places.length > ${n}) a.faire({ op: 'retirer_piste', tranche: a.places.at(-1) });
      while (a.places.length < ${n}) a.faire({ op: 'ajouter_piste', sorte: a.placeDe(${BATTERIE}) === null ? 'batterie' : 'melodie', nom: 'Voix ' + (a.places.length + 1) });
      if (${n} > 0) window.compo.lieux.choisirPiste(a.places.at(-1));
    })()`);
    await image();
  }
  /** Un geste, puis une seule annulation qui rend le projet d'avant. */
  async function geste(quoi: string, faire: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    await image();
    expect(await projet(), quoi).not.toEqual(avant);
    await annuler();
    expect(await projet(), `${quoi}, annulé`).toEqual(avant);
  }
  const frapper = async (selecteur: string, touche: string, plus = {}): Promise<void> => {
    await lire(`document.querySelector(${s(selecteur)}).focus()`);
    await g.touche(touche, plus);
  };
  const choisir = async (option: string): Promise<void> => {
    await attendre('le menu', `document.querySelector('[role=option]') !== null`);
    await lire(
      `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(option)}).click()`,
    );
    await image();
  };

  it.each([
    [1180, 760],
    [1280, 800],
    [1440, 900],
    [1680, 1050],
    // Étroite et haute : la bande porte des tranches en une colonne.
    [1180, 1100],
    [1920, 1080],
    [2560, 1440],
  ])(
    'à %i × %i, avec six pistes, huit ou aucune : tout ce qu’on touche s’atteint, rien n’est rogné',
    async (l, h) => {
      await ouvrir([l, h]);
      for (const n of [6, 8, 0]) {
        await compter(n);
        const ou = await deplier();
        await image();
        await g.photographier(join(DOSSIER, `mixage-${l}-${n}.png`), l, h);
        expect(await lire(`document.querySelectorAll(${s(`${ou} [data-tranche]`)}).length`), `${n} pistes`).toBe(n + 3);
        expect(await lire(HORS_D_ATTEINTE), `${n} pistes`).toEqual([]);
        // Ce qu'on lit d'un réglage et d'un effet se lit en entier, et rien ne sort de sa tranche.
        expect(
          await lire(`(() => {
            const fautes = [];
            for (const t of document.querySelectorAll(${s(`${ou} [data-tranche]`)})) {
              const r = t.getBoundingClientRect();
              for (const e of t.querySelectorAll('.valeur, .effet > span:last-child, .rond .nom')) {
                if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 0.5) fautes.push(t.dataset.tranche + ' rogné : ' + e.innerText);
              }
              for (const e of t.querySelectorAll('button:not(.choisir), .rond, [role=slider], .chaine, .valeur')) {
                const c = e.getBoundingClientRect();
                if (c.width === 0) continue;
                const dans = e.closest('.chaine');
                if (dans !== null && dans !== e) continue;
                if (c.right > r.right + 0.5 || c.left < r.left - 0.5 || c.bottom > r.bottom + 0.5)
                  fautes.push(t.dataset.tranche + ' sort : ' + (e.getAttribute('aria-label') ?? e.className));
              }
            }
            const zone = document.querySelector(${s(ou)}).getBoundingClientRect();
            for (const t of document.querySelectorAll(${s(`${ou} [data-tranche], ${ou} [data-place]`)})) {
              const r = t.getBoundingClientRect();
              if (r.right > zone.right + 0.5 || r.bottom > zone.bottom + 0.5) fautes.push('hors de la zone : ' + (t.dataset.tranche ?? t.dataset.place));
            }
            return fautes;
          })()`),
          `${n} pistes`,
        ).toEqual([]);
        if (ou === TIROIR) await lire(`void ${M}.replierLeMixage()`);
        await image();
      }
    },
    120_000,
  );

  it.each([
    ['le tiroir', PORTABLE],
    ['la bande', GRANDE],
  ] as const)(
    '%s : chaque fader, envoi et bascule, sur huit pistes, les retours et le général, s’annule d’un coup',
    async (_, taille) => {
      await ouvrir(taille);
      await compter(8);
      const ou = await deplier();
      const tranches = [...(await lire<number[]>(`[...${A}.places]`)), ECHO, REVERBE, GENERAL];
      expect(tranches).toHaveLength(11);
      for (const t of tranches) {
        await geste(`fader ${t}`, async () => {
          const [x, y] = await g.milieu(fader(ou, t));
          await g.glisser([
            [x, y],
            [x, y + 10],
            [x, y + 30],
          ]);
        });
        await geste(`couper ${t}`, () => cliquer(couper(ou, t)));
        if (t === GENERAL) expect(await lire(`document.querySelector(${s(seule(ou, t))}).disabled`)).toBe(true);
        else await geste(`seule ${t}`, () => cliquer(seule(ou, t)));
        if (t === ECHO || t === REVERBE || t === GENERAL) continue;
        for (const id of ['tranche.envoi_echo', 'tranche.envoi_reverbe', 'tranche.pano']) {
          await geste(`${id} ${t}`, async () => {
            const rond = molette(ou, t, id);
            const avant = await lire<string>(`document.querySelector(${s(rond)}).getAttribute('aria-valuenow')`);
            await frapper(rond, 'End');
            const apres = await lire<string>(`document.querySelector(${s(rond)}).getAttribute('aria-valuenow')`);
            if (apres === avant) await frapper(rond, 'Home');
          });
        }
      }
      await geste('limiteur', () => cliquer(limiteur(ou)));
    },
    180_000,
  );

  it.each([
    ['le tiroir', PORTABLE],
    ['la bande', GRANDE],
  ] as const)(
    '%s : un effet se pose, se coupe, se déplace et se retire, sur une piste de plus, un retour et le général',
    async (_, taille) => {
      await ouvrir(taille);
      // Des chaînes vides : ce que les sons en portent déjà ne tiendrait pas tout entier.
      await lire(`(() => { for (const t of [${ACIDE}, ${ACCORDS}, ${REVERBE}, ${GENERAL}]) for (let r = 0; r < 8; r++)
        ${A}.faire({ op: 'poser_effet', tranche: t, emplacement: r, effet: null }); })()`);
      const ou = await deplier();
      for (const t of [ACIDE, ACCORDS, REVERBE, GENERAL]) {
        const effets = (): Promise<string[]> =>
          lire(
            `[...document.querySelectorAll(${s(`${tranche(ou, t)} button.effet[data-rang]`)})].map((e) => e.innerText.trim())`,
          );
        const poser = async (nom: string): Promise<void> => {
          await cliquer(ajouter(ou, t));
          await choisir(nom);
        };
        const avant = await effets();
        await geste(`poser ${t}`, () => poser('Chorus'));
        // Deux effets posés pour de bon, puis tout ce qu'on leur fait, chacun annulé.
        await poser('Chorus');
        await poser('Phaser');
        const pose = await effets();
        expect(pose).toEqual([...avant, 'Chorus', 'Phaser']);
        const dernier = await lire<number>(
          `Math.max(...[...document.querySelectorAll(${s(`${tranche(ou, t)} button.effet[data-rang]`)})].map((e) => Number(e.dataset.rang)))`,
        );
        const phaser = effet(ou, t, dernier);
        await geste(`couper ${t}`, async () => {
          await cliquer(phaser);
          await choisir(MIXER.chaine.couper);
        });
        await geste(`déplacer ${t}`, async () => {
          await cliquer(phaser);
          await choisir(MIXER.chaine.monter);
          expect(await effets()).toEqual([...avant, 'Phaser', 'Chorus']);
        });
        await geste(`déplacer au clavier ${t}`, () => frapper(phaser, 'ArrowUp', { option: true }));
        await geste(`retirer ${t}`, async () => {
          await cliquer(phaser);
          await choisir(MIXER.chaine.retirer);
          expect(await effets()).toEqual([...avant, 'Chorus']);
        });
        await geste(`retirer au clavier ${t}`, () => frapper(phaser, 'Delete'));
        await annuler();
        await annuler();
        expect(await effets()).toEqual(avant);
      }
    },
    180_000,
  );

  it('une chaîne trop longue range ses derniers effets derrière « +2 », qui les mène comme les autres', async () => {
    await ouvrir(PETITE);
    await lire(`(() => {
      for (let r = 0; r < 8; r++) ${A}.faire({ op: 'poser_effet', tranche: ${ACCORDS}, emplacement: r, effet: null });
      ['chorus', 'phaser', 'flanger', 'tremolo', 'vibrato', 'porte', 'largeur'].forEach((sorte, r) =>
        ${A}.faire({ op: 'poser_effet', tranche: ${ACCORDS}, emplacement: r, effet: { sorte, reglages: {} } }));
    })()`);
    const ou = await deplier();
    const montres = await lire<number>(
      `document.querySelectorAll(${s(`${tranche(ou, ACCORDS)} button.effet`)}).length`,
    );
    expect(montres).toBeGreaterThan(1);
    expect(montres).toBeLessThan(7);
    const plus = `${tranche(ou, ACCORDS)} button.ajouter`;
    expect(await lire(`document.querySelector(${s(plus)}).innerText.trim()`)).toBe(`+${7 - montres}`);
    expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
    const effets = (): Promise<number> =>
      lire(`${A}.projet.pistes[${ACCORDS}].effets.filter((e) => e !== null).length`);
    // Le dernier, caché : on le retire par le menu de « +2 », et une annulation le rend.
    await geste('retirer un effet caché', async () => {
      await cliquer(plus);
      await choisir('Width');
      await choisir(MIXER.chaine.retirer);
      expect(await effets()).toBe(6);
    });
  });

  it.each([
    ['le tiroir', PORTABLE],
    ['la bande', GRANDE],
  ] as const)(
    '%s : huit effets sur les retours et le général ne passent pas sur leur fader',
    async (_, taille) => {
      await ouvrir(taille);
      await lire(`(() => { for (const t of [${ECHO}, ${REVERBE}, ${GENERAL}]) for (let r = 0; r < 8; r++)
        ${A}.faire({ op: 'poser_effet', tranche: t, emplacement: r, effet: { sorte: 'chorus', reglages: {} } }); })()`);
      const ou = await deplier();
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
      for (const t of [ECHO, REVERBE, GENERAL]) {
        const [pastilles, fader] = await lire<[number, number]>(`(() => {
          const t = document.querySelector(${s(tranche(ou, t))});
          const bas = [...t.querySelectorAll('button.effet')].map((e) => e.getBoundingClientRect().bottom);
          return [Math.max(...bas), t.querySelector('.course').getBoundingClientRect().top];
        })()`);
        expect(pastilles, `tranche ${t}`).toBeLessThanOrEqual(fader);
      }
    },
    120_000,
  );

  it('les spectres ne se demandent que le temps où la bande les montre', async () => {
    await ouvrir(PORTABLE);
    const demande = (): Promise<number> =>
      lire(`window.compo.pont.envoyes.findLast((m) => m.type === 'ecoute')?.spectres ?? 0`);
    // Ni les places, ni le tiroir, ni une bande trop basse n'en montrent.
    expect(await demande()).toBe(0);
    await deplier();
    expect(await demande()).toBe(0);
    await ouvrir([1920, 1080]);
    expect(await lire(`document.querySelector(${s(`${BANDE} .spectre`)})`)).toBeNull();
    expect(await demande()).toBe(0);

    await ouvrir(GRANDE);
    await attendre(
      'les spectres demandés',
      `window.compo.pont.envoyes.findLast((m) => m.type === 'ecoute')?.spectres === 1`,
    );
    await lire(`void ${M}.replierLeMixage()`);
    await image();
    await attendre(
      'les spectres rendus',
      `window.compo.pont.envoyes.findLast((m) => m.type === 'ecoute')?.spectres === 0`,
    );
    await lire(`void ${M}.deplierLeMixage()`);
    await attendre(
      'les spectres redemandés',
      `window.compo.pont.envoyes.findLast((m) => m.type === 'ecoute')?.spectres === 1`,
    );

    // La suite du moteur, pour la tranche 8 : ses barres montent, les autres attendent.
    const barres = (t: number): Promise<number> =>
      lire(`document.querySelectorAll(${s(`${tranche(BANDE, t)} .spectre rect`)}).length`);
    expect(await barres(ACIDE)).toBe(0);
    await lire(`window.galerie.dire([{ type: 'spectres_suite', premiere: 8,
      tranches: [{ points: Array(64).fill(-20) }, { points: [] }, { points: [] }] }])`);
    await attendre(
      'les barres de la tranche 8',
      `document.querySelector(${s(`${tranche(BANDE, ACIDE)} .spectre rect`)}) !== null`,
    );
    expect(await barres(ACCORDS)).toBe(0);
  });

  it('les baisses des tranches 8 à 10 arrivent jusqu’aux effets, à côté des huit premières', async () => {
    await ouvrir();
    await lire(
      `void ${A}.faire({ op: 'poser_effet', tranche: ${ACIDE}, emplacement: 0, effet: { sorte: 'compresseur', reglages: {} } })`,
    );
    const ou = await deplier();
    await cliquer(effet(ou, ACIDE, 0));
    await choisir(MIXER.chaine.ouvrir);
    const rail = 'section[data-tiroir="son"] [role=meter]';
    await attendre('le rail du compresseur', `document.querySelector(${s(rail)}) !== null`);
    const baisse = (): Promise<string> => lire(`document.querySelector(${s(rail)}).getAttribute('aria-valuenow')`);
    const points = 'points: [6, 0, 0, 0, 0, 0, 0, 0]';
    await lire(`window.galerie.dire([{ type: 'baisses_suite', premiere: 8,
      tranches: [{ ${points} }, { points: [] }, { points: [] }] }])`);
    await attendre(
      'la baisse de la tranche 8',
      `document.querySelector(${s(rail)}).getAttribute('aria-valuenow') === '6'`,
    );
    // Les « baisses » d'après, qui ne portent que les huit premières, ne l'effacent pas.
    await lire(`window.galerie.dire([{ type: 'baisses', limiteur: 0,
      tranches: Array.from({ length: 8 }, () => ({ points: [0, 0, 0, 0, 0, 0, 0, 0] })) }])`);
    await image();
    expect(await baisse()).toBe('6');
  });

  it('une piste coupée ou seule se voit sur toutes les tranches, et les places libres ouvrent « Nouvelle piste »', async () => {
    await ouvrir();
    const ou = await deplier();
    const eteintes = (): Promise<number[]> =>
      lire(
        `[...document.querySelectorAll(${s(`${ou} [data-tranche].eteinte`)})].map((e) => Number(e.dataset.tranche))`,
      );
    await cliquer(seule(ou, ACIDE));
    expect(await eteintes()).toEqual([0, 1, 2, 3, 4]);
    await annuler();
    await cliquer(couper(ou, BASSE));
    expect(await eteintes()).toEqual([BASSE]);
    await annuler();
    // La tranche se touche comme une place : en Compo elle choisit, en Live elle coupe.
    await cliquer(`${tranche(ou, ACIDE)} .choisir`);
    expect(await lire(`${A}.piste`)).toBe(ACIDE);
    await lire(`void ${M}.aller('live')`);
    await image();
    const enLive = await deplier();
    await geste('couper en Live', () => cliquer(`${tranche(enLive, ACIDE)} .choisir`));
    await lire(`void ${M}.aller('compo')`);
    await image();
    await deplier();
    await cliquer(`${TIROIR} [data-place="7"]`);
    await attendre('la feuille', `document.querySelector('.nouvelle-piste') !== null`);
    expect(await existe('.nouvelle-piste')).toBe(true);
    expect(await lire(`${A}.places.length`)).toBe(6);
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** parcours.ts ne relève que les huit premières tranches : ici, les onze, chacune à son rang, ses deux voies. Et leur
   * énergie, de quelle place à quelle place du morceau. */
  const TOUTES = `(() => {
    window.toutes = [];
    let [premieres, suite] = [Array(8).fill([-200, -200]), Array(3).fill([-200, -200])];
    const voies = (t) => [t.crete_g, t.crete_d];
    window.energies = [];
    let [ici, avant] = [null, null];
    const energie = (t) => (10 ** (t.rms_g / 10) + 10 ** (t.rms_d / 10)) / 2;
    window.atelier.moteur.recevoir((lot) => {
      for (const m of lot) {
        if (m.type === 'position') ici = m.lecture === 1 ? m.pas_morceau : null;
        if (m.type !== 'niveaux') continue;
        if (avant !== null && ici > avant) window.energies.push({ de: avant, a: ici, e: m.tranches.map(energie) });
        avant = ici;
      }
      for (const m of lot) if (m.type === 'niveaux_suite') suite = m.tranches.map(voies);
      for (const m of lot) if (m.type === 'niveaux') window.toutes.push([...(premieres = m.tranches.map(voies)), ...suite]);
    });
  })()`;
  const haut = (tr: number): string => `Math.max(...window.toutes.slice(-20).flatMap((l) => l[${tr}]))`;
  /** Vingt relevés neufs : la tranche s'y entend, ou s'y tait. */
  async function entendre(p: Compo, t: number, oui: boolean): Promise<void> {
    await p.app.page('window.toutes.length = 0');
    await p.attendre(
      `la tranche ${t} ${oui ? 's’entend' : 'se tait'}`,
      `window.toutes.length >= 20 && ${haut(t)} ${oui ? `> ${SONNE}` : `< ${SILENCE}`}`,
    );
  }
  /** Sous ce niveau, une porte fermée : ce que laisse passer sa plage. */
  const SILENCE = Math.max(MUETTE, -100);
  /** Repart du début du morceau, une fois le silence fait sur cette tranche. */
  async function repartir(p: Compo, t: number): Promise<void> {
    await p.arreter();
    // Ce qui sonnait avant s'est tu : la queue d'un écho se mêlerait à la mesure. Muet, le moteur ne redit rien : on
    // attend le silence, puis on le revoit après le temps d'une répétition.
    const muette = `!(window.toutes.at(-1)?.[${t}] > -199)`;
    await p.attendre('le silence', muette, 60_000);
    await p.app.page('new Promise((r) => setTimeout(r, 2000))');
    await p.attendre('le silence qui dure', muette, 60_000);
    await p.app.page('window.energies.length = 0');
    await p.lire();
    await p.app.page('window.toutes.length = 0');
  }
  /** La plus haute crête d'une tranche sur les premières secondes du morceau. D'une lecture à l'autre, elle bouge de plus
   * d'un décibel sans qu'on ait rien changé : chaque note tire ses phases au hasard (osc.phase, « Free »). */
  async function crete(p: Compo, t: number): Promise<number> {
    await repartir(p, t);
    await p.attendre('un tour', 'window.toutes.length >= 150', 60_000);
    return p.app.page<number>(`Math.max(...window.toutes.flatMap((l) => l[${t}]))`);
  }
  /** L'énergie moyenne d'une des huit premières tranches sur les quatre premières mesures, en dB : deux lectures du même
   * morceau s'y comparent, à moins d'un demi-décibel près (mesuré : 0,42 au plus sur neuf lectures), quelle que soit la
   * vitesse de la machine. */
  async function energie(p: Compo, t: number): Promise<number> {
    const PAS = 64;
    await repartir(p, t);
    await p.attendre('quatre mesures', `(window.energies.at(-1)?.a ?? 0) >= ${PAS}`, 60_000);
    return p.app.page<number>(`(() => {
      let [somme, pas] = [0, 0];
      for (const { de, a, e } of window.energies) {
        const l = Math.min(a, ${PAS}) - de;
        if (l > 0) [somme, pas] = [somme + e[${t}] * l, pas + l];
      }
      return 10 * Math.log10(somme / pas);
    })()`);
  }
  async function partir(nom: string, projet: Projet = morceauCompo()): Promise<Compo> {
    // La banque des faders, les chaînes, la largeur et les volets ne sont qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    const p = await ouvrirCompo(nom, PORTABLE, { projet, expert: true });
    await p.app.page(TOUTES);
    await p.tiroir('mixage');
    return p;
  }
  const porte = (t: number, rang: number, seuil: number) => ({
    op: 'poser_effet' as const,
    tranche: t,
    emplacement: rang,
    effet: { sorte: 'porte', reglages: { 'porte.seuil': seuil } },
  });
  const clic = (p: Compo, selecteur: string): Promise<unknown> =>
    p.app.page(`document.querySelector(${s(selecteur)}).click()`);
  const menu = async (p: Compo, selecteur: string, option: string): Promise<void> => {
    await clic(p, selecteur);
    const ligne = `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(option)})`;
    await p.attendre(`« ${option} »`, `${ligne} !== undefined`);
    await p.app.page(`${ligne}.click()`);
  };

  it('chaque fader s’entend et s’annule, sur une piste de plus, les retours et le général', async () => {
    const p = await partir('compo-mixage-faders');
    await p.lire();
    for (const t of [ACCORDS, ACIDE, BATTERIE, ECHO, REVERBE, GENERAL]) {
      await entendre(p, t, true);
      await p.touche('Home', {}, fader(TIROIR, t));
      await entendre(p, t, false);
      await p.annuler();
      await entendre(p, t, true);
    }
    await p.photo('faders');
    await p.sansReproche();
  }, 300_000);

  it('couper, écouter seule et le limiteur s’entendent', async () => {
    const fort = lesPistes(morceauCompo()).map(({ tranche: t }) => regle(t, 'tranche.volume', 6));
    const p = await partir('compo-mixage-bascules', projetFait(morceauCompo(), fort));
    await p.lire();
    const retient = `window.recus.filter((m) => m.type === 'baisses').at(-1)?.limiteur`;
    await p.attendre('le limiteur retient', `(${retient}) > 0.5`);
    await clic(p, limiteur(TIROIR));
    await p.attendre('il ne retient plus rien', `(${retient}) === 0`);
    await p.annuler();
    await p.attendre('il retient à nouveau', `(${retient}) > 0.5`);

    for (const t of [ACIDE, BASSE, ECHO, REVERBE, GENERAL]) {
      await entendre(p, t, true);
      await clic(p, couper(TIROIR, t));
      await entendre(p, t, false);
      await p.annuler();
      await entendre(p, t, true);
    }
    await clic(p, seule(TIROIR, ACIDE));
    await entendre(p, BASSE, false);
    await entendre(p, ACIDE, true);
    await p.annuler();
    await entendre(p, BASSE, true);
    // Un retour écouté seul tait les pistes, qui l'alimentent toujours, et l'autre retour.
    await clic(p, seule(TIROIR, ECHO));
    await entendre(p, ACIDE, false);
    await entendre(p, REVERBE, false);
    await entendre(p, ECHO, true);
    await p.annuler();
    await entendre(p, ACIDE, true);
    await p.sansReproche();
  }, 300_000);

  it('les envois et le pano d’une piste de plus s’entendent, et s’annulent', async () => {
    const sans = lesPistes(morceauCompo()).flatMap(({ tranche: t }) => [
      regle(t, 'tranche.envoi_echo', 0),
      regle(t, 'tranche.envoi_reverbe', 0),
    ]);
    const p = await partir('compo-mixage-envois', projetFait(morceauCompo(), sans));
    await p.lire();
    await entendre(p, ACIDE, true);
    for (const [id, retour] of [
      ['tranche.envoi_echo', ECHO],
      ['tranche.envoi_reverbe', REVERBE],
    ] as const) {
      // La macro d'Acide envoie déjà un peu vers la réverbe : on compare, plutôt que d'attendre le silence.
      const avant = await crete(p, retour);
      await p.touche('End', {}, molette(TIROIR, ACIDE, id));
      await p.attendre(`${id} monte`, `window.toutes.length > 0 && ${haut(retour)} > ${avant + 6}`);
      await p.annuler();
      await p.app.page('window.toutes.length = 0');
      await p.attendre(
        `${id} redescend`,
        `window.toutes.length >= 150 && Math.max(...window.toutes.slice(-150).flatMap((l) => l[${retour}])) < ${avant + 2}`,
        90_000,
      );
    }
    // Tout à droite : la piste ne sort plus à gauche.
    const ecart = `((v) => Math.max(...v.map((l) => l[${ACIDE}][1])) - Math.max(...v.map((l) => l[${ACIDE}][0])))(window.toutes.slice(-30))`;
    await p.touche('End', {}, molette(TIROIR, ACIDE, 'tranche.pano'));
    await p.app.page('window.toutes.length = 0');
    await p.attendre('à droite seulement', `window.toutes.length >= 30 && ${ecart} > 30`);
    await p.annuler();
    await p.app.page('window.toutes.length = 0');
    await p.attendre('des deux côtés', `window.toutes.length >= 60 && Math.abs(${ecart}) < 12`);
    await p.sansReproche();
  }, 300_000);

  it('poser, déplacer, couper et retirer un effet s’entend, sur une piste de plus, un retour et le général', async () => {
    const p = await partir(
      'compo-mixage-effets',
      projetFait(morceauCompo(), [
        // Une porte si haute qu'elle se ferme devant le son nu ; poussé de 24 dB avant elle, il la traverse.
        porte(ACIDE, 0, -3),
        {
          op: 'poser_effet',
          tranche: ACIDE,
          emplacement: 1,
          effet: { sorte: 'limiteur', reglages: { 'limiteur.gain': 24 } },
        },
      ]),
    );
    await p.lire();
    await entendre(p, ACIDE, false);
    await menu(p, effet(TIROIR, ACIDE, 1), MIXER.chaine.monter);
    await entendre(p, ACIDE, true);
    await p.annuler();
    await entendre(p, ACIDE, false);
    await menu(p, effet(TIROIR, ACIDE, 0), MIXER.chaine.couper);
    await entendre(p, ACIDE, true);
    await p.annuler();
    await entendre(p, ACIDE, false);
    await menu(p, effet(TIROIR, ACIDE, 0), MIXER.chaine.retirer);
    await entendre(p, ACIDE, true);
    await p.annuler();
    await entendre(p, ACIDE, false);

    // Posé depuis la tranche, sur une piste, un retour et le général : la distorsion change le niveau.
    for (const t of [BASSE, ECHO, GENERAL]) {
      const avant = await energie(p, t);
      await clic(p, ajouter(TIROIR, t));
      const ligne = `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === 'Distortion')`;
      await p.attendre('la distorsion', `${ligne} !== undefined`);
      await p.app.page(`${ligne}.click()`);
      const apres = await energie(p, t);
      expect(Math.abs(apres - avant), `tranche ${t} : ${avant} dB puis ${apres} dB`).toBeGreaterThan(1);
      await p.annuler();
      expect(Math.abs((await energie(p, t)) - avant), `tranche ${t} annulée`).toBeLessThan(1);
    }
    await p.sansReproche();
  }, 600_000);

  it('couper et retirer l’effet d’un retour ou du général s’entend', async () => {
    const p = await partir(
      'compo-mixage-effets-de-bus',
      // Une porte au plus haut les tait.
      projetFait(morceauCompo(), [porte(ECHO, 3, 0), porte(REVERBE, 3, 0), porte(GENERAL, 3, 0)]),
    );
    await p.lire();
    for (const t of [ECHO, REVERBE, GENERAL]) {
      await entendre(p, t, false);
      for (const action of [MIXER.chaine.couper, MIXER.chaine.retirer]) {
        await menu(p, effet(TIROIR, t, 3), action);
        await entendre(p, t, true);
        await p.annuler();
        await entendre(p, t, false);
      }
    }
    await p.sansReproche();
  }, 300_000);

  it('les spectres d’une grande fenêtre viennent du moteur, piste 8 comprise, et s’arrêtent repliés', async () => {
    const p = await partir('compo-mixage-spectres');
    await p.lire();
    await p.releves(30);
    expect(await p.recus('spectres')).toEqual([]);
    expect(await p.recus('spectres_suite')).toEqual([]);
    await p.tiroir(null);
    await p.aLaTaille(...GRANDE);
    await p.attendre(
      'le spectre de la tranche 8',
      `document.querySelector(${s(`${tranche(BANDE, ACIDE)} .spectre rect`)}) !== null`,
    );
    await p.photo('grande');
    await p.app.page(
      `[...document.querySelectorAll(${s(`${BANDE} .tete button`)})].find((b) => b.innerText.trim() === ${s(COMPO_PISTES.replier)}).click()`,
    );
    await p.attendre('la bande en places', `document.querySelector(${s(`${BANDE} .spectre`)}) === null`);
    // Le moteur dit encore une fois le silence avant de se taire.
    await p.releves(10);
    await p.oublier();
    await p.releves(30);
    expect(await p.recus('spectres_suite')).toEqual([]);
    await p.sansReproche();
  }, 300_000);
});
