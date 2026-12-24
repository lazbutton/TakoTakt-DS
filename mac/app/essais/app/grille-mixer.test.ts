// Mixer (S80) : ses huit tranches et sa sortie devant un faux moteur, dans la galerie ; puis, avec le vrai moteur,
// chaque fader, chaque envoi, le pano, couper, écouter seule et le limiteur s'entendent et s'annulent, l'intensité se
// trace pendant le déroulé, et les spectres ne se mesurent que le temps du lieu. Ses zones contre la planche :
// grille-vues.test.ts (-t Mixer). Sa logique sans écran : essais/unitaires/grille-mixer.test.ts.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { MsgNiveaux } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { MIXER } from '../../src/interface/textes/mixer';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import {
  ACCORDS,
  auMorceauDe,
  BASSE,
  BATTERIE,
  ECHO,
  GENERAL,
  MELODIE,
  projetFait,
  regle,
  REVERBE,
  s,
  toutFermer,
} from './parcours';

const T = MIXER;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const NOMS = ['Accords', 'Basse', 'Arpège', 'Mélodie', 'Batterie', 'Écho', 'Réverbe', 'Général'];
const tranche = (t: number): string => `[data-tranche="${t}"]`;
const fader = (t: number): string => `${tranche(t)} [data-reglage="tranche.volume"] [role=slider]`;
const molette = (t: number, id: string): string => `${tranche(t)} [data-reglage="${id}"] [tabindex]`;
const couper = (t: number): string => `${tranche(t)} button${nomme(T.tranche.couper(NOMS[t] ?? ''))}`;
const seule = (t: number): string => `${tranche(t)} button${nomme(T.tranche.seule(NOMS[t] ?? ''))}`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `grille-mixer-${process.pid}`);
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
  async function ouvrir(largeur = 1440, hauteur = 900): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', largeur, hauteur);
    expect(await g.ouvrir('grille-Mixer', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  const cliquer = async (selecteur: string): Promise<void> => g.cliquer(...(await g.milieu(selecteur)));
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const present = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)} !== null`);
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}.innerText.replace(/\\s+/g, ' ').trim()`);
  const valeur = async (selecteur: string): Promise<number> => Number(await attribut(selecteur, 'aria-valuenow'));
  const annuler = (): Promise<void> => cliquer(`header ${nomme(CADRE.barre.annuler)}`);
  const focaliser = (selecteur: string): Promise<unknown> => lire(`${q(selecteur)}.focus()`);
  const dire = (lot: unknown[]): Promise<unknown> =>
    lire(`(async () => {
      window.galerie.dire(${s(lot)});
      await new Promise((ok) => setTimeout(ok, 40));
    })()`);
  const choisir = (option: string): Promise<unknown> =>
    lire(`(async () => {
      const ligne = () => [...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(option)});
      while (ligne() === undefined) await new Promise((ok) => setTimeout(ok, 10));
      ligne().click();
      await new Promise((ok) => requestAnimationFrame(ok));
    })()`);
  /** Les effets d'une tranche, dans l'ordre de ses emplacements. */
  const chaine = (t: number): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${tranche(t)} [data-rang] > span:last-child')].map((e) => e.innerText)`);

  it.each([
    [1180, 760],
    [1440, 760],
    [1280, 800],
    [1920, 1100],
  ])('dans une fenêtre de %i × %i, tout ce qu’on touche est dedans, et rien ne se recouvre', async (l, h) => {
    await ouvrir(l, h);
    await g.photographier(join(DOSSIER, `mixer-${l}-${h}.png`), l, h);
    const dehors = await lire<
      string[]
    >(`[...document.querySelectorAll('button, [role=button], [role=slider], [role=radio], [role=switch]')]
      .filter((e) => e.checkVisibility())
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
        const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e.contains(vu) || vu?.contains(e));
      })
      .map((e) => e.getAttribute('aria-label') ?? e.innerText)`);
    expect(dehors).toEqual([]);
    // Ce qu'on lit sur une tranche se lit en entier, et rien ne sort de sa tranche.
    expect(
      await lire(`(() => {
        const fautes = [];
        for (const t of document.querySelectorAll('[data-tranche]')) {
          const r = t.getBoundingClientRect();
          for (const e of t.querySelectorAll('.nom, .texte, .sous, .valeur, .nombre, .effet > span:last-child, .unite')) {
            if (e.scrollWidth > e.clientWidth && e.clientWidth > 0) fautes.push(t.dataset.tranche + ' : ' + e.innerText);
          }
          for (const e of t.querySelectorAll('.pied button, .rond, .fader, .chaine')) {
            const c = e.getBoundingClientRect();
            if (c.right > r.right + 0.5 || c.left < r.left - 0.5 || c.bottom > r.bottom + 0.5)
              fautes.push(t.dataset.tranche + ' sort : ' + e.className);
          }
        }
        return fautes;
      })()`),
    ).toEqual([]);
    // Chaque carte tient ce qu'elle porte : rien ne la déborde, ni ne défile.
    expect(
      await lire(`[...document.querySelectorAll('.lieu .carte')]
        .filter((c) => c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight)
        .map((c) => c.innerText.slice(0, 20) + ' ' + c.scrollWidth + '/' + c.clientWidth + ' ' + c.scrollHeight + '/' + c.clientHeight)`),
    ).toEqual([]);
  });

  it('huit faders : un glissé suit la souris et fait une seule annulation', async () => {
    await ouvrir();
    for (let t = 0; t < 8; t++) {
      const avant = await valeur(fader(t));
      const [x, y] = await g.milieu(fader(t));
      await g.glisser([
        [x, y],
        [x, y + 15],
        [x, y + 40],
      ]);
      expect(await valeur(fader(t)), NOMS[t]).toBeLessThan(avant);
      await annuler();
      expect(await valeur(fader(t)), NOMS[t]).toBe(avant);
    }
  });

  it('les envois, le pano, la largeur, les réglages des retours et du général : chacun s’annule d’un coup', async () => {
    await ouvrir();
    const reglages: [number, string][] = [
      ...[0, 1, 2, 3, 4].flatMap((t): [number, string][] => [
        [t, 'tranche.envoi_echo'],
        [t, 'tranche.envoi_reverbe'],
        [t, 'tranche.pano'],
        [t, 'tranche.largeur'],
      ]),
      [ECHO, 'echo.temps_pas'],
      [ECHO, 'echo.retour'],
      [ECHO, 'tranche.pano'],
      [ECHO, 'tranche.largeur'],
      [REVERBE, 'reverbe.lieu'],
      [REVERBE, 'reverbe.duree'],
      [REVERBE, 'tranche.pano'],
      [REVERBE, 'tranche.largeur'],
      [GENERAL, 'general.plafond'],
      [GENERAL, 'tranche.largeur'],
    ];
    for (const [t, id] of reglages) {
      const ou = molette(t, id);
      const avant = await valeur(ou);
      await focaliser(ou);
      // Au bout de sa course : d'un côté ou de l'autre, selon d'où l'on part.
      await g.touche('End');
      if ((await valeur(ou)) === avant) await g.touche('Home');
      expect(await valeur(ou), `${NOMS[t]} ${id}`).not.toBe(avant);
      await annuler();
      expect(await valeur(ou), `${NOMS[t]} ${id}`).toBe(avant);
    }
  });

  it('couper, écouter seule, le limiteur et le continu : des bascules, qu’on annule', async () => {
    await ouvrir();
    // Écouter seul le général ne voudrait rien dire : ce bouton-là est grisé, et le dit.
    expect(await lire(`${q(seule(GENERAL))}.disabled`)).toBe(true);
    expect(await attribut(`${tranche(GENERAL)} .seule`, 'title')).toBe(T.tranche.sansSeule);
    for (const t of [0, 1, 2, 3, 4, ECHO, REVERBE, GENERAL]) {
      for (const bouton of t === GENERAL ? [couper(t)] : [couper(t), seule(t)]) {
        expect(await attribut(bouton, 'aria-pressed'), bouton).toBe('false');
        await cliquer(bouton);
        expect(await attribut(bouton, 'aria-pressed'), bouton).toBe('true');
        await annuler();
        expect(await attribut(bouton, 'aria-pressed'), bouton).toBe('false');
      }
    }
    // Écouter seule la mélodie éteint le voyant des autres pistes.
    await cliquer(seule(MELODIE));
    expect(await lire(`${q(tranche(BASSE))}.classList.contains('eteinte')`)).toBe(true);
    expect(await lire(`${q(tranche(MELODIE))}.classList.contains('eteinte')`)).toBe(false);
    await annuler();
    expect(await lire(`${q(tranche(BASSE))}.classList.contains('eteinte')`)).toBe(false);

    // Un retour écouté seul éteint l'autre et les pistes ; une piste écoutée seule avec lui se rallume.
    const eteintes = (): Promise<number[]> =>
      lire(`[...document.querySelectorAll('[data-tranche].eteinte')].map((e) => Number(e.dataset.tranche))`);
    await cliquer(seule(ECHO));
    expect(await eteintes()).toEqual([0, 1, 2, 3, 4, REVERBE]);
    await cliquer(seule(MELODIE));
    expect(await eteintes()).toEqual([0, 1, 2, 4, REVERBE]);
    await annuler();
    await annuler();
    await cliquer(couper(REVERBE));
    await cliquer(couper(GENERAL));
    expect(await eteintes()).toEqual([REVERBE, GENERAL]);
    await annuler();
    await annuler();
    expect(await eteintes()).toEqual([]);

    for (const id of ['general.limiteur', 'general.continu']) {
      const bascule = `${tranche(GENERAL)} button[data-reglage="${id}"]`;
      const avant = await attribut(bascule, 'aria-checked');
      await cliquer(bascule);
      expect(await attribut(bascule, 'aria-checked'), id).not.toBe(avant);
      await annuler();
      expect(await attribut(bascule, 'aria-checked'), id).toBe(avant);
    }
  });

  it('la chaîne : un effet s’ajoute, se coupe, se déplace et se retire ; Option ↑ et Suppr font de même', async () => {
    await ouvrir();
    const depart = ['Filtre', 'Phaser', 'Largeur'];
    expect(await chaine(2)).toEqual(depart);
    const effet = (nom: string, t = 2): string => `${tranche(t)} button${nomme(T.chaine.nom(nom, NOMS[t] ?? ''))}`;
    await cliquer(`${tranche(2)} button${nomme(T.chaine.ajouter('Arpège'))}`);
    await choisir('Chorus');
    expect(await chaine(2)).toEqual([...depart, 'Chorus']);
    await annuler();
    expect(await chaine(2)).toEqual(depart);

    await cliquer(effet('Phaser'));
    await choisir(T.chaine.couper);
    expect(await present(`${tranche(2)} .effet.eteint`)).toBe(true);
    await annuler();
    expect(await present(`${tranche(2)} .effet.eteint`)).toBe(false);

    await cliquer(effet('Phaser'));
    await choisir(T.chaine.monter);
    expect(await chaine(2)).toEqual(['Phaser', 'Filtre', 'Largeur']);
    await annuler();
    await cliquer(effet('Phaser'));
    await choisir(T.chaine.retirer);
    expect(await chaine(2)).toEqual(['Filtre', 'Largeur']);
    await annuler();
    expect(await chaine(2)).toEqual(depart);

    await focaliser(effet('Phaser'));
    await g.touche('ArrowUp', { option: true });
    expect(await chaine(2)).toEqual(['Phaser', 'Filtre', 'Largeur']);
    await focaliser(effet('Phaser'));
    await g.touche('Delete');
    expect(await chaine(2)).toEqual(['Filtre', 'Largeur']);
    await annuler();
    await annuler();
    expect(await chaine(2)).toEqual(depart);

    // « Ouvrir dans Sculpter » : les pistes seulement ; il mène à l'étage des effets de la piste.
    await cliquer(effet('Filtre', ECHO));
    await lire(`new Promise((ok) => {
      const voir = () => (document.querySelector('[role=option]') ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
    expect(await lire(`[...document.querySelectorAll('[role=option]')].map((o) => o.innerText.trim())`)).not.toContain(
      T.chaine.ouvrir,
    );
    await g.touche('Escape');
    await cliquer(effet('Pompe', BASSE));
    await choisir(T.chaine.ouvrir);
    await lire(`new Promise((ok) => {
      const voir = () => (document.querySelector('.fenetre').dataset.lieu === 'sculpter' ? ok(true) : setTimeout(voir, 10));
      voir();
    })`);
  });

  it('les spectres ne sont demandés que le temps du lieu', async () => {
    await ouvrir();
    const demandes = (): Promise<number[]> =>
      lire(`window.mixer.pont.envoyes.filter((m) => m.type === 'ecoute').map((m) => m.spectres)`);
    expect((await demandes()).at(-1)).toBe(1);
    const aller = (nom: string): Promise<unknown> =>
      lire(`(async () => {
        [...document.querySelectorAll('header nav button')].find((b) => b.innerText.trim() === ${s(nom)}).click();
        await new Promise((ok) => setTimeout(ok, 60));
      })()`);
    await aller(FENETRE.lieux.noms.jouer);
    expect((await demandes()).at(-1)).toBe(0);
    await aller(FENETRE.lieux.noms.mixer);
    expect((await demandes()).at(-1)).toBe(1);
  });

  it('la sortie : l’intensité se trace le long du morceau, la crête et le limiteur disent ce que mesure le moteur', async () => {
    await ouvrir();
    const carte = '[data-sortie]';
    const trait = `${carte} .trait`;
    const niveaux = (lufs: number) => ({
      type: 'niveaux',
      tranches: [],
      futs: [],
      intensite: lufs,
      intensite_morceau: lufs,
      vraie_crete: -0.8,
    });
    const deroule = (lecture: number, pas_scene: number) => ({
      type: 'deroule',
      lecture,
      fini: 0,
      scene: 0,
      mesure: 0,
      mesures: 8,
      pas_scene,
      suivante: 1,
      demandee: 0,
      reste: 8,
    });
    // La planche a déjà tracé sa courbe ; arrêté, puis repris du début, il en trace une neuve.
    await dire([deroule(0, 0)]);
    await dire([deroule(1, 0), niveaux(-20)]);
    await dire([deroule(1, 32), niveaux(-16)]);
    const points = ((await attribut(trait, 'd')) ?? '').split(/[ML]/).filter((x) => x !== '');
    expect(points).toHaveLength(2);
    expect(await texte(`${carte} [data-intensite]`)).toBe('−16,0');
    expect(await texte(`${carte} [data-crete]`)).toBe(T.sortie.crete('−0,8').replace(/\s+/g, ' '));
    expect(await present(`${carte} .tete-de-lecture`)).toBe(true);
    // Arrêté : la tête de lecture s'en va, la courbe reste.
    await dire([deroule(0, 32)]);
    expect(await present(`${carte} .tete-de-lecture`)).toBe(false);
    expect(((await attribut(trait, 'd')) ?? '').split(/[ML]/).filter((x) => x !== '')).toHaveLength(2);

    await dire([
      {
        type: 'baisses',
        tranches: Array.from({ length: 8 }, () => ({ points: [0, 0, 0, 0, 0, 0, 0, 0] })),
        limiteur: 3.4,
      },
    ]);
    expect(await texte(`${carte} [data-retient]`)).toBe('−3,4');
    expect(await attribut(`${carte} [role=meter]`, 'aria-valuenow')).toBe('3.4');
    // La largeur : la barre s'ouvre du milieu, et le mot dit ce qu'il en reste en mono.
    const largeur = async (commun: number): Promise<[string | null, string | null, string]> => {
      await dire([{ type: 'largeur', commun }]);
      const barre = `${carte} [data-largeur] [role=meter] > span`;
      return [
        await lire(`${q(barre)}.style.left`),
        await lire(`${q(barre)}.style.width`),
        await texte(`${carte} [data-largeur] .mot`),
      ];
    };
    expect(await largeur(0.4)).toEqual(['20%', '60%', T.sortie.phases.sansTrou]);
    expect(await largeur(-0.5)).toEqual(['0%', '100%', T.sortie.phases.horsPhase]);
    expect(await largeur(1)).toEqual(['50%', '0%', T.sortie.phases.mono]);

    // Le limiteur se coupe aussi d'ici.
    await cliquer(`${carte} [role=radiogroup]${nomme(T.sortie.limiteurFinal)} [role=radio]:first-child`);
    expect(await attribut(`${tranche(GENERAL)} button[data-reglage="general.limiteur"]`, 'aria-checked')).toBe('false');
    await annuler();
    expect(await attribut(`${tranche(GENERAL)} button[data-reglage="general.limiteur"]`, 'aria-checked')).toBe('true');
  });

  it('exporter : par la feuille Exporter, sur le morceau ou sur les pistes ; sans elle, les WAV directement', async () => {
    await ouvrir();
    await lire(`window.demandes = []; window.mixer.pont.fichiers.exporter = (d) => {
      window.demandes.push(d); return Promise.resolve({ ok: true, chemin: '/faux' }); }; true`);
    const exporter = (nom: string): string =>
      `[...document.querySelectorAll('[data-sortie] button')].find((b) => b.innerText.trim() === ${s(nom)})`;
    const feuille = (): Promise<string | null> =>
      lire(`document.querySelector('[data-feuille]')?.dataset.feuille ?? null`);
    // Le format choisi ici est celui de la feuille ; rouvert, il y est encore.
    const formats = (ou: string): Promise<[string, boolean][]> =>
      lire(`[...document.querySelectorAll(${s(ou)})].map((b) => [b.innerText.trim(), b.ariaChecked === 'true'])`);
    const ici = `[data-sortie] ${nomme(T.sortie.format)} [role=radio]`;
    const laBas = `[role=dialog] ${nomme(EXPORTER.format)} [role=radio]`;
    const vingtQuatre = [
      ['WAV 24 bits', true],
      ['WAV 16 bits', false],
    ];
    const seize = vingtQuatre.map(([nom, choisi]) => [nom, !choisi]);
    expect(await formats(ici)).toEqual(vingtQuatre);
    await cliquer(`${ici}:last-child`);
    expect(await formats(ici)).toEqual(seize);
    await lire(`${exporter(T.sortie.morceau)}.click()`);
    await dire([]);
    expect(await formats(laBas)).toEqual(seize);
    await cliquer(`${laBas}:first-child`);
    await g.touche('Escape');
    await dire([]);
    expect(await formats(ici)).toEqual(vingtQuatre);
    await lire(`${exporter(T.sortie.pistes)}.click()`);
    await dire([]);
    if ((await feuille()) !== null) {
      // La feuille Exporter (S70) est là : rien ne part avant qu'on y confirme.
      expect(await feuille()).toBe('exporter');
      expect(await present('[data-choix="pistes"].choisi')).toBe(true);
      await g.touche('Escape');
      await dire([]);
      expect(await feuille()).toBeNull();
      await lire(`${exporter(T.sortie.morceau)}.click()`);
      await dire([]);
      expect(await present('[data-choix="morceau"].choisi')).toBe(true);
      expect(await lire(`window.demandes`)).toEqual([]);
      return;
    }
    // Sans elle, le bouton demande lui-même les WAV (quoi : 1), un export à la fois.
    expect(await lire(`window.demandes.map((d) => [d.quoi, d.format])`)).toEqual([[1, 0]]);
    expect(await lire(`${exporter(T.sortie.morceau)}.disabled`)).toBe(true);
    await dire([{ type: 'export_fini', ok: 1, chemin: '/faux/pistes', texte: '' }]);
    expect(await lire(`${exporter(T.sortie.morceau)}.disabled`)).toBe(false);
    await lire(`${exporter(T.sortie.morceau)}.click()`);
    await dire([]);
    expect(await lire(`window.demandes.map((d) => d.quoi)`)).toEqual([1, 0]);
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  const SCENES = ['scene.accords', 'scene.basse', 'scene.arpege', 'scene.melodie', 'scene.batterie'] as const;
  const FUTS = ['scene.fut1', 'scene.fut2', 'scene.fut3'] as const;
  /** Le morceau des maquettes, dont la première scène est longue et fait tout jouer. */
  const plein = (...plus: Parameters<typeof projetFait>[1]) =>
    projetFait(morceau(), [
      auMorceauDe('scene.cycle', 64, 0),
      ...[...SCENES, ...FUTS].map((id) => auMorceauDe(id, 1, 0)),
      ...plus,
    ]);
  async function mixer(nom: string, projet = plein()): Promise<Grille> {
    const g = await ouvrirLaGrille(nom, { projet });
    await g.mode('complet');
    await g.lieu('mixer');
    return g;
  }
  const appuyer = (g: Grille, selecteur: string): Promise<unknown> => g.app.page(`${q(selecteur)}.click()`);
  /** Les deux voies d'une tranche, au plus fort sur les dix derniers niveaux dits. */
  const voies = async (g: Grille, t: number): Promise<[number, number]> => {
    const dits = (await g.recus('niveaux')).slice(-10) as MsgNiveaux[];
    return [
      Math.max(...dits.map((n) => n.tranches[t]?.crete_g ?? -200)),
      Math.max(...dits.map((n) => n.tranches[t]?.crete_d ?? -200)),
    ];
  };

  it('lire à Mixer lit le morceau ; chaque fader s’entend, et s’annule', async () => {
    const g = await mixer('mixer-faders');
    await g.lire();
    await g.attendre('le morceau', `window.recus.some((m) => m.type === 'deroule' && m.lecture === 1)`);
    for (const t of [ACCORDS, BASSE, MELODIE, BATTERIE, ECHO, REVERBE, GENERAL]) {
      await g.sonne(t);
      await g.touche('Home', {}, fader(t));
      await g.tait(t);
      await g.annuler();
      await g.sonne(t);
    }
    await g.photo('faders');
    await g.sansReproche();
  });

  it('couper et écouter seule s’entendent', async () => {
    const g = await mixer('mixer-couper');
    await g.lire();
    await g.sonne(BASSE);
    await appuyer(g, couper(BASSE));
    await g.tait(BASSE);
    await appuyer(g, couper(BASSE));
    await g.sonne(BASSE);

    await appuyer(g, seule(MELODIE));
    await g.tait(BASSE);
    await g.tait(BATTERIE);
    await g.sonne(MELODIE);
    await g.annuler();
    await g.sonne(BASSE);
    await g.sansReproche();
  });

  it('les envois et le pano s’entendent, et s’annulent', async () => {
    // Plus rien ne part vers les retours : sans effet (le morceau n'en pose pas), ils se taisent aussitôt.
    const sans = [0, 1, 2, 3, 4].flatMap((t) => [
      regle(t, 'tranche.envoi_echo', 0),
      regle(t, 'tranche.envoi_reverbe', 0),
    ]);
    const g = await mixer('mixer-envois', plein(...sans));
    await g.lire();
    await g.sonne(ACCORDS);
    await g.tait(ECHO);
    await g.tait(REVERBE);
    for (const [id, retour] of [
      ['tranche.envoi_echo', ECHO],
      ['tranche.envoi_reverbe', REVERBE],
    ] as const) {
      await g.touche('End', {}, molette(ACCORDS, id));
      await g.sonne(retour);
      await g.annuler();
      await g.tait(retour);
    }

    // Tout à droite : la basse ne sort plus à gauche.
    await g.touche('End', {}, molette(BASSE, 'tranche.pano'));
    await g.attendre(
      'la basse à droite seulement',
      `(() => {
        const dits = window.recus.filter((m) => m.type === 'niveaux').slice(-10);
        const max = (v) => Math.max(...dits.map((n) => n.tranches[1][v]));
        return dits.length === 10 && max('crete_d') > -60 && max('crete_d') - max('crete_g') > 30;
      })()`,
    );
    await g.annuler();
    await g.oublier();
    await g.releves(20);
    const [gauche, droite] = await voies(g, BASSE);
    expect(Math.abs(droite - gauche)).toBeLessThan(6);
    await g.sansReproche();
  });

  it('le limiteur retient un son trop fort, se coupe, et se remet', async () => {
    const g = await mixer('mixer-limiteur', plein(...[0, 1, 2, 3, 4].map((t) => regle(t, 'tranche.volume', 6))));
    await g.lire();
    const retient = `window.recus.filter((m) => m.type === 'baisses').at(-1)?.limiteur`;
    await g.attendre('le limiteur retient', `(${retient}) > 0.5`);
    await g.attendre('l’écran le dit', `${q('[data-retient]')}.innerText.startsWith('−')`);
    await appuyer(g, `${tranche(GENERAL)} button[data-reglage="general.limiteur"]`);
    await g.attendre('il ne retient plus rien', `(${retient}) === 0`);
    await g.oublier();
    await g.releves(30);
    // Sans lui, la crête passe le plafond.
    expect(Math.max(...(await voies(g, GENERAL)))).toBeGreaterThan(-0.3);
    await g.annuler();
    await g.attendre('il retient à nouveau', `(${retient}) > 0.5`);
    await g.photo('limiteur');
    await g.sansReproche();
  });

  it('l’intensité se trace pendant le déroulé ; les spectres ne se mesurent que le temps du lieu', async () => {
    const g = await mixer('mixer-sortie');
    await g.lire();
    const points = `(${q('[data-sortie] .trait')}.getAttribute('d') ?? '').split(/[ML]/).filter((x) => x !== '').length`;
    await g.attendre('la courbe commence', `${points} >= 2`);
    const au_depart = await g.app.page<number>(points);
    await g.attendre('elle avance', `${points} > ${au_depart + 1}`);
    // L'écho et la réverbe du morceau s'ouvrent : la largeur mesurée le dit.
    const mot = q('[data-largeur] .mot');
    await g.attendre('la largeur', `${mot}.innerText === ${s(T.sortie.phases.sansTrou)}`);
    expect(await g.app.page(`${q('[data-sortie] .tete-de-lecture')} !== null`)).toBe(true);
    await g.attendre('une intensité', `${q('[data-intensite]')}.innerText !== '—'`);
    await g.attendre('une crête', `${q('[data-crete]')}.innerText !== ${s(T.sortie.crete('—'))}`);
    await g.attendre('les spectres', `window.recus.some((m) => m.type === 'spectres')`);
    await g.photo('sortie');
    await g.arreter();
    expect(await g.app.page(`${q('[data-sortie] .tete-de-lecture')} === null`)).toBe(true);
    expect(await g.app.page<number>(points)).toBeGreaterThan(au_depart);

    // En complet, la fenêtre nomme Jouer « jouer-complet ».
    await g.lieu('jouer', 'jouer-complet');
    // La demande se retire avec le lieu, mais ce que le moteur a dit juste avant de la lire est encore en chemin. Sur
    // une machine chargée, un dernier « spectres » arrivait après l'oubli : un seul, mesuré dans la queue du morceau
    // (3 passes sur 30 sous six boucles vides, et sur la machine de la CI le 24 décembre 2026). Le moteur, lui, cesse
    // de mesurer dès qu'il lit la demande. La lecture relancée fait la barrière : son message part après le retrait,
    // rien ne le traverse, et le moteur ne dit « lecture » qu'après l'avoir lu ; les lots arrivant entiers et dans
    // l'ordre, rien de ce qu'il a dit avant ne peut plus venir après. Et le morceau qui joue donne de quoi mesurer :
    // des spectres encore demandés viendraient à coup sûr.
    await g.lire();
    await g.oublier();
    await g.releves(30);
    expect(await g.recus('spectres')).toEqual([]);
    await g.sansReproche();
  });
});
