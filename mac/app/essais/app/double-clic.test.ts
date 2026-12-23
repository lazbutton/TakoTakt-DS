// Un fichier donné par macOS (S48) : un double-clic dans le Finder, un fichier glissé sur l'icône. L'app entière, avec le
// vrai moteur. Aucun « open -a », qui ouvrirait une vraie fenêtre : l'événement « open-file » s'émet dans l'app, avant
// qu'elle ne soit prête (ATELIER_FICHIER) ou une fois ouverte (l'ordre « fichier »). Le vrai double-clic se fait à la main.
import { mkdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { REPRENDRE } from '../../src/interface/textes/depart';
import { IMPORTER } from '../../src/interface/textes/importer';
import { RECUS } from '../../src/interface/textes/recus';
import { auMorceau, ecrireProjet, lireProjet, valeurDe, type Json } from '../../src/modele';
import { auDepart, morceau } from './grille';
import { BASSE, BUILD, FICHIER_DEMO, OUTILS, partir, s, toutFermer, type Parcours } from './parcours';

const DOSSIER = join(BUILD, `double-clic-${process.pid}`);
const NOM = 'document.querySelector("header").innerText';
const FEUILLE = 'document.querySelector("[data-feuille]")?.dataset.feuille ?? null';
const TEMPO = 'header [aria-label="Tempo"]';

beforeEach(() => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
});
afterEach(async () => {
  await toutFermer();
  rmSync(DOSSIER, { recursive: true, force: true });
});

function poser(nom: string, contenu: string | Uint8Array): string {
  const chemin = join(DOSSIER, nom);
  writeFileSync(chemin, contenu);
  return chemin;
}
/** Le morceau des maquettes, laissé dans ce lieu. */
const projetA = (lieu: string): string => {
  const ecran: Record<string, Json> = { 'grille.lieu': lieu, piste: BASSE };
  return ecrireProjet({ ...morceau(), ecran });
};

/** macOS donne ce fichier à l'app ouverte, qui dit s'en charger. */
async function donner(p: Parcours, chemin: string): Promise<void> {
  expect(await p.app.demander({ faire: 'fichier', chemin })).toBe(true);
}
const feuille = (p: Parcours, nom: string | null): Promise<unknown> =>
  p.attendre(`la feuille ${nom}`, `(${FEUILLE}) === ${s(nom)}`);
const nomme = (p: Parcours, nom: string): Promise<unknown> => p.attendre(`« ${nom} »`, `(${NOM}).includes(${s(nom)})`);
const lieu = (p: Parcours, nom: string): Promise<unknown> =>
  p.attendre(`le lieu ${nom}`, `document.querySelector('.fenetre').dataset.lieu === ${s(nom)}`);
const dit = (p: Parcours, texte: string): Promise<unknown> =>
  p.attendre(`« ${texte} »`, `document.querySelector('.annonces').innerText.includes(${s(texte)})`);
/** L'utilisateur referme l'annonce : la suivante sera bien une autre. */
const refermer = (p: Parcours): Promise<unknown> => p.app.page(`document.querySelector('.annonces button').click()`);
/** Le temps que la page fasse ce qu'elle avait à faire : un aller et retour avec l'app, puis un dessin. */
const souffler = (p: Parcours): Promise<unknown> =>
  p.app.page(
    'window.atelier.fichiers.recents().then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))',
  );
/** Un cran de tempo : le projet est modifié. Rend ce que la barre en dit. */
async function modifier(p: Parcours): Promise<number> {
  await p.touche('ArrowUp', {}, TEMPO);
  return Number(await p.app.page(`document.querySelector(${s(TEMPO)}).getAttribute('aria-valuenow')`));
}
const recents = (p: Parcours): Promise<string[]> =>
  p.app.page(`window.atelier.fichiers.recents().then((l) => l.map((r) => r.nom))`);

