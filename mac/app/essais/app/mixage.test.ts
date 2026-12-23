// L'écran Mixage avec de vrais événements, fenêtre cachée, dans la scène de Mixage.png (galerie) : un fader qui
// bouge le projet et s'annule, des niveaux qui suivent la télémétrie, la chaîne d'effets, couper et écouter
// seule, le côté de tout le morceau, « Exporter les pistes », les spectres demandés puis rendus, et la plus
// petite fenêtre.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage } from '../../src/gen/registre';
import { MIXAGE as T } from '../../src/interface/textes/mixage';

const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `mixage-${process.pid}`);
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
  expect(await g.ouvrir('cadre-Mixage', largeur, hauteur)).toBe(false);
  await g.executer(POSEE);
}

const PISTE = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie', 'Écho', 'Réverbe', 'Général'];
const tranche = (t: number): string => `[data-tranche="${t}"]`;
const fader = (t: number): string => `${tranche(t)} [role="slider"][aria-label="Volume, ${PISTE[t]}"]`;
const bouton = (t: number, etiquette: string): string => `${tranche(t)} button[aria-label="${etiquette}"]`;

const attribut = (selecteur: string, nom: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.getAttribute('${nom}') ?? null`);
const present = (selecteur: string): Promise<boolean> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)}) !== null`);
const texte = (selecteur: string): Promise<string | null> =>
  g.executer(`document.querySelector(${JSON.stringify(selecteur)})?.textContent?.replace(/\\s+/g, ' ').trim() ?? null`);
const volume = async (t: number): Promise<string> =>
  ((await texte(`${tranche(t)} .volume`)) ?? '').replace(/ ?dB$/, '');
const attendre = (condition: string): Promise<boolean> =>
  g.executer(`new Promise((ok) => {
    let n = 0;
    const voir = () => ((${condition}) ? ok(true) : ++n > 400 ? ok(false) : setTimeout(voir, 10));
    voir();
  })`);
const souffler = (): Promise<void> => g.executer('new Promise((ok) => setTimeout(ok, 120))');
const annuler = (): Promise<void> => g.executer(`document.querySelector('[aria-label="Annuler"]').click()`);
const cliquer = async (selecteur: string): Promise<void> => g.cliquer(...(await g.milieu(selecteur)));
/** Clique, dans le menu ouvert, l'option de ce nom. */
const choisir = async (nom: string): Promise<void> => {
  const code = `[...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.trim() === ${JSON.stringify(nom)})`;
  expect(await attendre(`${code} !== undefined`), `l’option « ${nom} »`).toBe(true);
  await g.executer(`${code}.click()`);
};
/** Les effets d'une tranche, dans l'ordre de ses emplacements. */
const chaine = (t: number): Promise<string[]> =>
  g.executer(`[...document.querySelectorAll('${tranche(t)} .effet > span:last-child')].map((e) => e.textContent)`);

/** L'expression qui compte les points verts allumés au vumètre d'une tranche. */
const compteur = (t: number): string => `(() => {
  const c = document.querySelector('${tranche(t)} .niveau canvas');
  // Lu sur une copie faite pour être lue : la toile de l'app n'est pas à relire.
  const copie = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
  const x = copie.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i] < 120 && d[i + 3] > 200) n++;
  return n;
})()`;
const niveaux = (db: number, reste = ''): Promise<void> =>
  g.executer(`window.galerie.dire([{ type: 'niveaux', futs: [], intensite: -14, intensite_morceau: -14,
    vraie_crete: -0.8, ${reste} tranches: Array.from({ length: 8 }, () => ({ crete_g: ${db}, crete_d: ${db},
    rms_g: ${db}, rms_d: ${db} })) }])`);

