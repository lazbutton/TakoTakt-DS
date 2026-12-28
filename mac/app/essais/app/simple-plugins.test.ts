// Les plugins d'effet du Mac dans l'app (mac/PLAN-SIMPLE.md, S223). Dans la galerie, devant un faux moteur : la liste, la
// rangée, un plugin qui manque, aux six tailles. Puis dans l'app, avec le vrai moteur et le plugin d'essai
// (moteur/essais/plugins/), le seul qui se charge : le poser, l'entendre, le couper, annuler, enregistrer, rouvrir,
// exporter ; sa fenêtre, que rien ne montre ; le retirer du disque ; Settings › Plugins.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-plugins
//
// Aucun plugin de la machine n'est regardé : sans carte son, le moteur ne cherche que dans ATELIER_PLUGINS.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { reglage, type IdReglage } from '../../src/gen/registre';
import { MIXER } from '../../src/interface/textes/mixer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SIMPLE_PLUGINS } from '../../src/interface/textes/simple-plugins';
import {
  appliquer,
  ecrireProjet,
  idDeLaPlace,
  lireProjet,
  pasDe,
  pluginDe,
  projetNeuf,
  valeurDe,
  type Operation,
  type Projet,
} from '../../src/modele';
import { ABSENT, donneUneFoisDePlus, etatDuGain, GAIN, gainDe, MONO, preset } from '../unitaires/plugin-gain';
import { ouvrirCompo, PORTABLE, type Compo } from './compo';
import { MOTEUR } from './lancer';
import { MELODIE, s, toutFermer } from './parcours';
import { COUPES, dans, INATTEIGNABLES } from './son-en-grand';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
const DOSSIER = join(BUILD, 'essais-app', `simple-plugins-g-${process.pid}`);
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const RANGEE = dans('[data-rangee-effets]');
const PASTILLE = (rang: number): string => `${RANGEE} button.effet[data-rang="${rang}"]`;
const AJOUTER = `${RANGEE} button.ajouter`;
const LISTE = '[data-liste-de-plugins]';
const T = MIXER.chaine;
const SINUS = reglage('osc1.onde').choix.indexOf('Sine');

/** Des notes d'un même sinus sur la mélodie, et rien d'autre : le même à chaque tour. */
function morceau(plugin?: { id: string; nom: string; editeur: string; etat: string }): Projet {
  const pas = Array.from({ length: 16 }, (_, i) => pasDe(i % 4 === 0 ? { 'pas.actif': 1, 'pas.note': 60 } : {}));
  const regler = (id: IdReglage, valeur: number): Operation => ({
    op: 'regler',
    adresse: { tranche: MELODIE, rang: 0, id },
    valeur,
  });
  // Un seul oscillateur, en sinus, et des notes qui ont fini avant la suivante : la crête est alors toujours la même. Une
  // scie, ou deux notes qui se recouvrent, la font bouger de plusieurs dB d'une demi-seconde à l'autre, sans aucun plugin.
  const p = [
    { op: 'poser_pas', tranche: MELODIE, rang: 0, pas } as const,
    regler('osc1.onde', SINUS),
    regler('osc2.actif', 0),
    regler('osc3.actif', 0),
  ].reduce((q, o: Operation) => appliquer(q, o).projet, projetNeuf('Plugins'));
  if (plugin === undefined) return p;
  const effet = { sorte: 'plugin', reglages: {}, plugin };
  return appliquer(p, { op: 'poser_effet', tranche: MELODIE, emplacement: 0, effet }).projet;
}

