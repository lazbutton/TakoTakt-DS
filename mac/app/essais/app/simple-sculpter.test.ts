// Le son en grand sur une page (mac/PLAN-SIMPLE.md, S213) : hors Expert, « Shape » n'ouvre qu'« Essentials », sans fil
// ni onglets, avec les effets de la piste dans une rangée ; un kit garde ses fûts. Dans la galerie : ce qui se montre,
// aux six tailles, ce qui défile, ce qui prend le focus, les gestes de la rangée. Puis dans l'app, avec le vrai moteur :
// poser, régler, couper, déplacer et retirer un effet s'entend, et s'annule.
//
//   ATELIER_ESSAIS=app npx vitest run essais/app/simple-sculpter
//
// Ce qui défile, taille par taille : mac/build/simple-sculpter.txt. En Expert : compo-son-en-grand.test.ts.
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import compo from '../../../maquettes/compo/donnees.json';
import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { MODULES } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { COMPO_MACROS } from '../../src/interface/textes/compo-macros';
import { MIXER } from '../../src/interface/textes/mixer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import type { Projet } from '../../src/modele';
import { ouvrirCompo, PORTABLE } from './compo';
import { laDemo, s, SONNE, toutFermer } from './parcours';
import { COUPES, dans, DEFILE, INATTEIGNABLES, TIROIR } from './son-en-grand';

const [ACCORDS, MELODIE, BATTERIE, ACIDE] = [0, 3, 4, 8] as const;
const TAILLES = compo.tailles.map((t) => t.fenetre as [number, number]);
const DOSSIER = join(import.meta.dirname, '..', '..', '..', 'build', 'essais-app', `simple-sculpter-g-${process.pid}`);
const RELEVE = join(import.meta.dirname, '..', '..', '..', 'build', 'simple-sculpter.txt');

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
const RANGEE = dans('[data-rangee-effets]');
const PASTILLE = (rang: number): string => `${RANGEE} button.effet[data-rang="${rang}"]`;
const AJOUTER = `${RANGEE} button.ajouter`;
const reglage = (id: string, rang = 0): string => dans(`[data-reglage="${id}"][data-rang="${rang}"] [tabindex]`);
const futDuFil = (nom: string): string => dans(`${nomme(SCULPTER.fil.kit)} button${nomme(nom)}`);
const nomDe = (sorte: string): string => MODULES.find((m) => m.module === sorte)?.nom ?? sorte;
/** La ligne d'une liste ouverte. */
const ligne = (nom: string): string =>
  `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)})`;