describe('les curseurs', () => {
  beforeEach(() => ouvrir());

  it('un glissé bouge le volume du projet, et ne fait qu’une annulation', async () => {
    expect(await volume(0)).toBe('−15,5');
    const [x, y] = await g.milieu(fader(0));
    await g.glisser([
      [x, y],
      [x, y - 20],
      [x, y - 45],
    ]);
    expect(await volume(0)).not.toBe('−15,5');
    expect(Number(await attribut(fader(0), 'aria-valuenow'))).toBeGreaterThan(-15.512);
    await annuler();
    expect(await volume(0)).toBe('−15,5');
    // Le même volume dans la carte de la colonne : c'est bien le projet qui a bougé.
    expect(Number(await attribut(fader(0), 'aria-valuenow'))).toBeCloseTo(-15.512, 2);
  });

  it('au clavier, les flèches bougent le volume du général, que ⌘Z défait', async () => {
    expect(await volume(7)).toBe('0,0');
    await g.executer(`document.querySelector('${fader(7)}').focus()`);
    await g.touche('ArrowDown');
    expect(await volume(7)).not.toBe('0,0');
    await annuler();
    expect(await volume(7)).toBe('0,0');
  });
});

describe('la télémétrie', () => {
  beforeEach(() => ouvrir());

  it('les vumètres suivent les niveaux que dit le moteur', async () => {
    const avant = await g.executer<number>(compteur(0));
    expect(avant).toBeGreaterThan(0);
    await niveaux(-60);
    expect(await attendre(`${compteur(0)} === 0`)).toBe(true);
    await niveaux(-6);
    expect(await attendre(`${compteur(0)} > ${avant}`)).toBe(true);
  });

  it('l’intensité et la crête du général, et le morceau suit la position', async () => {
    await niveaux(-20, 'intensite: -23.4,');
    await g.executer(`window.galerie.dire([{ type: 'niveaux', futs: [], intensite: -23.4,
      intensite_morceau: -23.4, vraie_crete: -200, tranches: [] }])`);
    await souffler();
    expect(await texte(`${tranche(7)} .mesure:nth-child(1) .valeur`)).toBe('−23,4LUFS');
    expect(await texte(`${tranche(7)} .mesure:nth-child(2) .valeur`)).toBe('—');

    const tete = (): Promise<number> => g.executer(`Number(document.querySelector('[data-tete]').dataset.tete)`);
    expect(await tete()).toBeCloseTo(33.45 / 64, 3);
    await g.executer(`window.galerie.dire([{ type: 'position', lecture: 1, mesure: 3, temps: 0, pas: 0,
      pas_morceau: 48, accord: 1, scene: 0, scene_suivante: 255, mesure_scene: 3, tempo: 124 }])`);
    await souffler();
    expect(await tete()).toBeCloseTo(48 / 64, 3);
  });

  it('les spectres sont demandés en arrivant, et rendus en partant', async () => {
    const demandes = (): Promise<number[]> =>
      g.executer(`window.atelier.envoyes.filter((m) => m.type === 'ecoute').map((m) => m.spectres)`);
    expect((await demandes()).at(-1)).toBe(1);
    await cliquer('.choisir');
    await souffler();
    expect((await demandes()).at(-1)).toBe(0);
    await cliquer('button.mixage');
    await souffler();
    expect((await demandes()).at(-1)).toBe(1);
  });
});

