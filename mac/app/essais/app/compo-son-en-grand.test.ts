// Le son en grand (S108), le tiroir qu'ouvre « Sculpter », en Expert (hors Expert, S213 : simple-sculpter.test.ts) :
// dans la galerie, devant un faux moteur, chaque page s'ouvre, se règle et s'annule, rien n'est coupé ni hors d'atteinte
// à aucune taille, le tiroir suit la piste choisie, se replie de trois façons, et l'écart de ses pages avec leur planche
// (grille/Sculpter…) se relève, à la place qu'elles avaient. Puis dans l'app, avec le vrai moteur : ce qu'on y règle
// s'entend. Le relevé : mac/build/ecarts-son-en-grand.txt.
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import type { OutilsDeVue, VueGrille } from '../../src/interface/galerie/grille/types';
import { taille } from '../../src/interface/modes/taille';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { COMPO_SON_EN_GRAND as T } from '../../src/interface/textes/compo-son-en-grand';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SCULPTER_FUT } from '../../src/interface/textes/sculpter-fut';
import { VUES as VUE_ESSENTIEL } from '../../src/interface/modes/tiroirs/son/sculpter/planches-grille';
import { VUES as VUE_EFFETS } from '../../src/interface/modes/tiroirs/son/sculpter/pages/effets/planches-grille';
import { VUES as VUE_FILTRES } from '../../src/interface/modes/tiroirs/son/sculpter/pages/filtres/planches-grille';
import { VUES as VUE_FUT } from '../../src/interface/modes/tiroirs/son/sculpter/pages/fut/planches-grille';
import { VUES as VUE_MOUVEMENT } from '../../src/interface/modes/tiroirs/son/sculpter/pages/mouvement/planches-grille';
import { VUES as VUE_SOURCE } from '../../src/interface/modes/tiroirs/son/sculpter/pages/source/planches-grille';
import { comparer, MAQUETTES, type Zone } from '../captures/comparer';
import { GRAND, morceauCompo, MOYEN, ouvrirCompo, PORTABLE } from './compo';
import { morceau } from './grille';
import { COUPES, dans, DEFILE, INATTEIGNABLES, TIROIR } from './son-en-grand';
import { laDemo, s, toutFermer } from './parcours';

const [ACCORDS, MELODIE, BATTERIE, PLUS] = [0, 3, 4, 8] as const;
const PETITE = [1180, 760] as const;
const TAILLES = [PORTABLE, MOYEN, GRAND, PETITE] as const;
const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `compo-son-en-grand-${process.pid}`);
const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'ecarts-son-en-grand.txt');

const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const existe = (selecteur: string): string => `document.querySelector(${s(selecteur)}) !== null`;
const reglage = (id: string, rang = 0): string => dans(`[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`);
/** Un étage du fil du son, par son nom. */
const etage = (nom: string): string => dans(`[role=group]${nomme(SCULPTER.fil.nom)} button${nomme(nom)}`);
const futDuFil = (nom: string): string => dans(`[role=group]${nomme(SCULPTER.fil.kit)} button${nomme(nom)}`);
const SUITE = dans('.pose .suite button');

/** Les pages, et comment y aller depuis le fil : un instrument, puis le kit. */
const E = SCULPTER.fil.etages;
const INSTRUMENT = ['essentiel', 'source', 'filtres', 'mouvement', 'effets'] as const;
const KIT = ['essentiel', 'fut', 'mouvement', 'effets'] as const;
type Page = (typeof INSTRUMENT)[number] | (typeof KIT)[number];

const note = (ligne: string): void => appendFileSync(RELEVE, `${ligne}\n`);

