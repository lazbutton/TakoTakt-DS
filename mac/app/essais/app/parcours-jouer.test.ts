// Ce qu'on fait pendant que ça joue, avec le vrai moteur (S42) : couper et isoler à la fois, passer une piste de la
// DS à l'Atelier, poser une note et un verrou, lancer une scène, annuler, poser un fil et le retirer sous une note
// tenue, capturer une phrase, passer en EXT, et le menu de macOS. Ce qu'on entend se lit dans les niveaux du moteur, à
// leur place dans le morceau.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { CLAVIERS } from '../../src/interface/textes/claviers';
import { PAS } from '../../src/interface/textes/pas';
import { valeurDe, type Operation } from '../../src/modele';
import {
  ACCORDS,
  ARPEGE,
  auMorceauDe,
  BASSE,
  BATTERIE,
  GENERAL,
  importer,
  laDemo,
  MELODIE,
  MUETTE,
  partir,
  projetFait,
  projetNu,
  regle,
  SONNE,
  s,
  toutFermer,
  type Parcours,
} from './parcours';

afterEach(toutFermer);

/** Les pas entendus depuis le dernier oubli vont toujours en avant : la lecture n'a ni sauté en arrière, ni cessé. */
async function avance(p: Parcours): Promise<void> {
  const pas = (await p.recus('position')).filter((m) => m.lecture === 1).map((m) => m.pas_morceau);
  expect(pas.length).toBeGreaterThan(5);
  expect(pas.every((x, i) => i === 0 || x >= (pas[i - 1] ?? 0))).toBe(true);
  expect((await p.recus('position')).every((m) => m.lecture === 1)).toBe(true);
}

/** Un son nu : un sinus tenu, qui part et s'arrête en quelques millisecondes. */
const sinus = (t: number): Operation[] => [
  regle(t, 'osc1.onde', 3),
  regle(t, 'osc1.phase', 1),
  regle(t, 'filtre1.actif', 0),
  regle(t, 'env_ampli.attaque', 5),
  regle(t, 'env_ampli.relache', 5),
];