describe('la chaîne d’effets', () => {
  beforeEach(() => ouvrir());

  it('« + Effet » pose un effet après les autres, qu’on annule', async () => {
    const avant = await chaine(2);
    expect(avant).toEqual(['Filtre', 'Phaser', 'Largeur']);
    await cliquer(bouton(2, T.chaine.ajouter('Arpège')));
    await choisir('Chorus');
    expect(await chaine(2)).toEqual([...avant, 'Chorus']);
    await annuler();
    expect(await chaine(2)).toEqual(avant);
  });

  it('un effet se coupe, monte, descend et se retire, chaque fois annulable', async () => {
    const phaser = bouton(2, T.chaine.nom('Phaser', 'Arpège'));
    await cliquer(phaser);
    await choisir(T.chaine.couper);
    expect(await present(`${tranche(2)} .effet.eteint`)).toBe(true);
    await annuler();
    expect(await present(`${tranche(2)} .effet.eteint`)).toBe(false);

    await cliquer(phaser);
    await choisir(T.chaine.monter);
    expect(await chaine(2)).toEqual(['Phaser', 'Filtre', 'Largeur']);
    await annuler();
    expect(await chaine(2)).toEqual(['Filtre', 'Phaser', 'Largeur']);

    await cliquer(phaser);
    await choisir(T.chaine.descendre);
    expect(await chaine(2)).toEqual(['Filtre', 'Largeur', 'Phaser']);
    await annuler();

    await cliquer(phaser);
    await choisir(T.chaine.retirer);
    expect(await chaine(2)).toEqual(['Filtre', 'Largeur']);
    await annuler();
    expect(await chaine(2)).toEqual(['Filtre', 'Phaser', 'Largeur']);
  });

  it('au clavier : Option ↑ déplace, Suppr retire', async () => {
    const phaser = bouton(2, T.chaine.nom('Phaser', 'Arpège'));
    await g.executer(`document.querySelector('${phaser}').focus()`);
    await g.touche('ArrowUp', { option: true });
    expect(await chaine(2)).toEqual(['Phaser', 'Filtre', 'Largeur']);
    await g.executer(`document.querySelector('${phaser}').focus()`);
    await g.touche('Delete');
    expect(await chaine(2)).toEqual(['Filtre', 'Largeur']);
    await annuler();
    await annuler();
    expect(await chaine(2)).toEqual(['Filtre', 'Phaser', 'Largeur']);
  });

  it('« Ouvrir dans Effets » passe à la piste et à son onglet ; les retours n’ont pas cet écran', async () => {
    await cliquer(bouton(5, T.chaine.nom('Filtre', 'Écho')));
    expect(await attendre(`document.querySelectorAll('[role="option"]').length > 0`)).toBe(true);
    expect(
      await g.executer(`[...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())`),
    ).not.toContain(T.chaine.ouvrir);
    await g.touche('Escape');
    await cliquer(bouton(1, T.chaine.nom('Pompe', 'Basse')));
    await choisir(T.chaine.ouvrir);
    expect(await attendre(`document.querySelector('[data-tranche]') === null`)).toBe(true);
    expect(await g.executer(`document.querySelector('[role="tab"][aria-selected="true"]').textContent.trim()`)).toBe(
      'Effets',
    );
  });
});

