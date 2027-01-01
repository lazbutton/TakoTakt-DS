// Ce qu'on fait pendant que ça joue, avec le vrai moteur (S42) : couper et isoler à la fois, passer une piste de la
// DS à l'Atelier, poser une note et un verrou, lancer une scène, annuler, poser un fil et le retirer sous une note
// tenue, capturer une phrase, passer en EXT, et le menu de macOS. Ce qu'on entend se lit dans les niveaux du moteur, à
// leur place dans le morceau.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { ROULEAU } from '../../src/interface/textes/composer-complet';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { JOUER } from '../../src/interface/textes/jouer';
import { REGLAGES } from '../../src/interface/textes/reglages';
import { REGLAGES_GRILLE } from '../../src/interface/textes/reglages-grille';
import { SCULPTER } from '../../src/interface/textes/sculpter';
import { valeurDe, type Operation } from '../../src/modele';
import { ouvrirLaGrille, type Grille } from './grille';
import {
  ACCORDS,
  ARPEGE,
  auMorceauDe,
  BASSE,
  BATTERIE,
  GENERAL,
  laDemo,
  MELODIE,
  MUETTE,
  projetFait,
  projetNu,
  regle,
  SONNE,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;

/** Les pas entendus depuis le dernier oubli vont toujours en avant : la lecture n'a ni sauté en arrière, ni cessé. */
async function avance(p: Grille): Promise<void> {
  const pas = (await p.recus('position')).filter((m) => m.lecture === 1).map((m) => m.pas_morceau);
  expect(pas.length).toBeGreaterThan(5);
  expect(pas.every((x, i) => i === 0 || x >= (pas[i - 1] ?? 0))).toBe(true);
  expect((await p.recus('position')).every((m) => m.lecture === 1)).toBe(true);
}

/** Lit le morceau, scène après scène : Jouer le mène, et il continue d'un lieu à l'autre. */
async function lireLeMorceau(g: Grille): Promise<void> {
  await g.lieu('jouer');
  await g.lire();
}

/** Sculpter la piste de ce nom, Expert allumé : le fil et DS | ATELIER ne se montrent qu'avec lui (S213). */
async function sculpter(g: Grille, piste: string): Promise<void> {
  await g.expert(true);
  await g.lieu('composer');
  await g.choisir(piste);
  await g.lieu('sculpter');
}

/** La passe d'un côté à l'autre, par la tête de Sculpter : 0, la DS ; 1, l'Atelier. */
async function cote(g: Grille, i: 0 | 1): Promise<void> {
  const radios = `document.querySelectorAll('section[data-tiroir="son"] [role=radiogroup][aria-label=${s(CADRE.onglets.cote)}] [role=radio]')`;
  await g.app.page(`${radios}[${i}].click()`);
  await g.attendre(`le côté ${i}`, `${radios}[${i}].getAttribute('aria-checked') === 'true'`);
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
    const p = await ouvrirLaGrille('muet-seule', { projet: projetFait(laDemo(), [regle(BASSE, 'piste.cote', 1)]) });
    await lireLeMorceau(p);
    for (const t of [ACCORDS, BASSE, ARPEGE, BATTERIE]) await p.sonne(t, 20);
    const { couper, seule: isoler } = COMPO_PISTES;

    // Les Accords, à la DS : coupés, puis seuls. Ils reviennent, et tout le reste se tait.
    await p.toucher(couper('Chords'));
    await p.tait(ACCORDS);
    await p.toucher(isoler('Chords'));
    await p.sonne(ACCORDS, 20);
    for (const t of [BASSE, ARPEGE, MELODIE, BATTERIE]) await p.tait(t);
    // La Basse, à l'Atelier, coupée et seule elle aussi : les deux s'entendent.
    await p.toucher(couper('Bass'));
    await p.toucher(isoler('Bass'));
    await p.sonne(BASSE, 20);
    await p.sonne(ACCORDS, 20);
    await p.tait(ARPEGE);
    await p.photo('les-deux');
    // Une écoute seule de moins : la Basse seule, toujours coupée, toujours entendue.
    await p.toucher(isoler('Chords'));
    await p.tait(ACCORDS);
    await p.sonne(BASSE, 20);
    // Plus d'écoute seule : les deux coupées se taisent, les autres reviennent.
    await p.toucher(isoler('Bass'));
    await p.tait(BASSE);
    await p.tait(ACCORDS);
    for (const t of [ARPEGE, BATTERIE]) await p.sonne(t, 20);
    await p.arreter();
    await p.sansReproche();
  });

  it('une piste passe de la DS à l’Atelier et revient, sans arrêter ni laisser une note', async () => {
    const p = await ouvrirLaGrille('cotes', { projet: laDemo() });
    await lireLeMorceau(p);
    for (const t of [BASSE, ARPEGE, BATTERIE]) await p.sonne(t, 20);
    await p.oublier();
    for (const tour of [1, 2]) {
      for (const c of [1, 0] as const) {
        for (const [t, nom] of [
          [ARPEGE, 'Arp'],
          [BASSE, 'Bass'],
          [BATTERIE, 'Drums'],
        ] as const) {
          await sculpter(p, nom);
          await cote(p, c);
          await p.releves(8);
          await p.sonne(t, 20);
        }
        if (tour === 1) await p.photo(`cote-${c}`);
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
    const p = await ouvrirLaGrille('note-verrou', {
      projet: projetNu(auMorceauDe('morceau.tempo', 170), ...sinus(MELODIE)),
    });
    await p.choisir(MELODIE);
    await p.lire();
    await p.releves(20);
    await p.tait(MELODIE);

    // Le premier pas, puis le neuvième.
    // La grille, au clavier : elle part du premier pas.
    const rouleau = 'section[data-zone="grille"] [role=application]';
    // La première « Entrée » tient le premier pas, la seconde y pose la note.
    await p.touche('Enter', {}, rouleau);
    await p.touche('Enter', {}, rouleau);
    await p.sonne(MELODIE, 1);
    for (let i = 0; i < 8; i++) await p.touche('ArrowRight', {}, rouleau);
    await p.touche('Enter', {}, rouleau);
    await p.attendre('le pas 9', `window.entre(${MELODIE}, 8, 9, 16).some((c) => c > ${SONNE})`);
    await p.oublier();
    const [un, neuf] = [await p.crete(MELODIE, 0.2, 0.9), await p.crete(MELODIE, 8.2, 8.9)];
    expect(neuf).toBeCloseTo(un, 0);
    // Entre les deux, rien : les relevés partis du troisième pas ou d'après. Sur une machine chargée, un relevé couvre
    // plus d'un pas, et celui qui part d'avant a aussi entendu la note du premier.
    const calme = 2;
    expect(await p.crete(MELODIE, 3, 7, 16, 4, calme)).toBeLessThan(MUETTE);

    // Le neuvième verrouille son volume au plus bas : lui seul se tait.
    const option = (texte: string): string =>
      `[...document.querySelectorAll('[role=option]')].find((o) => o.textContent.trim() === ${s(texte)})`;
    // Le verrou se pose depuis « Tout régler », au-dessus du pas tenu.
    await p.app.page(`document.querySelector('[data-tout-regler] button').click()`);
    const tout = 'section[data-zone="son"] button[aria-haspopup=listbox]';
    await p.attendre('« Verrouiller »', `${q(tout)} !== null`);
    await p.app.page(`${q(tout)}.click()`);
    await p.attendre('les verrous', `document.querySelectorAll('[role=option]').length > 2`);
    const volume = 'Amp, Voice volume';
    if (!(await p.app.page<boolean>(`${option(volume)} !== undefined`))) {
      await p.app.page(`${option(ROULEAU.verrous.sous('Amp'))}.click()`);
    }
    await p.attendre(volume, `${option(volume)} !== undefined`);
    await p.app.page(`${option(volume)}.click()`);
    const verrou = '.verrou [data-reglage="ampli.volume"] [tabindex]';
    await p.touche('Home', {}, verrou);
    await p.attendre('le verrou', `document.querySelector(${s(verrou)}).getAttribute('aria-valuenow') === '0'`);
    await p.attendre(
      'le neuvième pas muet',
      `((l) => l.length >= 3 && Math.max(...l.slice(-3)) < ${MUETTE})(window.entre(${MELODIE}, 8.3, 8.9, 16, ${calme}))`,
    );
    await p.oublier();
    expect(await p.crete(MELODIE, 8.3, 8.9, 16, 4, calme)).toBeLessThan(MUETTE);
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
      `((l) => l.length >= 3 && Math.max(...l.slice(-3)) < ${MUETTE})(window.entre(${MELODIE}, 8.3, 8.9, 16, ${calme}))`,
    );
    // Tout annuler : plus rien ne joue, et la lecture n'a pas cessé.
    for (let i = 0; i < 4; i++) await p.annuler();
    await p.tait(MELODIE, 60);
    expect((await p.recus('position')).every((m) => m.lecture === 1)).toBe(true);
    const { projet } = await p.enregistrer();
    expect(projet.pistes[MELODIE]?.pas.every((x) => Object.keys({ ...x.reglages, ...x.verrous }).length === 0)).toBe(
      true,
    );
    await p.sansReproche();
  });

  it('un verrou enregistré se retrouve et s’entend à la réouverture', async () => {
    const p = await ouvrirLaGrille('verrou-rouvert', {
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
    const p = await ouvrirLaGrille('scene', { projet: projetFait(laDemo(), [regle(BASSE, 'piste.cote', 1)]) });
    await lireLeMorceau(p);
    // Une scène de plus que celles de la démo : sans la Basse (Atelier) ni les Accords (DS), et sa jumelle avec.
    const { projet } = await p.enregistrer();
    const scenes = projet.morceau.scenes.filter((x) => x.nom !== '');
    const joue = (i: number, id: 'scene.accords' | 'scene.basse'): boolean =>
      valeurDe(projet, { tranche: 255, rang: i, id }) !== 0;
    const avec = scenes.findIndex((_, i) => joue(i, 'scene.accords') && joue(i, 'scene.basse'));
    expect(avec).toBeGreaterThanOrEqual(0);
    const nom = scenes[avec]?.nom ?? '';
    const lancer = `window.bouton(${s(JOUER.scenes.lancer(avec + 1, nom))})`;
    await p.attendre('la scène', `${lancer} !== undefined`);
    await p.app.page(`${lancer}.click()`);
    await p.attendre('la scène joue', `window.ici.scene === ${avec}`);
    await p.sonne(ACCORDS, 20);
    await p.sonne(BASSE, 20);
    // Les deux cases éteintes dans la scène qui joue : elles se taisent, sans que leur bouton Couper bouge.
    for (const piste of ['Chords', 'Bass']) await p.toucher(JOUER.matrice.joue(piste, avec + 1, nom));
    await p.tait(ACCORDS, 20);
    await p.tait(BASSE, 20);
    await p.sonne(BATTERIE, 20);
    for (const piste of ['Chords', 'Bass']) {
      expect(
        await p.app.page(`${q(`[aria-label=${s(JOUER.matrice.choisir(piste))}]`)}.classList.contains('muette')`),
      ).toBe(true);
      expect(await p.app.page(`window.bouton(${s(COMPO_PISTES.couper(piste))}).getAttribute('aria-pressed')`)).toBe(
        'false',
      );
    }
    await p.photo('scene');
    // Annuler rend les cases ; la scène les rejoue.
    await p.annuler();
    await p.annuler();
    await p.sonne(ACCORDS, 20);
    await p.sonne(BASSE, 20);
    await p.sansReproche();
  });

  it('une phrase capturée s’entend au tour suivant', async () => {
    const p = await ouvrirLaGrille('capture', { projet: projetNu(...sinus(MELODIE)) });
    await p.choisir(MELODIE);
    await lireLeMorceau(p);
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
    await p.toucher(FENETRE.barre.garder);
    await p.oublier();
    expect(await p.crete(MELODIE, pas + 0.2, pas + 0.8)).toBeGreaterThan(SONNE);
    // Et rien d'autre : la moitié opposée du motif se tait.
    const loin = (pas + 8) % 16;
    expect(await p.crete(MELODIE, loin, loin + 1)).toBeLessThan(MUETTE);
    await avance(p);
    await p.sansReproche();
  });

  it('EXT pris et quitté en pleine lecture : la musique continue, à son tempo', async () => {
    const p = await ouvrirLaGrille('ext', {
      projet: projetNu(...sinus(MELODIE), regle(MELODIE, 'pas.actif', 1, 0), regle(MELODIE, 'pas.actif', 1, 8)),
    });
    await lireLeMorceau(p);
    await p.sonne(MELODIE, 1);
    await p.oublier();
    // L'horloge se choisit dans les réglages, à la page des claviers.
    const horloge = async (nom: string): Promise<void> => {
      await p.app.demander({ faire: 'menu', id: 'reglages' });
      await p.attendre('les réglages', `${q('[data-feuille="reglages"]')} !== null`);
      await p.app.page(
        `[...document.querySelectorAll('[data-feuille] [role=radio]')].find((b) => b.innerText.trim() === ${s(REGLAGES.onglets[1])})?.click()`,
      );
      const radio = `[...document.querySelectorAll('[data-horloge] [aria-label=${s(REGLAGES_GRILLE.horloge.qui)}] [role=radio]')].find((b) => b.innerText.trim() === ${s(nom)})`;
      await p.attendre(nom, `${radio} !== undefined`);
      await p.app.page(`${radio}.click()`);
      await p.attendre(`${nom} pris`, `${radio}.getAttribute('aria-checked') === 'true'`);
      await p.touche('Escape', {}, '[data-feuille]');
      await p.attendre('la feuille fermée', `${q('[data-feuille]')} === null`);
    };
    await horloge('EXT');
    await p.releves(60);
    await p.photo('ext');
    await horloge('INT');
    await p.releves(60);
    await avance(p);
    expect(new Set((await p.recus('position')).map((m) => m.tempo))).toEqual(new Set([120]));
    await p.oublier();
    expect(await p.crete(MELODIE, 0.2, 0.9)).toBeGreaterThan(SONNE);
    await p.sansReproche();
  });

  it('le menu de macOS pendant la lecture : annuler, exporter sans couper la musique, un projet neuf', async () => {
    const p = await ouvrirLaGrille('menus-jouant', { projet: laDemo() });
    const menu = (id: string): Promise<unknown> => p.app.demander({ faire: 'menu', id });
    await p.lieu('jouer');
    await menu('lire');
    await p.sonne(BATTERIE, 20);
    await p.toucher(COMPO_PISTES.couper('Drums'));
    await p.tait(BATTERIE);
    await menu('annuler');
    await p.sonne(BATTERIE, 20);
    await menu('refaire');
    await p.tait(BATTERIE);
    await menu('annuler');
    // Exporter : la musique continue pendant que le fichier s'écrit.
    await p.oublier();
    await menu('exporter');
    await p.attendre(
      'la feuille',
      `${q('[data-feuille="exporter"]')} !== null && ${q('[data-chemin]')}.innerText !== ''`,
    );
    const wav = join(p.app.dossier, 'donnees', 'TakoTakt', 'Départ.wav');
    await p.app.page(
      `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.exporter)}).click()`,
    );
    await p.attendre(
      'l’export',
      `document.body.innerText.includes(${s(CADRE.annonces.exporte('Départ.wav'))})`,
      600_000,
    );
    expect(existsSync(wav)).toBe(true);
    await p.releves(10);
    await avance(p);
    await p.sonne(BATTERIE, 20);
    // D'un lieu à l'autre, puis les réglages par-dessus : ça joue toujours.
    for (const id of ['composer', 'sculpter', 'mixer', 'controleurs', 'reglages', 'jouer']) {
      await menu(id);
      await p.releves(3);
    }
    await avance(p);
    // Un projet neuf : on demande, puis tout se tait.
    await p.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await menu('nouveau');
    await p.attendre('le départ', `document.querySelector('[data-depart="empty"]') !== null`);
    await p.app.page(`document.querySelector('[data-depart="empty"]').click()`);
    await p.attendre('le projet neuf', `window.bouton(${s(CADRE.barre.projet(CADRE.sansTitre))}) !== undefined`);
    await p.attendre('l’arrêt', 'window.ici.lecture === 0');
    await menu('lire');
    await p.releves(20);
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE, GENERAL]) await p.tait(t);
    await menu('lire');
    await p.sansReproche();
  });
});

