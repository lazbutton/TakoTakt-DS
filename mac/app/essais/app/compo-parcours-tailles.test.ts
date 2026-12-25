// La fenêtre à deux modes à ses quatre tailles, avec le vrai moteur (S114) : un geste dans chaque zone, dans chaque tiroir
// et dans chaque feuille, entendu puis annulé ; et tout ce qui se touche se touche vraiment. Huit pistes : la Basse, un
// sinus qui dit l'accord ; « Sept », sans une note ; « Huit », sur la dernière tranche du moteur, une note par temps.
import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { ACCORDS as TEXTES_ACCORDS } from '../../src/interface/textes/accords';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { COMPO_SON } from '../../src/interface/textes/compo-son';
import { COMPOSER } from '../../src/interface/textes/composer';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { projetNeuf, type Operation, type Projet } from '../../src/modele';
import { A_PORTEE, GRAND, MOYEN, ouvrirCompo, PORTABLE, type Compo } from './compo';
import { ACCORDS, ARPEGE, auMorceauDe, BASSE, BATTERIE, MELODIE, projetFait, regle, s, toutFermer } from './parcours';

const [SEPT, HUIT] = [9, 10] as const;
const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const zone = (nom: string, selecteur: string): string => `section[data-zone="${nom}"] ${selecteur}`;
const place = (n: number, selecteur: string): string => zone('pistes', `[data-place="${n}"] ${selecteur}`);
/** Le bouton de ce texte, dans cette partie. */
const bouton = (dans: string, texte: string): string =>
  `[...document.querySelectorAll(${s(`${dans} button`)})].find((b) => window.nom(b) === ${s(texte)})`;

function huit(): Projet {
  const sinus = (t: number): Operation[] => [
    regle(t, 'osc1.onde', 3),
    regle(t, 'filtre1.actif', 0),
    regle(t, 'env_ampli.relache', 5),
    regle(t, 'motif.longueur', 4),
  ];
  return projetFait(projetNeuf('Huit pistes'), [
    auMorceauDe('morceau.tempo', 120),
    auMorceauDe('morceau.nb_accords', 1),
    auMorceauDe('morceau.nb_scenes', 2),
    auMorceauDe('scene.cycle', 64, 0),
    auMorceauDe('scene.cycle', 64, 1),
    ...['Six', 'Sept', 'Huit'].map((nom) => ({ op: 'ajouter_piste', sorte: 'melodie', nom }) as const),
    // La seconde scène ne joue pas « Huit ».
    auMorceauDe('scene.piste8', 0, 1),
    ...[ACCORDS, BASSE, ARPEGE, MELODIE, 8, SEPT, HUIT].flatMap(sinus),
    ...[BASSE, HUIT].map((t) => regle(t, 'pas.actif', 1, 0)),
    regle(BATTERIE, 'frappe.actif', 1, 0),
  ]);
}

/** Refait ce geste, l'entend, l'annule, l'entend encore. */
async function geste(c: Compo, tranche: number, oui: boolean, faire: () => Promise<unknown>, fois = 1): Promise<void> {
  await faire();
  await c.entendre(tranche, oui);
  for (let i = 0; i < fois; i++) await c.annuler();
  await c.entendre(tranche, !oui);
}
/** Le réglage de cette partie, mené d'une touche. */
const regler = (c: Compo, ou: string, id: string, touche: string): Promise<void> =>
  c.touche(touche, {}, `${ou} [data-reglage="${id}"] [tabindex]`);

/** La bande la plus haute du spectre de la Basse, sur les quinze derniers : la fondamentale de l'accord. Une bande fait
 * moins d'un ton : une note entre deux tombe dans l'une ou dans l'autre, une quinte en franchit trois. */
