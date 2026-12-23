// Ce qui casse, dans la nouvelle fenêtre et avec le vrai moteur (S82) : le moteur tué en route, dans chaque lieu et pendant
// un export ; une carte de projets abîmés, puis retirée ; un projet plein à ras bord ; la plus petite fenêtre. Le pendant
// de robustesse.test.ts, qui reste à l'ancienne interface.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { EXPORTER } from '../../src/interface/textes/exporter';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { JOUER } from '../../src/interface/textes/jouer';
import { ecrireProjet, lireProjet, type Operation } from '../../src/modele';
import { auDepart, HORS_D_ATTEINTE, morceau, ouvrirLaGrille, partout, type Grille } from './grille';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  FICHIER_DEMO,
  GENERAL,
  laDemo,
  MELODIE,
  projetFait,
  projetNu,
  regle,
  s,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const q = (selecteur: string): string => `document.querySelector(${s(selecteur)})`;
const annonce = (texte: string): string => `document.body.innerText.includes(${s(texte)})`;
const feuille = (g: Grille, nom: string | null): Promise<unknown> =>
  g.attendre(`la feuille ${nom}`, `(${q('[data-feuille]')}?.dataset.feuille ?? null) === ${s(nom)}`);
const dernier = (champ: string): string => `window.recus.findLast((m) => m.type === 'deroule')?.${champ}`;

/** Tue le moteur de cette app, par son numéro, et attend le suivant. */
async function tuerLeMoteur(g: Grille): Promise<void> {
  const pid = async (): Promise<number | null> =>
    ((await g.app.demander({ faire: 'etat' })) as { moteur: { pid: number | null } }).moteur.pid;
  const avant = await pid();
  if (avant === null || avant <= 1) throw new Error('pas de moteur à tuer');
  await g.oublier();
  process.kill(avant, 'SIGKILL');
  for (let apres = await pid(); apres === avant || apres === null; apres = await pid())
    await new Promise((suite) => setTimeout(suite, 20));
  await g.attendre('reparti', `document.documentElement.dataset.moteur === 'pret' && ${annonce(COQUE.moteur.reparti)}`);
  // La lecture ne reprend pas seule, et l'écran ne prétend pas qu'elle continue.
  await g.attendre('la touche de lecture', `window.bouton(${s(CADRE.barre.lire)}) !== undefined`);
}

describe('le moteur tué', () => {
  it('à Jouer, en plein morceau, un effet tenu : le projet revient entier, le live est au repos, et l’on repart', async () => {
    const g = await ouvrirLaGrille('tue-jouer');
    const avant = await g.enregistrer('avant');
    await g.lieu('jouer');
    await g.toucher(JOUER.faders.couper('Arpège'));
    await g.toucher(JOUER.scenes.lancer(2, 'Couplet'));
    await g.attendre('le Couplet', `${dernier('scene')} === 1 && ${dernier('lecture')} === 1`);
    await g.sonne(BASSE, 20);
    // Break, tenu : le kick et la basse se taisent.
    const pad = `[aria-label=${s(JOUER.live.tenir(...JOUER.live.tenus.break))}]`;
    await g.app.page(
      `${q(pad)}.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, button: 0 }))`,
    );
    await g.tait(BASSE, 10);
    await tuerLeMoteur(g);
    await g.photo('reparti');
    await g.toucher(JOUER.scenes.lancer(2, 'Couplet'));
    // Le moteur neuf ne tient plus rien : la basse s'entend. L'Arpège, coupé, se tait toujours ; ⌘Z le rend.
    await g.sonne(BASSE, 20);
    await g.tait(ARPEGE, 20);
    await g.annuler();
    await g.sonne(ARPEGE, 20);
    await g.arreter();
    const apres = await g.enregistrer('après');
    expect({ ...apres.projet, ecran: {} }).toEqual({ ...avant.projet, ecran: {} });
  });

  it('dans chaque lieu : l’écran tient, et ce qu’il mesure du moteur revient', async () => {
    const g = await ouvrirLaGrille('tue-partout');
    await g.mode('complet');
    await g.choisir(MELODIE);
    for (const [lieu, montre, mesure] of [
      ['composer', 'composer-complet', `${q('.boucle .lecture')} !== null`],
      ['sculpter', 'sculpter', `document.querySelectorAll('.fil svg[data-mesure=true]').length === 4`],
      ['mixer', 'mixer', `window.recus.some((m) => m.type === 'spectres')`],
    ] as const) {
      await g.lieu(lieu, montre);
      await g.lire();
      await g.attendre(`${lieu} mesure`, mesure);
      await tuerLeMoteur(g);
      expect((await g.ou()).lieu).toBe(montre);
      await g.lire();
      await g.attendre(`${lieu} mesure encore`, mesure);
      await g.sonne(GENERAL, 10);
      await g.arreter();
    }
    expect(g.app.journal()).not.toMatch(/Uncaught|TypeError/);
  });

  it('pendant un export : l’app le dit, la feuille reste, et l’export refait est entier', async () => {
    const g = await ouvrirLaGrille('tue-export');
    await g.touche('e', { metaKey: true });
    await feuille(g, 'exporter');
    await g.attendre('où', `${q('[data-chemin]')}.innerText !== ''`);
    const exporter = (): Promise<unknown> =>
      g.app.page(
        `[...document.querySelectorAll('[data-feuille] button')].find((b) => b.innerText.trim() === ${s(EXPORTER.exporter)}).click()`,
      );
    await exporter();
    await g.attendre('il avance', `window.recus.some((m) => m.type === 'export_avance')`);
    await tuerLeMoteur(g);
    await feuille(g, 'exporter');
    await g.app.page(`${q('[data-choix=boucle]')}.click()`);
    await g.attendre(
      'de quoi exporter',
      `window.elements(${s(EXPORTER.exporter)}).some((b) => !b.disabled && b.closest('[data-feuille]'))`,
    );
    await exporter();
    await g.attendre('exporté', `${annonce(CADRE.annonces.exporte(`${EXPORTER.nomDeLaBoucle('Départ')}.wav`))}`);
    await feuille(g, null);
  });
});

