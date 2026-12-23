// Le départ et la reprise d'un morceau de la DS (S68), dans l'app entière avec le vrai moteur et une fausse carte : de
// la carte au morceau ouvert dans Composer, qui s'entend en entier ; un projet modifié demande avant de laisser sa
// place ; les derniers morceaux se rouvrent, sans changer d'ordre. Les planches : grille-vues.test.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { BATTERIE, lireProjet, valeurDe } from '../../src/modele';
import { lancerApp, MOTEUR, vivant } from './lancer';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BUILD,
  FICHIER_DEMO,
  GENERAL,
  MELODIE,
  partir,
  s,
  toutFermer,
  type Parcours,
} from './parcours';

/**
 * La démo, où l'on a coupé la piste des accords et la caisse, comme l'aurait écrite la DS arrêtée sur une scène. Les
 * places sont celles de « projet_t » (source/coeur/projet.h) ; ce que le moteur en relit est vérifié plus bas.
 */
function demoCoupee(nom = 'Démo'): Uint8Array {
  const o = new Uint8Array(readFileSync(FICHIER_DEMO));
  o[468] = 1; // pistes[0].muet
  o[2599] = 0b010; // batterie.muets : la caisse
  const octets = new TextEncoder().encode(nom);
  o.fill(0, 8, 8 + octets.length + 8);
  o.set(octets, 8);
  return o;
}
const CARTE = { 'demo.sds': demoCoupee(), 'autre.sds': demoCoupee('Autre') };

const DONNEES = join(BUILD, `depart-donnees-${process.pid}`);
const NOM = 'document.querySelector("header").innerText';
const FEUILLE = 'document.querySelector("[data-feuille]")?.dataset.feuille ?? null';

/** Passe l'app à la nouvelle interface et la quitte : au lancement suivant, c'est elle qui s'ouvre. */
beforeAll(async () => {
  rmSync(DONNEES, { recursive: true, force: true });
  const app = lancerApp('depart-bascule', { ATELIER_RESTE: '1', ATELIER_DONNEES: DONNEES });
  try {
    await app.resultat();
    await app.demander({ faire: 'menu', id: 'interface' });
    await app.quand(`document.documentElement.dataset.interface === 'nouvelle'`);
    await app.demander({ faire: 'quitter' });
    await app.fin;
  } finally {
    if (vivant(app.processus.pid ?? 0)) app.processus.kill('SIGKILL');
  }
});
afterEach(toutFermer);
afterAll(() => rmSync(DONNEES, { recursive: true, force: true }));

/** Lance l'app, nouvelle interface, devant la fausse carte. */
async function lancer(nom: string): Promise<Parcours> {
  const p = await partir(nom, { carte: CARTE, interface: 'nouvelle', env: { ATELIER_DONNEES: DONNEES } });
  await p.attendre('la nouvelle fenêtre', `document.querySelector('.fenetre.grille') !== null`);
  return p;
}

const feuille = (p: Parcours, nom: string | null): Promise<unknown> =>
  p.attendre(
    `la feuille ${nom}`,
    `(${FEUILLE}) === ${s(nom)} || (${s(nom)} === null && (${FEUILLE}) === null && 'oui')`,
  );

/** La reprise : attend que le projet regardé soit lu, et le reprend. */
async function reprendre(p: Parcours, nom: string): Promise<void> {
  await p.attendre(`« ${nom} » dans la liste`, `window.bouton(${s(nom)}) !== undefined`);
  await p.toucher(nom);
  await p.attendre(`${nom} regardé`, `document.querySelector('[aria-label=${s(nom)}] .nom') !== null`);
  await p.toucher(REPRENDRE.reprendre);
}

async function enregistrer(p: Parcours, nom: string): Promise<string> {
  const chemin = join(p.dossier, `${nom}.atelier`);
  await p.app.demander({ faire: 'dialogues', chemins: [chemin] });
  await p.touche('s', { metaKey: true });
  await p.attendre(`${nom} enregistré`, `(${NOM}).includes(${s(nom)})`);
  return chemin;
}

