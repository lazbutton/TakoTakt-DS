// « Tout régler » (S114) : le volet qui montre tout du pas et du motif, à gauche du panneau du son, dans la fenêtre à deux
// modes. Dans la galerie, de vrais événements : chaque réglage que le panneau n'a pas, sur un pas ou plusieurs, un
// instrument, une piste de plus, un fût ; à toutes les tailles. Puis, avec le vrai moteur : un verrou et la transposition
// s'entendent et s'annulent.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { construireGalerie, lancerGalerie, POSEE, type GalerieOuverte } from '../../outils/galerie';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { ROULEAU as R } from '../../src/interface/textes/composer-complet';
import { A_PORTEE, GRAND, MOYEN, ouvrirCompo, PORTABLE } from './compo';
import { auMorceauDe, BASSE, BATTERIE, MELODIE, projetNu, regle, s, toutFermer } from './parcours';

const T = COMPO_SON.detail;
const ACIDE = 8;
/** Le volume de la voix, tel que la liste de ce qui se verrouille le nomme. */
const VOLUME = 'Amp, Voice volume';
const VOLET = '[data-detail]';
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const nomme = (nom: string): string => `[aria-label=${s(nom)}]`;
/** Au panneau du son, ou à celui d'une frappe tenue dans un kit. */
const OUVRIR = `section:is([data-zone="son"], [data-zone="fut"]) ${nomme(T.ouvrir)}`;
const NOM = `((e) => e.getAttribute('aria-label') ?? e.innerText.trim())`;
/** Une ligne d'une liste ouverte. */
const ligne = (nom: string): string =>
  `[...document.querySelectorAll('[role=option]')].find((o) => o.innerText.trim() === ${s(nom)})`;