it('une annonce ne prend pas les clics de ce qu’elle couvre ; ses propres boutons, si', async () => {
  const g = await ouvrirLaGrille('annonce');
  await g.mode('complet');
  await g.lieu('sculpter');
  await g.enregistrer('une annonce');
  /** Les boutons sous l'annonce, et ce qu'un clic en leur milieu toucherait. */
  const sous = `(() => {
    const a = document.querySelector('.annonces p').getBoundingClientRect();
    return [...document.querySelectorAll('.sculpter button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom;
    }).map((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
  })()`;
  const l = await g.app.page<boolean[]>(sous);
  expect(l.length).toBeGreaterThan(0);
  expect(l).toEqual(l.map(() => true));
  // Une erreur attend qu'on la ferme : sa croix se touche.
  const abime = join(g.dossier, 'abîmé.atelier');
  writeFileSync(abime, '{');
  await g.app.demander({ faire: 'dialogues', chemins: [abime] });
  await g.touche('o', { metaKey: true });
  await g.attendre('c’est dit', annonce(CADRE.projets.illisible));
  const croix = `[aria-label=${s(CADRE.annonces.fermer)}]`;
  expect(
    await g.app.page(`(() => { const r = ${q(croix)}.getBoundingClientRect();
      return ${q(croix)}.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`),
  ).toBe(true);
});

describe('la carte', () => {
  it('des projets abîmés se disent illisibles, le bon se reprend ; la carte retirée, il joue et s’enregistre', async () => {
    const demo = readFileSync(FICHIER_DEMO);
    const carte: Record<string, Uint8Array | string> = {
      'demo.sds': demo,
      'vide.sds': '',
      'moitie.sds': demo.subarray(0, demo.length >> 1),
      'retourne.sds': Buffer.from(demo).reverse(),
      '._demo.sds': 'un fichier de macOS',
    };
    const g = await auDepart('carte-abimee', { carte });
    await feuille(g, 'depart');
    await g.toucher(DEPART.reprendre.titre);
    await g.attendre('trois illisibles', `document.body.innerText.split(${s(REPRENDRE.illisible)}).length - 1 === 3`);
    await g.photo('abimes');
    await g.toucher('Démo');
    await g.toucher(REPRENDRE.reprendre);
    await feuille(g, null);
    await g.lire();
    await g.sonne(BATTERIE, 20);
    rmSync(join(g.dossier, 'volumes', 'R4'), { recursive: true });
    await g.releves(30);
    for (const t of [ACCORDS, BASSE, BATTERIE]) await g.sonne(t, 20);
    await g.enregistrer('sans carte');
    await g.app.demander({ faire: 'menu', id: 'importer' });
    await g.attendre('pas de carte', annonce(REPRENDRE.pasDeCarte));
    await g.sansReproche();
  });

  it('un .atelier illisible, du départ : l’app le dit, et le départ reste', async () => {
    const g = await auDepart('atelier-abime');
    await feuille(g, 'depart');
    const chemin = join(g.dossier, 'coupé.atelier');
    writeFileSync(chemin, ecrireProjet(morceau()).slice(0, 900));
    await g.app.demander({ faire: 'dialogues', chemins: [chemin] });
    await g.toucher(DEPART.ouvrir.titre);
    await g.attendre('c’est dit', annonce(CADRE.projets.illisible));
    await feuille(g, 'depart');
    await g.photo('dit');
  });
});