/** Ce qu'Expert seul montre dans ce tiroir. */
const CACHE: Readonly<Record<string, string>> = {
  'le fil du son': nomme(SCULPTER.fil.nom),
  'ce qui bouge': nomme(SCULPTER.bouge.titre),
  'une puce de fil': '[data-fil]',
  'une source qu’on glisse': '[data-source]',
  'la rangée du bas': '.bas',
  'le volet des macros': nomme(COMPO_MACROS.ouvrirToutes),
  'DS | ATELIER': nomme(CADRE.onglets.cote),
  'les effets et les fils du kit': '.pose .suite button',
};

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
  const existe = (selecteur: string): Promise<boolean> => lire(`${q(selecteur)} !== null`);
  const choisir = async (piste: number): Promise<void> => {
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    await image();
  };
  async function ouvrir(piste: number, [l, h]: readonly [number, number] = PORTABLE, sortes: string[] = []) {
    expect(await g.ouvrir('compo-SocleSon', l, h)).toBe(false);
    await g.executer(POSEE);
    await choisir(piste);
    // Les sons du morceau ont leurs effets : on part d'une chaîne vide.
    await lire(`(() => { const a = window.compo.atelier;
      a.projet.pistes[${piste}].effets.forEach((e, emplacement) => {
        if (e !== null) a.faire({ op: 'poser_effet', tranche: ${piste}, emplacement, effet: null }); }); })()`);
    for (const [i, sorte] of sortes.entries())
      await lire(`void window.compo.atelier.faire({ op: 'poser_effet', tranche: ${piste}, emplacement: ${i},
        effet: { sorte: ${s(sorte)}, reglages: {} } })`);
    await image();
  }
  const cliquer = async (selecteur: string): Promise<void> => {
    expect(await existe(selecteur), selecteur).toBe(true);
    await lire(`void ${q(selecteur)}.scrollIntoView({ block: 'nearest' })`);
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  const option = async (nom: string): Promise<void> => {
    expect(await lire(`${ligne(nom)} !== undefined`), nom).toBe(true);
    await lire(`${ligne(nom)}.click()`);
    await image();
  };
  const page = (): Promise<string> => lire(`${q(dans('.sculpter'))}.dataset.page`);
  const projet = (): Promise<unknown> => lire('window.compo.atelier.projet');
  const annuler = async (): Promise<void> => {
    await lire('void window.compo.atelier.annuler()');
    await image();
  };
  const chaine = (piste: number): Promise<string[]> =>
    lire(`window.compo.atelier.projet.pistes[${piste}].effets.flatMap((e) => (e === null ? [] : [e.sorte]))`);
  /** L'effet dont la rangée montre les réglages, et combien elle en montre. */
  const montre = (): Promise<[string, number]> =>
    lire(`((r) => [r?.getAttribute('aria-label') ?? '', r?.querySelectorAll('[data-reglage]').length ?? 0])(
      ${q(`${RANGEE} .rangee`)})`);

  const HUIT = ['saturation', 'compresseur', 'egaliseur', 'chorus', 'resonateur', 'distorsion', 'echo', 'reverbe'];

  it.each(TAILLES)('%i × %i : une page, rien n’est coupé, tout s’atteint', async (l, h) => {
    for (const [nom, piste, sortes] of [
      ['un instrument sans effet', MELODIE, []],
      ['un instrument à huit effets', MELODIE, HUIT],
      ['un kit à trois effets', BATTERIE, HUIT.slice(0, 3)],
    ] as const) {
      await ouvrir(piste, [l, h], [...sortes]);
      const cas = `${l} × ${h}, ${nom}`;
      expect(await page(), cas).toBe('essentiel');
      // Le clavier, dans la tête.
      expect(await existe(dans('.tete .clavier')), cas).toBe(true);
      for (const [quoi, selecteur] of Object.entries(CACHE))
        expect(await existe(dans(selecteur)), `${cas} : ${quoi}`).toBe(false);
      await g.photographier(join(DOSSIER, `${piste}-${sortes.length}-${l}-${h}.png`), l, h);
      expect.soft(await lire(COUPES), cas).toEqual([]);
      expect.soft(await lire(INATTEIGNABLES), cas).toEqual([]);
      const de = await lire<number>(DEFILE);
      appendFileSync(RELEVE, `${cas} : ${de <= 0 ? 'tient' : `défile de ${de}`}\n`);
      // La promesse de la fiche : à 1440 × 900 et au-dessus en hauteur, rien ne défile.
      if (h === 900) expect(de, cas).toBeLessThanOrEqual(0);
    }
    // Un kit garde ses fûts.
    await cliquer(futDuFil('Kick'));
    expect(await page()).toBe('fut');
    expect.soft(await lire(COUPES), 'le fût').toEqual([]);
    const de = await lire<number>(DEFILE);
    appendFileSync(RELEVE, `${l} × ${h}, le fût d’un kit : ${de <= 0 ? 'tient' : `défile de ${de}`}\n`);
    await cliquer(futDuFil(SCULPTER.fil.leKit));
    expect(await page()).toBe('essentiel');
  });

  it('au clavier, le focus ne s’arrête que sur ce qui se voit ; Expert rend tout, le quitter le reprend', async () => {
    await ouvrir(MELODIE, PORTABLE, ['echo']);
    // ⌥Tab, d'élément en élément : chacun de ceux du tiroir se voit, aucun n'est de ceux qu'Expert cache.
    const vus = new Set<string>();
    for (let i = 0; i < 90; i++) {
      await g.touche('Tab', { option: true });
      const ici = await lire<{ nom: string; vu: boolean; cache: boolean } | null>(`((e) => e.closest(${s(TIROIR)}) && {
        nom: e.getAttribute('aria-label') ?? e.innerText, vu: e.checkVisibility({ opacityProperty: true }),
        cache: e.closest(${s(Object.values(CACHE).join(', '))}) !== null })(document.activeElement)`);
      if (ici === null) continue;
      expect(ici).toMatchObject({ vu: true, cache: false });
      vus.add(ici.nom);
    }
    expect(vus.size).toBeGreaterThan(40);
    expect([...vus].some((n) => n.startsWith(nomDe('echo')))).toBe(true);

    await lire('void window.compo.modes.mettreExpert(true)');
    await image();
    expect(await existe(RANGEE)).toBe(false);
    for (const quoi of ['le fil du son', 'ce qui bouge', 'une source qu’on glisse', 'le volet des macros'])
      expect(await existe(dans(CACHE[quoi] ?? '')), quoi).toBe(true);
    await cliquer(dans(`${nomme(SCULPTER.fil.nom)} button${nomme(SCULPTER.fil.etages.filtres)}`));
    await cliquer(dans(nomme(COMPO_MACROS.ouvrirToutes)));
    expect(await existe('[data-volet-des-macros]')).toBe(true);
    expect(await page()).toBe('filtres');
    await lire('void window.compo.modes.mettreExpert(false)');
    await image();
    expect([await page(), await existe('[data-volet-des-macros]')]).toEqual(['essentiel', false]);
    await lire('void window.compo.modes.mettreExpert(true)');
    await image();
    expect(await page()).toBe('filtres');
  });

  it('la tête : le nom du son ouvre la feuille « sons » ; ni « Vary », ni « Cross » ; la DS se dit', async () => {
    await ouvrir(MELODIE);
    const boutons = await lire<string[]>(
      `[...document.querySelectorAll(${s(dans('.tete button'))})].map((b) => b.innerText.trim())`,
    );
    expect(boutons).toContain(CADRE.onglets.garder);
    for (const absent of [CADRE.onglets.varier, SCULPTER.tete.croiser]) expect(boutons).not.toContain(absent);
    await cliquer(dans('.tete .choisi'));
    expect(await lire(`${q('[data-feuille]')}?.dataset.feuille`)).toBe('sons');
    await lire('void window.compo.lieux.fermer()');
    expect(await existe(dans('.dedans .ds'))).toBe(false);

    // Un morceau d'avant, une piste restée du côté de la DS : rien pour en changer, mais c'est écrit.
    await lire(
      `(async () => { window.compo.pont.reponse = 'abandonner'; await window.compo.atelier.ouvrirImporte(${JSON.stringify(laDemo())}); })()`,
    );
    await choisir(MELODIE);
    await lire(`void window.compo.atelier.regler({ tranche: ${MELODIE}, rang: 0, id: 'piste.cote' }, 0)`);
    await image();
    expect(await lire(`${q(dans('.dedans .ds'))}?.innerText`)).toBe(SCULPTER.fil.coteDs);
    expect(await existe(dans(nomme(CADRE.onglets.cote)))).toBe(false);
    await lire('void window.compo.modes.mettreExpert(true)');
    await image();
    expect(await existe(dans(nomme(CADRE.onglets.cote)))).toBe(true);
    expect(await existe(dans('.dedans .ds'))).toBe(false);
  });

  it.each([
    ['un instrument', MELODIE],
    ['un kit', BATTERIE],
  ] as const)('%s : poser, choisir, régler, déplacer, retirer ; un geste, une annulation', async (_, piste) => {
    await ouvrir(piste);
    const depart = await projet();
    expect([await chaine(piste), await montre()]).toEqual([[], ['', 0]]);
    /** La hauteur de la rangée : poser un premier effet ne déplace rien. */
    const haut = (): Promise<number> => lire(`${q(RANGEE)}.getBoundingClientRect().height`);
    const avant = await haut();

    // « + » : ce qu'on pose se montre, avec huit réglages au plus.
    await cliquer(AJOUTER);
    await option(nomDe('echo'));
    expect(await chaine(piste)).toEqual(['echo']);
    expect((await montre())[0]).toBe(nomDe('echo'));
    expect(await haut()).toBe(avant);
    await cliquer(AJOUTER);
    await option(nomDe('chorus'));
    expect(await chaine(piste)).toEqual(['echo', 'chorus']);
    expect((await montre())[0]).toBe(nomDe('chorus'));

    // Un clic sur un effet le choisit et ouvre son menu, qui n'offre pas d'aller où l'on est.
    await cliquer(PASTILLE(0));
    expect((await montre())[0]).toBe(nomDe('echo'));
    expect(
      await lire(`${ligne(MIXER.chaine.couper)} !== undefined && ${ligne(MIXER.chaine.ouvrir)} === undefined`),
    ).toBe(true);
    await option(MIXER.chaine.descendre);
    expect(await chaine(piste)).toEqual(['chorus', 'echo']);
    expect((await montre())[0]).toBe(nomDe('echo'));

    // Son premier réglage : il change le projet, d'une annulation.
    const pose = await projet();
    await lire(`void ${q(`${RANGEE} [data-reglage] [tabindex]`)}.focus()`);
    await g.touche('End');
    await image();
    const regle = await projet();
    await (JSON.stringify(regle) === JSON.stringify(pose) ? g.touche('Home') : Promise.resolve());
    await image();
    expect(await projet()).not.toEqual(pose);
    await annuler();
    expect(await projet()).toEqual(pose);

    // Son voyant le coupe.
    await cliquer(`${RANGEE} ${nomme(SCULPTER.rangee.allumer(nomDe('echo')))}`);
    expect(await lire(`${q(PASTILLE(1))}.classList.contains('eteint')`)).toBe(true);
    await annuler();
    expect(await projet()).toEqual(pose);

    // Les gestes que dit la ligne d'aide : ⌥↑ et ⌥↓ déplacent, Suppr retire ; y arriver au clavier le choisit.
    expect(await lire(`${q(PASTILLE(0))}.closest('[data-aide]').dataset.aide`)).toBe('sculpter-effets');
    await lire(`void ${q(PASTILLE(0))}.focus()`);
    await image();
    expect((await montre())[0]).toBe(nomDe('chorus'));
    await g.touche('ArrowDown', { option: true });
    await image();
    expect([await chaine(piste), (await montre())[0]]).toEqual([['echo', 'chorus'], nomDe('chorus')]);
    await g.touche('ArrowUp', { option: true });
    await image();
    expect([await chaine(piste), (await montre())[0]]).toEqual([['chorus', 'echo'], nomDe('chorus')]);
    await g.touche('Delete');
    await image();
    // Retiré : celui qui reste se montre, et garde le focus.
    expect(await lire(`document.activeElement === ${q(PASTILLE(1))}`)).toBe(true);
    expect([await chaine(piste), (await montre())[0]]).toEqual([['echo'], nomDe('echo')]);
    await annuler();
    expect([await chaine(piste), (await montre())[0]]).toEqual([['chorus', 'echo'], nomDe('chorus')]);

    // Une autre piste a sa chaîne ; revenu, la première a gardé la sienne.
    await choisir(ACCORDS);
    expect(await chaine(piste)).toEqual(['chorus', 'echo']);
    await choisir(piste);
    expect(await projet()).toEqual(pose);

    // Les gestes faits, un par un, se défont : poser deux fois, descendre, ⌥↓, ⌥↑.
    for (let i = 0; i < 5; i++) await annuler();
    expect(await projet()).toEqual(depart);
  });

  it('chacun des effets se pose par « + », et ses réglages tiennent dans la rangée', async () => {
    await ouvrir(MELODIE);
    const sortes = MODULES.filter((m) => m.famille !== null);
    expect(sortes.length).toBeGreaterThanOrEqual(25);
    for (const m of sortes) {
      await cliquer(AJOUTER);
      await option(m.nom);
      expect(await chaine(MELODIE), m.nom).toEqual([m.module]);
      const [nom, n] = await montre();
      expect(nom).toBe(m.nom);
      expect(n, m.nom).toBeGreaterThan(0);
      expect(n, m.nom).toBeLessThanOrEqual(8);
      expect.soft(await lire(COUPES), m.nom).toEqual([]);
      await annuler();
    }
  });
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('poser, régler, déplacer, couper et retirer un effet depuis « Essentials » s’entend, et s’annule', async () => {
    const c = await ouvrirCompo('simple-sculpter', PORTABLE);
    /** Vingt relevés neufs. Une porte fermée laisse passer sa plage : sous −100 dB, la piste se tait. */
    const entendre = async (quoi: string, oui: boolean): Promise<void> => {
      await c.oublier();
      await c.attendre(
        `${quoi} : la piste ${oui ? 's’entend' : 'se tait'}`,
        `window.haut(${ACIDE}, 20) ${oui ? `> ${SONNE}` : '< -100'}`,
      );
    };
    const poser = async (sorte: string): Promise<void> => {
      await c.cliquer(AJOUTER);
      await c.option(nomDe(sorte));
      await c.attendre(
        `${nomDe(sorte)} montré`,
        `${q(`${RANGEE} .rangee`)}?.getAttribute('aria-label') === ${s(nomDe(sorte))}`,
      );
    };
    const menu = async (rang: number, action: string): Promise<void> => {
      await c.cliquer(PASTILLE(rang));
      await c.option(action);
    };
    const T = MIXER.chaine;

    await c.cliquer(`section[data-zone="pistes"] [data-tranche="${ACIDE}"] .choisir`);
    await c.tiroir('son');
    await c.attendre('la rangée', `${q(RANGEE)} !== null`);
    // Le son de la piste arrive avec l'effet, muet au repos, que mène une de ses molettes (S212) : ôté d'abord.
    await menu(0, T.retirer);
    await c.attendre('la rangée vide', `document.querySelector(${s(PASTILLE(0))}) === null`);
    const depart: Projet = (await c.enregistrer('depart')).projet;
    expect(depart.pistes[ACIDE]?.effets.every((e) => e === null)).toBe(true);
    await c.lire();
    await entendre('au départ', true);

    // Une porte si haute qu'elle se ferme devant le son nu.
    await poser('porte');
    await c.touche('End', {}, reglage('porte.seuil'));
    await entendre('la porte posée et fermée', false);
    // Poussé de 24 dB après elle, il reste muet ; avant elle, il la traverse.
    await poser('limiteur');
    await c.touche('End', {}, reglage('limiteur.gain', 1));
    await entendre('le limiteur après la porte', false);
    await menu(1, T.monter);
    await entendre('le limiteur avant la porte', true);
    await c.photo('effets');
    await c.annuler();
    await entendre('le déplacement annulé', false);
    await menu(0, T.couper);
    await entendre('la porte coupée', true);
    await c.annuler();
    await entendre('la coupure annulée', false);
    await menu(0, T.retirer);
    await entendre('la porte retirée', true);
    await c.annuler();
    await entendre('le retrait annulé', false);
    // Ce qu'on a posé et réglé, quatre gestes.
    for (let i = 0; i < 4; i++) await c.annuler();
    await entendre('tout annulé', true);
    await c.arreter();
    expect({ ...(await c.enregistrer('rendu')).projet, ecran: {} }).toEqual({ ...depart, ecran: {} });
    await c.sansReproche();
  });
});
