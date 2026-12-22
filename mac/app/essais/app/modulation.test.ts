// L'écran Modulation avec de vrais événements, fenêtre cachée, dans la scène de Modulation.png (galerie) :
// poser, doser et retirer un fil, dessiner un LFO, chacun avec son annulation ; et la plus petite fenêtre.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { MODULATION as T } from '../../src/interface/textes/modulation';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `modulation-${process.pid}`);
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

async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
  // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
  await g.ouvrir('planche', largeur, hauteur);
  expect(await g.ouvrir('cadre-Modulation', largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
}

const pad = (source: string, cible: string): string => `[data-pad="${source} ${cible}"]`;
const attribut = (selecteur: string, nom: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.getAttribute('${nom}') ?? null`);
const texte = (selecteur: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.textContent?.trim() ?? null`);
const attendre = (condition: string): Promise<boolean> =>
  g.executer(`new Promise((ok) => {
    const voir = () => ((${condition}) ? ok(true) : setTimeout(voir, 10));
    voir();
  })`);
const annuler = (): Promise<void> => g.executer(`document.querySelector('[aria-label="Annuler"]').click()`);
/** Un attribut de ce qui a le focus. */
const choisi = (nom: string): Promise<string | null> => g.executer(`document.activeElement.getAttribute('${nom}')`);
/** Combien de points a le dessin montré. */
const points = (): Promise<number> => g.executer(`document.querySelectorAll('[data-point]').length`);

describe('la grille', () => {
  beforeEach(() => ouvrir());

  it('un clic sur une case vide pose un fil, qu’on annule', async () => {
    const p = pad('lfo1', 'filtre2.coupure');
    expect(await attribut(p, 'aria-pressed')).toBe('false');
    await g.cliquer(...(await g.milieu(p)));
    expect(await attribut(p, 'aria-pressed')).toBe('true');
    expect(await texte(p)).toBe('+25');
    expect(await attribut(p, 'aria-label')).toBe(`${T.grille.croisement('LFO 1', 'Filtre 2', 'Coupure')} : +25 %`);
    // Le détail à droite est le sien.
    expect(await attribut('[aria-label="LFO 1 → Coupure · Filtre 2"]', 'aria-label')).not.toBeNull();
    await annuler();
    expect(await attribut(p, 'aria-pressed')).toBe('false');
  });

  it('glisser dose ; le glissé entier ne fait qu’une annulation', async () => {
    const p = pad('env_filtre', 'filtre1.coupure');
    expect(await texte(p)).toBe('+14');
    const [x, y] = await g.milieu(p);
    await g.glisser([
      [x, y],
      [x, y - 10],
      [x, y - 40],
    ]);
    expect(await texte(p)).toBe('+54');
    await annuler();
    expect(await texte(p)).toBe('+14');
  });

  it('glisser sur une case vide la pose et la dose, d’un seul geste', async () => {
    const p = pad('note', 'ampli.pano');
    const [x, y] = await g.milieu(p);
    await g.glisser([
      [x, y],
      [x, y + 30],
    ]);
    expect(await texte(p)).toBe('−30');
    await annuler();
    expect(await attribut(p, 'aria-pressed')).toBe('false');
  });

  it('Option-clic retire un fil, même pendant qu’une note sonne ; l’annulation le rend', async () => {
    const p = pad('velocite', 'ampli.volume');
    await g.cliquer(...(await g.milieu(p)), 1, { option: true });
    // La Basse sonne : sa quantité revient d'abord à zéro, puis le fil s'en va.
    await attendre(`document.querySelector('${p}').getAttribute('aria-pressed') === 'false'`);
    await annuler();
    expect(await texte(p)).toBe('+30');
  });

  it('au clavier : les flèches vont de case en case, Entrée tape, + dose, Suppr retire', async () => {
    const p = pad('env_filtre', 'filtre1.coupure');
    await g.cliquer(...(await g.milieu(p)));
    await g.touche('ArrowRight');
    expect(await choisi('data-pad')).toBe('env_filtre filtre1.reso');
    await g.touche('ArrowDown');
    await g.touche('ArrowLeft');
    expect(await choisi('data-pad')).toBe('env_mod filtre1.coupure');
    await g.touche('Enter');
    expect(await g.executer('document.activeElement.textContent.trim()')).toBe('+25');
    await g.touche('+');
    expect(await g.executer('document.activeElement.textContent.trim()')).toBe('+27');
    await g.touche('Enter');
    await g.ecrire('-40');
    await g.touche('Enter');
    expect(await g.executer('document.activeElement.textContent.trim()')).toBe('−40');
    // La case cliquée garde le focus : la molette la dose.
    await g.rouler(...(await g.milieu(pad('env_mod', 'filtre1.coupure'))), -40);
    expect(await g.executer('document.activeElement.textContent.trim()')).toBe('−36');
    await g.touche('Delete');
    await attendre(
      `document.querySelector('${pad('env_mod', 'filtre1.coupure')}').getAttribute('aria-pressed') === 'false'`,
    );
  });

  it('les macros sont des sources comme les autres', async () => {
    await g.executer(`document.querySelector('[aria-label="${T.grille.vue}"] button:last-child').click()`);
    expect(await texte('[data-pad="macro1 filtre1.coupure"]')).toBe('');
    await g.cliquer(...(await g.milieu(pad('macro1', 'filtre1.coupure'))));
    expect(await attribut(pad('macro1', 'filtre1.coupure'), 'aria-label')).toBe(
      `${T.grille.croisement('Wobble', 'Filtre 1', 'Coupure')} : +25 %`,
    );
  });
});

describe('le LFO', () => {
  beforeEach(() => ouvrir());

  /** La place à l'écran d'un point (x, y de 0 à 1) du cycle. */
  const place = (x: number, y: number): Promise<[number, number]> =>
    g.executer(`(() => {
      const r = document.querySelector('[data-dessin="lfo2"]').getBoundingClientRect();
      const [haut, bas] = [38, r.height - 20];
      return [r.x + 14 + (r.width - 28) * ${x}, r.y + bas - (bas - haut) * ${y}];
    })()`);

  it('un clic pose un point sur la grille de l’aimant, un glissé le déplace, chacun s’annule', async () => {
    const avant = await points();
    const [x, y] = await place(0.72, 0.9);
    await g.cliquer(x, y);
    expect(await points()).toBe(avant + 1);
    // 0,72 va au seizième : 12/16.
    const nouveau = `[data-point][aria-valuetext^="75"]`;
    expect(await attribut(nouveau, 'aria-valuenow')).toBe('90');
    await g.glisser([await g.milieu(nouveau), await place(0.75, 0.3)]);
    expect(await attribut(nouveau, 'aria-valuenow')).toBe('30');
    await annuler();
    expect(await attribut(nouveau, 'aria-valuenow')).toBe('90');
    await annuler();
    expect(await points()).toBe(avant);
  });

  it('Option-clic retire un point ; Suppr aussi', async () => {
    const avant = await points();
    await g.cliquer(...(await g.milieu('[data-point="0"]')), 1, { option: true });
    expect(await points()).toBe(avant - 1);
    await g.cliquer(...(await g.milieu('[data-point="1"]')));
    await g.touche('Delete');
    expect(await points()).toBe(avant - 2);
    await annuler();
    await annuler();
    expect(await points()).toBe(avant);
  });

  it('passer au dessin part de la forme qu’on avait, d’une seule annulation', async () => {
    await g.executer(`document.querySelector('[aria-label="${T.lfo.choisir}"] button').click()`);
    expect(await points()).toBe(0);
    await g.executer(`document.querySelector('[aria-label="${T.lfo.forme('Carré')}"]').click()`);
    await g.executer(`document.querySelector('[aria-label="${T.lfo.dessiner}"]').click()`);
    expect(await points()).toBe(4);
    expect(await attribut(`[aria-label="${T.lfo.forme('Dessin')}"]`, 'aria-pressed')).toBe('true');
    await annuler();
    expect(await points()).toBe(0);
    expect(await attribut(`[aria-label="${T.lfo.forme('Carré')}"]`, 'aria-pressed')).toBe('true');
  });

  it('le crayon peint des paliers', async () => {
    await g.executer(`document.querySelector('[aria-label="${T.lfo.dessiner}"]').click()`);
    const [a, b] = [await place(0.01, 0.5), await place(0.99, 0.5)];
    await g.glisser([a, b]);
    // Seize cases à la même hauteur : deux points par case.
    expect(await points()).toBe(32);
    expect(await attribut('[data-point="0"]', 'aria-valuenow')).toBe('50');
    expect(await attribut('[data-point="31"]', 'aria-valuenow')).toBe('50');
  });
});

describe('le détail d’un fil et le suiveur', () => {
  beforeEach(() => ouvrir());

  it('le fil choisi se règle et se retire', async () => {
    expect(await attribut('[aria-label="LFO 2 → Coupure"]', 'aria-label')).not.toBeNull();
    const q = '[data-reglage="fil.quantite"] [role="slider"]';
    expect(await attribut(q, 'aria-valuenow')).toBe('38');
    await g.executer(`document.querySelector(${JSON.stringify(q)}).focus()`);
    await g.touche('ArrowUp');
    expect(await texte(pad('lfo2', 'filtre1.coupure'))).toBe('+40');
    await g.executer(`document.querySelector('[aria-label="${T.lien.retirer}"]').click()`);
    await attendre(`document.querySelector('[data-reglage="fil.quantite"]') === null`);
    expect(await attribut(pad('lfo2', 'filtre1.coupure'), 'aria-pressed')).toBe('false');
  });

  it('les bornes se disent dans l’unité du réglage visé, et se tapent ainsi', async () => {
    const m = '[data-reglage="fil.maximum"] [role="slider"]';
    expect(await attribut(m, 'aria-valuetext')).toContain('810\u202fHz');
    await g.cliquer(...(await g.milieu(m)), 2);
    await g.ecrire('2000');
    await g.touche('Enter');
    expect(await attribut(m, 'aria-valuetext')).toContain('2\u202fkHz');
  });

  it('un but du suiveur se dose', async () => {
    const v = '[data-vers="Suiveur vers Volume"] [role="slider"]';
    expect(await attribut(v, 'aria-valuenow')).toBe('-45');
    await g.executer(`document.querySelector(${JSON.stringify(v)}).focus()`);
    await g.touche('ArrowDown');
    expect(await texte(pad('suiveur', 'ampli.volume'))).toBe('−47');
  });

  it('ce qu’il écoute se choisit, et une place libre prend un but', async () => {
    const titre = '.modulation [aria-label^="Suiveur"][aria-haspopup="listbox"]';
    const ecoutee = await texte(titre);
    await g.cliquer(...(await g.milieu(titre)));
    await g.executer(`document.querySelector('[role=option]').click()`);
    expect(await texte(titre)).not.toBe(ecoutee);
    await annuler();
    expect(await texte(titre)).toBe(ecoutee);

    await g.cliquer(...(await g.milieu(pad('suiveur', 'ampli.volume'))), 1, { option: true });
    await attendre(`document.querySelector('[data-vers="Suiveur vers Volume"]') === null`);
    const libre = `[...document.querySelectorAll('.modulation button')].find((b) => b.innerText.includes('—'))`;
    await g.executer(`${libre}.click()`);
    await g.executer(`document.querySelector('[role=option]').click()`);
    expect(await attribut(pad('suiveur', 'osc1.fin'), 'aria-pressed')).toBe('true');
    expect(await texte(pad('suiveur', 'osc1.fin'))).toBe('+1');
  });
});

describe('une fenêtre de n’importe quelle taille', () => {
  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : tout ce qu’on touche est dans la fenêtre, rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `modulation-${l}-${h}.png`), l, h);
    const dehors = await g.executer<
      string[]
    >(`[...document.querySelectorAll('.modulation button, .modulation [role=button], .modulation [role=slider]')]
      .filter((e) => e.checkVisibility({ opacityProperty: true }) && !e.hasAttribute('data-point'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Aucun nom de colonne ne mord sur son voisin, aucune cellule sur la sienne.
    const serres = await g.executer<
      string[]
    >(`[...document.querySelectorAll('.modulation .colonne, .modulation .plaque')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.textContent.trim())`);
    expect(serres).toEqual([]);
  });
});