const HAUTEUR = `((l) => l.length < 15 ? NaN : (([p]) => p.indexOf(Math.max(...p)))(l.slice(-15).sort((a, b) => Math.max(...b) - Math.max(...a))))(window.recus.filter((m) => m.type === 'spectres').map((m) => [...m.tranches[${BASSE}].points]))`;
/** Attend que cette hauteur vérifie ceci : la note en cours finit sur l'ancien accord, la suivante prend le nouveau. */
async function hauteurDeLaBasse(c: Compo, quoi: string, vrai: string): Promise<number> {
  await c.oublier();
  await c.app.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 255, spectres: 1 }])`);
  const h = await c.attendre<number>(quoi, `((h) => ${vrai} && h + 1)(${HAUTEUR})`);
  return h - 1;
}

describe('un geste partout, entendu et annulé', () => {
  afterEach(toutFermer);

  it.each([
    ['la plus petite fenêtre', [1180, 760]],
    ['le portable', PORTABLE],
    ['un écran moyen', MOYEN],
    ['le 27 pouces', GRAND],
  ] as const)(
    '%s, %j',
    async (_, taille) => {
      const c = await ouvrirCompo(`compo-taille-${taille[0]}`, taille, { projet: huit() });
      const atteint = async (ou: string): Promise<void> => {
        expect(await c.app.page(A_PORTEE), ou).toEqual([]);
        await c.photo(ou);
      };
      expect(
        await c.app.page(`document.querySelectorAll(${s(zone('pistes', '[data-tranche] .choisir'))}).length`),
      ).toBe(8);
      await c.lire();
      await c.entendre(BASSE, true);
      await c.entendre(HUIT, true);
      await c.entendre(SEPT, false);
      await atteint('compo');

      // La grille : un pas posé dans « Sept ».
      await c.toucher(COMPO_PISTES.choisir('Sept'));
      const pad = zone('grille', '[role=application]');
      await c.attendre('la grille de « Sept »', `window.nom(${q(pad)}) === ${s(COMPOSER.grille('Sept'))}`);
      await geste(c, SEPT, true, () => c.cliquer(`${pad} [aria-label$=${s(COMPOSER.case('', 1))}]`));

      // Le panneau du son : le pas tenu de « Huit » ne joue plus jamais.
      await c.toucher(COMPO_PISTES.choisir('Huit'));
      await c.attendre('la grille de « Huit »', `window.nom(${q(pad)}) === ${s(COMPOSER.grille('Huit'))}`);
      await c.touche('ArrowRight', {}, pad);
      await geste(c, HUIT, false, () => regler(c, zone('son', ''), 'pas.chance', 'Home'));

      // La bande : M, sur la place ou sur la tranche.
      await geste(c, HUIT, false, () => c.app.page(`${bouton(place(8, ''), COMPO_PISTES.couper('Huit'))}.click()`));
      // Une piste s'en va, une autre vient à sa place ; Idées lui donne de quoi jouer.
      await c.cliquer(place(6, '.choisir'));
      await c.app.page(
        `${q(place(6, '.choisir'))}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`,
      );
      const retirer = `[...document.querySelectorAll('[role=menu] button, [role=menuitem], .entree')].find((b) => b.innerText.includes(${s(COMPO_PISTES.menu.retirer)}))`;
      await c.attendre('le menu de la place', `${retirer} !== undefined`);
      // Il couvre ce qu'il a dessous : lui seul se regarde.
      await c.photo('menu');
      await c.app.page(`${retirer}.click()`);
      await c.toucher(COMPO_PISTES.ajouter(8));
      await c.feuille('piste');
      await atteint('nouvelle-piste');
      await c.cliquer('[data-feuille] [data-sorte="melodie"]');
      await c.feuille(null);
      await c.entendre(8, false);
      await geste(c, 8, true, () => c.toucher(COMPOSER.idees));
      await c.annuler();
      await c.annuler();
      await c.attendre('« Six » revenue', `window.bouton(${s(COMPO_PISTES.choisir('Six'))}) !== undefined`);

      // Le son en grand, du bouton du panneau : la source, à zéro.
      await c.toucher(COMPO_PISTES.choisir('Huit'));
      await c.toucher(COMPO_SON.sculpter);
      await c.etage(SCULPTER.fil.etages.source, 'source');
      await atteint('son-en-grand');
      await geste(c, HUIT, false, () => regler(c, 'section[data-tiroir="son"]', 'melange.osc1', 'Home'));
      await c.tiroir(null);

      // Les accords : la Basse suit le nouvel accord, et revient.
      await c.toucher(COMPO_PISTES.choisir('Bass'));
      const avant = await hauteurDeLaBasse(c, 'la Basse', 'h >= 0');
      await c.cliquer(zone('grille', '.accords button'));
      await c.attendre('le tiroir des accords', `${q('section[data-tiroir="accords"]')} !== null`);
      await atteint('accords');
      await c.app.page(
        `[...document.querySelectorAll('section[data-tiroir] button')].find((b) => window.nom(b).includes(${s(TEXTES_ACCORDS.palette.tuile('', 'V', ''))})).click()`,
      );
      await hauteurDeLaBasse(c, 'la Basse suit l’accord', `Math.abs(h - ${avant}) > 2`);
      await c.annuler();
      await hauteurDeLaBasse(c, 'la Basse revient', `Math.abs(h - ${avant}) < 2`);
      await c.tiroir(null);

      // Le mixage, dans son tiroir ou dans la bande : le long fader de « Huit », puis celui du général.
      const grande = (await c.ou()).bande === 'tranches';
      if (!grande) await c.toucher(COMPO_PISTES.mixage);
      const mixage = grande ? 'section[data-zone="pistes"]' : 'section[data-tiroir="mixage"]';
      await c.attendre(
        'les tranches',
        `${q(`${mixage} [data-tranche="${HUIT}"] [data-reglage="tranche.volume"]`)} !== null`,
      );
      await atteint('mixage');
      for (const t of [HUIT, 7])
        await geste(c, t, false, () => regler(c, `${mixage} [data-tranche="${t}"]`, 'tranche.volume', 'Home'));
      if (!grande) await c.tiroir(null);
      await c.arreter();

      // Live : une scène qui ne joue pas « Huit » part à sa mesure ; Break tait la Basse tant qu'on le tient ; un clic
      // sur une place la coupe.
      await c.mode('live');
      await atteint('live');
      await c.lire();
      await c.entendre(HUIT, true);
      await c.cliquer(zone('scenes', '[data-scene="1"] .lancer'));
      await c.entendre(HUIT, false);
      await c.cliquer(zone('scenes', '[data-scene="0"] .lancer'));
      await c.entendre(HUIT, true);
      const tenir = (type: 'keydown' | 'keyup'): Promise<unknown> =>
        c.app.page(
          `${q(zone('live', '[data-effet=break]'))}.dispatchEvent(new KeyboardEvent(${s(type)}, { key: 'Enter', bubbles: true, cancelable: true }))`,
        );
      await tenir('keydown');
      await c.entendre(BASSE, false);
      await tenir('keyup');
      await c.entendre(BASSE, true);
      await geste(c, HUIT, false, () => c.cliquer(place(8, '.choisir')));
      await c.arreter();
      await c.mode('compo');

      // Chaque feuille s'ouvre, tout s'y touche, Échap la ferme ; la plus petite des sons en fait entendre un.
      for (const [commande, nom] of [
        ['importer', 'importer'],
        ['exporter', 'exporter'],
        ['controleurs', 'manettes'],
        ['reglages', 'reglages'],
      ] as const) {
        await c.app.demander({ faire: 'menu', id: commande });
        await c.feuille(nom);
        await atteint(nom);
        await c.touche('Escape', {}, '[data-feuille]');
        await c.feuille(null);
      }
      await c.toucher(COMPO_PISTES.choisir('Sept'));
      await c.cliquer(zone('grille', '.son'));
      await c.feuille('sons');
      await c.attendre('les sons', `${q('[data-feuille] [data-son]')} !== null`);
      await atteint('sons');
      await c.entendre(SEPT, false);
      await c.cliquer('[data-feuille] [data-son]');
      await c.sonne(SEPT, 3);
      await c.touche('Escape', {}, '[data-feuille]');
      await c.feuille(null);
      expect(reglage('melange.osc1').min).toBe(0);
      await c.sansReproche();
    },
    300_000,
  );
});