describe('en jouant', () => {
  it('muet et écoute seule ensemble : l’écoute seule l’emporte, du côté DS comme du côté Atelier', async () => {
    const p = await partir('muet-seule');
    await importer(p);
    await p.piste(BASSE);
    await p.toucher(CADRE.onglets.cotes[1]);
    await p.lire();
    for (const t of [ACCORDS, BASSE, ARPEGE, BATTERIE]) await p.sonne(t, 20);
    const { couper, seule } = CADRE.pistes;

    // Les Accords, à la DS : coupés, puis seuls. Ils reviennent, et tout le reste se tait.
    await p.toucher(couper('Accords'));
    await p.tait(ACCORDS);
    await p.toucher(seule('Accords'));
    await p.sonne(ACCORDS, 20);
    for (const t of [BASSE, ARPEGE, MELODIE, BATTERIE]) await p.tait(t);
    // La Basse, à l'Atelier, coupée et seule elle aussi : les deux s'entendent.
    await p.toucher(couper('Basse'));
    await p.toucher(seule('Basse'));
    await p.sonne(BASSE, 20);
    await p.sonne(ACCORDS, 20);
    await p.tait(ARPEGE);
    await p.photo('les-deux');
    // Une écoute seule de moins : la Basse seule, toujours coupée, toujours entendue.
    await p.toucher(seule('Accords'));
    await p.tait(ACCORDS);
    await p.sonne(BASSE, 20);
    // Plus d'écoute seule : les deux coupées se taisent, les autres reviennent.
    await p.toucher(seule('Basse'));
    await p.tait(BASSE);
    await p.tait(ACCORDS);
    for (const t of [ARPEGE, BATTERIE]) await p.sonne(t, 20);
    await p.arreter();
    await p.sansReproche();
  });

  it('une piste passe de la DS à l’Atelier et revient, sans arrêter ni laisser une note', async () => {
    const p = await partir('cotes');
    await importer(p);
    await p.lire();
    for (const t of [BASSE, ARPEGE, BATTERIE]) await p.sonne(t, 20);
    await p.oublier();
    for (const tour of [1, 2]) {
      for (const cote of [1, 0] as const) {
        for (const t of [ARPEGE, BASSE, BATTERIE]) {
          await p.piste(t);
          await p.toucher(CADRE.onglets.cotes[cote]);
          await p.releves(8);
          await p.sonne(t, 20);
        }
        if (tour === 1) await p.photo(`cote-${cote}`);
      }
    }
    await avance(p);
    // Trente-deux voix de chaque côté, au plus ; et l'arrêt les laisse toutes finir.
    expect(Math.max(...(await p.recus('voix')).map((m) => m.total))).toBeLessThanOrEqual(64);
    await p.arreter();
    await p.attendre('plus une voix', `window.recus.filter((m) => m.type === 'voix').at(-1)?.total === 0`);
    for (const t of [BASSE, ARPEGE, BATTERIE]) await p.attendre(`${t} finie`, `window.haut(${t}, 1) < ${SONNE}`);
    await p.sansReproche();
  });

  it('une note et un verrou posés s’entendent au tour suivant ; annuler les reprend, sans arrêter', async () => {
    const p = await partir('note-verrou', { projet: projetNu(auMorceauDe('morceau.tempo', 170), ...sinus(MELODIE)) });
    await p.piste(MELODIE);
    await p.onglet('pas');
    await p.lire();
    await p.releves(20);
    await p.tait(MELODIE);

    // Le premier pas, puis le neuvième.
    const rouleau = `[aria-label="${PAS.rouleau('Mélodie')}"]`;
    await p.touche('Enter', {}, rouleau);
    await p.sonne(MELODIE, 1);
    for (let i = 0; i < 8; i++) await p.touche('ArrowRight', {}, rouleau);
    await p.touche('Enter', {}, rouleau);
    await p.attendre('le pas 9', `window.entre(${MELODIE}, 8, 9, 16).some((c) => c > ${SONNE})`);
    await p.oublier();
    const [un, neuf] = [await p.crete(MELODIE, 0.2, 0.9), await p.crete(MELODIE, 8.2, 8.9)];
    expect(neuf).toBeCloseTo(un, 0);
    expect(await p.crete(MELODIE, 3, 7)).toBeLessThan(MUETTE);

    // Le neuvième verrouille son volume au plus bas : lui seul se tait.
    await p.toucher(PAS.verrouiller);
    await p.toucher('Ampli, Volume de la voix');
    const verrou = '.verrou [data-reglage="ampli.volume"] [tabindex]';
    await p.touche('Home', {}, verrou);
    await p.attendre('le verrou', `document.querySelector(${s(verrou)}).getAttribute('aria-valuenow') === '0'`);
    await p.attendre(
      'le neuvième pas muet',
      `((l) => l.length >= 3 && Math.max(...l.slice(-3)) < ${MUETTE})(window.entre(${MELODIE}, 8.3, 8.9, 16))`,
    );
    await p.oublier();
    expect(await p.crete(MELODIE, 8.3, 8.9)).toBeLessThan(MUETTE);
    expect(await p.crete(MELODIE, 0.2, 0.9)).toBeCloseTo(un, 0);
    await p.photo('verrou');

    // Annuler la valeur, puis le verrou : le pas revient. Refaire : il se tait de nouveau.
    await p.annuler();
    await p.oublier();
    await p.attendre('le verrou annulé', `window.entre(${MELODIE}, 8, 9, 16).some((c) => c > ${SONNE})`);
    await p.touche('z', { metaKey: true, shiftKey: true });
    await p.oublier();
    await p.attendre(
      'le verrou refait',
      `((l) => l.length >= 3 && Math.max(...l.slice(-3)) < ${MUETTE})(window.entre(${MELODIE}, 8.3, 8.9, 16))`,
    );
    // Tout annuler : plus rien ne joue, et la lecture n'a pas cessé.
    for (let i = 0; i < 4; i++) await p.annuler();
    await p.tait(MELODIE, 60);
    await avance(p);
    const { projet } = await p.enregistrer();
    expect(projet.pistes[MELODIE]?.pas.every((x) => Object.keys({ ...x.reglages, ...x.verrous }).length === 0)).toBe(
      true,
    );
    await p.sansReproche();
  });

  it('un verrou enregistré se retrouve et s’entend à la réouverture', async () => {
    const p = await partir('verrou-rouvert', {
      projet: projetNu(...sinus(MELODIE), regle(MELODIE, 'pas.actif', 1, 0), regle(MELODIE, 'pas.actif', 1, 8), {
        op: 'verrouiller',
        tranche: MELODIE,
        pas: 8,
        cible: 'ampli.volume',
        valeur: 0,
      }),
    });
    const { chemin, projet } = await p.enregistrer('verrou');
    expect(projet.pistes[MELODIE]?.pas[8]?.verrous).toEqual({ 'ampli.volume': 0 });
    await p.ouvrir(chemin);
    await p.lire();
    expect(await p.crete(MELODIE, 0.2, 0.9)).toBeGreaterThan(SONNE);
    expect(await p.crete(MELODIE, 8.3, 8.9)).toBeLessThan(MUETTE);
  });

  it('une scène lancée coupe et rend les pistes, du côté DS comme du côté Atelier', async () => {
    const p = await partir('scene');
    await importer(p);
    await p.piste(BASSE);
    await p.toucher(CADRE.onglets.cotes[1]);
    await p.onglet('pas');
    await p.lire();
    // Une scène de plus que celles de la démo : sans la Basse (Atelier) ni les Accords (DS), et sa jumelle avec.
    const { projet } = await p.enregistrer();
    const scenes = projet.morceau.scenes.filter((x) => x.nom !== '');
    const joue = (i: number, id: 'scene.accords' | 'scene.basse'): boolean =>
      valeurDe(projet, { tranche: 255, rang: i, id }) !== 0;
    const avec = scenes.findIndex((_, i) => joue(i, 'scene.accords') && joue(i, 'scene.basse'));
    expect(avec).toBeGreaterThanOrEqual(0);
    const nom = scenes[avec]?.nom ?? '';
    const lancer = `window.bouton(${s(PAS.lancer(avec + 1, nom))})`;
    await p.attendre('la scène', `${lancer} !== undefined`);
    await p.app.page(`${lancer}.click()`);
    await p.attendre('la scène joue', `window.ici.scene === ${avec}`);
    await p.sonne(ACCORDS, 20);
    await p.sonne(BASSE, 20);
    // Les deux voyants éteints dans la scène qui joue : elles se taisent, sans que leur bouton Couper bouge.
    for (const piste of ['Accords', 'Basse']) await p.toucher(PAS.joueDansLaScene(piste, nom));
    await p.app.page(`${lancer}.click()`);
    await p.tait(ACCORDS, 20);
    await p.tait(BASSE, 20);
    await p.sonne(BATTERIE, 20);
    for (const [i, piste] of [
      [ACCORDS, 'Accords'],
      [BASSE, 'Basse'],
    ] as const) {
      expect(await p.app.page(`document.querySelectorAll('nav .carte')[${i}].classList.contains('tue')`)).toBe(true);
      expect(await p.app.page(`window.bouton(${s(CADRE.pistes.couper(piste))}).getAttribute('aria-pressed')`)).toBe(
        'false',
      );
    }
    await p.photo('scene');
    // Annuler rend les voyants ; relancée, la scène les rejoue.
    await p.annuler();
    await p.annuler();
    await p.app.page(`${lancer}.click()`);
    await p.sonne(ACCORDS, 20);
    await p.sonne(BASSE, 20);
    await p.sansReproche();
  });

  it('une phrase capturée s’entend au tour suivant', async () => {
    const p = await partir('capture', { projet: projetNu(...sinus(MELODIE)) });
    await p.piste(MELODIE);
    await p.lire();
    const jouer = (quoi: 'keydown' | 'keyup'): Promise<unknown> =>
      p.app.page(`window.dispatchEvent(new KeyboardEvent('${quoi}', { code: 'KeyA', key: 'a', bubbles: true }))`);
    await p.attendre('un pas', 'window.ici.pas_morceau > 2');
    await jouer('keydown');
    await p.attendre('la note', `window.recus.some((m) => m.type === 'note_jouee' && m.velocite > 0)`);
    await p.sonne(MELODIE, 1);
    await jouer('keyup');
    await p.attendre('relâchée', `window.recus.some((m) => m.type === 'note_jouee' && m.velocite === 0)`);
    const [jouee] = (await p.recus('note_jouee')).filter((m) => m.velocite > 0);
    const pas = Math.round(jouee?.pas_morceau ?? -1) % 16;
    await p.tait(MELODIE);
    await p.toucher(CLAVIERS.capturer);
    await p.oublier();
    expect(await p.crete(MELODIE, pas + 0.2, pas + 0.8)).toBeGreaterThan(SONNE);
    // Et rien d'autre : la moitié opposée du motif se tait.
    const loin = (pas + 8) % 16;
    expect(await p.crete(MELODIE, loin, loin + 1)).toBeLessThan(MUETTE);
    await avance(p);
    await p.sansReproche();
  });

  it('EXT pris et quitté en pleine lecture : la musique continue, à son tempo', async () => {
    const p = await partir('ext', {
      projet: projetNu(...sinus(MELODIE), regle(MELODIE, 'pas.actif', 1, 0), regle(MELODIE, 'pas.actif', 1, 8)),
    });
    await p.lire();
    await p.sonne(MELODIE, 1);
    await p.oublier();
    await p.toucher(CLAVIERS.horloge.interne);
    await p.attendre('EXT', `window.bouton(${s(CLAVIERS.horloge.aucune)}) !== undefined`);
    await p.releves(60);
    await p.photo('ext');
    await p.toucher(CLAVIERS.horloge.aucune);
    await p.attendre('INT', `window.bouton(${s(CLAVIERS.horloge.interne)}) !== undefined`);
    await p.releves(60);
    await avance(p);
    expect(new Set((await p.recus('position')).map((m) => m.tempo))).toEqual(new Set([120]));
    await p.oublier();
    expect(await p.crete(MELODIE, 0.2, 0.9)).toBeGreaterThan(SONNE);
    await p.sansReproche();
  });

  it('le menu de macOS pendant la lecture : annuler, exporter sans couper la musique, un projet neuf', async () => {
    const p = await partir('menus-jouant');
    const menu = (id: string): Promise<unknown> => p.app.demander({ faire: 'menu', id });
    await importer(p);
    await menu('lire');
    await p.sonne(BATTERIE, 20);
    await p.toucher(CADRE.pistes.couper('Batterie'));
    await p.tait(BATTERIE);
    await menu('annuler');
    await p.sonne(BATTERIE, 20);
    await menu('refaire');
    await p.tait(BATTERIE);
    await menu('annuler');
    // Exporter : la musique continue pendant que le fichier s'écrit.
    const wav = join(p.dossier, 'En jouant.wav');
    await p.app.demander({ faire: 'dialogues', chemins: [wav] });
    await p.oublier();
    await menu('exporter');
    await p.attendre('l’export', `document.body.innerText.includes(${s(CADRE.annonces.exporte('En jouant.wav'))})`);
    expect(existsSync(wav)).toBe(true);
    await p.releves(10);
    await avance(p);
    await p.sonne(BATTERIE, 20);
    // D'un écran à l'autre, puis les réglages par-dessus : ça joue toujours.
    for (const id of ['modulation', 'effets', 'pas', 'sonotheque', 'mixage', 'reglages', 'son']) {
      await menu(id);
      await p.releves(3);
    }
    await avance(p);
    // Un projet neuf : on demande, puis tout se tait.
    await p.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await menu('nouveau');
    await p.attendre('le projet neuf', `window.bouton(${s(CADRE.barre.projet(CADRE.sansTitre))}) !== undefined`);
    await p.attendre('l’arrêt', 'window.ici.lecture === 0');
    await menu('lire');
    await p.releves(20);
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, GENERAL]) await p.tait(t);
    await menu('lire');
    await p.sansReproche();
  });
});

