// Ce que le moteur dit de plus, à l'écran : les pistes que joue la scène, la baisse des effets de dynamique et du
// limiteur, les LFO et le suiveur, l'onde à chaque étage du fil, le spectre derrière l'Égaliseur. D'abord devant le
// faux moteur de la galerie, message par message ; puis dans l'app entière, avec le vrai.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { IdReglage } from '../../src/gen/registre';
import { MOUVEMENT } from '../../src/interface/textes/sculpter-mouvement';
import { JOUER } from '../../src/interface/textes/jouer';
import { MIXER } from '../../src/interface/textes/mixer';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { auMorceau, Historique, importerProjet, type Adresse, type Projet, valeurDe } from '../../src/modele';
import type { MessageDuMoteur } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from '../unitaires/demo';
import { ouvrirLaGrille } from './grille';
import { ACCORDS, BASSE, MELODIE, toutFermer } from './parcours';

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app');
const DOSSIER = join(BUILD, `telemetrie-${process.pid}`);
const s = JSON.stringify;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const carte = (rang: number): string => `[data-emplacement="${rang}"] [role=button]`;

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

  const image = (): Promise<unknown> =>
    g.executer('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  async function ouvrir(vue: string, largeur = 1440, hauteur = 900): Promise<void> {
    // Une page neuve à chaque essai : la galerie ne recharge pas quand la vue ne change pas.
    await g.ouvrir('planche', largeur, hauteur);
    expect(await g.ouvrir(vue, largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
    await image();
  }
  /** Ce que dit le moteur, puis une image. */
  const dire = async (...lot: MessageDuMoteur[]): Promise<void> => {
    await g.executer(`window.galerie.dire(${s(lot)})`);
    await image();
  };
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    g.executer(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const choisir = async (nom: string): Promise<void> => {
    await g.executer(
      `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)}).click()`,
    );
    await image();
    await new Promise((ok) => setTimeout(ok, 30));
    await image();
  };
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
    phases: [phase, phase, phase, -1],
    valeurs: [valeur, valeur, valeur, valeur],
    suiveur,
  });

  it('le fil de Sculpter montre l’onde mesurée, pas celle d’une autre piste, et revient au dessin sans son', async () => {
    await ouvrir('grille-Sculpter');
    const mesures = (): Promise<string[]> =>
      g.executer(`[...document.querySelectorAll('.fil svg[data-mesure]')].map((e) => e.dataset.mesure)`);
    const trace = (): Promise<string[]> =>
      g.executer(`[...document.querySelectorAll('.fil svg[data-mesure] path')].map((e) => e.getAttribute('d'))`);
    const hauteur = (rang: number): Promise<number> =>
      g.executer(`document.querySelectorAll('.fil svg[data-mesure] path')[${rang}].getBBox().height`);
    const muet = {
      type: 'sondes' as const,
      tranche: MELODIE,
      etages: Array.from({ length: 6 }, () => ({ points: [] })),
    };
    await dire(muet);
    const dessin = await trace();
    expect(await mesures()).not.toContain('true');
    await dire(sondes(MELODIE, 0.4));
    await photo('son-mesure');
    expect(await mesures()).toEqual(['true', 'true', 'true', 'true', 'false']);
    // L'échelle est la même pour tous : un ampli deux fois plus bas se dessine deux fois plus bas.
    const avant = await hauteur(2);
    await dire(sondes(MELODIE, 0.2));
    expect(await hauteur(2)).toBeCloseTo(avant / 2, 0);
    // L'onde d'une autre piste n'est pas la sienne ; et le silence rend le dessin.
    await dire(sondes(BASSE, 0.4));
    expect(await trace()).toEqual(dessin);
    await dire(sondes(MELODIE, 0.4));
    await dire(muet);
    expect(await trace()).toEqual(dessin);
  });

  it('un LFO mène le point de la jauge', async () => {
    await ouvrir('grille-Sculpter');
    // Le LFO 2 mène la résonance, de part et d'autre.
    await g.executer(`(() => {
      const a = window.sculpter.atelier;
      const fils = a.projet.pistes[${MELODIE}].son.fils;
      a.faire({ op: 'poser_fil', tranche: ${MELODIE}, rang: fils.findIndex((f) => f === null),
        fil: { source: 'lfo2', cible: 'filtre1.reso', reglages: { 'fil.quantite': 10, 'fil.sens': 1 } } });
    })()`);
    await image();
    const point = (): Promise<number> =>
      g.executer(`Number(/translateX\\(([\\d.]+)%/.exec(
        document.querySelector('[data-reglage="filtre1.reso"] .course').style.transform)[1])`);
    await dire(modulations(MELODIE, 0.25, 0));
    const repos = await point();
    await dire(modulations(MELODIE, 0.25, 1));
    const haut = await point();
    await dire(modulations(MELODIE, 0.75, -1));
    const bas = await point();
    expect(haut - repos).toBeGreaterThan(5);
    expect(bas - repos).toBeCloseTo(repos - haut, 0);
    await photo('son-lfo');
  });

  it('Mouvement : la tête du LFO sur son dessin, le niveau du suiveur', async () => {
    await ouvrir('grille-SculpterMouvement');
    await dire(modulations(MELODIE, 0.75, -1));
    expect(await attribut('[data-dessin="lfo1"] [data-tete]', 'data-tete')).toBe('0.7500');
    // Deux cycles à l'écran : la tête est à sa phase dans le premier.
    const ou = async (phase: number): Promise<number> => {
      await dire(modulations(MELODIE, phase, 0));
      return g.executer(`(() => {
        const e = ${q('[data-dessin="lfo1"]')}.getBoundingClientRect();
        const t = ${q('[data-dessin="lfo1"] [data-tete]')}.getBoundingClientRect();
        return (t.x + t.width / 2 - e.x - 10) / (e.width - 20);
      })()`);
    };
    for (const phase of [0.9, 0.1, 0.6, 0.05]) expect(await ou(phase)).toBeCloseTo(phase / 2, 2);
    // Le suiveur, au choix sur l'écran de la quatrième rangée.
    await cliquer(`.rangee ${nomme(MOUVEMENT.enveloppe.autre)}`);
    await choisir(MOUVEMENT.enveloppe.menu[3] ?? '');
    await dire(modulations(MELODIE, 0.3, 0.5, 0.6));
    expect(await attribut('[data-niveau]', 'data-niveau')).toBe('0.600');
    await photo('modulation');
    // Une autre piste : rien d'elle ne se montre ici.
    await dire(modulations(BASSE, 0.9, 0, 0.1));
    expect(await attribut('[data-niveau]', 'data-niveau')).not.toBe('0.100');
  });

  it('la baisse d’un compresseur emplit son rail, le spectre passe derrière l’Égaliseur', async () => {
    await ouvrir('grille-SculpterEffets');
    const spectre = '.sculpter .page [data-spectre]';
    const avant = await attribut(spectre, 'd');
    const bandes = Array.from({ length: 64 }, (_, i) => (i === 32 ? -6 : -200));
    await dire({ type: 'spectres', tranches: Array.from({ length: 8 }, () => ({ points: bandes })) });
    const une = await attribut(spectre, 'd');
    expect(une).not.toBe(avant);
    // Une seule bande sonne : une seule barre.
    expect(une?.match(/M/g)).toHaveLength(1);
    await photo('effets');

    // Le dernier emplacement : un Compresseur s'y pose.
    await cliquer(carte(7));
    await choisir('Compressor');
    // Son rail est sur le grand écran de l'effet choisi.
    const rail = '.sculpter .page [role="meter"]';
    expect(await attribut(rail, 'aria-valuenow')).toBe('0');
    const points = [0, 0, 0, 0, 0, 0, 0, 7.5];
    const tranches = Array.from({ length: 8 }, (_, t) => ({
      points: t === MELODIE ? points : points.map(() => 0),
    }));
    await dire({ type: 'baisses', tranches, limiteur: 0 });
    expect(await attribut(rail, 'aria-valuenow')).toBe('7.5');
    expect(await attribut(rail, 'aria-valuetext')).toBe('−7.5\u202fdB');
    expect(await attribut(`${rail} .part`, 'style')).toContain('scaleY(0.559');
  });

  it('Mixer : la scène coupe une piste, sans enfoncer Couper', async () => {
    await ouvrir('grille-Mixer');
    const eteinte = (t: number): Promise<boolean> =>
      g.executer(`${q(`section[data-tiroir="mixage"] [data-tranche="${t}"]`)}.classList.contains('eteinte')`);
    expect(await eteinte(BASSE)).toBe(false);
    await dire({ type: 'jouent', pistes: [1, 0, 1, 1, 1], futs: Array(8).fill(1) as number[] });
    expect(await eteinte(BASSE)).toBe(true);
    expect(await eteinte(ACCORDS)).toBe(false);
    // Le bouton Couper est au projet : la scène ne l'enfonce pas.
    expect(await attribut(nomme(COMPO_PISTES.couper('Bass')), 'aria-pressed')).toBe('false');
    await photo('mixage');
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** La démo du côté Atelier, avec de quoi tout faire bouger : un LFO sur la coupure des Accords, le suiveur sur la
   * résonance, un Compresseur et un Égaliseur, un général poussé dans son limiteur, une scène sans les Accords. */
  function projetQuiBouge(): Projet {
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
    return h.projet;
  }

  it('tout ce qu’il dit se voit, et rien ne se calcule quand personne ne regarde', async () => {
    const g = await ouvrirLaGrille('telemetrie-vrai', { projet: projetQuiBouge(), expert: true });
    await g.app.page(`(() => {
      window.lu = (selecteur, nom) => document.querySelector(selecteur)?.getAttribute(nom) ?? null;
      // Les valeurs différentes qu'une expression a prises, vues à chaque appel.
      window.vues = {};
      window.varie = (cle, valeur, n) => {
        const v = (window.vues[cle] ??= new Set());
        if (valeur !== null && valeur !== undefined) v.add(valeur);
        return v.size >= n;
      };
    })()`);
    /** Attend qu'un attribut ait pris n valeurs : il vit. */
    const vit = (selecteur: string, nom: string, n = 4): Promise<unknown> =>
      g.attendre(
        `${selecteur} vit`,
        `window.varie(${s(selecteur + nom)}, window.lu(${s(selecteur)}, ${s(nom)}), ${n})`,
      );
    const cliquer = (selecteur: string): Promise<unknown> => g.app.page(`${q(selecteur)}.click()`);
    const page = async (etage: string, voulue: string): Promise<void> => {
      await g.app.page(
        `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(etage)})).click()`,
      );
      await g.attendre(`la page ${voulue}`, `${q('.sculpter.grand')}.dataset.page === ${s(voulue)}`);
    };

    await g.lieu('composer');
    await g.choisir(ACCORDS);
    await g.lire();

    // Sculpter : l'onde de chaque étage, la coupure que mène le LFO.
    await g.lieu('sculpter');
    await page(SCULPTER.fil.etages.filtres, 'filtres');
    await g.attendre('quatre ondes mesurées', `document.querySelectorAll('.fil svg[data-mesure=true]').length === 4`);
    await vit('.fil svg[data-mesure=true] path', 'd');
    await vit('[data-reglage="filtre1.coupure"] .course', 'style');
    await g.photo('son');

    // La tête de lecture du LFO, puis le niveau du suiveur.
    await page(SCULPTER.fil.etages.mouvement, 'mouvement');
    await vit('[data-dessin="lfo1"] [data-tete]', 'data-tete');
    await cliquer(`.rangee ${nomme(MOUVEMENT.enveloppe.autre)}`);
    await g.app.page(
      `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(MOUVEMENT.enveloppe.menu[3] ?? '')}).click()`,
    );
    await vit('[data-niveau]', 'data-niveau');
    await g.photo('modulation');

    await page(SCULPTER.fil.etages.effets, 'effets');
    await cliquer(carte(0));
    await g.attendre(
      'le compresseur retient',
      `Number(window.lu('.sculpter .page [role="meter"]', 'aria-valuenow')) > 1`,
    );
    await cliquer(carte(1));
    await g.attendre('l’Égaliseur', `${q('.sculpter .page [data-spectre]')} !== null`);
    await vit('.sculpter .page [data-spectre]', 'd');
    await g.photo('effets');

    await g.lieu('mixer');
    // Ce qui sort se lit dans le volet du général, que son nom ouvre : il n'est qu'à Expert (mac/PLAN-SIMPLE.md, S214).
    await g.expert(true);
    await cliquer('section[data-tiroir="mixage"] [data-tranche="7"] button.nom');
    const limiteur = `section[data-tiroir="mixage"] [role="meter"][aria-label="${MIXER.sortie.retient}"]`;
    await g.attendre('le limiteur retient', `Number(window.lu(${s(limiteur)}, 'aria-valuenow')) > 0.5`);
    await g.photo('mixage');
    await g.expert(false);

    // La scène 2 coupe les Accords : leur tête s'éteint, le projet n'a pas de muet.
    await g.lieu('jouer');
    const muette = `${q(nomme(JOUER.matrice.choisir('Chords')))}.classList.contains('muette')`;
    expect(await g.app.page(muette)).toBe(false);
    await cliquer('[data-scene="1"] button[aria-pressed]');
    await g.attendre('les Accords coupés par la scène', muette);
    await g.photo('scene');

    // À Composer, simple, plus rien n'est demandé : une fois passé ce qui était en route, le moteur ne calcule ni
    // sonde, ni spectre, ni modulation. On compte ses propres messages, pas le temps.
    await g.lieu('composer');
    const position = `window.recus.filter((m) => m.type === 'position').length`;
    await g.app.page('void (window.recus.length = 0)');
    await g.attendre('des positions', `${position} > 10`);
    await g.app.page('void (window.recus.length = 0)');
    await g.attendre('d’autres positions', `${position} > 30`);
    expect(await g.app.page(`window.recus.filter((m) => /^(sondes|spectres|modulations)$/.test(m.type)).length`)).toBe(
      0,
    );
    const { projet } = await g.enregistrer('après');
    expect(valeurDe(projet, { tranche: ACCORDS, rang: 0, id: 'tranche.muet' })).toBe(0);
    await g.arreter();
    await g.sansReproche();
  });
});
