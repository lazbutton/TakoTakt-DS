// La bande et le mixage allégés (mac/PLAN-SIMPLE.md, S214). Hors Expert, les faders sont des volumes (le choix de la
// banque disparaît, une banque qu'un contrôleur a mise se dit avec de quoi revenir), une tranche du mixage ne garde que
// son nom, ses deux envois, son pano, son fader, M et S ; « ··· », sur la piste choisie et sur la scène qui joue ou
// qu'on survole, ouvre le menu du clic droit. Expert rend tout.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-bande --maxWorkers=1
//
// Les photos aux six tailles : mac/build/essais-app/simple-bande-<pid>/.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_PISTES as T } from '../../src/interface/textes/compo-pistes';
import { COMPO_SORTIES } from '../../src/interface/textes/compo-sorties';
import { JOUER } from '../../src/interface/textes/jouer';
import { MIXER } from '../../src/interface/textes/mixer';
import { AIDE, SIMPLE_BANDE as S } from '../../src/interface/textes/simple-bande';
import { avecShift } from '../unitaires/duo-compo';
import { apc } from '../unitaires/duo';
import { HORS_D_ATTEINTE, PORTABLE } from './compo';
import { ouvrirCompoDuo, regle_ } from './compo-duo';
import { ACCORDS, s, toutFermer } from './parcours';

