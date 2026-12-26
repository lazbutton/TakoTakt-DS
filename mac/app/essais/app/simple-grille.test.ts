// La grille vide qui propose (mac/PLAN-SIMPLE.md, S215) : sur chaque sorte de piste, un motif sans note montre trois
// idées ; on les entend au survol et aux flèches sans que le morceau change, on les écrit d'un clic ou d'Entrée, d'une
// annulation ; un pad posé à la main les retire. Aux six tailles, l'invite ne prend rien à la grille. Puis, avec le
// vrai moteur, ce qu'on essaie s'entend dans la boucle et se tait quand on s'en va. Sans écran :
// essais/unitaires/simple-grille.test.ts.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-grille --maxWorkers=1
//
// Où tient l'invite, taille par taille : mac/build/simple-grille.txt.
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import donnees from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_GRILLE } from '../../src/interface/textes/compo-grille';
import { COMPOSER } from '../../src/interface/textes/composer';
import { SIMPLE_GRILLE as T } from '../../src/interface/textes/simple-grille';
import { appliquer, type Projet } from '../../src/modele';
import { HORS_D_ATTEINTE, morceauCompo, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ACCORDS, ARPEGE, BASSE, BATTERIE, MELODIE, s, toutFermer } from './parcours';

/** Le centre : la grille, ou les huit lignes d'un kit (S310). */
const ZONE = 'section:is([data-zone=grille], [data-zone=futs])';
const IDEE = (i: number): string => `${ZONE} [data-idee="${i}"]`;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const TAILLES = donnees.tailles.map((t) => t.fenetre as [number, number]);
/** Les cinq sortes de piste, une par tranche dans le morceau des planches. */
const SORTES = [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE];
const COMBIEN_DE_PAS = (tranche: number): number => (tranche === BATTERIE ? 512 : 64);
/** Un pad de la troisième colonne : le poser à la main. */
const UN_PAD = `${ZONE} :is(.pads > .colonne:nth-of-type(3) .pad, .ligne .pad:nth-of-type(3))`;
/** Ce que dessinent les trois idées. */
const DESSINS = `[...document.querySelectorAll('${ZONE} [data-idee] svg')].map((v) => v.innerHTML)`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `simple-grille-galerie-${process.pid}`); // prettier-ignore
  const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'simple-grille.txt');
  let g: GalerieOuverte;

  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    writeFileSync(RELEVE, '');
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
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const projet = (): Promise<string> => lire('JSON.stringify(window.compo.atelier.projet)');
  const essaie = (): Promise<boolean> => lire('window.compo.atelier.essai !== null');
  const invite = (): Promise<number> => lire(`document.querySelectorAll('${ZONE} [data-idee]').length`);
  const dessins = (): Promise<string[]> => lire(DESSINS);
  const annuler = async (): Promise<void> => {
    await lire(`void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true, cancelable: true }))`); // prettier-ignore
    await image();
  };
  const survoler = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await image();
  };
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  /** La fenêtre à cette taille sur cette piste, vidée de ses notes. */
  async function ouvrir(tranche: number, [l, h]: readonly [number, number] = PORTABLE): Promise<void> {
    expect(await g.ouvrir('compo-Grille', l, h)).toBe(false);
    await g.executer(POSEE);
    await lire(`{ const { atelier, lieux } = window.compo; lieux.choisirPiste(${tranche});
      atelier.faire({ op: 'poser_pas', tranche: ${tranche}, rang: 0,
        pas: Array.from({ length: ${COMBIEN_DE_PAS(tranche)} }, () => ({ reglages: {}, verrous: {} })) }); void 0 }`);
    await image();
  }

  it.each(SORTES)('piste %i : trois idées, entendues sans rien écrire, écrites d’une annulation', async (tranche) => {
    await ouvrir(tranche);
    expect(await invite()).toBe(3);
    const vus = await dessins();
    expect(new Set(vus).size).toBe(3);
    for (let i = 0; i < 3; i++) {
      const nom = await lire<string>(`${q(IDEE(i))}.ariaLabel`);
      expect(nom).toBe(T.idee(i + 1));
    }
    const vide = await projet();

    // Survoler fait entendre, sans écrire ; s'en aller rend le morceau.
    for (let i = 0; i < 3; i++) {
      await survoler(IDEE(i));
      expect(await essaie()).toBe(true);
      expect(await projet()).toBe(vide);
    }
    await survoler(`${ZONE} h2`);
    expect(await essaie()).toBe(false);
    expect(await projet()).toBe(vide);

    // Les flèches vont d'une idée à l'autre et tournent ; Entrée écrit, ⌘Z rend les mêmes trois.
    await lire(`void ${q(IDEE(0))}.focus()`);
    await g.touche('ArrowRight');
    await image();
    expect(await lire('document.activeElement.dataset.idee')).toBe('1');
    expect(await essaie()).toBe(true);
    await g.touche('ArrowLeft');
    await g.touche('ArrowLeft');
    await image();
    expect(await lire('document.activeElement.dataset.idee')).toBe('2');
    expect(await projet()).toBe(vide);
    await g.touche('Enter');
    await image();
    expect(await projet()).not.toBe(vide);
    expect(await essaie()).toBe(false);
    expect(await invite()).toBe(0);
    await annuler();
    expect(await projet()).toBe(vide);
    expect(await dessins()).toEqual(vus);

    // Un clic écrit aussi.
    await survoler(IDEE(1));
    await cliquer(IDEE(1));
    expect(await projet()).not.toBe(vide);
    expect(await invite()).toBe(0);
    await annuler();
    expect(await projet()).toBe(vide);

    // Un pad posé à la main retire l'invite ; vidé, le motif la ramène.
    await cliquer(UN_PAD);
    expect(await invite()).toBe(0);
    await annuler();
    expect(await invite()).toBe(3);
  });

  it('le bouton « Idées » garde sa suite : l’invite montre ensuite les trois d’après', async () => {
    await ouvrir(BATTERIE);
    const vus = await dessins();
    await cliquer(`${ZONE} .outils [aria-label=${s(COMPOSER.idees)}]`);
    expect(await invite()).toBe(0);
    await cliquer(`${ZONE} [aria-label=${s(COMPO_GRILLE.vider)}]`);
    expect(await invite()).toBe(3);
    expect(await dessins()).not.toEqual(vus);
  });

  /** L'en-tête : ce qui s'y pose, sa place, et ce qui dépasse de la zone ou se chevauche. */
  const ENTETE = `(() => {
    const z = ${q(ZONE)}.getBoundingClientRect();
    const de = (sel) => [...document.querySelectorAll('${ZONE} ' + sel)].filter((e) => e.checkVisibility());
    const places = ['.tuile', '.icone', 'h2', '.son', '.kit', '.invite', '.autres', '.outils'].flatMap((n) => de('.tete ' + n).map((e) => ({ n, e, r: e.getBoundingClientRect() })));
    const dehors = places.filter(({ r }) => r.left < z.left - 0.5 || r.right > z.right + 0.5 || r.top < z.top - 0.5 || r.bottom > z.bottom + 0.5).map((p) => p.n);
    const croises = [];
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
      const [a, b] = [places[i].r, places[j].r];
      if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) croises.push(places[i].n + '/' + places[j].n);
    }
    const rect = (sel) => { const e = de(sel)[0]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), l: Math.round(r.width), h: Math.round(r.height) }; };
    const coupee = de('.autres span').some((e) => e.scrollWidth > e.clientWidth);
    return { dehors, croises, invite: rect('.invite'), indice: rect('.autres'), coupee,
      grille: rect('[role=application]'), mots: de('.tete .outils button').map((b) => b.innerText.trim()) };
  })()`;
  interface Entete {
    readonly dehors: string[];
    readonly croises: string[];
    readonly invite: { x: number; y: number; l: number; h: number } | null;
    readonly indice: { x: number; y: number; l: number; h: number } | null;
    readonly coupee: boolean;
    readonly grille: object;
    readonly mots: string[];
  }

  it.each(TAILLES)('%i × %i : l’invite tient dans l’en-tête et la grille ne bouge pas', async (l, h) => {
    for (const tranche of SORTES) {
      await ouvrir(tranche, [l, h]);
      const e = await lire<Entete>(ENTETE);
      expect(e.dehors, `piste ${tranche}`).toEqual([]);
      expect(e.croises, `piste ${tranche}`).toEqual([]);
      expect(await lire(HORS_D_ATTEINTE), `piste ${tranche}`).toEqual([]);
      expect(await invite()).toBe(3);
      expect(e.coupee, `piste ${tranche}`).toBe(false);
      // Dans la plus petite fenêtre, « Idées » et « Doubler » laissent leurs mots à l'invite ; un kit n'a pas « Doubler ».
      const mots = tranche === BATTERIE ? [COMPOSER.idees] : [COMPOSER.idees, COMPOSER.doubler];
      expect(e.mots.filter((m) => m !== '')).toEqual(l < 1440 ? [] : mots);
      appendFileSync(RELEVE, `${l} × ${h}, piste ${tranche} : invite ${JSON.stringify(e.invite)}, indice ${JSON.stringify(e.indice)}\n`); // prettier-ignore
      if (tranche === BASSE || tranche === BATTERIE)
        await g.photographier(join(DOSSIER, `invite-${tranche}-${l}-${h}.png`), l, h);
      await cliquer(UN_PAD);
      const pleine = await lire<Entete>(ENTETE);
      expect(pleine.invite, `piste ${tranche}`).toBeNull();
      expect(pleine.grille, `piste ${tranche}`).toEqual(e.grille);
    }
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  /** Le morceau des planches, dont aucune des cinq pistes n'a plus une note. */
  function vide(): Projet {
    let p = morceauCompo();
    for (const tranche of SORTES) {
      const pas = Array.from({ length: COMBIEN_DE_PAS(tranche) }, () => ({ reglages: {}, verrous: {} }));
      p = appliquer(p, { op: 'poser_pas', tranche, rang: 0, pas }).projet;
    }
    return { ...p, ecran: { ...p.ecran, piste: ACCORDS } };
  }

  async function survoler(c: Compo, selecteur: string): Promise<void> {
    await c.attendre(selecteur, `${q(selecteur)} !== null`);
    const [x, y] = await c.app.page<[number, number]>(
      `((r) => [r.x + r.width / 2, r.y + r.height / 2])(${q(selecteur)}.getBoundingClientRect())`,
    );
    await c.app.demander({ faire: 'commande', nom: 'Input.dispatchMouseEvent', parametres: { type: 'mouseMoved', x, y, button: 'none' } }); // prettier-ignore
  }
  const enLecture = (c: Compo, oui: boolean): Promise<unknown> =>
    c.attendre(oui ? 'la boucle' : 'l’arrêt', `window.ici?.lecture === ${oui ? 1 : 0}`);

  it('chaque sorte de piste : les idées s’entendent sans changer le morceau, s’écrivent et s’annulent', async () => {
    const c = await ouvrirCompo('simple-grille', PORTABLE, { projet: vide() });
    for (const tranche of SORTES) {
      await c.cliquer(`section [data-tranche="${tranche}"] .choisir`);
      await c.attendre('les trois idées', `document.querySelectorAll('${ZONE} [data-idee]').length === 3`);
      const pistes = async (): Promise<string> => JSON.stringify((await c.enregistrer()).projet.pistes);
      const avant = await pistes();

      // Au survol, la boucle part et l'idée s'entend ; le morceau n'a pas changé ; on s'en va, elle s'arrête.
      await survoler(c, IDEE(0));
      await enLecture(c, true);
      await c.sonne(tranche);
      expect(await pistes(), `piste ${tranche}, survol`).toBe(avant);
      await survoler(c, IDEE(1));
      await c.sonne(tranche);
      await survoler(c, `${ZONE} h2`);
      await enLecture(c, false);
      expect(await pistes(), `piste ${tranche}, parti`).toBe(avant);
      // Le moteur a bien rendu le morceau : la piste est muette dans la boucle.
      await c.lire();
      await c.tait(tranche);
      await c.arreter();
      await enLecture(c, false);

      // Au clavier : la flèche change d'idée, Entrée écrit ; la boucle continue sur ce qu'on a écrit.
      await c.app.page(`void ${q(IDEE(0))}.focus()`);
      await enLecture(c, true);
      await c.sonne(tranche);
      await c.frapper('ArrowRight');
      await c.sonne(tranche);
      await c.frapper('Enter');
      await c.attendre('l’invite partie', `document.querySelector('${ZONE} [data-idee]') === null`);
      await c.sonne(tranche);
      expect(await pistes()).not.toBe(avant);
      await c.annuler();
      expect(await pistes(), `piste ${tranche}, annulé`).toBe(avant);
      await c.tait(tranche);
      await c.arreter();
      await enLecture(c, false);
    }
    await c.sansReproche();
  });
});