// Ce qui ne va pas encore. Un essai qui « échoue comme prévu » : le jour où le défaut est corrigé, il se plaint, et se
// retourne en « it ».
describe('des défauts à corriger', () => {
  // Le moteur ne redit pas ce qui joue (« jouent ») quand on coupe une piste sortie fermée (lien/moteur.cpp : seuls un
  // projet, une place ou une écoute le font) ; l'écran croit le dernier qu'il a reçu (etat/vues.ts, sEntendent).
  it.fails('à l’arrêt, sortie fermée, une piste coupée s’éteint dans la colonne', async () => {
    const p = await partir('coupe-arret');
    await importer(p);
    const tue = `document.querySelectorAll('nav .carte')[${ARPEGE}].classList.contains('tue')`;
    expect(await p.app.page(tue)).toBe(false);
    await p.toucher(CADRE.pistes.couper('Arpège'));
    await p.attendre('l’Arpège éteint', tue, 5000);
    await p.toucher(CADRE.pistes.couper('Arpège'));
    await p.attendre('l’Arpège rallumé', `!${tue}`, 5000);
  });

  // Le total des voix est celui des deux côtés, 32 chacun ; la barre l'écrit « sur 32 » (cadre/Barre.svelte).
  it.fails('la barre ne montre jamais plus de voix qu’elle n’en annonce', async () => {
    // Les Accords à l'Atelier, à chaque pas et longs à s'éteindre : ses 32 voix sont prises ; la DS joue les siennes.
    const p = await partir('voix-sur-32', {
      projet: projetFait(laDemo(), [
        regle(ACCORDS, 'piste.cote', 1),
        regle(ACCORDS, 'env_ampli.relache', 10_000),
        ...Array.from({ length: 16 }, (_, i) => regle(ACCORDS, 'pas.actif', 1, i)),
      ]),
    });
    await p.lire();
    await p.attendre('plus de 32 voix', `window.recus.some((m) => m.type === 'voix' && m.total > 32)`);
    const compte = `document.querySelector('header .compte').innerText.split('/').map(Number)`;
    await p.attendre('la barre le dit', `${compte}[0] > 30`);
    await p.photo('voix');
    await p.attendre('assez', `((window.vus ??= []).push(${compte}), window.vus.length > 40)`);
    for (const [n, sur] of await p.app.page<[number, number][]>('window.vus')) expect(n).toBeLessThanOrEqual(sur);
  });
});