describe('les tranches', () => {
  beforeEach(() => ouvrir());

  it('couper et écouter seule, comme la colonne le dit, chacun annulable', async () => {
    const couper = bouton(1, T.tranche.couper('Basse'));
    const seule = bouton(1, T.tranche.seule('Basse'));
    await cliquer(couper);
    expect(await attribut(couper, 'aria-pressed')).toBe('true');
    await annuler();
    expect(await attribut(couper, 'aria-pressed')).toBe('false');
    await cliquer(seule);
    expect(await attribut(seule, 'aria-pressed')).toBe('true');
    // Les autres pistes ne s'entendent plus : leur voyant s'éteint.
    expect(
      await g.executer(`document.querySelector('${tranche(0)} section .nom span:first-child').className`),
    ).not.toMatch(/allume/);
    await annuler();
    expect(await attribut(seule, 'aria-pressed')).toBe('false');
  });

  it('les envois et le pano se règlent comme partout, et s’annulent', async () => {
    const envoi = `${tranche(0)} [data-reglage="tranche.envoi_echo"] [role="slider"]`;
    expect(await attribut(envoi, 'aria-valuenow')).toBe('31');
    await g.executer(`document.querySelector('${envoi}').focus()`);
    await g.touche('ArrowUp');
    expect(Number(await attribut(envoi, 'aria-valuenow'))).toBeGreaterThan(31);
    await annuler();
    expect(await attribut(envoi, 'aria-valuenow')).toBe('31');
  });

  it('« Avant pano », sous les envois de chaque piste : allumé par l’import, coupé d’un clic, annulable', async () => {
    const R = reglage('tranche.envois_avant');
    const bascule = (t: number): string => `${tranche(t)} button[data-reglage="${R.id}"]`;
    const allume = async (t: number): Promise<boolean> => (await attribut(bascule(t), 'aria-checked')) === 'true';
    // Les pistes seulement : ni les retours, ni le général. L'import l'allume pour les quatre instruments de la DS.
    expect(await Promise.all([0, 1, 2, 3, 4].map(allume))).toEqual([true, true, true, true, false]);
    for (const t of [5, 6, 7]) expect(await present(bascule(t))).toBe(false);
    expect(await texte(bascule(0))).toBe(R.nom);
    expect(await attribut(bascule(0), 'title')).toBe(R.note);
    const dits = (): Promise<unknown[]> =>
      g.executer(`window.atelier.envoyes.filter((m) => m.type === 'reglage' && m.id === ${R.code})
        .map((m) => [m.tranche, m.valeur])`);
    const avant = (await dits()).length;
    await cliquer(bascule(1));
    expect(await Promise.all([0, 1].map(allume))).toEqual([true, false]);
    await annuler();
    expect(await allume(1)).toBe(true);
    await cliquer(bascule(4));
    expect(await allume(4)).toBe(true);
    await souffler();
    // Un réglage revenu dans le même envoi ne part qu'une fois : le dernier dit où il en est.
    const suite = (await dits()).slice(avant);
    expect(suite).toContainEqual([1, 1]);
    expect(suite.at(-1)).toEqual([4, 1]);
    // Du côté DS, la console fait ses envois elle-même : la bulle le dit.
    await cliquer(`[aria-label="${T.cote}"] button:nth-child(1)`);
    expect(await attribut(bascule(0), 'title')).toBe(T.ds);
  });

  it('un retour sans son effet dit « Vide » ou le temps de la DS, et un clic le pose', async () => {
    const reverbe = bouton(6, T.chaine.nom('Réverbe', 'Réverbe'));
    await cliquer(reverbe);
    await choisir(T.chaine.retirer);
    expect(await texte(`${tranche(6)} .cellules button .valeur`)).toBe(T.tranche.vide);
    await cliquer(`${tranche(6)} .cellules button`);
    expect((await chaine(6)).sort()).toEqual(['Réverbe', 'Égaliseur'].sort());
    expect(await present(`${tranche(6)} [data-reglage="reverbe.lieu"]`)).toBe(true);
    await annuler();
    await annuler();
    expect(await present(`${tranche(6)} [data-reglage="reverbe.duree"]`)).toBe(true);
  });
});