describe('un projet énorme', () => {
  it('plein à ras bord : chaque lieu le montre, il joue, s’enregistre et se rouvre', async () => {
    const VERROUILLABLES = REGLAGES.filter(
      (r) => r.portee === 'son' && r.seVerrouille && !r.retire && r.id !== 'ampli.volume' && r.module !== 'suiveur',
    );
    const effets = ['saturation', 'egaliseur', 'chorus', 'compresseur', 'echo', 'reverbe', 'fx_filtre', 'largeur'];
    const cibles = REGLAGES.filter((r) => r.portee === 'son' && r.seModule && !r.retire).slice(0, 40);
    const plus: Operation[] = [
      ...[0, 1, 2, 3].flatMap((tranche): Operation[] => [
        {
          op: 'poser_pas',
          tranche,
          rang: 0,
          pas: Array.from({ length: 64 }, () => ({
            reglages: {},
            verrous: Object.fromEntries(VERROUILLABLES.slice(0, 30).map((r) => [r.id, r.defaut])),
          })),
        },
        regle(tranche, 'motif.longueur', 64),
        ...Array.from({ length: 64 }, (_, i) => regle(tranche, 'pas.actif', 1, i)),
        ...cibles.flatMap((r, c) =>
          ['lfo1', 'lfo2', 'env_mod', 'velocite', 'note'].map((source, k): Operation => ({
            op: 'poser_fil',
            tranche,
            rang: c * 5 + k,
            fil: { source, cible: r.id, reglages: { 'fil.quantite': 1 } },
          })),
        ),
      ]),
      regle(BATTERIE, 'motif.longueur', 64),
      ...Array.from({ length: 512 }, (_, i) => regle(BATTERIE, 'frappe.actif', 1, i)),
      ...[0, 1, 2, 3, 4, 7].flatMap((tranche) =>
        effets.map((sorte, emplacement): Operation => ({
          op: 'poser_effet',
          tranche,
          emplacement,
          effet: { sorte, reglages: {} },
        })),
      ),
    ];
    const plein = projetFait(projetNu(), plus);
    const g = await ouvrirLaGrille('grille-plein', { projet: plein });
    await g.lire();
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) await g.sonne(t, 10);
    await partout(g, async (ou) => {
      await g.releves(3);
      await g.photo(ou);
      expect(await g.app.page(HORS_D_ATTEINTE), ou).toEqual([]);
    });
    await g.arreter();
    const ecrit = await g.enregistrer('Plein');
    expect({ ...lireProjet(ecrit.texte), ecran: {} }).toEqual({ ...lireProjet(ecrireProjet(plein)), ecran: {} });
    await g.ouvrir(ecrit.chemin);
    await g.lire();
    await g.sonne(BASSE, 10);
    await g.sansReproche();
  });
});

describe('chaque lieu et chaque feuille, avec un morceau de la DS', () => {
  it.each([
    [1180, 760],
    [1440, 900],
  ])('dans %i × %i : tout ce qui se touche est là, rien ne le couvre', async (l, h) => {
    const g = await ouvrirLaGrille(`lieux-${l}`, { projet: laDemo() });
    await g.taille(l, h);
    const manquent: Record<string, string[]> = {};
    const voir = async (ou: string): Promise<void> => {
      await g.photo(ou);
      const m = await g.app.page<string[]>(HORS_D_ATTEINTE);
      if (m.length > 0) manquent[ou] = m;
    };
    await partout(g, voir);
    for (const [ouvrir, nom] of [
      [() => g.app.demander({ faire: 'menu', id: 'exporter' }), 'exporter'],
      [() => g.app.demander({ faire: 'menu', id: 'importer' }), 'importer'],
      [() => g.app.demander({ faire: 'menu', id: 'controleurs' }), 'manettes'],
      [() => g.app.demander({ faire: 'menu', id: 'reglages' }), 'reglages'],
    ] as const) {
      await ouvrir();
      await feuille(g, nom);
      await g.attendre('posée', `${q('[data-feuille]')}.innerText.length > 40`);
      await voir(`feuille-${nom}`);
    }
    await g.app.demander({ faire: 'menu', id: 'composer' });
    for (const [mode, nom] of [
      ['complet', 'sons-complet'],
      ['simple', 'sons'],
    ] as const) {
      await g.mode(mode);
      await g.toucher(FENETRE.dock.changer);
      await feuille(g, nom);
      await g.attendre('des sons', `document.querySelectorAll('[data-feuille] button').length > 20`);
      await voir(`feuille-${nom}`);
      await g.touche('Escape', {}, '[data-feuille]');
      await feuille(g, null);
    }
    expect(manquent).toEqual({});
  });
});