describe('un fil, sous une note tenue', () => {
  it('posé, il s’entend ; retiré, le son revient où il était, sans clic', async () => {
    const p = await partir('fil', {
      // À mi-hauteur : le fil pousse vers le haut, et le volume a où aller.
      projet: projetNu(...sinus(ACCORDS), regle(ACCORDS, 'ampli.volume', 50), regle(ACCORDS, 'lfo1.vitesse', 3)),
    });
    await p.piste(ACCORDS);
    await p.onglet('modulation');
    await p.app.page(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a', bubbles: true }))`);
    await p.sonne(ACCORDS, 10);
    await p.releves(20);
    const course = `window.haut(${ACCORDS}, 30) - window.bas(${ACCORDS}, 30)`;
    const avant = await p.app.page<number>(`window.haut(${ACCORDS}, 10)`);
    expect(await p.app.page<number>(`window.haut(${ACCORDS}, 10) - window.bas(${ACCORDS}, 10)`)).toBeLessThan(0.1);

    // Les spectres, pour y chercher un clic : loin au-dessus d'un sinus, il n'y a rien.
    await p.app.page(`void window.atelier.moteur.envoyer(1, [{ type: 'ecoute', sondes: 0, spectres: 1 }])`);
    const aigus = `window.recus.filter((m) => m.type === 'spectres').map((m) => Math.max(...m.tranches[${ACCORDS}].points.slice(48)))`;
    await p.attendre('des spectres', `${aigus}.length > 10`);
    const calme = Math.max(...(await p.app.page<number[]>(aigus)).slice(5));

    const pad = `document.querySelector('[data-pad="lfo1 ampli.volume"]')`;
    await p.oublier();
    await p.app.page(`${pad}.click()`);
    await p.attendre('le LFO s’entend', `${course} > 1`);
    await p.photo('fil');
    const pose = Math.max(...(await p.app.page<number[]>(aigus)));
    await p.touche('Delete', {}, '[data-pad="lfo1 ampli.volume"]');
    await p.oublier();
    await p.attendre('le fil parti', `${pad}.getAttribute('aria-pressed') === 'false'`);
    await p.attendre('le son revenu', `${course} < 0.1`);
    expect(await p.app.page<number>(`window.haut(${ACCORDS}, 10)`)).toBeCloseTo(avant, 1);
    const retire = Math.max(...(await p.app.page<number[]>(aigus)));
    // Une note relâchée en 5 ms, elle, laisse une trace là-haut : ce qu'on cherche se verrait.
    await p.oublier();
    await p.app.page(`window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', key: 'a', bubbles: true }))`);
    await p.attendre('la note partie', `window.haut(${ACCORDS}, 5) < ${MUETTE}`);
    const relache = Math.max(...(await p.app.page<number[]>(aigus)));
    expect(calme).toBeLessThan(-120);
    expect(relache).toBeGreaterThan(-90);
    // Un saut franc d'un cinquième du son y fait −50 dB. Retiré : loin dessous (de −94 à −110, selon où en est le
    // LFO). Posé : il monte en 3 ms, exprès (moteur/src/voix/modulation/).
    expect(retire).toBeLessThan(-80);
    expect(pose).toBeLessThan(-50);
  });
});
