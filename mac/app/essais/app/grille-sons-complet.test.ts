// La feuille des sons en grand (S81) : au clavier et à la souris devant un faux moteur, puis, avec le vrai, qu'écouter
// n'écrit rien, qu'annuler rend le son d'avant, que choisir ne fait qu'une annulation, et que Varier, Croiser et
// « Garder » font ce qu'ils font dans la Sonothèque. Sa zone contre la planche : grille-vues.test.ts (la vue
// « SonsComplet »).
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { CADRE } from '../../src/interface/textes/cadre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SONS_COMPLET as T } from '../../src/interface/textes/sons-complet';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { appliquer, lireFichierSon, sonDeLaPiste, varier, type FichierSon, type Projet } from '../../src/modele';
import { SON_EN_GRAND } from './compo';
import { morceau, ouvrirLaGrille, type Grille } from './grille';
import { MELODIE, s, toutFermer } from './parcours';

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille="sons-complet"]';
const CHAMP = `${FEUILLE} input`;
const CROISER = `${FEUILLE} [data-croiser]`;
const CARTE = `${FEUILLE} .carte-des-sons`;
/** La zone du son, à droite de la grille : le son de la piste choisie. */
const SON = 'section[data-zone="son"]';
/** La grande feuille n'est qu'à Expert : on y va par le nom du son en tête de la grille, puis « The map ». */
const NOM_EN_TETE = 'section[data-zone="grille"] button.son';
const PAR_LA_CARTE = '[data-feuille="sons"] [data-aide="sons-carte"]';
const choisirDans = (tranche: number): string => `section [data-tranche="${tranche}"] .choisir`;
const [MELODIE_T, BATTERIE_T] = [3, 4];
const tuile = (id: string): string => `${FEUILLE} [data-son="${id}"]`;
const point = (id: string): string => `${FEUILLE} [data-point="${id}"]`;
const rayon = (r: string): string => `${FEUILLE} [data-rayon="${r}"]`;
const variation = (n: number): string => `${FEUILLE} [data-variation="${n}"]`;
const coin = (n: number): string => `${FEUILLE} [data-coin="${n}"]`;
const curseur = (nom: string): string => `${FEUILLE} [data-curseur="${nom}"]`;
/** Un bouton de la feuille, par son texte. */
const bouton = (nom: string): string =>
  `[...document.querySelectorAll('${FEUILLE} button')].find((b) => (b.getAttribute('aria-label') ?? b.innerText.trim()) === ${s(nom)})`;
/** Le son de ce fichier de mac/sons. */
const sonDUsine = (id: string): FichierSon =>
  lireFichierSon(readFileSync(join(import.meta.dirname, '../../../sons', `${id}.json`), 'utf8'));
