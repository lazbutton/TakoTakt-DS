// Les sons dans l'app construite, avec le vrai moteur : ils y sont, sans le dépôt à côté ; écouter n'écrit rien,
// choisir écrit ; « Garder » survit à la fermeture ; « Poussés » à la reprise d'un projet de la DS. Par la feuille des
// sons (en simple) et par la feuille en grand (en complet : Varier, Croiser, Garder).
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { reglage } from '../../src/gen/registre';
import { entreesDe } from '../../src/interface/ecrans/sonotheque/catalogue';
import { CADRE } from '../../src/interface/textes/cadre';
import { REPRENDRE } from '../../src/interface/textes/depart';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import { SONS_COMPLET } from '../../src/interface/textes/sons-complet';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { lireIndex, lireProjet, valeurDe } from '../../src/modele';
import { SON_EN_GRAND } from './compo';
import { enGrille, type Grille } from './grille';
import { APP, attendreLaFin } from './lancer';
import { ACCORDS, ARPEGE, BATTERIE, importer, partir, s, toutFermer, type Depart } from './parcours';

const BUILD = join(import.meta.dirname, '../../../build/essais-app');
const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
/** Les instruments d'une famille (la version poussée est une version de sa tuile). */
const DE = (famille: string): number => entreesDe(INDEX, []).filter((e) => e.son.famille === famille).length;
const KITS = entreesDe(INDEX, [])
  .filter((e) => e.son.famille === 'kits')
  .map((e) => e.son);

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const FEUILLE = '[data-feuille]';
const CHAMP = `${FEUILLE} input`;
const tuile = (id: string): string => `${FEUILLE} [data-son="${id}"]`;
const tuiles = `[...document.querySelectorAll('${FEUILLE} [data-son]')].map((b) => b.dataset.son)`;
const rayon = (r: string): string => `${FEUILLE} [data-rayon="${r}"]`;
const variation = (n: number): string => `${FEUILLE} [data-variation="${n}"]`;
/** Le nom du son que la feuille en grand montre en haut : celui qu'on écoute, sinon celui de la piste. */
const REGARDE = `${q(`${FEUILLE} .son .nom`)}?.textContent`;
/** Le nom à la zone du son : une variation ou un croisement qu'on écoute s'y dit (la feuille, elle, garde son départ). */
const AU_SON = `${q('section[data-zone="son"] .nom')}?.textContent.trim()`;
const auBas = (nom: string): string =>
  `[...document.querySelectorAll('${FEUILLE} button')].find((b) => b.innerText.trim() === ${s(nom)})`;
const ANNULABLE = `!${q(`header [aria-label=${s(CADRE.barre.annuler)}]`)}.disabled`;