describe('tout le morceau', () => {
  beforeEach(() => ouvrir());

  const cote = (i: number): string => `[aria-label="${T.cote}"] button:nth-child(${i + 1})`;

  it('DS grise ce que la console n’entend pas, en une seule annulation', async () => {
    expect(await attribut(cote(1), 'aria-checked')).toBe('true');
    expect(await present('.fader.grise')).toBe(false);
    await cliquer(cote(0));
    expect(await attribut(cote(0), 'aria-checked')).toBe('true');
    expect(await g.executer(`document.querySelectorAll('.fader.grise').length`)).toBe(5);
    expect(await attribut(`${tranche(0)} .cellules`, 'title')).toBe(T.ds);
    // Les retours et le général sont toujours à l'Atelier.
    expect(await present(`${tranche(5)} .fader.grise`)).toBe(false);
    await annuler();
    expect(await attribut(cote(1), 'aria-checked')).toBe('true');
    expect(await present('.fader.grise')).toBe(false);
  });

  it('le bout du général : le coupe-continu suit le côté des pistes, et se coupe à la main', async () => {
    const bascule = (id: string): string => `${tranche(7)} button[data-reglage="${id}"]`;
    const allume = async (id: string): Promise<boolean> => (await attribut(bascule(id), 'aria-checked')) === 'true';
    // Les cinq pistes de la scène sont à l'Atelier : la première l'a allumé.
    expect([await allume('general.continu'), await allume('general.limiteur')]).toEqual([true, true]);
    await cliquer(cote(0));
    expect(await allume('general.continu')).toBe(false);
    await annuler();
    expect(await allume('general.continu')).toBe(true);
    for (const id of ['general.continu', 'general.limiteur']) {
      await cliquer(bascule(id));
      expect(await allume(id)).toBe(false);
      await annuler();
      expect(await allume(id)).toBe(true);
    }
  });

  it('« Exporter les pistes » demande un WAV par piste, par les fichiers de l’app', async () => {
    const exporter = `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(T.exporter)})`;
    const desactive = (): Promise<boolean> => g.executer(`${exporter}.disabled`);
    await g.executer(`window.demandes = []; window.atelier.fichiers.exporter = (d) => {
      window.demandes.push(d); return Promise.resolve({ ok: true, chemin: '/faux' }); }; true`);
    await g.executer(`${exporter}.click()`);
    await souffler();
    expect(await g.executer('window.demandes')).toEqual([
      { nom: 'Démo', quoi: 1, format: 0, frequence: 48_000, mesures: 0 },
    ]);
    // Un export à la fois : on attend la fin qu'annonce le moteur.
    expect(await desactive()).toBe(true);
    await g.executer(`window.galerie.dire([{ type: 'export_fini', ok: 1, chemin: '/faux/pistes', texte: '' }])`);
    await souffler();
    expect(await desactive()).toBe(false);

    // Annulé dans le dialogue : le bouton revient, sans rien annoncer.
    await g.executer(
      `window.atelier.fichiers.exporter = () => Promise.resolve({ ok: false, raison: 'annule', detail: '' }); true`,
    );
    await g.executer(`${exporter}.click()`);
    await souffler();
    expect(await desactive()).toBe(false);
  });
});

describe('la plus petite fenêtre', () => {
  it.each([
    [1180, 760],
    [1440, 900],
    [1920, 1200],
  ])('à %i × %i, les huit tranches tiennent entières, rien ne se recouvre', async (largeur, hauteur) => {
    await ouvrir(largeur, hauteur);
    const fautes = await g.executer<string[]>(`(() => {
      const fautes = [];
      const tranches = [...document.querySelectorAll('[data-tranche]')];
      let droite = 0;
      tranches.forEach((t, i) => {
        const r = t.getBoundingClientRect();
        if (r.x < droite - 0.5) fautes.push('tranche ' + i + ' recouvre la précédente');
        droite = r.right;
        if (r.right > ${largeur} || r.bottom > ${hauteur}) fautes.push('tranche ' + i + ' sort de la fenêtre');
        // Le bas de la tranche : volume, couper, écouter seule, entiers et dans la tranche.
        for (const b of t.querySelectorAll('.pied button, .pied .volume, .filet ~ .curseur')) {
          const c = b.getBoundingClientRect();
          if (c.right > r.right + 0.5 || c.bottom > r.bottom + 0.5) fautes.push('tranche ' + i + ' : ' + b.className);
        }
        // Une valeur coupée ne se lit pas.
        for (const v of t.querySelectorAll('.cellules .valeur, .cellules .legende')) {
          if (v.scrollWidth > v.clientWidth + 1 && v.clientWidth > 0) fautes.push('tranche ' + i + ' : ' + v.textContent);
        }
        for (const v of t.querySelectorAll('.bout span')) {
          if (v.scrollWidth > v.clientWidth + 1) fautes.push('tranche ' + i + ' : ' + v.textContent);
        }
        for (const b of t.querySelectorAll('.pied button')) {
          const c = b.getBoundingClientRect();
          if (c.width < 15 || c.height < 15) fautes.push('tranche ' + i + ' : bouton écrasé');
        }
      });
      const main = document.querySelector('main');
      if (main.scrollHeight > main.clientHeight || main.scrollWidth > main.clientWidth) fautes.push('main défile');
      return fautes;
    })()`);
    expect(fautes).toEqual([]);
    await g.photographier(join(DOSSIER, `mixage-${largeur}x${hauteur}.png`), largeur, hauteur);
  });
});
