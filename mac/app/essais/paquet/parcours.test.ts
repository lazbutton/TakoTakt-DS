// Le paquet d'essai mené comme l'app construite (ATELIER_PAQUET, voir essais/app/lancer.ts) : fenêtre cachée, moteur
// sans carte son. Le parcours entier de essais/app/parcours-projet.test.ts (la carte, la démo jouée, enregistrer,
// rouvrir par les récents, exporter), puis ce que le paquet seul peut perdre : ses deux programmes et les sons.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { APERCU } from '../../src/interface/textes/apercu';
import { CADRE } from '../../src/interface/textes/cadre';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import { lireIndex } from '../../src/modele';
import type { ResultatEssai } from '../../src/principal/essai';
import { auDepart } from '../app/grille';
import { montrerLInterface } from '../app/lancer';
import { BASSE, BUILD, importer, partir, s, toutFermer, type Parcours } from '../app/parcours';
// Les deux parcours entiers, tels quels, sur l'app empaquetée : l'ancienne interface, et la nouvelle (S82).
import '../app/parcours-projet.test';
import '../app/grille-parcours-entier.test';

const PAQUET = process.env['ATELIER_PAQUET'] ?? '';
const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
const console_ = `[...document.querySelectorAll('.console img')]`;

afterEach(toutFermer);

/** Le chemin du programme d'un processus. */
const commande = (pid: number): string =>
  execFileSync('/bin/ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' });

async function moteurDe(p: Parcours): Promise<string> {
  const etat = (await p.app.demander({ faire: 'etat' })) as ResultatEssai;
  return commande(etat.moteur.pid ?? 0);
}

describe('le paquet d’essai, lancé', () => {
  it('s’ouvre sur la nouvelle interface, au départ : de la carte à Composer, ses sons, et le menu rend l’ancienne', async () => {
    const g = await auDepart('paquet-nouvelle');
    expect(PAQUET).toContain('paquet/essai/');
    // Personne n'a rien choisi : c'est bien celle du départ.
    expect(await g.app.page(`localStorage.getItem('interface')`)).toBeNull();
    await g.toucher(DEPART.reprendre.titre);
    await g.toucher(REPRENDRE.reprendre);
    await g.attendre('Composer', `document.querySelector('.fenetre').dataset.lieu === 'composer'`);
    await g.choisir(BASSE);
    await g.toucher(FENETRE.dock.changer);
    await g.attendre('les sons', `document.querySelectorAll('[data-feuille] [data-son]').length > 5`);
    await g.touche('Escape', {}, '[data-feuille]');
    await g.lire();
    await g.sonne(BASSE, 20);
    await g.arreter();
    await montrerLInterface(g.app, 'ancienne');
    await g.piste(BASSE);
    await g.sansReproche();
  });

  it('a ses deux programmes à lui : Importer montre les écrans de la DS, un son de la sonothèque se charge', async () => {
    expect(PAQUET).toContain('paquet/essai/');
    const p = await partir('paquet-sons');
    expect(await moteurDe(p)).toContain(join(PAQUET, 'Contents/Resources/moteur/atelier-moteur'));
    await p.toucher(CADRE.pistes.importer);
    await p.attendre(
      'les deux écrans de la DS',
      `${console_}.length === 2 && ${console_}.every((i) => i.naturalWidth > 0)`,
    );
    await importer(p);
    await p.piste(BASSE);
    await p.onglet('sonotheque');
    // Les sons d'usine sont dans l'interface construite : tous sont listés (une version poussée n'a pas sa ligne, et
    // un kit n'est que pour la batterie).
    const listes = INDEX.filter((x) => x.pousseDe === '' && x.famille !== 'kits').length;
    await p.attendre(
      'tous les sons',
      `parseFloat(document.querySelector('[role=rowgroup]').style.height) === ${listes * 34}`,
    );
    expect(INDEX).toHaveLength(265);
    await p.lire();
    await p.sonne(BASSE, 20);
    const champ = `document.querySelector('input[aria-label=${s(T.liste.chercher)}]')`;
    await p.app.page(
      `(() => { const c = ${champ}; c.value = 'Reese'; c.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
    const ligne = `document.querySelector('[role=row][aria-label="Reese"]')`;
    await p.attendre('Reese', `${ligne} !== null`);
    await p.app.page(`${ligne}.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))`);
    await p.attendre('chargé', `document.body.innerText.includes(${s(T.annonces.fader('Basse'))})`);
    await p.oublier();
    await p.sonne(BASSE, 20);
    await p.sansReproche();
  });

  it('sans atelier-apercu, Importer le dit et le reste marche', async () => {
    const sans = join(BUILD, `paquet-copie-${process.pid}`, 'TakoTakt Atelier.app');
    rmSync(join(sans, '..'), { recursive: true, force: true });
    mkdirSync(join(sans, '..'), { recursive: true });
    execFileSync('/bin/cp', ['-Rc', PAQUET, sans]);
    rmSync(join(sans, 'Contents/Resources/moteur/atelier-apercu'));
    execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', sans], { stdio: 'ignore' });
    process.env['ATELIER_PAQUET'] = sans;
    try {
      const p = await partir('paquet-sans-apercu');
      await p.toucher(CADRE.pistes.importer);
      await p.attendre(
        '« Pas d’aperçu »',
        `document.querySelector('.console').innerText.includes(${s(APERCU.manque)})`,
      );
      await importer(p);
      await p.lire();
      await p.sonne(BASSE, 20);
      await p.sansReproche();
    } finally {
      await toutFermer();
      process.env['ATELIER_PAQUET'] = PAQUET;
      rmSync(join(sans, '..'), { recursive: true, force: true });
    }
  });

  it('se lance avec un environnement vidé et un dossier personnel neuf', async () => {
    const maison = join(BUILD, `paquet-maison-${process.pid}`);
    rmSync(maison, { recursive: true, force: true });
    mkdirSync(maison, { recursive: true });
    const resultat = join(maison, 'resultat.json');
    // L'option : si ce paquet ne se savait plus d'essai, il la refuserait au lieu d'ouvrir une vraie fenêtre.
    const processus = spawn(join(PAQUET, 'Contents/MacOS/TakoTakt Atelier'), ['--force-device-scale-factor=1'], {
      env: {
        HOME: maison,
        TMPDIR: tmpdir(),
        PATH: '/usr/bin:/bin',
        ATELIER_ESSAI: '1',
        ATELIER_DONNEES: join(maison, 'donnees'),
        ATELIER_RESULTAT: resultat,
      },
      stdio: 'ignore',
    });
    const code = await new Promise<number | null>((ok) => processus.once('exit', ok));
    expect(code).toBe(0);
    expect(existsSync(resultat)).toBe(true);
    const vu = JSON.parse(readFileSync(resultat, 'utf8')) as ResultatEssai;
    expect(vu.moteur.etat).toBe('pret');
    expect(vu.fenetreVisible).toBe(false);
    rmSync(maison, { recursive: true, force: true });
  });
});