async function ouvrir(nom: string, depart: Omit<Depart, 'projet'> = {}): Promise<Grille> {
  return enGrille(await partir(nom, depart));
}
/** Sans projet, l'app s'ouvre au départ : Échap rend le projet neuf. */
async function quitterLeDepart(g: Grille): Promise<void> {
  await g.attendre('le départ', `${q('[data-feuille="depart"]')} !== null`);
  await g.touche('Escape', {}, FEUILLE);
  await g.attendre('le départ fermé', `${q(FEUILLE)} === null`);
}
/** « Changer » de la zone du son, sur la piste choisie : il n'est qu'à Expert (S220). */
async function changer(g: Grille): Promise<void> {
  await g.expert(true);
  await g.toucher(FENETRE.dock.changer);
  await g.attendre('la feuille des sons', `document.activeElement === ${q(CHAMP)}`);
}
/** Celle d'un kit, qui n'a pas « Changer » (son nom ouvre la vue des kits) : le son en grand, son nom, puis « The map ». */
async function changerLeKit(g: Grille): Promise<void> {
  await g.expert(true);
  await g.tiroir('son');
  await g.cliquer(SON_EN_GRAND);
  await g.feuille('sons');
  await g.cliquer('[data-feuille="sons"] [data-aide="sons-carte"]');
  await g.feuille('sons-complet');
  await g.attendre('la feuille des sons', `document.activeElement === ${q(CHAMP)}`);
}
const fermee = (g: Grille): Promise<unknown> => g.attendre('la feuille fermée', `${q(FEUILLE)} === null`);
const chercher = (g: Grille, texte: string): Promise<unknown> =>
  g.app.page(`(() => {
    const champ = ${q(CHAMP)};
    champ.value = ${s(texte)};
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
const cliquer = async (g: Grille, selecteur: string, fois = 1): Promise<void> => {
  await g.attendre(selecteur, `${q(selecteur)} !== null && !${q(selecteur)}.disabled`);
  await g.app.page(`${q(selecteur)}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: ${fois} }))`);
};
/** Un clic sur la tuile de ce son, cherché par son nom : on l'écoute. */
async function ecouter(g: Grille, nom: string, id: string): Promise<void> {
  await chercher(g, nom);
  await cliquer(g, tuile(id));
  await g.attendre(`${nom} écouté`, `${q(tuile(id))}.textContent.includes(${s(SONS_FEUILLE.ecoute)})`);
}
/** Ce que le projet écrit, sans la vue. */
async function ecrit(g: Grille): Promise<{ texte: string; sansLaVue: unknown }> {
  const { texte } = await g.enregistrer();
  const sansLaVue = Object.fromEntries(Object.entries(JSON.parse(texte) as object).filter(([c]) => c !== 'ecran'));
  return { texte, sansLaVue };
}
/** Les huit variations sont faites (le groupe n'est plus « occupé ») : leurs dessins. */
const variations = (g: Grille): Promise<string[]> =>
  g.attendre<string[]>(
    'les huit variations',
    `(() => {
      const v = ${q(`${FEUILLE} [role=group][aria-label=${s(SONS_COMPLET.variations)}]`)};
      return v?.getAttribute('aria-busy') === 'false' && [...v.querySelectorAll('[data-variation]')].map((b) => b.innerHTML);
    })()`,
  );
/** Le point de « Croiser », poussé à un coin : vingt pas de 5 % dans chaque sens. */
const auCoin = (g: Grille, gaucheDroite: string, hautBas: string): Promise<unknown> =>
  g.app.page(`(() => {
    const zone = ${q(`${FEUILLE} [data-croiser]`)};
    for (const key of [${s(gaucheDroite)}, ${s(hautBas)}])
      for (let i = 0; i < 20; i++) zone.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  })()`);
/** Charge ce qu'on écoute : la feuille se ferme. */
async function choisir(g: Grille): Promise<void> {
  await g.app.page(`${auBas(SONS_COMPLET.choisir)}.click()`);
  await fermee(g);
}

describe('dans l’app construite', () => {
  it('les sons sont dans l’app : pas de dépôt à côté', () => {
    // Chaque son d'usine est un morceau de l'interface, chargé quand on en a besoin.
    const fichiers = readdirSync(join(APP, 'interface', 'assets'));
    for (const son of ['choeur', 'reese', 'flute_pousse']) {
      expect(
        fichiers.some((f) => f.startsWith(son) && f.endsWith('.js')),
        son,
      ).toBe(true);
    }
  });

  it('reprend la démo : écoute sans rien écrire, cherche, filtre, choisit et annule', async () => {
    const g = await ouvrir('sono-demo');
    await importer(g);
    const avant = await ecrit(g);

    await g.choisir(ARPEGE);
    await changer(g);
    await g.photo('demo');

    // La recherche, les familles.
    await chercher(g, 'brume');
    await g.attendre('Brume', `((l) => l.includes('nappes/brume') && l.length < 5)(${tuiles})`);
    await chercher(g, '');
    await cliquer(g, rayon('basses'));
    await g.attendre('les basses', `${tuiles}.length === ${DE('basses')}`);
    await cliquer(g, rayon('tous'));
    await g.attendre('tous les instruments', `${tuiles}.length > ${DE('basses')}`);
    await g.touche('Escape');
    await fermee(g);

    // Écouter pendant que ça joue : le son s'entend, rien ne s'écrit.
    await g.lire();
    await g.attendre('la lecture avance', `window.ici.lecture === 1 && window.ici.pas_morceau > 2`);
    const annulable = await g.app.page<boolean>(ANNULABLE);
    await changer(g);
    await ecouter(g, 'brume', 'nappes/brume');
    expect(await g.app.page<string>('document.body.innerText')).toContain(T.ecoute.marque);
    expect(await g.app.page<boolean>(ANNULABLE)).toBe(annulable);
    expect((await ecrit(g)).sansLaVue).toEqual(avant.sansLaVue);
    await g.photo('demo-ecoute');

    // Échap rend celui de la piste.
    await g.touche('Escape');
    await fermee(g);
    await g.attendre('plus d’écoute', `!document.body.innerText.includes(${s(T.ecoute.marque)})`);
    expect((await ecrit(g)).sansLaVue).toEqual(avant.sansLaVue);

    // Un double clic choisit : le son, le côté Atelier, le fader à 0 dB (et on le dit). Une annulation le reprend.
    await changer(g);
    await chercher(g, 'brume');
    await cliquer(g, tuile('nappes/brume'), 2);
    await fermee(g);
    await g.attendre('le fader dit', `document.body.innerText.includes(${s(T.annonces.fader('Arp'))})`);
    const charge = lireProjet((await ecrit(g)).texte);
    expect(charge.pistes[ARPEGE]?.son.origine).toBe('nappes/brume');
    expect(valeurDe(charge, { tranche: ARPEGE, rang: 0, id: 'piste.cote' })).toBe(1);
    expect(valeurDe(charge, { tranche: ARPEGE, rang: 0, id: 'tranche.volume' })).toBe(0);
    expect(valeurDe(lireProjet(avant.texte), { tranche: ARPEGE, rang: 0, id: 'tranche.volume' })).toBeLessThan(0);
    await g.annuler();
    expect((await ecrit(g)).sansLaVue).toEqual(avant.sansLaVue);

    // Le suivant de la zone du son : un autre son.
    const nom = AU_SON;
    const la = await g.app.page<string>(nom);
    await g.toucher(CADRE.onglets.suivant);
    await g.attendre('le son voisin', `${nom} !== ${s(la)}`);
    await g.sansReproche();
  });

  it('Varier : les mêmes huit pour la même graine ; écouter n’écrit rien, choisir écrit la variation', async () => {
    const g = await ouvrir('sono-varier');
    await quitterLeDepart(g);
    await g.choisir(ACCORDS);
    const avant = await ecrit(g);
    const vues = async (nom: string, id: string): Promise<string[]> => {
      await ecouter(g, nom, id);
      await g.attendre(`${nom} montré`, `${REGARDE} === ${s(nom)}`);
      return variations(g);
    };
    await changer(g);
    await cliquer(g, rayon('tous'));
    const brume = await vues('Brume', 'nappes/brume');
    expect(brume).toHaveLength(8);
    expect(new Set(brume).size).toBeGreaterThan(4);
    expect(await vues('Reese', 'basses/reese')).not.toEqual(brume);
    // La même graine, le même départ : les mêmes huit.
    expect(await vues('Brume', 'nappes/brume')).toEqual(brume);

    await cliquer(g, variation(3));
    await g.attendre('la variation 3', `${AU_SON} === ${s(T.varier.variationDe('Brume', 3))}`);
    expect((await ecrit(g)).sansLaVue).toEqual(avant.sansLaVue);
    await g.photo('varier');
    // Écouter une variation n'en change pas le départ : les huit restent.
    expect(await variations(g)).toEqual(brume);

    await g.app.page(`${auBas(SONS_COMPLET.encore)}.click()`);
    await g.attendre(
      'd’autres',
      `${q(variation(1))}.disabled === false && ${q(variation(1))}.innerHTML !== ${s(brume[0] ?? '')}`,
    );
    expect(await variations(g)).not.toEqual(brume);

    await cliquer(g, variation(3));
    await g.attendre('la variation 3', `${AU_SON} === ${s(T.varier.variationDe('Brume', 3))}`);
    await choisir(g);
    const charge = lireProjet((await ecrit(g)).texte);
    expect(charge.pistes[ACCORDS]?.son.origine).toBe('nappes/brume');
    // La piste prend le nom de la variation, dans le projet aussi, et n'est « modifié » qu'une fois retouchée.
    const nom = T.varier.variationDe('Brume', 3);
    expect(charge.pistes[ACCORDS]?.son.nom).toBe(nom);
    const auSon = AU_SON;
    await g.attendre('le nom à la zone du son', `${auSon} === ${s(nom)}`);
    await g.photo('variation-chargee');
    // Une variation de la variation dit encore de quel son elle vient.
    await changer(g);
    await variations(g);
    await cliquer(g, variation(5));
    await g.attendre('la variation 5', `${AU_SON} === ${s(T.varier.variationDe('Brume', 5))}`);
    await g.touche('Escape');
    await fermee(g);
    /** Le titre du son à Sculpter : il dit quand on s'en est écarté. */
    const titre = q(`button[aria-label=${s(SCULPTER.tete.son(nom))}]`);
    await g.lieu('sculpter');
    await g.attendre('le son en tête', `${titre} !== null`);
    expect(await g.app.page(`${titre}.title`)).toBe(nom);
    await g.lieu('composer');
    await g.regler('macro.valeur', 'ArrowUp', 'ArrowUp');
    await g.lieu('sculpter');
    await g.attendre('modifié', `${titre}?.title === ${s(`${nom}, ${SCULPTER.tete.modifie}`)}`);
    await g.sansReproche();
  });

  it('Croiser : un coin rend son son ; en glissant, le mélange attend l’image', async () => {
    const g = await ouvrir('sono-croiser');
    await quitterLeDepart(g);
    await g.choisir(ACCORDS);
    await changer(g);
    await cliquer(g, rayon('tous'));
    await chercher(g, 'brume');
    await cliquer(g, tuile('nappes/brume'), 2);
    await fermee(g);
    const charge = await ecrit(g);

    // Le coin haut gauche est celui du départ : le son de la piste, ici tel que Brume l'écrit.
    const croisement = `${AU_SON} === ${s(T.croiser.croisement)}`;
    await changer(g);
    await ecouter(g, 'brume', 'nappes/brume');
    await auCoin(g, 'ArrowLeft', 'ArrowUp');
    await g.attendre('le croisement', croisement);
    await choisir(g);
    expect((await ecrit(g)).sansLaVue).toEqual(charge.sansLaVue);

    // Au milieu, un autre son.
    await changer(g);
    await auCoin(g, 'ArrowRight', 'ArrowDown');
    await g.attendre('le croisement', croisement);
    await choisir(g);
    expect((await ecrit(g)).sansLaVue).not.toEqual(charge.sansLaVue);

    // Un glissé : le point suit la main tout de suite, le mélange se fait à l'image suivante.
    await changer(g);
    const aussitot = await g.app.page<boolean>(`(() => {
      const zone = ${q(`${FEUILLE} [data-croiser]`)};
      zone.setPointerCapture = () => {};
      const b = zone.getBoundingClientRect();
      const la = (type, x) => zone.dispatchEvent(new PointerEvent(type, {
        bubbles: true, button: 0, pointerId: 1, clientX: b.left + x * b.width, clientY: b.top + b.height / 2 }));
      la('pointerdown', 0.3);
      for (const x of [0.4, 0.5, 0.6]) la('pointermove', x);
      return !(${croisement});
    })()`);
    expect(aussitot).toBe(true);
    await g.attendre('le croisement', croisement);
    await g.sansReproche();
  });

  it('la batterie : des kits, leurs voisins, leurs variations, et rien qu’on ne puisse croiser', async () => {
    const g = await ouvrir('sono-kits');
    await quitterLeDepart(g);
    await g.choisir(BATTERIE);
    const [premier, second] = KITS;
    if (premier === undefined || second === undefined) throw new Error('il faut deux kits');
    const idDe = (nom: string): string => INDEX.find((x) => x.famille === 'kits' && x.nom === nom)?.id ?? '';
    const auSon = `${q(SON_EN_GRAND)}?.textContent.trim()`;
    const origine = async (): Promise<string | undefined> =>
      lireProjet((await ecrit(g)).texte).pistes[BATTERIE]?.son.origine;
    await changerLeKit(g);
    await g.attendre('les kits', `${tuiles}.length === ${KITS.length}`);
    await cliquer(g, tuile(idDe(premier.nom)), 2);
    await fermee(g);
    await g.attendre(premier.nom, `${auSon} === ${s(premier.nom)}`);
    expect(await origine()).toBe(idDe(premier.nom));
    // La flèche du tiroir : le panneau du fût, dessous, en a une du même nom.
    await g.cliquer(`section[data-tiroir="son"] .tete [aria-label=${s(CADRE.onglets.suivant)}]`);
    await g.attendre(second.nom, `${auSon} === ${s(second.nom)}`);
    expect(await origine()).toBe(idDe(second.nom));

    await changerLeKit(g);
    expect(new Set(await variations(g)).size).toBeGreaterThan(1);
    await cliquer(g, variation(2));
    await g.attendre('la variation 2', `${auSon} === ${s(T.varier.variationDe(second.nom, 2))}`);
    // Les quatre coins sont des kits, et le point les mêle.
    const coins = await g.app.page<string[]>(
      `[...document.querySelectorAll('${FEUILLE} [data-coin] .nom')].map((t) => t.textContent.trim())`,
    );
    expect(coins).toHaveLength(4);
    // Un nom trop long est abrégé au coin : son début suffit à le reconnaître.
    for (const coin of coins)
      expect(
        KITS.some((k) => k.nom.startsWith(coin.replace(/[….]$/, '').trim())),
        coin,
      ).toBe(true);
    await auCoin(g, 'ArrowRight', 'ArrowDown');
    await g.attendre('le croisement', `${auSon} === ${s(T.croiser.croisement)}`);
    await g.photo('batterie');
    await choisir(g);
    await g.sansReproche();
  });

  it('« Poussés » à la reprise : chaque piste venue de la DS reçoit sa version poussée', async () => {
    const g = await ouvrir('sono-pousses');
    await g.app.demander({ faire: 'menu', id: 'importer' });
    await g.toucher(reglage('importer.sons').choix[1] ?? '');
    await g.attendre('les versions poussées', `document.body.innerText.includes(${s(REPRENDRE.pousse)})`);
    await g.photo('pousses');
    await g.toucher(REPRENDRE.reprendre);
    await fermee(g);
    const projet = lireProjet((await ecrit(g)).texte);
    for (const t of [0, 1, 2, 3]) {
      expect(projet.pistes[t]?.son.origine, `piste ${t}`).toMatch(/_pousse$/);
      expect(valeurDe(projet, { tranche: t, rang: 0, id: 'piste.cote' }), `piste ${t}`).toBe(1);
    }
    // La batterie garde son kit de la DS, à l'Atelier elle aussi.
    expect(valeurDe(projet, { tranche: 4, rang: 0, id: 'piste.cote' })).toBe(1);
    expect(projet.pistes[4]?.son.origine).toBe('');
    await g.sansReproche();
  });

  it('un projet neuf : garder ; « Mes sons » survit à la fermeture', async () => {
    const donnees = join(BUILD, `sono-donnees-${process.pid}`);
    rmSync(donnees, { recursive: true, force: true });
    const compte = `${q(`${rayon('miens')} .compte`)}?.innerText`;
    const sonsDe = async (g: Grille): Promise<void> => {
      await quitterLeDepart(g);
      await g.choisir(ACCORDS);
      await changer(g);
    };
    const premiere = await ouvrir('sono-garder', { env: { ATELIER_DONNEES: donnees } });
    await sonsDe(premiere);
    // La piste a son son par défaut : « Garder » le range sans toucher au projet.
    await cliquer(premiere, `${FEUILLE} .son button[aria-label=${s(SONS_COMPLET.garder)}]`);
    await premiere.attendre('dit', `document.body.innerText.includes(${s(T.origine.miens(1))}) || ${compte} === '1'`);
    await premiere.attendre('le compte de Mes sons', `${compte} === '1'`);
    await premiere.photo('neuf');
    await premiere.app.demander({ faire: 'quitter' });
    expect(await attendreLaFin(premiere.app.processus.pid ?? 0)).toBe(true);

    const seconde = await ouvrir('sono-relire', { env: { ATELIER_DONNEES: donnees } });
    await sonsDe(seconde);
    await seconde.attendre('retrouvé', `${compte} === '1'`);
    await seconde.sansReproche();
  });
});