describe('dans la galerie, devant un faux moteur', () => {
  const DOSSIER = join(import.meta.dirname, '../../../build/essais-app', `compo-tout-regler-${process.pid}`);
  let g: GalerieOuverte;
  beforeAll(async () => {
    rmSync(DOSSIER, { recursive: true, force: true });
    mkdirSync(DOSSIER, { recursive: true });
    await construireGalerie(DOSSIER);
    g = await lancerGalerie(DOSSIER);
  });
  afterAll(() => g.fermer());
  afterEach(async () => expect(await g.erreurs()).toEqual([]));

  const lire = <V>(code: string): Promise<V> => g.executer<V>(code);
  const image = (): Promise<unknown> => lire('new Promise((ok) => requestAnimationFrame(() => ok(true)))');
  const cliquer = async (selecteur: string): Promise<void> => {
    const [x, y] = await g.milieu(selecteur);
    await g.cliquer(x, y);
    await image();
  };
  /** Ouvre la fenêtre, tient ces pas, et ouvre le volet. */
  async function ouvrir(
    piste: number,
    rangs: readonly number[],
    [l, h]: readonly [number, number] = PORTABLE,
  ): Promise<void> {
    await g.ouvrir('compo-Socle', l, h);
    await g.executer(POSEE);
    await lire(`void window.compo.lieux.choisirPiste(${piste})`);
    await image();
    for (const [i, rang] of rangs.entries()) {
      const pads = `[...document.querySelectorAll('section[data-zone="grille"] .pads > .colonne:nth-child(${(rang % 64) + 1}) [role=button]')]`;
      const [x, y] = await lire<[number, number]>(
        `(() => { const e = ${piste === BATTERIE ? q(`[data-ligne-du-fut="${Math.floor(rang / 64)}"] .pad:nth-child(${(rang % 64) + 1})`) : `${pads}.find((x) => x.ariaPressed === 'true') ?? ${pads}[0]`}; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`,
      );
      await g.cliquer(x, y, 1, { maj: true });
      expect(i).toBeGreaterThanOrEqual(0);
    }
    await image();
    await cliquer(OUVRIR);
    expect(await lire(`${q(VOLET)} !== null`)).toBe(true);
  }
  const valeur = (tranche: number, rang: number, id: string): Promise<number> =>
    lire(`window.compo.atelier.valeur({ tranche: ${tranche}, rang: ${rang}, id: ${s(id)} })`);
  const projet = (): Promise<string> => lire('JSON.stringify(window.compo.atelier.projet.pistes)');
  /** La glissière de ce réglage, menée d'une touche. */
  const mener = async (id: string, ...touches: string[]): Promise<void> => {
    await lire(
      `void ${q(`${VOLET} [data-reglage="${id}"] [tabindex], ${VOLET} [data-reglage="${id}"][tabindex]`)}.focus()`,
    );
    for (const t of touches) await g.touche(t);
    await image();
  };
  const choix = async (rangee: string, nom: string): Promise<void> => {
    await lire(
      `void [...document.querySelectorAll(${s(`${VOLET} ${nomme(rangee)} [role=radio]`)})].find((b) => b.innerText.trim() === ${s(nom)}).click()`,
    );
    await image();
  };
  /** Un geste change le projet, et une annulation rend celui d'avant. */
  async function geste(faire: () => Promise<void>, voir: () => Promise<void>): Promise<void> {
    const avant = await projet();
    await faire();
    expect(await projet()).not.toBe(avant);
    await voir();
    await lire('window.compo.atelier.annuler()');
    await image();
    expect(JSON.parse(await projet())).toEqual(JSON.parse(avant));
  }

  it.each([
    ['la Mélodie', MELODIE],
    ['une piste de plus', ACIDE],
  ])('%s : répéter, l’élan, le décalage, la glisse, la note ; et le motif', async (_, piste) => {
    const jouent = await (async () => {
      await g.ouvrir('compo-Socle', ...PORTABLE);
      await g.executer(POSEE);
      return lire<number[]>(
        `window.compo.atelier.projet.pistes[${piste}].pas.flatMap((p, i) => (i < 16 && p.reglages['pas.actif'] === 1 ? [i] : []))`,
      );
    })();
    const [un = 0] = jouent;
    await ouvrir(piste, [un]);
    await g.photographier(join(DOSSIER, `volet-${piste}.png`));
    const trois = `${R.pas.repeter}`;
    await geste(
      () =>
        lire(`void ${q(`${VOLET} ${nomme(trois)} [role=radio]:nth-child(3)`)}.click()`).then(image) as Promise<void>,
      async () => expect(await valeur(piste, un, 'pas.roulement')).toBe(3),
    );
    await geste(() => mener('pas.elan', 'End'), async () => expect(await valeur(piste, un, 'pas.elan')).toBe(100)); // prettier-ignore
    await geste(() => mener('pas.decalage', 'Home'), async () => expect(await valeur(piste, un, 'pas.decalage')).toBe(-125)); // prettier-ignore
    await geste(() => choix(R.pas.glisse, R.pas.oui), async () => expect(await valeur(piste, un, 'pas.glisse')).toBe(1)); // prettier-ignore
    await geste(() => mener('motif.transposition', 'ArrowUp'), async () => expect(await valeur(piste, 0, 'motif.transposition')).toBe(1)); // prettier-ignore
    await geste(() => mener('motif.longueur', 'ArrowDown'), async () => expect((await valeur(piste, 0, 'motif.longueur')) % 16).toBe(15)); // prettier-ignore
    await geste(() => choix(R.motif.joue, R.motif.facons[1]), async () => expect(await valeur(piste, 0, 'motif.sens')).toBeGreaterThan(3)); // prettier-ignore
  });

  it('verrouiller n’importe quel réglage : du menu, puis à la réglette ; plusieurs pas ensemble', async () => {
    await ouvrir(MELODIE, [0, 3]);
    const verrous = (rang: number): Promise<Record<string, number>> =>
      lire(`window.compo.atelier.projet.pistes[${MELODIE}].pas[${rang}].verrous`);
    await geste(
      async () => {
        await lire(
          `void [...document.querySelectorAll('${VOLET} button')].find((b) => b.innerText.trim() === ${s(R.verrous.verrouiller)}).click()`,
        );
        await image();
        await lire(`void ${ligne(VOLUME)}.click()`);
        await image();
      },
      async () => {
        for (const rang of [0, 3]) expect(await verrous(rang)).toHaveProperty(['ampli.volume']);
      },
    );
    await geste(
      () => mener('tranche.envoi_echo', 'PageUp'),
      async () => {
        expect(await verrous(0)).toHaveProperty(['tranche.envoi_echo']);
        // Le panneau du son le montre à son tour, avec les autres.
        expect(await lire(`document.querySelectorAll('section[data-zone="son"] [data-verrou]').length`)).toBe(1);
      },
    );
  });

  it('un fût : ses frappes, une seule ou plusieurs ; changer de piste garde le volet, sur ses pas à elle', async () => {
    await ouvrir(BATTERIE, [4, 64 + 4]);
    await geste(
      () => mener('frappe.elan', 'End'),
      async () => expect([await valeur(BATTERIE, 4, 'frappe.elan'), await valeur(BATTERIE, 64 + 4, 'frappe.elan')]).toEqual([100, 100]), // prettier-ignore
    );
    await cliquer(`[data-tranche="${BASSE}"] .choisir`);
    expect(await lire(`${q(VOLET)}.innerText`)).toContain(R.pas.degre);
    // Il en tient un : le premier qui joue.
    expect(await lire('window.compo.lieux.pasTenu !== null')).toBe(true);
  });

  it('Échap le ferme sans lâcher le pas ; un tiroir, Live et sa croix aussi ; au clavier, le focus revient', async () => {
    await ouvrir(MELODIE, [0]);
    const ouvert = (): Promise<boolean> => lire(`${q(VOLET)} !== null`);
    await g.touche('Escape');
    await image();
    expect([await ouvert(), await lire('window.compo.lieux.pasTenu !== null')]).toEqual([false, true]);
    await cliquer(OUVRIR);
    await cliquer(nomme(T.fermer));
    expect(await ouvert()).toBe(false);
    for (const code of [`modes.ouvrirTiroir('son')`, `modes.ouvrirTiroir('accords')`, `modes.aller('live')`]) {
      await lire(`void (window.compo.modes.fermerTiroir(), window.compo.modes.aller('compo'))`);
      await image();
      await cliquer(OUVRIR);
      expect(await ouvert(), code).toBe(true);
      await lire(`void window.compo.${code}`);
      await image();
      await image();
      expect(await ouvert(), code).toBe(false);
    }
    await lire(`void window.compo.modes.aller('compo')`);
    await image();
    await g.touche('Tab', { ctrl: true });
    await lire(`void ${q(OUVRIR)}.focus()`);
    await g.touche('Enter');
    await image();
    expect(await lire(`document.activeElement.closest('${VOLET}') !== null`)).toBe(true);
    await g.touche('Escape');
    await image();
    expect(await lire(`${NOM}(document.activeElement)`)).toBe(T.ouvrir);
  });

  it.each([[[1180, 760]], [PORTABLE], [MOYEN], [GRAND]] as const)(
    '%j : il tient dans la fenêtre, tout s’y touche',
    async (taille) => {
      for (const piste of [MELODIE, BATTERIE]) {
        await ouvrir(piste, [0], taille);
        const bord = await lire<number[]>(
          `(() => { const r = ${q(VOLET)}.getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; })()`,
        );
        expect(Math.min(...bord)).toBeGreaterThanOrEqual(0);
        // Ce qu'il couvre de la grille ne compte pas.
        const l = await lire<string[]>(
          A_PORTEE.replace("[...document.querySelectorAll('", `[...${q(VOLET)}.querySelectorAll('`),
        );
        expect(l, `piste ${piste}`).toEqual([]);
        await g.photographier(join(DOSSIER, `volet-${taille.join('-')}-${piste}.png`), ...taille);
      }
    },
  );
});

