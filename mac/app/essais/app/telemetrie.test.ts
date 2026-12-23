// Ce que le moteur dit de plus, à l'écran : les pistes que joue la scène, la baisse des effets de dynamique et du
// limiteur, les LFO et le suiveur, l'onde à chaque étage du fil, le spectre derrière l'Égaliseur. D'abord devant le
// faux moteur de la galerie, message par message ; puis dans l'app entière, avec le vrai.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { IdReglage } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { MIXAGE } from '../../src/interface/textes/mixage';
import { auMorceau, ecrireProjet, Historique, importerProjet, type Adresse } from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { lancerApp, montrerLInterface, vivant, type Lancee } from './lancer';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app');
const DOSSIER = join(BUILD, `telemetrie-${process.pid}`);
const s = JSON.stringify;

describe('devant le faux moteur', () => {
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

  async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', largeur, hauteur);
    expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
  }
  /** Ce que dit le moteur, puis une image. */
  const dire = (...lot: MessageDuMoteur[]): Promise<void> =>
    g.executer(`(async () => {
      window.galerie.dire(${s(lot)});
      await new Promise((ok) => requestAnimationFrame(ok));
    })()`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    g.executer(`document.querySelector(${s(selecteur)})?.getAttribute('${nom}') ?? null`);
  const photo = (nom: string): Promise<void> => g.photographier(join(DOSSIER, `${nom}.png`));

  /** Deux périodes d'une onde, à cette force. */
  const onde = (force: number, harmoniques: number): { points: number[] } => ({
    points: Array.from({ length: 128 }, (_, i) => {
      let v = 0;
      for (let k = 1; k <= harmoniques; k++) v += Math.sin((4 * Math.PI * k * i) / 127) / k;
      return (v * force) / 1.6;
    }),
  });
  const sondes = (tranche: number, ampli: number): MessageDuMoteur => ({
    type: 'sondes',
    tranche,
    etages: [{ points: [] }, onde(0.5, 20), onde(0.5, 4), onde(ampli, 4), onde(ampli, 6), onde(ampli, 6)],
  });
  const modulations = (tranche: number, phase: number, valeur: number, suiveur = 0): MessageDuMoteur => ({
    type: 'modulations',
    tranche,
    phases: [phase, phase, -1, -1],
    valeurs: [valeur, valeur, 0, 0],
    suiveur,
  });

  it('le fil de l’écran Son montre l’onde mesurée, et revient au dessin quand rien ne sonne', async () => {
    await ouvrir('cadre-Main');
    const etage = (nom: string): string => `.fil [data-etage="${nom}"]`;
    const dessin = await attribut(etage('melange'), 'd');
    expect(await attribut(etage('melange'), 'data-mesure')).toBe('false');
    await dire(sondes(0, 0.4));
    await photo('son-mesure');
    for (const nom of ['melange', 'filtres', 'ampli', 'effets'])
      expect(await attribut(etage(nom), 'data-mesure'), nom).toBe('true');
    // L'échelle est la même pour tous : un ampli deux fois plus bas se dessine deux fois plus bas.
    const hauteur = (nom: string): Promise<number> =>
      g.executer(`document.querySelector(${s(etage(nom))}).getBBox().height`);
    const avant = await hauteur('ampli');
    await dire(sondes(0, 0.2));
    expect(await hauteur('ampli')).toBeCloseTo(avant / 2, 0);
    // L'onde d'une autre piste n'est pas la sienne ; et le silence rend le dessin.
    await dire(sondes(1, 0.4));
    expect(await attribut(etage('melange'), 'd')).toBe(dessin);
    await dire(sondes(0, 0.4));
    await dire({ type: 'sondes', tranche: 0, etages: Array.from({ length: 6 }, () => ({ points: [] })) });
    expect(await attribut(etage('melange'), 'd')).toBe(dessin);
  });

  it('un LFO mène le point de la jauge et sa tête de lecture', async () => {
    await ouvrir('cadre-Main');
    const point = (): Promise<number> =>
      g.executer(`Number(/translateX\\(([\\d.]+)%/.exec(
        document.querySelector('[data-reglage="osc3.position"] .course').style.transform)[1])`);
    const repos = await point();
    // Le LFO 2 mène la position de la table, de part et d'autre.
    await dire(modulations(0, 0.25, 1));
    const haut = await point();
    await dire(modulations(0, 0.75, -1));
    const bas = await point();
    expect(haut - repos).toBeCloseTo(14, 0);
    expect(bas - repos).toBeCloseTo(-14, 0);
    expect(await attribut('[data-dessin="lfo1"] [data-tete]', 'data-tete')).toBe('0.7500');
    await photo('son-lfo');
    // Deux cycles à l'écran : repartie du début, la tête passe au second, puis revient au premier.
    const ou = async (phase: number): Promise<number> => {
      await dire(modulations(0, phase, 0));
      return g.executer(`(() => {
        const e = document.querySelector('[data-dessin="lfo1"]').getBoundingClientRect();
        const t = document.querySelector('[data-dessin="lfo1"] [data-tete]').getBoundingClientRect();
        return (t.x + t.width / 2 - e.x - 12) / (e.width - 24);
      })()`);
    };
    for (const [phase, place] of [
      [0.9, 0.45],
      [0.1, 0.55],
      [0.6, 0.8],
      [0.05, 0.025],
    ] as const)
      expect(await ou(phase)).toBeCloseTo(place, 2);
  });

  it('l’écran Modulation : la tête du LFO, le niveau du suiveur, le point du fil', async () => {
    await ouvrir('cadre-Modulation');
    await dire(modulations(1, 0.3, 0.5, 0.6));
    expect(await attribut('[data-dessin="lfo2"] [data-tete]', 'data-tete')).toBe('0.3000');
    expect(await attribut('[data-niveau]', 'data-niveau')).toBe('0.600');
    expect(await attribut('[data-ici]', 'data-ici')).toBe('0.3000');
    await photo('modulation');
    // Une autre piste : rien d'elle ne se montre ici.
    await dire(modulations(0, 0.9, 0, 0.1));
    expect(await attribut('[data-niveau]', 'data-niveau')).toBeNull();
  });

  it('la baisse d’un compresseur emplit son rail, le spectre passe derrière l’Égaliseur', async () => {
    await ouvrir('cadre-Effets');
    // Le dernier emplacement est libre : un Compresseur s'y pose.
    await g.executer(`document.querySelector('[aria-label="Poser Compresseur"]').click()`);
    const rail = '[data-emplacement="7"] [role="meter"]';
    expect(await attribut(rail, 'aria-valuenow')).toBe('0');
    const points = [0, 0, 0, 0, 0, 0, 0, 7.5];
    const tranches = Array.from({ length: 8 }, (_, t) => ({ points: t === 3 ? points : points.map(() => 0) }));
    await dire({ type: 'baisses', tranches, limiteur: 0 });
    expect(await attribut(rail, 'aria-valuenow')).toBe('7.5');
    expect(await attribut(rail, 'aria-valuetext')).toBe('−7,5\u202fdB');
    expect(await attribut(`${rail} .part`, 'style')).toContain('scaleY(0.559');

    const spectre = '[data-emplacement="1"] [data-spectre]';
    const avant = await attribut(spectre, 'd');
    const bandes = Array.from({ length: 64 }, (_, i) => (i === 32 ? -6 : -200));
    await dire({ type: 'spectres', tranches: Array.from({ length: 8 }, () => ({ points: bandes })) });
    const une = await attribut(spectre, 'd');
    expect(une).not.toBe(avant);
    // Une seule bande sonne : une seule barre, à 660 Hz, entre 100 Hz et 1 kHz.
    expect(une?.match(/M/g)).toHaveLength(1);
    await photo('effets');
  });

  it('le Mixage : la scène coupe une piste, le limiteur retient', async () => {
    await ouvrir('cadre-Mixage');
    const eteint = (t: number): Promise<boolean> =>
      g.executer(
        `document.querySelector('[data-tranche="${t}"] section header, [data-tranche="${t}"] .tete').querySelector('.allume') === null`,
      );
    const carte = (t: number): Promise<boolean> =>
      g.executer(`document.querySelectorAll('nav .carte')[${t}].classList.contains('tue')`);
    expect(await carte(1)).toBe(false);
    await dire(
      { type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: Array(8).fill(1) as number[] },
      { type: 'baisses', tranches: [], limiteur: 3 },
    );
    expect(await carte(1)).toBe(true);
    expect(await eteint(1)).toBe(true);
    expect(await attribut('[data-tranche="1"]', 'title')).toBe(CADRE.pistes.parLaScene.coupe);
    // Le bouton Couper est au projet : la scène ne l'enfonce pas.
    expect(await attribut(`[data-tranche="1"] [aria-label="${MIXAGE.tranche.couper('Basse')}"]`, 'aria-pressed')).toBe(
      'false',
    );
    expect(await attribut('[data-tranche="7"] [role="meter"]', 'aria-valuenow')).toBe('3');
    await photo('mixage');
    await ouvrir('cadre-Mixage', 1180, 760);
    await dire({ type: 'baisses', tranches: [], limiteur: 3 });
    await g.photographier(join(DOSSIER, 'mixage-petit.png'), 1180, 760);
  });
});