describe('des défauts à corriger', () => {
  // Le moteur ne redit pas ce qui joue (« jouent ») quand on coupe une piste sortie fermée (lien/moteur.cpp : seuls un
  // projet, une place ou une écoute le font) ; l'écran croit le dernier qu'il a reçu (etat/vues.ts, sEntendent).
  it('à l’arrêt, sortie fermée, une piste coupée s’éteint dans la bande', async () => {
    const p = await ouvrirLaGrille('coupe-arret', { projet: laDemo() });
    const tue = `document.querySelector('section [data-tranche="${ARPEGE}"] .nom b').classList.contains('eteinte')`;
    expect(await p.app.page(tue)).toBe(false);
    await p.toucher(COMPO_PISTES.couper('Arp'));
    await p.attendre('l’Arpège éteint', tue, 5000);
    await p.toucher(COMPO_PISTES.couper('Arp'));
    await p.attendre('l’Arpège rallumé', `!${tue}`, 5000);
  });
});

describe('un fil, sous une note tenue', () => {
  it('posé, il s’entend ; retiré, le son revient où il était, sans clic', async () => {
    const p = await ouvrirLaGrille('fil', {
      // À mi-hauteur : le fil pousse vers le haut, et le volume a où aller.
      projet: projetNu(...sinus(ACCORDS), regle(ACCORDS, 'ampli.volume', 50), regle(ACCORDS, 'lfo1.vitesse', 3)),
    });
    await sculpter(p, 'Chords');
    await p.app.page(
      `[...document.querySelectorAll('.fil button, .fil [role=button]')].find((b) => window.nom(b).startsWith(${s(SCULPTER.fil.etages.mouvement)})).click()`,
    );
    await p.attendre('Mouvement', `${q('.sculpter.grand')}.dataset.page === 'mouvement'`);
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

    // Cinq fois, et le pire : ce qu'un geste laisse dépend de l'endroit du sinus et du LFO où il tombe. Posé quand le LFO
    // passe par zéro, un fil ne laisse presque rien : de −66 à −128 dB, cinq fois sur douze sous « ENTENDU ». Cinq gestes
    // de suite peuvent donc tous tomber là ; on continue alors jusqu'à en entendre un. Une mesure sourde n'en entend aucun.
    const [GESTES, AU_PLUS, ENTENDU] = [5, 20, -110];
    const table = '.sculpter .page .fils';
    const option = (motif: string): string =>
      `[...document.querySelectorAll('[role=option]')].find((o) => ${motif}.test(o.innerText.trim()))`;
    const choisir = async (motif: string): Promise<void> => {
      await p.attendre(motif, `${option(motif)} !== undefined`);
      await p.app.page(`${option(motif)}.click()`);
    };
    const ligne = `${table} [data-fil]`;
    let [pose, retire] = [-200, -200];
    for (let i = 0; i < GESTES || (pose <= ENTENDU && i < AU_PLUS); i++) {
      await p.app.page(`${q(`${table} [aria-haspopup=listbox]`)}.click()`);
      await choisir('/^LFO 1$/');
      await p.oublier();
      await choisir('/volume/i');
      await p.attendre('le fil', `${q(ligne)} !== null`);
      await p.attendre('le LFO s’entend', `${course} > 1`);
      if (i === 0) await p.photo('fil');
      pose = Math.max(pose, ...(await p.app.page<number[]>(aigus)));
      await p.oublier();
      await p.touche('Delete', {}, `${ligne} button`);
      await p.attendre('le fil parti', `${q(ligne)} === null`);
      await p.attendre('le son revenu', `${course} < 0.1`);
      expect(await p.app.page<number>(`window.haut(${ACCORDS}, 10)`)).toBeCloseTo(avant, 1);
      retire = Math.max(retire, ...(await p.app.page<number[]>(aigus)));
    }
    expect(calme).toBeLessThan(-120);
    // Posé, il monte en 3 ms, exprès (moteur/src/voix/modulation/) : cela se voit là-haut (au pire, de −59 à −82), donc la
    // mesure n'est pas sourde, et un clic s'y verrait (un saut franc d'un cinquième du son : −50 dB).
    expect(pose).toBeGreaterThan(ENTENDU);
    expect(pose).toBeLessThan(-50);
    expect(retire).toBeLessThan(-80);
  });
});
