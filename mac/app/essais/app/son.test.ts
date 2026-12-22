// L'écran Son avec de vrais événements, fenêtre cachée : chaque cellule change le projet et s'annule, les points,
// les boutons et le fil mènent où ils disent ; et, dans l'app entière devant un faux moteur, une coupure réglée part
// au moteur. L'écart avec Main.png : cadre.test.ts.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { MessageDeLInterface } from '../../src/pont/api';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { TEXTES_COMPOSANTS } from '../../src/interface/textes/composants';
import { SON as T } from '../../src/interface/textes/son';
import { FAUX_MOTEUR, lancerApp, vivant, type Lancee } from './lancer';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `son-${process.pid}`);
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

const s = JSON.stringify;
async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
  // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
  await g.ouvrir('planche', largeur, hauteur);
  expect(await g.ouvrir('cadre-Main', largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
}

const lire = (id: IdReglage): Promise<number> =>
  g.executer(`window.son.atelier.valeur({ tranche: 0, rang: 0, id: ${s(id)} })`);
const annuler = (): Promise<void> => g.executer(`document.querySelector('[aria-label="Annuler"]').click()`);
const cliquer = (selecteur: string): Promise<void> => g.executer(`document.querySelector(${s(selecteur)}).click()`);
const nomme = (nom: string): string => `.ecran-son [aria-label=${s(nom)}]`;
const viser = (selecteur: string): Promise<void> => g.executer(`document.querySelector(${s(selecteur)}).focus()`);
const cellules = (): Promise<IdReglage[]> =>
  g.executer(`[...document.querySelectorAll('.ecran-son [data-reglage]')].map((e) => e.dataset.reglage)`);
/** Le bouton d'un choix, par son texte, dans le groupe de ce nom. */
const choisir = (groupe: string, texte: string): Promise<void> =>
  g.executer(
    `[...document.querySelectorAll('[aria-label=${s(groupe)}] button')].find((b) => b.innerText.trim() === ${s(texte)}).click()`,
  );

/** Règle chaque cellule d'une liste aux flèches et annule. Rend celles qui n'ont pas changé le projet, ou qui ne
 * sont pas revenues. */
async function eprouver(ids: readonly IdReglage[]): Promise<string[]> {
  const ratees: string[] = [];
  for (const id of ids) {
    await viser(`.ecran-son [data-reglage="${id}"] [tabindex]`);
    const avant = await lire(id);
    await g.touche('ArrowUp');
    if ((await lire(id)) === avant) await g.touche('ArrowDown');
    if ((await lire(id)) === avant) ratees.push(`${id} : inchangé`);
    else {
      await annuler();
      if ((await lire(id)) !== avant) ratees.push(`${id} : pas revenu`);
    }
  }
  return ratees;
}

describe('chaque cellule', () => {
  beforeEach(() => ouvrir());
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  it('change le projet et s’annule', async () => {
    const premieres = await cellules();
    // Trois oscillateurs à huit, le mélange à huit, les filtres à quatorze, une enveloppe à huit, un LFO à six.
    expect(premieres).toHaveLength(60);
    expect(await eprouver(premieres)).toEqual([]);
  }, 120_000);

  it('les secondes faces, les autres enveloppes et les autres LFO aussi', async () => {
    const vues = new Set(await cellules());
    const nouvelles = async (): Promise<IdReglage[]> => {
      const n = (await cellules()).filter((id) => !vues.has(id));
      for (const id of n) vues.add(id);
      return n;
    };
    const essayees: IdReglage[] = [];
    const essayer = async (): Promise<void> => {
      const n = await nouvelles();
      essayees.push(...n);
      expect(await eprouver(n)).toEqual([]);
    };
    for (const nom of [T.osc.plus('Osc 3'), T.melange.plus, T.filtres.plus]) await cliquer(nomme(nom));
    await essayer();
    for (const nom of ['Filtre', 'Mod']) {
      await choisir(T.enveloppes.choisir, nom);
      await essayer();
    }
    await choisir(T.lfo.choisir, '2');
    await essayer();
    for (const id of ['osc3.phase', 'osc3.stereo', 'ampli.volume', 'melange.bruit_sorte', 'filtre1.melange'])
      expect(essayees).toContain(id);
    for (const id of ['filtre2.saturation', 'env_mod.boucle', 'lfo2.forme']) expect(essayees).toContain(id);
  }, 120_000);
});

describe('les boutons, les points et le fil', () => {
  beforeEach(() => ouvrir());
  afterEach(async () => {
    expect(await g.erreurs()).toEqual([]);
  });

  /** Fait un geste, vérifie la valeur voulue, l'annule et retrouve la première. */
  async function geste(id: IdReglage, faire: () => Promise<void>, voulu: (avant: number) => number): Promise<void> {
    const avant = await lire(id);
    await faire();
    expect(await lire(id), id).toBe(voulu(avant));
    await annuler();
    expect(await lire(id), `${id} annulé`).toBe(avant);
  }

  it('le côté, les voyants, les filtres et leur routage', async () => {
    await geste(
      'piste.cote',
      () => choisir('Le son de la DS, ou celui de l’Atelier', 'DS'),
      () => 0,
    );
    await choisir('Le son de la DS, ou celui de l’Atelier', 'DS');
    expect(await g.executer('document.querySelector(".ecran-son").innerText')).toContain(T.fil.coteDs);
    await annuler();
    await geste(
      'osc1.actif',
      () => cliquer(nomme(TEXTES_COMPOSANTS.module.allumer('Osc 1'))),
      () => 0,
    );
    await geste(
      'filtre2.actif',
      () => cliquer(nomme(T.filtres.allumer(2))),
      () => 0,
    );
    await geste(
      'filtres.routage',
      () => choisir(T.filtres.routage, 'Parallèle'),
      () => 1,
    );
  });

  it('la forme d’onde se choisit dans l’en-tête de l’oscillateur', async () => {
    await geste(
      'osc1.onde',
      async () => {
        await cliquer(nomme(TEXTES_COMPOSANTS.module.choisir('Osc 1', 'Sinus')));
        await g.executer(`[...document.querySelectorAll('[role=option]')][0].click()`);
      },
      () => 0,
    );
  });

  it('les points des filtres : de côté la coupure, de haut en bas la résonance', async () => {
    await viser(nomme(T.filtres.coupure(1)));
    const coupure = await lire('filtre1.coupure');
    await g.touche('ArrowRight');
    expect(await lire('filtre1.coupure')).toBeGreaterThan(coupure);
    await annuler();
    expect(await lire('filtre1.coupure')).toBe(coupure);
    await viser(nomme(T.filtres.coupure(1)));
    await g.touche('ArrowUp');
    expect(await lire('filtre1.reso')).toBeGreaterThan(0);
    await annuler();
    expect(await lire('filtre1.reso')).toBe(0);
  });

  it('les points de l’enveloppe, celui de la courbe de l’attaque compris', async () => {
    const attaque = await lire('env_ampli.attaque');
    await viser(nomme(TEXTES_COMPOSANTS.enveloppe.attaque));
    await g.touche('ArrowRight');
    expect(await lire('env_ampli.attaque')).toBeGreaterThan(attaque);
    await annuler();
    // Une attaque assez longue pour qu'on lui pose un point en son milieu.
    await g.executer(`window.son.atelier.regler({ tranche: 0, rang: 0, id: 'env_ampli.attaque' }, 900)`);
    await viser(nomme(T.enveloppes.courbeAttaque));
    await g.touche('ArrowUp');
    expect(await lire('env_ampli.courbe_attaque')).toBeGreaterThan(0);
    await annuler();
    expect(await lire('env_ampli.courbe_attaque')).toBe(0);
  });

  it('le fil mène à ses réglages, aux effets et au mixage', async () => {
    await cliquer(nomme(T.fil.aller(T.fil.filtres)));
    expect(await g.executer(`document.activeElement.closest('[data-reglage]')?.dataset.reglage`)).toBe(
      'filtre1.coupure',
    );
    await cliquer(nomme(T.fil.aller(T.fil.melange)));
    expect(await g.executer(`document.activeElement.closest('[data-module]')?.dataset.module`)).toBe('melange');
    await cliquer(nomme(T.fil.aller(T.fil.effets)));
    expect(await g.executer('window.son.atelier.onglet')).toBe('effets');
    await g.executer(`window.son.atelier.onglet = 'son'`);
    await g.executer('new Promise((ok) => setTimeout(ok, 60))');
    await cliquer(nomme(T.fil.aller(T.fil.sortie)));
    expect(await g.executer('window.son.atelier.page')).toBe('mixage');
  });
});

describe('une fenêtre de n’importe quelle taille', () => {
  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : tout ce qu’on touche est dans la fenêtre, aucune cellule ne déborde', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `son-${l}-${h}.png`), l, h);
    const dehors = await g.executer<
      string[]
    >(`[...document.querySelectorAll('.ecran-son button, .ecran-son [role=slider]')]
      .filter((e) => e.checkVisibility({ opacityProperty: true }))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    const serres = await g.executer<string[]>(`[...document.querySelectorAll('.ecran-son .legende, .ecran-son .valeur')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.closest('.plaque')?.textContent.trim() ?? e.textContent.trim())`);
    expect(serres).toEqual([]);
    expect(await g.erreurs()).toEqual([]);
  });
});

describe('l’app entière, devant un faux moteur', () => {
  let app: Lancee | null = null;
  afterEach(() => {
    if (app !== null && vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
    app = null;
  });

  it('une coupure réglée part au moteur', async () => {
    const journal = join(DOSSIER, 'moteur.txt');
    rmSync(journal, { force: true });
    app = lancerApp('son-moteur', { ATELIER_MOTEUR: FAUX_MOTEUR, FAUX_JOURNAL: journal, ATELIER_RESTE: '1' });
    await app.resultat();
    await app.quand(`document.querySelector('.ecran-son [data-reglage="filtre1.coupure"] [tabindex]') !== null`);
    const { code, max } = reglage('filtre1.coupure');
    /** Les coupures du filtre 1 des Accords que le moteur a reçues. */
    const recues = (): number[] =>
      readFileSync(journal, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l) as { fait: string; message?: MessageDeLInterface })
        .flatMap(({ fait, message: m }) => {
          if (fait !== 'recu' || m === undefined) return [];
          if (m.type === 'reglage') return m.tranche === 0 && m.id === code ? [m.valeur] : [];
          if (m.type !== 'reglages' || m.tranche !== 0) return [];
          return m.valeurs.filter((v) => v.id === code).map((v) => v.valeur);
        });
    const avant = recues().length;
    // Le projet neuf est au plus haut : on descend.
    await app.page(`(() => {
      const c = document.querySelector('.ecran-son [data-reglage="filtre1.coupure"] [tabindex]');
      c.focus();
      c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    })()`);
    while (recues().length === avant) await new Promise((suite) => setTimeout(suite, 20));
    const valeur = recues().at(-1) ?? max;
    expect(valeur).toBeLessThan(max);
    const dite = await app.page<string>(
      `document.querySelector('.ecran-son [data-reglage="filtre1.coupure"] [tabindex]').getAttribute('aria-valuenow')`,
    );
    expect(Number(dite)).toBeCloseTo(valeur, 0);
    // Le projet a changé : fermer proprement demanderait s'il faut l'enregistrer. L'essai tue l'app qu'il a lancée.
    await app.demander({ faire: 'capture', chemin: join(app.dossier, 'son.png') });
  }, 60_000);
});