describe('avec le vrai moteur', () => {
  afterEach(toutFermer);

  it('un pas verrouillé au silence se tait, et l’annuler le rend ; tout s’entend jusqu’au moteur sans reproche', async () => {
    const c = await ouvrirCompo('compo-tout-regler', PORTABLE, {
      projet: projetNu(
        auMorceauDe('morceau.nb_accords', 1),
        regle(BASSE, 'osc1.onde', 3),
        regle(BASSE, 'filtre1.actif', 0),
        regle(BASSE, 'env_ampli.relache', 5),
        regle(BASSE, 'motif.longueur', 4),
        regle(BASSE, 'pas.actif', 1, 0),
      ),
    });
    await c.cliquer(`[data-tranche="${BASSE}"] .choisir`);
    await c.lire();
    await c.entendre(BASSE, true);
    await c.cliquer(OUVRIR.replace(nomme(T.ouvrir), `[aria-label='${T.ouvrir}']`));
    await c.attendre('le volet', `${q(VOLET)} !== null`);
    await c.app.page(
      `[...document.querySelectorAll('${VOLET} button')].find((b) => b.innerText.trim() === ${s(R.verrous.verrouiller)}).click()`,
    );
    await c.option(VOLUME);
    await c.touche('Home', {}, `${VOLET} [data-reglage="ampli.volume"] [tabindex]`);
    await c.entendre(BASSE, false);
    await c.annuler();
    await c.annuler();
    await c.entendre(BASSE, true);
    await c.photo('volet');
    await c.arreter();
    await c.sansReproche();
  });
});