describe('avec le vrai moteur', () => {
  const ouvertes: Lancee[] = [];
  afterEach(() => {
    for (const app of ouvertes.splice(0)) if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
  });

  /** La démo du côté Atelier, avec de quoi tout faire bouger : un LFO sur la coupure des Accords, le suiveur sur la
   * résonance, un Compresseur et un Égaliseur, un général poussé dans son limiteur, une scène sans les Accords. */
  function projetQuiBouge(): string {
    const h = new Historique(importerProjet(DEMO, DEMO_SDS));
    const regler = (adresse: Adresse, valeur: number): void => void h.faire({ op: 'regler', adresse, valeur });
    const a = (id: IdReglage, valeur: number, rang = 0, tranche = 0): void => regler({ tranche, rang, id }, valeur);
    for (let t = 0; t < 5; t++) a('piste.cote', 1, 0, t);
    a('filtre1.actif', 1);
    a('filtre1.coupure', 1000);
    a('lfo1.forme', 4);
    a('lfo1.synchro', 0);
    a('lfo1.vitesse', 1);
    a('lfo1.depart', 0);
    // Après les fils de l'import, qui font le son de la DS (sa vélocité mène l'ampli).
    const libre = h.projet.pistes[0]?.son.fils.findIndex((f) => f === null) ?? 0;
    const fil = (source: string, cible: string, rang: number): void =>
      void h.faire({
        op: 'poser_fil',
        tranche: 0,
        rang,
        fil: { source, cible, reglages: { 'fil.quantite': 20, 'fil.sens': 1 } },
      });
    fil('lfo1', 'filtre1.coupure', libre);
    fil('suiveur', 'filtre1.reso', libre + 1);
    const effet = (sorte: string, emplacement: number, reglages: Record<string, number>): void =>
      void h.faire({ op: 'poser_effet', tranche: 0, emplacement, effet: { sorte, reglages } });
    effet('compresseur', 0, { 'compresseur.seuil': -35, 'compresseur.taux': 4, 'compresseur.gain': 18 });
    effet('egaliseur', 1, { 'egaliseur.bande2_gain': 6 });
    a('general.plafond', -12, 0, 7);
    a('tranche.volume', 6, 0, 7);
    regler(auMorceau('scene.accords', 1), 0);
    regler(auMorceau('scene.basse', 1), 1);
    regler(auMorceau('morceau.depart'), 0);
    return ecrireProjet(h.projet);
  }

  it('tout ce qu’il dit se voit, et rien ne se calcule quand personne ne regarde', async () => {
    const dossier = join(BUILD, `projets-telemetrie-${process.pid}`);
    rmSync(dossier, { recursive: true, force: true });
    mkdirSync(dossier, { recursive: true });
    const fichier = join(dossier, 'Bouge.atelier');
    writeFileSync(fichier, projetQuiBouge());
    const app = lancerApp('telemetrie-vrai', { ATELIER_RESTE: '1' });
    ouvertes.push(app);
    await app.resultat();
    await montrerLInterface(app, 'ancienne');
    await app.page(`(() => {
      window.recus = [];
      window.atelier.moteur.recevoir((lot) => window.recus.push(...lot));
      window.bouton = (nom) => [...document.querySelectorAll('button')].find(
        (b) => !b.disabled && (b.getAttribute('aria-label') ?? b.innerText.trim().split('\\n')[0]) === nom);
      window.lu = (selecteur, nom) => document.querySelector(selecteur)?.getAttribute(nom) ?? null;
      // Les valeurs différentes qu'une expression a prises, vues à chaque appel.
      window.vues = {};
      window.varie = (cle, valeur, n) => {
        const v = (window.vues[cle] ??= new Set());
        if (valeur !== null && valeur !== undefined) v.add(valeur);
        return v.size >= n;
      };
    })()`);
    const toucher = async (nom: string): Promise<void> => {
      await app.quand(`window.bouton(${s(nom)}) !== undefined`);
      await app.page(`window.bouton(${s(nom)}).click()`);
    };
    const photo = (nom: string): Promise<unknown> =>
      app.demander({ faire: 'capture', chemin: join(app.dossier, `${nom}.png`) });
    /** Attend qu'un attribut ait pris n valeurs : il vit. */
    const vit = (selecteur: string, nom: string, n = 4): Promise<unknown> =>
      app.quand(`window.varie(${s(selecteur + nom)}, window.lu(${s(selecteur)}, ${s(nom)}), ${n})`);
    const onglet = CADRE.onglets.noms;

    await app.demander({ faire: 'dialogues', chemins: [fichier] });
    await app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', metaKey: true }))`);
    await app.quand(`document.body.innerText.includes('Bouge')`);
    await toucher('Accords');
    await toucher(CADRE.barre.lire);

    // L'écran Son : l'onde de chaque étage, la coupure que mène le LFO, sa tête de lecture.
    await toucher(onglet.son);
    for (const etage of ['melange', 'filtres', 'ampli', 'effets'])
      await app.quand(`window.lu('.fil [data-etage="${etage}"]', 'data-mesure') === 'true'`);
    await vit('.fil [data-etage="melange"]', 'd');
    await vit('[data-reglage="filtre1.coupure"] .course', 'style');
    await vit('[data-dessin="lfo1"] [data-tete]', 'data-tete');
    await photo('son');

    await toucher(onglet.modulation);
    await vit('[data-dessin="lfo1"] [data-tete]', 'data-tete');
    await vit('[data-niveau]', 'data-niveau');
    await photo('modulation');

    await toucher(onglet.effets);
    await app.quand(`Number(window.lu('[data-emplacement="0"] [role="meter"]', 'aria-valuenow')) > 1`);
    await vit('[data-emplacement="1"] [data-spectre]', 'd');
    await photo('effets');

    await app.page(`document.querySelector('nav .mixage').click()`);
    await app.quand(`Number(window.lu('[data-tranche="7"] [role="meter"]', 'aria-valuenow')) > 0.5`);
    await photo('mixage');

    // L'écran Pas : la scène 2 coupe les Accords ; leur carte s'éteint, le projet n'a pas de muet.
    await toucher('Accords');
    await toucher(onglet.pas);
    expect(await app.page(`document.querySelectorAll('nav .carte')[0].classList.contains('tue')`)).toBe(false);
    await app.page(`document.querySelectorAll('.scenes .lancer')[1].click()`);
    await app.quand(`document.querySelectorAll('nav .carte')[0].classList.contains('tue')`);
    expect(await app.page(`window.bouton(${s(CADRE.pistes.couper('Accords'))}).getAttribute('aria-pressed')`)).toBe(
      'false',
    );
    await photo('scene');

    // Ici, plus rien n'est demandé : une fois passé ce qui était en route, le moteur ne calcule ni sonde, ni
    // spectre, ni modulation. On compte ses propres messages, pas le temps.
    const position = `window.recus.filter((m) => m.type === 'position').length`;
    await app.page('void (window.recus.length = 0)');
    await app.quand(`${position} > 10`);
    await app.page('void (window.recus.length = 0)');
    await app.quand(`${position} > 30`);
    expect(await app.page(`window.recus.filter((m) => /^(sondes|spectres|modulations)$/.test(m.type)).length`)).toBe(0);
    await toucher(CADRE.barre.arreter);
    expect(app.journal()).not.toMatch(/message refusé|Uncaught/);
    rmSync(dossier, { recursive: true, force: true });
  });
});