describe('dans la galerie, devant un faux moteur', () => {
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
  const image = (): Promise<unknown> =>
    lire('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))');
  /** Le temps d'un lot vers le faux moteur, et d'un son lu. */
  const lot = (): Promise<unknown> => lire('new Promise((ok) => setTimeout(ok, 80))');
  async function ouvrir(piste: number, dimensions: readonly [number, number] = PORTABLE, tiroir = true): Promise<void> {
    expect(await g.ouvrir('compo-SocleSon', dimensions[0], dimensions[1])).toBe(false);
    await g.executer(POSEE);
    await lire('void window.compo.modes.mettreExpert(true)');
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    if (!tiroir) await lire('void window.compo.modes.fermerTiroir()');
    await image();
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    expect(await lire(existe(selecteur)), selecteur).toBe(true);
    await lire(`void document.querySelector(${s(selecteur)}).scrollIntoView({ block: 'nearest' })`);
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const frapper = async (selecteur: string, ...touches: string[]): Promise<void> => {
    expect(await lire(existe(selecteur)), selecteur).toBe(true);
    await lire(`void document.querySelector(${s(selecteur)}).focus()`);
    for (const t of touches) await g.touche(t);
    await image();
  };
  const projet = (): Promise<unknown> => lire('window.compo.atelier.projet');
  const envoyes = (): Promise<number> => lire('window.compo.pont.envoyes.length');
  const page = (): Promise<string | null> =>
    lire(`document.querySelector(${s(dans('.sculpter'))})?.dataset.page ?? null`);
  /** Un geste : le projet change, le moteur l'apprend, et une seule annulation rend le projet d'avant. */
  async function geste(faire: () => Promise<void>): Promise<void> {
    await lot();
    const [avant, partis] = [await projet(), await envoyes()];
    await faire();
    await lot();
    expect(await projet()).not.toEqual(avant);
    expect(await envoyes()).toBeGreaterThan(partis);
    await lire('void window.compo.atelier.annuler()');
    await lot();
    expect(await projet()).toEqual(avant);
  }
  /** Va à cette page par le fil, comme à la main (les effets et les fils du kit passent par L'essentiel). */
  async function allerA(p: Page, kit: boolean): Promise<void> {
    if (!kit) await cliquer(etage(E[p as (typeof INSTRUMENT)[number]]));
    else if (p === 'essentiel') await cliquer(futDuFil(SCULPTER.fil.leKit));
    else if (p === 'fut') await cliquer(futDuFil('Kick'));
    else {
      await cliquer(futDuFil(SCULPTER.fil.leKit));
      await cliquer(`${SUITE}:nth-child(${p === 'effets' ? 1 : 2})`);
    }
    expect(await page()).toBe(p);
  }

  // --- Les tailles de fenêtre ---------------------------------------------------------------------------------

  it.each(TAILLES)('%i × %i : le tiroir a sa place, ses pages ne coupent rien et tout s’atteint', async (l, h) => {
    const place = taille(l, h).tiroirs.son;
    for (const [tranche, pages] of [
      [MELODIE, INSTRUMENT],
      [BATTERIE, KIT],
    ] as const) {
      await ouvrir(tranche, [l, h]);
      expect(
        await lire(`(() => { const r = document.querySelector(${s(TIROIR)}).getBoundingClientRect();
          return { x: r.x, y: r.y, largeur: r.width, hauteur: r.height }; })()`),
      ).toEqual(place);
      for (const p of pages) {
        await allerA(p, tranche === BATTERIE);
        const nom = `${tranche === BATTERIE ? 'kit, ' : ''}${p}`;
        await g.photographier(join(DOSSIER, `${p}-${tranche}-${l}-${h}.png`), l, h);
        expect.soft(await lire(COUPES), nom).toEqual([]);
        const [dispo, pris] = await lire<[number, number]>(
          `(() => { const v = document.querySelector(${s(dans('.page'))}); return [v.clientHeight, v.scrollHeight]; })()`,
        );
        note(
          `${l} × ${h}, ${nom} : ${pris <= dispo ? `tient (${dispo} de haut)` : `défile de ${pris - dispo} (${pris} pour ${dispo})`}`,
        );
        expect.soft(await lire(INATTEIGNABLES), nom).toEqual([]);
      }
      // La tête et le bas sont là, et ne dépassent pas.
      expect(
        await lire(`(() => { const t = document.querySelector(${s(dans('.tete'))});
          return t.scrollWidth > t.clientWidth || t.getBoundingClientRect().right > innerWidth; })()`),
      ).toBe(false);
    }
  });

  // Quand l'écran de l'enveloppe est bas, sa glissière « Courbe de l'attaque », invisible tant qu'on ne le survole pas,
  // passait sur les poignées « Maintien » et « Relâche ».
  it.each([MOYEN, PETITE])('à %i × %i, les poignées de l’enveloppe passent devant sa glissière', async (l, h) => {
    await ouvrir(MELODIE, [l, h]);
    await allerA('mouvement', false);
    expect(await lire(INATTEIGNABLES)).toEqual([]);
  });

  // --- Les pages basses ----------------------------------------------------------------------------------------

  // Dessinée pour 578 de haut, la page du fût se serre : à la taille principale, elle tient.
  it('à 1440 × 900, la page du fût tient sans défiler, sur ses deux faces', async () => {
    await ouvrir(BATTERIE);
    await allerA('fut', true);
    for (const face of [1, 2]) {
      if (face === 2) await cliquer(dans(`.pose [aria-label="${SCULPTER_FUT.faces.dit}"]`));
      expect(await lire(DEFILE), `face ${face}`).toBeLessThanOrEqual(0);
      expect(await lire(COUPES), `face ${face}`).toEqual([]);
      expect(await lire(INATTEIGNABLES), `face ${face}`).toEqual([]);
    }
    await cliquer(dans(`.pose [aria-label="${SCULPTER_FUT.faces.dit}"]`));
  });

  // Dans les fenêtres basses, une page défile encore : de ce qu'il lui faut pour ne rien couper, pas plus.
  it.each([
    [...PETITE, 'source', MELODIE, 50],
    [...PETITE, 'fut', BATTERIE, 140],
    [...PETITE, 'essentiel', BATTERIE, 70],
    [...MOYEN, 'source', MELODIE, 5],
    [...MOYEN, 'fut', BATTERIE, 65],
  ] as const)('à %i × %i, la page « %s » de la tranche %i défile de %i au plus', async (l, h, p, tranche, plus) => {
    await ouvrir(tranche, [l, h]);
    await allerA(p, tranche === BATTERIE);
    expect(await lire(DEFILE)).toBeLessThanOrEqual(plus);
    expect(await lire(COUPES)).toEqual([]);
  });

  // --- La bande et la piste -----------------------------------------------------------------------------------

  it('la bande des pistes reste visible et vivante, et le tiroir suit la piste choisie', async () => {
    await ouvrir(MELODIE);
    expect(
      await lire(`(() => { const z = document.querySelector('section[data-zone="pistes"]');
        return !z.inert && z.getBoundingClientRect().top >= document.querySelector(${s(TIROIR)}).getBoundingClientRect().bottom; })()`),
    ).toBe(true);
    // Rien ne la couvre : on la touche en son milieu.
    expect(
      await lire(`(() => { const z = document.querySelector('section[data-zone="pistes"]');
        const r = z.getBoundingClientRect();
        return z.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
    ).toBe(true);
    await allerA('filtres', false);
    await lire('void window.compo.lieux.choisirPiste(0)');
    await image();
    expect(await lire(`document.querySelector(${s(dans('.tete .qui'))}).innerText`)).toBe(
      await lire('window.compo.atelier.nomDe(0)'),
    );
    // La page des instruments est gardée d'une piste à l'autre ; la batterie a la sienne.
    expect(await page()).toBe('filtres');
    await lire(`void window.compo.lieux.choisirPiste(${BATTERIE})`);
    await image();
    expect(await lire(existe(futDuFil(SCULPTER.fil.leKit)))).toBe(true);
    await lire(`void window.compo.lieux.choisirPiste(${MELODIE})`);
    await image();
    expect(await page()).toBe('filtres');
  });

  it('une piste de plus (tranche 8) se sculpte comme les autres ; DS | ATELIER n’y est pas', async () => {
    await ouvrir(ACCORDS);
    await lire(`void window.compo.atelier.faire({ op: 'ajouter_piste', sorte: 'melodie' })`);
    await lire(`void window.compo.lieux.choisirPiste(${PLUS})`);
    await image();
    expect(await lire(existe(dans(nomme(CADRE.onglets.cote))))).toBe(false);
    for (const p of INSTRUMENT) {
      await allerA(p, false);
      expect(await lire(COUPES), p).toEqual([]);
    }
    await allerA('essentiel', false);
    await geste(() => frapper(reglage('tranche.volume'), 'Home'));
    expect(await lire(`window.compo.atelier.projet.pistes[${PLUS}] !== undefined`)).toBe(true);
    // Retirée alors qu'elle est ouverte : le tiroir rend du vide, sans lever.
    await lire(`void window.compo.atelier.faire({ op: 'retirer_piste', tranche: ${PLUS} })`);
    await lire(`void window.compo.atelier.choisirPiste(${PLUS})`);
    await image();
    expect(await lire(existe(dans('.page')))).toBe(false);
    expect(await lire(existe(dans(nomme(T.replier))))).toBe(true);
  });

  it('un projet sans aucune piste : le tiroir ne lève pas, et se replie', async () => {
    await ouvrir(MELODIE);
    await lire(
      `(() => { const a = window.compo.atelier; while (a.places.length > 0) a.faire({ op: 'retirer_piste', tranche: a.places.at(-1) }); })()`,
    );
    await image();
    expect(await lire(`window.compo.atelier.places.length`)).toBe(0);
    expect(await lire(existe(dans('.page')))).toBe(false);
    await cliquer(dans(nomme(T.replier)));
    expect(await lire(existe(TIROIR))).toBe(false);
  });

  // --- Se replier -----------------------------------------------------------------------------------------------

  it('se replie par Échap, par son « Sculpter », au changement de mode ; « Sculpter » du panneau le déplie', async () => {
    await ouvrir(MELODIE, PORTABLE, false);
    const sculpterDuSon = 'section[data-zone="son"] .sculpter';
    expect(await lire(`document.querySelector(${s(sculpterDuSon)}).innerText.trim()`)).toBe(COMPO_SON.sculpter);
    await cliquer(sculpterDuSon);
    expect(await lire(existe(TIROIR))).toBe(true);
    // Ce qu'il recouvre ne se touche plus.
    expect(await lire(`document.querySelector('section[data-zone="son"]').inert`)).toBe(true);
    expect(await lire(`document.querySelector('section[data-zone="grille"]').inert`)).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(existe(TIROIR))).toBe(false);
    expect(await lire(`document.querySelector('section[data-zone="son"]').inert`)).toBe(false);
    await cliquer(sculpterDuSon);
    await cliquer(dans(nomme(T.replier)));
    expect(await lire(existe(TIROIR))).toBe(false);
    await cliquer(sculpterDuSon);
    await g.touche('Tab');
    await image();
    expect(await lire(`document.querySelector('.fenetre.modes').dataset.mode`)).toBe('live');
    expect(await lire(existe(TIROIR))).toBe(false);
  });

  it('Échap sert d’abord à ce qui est en cours : une source en main, la palette des sources', async () => {
    await ouvrir(MELODIE);
    const lier = dans(`[role=group]${nomme(SCULPTER.bouge.titre)} .lier button`);
    await cliquer(lier);
    expect(await lire(existe(dans(`[role=group]${nomme(SCULPTER.bouge.sources)}`)))).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(existe(dans(`[role=group]${nomme(SCULPTER.bouge.sources)}`)))).toBe(false);
    expect(await lire(existe(TIROIR))).toBe(true);
    // Une source prise : la toucher d'abord, puis renoncer.
    await cliquer(lier);
    await cliquer(dans(`[role=group]${nomme(SCULPTER.bouge.sources)} [data-source]`));
    expect(await lire(existe(dans('.suit')))).toBe(false);
    await g.touche('Escape');
    await image();
    expect(await lire(existe(TIROIR))).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(existe(TIROIR))).toBe(false);
  });

  it('une source en main se pose sur un réglage, et cela s’annule', async () => {
    await ouvrir(MELODIE);
    await allerA('source', false);
    await cliquer(dans(`[role=group]${nomme(SCULPTER.bouge.titre)} .lier button`));
    await cliquer(dans(`[role=group]${nomme(SCULPTER.bouge.sources)} [data-source="velocite"]`));
    await geste(() => cliquer(reglage('melange.bruit')));
  });

  // --- Chaque page s'ouvre, se règle et s'annule --------------------------------------------------------------

  it('chaque page d’un instrument s’ouvre par le fil, se règle et s’annule', async () => {
    await ouvrir(MELODIE);
    await allerA('essentiel', false);
    await geste(() => frapper(reglage('macro.valeur'), 'Home'));
    await allerA('source', false);
    await geste(() => frapper(reglage('osc1.onde'), 'End'));
    await allerA('filtres', false);
    await geste(() => frapper(reglage('filtre1.coupure'), 'Home'));
    await allerA('mouvement', false);
    await geste(() => frapper(reglage('lfo1.vitesse'), 'End'));
    await allerA('effets', false);
    // Un réglage de l'effet montré, puis un effet de plus, posé par la liste à un emplacement libre.
    await geste(() => frapper(dans('.rangees [data-reglage] [tabindex]'), 'End'));
    const libre = await lire<number>(
      `window.compo.atelier.projet.pistes[${MELODIE}].effets.findIndex((e) => e === null)`,
    );
    await cliquer(dans(`[data-emplacement="${libre}"] [role=button]`));
    if (await lire<boolean>(existe(dans('.pose .vide button')))) await cliquer(dans('.pose .vide button'));
    await geste(async () => {
      // La première ligne de la liste est « Your plugins… » (S223) : l'effet est à la suivante.
      await g.touche('ArrowDown');
      await g.touche('Enter');
      await lot();
    });
  });

  it('chaque page du kit s’ouvre, se règle et s’annule', async () => {
    await ouvrir(BATTERIE);
    await allerA('essentiel', true);
    await geste(() => frapper(reglage('tranche.volume'), 'Home'));
    await allerA('fut', true);
    await geste(() => frapper(reglage('fut_corps.accord'), 'End'));
    await allerA('mouvement', true);
    await geste(() => frapper(reglage('suiveur.attaque'), 'End'));
    await allerA('effets', true);
    await geste(async () => {
      if (await lire<boolean>(existe(dans('.pose .vide button')))) {
        await cliquer(dans('.pose .vide button'));
        await g.touche('Enter');
      } else await frapper(dans('.rangees [data-reglage] [tabindex]'), 'End');
      await lot();
    });
  });

  // --- La tête ------------------------------------------------------------------------------------------------

  it('la tête : son précédent et suivant, DS | ATELIER, Varier, et « Sortie » mène au mixage', async () => {
    await ouvrir(MELODIE);
    await geste(async () => {
      await cliquer(dans(nomme(CADRE.onglets.suivant)));
      await lot();
      await lot();
    });
    await cliquer(dans(`.tete button${nomme(SCULPTER.tete.son(await lire('window.compo.atelier.nomDe(3)')))}`)).catch(
      () => cliquer(dans('.tete .choisi')),
    );
    expect(await lire(existe('[data-feuille="sons"]'))).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(existe('[data-feuille]'))).toBe(false);
    expect(await lire(existe(TIROIR))).toBe(true);
    // « Sortie » du fil : le mixage de cette fenêtre, pas le lieu d'aujourd'hui.
    const lieu = await lire<string>('window.compo.lieux.lieu');
    await cliquer(etage(SCULPTER.fil.mixer));
    expect(await lire(existe('section[data-tiroir="mixage"]'))).toBe(true);
    expect(await lire('window.compo.lieux.lieu')).toBe(lieu);
    // DS | ATELIER : dans un morceau qui a des sons de la DS seulement (S213).
    await ouvrir(MELODIE);
    expect(await lire(existe(dans(nomme(CADRE.onglets.cote))))).toBe(false);
    await lire(
      `(async () => { window.compo.pont.reponse = 'abandonner'; await window.compo.atelier.ouvrirImporte(${JSON.stringify(laDemo())}); })()`,
    );
    await lire(`void window.compo.lieux.choisirPiste(${MELODIE})`);
    await image();
    const autre = `${nomme(CADRE.onglets.cote)} [role=radio][aria-checked="false"]`;
    await geste(() => cliquer(dans(autre)));
  });

  // --- Les planches -------------------------------------------------------------------------------------------

  /** Ce qu'une planche de Sculpter pose : ses valeurs, ses fils, sa télémétrie. Écrit pour l'ancienne fenêtre, on le
   * note ici puis on le rejoue dans celle-ci. */
  type Note = [string, unknown[]];
  async function noter(vue: VueGrille, fils: readonly unknown[]): Promise<Note[]> {
    const notes: Note[] = [];
    const garder =
      (nom: string) =>
      (...a: unknown[]): void => {
        notes.push([nom, a]);
      };
    const faux = {
      atelier: {
        regler: garder('regler'),
        faire: garder('faire'),
        noterEcran: garder('noterEcran'),
        jeu: { jouer: garder('jouer') },
        projet: { pistes: Array.from({ length: 11 }, () => ({ son: { fils } })) },
      },
      lieux: {},
      pont: {},
      dire: garder('dire'),
      souffler: async (): Promise<void> => void notes.push(['souffler', []]),
    } as unknown as OutilsDeVue;
    const avant = {
      window: (globalThis as { window?: unknown }).window,
      document: (globalThis as { document?: unknown }).document,
    };
    Object.assign(globalThis, {
      window: {},
      document: { querySelector: (sel: string) => ({ focus: () => notes.push(['focus', [sel]]) }) },
    });
    try {
      await vue.poser?.(faux);
    } finally {
      Object.assign(globalThis, avant);
    }
    return notes;
  }

  const PLANCHES = [...VUE_ESSENTIEL, ...VUE_SOURCE, ...VUE_FILTRES, ...VUE_MOUVEMENT, ...VUE_EFFETS, ...VUE_FUT];

  it.each(PLANCHES)(
    '$planche : le fil et la page, à la place qu’ils avaient, contre la planche : l’écart se relève',
    async (vue) => {
      const tranche = vue.etat?.piste ?? MELODIE;
      await ouvrir(tranche);
      await lire(`(async () => { await window.compo.atelier.ouvrirImporte(${JSON.stringify(morceau())}); })()`);
      await lire(`void window.compo.lieux.choisirPiste(${tranche})`);
      await image();
      await lot();
      const fils = await lire<unknown[]>(`window.compo.atelier.projet.pistes[${tranche}].son.fils`);
      for (const [nom, args] of await noter(vue, fils)) {
        const arg = JSON.stringify(args);
        if (nom === 'souffler') await lot();
        else if (nom === 'focus') await lire(`void document.querySelector(${s(args[0] as string)})?.focus()`);
        else if (nom === 'dire') await lire(`void window.galerie.dire(...${arg})`);
        else if (nom === 'jouer') await lire(`void window.compo.atelier.jeu.jouer(...${arg})`);
        else await lire(`void window.compo.atelier.${nom}(...${arg})`);
        await image();
      }
      // La place que la planche donne à la page (578 de haut) : on agrandit le tiroir de ce qu'il faut, sans changer la
      // fenêtre (les pages suivent sa hauteur, et la planche est à 900).
      await lire(`(() => { const v = document.querySelector(${s(dans('.pose'))}).parentElement;
      const t = document.querySelector(${s(TIROIR)});
      t.style.height = (t.getBoundingClientRect().height + 578 - v.clientHeight) + 'px';
      // Son voile et lui passent alors devant la bande des pistes.
      t.parentElement.style.zIndex = '50'; })()`);
      await image();
      await lot();
      const reperes = await lire<{ fil: number; page: number; bas: number; hauteur: number }>(`(() => {
      const y = (e) => document.querySelector(e).getBoundingClientRect().y;
      return { fil: y(${s(dans('.fil'))}), page: y(${s(dans('.page'))}), bas: y(${s(dans('.bas'))}),
        hauteur: document.querySelector(${s(dans('.page'))}).clientHeight };
    })()`);
      expect(reperes.hauteur).toBe(578);
      const photo = join(DOSSIER, `planche-${vue.nom}.png`);
      await g.photographier(photo, 1440, 900);
      const image1 = PNG.sync.read(readFileSync(photo));
      const reference = PNG.sync.read(readFileSync(join(MAQUETTES, `${vue.planche}.png`)));
      const decoupe = (source: PNG, z: Zone): Buffer => {
        const part = new PNG({ width: z.largeur, height: z.hauteur });
        PNG.bitblt(source, part, z.x, z.y, z.largeur, z.hauteur, 0, 0);
        return PNG.sync.write(part);
      };
      // Les planches ne jugent plus (mac/PLAN-SIMPLE.md) : elles sont en français, l'écran en anglais. L'écart se relève,
      // avec un « ! » devant ce qui passe l'ancienne tolérance, comme dans grille-vues et compo-vues.
      for (const [zone, z] of Object.entries(vue.zones)) {
        // Sur la planche : le fil à 114, la page à 204, le bas à 794 (dans sa carte, 12 sous son bord).
        if (z.y < 100) continue;
        const dy = z.y >= 794 ? reperes.bas - 806 : z.y >= 204 ? reperes.page - 204 : reperes.fil - 114;
        const ici = { ...z, y: z.y + Math.round(dy) };
        const r = comparer(decoupe(image1, ici), decoupe(reference, z), {
          ecarts: join(DOSSIER, 'ecarts', `${vue.nom}-${zone.replace(/[^\p{L}\d]+/gu, '-')}.png`),
        });
        const permis = z.permis ?? 0.01;
        note(
          `${r.part >= permis ? '! ' : ''}${vue.planche}, ${zone} : ${(r.part * 100).toFixed(2).replace('.', ',')} % (permis ${(permis * 100).toFixed(1).replace('.', ',')})`,
        );
      }
    },
  );
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('ce qu’on règle dans le tiroir s’entend, et s’annule', async () => {
    const p = await ouvrirCompo('compo-son-en-grand-moteur', PORTABLE, { expert: true });
    await p.attendre('la zone du son', existe('section[data-zone="son"] .sculpter'));
    await p.toucher(COMPO_SON.sculpter);
    await p.attendre('le tiroir', existe(TIROIR));
    // La piste d'arrivée : les accords, que le morceau des planches joue en nappes.
    await p.attendre(
      'ses accords',
      `document.querySelector(${s(dans('.tete .qui'))}).innerText === ${s(morceauCompo().pistes[ACCORDS]?.nom ?? '')}`,
    );
    const crete = async (): Promise<number> => {
      await p.releves(20);
      await p.oublier();
      return p.crete(ACCORDS, 0, 64, 64, 30);
    };
    await p.lire();
    await p.sonne(ACCORDS);
    const avant = await crete();
    // La coupure au plus bas, sur la page des filtres.
    await p.toucher(E.filtres);
    await p.attendre('la page des filtres', existe(reglage('filtre1.coupure')));
    await p.touche('Home', {}, reglage('filtre1.coupure'));
    const bouche = await crete();
    note(`vrai moteur, coupure au plus bas : ${avant.toFixed(1)} dB → ${bouche.toFixed(1)} dB`);
    expect(bouche, `${avant} dB avant`).toBeLessThan(avant - 6);
    await p.annuler();
    expect(await crete()).toBeGreaterThan(bouche + 6);
    // Le volume de la piste, sur L'essentiel.
    await p.toucher(E.essentiel);
    await p.attendre('L’essentiel', existe(reglage('tranche.volume')));
    await p.touche('Home', {}, reglage('tranche.volume'));
    await p.tait(ACCORDS);
    await p.annuler();
    await p.sonne(ACCORDS);
    await p.arreter();
    await p.sansReproche();
  });
});