/** Ce qui doit être là : sinon l'essai s'arrête en disant quoi. */
function la<X>(x: X | undefined, quoi: string): X {
  if (x === undefined) throw new Error(`rien : ${quoi}`);
  return x;
}
/** La Mélodie du morceau une fois ce son chargé, comme le fait la Sonothèque. */
const chargee = (
  projet: Projet,
  id: string,
  son: FichierSon,
  garderLeFader: boolean,
): Projet['pistes'][number]['son'] =>
  la(
    appliquer(projet, operationCharger(projet, MELODIE, id, son, garderLeFader).operation).projet.pistes[MELODIE],
    'la piste',
  ).son;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(
    import.meta.dirname,
    '..',
    '..',
    '..',
    'build',
    'essais-app',
    `grille-sons-complet-${process.pid}`,
  );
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

  const lire = <X>(code: string): Promise<X> => g.executer<X>(code);
  const quand = (expression: string): Promise<unknown> =>
    lire(`new Promise((ok, non) => {
      let k = 0;
      const voir = () => {
        let v; try { v = (${expression}); } catch { v = false; }
        if (v) ok(true); else if (++k > 800) non(new Error(${s(expression)})); else setTimeout(voir, 10);
      };
      voir();
    })`);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)))');
  const cliquer = async (selecteur: string, fois = 1): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y, fois);
  };
  const texte = (selecteur: string): Promise<string> => lire(`${q(selecteur)}?.innerText.trim() ?? ''`);
  const attribut = (selecteur: string, nom: string): Promise<string | null> =>
    lire(`${q(selecteur)}?.getAttribute(${s(nom)}) ?? null`);
  const tenue = (): Promise<string | null> =>
    lire(`${q(`${FEUILLE} [data-son][aria-pressed="true"]`)}?.dataset.son ?? null`);
  const tuiles = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.dataset.son)`);
  const points = (): Promise<string[]> =>
    lire(`[...document.querySelectorAll('${FEUILLE} [data-point]')].map((b) => b.dataset.point)`);
  const nomDuSon = (): Promise<string> => texte(`${SON} .nom`);
  const annulable = (): Promise<boolean> => lire(`!${q(`header [aria-label=${s(CADRE.barre.annuler)}]`)}.disabled`);
  const annuler = (): Promise<void> => cliquer(`header [aria-label=${s(CADRE.barre.annuler)}]`);
  const attendreLaTuile = async (id: string): Promise<void> => {
    await quand(
      `${q(tuile(id))}?.getAttribute('aria-pressed') === 'true' && ${q(tuile(id))}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`,
    );
  };
  /** Le nom du son que la fiche du haut montre : celui qu'on écoute, sinon celui de la piste. */
  const nomRegarde = (): Promise<string> => texte(`${FEUILLE} .son .nom`);
  const regarde = (nom: string): Promise<unknown> => quand(`${q(`${FEUILLE} .son .nom`)}.textContent === ${s(nom)}`);

  /** La fenêtre en Expert sur la Mélodie du morceau (ou une autre piste), puis la grande feuille (par la carte, ou
   * ouverte pour varier, comme le fait « Varier » du son en grand) : la recherche a le focus. */
  async function ouvrir(
    tranche = MELODIE_T,
    largeur = 1440,
    hauteur = 900,
    pour: 'carte' | 'varier' = 'carte',
  ): Promise<void> {
    expect(await g.ouvrir('grille-SocleMelodie', largeur, hauteur)).toBe(false);
    await g.executer(POSEE);
    await lire(`void window.compo.modes.mettreExpert(true)`);
    if (tranche !== MELODIE_T) await lire(`${q(choisirDans(tranche))}.click()`);
    await quand(`${q(choisirDans(tranche))}.ariaPressed === 'true'`);
    if (pour === 'carte') {
      // Un kit y va par le son en grand : son nom à lui ouvre la vue des kits.
      const nom = tranche === BATTERIE_T ? SON_EN_GRAND : NOM_EN_TETE;
      if (tranche === BATTERIE_T) await lire(`void window.compo.modes.ouvrirTiroir('son')`);
      await quand(`${q(nom)} !== null`);
      await lire(`${q(nom)}.click()`);
      await quand(`${q(PAR_LA_CARTE)} !== null`);
      await lire(`${q(PAR_LA_CARTE)}.click()`);
    } else await lire(`void window.compo.lieux.ouvrir('sons-complet', 'varier')`);
    await quand(`document.activeElement === ${q(CHAMP)}`);
  }

  it('« The map » l’ouvre : le son de la piste, les familles, les tuiles, la carte, la recherche', async () => {
    await ouvrir();
    expect(await texte(`${FEUILLE} h2`)).toBe(T.titre);
    expect(await texte(`${FEUILLE} header`)).toContain(T.pour(MELODIE, 'Lead chant'));
    expect(await nomRegarde()).toBe('Lead chant');
    expect(await attribut(rayon('solos'), 'aria-pressed')).toBe('true');
    expect(await texte(`${rayon('tous')} .compte`)).toBe('294');
    expect(await lire(`${q(rayon('kits'))}.disabled`)).toBe(true);
    expect(await tenue()).toBeNull();
    // La carte montre un point par son de la piste, versions poussées dans leur fiche, les kits à part.
    await cliquer(rayon('tous'));
    const liste = await tuiles();
    expect((await points()).sort()).toEqual([...liste].sort());
    expect(await texte(`${FEUILLE} .titre-carte`)).toContain(T.voisins(liste.length));
    // La barre reste entière : la feuille commence sous elle.
    expect(await lire(`${q(`${FEUILLE} .complet`)}.getBoundingClientRect().top`)).toBeGreaterThanOrEqual(52);
    await g.photographier(join(DOSSIER, 'ouverture.png'));
  });

  it('les 294 sons s’y trouvent : les instruments ici, leur version poussée dans leur fiche, les kits à la batterie', async () => {
    await ouvrir();
    await cliquer(rayon('tous'));
    const instruments = await tuiles();
    const doubles = await lire<number>(
      `(async () => { let n = 0;
        for (const b of document.querySelectorAll('${FEUILLE} [data-son]')) {
          b.click();
          while (${q(`${FEUILLE} .son .nom`)}.textContent !== b.getAttribute('aria-label'))
            await new Promise((ok) => setTimeout(ok, 5));
          if (${q(`${FEUILLE} .son [role=radiogroup]`)} !== null) n++;
        }
        return n; })()`,
    );
    await ouvrir(BATTERIE_T);
    const kits = await tuiles();
    expect(await points()).toHaveLength(kits.length);
    expect(instruments.length + doubles + kits.length).toBe(294);
  });

  it('les flèches écoutent, rangée de trois tuiles ; la recherche garde le focus', async () => {
    await ouvrir();
    const liste = await tuiles();
    const depart = liste.indexOf('solos/lead_chant');
    expect(depart).toBeGreaterThanOrEqual(0);
    await g.touche('ArrowRight');
    await attendreLaTuile(la(liste[depart + 1], 'la tuile'));
    await g.touche('ArrowDown');
    await attendreLaTuile(la(liste[depart + 4], 'la tuile'));
    await g.touche('ArrowUp');
    await attendreLaTuile(la(liste[depart + 1], 'la tuile'));
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    expect(await nomDuSon()).toBe('Banjo');
    expect(await lire(`document.activeElement === ${q(CHAMP)}`)).toBe(true);
  });

  it('la carte : un clic écoute, les flèches vont de ce côté, deux clics choisissent, une seule annulation', async () => {
    await ouvrir();
    await cliquer(point('solos/banjo'));
    await regarde('Banjo');
    expect(await nomDuSon()).toBe('Banjo');
    expect(await lire(`document.activeElement === ${q(CARTE)}`)).toBe(true);
    // Une flèche : un autre son, qui devient le centre du cercle.
    await g.touche('ArrowRight');
    await quand(`${q(`${FEUILLE} .son .nom`)}.textContent !== 'Banjo'`);
    const voisin = await nomRegarde();
    expect(await nomDuSon()).toBe(voisin);
    // Entrée choisit et ferme.
    await g.touche('Enter');
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe(voisin);
    await annuler();
    expect(await nomDuSon()).toBe('Lead chant');

    await ouvrir();
    await cliquer(point('solos/banjo'), 2);
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe('Banjo');
    await annuler();
    expect(await nomDuSon()).toBe('Lead chant');
  });

  // Le premier clic change ce qui est sous la souris : le cercle du point, l'étiquette de la tuile. Quand cela tombait
  // pendant le second appui, le navigateur perdait le second clic, et rien ne se choisissait.
  it.each([
    ['un point de la carte', 'solos/banjo', 'Banjo', point('solos/banjo')],
    ['l’étiquette d’une tuile', 'solos/8_bits', '8 bits', `${tuile('solos/8_bits')} .dits > *`],
  ])('%s : deux clics choisissent, même quand le son arrive pendant le second', async (_, id, nom, ou) => {
    await ouvrir();
    const [x, y] = await g.milieu(ou);
    const souris = (type: 'mousePressed' | 'mouseReleased', clickCount: number): Promise<unknown> =>
      g.commande('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount });
    await souris('mousePressed', 1);
    await souris('mouseReleased', 1);
    await souris('mousePressed', 2);
    await attendreLaTuile(id);
    await image();
    await souris('mouseReleased', 2);
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe(nom);
    await annuler();
    expect(await nomDuSon()).toBe('Lead chant');
  });

  it('le cercle « autour de lui » s’élargit, les noms des voisins avec lui', async () => {
    await ouvrir();
    const largeur = (): Promise<number> => lire(`Number(${q(`${FEUILLE} ellipse`)}.getAttribute('rx'))`);
    const noms = (): Promise<number> => lire(`document.querySelectorAll('${CARTE} text.nom').length`);
    const avant = await largeur();
    await lire(`${q(curseur('rayon'))}.focus()`);
    await g.touche('End');
    await image();
    expect(await attribut(curseur('rayon'), 'aria-valuenow')).toBe('50');
    expect(await largeur()).toBeGreaterThan(avant * 2);
    expect(await noms()).toBeGreaterThan(1);
    expect(await noms()).toBeLessThanOrEqual(9);
    await g.touche('Home');
    await image();
    expect(await largeur()).toBeLessThan(avant);
  });

  it.each([
    ['Échap', async () => void (await g.touche('Escape'))],
    ['« Fermer »', async () => void (await lire(`${bouton(T.fermer)}.click()`))],
  ])('%s rend le son d’avant, et n’écrit rien', async (_, fermer) => {
    await ouvrir();
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await fermer();
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe('Lead chant');
    // Il ne restait que le dernier geste du morceau.
    await annuler();
    expect(await annulable()).toBe(false);
  });

  it('Choisir charge ce qu’on écoute, en une seule annulation', async () => {
    await ouvrir();
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await lire(`${bouton(T.choisir)}.click()`);
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe('Banjo');
    await annuler();
    expect(await nomDuSon()).toBe('Lead chant');
    await annuler();
    expect(await annulable()).toBe(false);
  });

  it('les familles, les caractères et la recherche filtrent les tuiles', async () => {
    await ouvrir();
    await cliquer(`${FEUILLE} [data-caractere="doux"]`);
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length === 10`);
    await cliquer(rayon('nappes'));
    await quand(`${q(`${FEUILLE} [data-son^="nappes/"]`)} !== null`);
    await cliquer(rayon('tous'));
    await g.ecrire('flute');
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length < 20`);
    expect(await tuiles()).toContain('solos/flute');
  });

  it('ouverte pour varier : la carte entourée, les flèches entre les variations, Encore, l’écart', async () => {
    await ouvrir(MELODIE_T, 1440, 900, 'varier');
    expect(await lire(`${q(`${FEUILLE} .varier`)}.classList.contains('arrivee')`)).toBe(true);
    await quand(`${q(variation(1))}?.disabled === false`);
    await g.touche('ArrowRight');
    await quand(`${q(variation(1))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('ArrowDown');
    await quand(`${q(variation(5))}.getAttribute('aria-pressed') === 'true'`);
    expect(await nomDuSon()).toBe('Lead chant, variation 5');
    await g.photographier(join(DOSSIER, 'varier.png'));
    // « Encore » : huit autres.
    const avant = await lire<string>(`${q(variation(5))}.innerHTML`);
    await lire(`${bouton(T.encore)}.click()`);
    await quand(`${q(variation(5))}.disabled === false && ${q(variation(5))}.innerHTML !== ${s(avant)}`);
    expect(await lire(`document.querySelectorAll('${FEUILLE} [data-variation][aria-pressed="true"]').length`)).toBe(0);
    // L'écart, à la flèche : d'autres encore.
    const encore = await lire<string>(`${q(variation(1))}.innerHTML`);
    await lire(`${q(curseur('ecart'))}.focus()`);
    await g.touche('PageUp');
    expect(await attribut(curseur('ecart'), 'aria-valuenow')).toBe('35');
    await quand(`${q(variation(1))}.disabled === false && ${q(variation(1))}.innerHTML !== ${s(encore)}`);
    await cliquer(variation(2));
    await quand(`${q(variation(2))}.getAttribute('aria-pressed') === 'true'`);
    await g.touche('Enter');
    await quand(`${q(FEUILLE)} === null`);
    expect(await nomDuSon()).toBe('Lead chant, variation 2');
    await annuler();
    expect(await nomDuSon()).toBe('Lead chant');
  });

  it('« Croiser » de Sculpter l’ouvre sur le point : les flèches le poussent, les parts suivent', async () => {
    expect(await g.ouvrir('grille-Sculpter', 1440, 900)).toBe(false);
    await g.executer(POSEE);
    await lire(`void window.compo.modes.mettreExpert(true)`);
    await lire(
      `[...document.querySelectorAll('section[data-tiroir="son"] .tete button')].find((b) => b.innerText.trim() === ${s(SCULPTER.tete.croiser)}).click()`,
    );
    await quand(`document.activeElement === ${q(CROISER)}`);
    expect(await lire(`${q(`${FEUILLE} .croiser`)}.classList.contains('arrivee')`)).toBe(true);
    expect(await attribut(CROISER, 'aria-label')).toBe(T.point(50, 50));
    const parts = (): Promise<string[]> =>
      lire(`[...document.querySelectorAll('${FEUILLE} [data-coin] .part')].map((e) => e.textContent.trim())`);
    expect(await parts()).toEqual([25, 25, 25, 25].map((v) => T.pourcent(v)));
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp']) await g.touche(k);
    await quand(`${q(CROISER)}.getAttribute('aria-label') === ${s(T.point(60, 35))}`);
    expect(await parts()).toEqual([26, 39, 14, 21].map((v) => T.pourcent(v)));
    await g.photographier(join(DOSSIER, 'croiser.png'));
    // Un glissé de la souris jusqu'au coin en haut à gauche : tout le poids au son de la piste.
    const [x, y] = await g.milieu(CROISER);
    await g.glisser([
      [x, y],
      [x - 400, y - 400],
    ]);
    await quand(`${q(CROISER)}.getAttribute('aria-label') === ${s(T.point(0, 0))}`);
    expect((await parts())[0]).toBe(T.pourcent(100));
  });

  it('« Garder dans mes sons » ajoute le son écouté à Mes sons, comme dans la Sonothèque', async () => {
    await ouvrir();
    expect(await texte(`${rayon('miens')} .compte`)).toBe('0');
    await cliquer(tuile('solos/banjo'));
    await attendreLaTuile('solos/banjo');
    await lire(`${q(`${FEUILLE} .son button[aria-label=${s(T.garder)}]`)}.click()`);
    await quand(`${q(`${rayon('miens')} .compte`)}.innerText === '1'`);
    expect(await texte(`${rayon('tous')} .compte`)).toBe('295');
    await cliquer(rayon('miens'));
    await quand(`document.querySelectorAll('${FEUILLE} [data-son]').length === 1`);
    expect((await tuiles())[0]).toMatch(/^miens\//);
    // Un deuxième « Garder » ne prend pas le même nom.
    await lire(`${q(`${FEUILLE} .son button[aria-label=${s(T.garder)}]`)}.click()`);
    await quand(`${q(`${rayon('miens')} .compte`)}.innerText === '2'`);
    const noms = await lire<string[]>(
      `[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.getAttribute('aria-label'))`,
    );
    expect(new Set(noms).size).toBe(2);
    await lire(`localStorage.removeItem('mes-sons')`);
  });

  it.each([
    [1180, 760],
    [1440, 760],
    [1920, 1100],
  ])('%i × %i : la feuille tient dans la fenêtre, rien n’est caché', async (l, h) => {
    await ouvrir(MELODIE_T, l, h);
    await cliquer(tuile('solos/flute'));
    await attendreLaTuile('solos/flute');
    const rect = await lire<{ x: number; d: number; b: number }>(`(() => {
      const r = ${q(`${FEUILLE} .complet`)}.getBoundingClientRect();
      return { x: r.left, d: r.right, b: r.bottom };
    })()`);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.d).toBeLessThanOrEqual(l);
    expect(rect.b).toBeLessThanOrEqual(h);
    const visibles = await lire<string[]>(`(() => {
      const voir = [
        ${bouton(T.fermer)}, ${bouton(T.choisir)}, ${bouton(T.encore)},
        ${q(`${FEUILLE} .son button[aria-label=${s(T.garder)}]`)},
        ${q(curseur('rayon'))}, ${q(curseur('ecart'))}, ${q(CARTE)}, ${q(CROISER)},
        ...document.querySelectorAll('${FEUILLE} [data-variation]'),
        ...document.querySelectorAll('${FEUILLE} [data-coin]'),
      ];
      return voir.map((e) => {
        const r = e.getBoundingClientRect();
        const la = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return e.contains(la) ? '' : (e.getAttribute('aria-label') ?? e.textContent.trim());
      }).filter((n) => n !== '');
    })()`);
    expect(visibles).toEqual([]);
    // Ni le nom du son (il a ses deux versions à choisir), ni les noms des quatre coins ne sont coupés.
    await cliquer(tuile('solos/lead_chant'));
    await attendreLaTuile('solos/lead_chant');
    const coupes = await lire<string[]>(
      `[...document.querySelectorAll('${FEUILLE} .son .nom, ${FEUILLE} [data-coin] .nom')]
        .filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent.trim())`,
    );
    expect(coupes).toEqual([]);
    expect(await lire(`${q(CARTE)}.getBoundingClientRect().height`)).toBeGreaterThan(150);
    await g.photographier(join(DOSSIER, `feuille-${l}-${h}.png`), l, h);
  });
});