describe('un double-clic qui lance l’app', () => {
  it('sur un .atelier : il s’ouvre là où on l’a laissé, sans passer par le départ', async () => {
    const chemin = poser('Nuit.atelier', projetA('jouer'));
    const p = await partir('double-clic-lance', { interface: 'nouvelle', env: { ATELIER_FICHIER: chemin } });
    await nomme(p, 'Nuit');
    await lieu(p, 'jouer');
    await feuille(p, null);
    expect(await recents(p)).toEqual(['Nuit']);
    await p.lire();
    await p.sonne(BASSE, 20);
    await p.sansReproche();
  });

  it('sur un .sds : Importer, sur lui seul ; Échap mène au départ, la reprise à Composer', async () => {
    const chemin = poser('nuit.sds', readFileSync(FICHIER_DEMO));
    poser('voisin.sds', readFileSync(FICHIER_DEMO));
    const p = await partir('double-clic-lance-sds', { interface: 'nouvelle', env: { ATELIER_FICHIER: chemin } });
    await feuille(p, 'importer');
    await p.attendre('le projet lu', `window.bouton(${s(REPRENDRE.reprendre)}) !== undefined`);
    expect(await p.app.page(`document.querySelectorAll('[data-ligne]').length`)).toBe(1);
    expect(await p.app.page(`document.querySelector('[data-feuille]').innerText`)).toContain('nuit.sds');
    await p.photo('importer');
    await p.touche('Escape', {}, '[data-feuille]');
    await feuille(p, 'depart');
    await donner(p, chemin);
    await feuille(p, 'importer');
    await p.toucher(REPRENDRE.reprendre);
    await feuille(p, null);
    await lieu(p, 'composer');
    await nomme(p, 'Démo');
    await p.sansReproche();
  });
});

describe('l’app déjà ouverte', () => {
  it('au départ : le projet prend sa place', async () => {
    const g = await auDepart('double-clic-depart');
    await donner(g, poser('Midi.atelier', projetA('jouer')));
    await nomme(g, 'Midi');
    await feuille(g, null);
    expect((await g.ou()).lieu).toBe('jouer');
    // Rien n'a changé : un autre s'ouvre sans question, même sous une feuille.
    await g.app.demander({ faire: 'menu', id: 'reglages' });
    await feuille(g, 'reglages');
    await donner(g, poser('Soir.atelier', projetA('composer')));
    await nomme(g, 'Soir');
    await feuille(g, null);
    expect((await g.ou()).lieu).toBe('composer');
    await g.sansReproche();
  });

  it('un projet modifié demande d’abord : annuler, enregistrer, abandonner', async () => {
    const ouvert = poser('Ouvert.atelier', projetA('composer'));
    const autre = poser('Autre.atelier', projetA('jouer'));
    const g = await auDepart('double-clic-modifie');
    await donner(g, ouvert);
    await nomme(g, 'Ouvert');
    const tempo = await modifier(g);

    // Annuler : le projet reste, l'autre n'est ni ouvert ni retenu.
    await g.app.demander({ faire: 'dialogues', chemins: ['annuler'] });
    await donner(g, autre);
    await souffler(g);
    expect(await g.app.page(NOM)).toContain('Ouvert');
    expect(await recents(g)).toEqual(['Ouvert']);

    // Un .sds ne prend la place de rien : aucune question avant la reprise.
    await donner(g, poser('nuit.sds', readFileSync(FICHIER_DEMO)));
    await feuille(g, 'importer');
    expect(await g.app.page(NOM)).toContain('Ouvert');

    await g.app.demander({ faire: 'dialogues', chemins: ['enregistrer'] });
    await donner(g, autre);
    await nomme(g, 'Autre');
    await feuille(g, null);
    expect(valeurDe(lireProjet(readFileSync(ouvert, 'utf8')), auMorceau('morceau.tempo'))).toBeCloseTo(tempo, 5);

    await modifier(g);
    const avant = readFileSync(autre, 'utf8');
    await g.app.demander({ faire: 'dialogues', chemins: ['abandonner'] });
    await donner(g, ouvert);
    await nomme(g, 'Ouvert');
    expect(readFileSync(autre, 'utf8')).toBe(avant);
    await g.sansReproche();
  });

  it('plusieurs à la fois, ou pendant que la page se recharge : le dernier s’ouvre', async () => {
    const [un, deux, trois] = ['Un', 'Deux', 'Trois'].map((n) => poser(`${n}.atelier`, projetA('composer')));
    const g = await auDepart('double-clic-plusieurs');
    await Promise.all([un, deux, trois].map((c) => donner(g, c ?? '')));
    await nomme(g, 'Trois');
    await feuille(g, null);
    await g.app.page('window.ancienne = true');
    await g.app.demander({ faire: 'tuer-la-page' });
    await donner(g, deux ?? '');
    await expect
      .poll(() => g.app.page(`window.ancienne !== true && (${NOM}).includes('Deux')`).catch(() => false), {
        timeout: 60_000,
      })
      .toBe(true);
    await g.app.page(OUTILS);
    expect(await g.app.page(FEUILLE)).toBeNull();
  });

  it('pendant qu’une boîte de dialogue est ouverte : il attend qu’elle se ferme', async () => {
    const choisi = poser('Choisi.atelier', projetA('composer'));
    const g = await auDepart('double-clic-boite');
    await g.app.demander({ faire: 'dialogues', chemins: ['retenir'] });
    await g.touche('o', { metaKey: true });
    await donner(g, poser('Venu.atelier', projetA('composer')));
    await souffler(g);
    expect(await recents(g)).toEqual([]);
    expect(await g.app.page(FEUILLE)).toBe('depart');
    // Celui de la boîte s'ouvre, puis celui qui attendait.
    await g.app.demander({ faire: 'dialogues', chemins: [choisi] });
    await nomme(g, 'Venu');
    expect(await recents(g)).toEqual(['Venu', 'Choisi']);
    await g.sansReproche();
  });

  it('l’ancienne interface obéit aussi', async () => {
    const p = await partir('double-clic-ancienne');
    await donner(p, poser('nuit.sds', readFileSync(FICHIER_DEMO)));
    await p.attendre('Importer', `window.bouton(${s(IMPORTER.importer(1))}) !== undefined`);
    expect(await p.app.page('document.body.innerText')).toContain('nuit.sds');
    await donner(p, poser('Vieux.atelier', projetA('composer')));
    await p.attendre('le projet', `window.bouton(${s(CADRE.barre.projet('Vieux'))}) !== undefined`);
    await p.attendre('la piste', `window.bouton(${s(CADRE.onglets.noms.sonotheque)}) !== undefined`);
    await p.sansReproche();
  });
});