describe('de la carte au morceau ouvert', () => {
  it('au lancement : le départ, la carte, la reprise, Composer ; le morceau s’entend en entier', async () => {
    // Le fichier est bien coupé, pour le moteur qui le relit.
    const vu = JSON.parse(
      execFileSync(MOTEUR, ['--importer', ecrireLaDemo()], { encoding: 'utf8', maxBuffer: 1 << 24 }),
    ) as { pistes: { muet: number }[]; batterie: { muets: number }; nb_scenes: number };
    expect([vu.pistes[0]?.muet, vu.batterie.muets, vu.nb_scenes]).toEqual([1, 2, 6]);

    const p = await lancer('reprise');
    await feuille(p, 'depart');
    await p.attendre('la carte comptée', `document.body.innerText.includes(${s(DEPART.reprendre.carte(2))})`);
    await p.photo('depart');

    await p.toucher(DEPART.reprendre.titre);
    await feuille(p, 'importer');
    await p.attendre('les projets lus', `window.bouton('Démo') !== undefined && window.bouton('Autre') !== undefined`);
    await p.photo('reprise');
    // Échap revient au départ, d'où l'on vient.
    await p.touche('Escape', {}, '[data-feuille]');
    await feuille(p, 'depart');
    await p.toucher(DEPART.reprendre.titre);
    // Écouter avant de reprendre, puis arrêter.
    await p.toucher(REPRENDRE.ecouter);
    await p.attendre('la démo qui joue', 'window.ici?.lecture === 1');
    await p.sonne(GENERAL, 50);
    await p.toucher(REPRENDRE.arreter);
    await p.attendre("l'arrêt", 'window.ici?.lecture === 0');
    await reprendre(p, 'Démo');

    await feuille(p, null);
    await p.attendre('Composer', `document.querySelector('.fenetre').dataset.lieu === 'composer'`);
    await p.attendre('le nom du morceau', `(${NOM}).includes('Démo')`);
    await p.photo('composer');
    const fichier = await enregistrer(p, 'repris');
    const relu = lireProjet(readFileSync(fichier, 'utf8'));
    for (let t = 0; t < 5; t++) expect(valeurDe(relu, { tranche: t, rang: 0, id: 'tranche.muet' }), `${t}`).toBe(0);
    for (let f = 0; f < 3; f++) {
      expect(valeurDe(relu, { tranche: BATTERIE, rang: f, id: 'fut_jeu.muet' }), `fût ${f}`).toBe(0);
    }
    await p.lire();
    for (const t of [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE]) await p.sonne(t, 200);
    await p.sansReproche();
  });

  it('un projet modifié demande avant de laisser sa place', async () => {
    const p = await lancer('demande');
    await p.toucher(DEPART.reprendre.titre);
    await reprendre(p, 'Démo');
    await feuille(p, null);
    await p.attendre('Démo', `(${NOM}).includes('Démo')`);

    // Repris et pas enregistré : « annuler » laisse tout en place.
    await p.app.demander({ faire: 'menu', id: 'importer' });
    await feuille(p, 'importer');
    await p.app.demander({ faire: 'dialogues', chemins: ['annuler'] });
    await reprendre(p, 'Autre');
    // Le temps d'un aller et retour avec l'app, qui répond dans l'ordre, puis d'un dessin.
    await p.app.page(
      'window.atelier.fichiers.recents().then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))',
    );
    expect(await p.app.page(FEUILLE)).toBe('importer');
    expect(await p.app.page(NOM)).toContain('Démo');

    await p.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await p.toucher(REPRENDRE.reprendre);
    await feuille(p, null);
    await p.attendre('Autre', `(${NOM}).includes('Autre')`);
    await p.sansReproche();
  });

  it('les derniers morceaux se rouvrent, s’écoutent, et gardent leur ordre', async () => {
    let p = await lancer('recents-1');
    for (const nom of ['Démo', 'Autre']) {
      await p.app.demander({ faire: 'menu', id: 'importer' });
      await reprendre(p, nom);
      await feuille(p, null);
      await enregistrer(p, `garde-${nom}`);
    }
    await p.fermer();

    const recents = `window.atelier.fichiers.recents().then((l) => l.map((r) => r.nom).filter((n) => n.startsWith('garde-')))`;
    p = await lancer('recents-2');
    await feuille(p, 'depart');
    // Le plus récent d'abord, chacun lu : son tempo et son ton.
    await p.attendre(
      'les deux lus',
      `document.querySelectorAll('[data-feuille] li .detail').length >= 2 &&
      [...document.querySelectorAll('[data-feuille] li .detail')].every((d) => d.textContent.includes('BPM'))`,
    );
    const noms = await p.app.page<string[]>(
      `[...document.querySelectorAll('[data-feuille] li .nom')].map((n) => n.textContent).filter((n) => n.startsWith('garde-'))`,
    );
    expect(noms).toEqual(['garde-Autre', 'garde-Démo']);
    expect(await p.app.page(recents)).toEqual(noms);

    // Écouter : ouvre et lance.
    await p.toucher(DEPART.ecouterLe('garde-Démo'));
    await feuille(p, null);
    await p.attendre('garde-Démo', `(${NOM}).includes('garde-Démo')`);
    await p.attendre('la lecture', 'window.ici?.lecture === 1');
    await p.sonne(BASSE, 50);
    await p.sansReproche();
    await p.fermer();

    // Rouvrir d'un clic, sans lancer.
    p = await lancer('recents-3');
    await p.toucher(DEPART.ouvrirLe('garde-Autre'));
    await feuille(p, null);
    await p.attendre('garde-Autre', `(${NOM}).includes('garde-Autre')`);
    await p.sansReproche();
  });

  it('« Nouveau morceau » ferme le départ, avec un projet neuf', async () => {
    const p = await lancer('nouveau');
    await feuille(p, 'depart');
    await p.toucher(DEPART.nouveau.titre);
    await feuille(p, null);
    await p.sansReproche();
  });
});

/** La démo coupée, écrite pour que le moteur la relise. */
function ecrireLaDemo(): string {
  const dossier = join(BUILD, `depart-fichier-${process.pid}`);
  mkdirSync(dossier, { recursive: true });
  const chemin = join(dossier, 'demo.sds');
  writeFileSync(chemin, demoCoupee());
  return chemin;
}