const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
const BANDE = 'section[data-zone="pistes"]';
const TIROIR = 'section[data-tiroir="mixage"]';
const MENU = '[data-menu-de-piste]';
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `simple-bande-${process.pid}`);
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
  const combien = (selecteur: string): Promise<number> => lire(`document.querySelectorAll(${s(selecteur)}).length`);
  async function ouvrir(taille: readonly [number, number] = PORTABLE): Promise<void> {
    await g.ouvrir('planche', taille[0], taille[1]);
    expect(await g.ouvrir('compo-Socle', taille[0], taille[1])).toBe(false);
    await g.executer(POSEE);
    await g.commande('Emulation.setFocusEmulationEnabled', { enabled: true });
    await lire('void window.compo.modes.mettreExpert(false)');
    await image();
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const expert = async (oui: boolean): Promise<void> => {
    await lire(`void window.compo.modes.mettreExpert(${oui})`);
    await image();
  };
  const A = 'window.compo.atelier';
  const choisie = async (): Promise<{ tranche: number; nom: string }> =>
    lire(`({ tranche: ${A}.piste, nom: ${A}.nomDe(${A}.piste) })`);
  /** Le mixage, où qu'il soit : la bande d'une grande fenêtre, ou le tiroir. */
  async function mixage(): Promise<string> {
    if ((await lire<string>('document.querySelector(".fenetre").dataset.bande')) === 'tranches') return BANDE;
    await lire('void window.compo.modes.deplierLeMixage()');
    await image();
    return TIROIR;
  }
  const rect = (selecteur: string): Promise<{ x: number; y: number; l: number; h: number }> =>
    lire(
      `((r) => ({ x: r.x, y: r.y, l: r.width, h: r.height }))(document.querySelector(${s(selecteur)}).getBoundingClientRect())`,
    );
  /** Le bouton se touche (rien ne le recouvre), et lui ne recouvre rien de ce que les sélecteurs désignent. */
  async function degage(bouton: string, autres: readonly string[]): Promise<void> {
    const b = await rect(bouton);
    expect(b.l, `${bouton} : largeur`).toBeGreaterThanOrEqual(20);
    expect(b.h, `${bouton} : hauteur`).toBeGreaterThanOrEqual(15);
    expect(
      await lire(`(() => { const e = document.querySelector(${s(bouton)}); const r = e.getBoundingClientRect();
        return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
      `${bouton} se touche`,
    ).toBe(true);
    for (const autre of autres) {
      const a = await rect(autre);
      const recouvre = b.x < a.x + a.l - 0.5 && a.x < b.x + b.l - 0.5 && b.y < a.y + a.h - 0.5 && a.y < b.y + b.h - 0.5;
      expect(recouvre, `${bouton} recouvre ${autre} : ${JSON.stringify({ b, a })}`).toBe(false);
    }
  }

  it.each(TAILLES)('à %i × %i, « ··· » ouvre le menu de la piste choisie et ne recouvre rien', async (l, h) => {
    await ouvrir([l, h]);
    expect(await existe(`${BANDE} ${nomme(T.fadersDit)}`)).toBe(false);
    for (const rang of [0, 3, 5]) {
      const tranche = await lire<number>(`${A}.places[${rang}]`);
      await lire(`void window.compo.lieux.choisirPiste(${tranche})`);
      await image();
      const { nom } = await choisie();
      const bouton = `${BANDE} button${nomme(S.menuDe(nom))}`;
      expect(await combien(`${BANDE} button.points`), 'un seul « ··· », sur la piste choisie').toBe(1);
      expect(await lire(`document.querySelector(${s(bouton)}).dataset.aide`)).toBe('bande-menu');
      const dans = `${BANDE} [data-tranche="${tranche}"]`;
      const autres = [`${dans} b`, `${dans} [role=slider]`, `${dans} button.couper`, `${dans} button.seule`];
      await degage(bouton, autres);
      // Le nom se lit en entier.
      expect(
        await lire(
          `(() => { const b = document.querySelector(${s(`${dans} b`)}); return b.scrollWidth <= b.clientWidth; })()`,
        ),
        `le nom « ${nom} » est coupé`,
      ).toBe(true);
      await cliquer(bouton);
      expect(await lire(`document.querySelector('${MENU}')?.dataset.menuDePiste`)).toBe(String(tranche));
      await g.touche('Escape');
      await image();
      expect(await existe(MENU)).toBe(false);
    }
    await g.photographier(join(DOSSIER, `bande-${l}x${h}.png`), l, h);
  });

  it.each(TAILLES)(
    'à %i × %i, une tranche n’a que ses commandes, alignées, et rien de caché ne se prend',
    async (l, h) => {
      await ouvrir([l, h]);
      const ou = await mixage();
      expect(await combien(`${ou} .chaine`)).toBe(0);
      expect(await combien(`${ou} .spectre`), 'un spectre n’est pas une commande').toBe(0);
      expect(await combien(`${ou} .tranche-de-bus button.nom`)).toBe(0);
      expect(await combien(`${ou} [data-volet]`)).toBe(0);
      const places = await lire<number[]>(`[...${A}.places]`);
      for (const t of places) {
        const nom = await lire<string>(`${A}.nomDe(${t})`);
        expect(await existe(`${ou} button${nomme(COMPO_SORTIES.montrer(MIXER.ronds.largeur, nom))}`)).toBe(false);
        const reglages = await lire<string[]>(
          `[...document.querySelectorAll(${s(`${ou} .tranche[data-tranche="${t}"] [data-reglage]`)})].map((e) => e.dataset.reglage).sort()`,
        );
        expect(reglages).toEqual(['tranche.envoi_echo', 'tranche.envoi_reverbe', 'tranche.pano', 'tranche.volume']);
      }
      // Les mêmes choses à la même hauteur, d'une tranche de piste à l'autre ; les faders des retours et du général au
      // niveau des leurs.
      const hauteurs = (id: string, tranches: readonly number[]): Promise<number[][]> =>
        lire(
          `${s(tranches)}.map((t) => ((r) => [Math.round(r.y), Math.round(r.height)])(document.querySelector(${s(ou)} + ' .tranche[data-tranche="' + t + '"] [data-reglage="${id}"]').getBoundingClientRect()))`,
        );
      for (const id of ['tranche.envoi_echo', 'tranche.pano', 'tranche.volume']) {
        const vus = await hauteurs(id, places);
        expect(new Set(vus.map(String)).size, `${id} : ${JSON.stringify(vus)}`).toBe(1);
      }
      const bus = await hauteurs('tranche.volume', [5, 6, 7]);
      const [piste] = await hauteurs('tranche.volume', places.slice(0, 1));
      const bas = (v: number[]): number => (v[0] ?? 0) + (v[1] ?? 0);
      for (const b of bus)
        expect(
          Math.abs(bas(b) - bas(piste ?? [])),
          `bas des faders : ${JSON.stringify([b, piste])}`,
        ).toBeLessThanOrEqual(14);
      // La largeur, les chaînes, les volets : ils n'y sont pas du tout, donc rien ne peut prendre le focus.
      expect(await lire(`document.querySelectorAll(${s(`${ou} .effet, ${ou} .ajouter`)}).length`)).toBe(0);
      expect(await lire(HORS_D_ATTEINTE)).toEqual([]);
      await g.photographier(join(DOSSIER, `mixage-${l}x${h}.png`), l, h);
    },
  );

  it('Expert rend la banque des faders, les chaînes, la largeur et les volets ; le quitter referme un volet', async () => {
    await ouvrir();
    const ou = await mixage();
    await expert(true);
    expect(await existe(`${ou} ${nomme(T.fadersDit)}`)).toBe(true);
    expect(await combien(`${ou} .chaine`)).toBeGreaterThan(5);
    const { nom } = await choisie();
    expect(await existe(`${ou} button${nomme(COMPO_SORTIES.montrer(MIXER.ronds.largeur, nom))}`)).toBe(true);
    await cliquer(`${ou} [data-tranche="5"] button.nom`);
    expect(await combien(`${ou} [data-volet]`)).toBe(1);
    await expert(false);
    expect(await combien(`${ou} [data-volet]`)).toBe(0);
    await expert(true);
    expect(await combien(`${ou} [data-volet]`), 'le volet ne revient pas seul').toBe(0);
  });

  it('une banque se dit hors Expert, avec de quoi revenir aux volumes ; les faders la suivent', async () => {
    await ouvrir();
    const banque = `${BANDE} [data-banque]`;
    expect(await existe(banque)).toBe(false);
    await expert(true);
    await cliquer(`${BANDE} ${nomme(T.fadersDit)} [role=radio]:nth-child(2)`);
    await expert(false);
    expect(await existe(`${BANDE} ${nomme(T.fadersDit)}`)).toBe(false);
    expect(await lire(`document.querySelector('${banque}').innerText`)).toContain(T.banques.panos);
    expect(await existe(`${BANDE} [data-tranche="0"] [data-reglage="tranche.pano"]`)).toBe(true);
    await g.photographier(join(DOSSIER, 'banque.png'), ...PORTABLE);
    // La tête du tiroir la dit aussi.
    await lire('void window.compo.modes.deplierLeMixage()');
    await image();
    expect(await existe(`${TIROIR} [data-banque="panos"]`)).toBe(true);
    await lire('void window.compo.modes.replierLeMixage()');
    await image();
    await cliquer(`${banque} [data-aide="bande-volumes"]`);
    expect(await existe(banque)).toBe(false);
    expect(await existe(`${BANDE} [data-tranche="0"] [data-reglage="tranche.volume"]`)).toBe(true);
    expect(AIDE['bande-volumes']).toContain('volumes');
  });

  it.each([TAILLES[0] as [number, number], PORTABLE as [number, number]])(
    'à %i × %i, « ··· » sur la scène qui joue et sur celle qu’on survole, et sa liste',
    async (l, h) => {
      await ouvrir([l, h]);
      await lire('void window.compo.modes.aller("live")');
      await image();
      const scene = (k: number): string => `[data-scene="${k}"]`;
      const largeur = (k: number): Promise<number> =>
        lire(`document.querySelector(${s(`${scene(k)} .points`)}).parentElement.getBoundingClientRect().width`);
      // La première joue au départ : la seule à l'avoir.
      expect([await largeur(0), await largeur(1)]).toEqual([22, 0]);
      // Le moteur dit que la troisième joue.
      const position = await lire<Record<string, unknown>>(`${A}.magasin.position`);
      await lire(`window.galerie.dire([${s({ ...position, lecture: 1, scene: 2, scene_suivante: 255 })}])`);
      await image();
      expect([await largeur(0), await largeur(2)]).toEqual([0, 22]);
      const [x, y] = await g.milieu(`${scene(1)} .nom`);
      await g.commande('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await image();
      expect([await largeur(1), await largeur(2), await largeur(0)]).toEqual([22, 22, 0]);
      await degage(`${scene(1)} .points`, [`${scene(1)} .nom`, `${scene(1)} .duree`]);
      expect(await lire(`document.querySelector(${s(`${scene(1)} .points`)}).dataset.aide`)).toBe('bande-scene');
      await g.photographier(join(DOSSIER, `scenes-${l}x${h}.png`), l, h);
      await cliquer(`${scene(1)} .points`);
      const lignes = await lire<string[]>(
        `[...document.querySelectorAll('[role=option]')].map((o) => o.innerText.trim())`,
      );
      expect(lignes).toContain(JOUER.scenes.actions.nommer);
      expect(lignes).toContain(JOUER.scenes.actions.retirer);
    },
  );

  afterAll(async () => {
    await toutFermer();
  });
});

describe('avec le vrai moteur et deux faux appareils', () => {
  afterEach(toutFermer);

  it('Shift et une banque la font nommer dans la tête, le retour aux volumes la retire, l’APC fait comme avant', async () => {
    const d = await ouvrirCompoDuo('bande', PORTABLE);
    const banque = `${BANDE} [data-banque]`;
    await d.attendre('pas de banque dite', `document.querySelector(${s(banque)}) === null`);
    d.jouer(...avecShift('PAN'));
    await d.attendre('les panos', `document.querySelector(${s(banque)})?.dataset.banque === 'panos'`);
    // Le fader de la première place mène son pano, comme avant. Il doit d'abord rejoindre la valeur : on le
    // descend de haut en bas.
    const balayer = [127, 90, 40, 0].map((v) => apc.fader(0, v));
    await d.geste(balayer, 'le pano de la première place', regle_('tranche.pano', ACCORDS));
    await d.photo('banque-apc');
    await d.cliquer(`${banque} [data-aide="bande-volumes"]`);
    await d.attendre('plus de banque dite', `document.querySelector(${s(banque)}) === null`);
    await d.geste(balayer, 'le volume, à nouveau', regle_('tranche.volume', ACCORDS));
    d.jouer(...avecShift('SEND'));
    await d.attendre('l’écho', `document.querySelector(${s(banque)})?.dataset.banque === 'echo'`);
    d.jouer(...avecShift('SEND'));
    await d.attendre('la réverbe', `document.querySelector(${s(banque)})?.dataset.banque === 'reverbe'`);
    d.jouer(...avecShift('VOLUME'));
    await d.attendre('les volumes', `document.querySelector(${s(banque)}) === null`);
    await d.sansReproche();
  });
});