describe('ce qui est refusé', () => {
  it('une autre sorte, un contenu qui n’est pas celui de son nom, un fichier trop gros, abîmé ou parti', async () => {
    const g = await auDepart('double-clic-refus');
    const demo = readFileSync(FICHIER_DEMO);
    const gros = poser('gros.atelier', projetA('composer'));
    truncateSync(gros, 8 * 1024 * 1024 + 1);
    const grosSds = poser('gros.sds', demo);
    truncateSync(grosSds, 1024 * 1024 + 1);
    const F = COQUE.fichiers;
    for (const [chemin, texte] of [
      [poser('notes.txt', projetA('composer')), RECUS.autre],
      ['/etc/hosts', RECUS.autre],
      [poser('deguise.atelier', demo), F.lecture],
      [poser('deguise.sds', projetA('composer')), F.illisible],
      [gros, F.trop_grand],
      [grosSds, F.trop_grand],
      [join(DOSSIER, 'parti.atelier'), F.absent],
      [poser('autre-json.atelier', '{"cle": "à moi"}'), CADRE.projets.format],
    ] as const) {
      await donner(g, chemin);
      await dit(g, texte);
      expect(await g.app.page(FEUILLE), chemin).toBe('depart');
      await refermer(g);
    }
    // Rien de refusé par l'app n'est devenu un chemin à elle.
    for (const c of [gros, join(DOSSIER, 'deguise.atelier'), join(DOSSIER, 'notes.txt')]) {
      expect(await g.app.page(`window.atelier.fichiers.enregistrer(${s(c)}, 'x')`)).toMatchObject({ raison: 'refuse' });
      expect(await g.app.page(`window.atelier.fichiers.rouvrir(${s(c)})`)).toMatchObject({ raison: 'refuse' });
    }
    expect(await g.app.page(`window.atelier.ds.importer(${s(join(DOSSIER, 'deguise.sds'))})`)).toMatchObject({
      raison: 'refuse',
    });
  });

  it('la page ne nomme rien : ce qu’elle ajoute à sa demande ne passe pas', async () => {
    const g = await auDepart('double-clic-page');
    const secret = poser('secret.atelier', projetA('composer'));
    expect(await g.app.page(`window.atelier.fichiers.prendreRecu(${s(secret)})`)).toBeNull();
    expect(await g.app.page(`window.atelier.fichiers.lireRecu(${s(secret)})`)).toMatchObject({ raison: 'refuse' });
  });

  it('sur une carte de la DS, un projet s’ouvre mais ne s’écrit pas', async () => {
    const texte = projetA('composer');
    const g = await auDepart('double-clic-carte');
    const chemin = join(g.carte, 'Carte.atelier');
    writeFileSync(chemin, texte);
    await donner(g, chemin);
    await nomme(g, 'Carte');
    await modifier(g);
    await g.touche('s', { metaKey: true });
    await dit(g, COQUE.fichiers.carte_ds);
    expect(readFileSync(chemin, 'utf8')).toBe(texte);
  });
});