describe('avec le vrai moteur, le morceau des maquettes', () => {
  afterEach(toutFermer);

  /** La grande feuille, sur la Mélodie : le nom du son, puis « The map ». */
  async function feuille(g: Grille): Promise<void> {
    await g.cliquer(NOM_EN_TETE);
    await g.cliquer(PAR_LA_CARTE);
    await g.attendre('la feuille', `document.activeElement === ${q(CHAMP)}`);
  }
  const ferme = (g: Grille): Promise<void> => g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
  async function partir(nom: string): Promise<Grille> {
    const g = await ouvrirLaGrille(nom, { expert: true });
    await g.choisir(MELODIE);
    return g;
  }
  async function tenir(g: Grille, id: string): Promise<void> {
    await g.app.page(`${q(rayon('tous'))}.click()`);
    await g.attendre(id, `${q(tuile(id))} !== null`);
    await g.app.page(`${q(tuile(id))}.click()`);
    await g.attendre(`${id} écouté`, `${q(tuile(id))}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`);
  }

  it('écouter n’écrit rien ; Fermer rend le son ; Choisir fait une seule annulation', async () => {
    const g = await partir('grille-sons-complet-ecouter');
    const avant = await g.enregistrer('avant');
    await feuille(g);
    await tenir(g, 'solos/banjo');
    expect((await g.enregistrer('pendant')).texte, 'écouter n’écrit rien').toBe(avant.texte);
    await g.app.page(`${bouton(T.fermer)}.click()`);
    await ferme(g);
    expect((await g.enregistrer('rendu')).texte).toBe(avant.texte);

    // La carte aussi n'écrit rien tant qu'on n'a pas choisi.
    await feuille(g);
    await g.app.page(`${q(point('solos/banjo'))}.dispatchEvent(new MouseEvent('click', { bubbles: true,
      clientX: ${q(point('solos/banjo'))}.getBoundingClientRect().x + 2.6,
      clientY: ${q(point('solos/banjo'))}.getBoundingClientRect().y + 2.6, detail: 1 }))`);
    await g.attendre('écouté sur la carte', `${q(`${FEUILLE} .son .nom`)}.textContent === 'Banjo'`);
    expect((await g.enregistrer('carte')).texte).toBe(avant.texte);
    await g.app.page(`${bouton(T.choisir)}.click()`);
    await ferme(g);
    const choisi = await g.enregistrer('choisi');
    expect(choisi.projet.pistes[MELODIE]?.son).toEqual(
      chargee(morceau(), 'solos/banjo', sonDUsine('solos/banjo'), false),
    );
    await g.annuler();
    expect((await g.enregistrer('annule')).texte, 'une seule annulation').toBe(avant.texte);
    await g.sansReproche();
  });

  it('Varier charge la variation que la Sonothèque ferait : même graine, même écart, mêmes parts gardées', async () => {
    const g = await partir('grille-sons-complet-varier');
    const avant = await g.enregistrer('avant');
    await feuille(g);
    await g.attendre('les variations', `${q(variation(3))}?.disabled === false`);
    await g.app.page(`${q(variation(3))}.click()`);
    await g.attendre('la variation tenue', `${q(variation(3))}.getAttribute('aria-pressed') === 'true'`);
    expect((await g.enregistrer('pendant')).texte).toBe(avant.texte);
    await g.app.page(`${bouton(T.choisir)}.click()`);
    await ferme(g);
    // À l'ouverture : la graine 1, 25 % d'écart, les enveloppes gardées, à partir du son que la piste a dans le projet
    // (ses réglages à elle, pas ceux du fichier d'usine), comme le fait la Sonothèque.
    const { nom, famille, caracteres, description, auteur, note } = sonDUsine('solos/lead_chant');
    const depart = sonDeLaPiste(avant.projet, MELODIE, {
      ...{ nom, famille, caracteres, description, auteur, note },
      ds: '',
      pousseDe: '',
    });
    const attendue = la(varier(depart, 1, { ampleur: 0.25, garde: 'enveloppes' })[2], 'la variation');
    const piste = la((await g.enregistrer('varie')).projet.pistes[MELODIE], 'la piste').son;
    const nomVarie = 'Lead chant, variation 3';
    expect(piste).toEqual(chargee(morceau(), piste.origine, { ...attendue, nom: nomVarie }, true));
    await g.annuler();
    expect((await g.enregistrer('annule')).texte, 'une seule annulation').toBe(avant.texte);
    await g.sansReproche();
  });

  it('Croiser : un son posé à un coin, le point dessus, c’est ce son qu’on charge', async () => {
    const g = await partir('grille-sons-complet-croiser');
    const avant = await g.enregistrer('avant');
    await feuille(g);
    await tenir(g, 'solos/banjo');
    await g.app.page(`${q(coin(2))}.click()`);
    await g.attendre('le Banjo au coin', `${q(coin(2))}.title === 'Banjo'`);
    await tenir(g, 'solos/flute');
    // Le point au coin en haut à droite : au coin, le mélange rend exactement son son.
    for (let k = 0; k < 10; k++) {
      await g.touche('ArrowRight', {}, CROISER);
      await g.touche('ArrowUp', {}, CROISER);
    }
    await g.attendre('au coin', `${q(CROISER)}.getAttribute('aria-label') === ${s(T.point(100, 0))}`);
    expect((await g.enregistrer('pendant')).texte, 'croiser n’écrit rien').toBe(avant.texte);
    await g.touche('Enter', {}, CROISER);
    await ferme(g);
    const piste = la((await g.enregistrer('croise')).projet.pistes[MELODIE], 'la piste').son;
    const banjo = chargee(morceau(), 'solos/banjo', sonDUsine('solos/banjo'), false);
    expect({ ...piste, origine: banjo.origine, nom: (banjo as { nom?: string }).nom }).toEqual(banjo);
    await g.annuler();
    expect((await g.enregistrer('annule')).texte, 'une seule annulation').toBe(avant.texte);
    await g.sansReproche();
  });

  it('« Garder » écrit dans Mes sons le son écouté, tel que la Sonothèque le garde', async () => {
    const g = await partir('grille-sons-complet-garder');
    const avant = await g.enregistrer('avant');
    await feuille(g);
    await tenir(g, 'solos/banjo');
    await g.app.page(`${q(`${FEUILLE} .son button[aria-label=${s(T.garder)}]`)}.click()`);
    await g.attendre('le compte de Mes sons', `${q(`${rayon('miens')} .compte`)}.innerText === '1'`);
    const miens = JSON.parse(await g.app.page<string>(`localStorage.getItem('mes-sons')`)) as { fichier: string }[];
    const garde = lireFichierSon(la(miens[0], 'mon son').fichier);
    const banjo = sonDUsine('solos/banjo');
    expect({ ...garde, nom: banjo.nom, auteur: banjo.auteur, ds: banjo.ds, pousseDe: banjo.pousseDe }).toEqual(banjo);
    expect(garde.nom).not.toBe(banjo.nom);
    expect((await g.enregistrer('garde')).texte, 'garder n’écrit rien dans le projet').toBe(avant.texte);
    await g.app.page(`localStorage.removeItem('mes-sons')`);
    await g.sansReproche();
  });
});