describe('dans la galerie, devant un faux moteur', () => {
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

  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  /** Ce que dirait le moteur. */
  const dire = async (m: Record<string, unknown>): Promise<void> => {
    await lire(`void window.compo.atelier.plugins.prendre(${JSON.stringify(m)})`);
    await image();
  };
  const dit = (rang: number, p: { id: string; nom: string; editeur: string }, presence: number, pourquoi = '') =>
    dire({ type: 'plugin_dit', tranche: MELODIE, emplacement: rang, ...p, presence, retard: 64, pourquoi });
  const cliquer = async (selecteur: string): Promise<void> => {
    await lire(`void ${q(selecteur)}.scrollIntoView({ block: 'nearest' })`);
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const option = async (nom: string): Promise<void> => {
    await lire(`[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)}).click()`);
    await image();
  };
  async function ouvrir([l, h]: readonly [number, number], expert = false): Promise<void> {
    await g.ouvrir('compo-SocleSon', l, h);
    await g.executer(POSEE);
    await lire(`(() => { const { atelier: a, lieux, modes } = window.compo;
      modes.mettreExpert(${expert}); lieux.choisirPiste(${MELODIE});
      a.projet.pistes[${MELODIE}].effets.forEach((e, emplacement) => {
        if (e !== null) a.faire({ op: 'poser_effet', tranche: ${MELODIE}, emplacement, effet: null }); }); })()`);
    await image();
  }
  const TROUVES = [
    { ...ABSENT, id: `${'0'.repeat(31)}1` },
    { id: `${'0'.repeat(31)}2`, nom: 'Decapitator', editeur: 'Soundtoys' },
    { id: `${'0'.repeat(31)}3`, nom: 'Rev PLATE-140', editeur: 'Arturia' },
    { id: `${'0'.repeat(31)}4`, nom: 'Un nom de plugin bien trop long pour sa ligne', editeur: 'Un éditeur' },
    ...Array.from({ length: 40 }, (_, i) => ({
      id: String(100 + i).padStart(32, '0'),
      nom: `Fx ${i + 1}`,
      editeur: 'Zed',
    })),
  ].map((x) => ({ ...x, version: '1', genres: 'Fx', chemin: `/x/${x.nom}.vst3` }));
  const liste = (cherche: number) => ({
    type: 'plugins',
    cherche,
    faits: 12,
    total: 262,
    dossiers: ['/Library/Audio/Plug-Ins'],
    trouves: TROUVES,
    refuses: [{ chemin: '/x/Vieux.vst3', pourquoi: 'It is for Intel Macs only' }],
  });

  it.each(TAILLES)('%i × %i : la liste, un plugin là, un qui manque, un écarté ; rien n’est coupé', async (l, h) => {
    await ouvrir([l, h]);
    await dire(liste(0));
    await cliquer(AJOUTER);
    await option(SIMPLE_PLUGINS.lesTiens);
    expect(await lire(`document.activeElement === ${q(`${LISTE} input`)}`)).toBe(true);
    await dire(liste(1));
    expect(await lire(`${q(`${LISTE} [role=status]`)}.innerText`)).toBe(SIMPLE_PLUGINS.liste.cherche(12, 262));
    await g.photographier(join(DOSSIER, `liste-${l}-${h}.png`), l, h);
    const place = await lire<{ g: number; h: number; d: number; b: number }>(
      `((r) => ({ g: r.left, h: r.top, d: r.right, b: r.bottom }))(${q(LISTE)}.getBoundingClientRect())`,
    );
    expect(place.g).toBeGreaterThanOrEqual(0);
    expect(place.h).toBeGreaterThanOrEqual(0);
    expect(place.d).toBeLessThanOrEqual(l);
    expect(place.b).toBeLessThanOrEqual(h);
    await g.touche('Escape');
    await image();
    expect(await lire(`${q(LISTE)} === null && document.activeElement === ${q(AJOUTER)}`)).toBe(true);

    for (const [i, p] of TROUVES.slice(0, 4).entries())
      await lire(`void window.compo.atelier.plugins.poser(${MELODIE}, ${i}, ${JSON.stringify(p)})`);
    for (const [i, p] of TROUVES.slice(0, 4).entries())
      await dit(i, p, [1, 0, 3, 1][i] ?? 1, i === 2 ? 'It crashed' : '');
    for (const [i, quoi] of ['la', 'manque', 'ecarte', 'long'].entries()) {
      await lire(`void ${q(PASTILLE(i))}.focus()`);
      await image();
      await g.photographier(join(DOSSIER, `${quoi}-${l}-${h}.png`), l, h);
      expect.soft(await lire(INATTEIGNABLES), quoi).toEqual([]);
    }
    await lire(`void ${q(PASTILLE(0))}.focus()`);
    await image();
    expect.soft(await lire(COUPES)).toEqual([]);
  });

  it('au clavier : une lettre cherche, les flèches vont de l’un à l’autre, Entrée pose', async () => {
    await ouvrir(PORTABLE);
    await dire(liste(0));
    await cliquer(AJOUTER);
    await option(SIMPLE_PLUGINS.lesTiens);
    expect(await lire(`document.activeElement.dataset.aide`)).toBe('plugins-liste');
    const vise = (): Promise<string> => lire(`${q(`${LISTE} [aria-selected=true]`)}?.innerText.trim() ?? ''`);
    expect(await vise()).toBe('Rev PLATE-140');
    await g.touche('ArrowDown');
    await image();
    expect(await vise()).toBe('Decapitator');
    await lire(
      `(() => { const i = ${q(`${LISTE} input`)}; i.value = 'echo'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
    await image();
    expect(await vise()).toBe(ABSENT.nom);
    await g.touche('Enter');
    await image();
    expect(await lire(`window.compo.atelier.projet.pistes[${MELODIE}].effets[0].plugin.nom`)).toBe(ABSENT.nom);
    expect(await lire(`${q(LISTE)} === null`)).toBe(true);
    // Rien d'autre n'a pris ces touches : une seule annulation le défait.
    await lire('void window.compo.atelier.annuler()');
    expect(await lire(`window.compo.atelier.projet.pistes[${MELODIE}].effets.every((e) => e === null)`)).toBe(true);
  });

  it('en Expert, la page Effets et une tranche du mixage le portent aussi', async () => {
    await ouvrir(PORTABLE, true);
    await dire(liste(0));
    await lire(`void window.compo.atelier.plugins.poser(${MELODIE}, 0, ${JSON.stringify(TROUVES[0])})`);
    await dit(0, TROUVES[0] ?? ABSENT, 1);
    await cliquer(dans(`${nomme(SCULPTER.fil.nom)} button${nomme(SCULPTER.fil.etages.effets)}`));
    await g.photographier(join(DOSSIER, 'expert.png'), ...PORTABLE);
    expect(await lire(`${q('[data-emplacement="0"] .nom')}.innerText`)).toBe(ABSENT.nom);
    expect(await lire(`${q(dans('[data-plugin="la"] button'))}.innerText.trim()`)).toBe(SIMPLE_PLUGINS.ouvrir);
    expect.soft(await lire(COUPES)).toEqual([]);
    // Un autre à sa place, par la même liste.
    await lire(`void ${q('[data-emplacement="0"] .chevron button')}.click()`);
    await image();
    await lire(`void document.querySelectorAll('[role=option]')[1].click()`);
    await image();
    await option(SIMPLE_PLUGINS.lesTiens);
    await image();
    await option('Decapitator');
    expect(await lire(`window.compo.atelier.projet.pistes[${MELODIE}].effets[0].plugin.nom`)).toBe('Decapitator');
  });
});

describe('avec le vrai moteur et le plugin d’essai', () => {
  afterEach(toutFermer);

  const PLUGINS = join(dirname(MOTEUR), 'plugins');
  let n = 0;
  /** Où l'app cherche ses plugins, et où son moteur garde ce qu'il en sait. */
  const chercherDans = (...dossiers: string[]): Record<string, string> => {
    const garde = join(BUILD, 'essais-app', `simple-plugins-garde-${process.pid}-${++n}`);
    rmSync(garde, { recursive: true, force: true });
    mkdirSync(garde, { recursive: true });
    return { ATELIER_PLUGINS: dossiers.join(':'), ATELIER_PLUGINS_GARDE: garde };
  };

  const versLesEffets = async (c: Compo): Promise<void> => {
    await c.cliquer(`section[data-zone="pistes"] [data-tranche="${MELODIE}"] .choisir`);
    await c.tiroir('son');
    await c.attendre('la rangée', `${q(RANGEE)} !== null`);
  };
  /** Le niveau de la piste, une fois établi : la plus haute crête de quarante relevés neufs, en dB. */
  const niveau = async (c: Compo): Promise<number> => {
    await c.releves(10);
    await c.oublier();
    return c.attendre<number>('quarante relevés', `(window.releves.length >= 40 && window.haut(${MELODIE}, 40))`);
  };
  const etatDans = (p: Projet): string => pluginDe(p, MELODIE, 0)?.etat ?? '';
  /** Un ordre au moteur sans passer par l'app : ce que ferait quelqu'un dans la fenêtre du plugin, sans qu'il le dise. */
  const dansLeDos = (c: Compo, etat: string): Promise<unknown> =>
    c.app.page(`(async () => {
      const { lancement } = await window.atelier.moteur.etat();
      const etat = Uint8Array.from(atob(${s(etat)}), (x) => x.charCodeAt(0));
      return window.atelier.moteur.envoyer(lancement, [{ type: 'plugin_etat', tranche: ${MELODIE}, emplacement: 0, etat }]);
    })()`);
  /** Les pistes exportées en 32 bits flottants ; rend le son de la mélodie. */
  const exporter = async (c: Compo, nom: string): Promise<Float32Array> => {
    const ou = join(c.dossier, nom);
    mkdirSync(ou, { recursive: true });
    await c.oublier();
    await c.app.demander({ faire: 'dialogues', chemins: [ou] });
    const r = await c.app.page(
      `window.atelier.fichiers.exporter({ nom: 'x', quoi: 1, format: 1, frequence: 48000, mesures: 2,
        noms: [{ tranche: ${MELODIE}, nom: 'melodie' }] })`,
    );
    expect(r).toMatchObject({ ok: true });
    await c.attendre('l’export fini', `window.recus.some((m) => m.type === 'export_fini')`);
    expect((await c.recus('export_fini'))[0]).toMatchObject({ ok: 1 });
    expect(readdirSync(ou)).toContain('melodie.wav');
    const o = readFileSync(join(ou, 'melodie.wav'));
    const la = o.indexOf('data', 12, 'latin1');
    const son = o.subarray(la + 8, la + 8 + o.readUInt32LE(la + 4));
    return new Float32Array(Uint8Array.from(son).buffer);
  };
  const efficace = (x: Float32Array): number => 10 * Math.log10(x.reduce((t, v) => t + v * v, 0) / x.length);

  it('posé, il s’entend ; coupé, annulé, enregistré, rouvert : le même son ; l’export le contient', async () => {
    const c = await ouvrirCompo('simple-plugins', PORTABLE, {
      projet: morceau(),
      env: chercherDans(join(PLUGINS, 'essai')),
    });
    await versLesEffets(c);
    await c.lire();
    const nu = await niveau(c);
    const sans = await (await c.arreter(), exporter(c, 'sans'));

    // Par la liste, au clavier.
    await c.cliquer(AJOUTER);
    await c.option(SIMPLE_PLUGINS.lesTiens);
    await c.attendre(
      'les deux plugins d’essai',
      `document.querySelectorAll(${s(`${LISTE} [role=option]`)}).length === 2`,
    );
    await c.app.page(
      `(() => { const i = ${q(`${LISTE} input`)}; i.value = 'gain'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
    await c.attendre('un seul', `document.querySelectorAll(${s(`${LISTE} [role=option]`)}).length === 1`);
    await c.frapper('Enter');
    await c.attendre('le plugin est là', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    expect(await c.app.page(`${q(`${RANGEE} .rangee`)}.getAttribute('aria-label')`)).toBe(GAIN.nom);
    await c.lire();
    expect(Math.abs((await niveau(c)) - nu)).toBeLessThan(0.1);

    // Tourné dans le dos de l'app, à ×0,5 : on l'entend, et enregistrer le relit.
    await dansLeDos(c, etatDuGain(0.25));
    const moitie = await niveau(c);
    expect(moitie - nu).toBeGreaterThan(-6.12);
    expect(moitie - nu).toBeLessThan(-5.92);
    const ecrit = await c.enregistrer('plugin');
    expect(gainDe(etatDans(ecrit.projet))).toBe(0.25);
    expect(ecrit.texte).toContain('"version": 4,');
    console.info(
      `le gain d'essai : ${(moitie - nu).toFixed(3)} dB ; son état : ${etatDans(ecrit.projet).length} caractères`,
    );

    // Coupé, il laisse passer ; l'annulation le rend.
    await c.cliquer(PASTILLE(0));
    await c.option(T.couper);
    expect(Math.abs((await niveau(c)) - nu)).toBeLessThan(0.1);
    await c.annuler();
    expect(Math.abs((await niveau(c)) - moitie)).toBeLessThan(0.1);

    // Exporté : le même morceau, ×0,5, tenu à côté de celui d'avant.
    await c.arreter();
    const avec = await exporter(c, 'avec');
    expect(avec.length).toBe(sans.length);
    expect(efficace(avec) - efficace(sans)).toBeCloseTo(20 * Math.log10(0.5), 2);

    // Retiré, il n'est plus là ; annulé, il revient avec son état.
    await c.cliquer(PASTILLE(0));
    await c.option(T.retirer);
    await c.attendre('plus rien', `${q(PASTILLE(0))} === null`);
    await c.annuler();
    await c.attendre('revenu', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    expect(gainDe(etatDans((await c.enregistrer('revenu')).projet))).toBe(0.25);

    // Rouvert, le même son, et rien à enregistrer.
    await c.ouvrir(ecrit.chemin);
    await versLesEffets(c);
    await c.attendre('là', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    await c.lire();
    expect(Math.abs((await niveau(c)) - moitie)).toBeLessThan(0.1);
    await c.arreter();
    // L'état du morceau lui a été rendu, une fois, à l'octet près.
    expect(etatDans((await c.enregistrer('encore')).projet)).toBe(donneUneFoisDePlus(etatDans(ecrit.projet)));
    await c.sansReproche();
  });

  it('sa fenêtre : ce qu’on y tourne arrive au morceau en une annulation, et revient au plugin', async () => {
    // À ce troisième réglage, sa case se coche toute seule quand sa fenêtre s'ouvre : le gain passe de ×1 à ×0,5.
    const seule = preset(GAIN.id, new Uint8Array(new Float64Array([0.5, 0, 0.015]).buffer));
    const c = await ouvrirCompo('simple-plugins-fenetre', PORTABLE, {
      projet: morceau({ ...GAIN, etat: seule }),
      env: chercherDans(join(PLUGINS, 'essai')),
    });
    await versLesEffets(c);
    await c.attendre('le plugin est là', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    await c.lire();
    const avant = await niveau(c);
    await c.oublier();
    await c.toucher(SIMPLE_PLUGINS.ouvrirLe(GAIN.nom));
    await c.attendre('sa fenêtre est ouverte', `${q(RANGEE)}.innerText.includes(${s(SIMPLE_PLUGINS.etats.ouverte)})`);
    await c.attendre('il a changé', `window.recus.some((m) => m.type === 'plugin_change')`);
    await c.attendre(
      'son état est revenu',
      `window.recus.some((m) => m.type === 'plugin_etat_dit' && m.etat.length > 0)`,
    );
    expect((await niveau(c)) - avant).toBeCloseTo(-6.02, 0);
    const tourne = await c.enregistrer('tourne');
    expect(gainDe(etatDans(tourne.projet))).toBe(0.25);
    await c.annuler();
    expect(Math.abs((await niveau(c)) - avant)).toBeLessThan(0.1);
    expect(gainDe(etatDans((await c.enregistrer('defait')).projet))).toBe(0.5);

    // Elle se ferme avec son emplacement.
    await c.oublier();
    await c.cliquer(PASTILLE(0));
    await c.option(T.retirer);
    await c.attendre('elle est fermée', `window.recus.some((m) => m.type === 'plugin_fenetre' && m.etat === 0)`);
    await c.sansReproche();
  });

  it('un bouton tenu : on le tourne dans sa fenêtre, sa place le suit ; un LFO qui le mène ne s’enregistre pas', async () => {
    // Le même, dont la première place tient le gain, qu'un LFO mène autour de sa valeur.
    const seule = preset(GAIN.id, new Uint8Array(new Float64Array([0.5, 0, 0.015]).buffer));
    const cible = `${idDeLaPlace(0)}@0`;
    const projet = [
      {
        op: 'tenir_bouton',
        tranche: MELODIE,
        emplacement: 0,
        place: 0,
        bouton: { bouton: 0, nom: 'Gain' },
        valeur: 0.5,
      } as const,
      {
        op: 'poser_fil',
        tranche: MELODIE,
        rang: 0,
        fil: { source: 'lfo1', cible, reglages: { 'fil.quantite': 20, 'fil.sens': 1 } },
      } as const,
    ].reduce((p, o: Operation) => appliquer(p, o).projet, morceau({ ...GAIN, etat: seule }));
    const c = await ouvrirCompo('simple-plugins-boutons', PORTABLE, {
      projet,
      env: chercherDans(join(PLUGINS, 'essai')),
    });
    const base = (p: Projet): number => valeurDe(p, { tranche: MELODIE, rang: 0, id: idDeLaPlace(0) });
    await versLesEffets(c);
    await c.attendre('le plugin est là', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    expect((await c.recus('plugin_places')).at(-1)).toMatchObject({ places: [{ place: 0, la: 1, nom: 'Gain' }] });
    await c.lire();
    await c.releves(20);
    await c.oublier();
    await c.toucher(SIMPLE_PLUGINS.ouvrirLe(GAIN.nom));
    await c.attendre('il a tourné', `window.recus.some((m) => m.type === 'plugin_tourne' && m.valeur === 0.25)`);
    await c.attendre(
      'son état est revenu',
      `window.recus.some((m) => m.type === 'plugin_etat_dit' && m.etat.length > 0)`,
    );
    // Pendant que le LFO tourne : la place et l'état ont la même valeur, celle qu'on a tournée.
    const tourne = await c.enregistrer('tourne');
    expect([base(tourne.projet), gainDe(etatDans(tourne.projet))]).toEqual([0.25, 0.25]);
    expect(tourne.texte).toContain('"boutons": [{"bouton": 0, "nom": "Gain"}]');
    // Une seule annulation rend les deux ; le moteur la suit.
    await c.annuler();
    const defait = await c.enregistrer('defait');
    expect([base(defait.projet), gainDe(etatDans(defait.projet))]).toEqual([0.5, 0.5]);
    await c.sansReproche();
  });

  it('retiré du disque, il se dit manquant, le son passe, et rien ne se perd à l’enregistrement', async () => {
    const mien = join(BUILD, 'essais-app', `simple-plugins-mien-${process.pid}`);
    rmSync(mien, { recursive: true, force: true });
    cpSync(join(PLUGINS, 'essai'), mien, { recursive: true });
    const projet = morceau({ ...GAIN, etat: etatDuGain(0.25) });
    const c = await ouvrirCompo('simple-plugins-la', PORTABLE, { projet, env: chercherDans(mien) });
    await versLesEffets(c);
    await c.attendre('le plugin est là', `${q(PASTILLE(0))}?.dataset.plugin === 'la'`);
    await c.lire();
    const avec = await niveau(c);
    await c.arreter();
    const ecrit = await c.enregistrer('avec');
    await toutFermer();

    rmSync(mien, { recursive: true, force: true });
    const sans = await ouvrirCompo('simple-plugins-manque', PORTABLE, {
      projet: lireProjet(ecrit.texte),
      env: chercherDans(mien),
    });
    await versLesEffets(sans);
    await sans.attendre('il manque', `${q(PASTILLE(0))}?.dataset.plugin === 'manque'`);
    expect(await sans.app.page(`${q(PASTILLE(0))}.innerText.trim()`)).toBe(SIMPLE_PLUGINS.manque(GAIN.nom));
    expect(await sans.app.page(`${q(RANGEE)}.innerText`)).toContain(SIMPLE_PLUGINS.etats.manque);
    await sans.photo('manque');
    await sans.lire();
    expect((await niveau(sans)) - avec).toBeCloseTo(6.02, 0);
    await sans.arreter();
    const reecrit = await sans.enregistrer('sans');
    expect(pluginDe(reecrit.projet, MELODIE, 0)).toEqual(pluginDe(ecrit.projet, MELODIE, 0));
    expect({ ...reecrit.projet, ecran: {} }).toEqual({ ...ecrit.projet, ecran: {} });
    // La page Exporter prévient.
    await sans.app.demander({ faire: 'menu', id: 'exporter' });
    await sans.feuille('exporter');
    expect(await sans.app.page(`${q('[data-sans-plugins]')}.innerText`)).toBe(SIMPLE_PLUGINS.export([GAIN.nom]));
    await sans.photo('exporter');
    await sans.sansReproche();
  });

  it('Settings › Plugins : la liste, les dossiers, ce qui a refusé, « Scan again »', async () => {
    const mien = join(BUILD, 'essais-app', `simple-plugins-refus-${process.pid}`);
    rmSync(mien, { recursive: true, force: true });
    cpSync(join(PLUGINS, 'casses', 'Refuse.vst3'), join(mien, 'Refuse.vst3'), { recursive: true });
    const c = await ouvrirCompo('simple-plugins-reglages', PORTABLE, {
      projet: morceau(),
      env: chercherDans(join(PLUGINS, 'essai'), mien),
    });
    await c.app.demander({ faire: 'menu', id: 'reglages' });
    await c.feuille('reglages');
    await c.app.page(
      `[...document.querySelectorAll('[role=radio]')].find((b) => b.innerText.trim() === ${s(SIMPLE_PLUGINS.page.onglet)}).click()`,
    );
    const trouves = `${q('[data-plugins-trouves]')}?.innerText === ${s(SIMPLE_PLUGINS.liste.combien(2))}`;
    await c.attendre('les deux trouvés', trouves);
    const page = await c.app.page<string>(`${q('[data-page="plugins"]')}.innerText`);
    for (const dit of [GAIN.editeur, GAIN.nom, MONO.nom, join(PLUGINS, 'essai'), 'Refuse']) expect(page).toContain(dit);
    await c.photo('reglages');
    await c.oublier();
    await c.toucher(SIMPLE_PLUGINS.page.refaire);
    await c.attendre('la recherche refaite', `window.recus.some((m) => m.type === 'plugins' && m.cherche === 1)`);
    await c.attendre('les deux encore', trouves);
    rmSync(mien, { recursive: true, force: true });
    await c.sansReproche();
  });

  it('un morceau d’avant s’ouvre et se réécrit à l’identique', async () => {
    const projet = morceau();
    const c = await ouvrirCompo('simple-plugins-avant', PORTABLE, {
      projet,
      env: chercherDans(join(PLUGINS, 'essai')),
    });
    const { projet: relu, texte } = await c.enregistrer('avant');
    expect(ecrireProjet({ ...relu, ecran: {} })).toBe(ecrireProjet(projet));
    expect(texte).toContain('"version": 2,');
    await c.sansReproche();
  });
});
