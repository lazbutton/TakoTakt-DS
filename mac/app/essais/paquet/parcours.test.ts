// Le paquet d'essai mené comme l'app construite (ATELIER_PAQUET, voir essais/app/lancer.ts) : fenêtre cachée, moteur
// sans carte son. Le parcours entier de essais/app/compo-parcours-entier.test.ts
// (la carte, la démo reprise, enregistrer, rouvrir par les récents, exporter), puis ce que le paquet seul peut perdre :
// ses deux programmes et les sons.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { COMPO_PISTES } from '../../src/interface/textes/compo-pistes';
import { DEPART, REPRENDRE } from '../../src/interface/textes/depart';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import { lireIndex } from '../../src/modele';
import type { ResultatEssai } from '../../src/principal/essai';
import { auDepartDeCompo, type Compo } from '../app/compo';
import { BASSE, BUILD, FICHIER_DEMO, importer, partir, PISTES, s, toutFermer, type Parcours } from '../app/parcours';
// Le parcours entier, tel quel, sur l'app empaquetée.
import '../app/compo-parcours-entier.test';

const PAQUET = process.env['ATELIER_PAQUET'] ?? '';
const INDEX = lireIndex(readFileSync(join(import.meta.dirname, '../../../sons/index.json'), 'utf8'));
/** Les écrans de la DS de la démo, demandés par la page : dessinés par atelier-apercu. */
const APERCU_DEMO = `window.atelier.ds.apercu(Uint8Array.from(atob(${s(readFileSync(FICHIER_DEMO).toString('base64'))}), (c) => c.charCodeAt(0)))`;

afterEach(toutFermer);

/** Le chemin du programme d'un processus. */
const commande = (pid: number): string =>
  execFileSync('/bin/ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' });

async function moteurDe(p: Parcours): Promise<string> {
  const etat = (await p.app.demander({ faire: 'etat' })) as ResultatEssai;
  return commande(etat.moteur.pid ?? 0);
}

/** Les sons de la Basse : elle, puis le nom de son son, en tête de la grille. */
async function lesSonsDeLaBasse(c: Compo): Promise<void> {
  await c.toucher(COMPO_PISTES.choisir(PISTES[BASSE]));
  await c.cliquer('section[data-zone="grille"] .tete .son');
  await c.feuille('sons');
}

describe('le paquet d’essai, lancé', () => {
  it('s’ouvre au départ : de la carte à Compo, et ses sons', async () => {
    const c = await auDepartDeCompo('paquet-depart');
    expect(PAQUET).toContain('paquet/essai/');
    await c.toucher(DEPART.reprendre.titre);
    await c.toucher(REPRENDRE.reprendre);
    await c.feuille(null);
    expect(await c.ou()).toMatchObject({ mode: 'compo', tiroir: null });
    await lesSonsDeLaBasse(c);
    await c.attendre('les sons', `document.querySelectorAll('[data-feuille] [data-son]').length > 5`);
    await c.touche('Escape', {}, '[data-feuille]');
    await c.feuille(null);
    await c.lire();
    await c.sonne(BASSE, 20);
    await c.arreter();
    await c.sansReproche();
  });

  it('a ses deux programmes à lui : les écrans de la DS se dessinent, un son de la feuille des sons se charge', async () => {
    expect(PAQUET).toContain('paquet/essai/');
    const p = await auDepartDeCompo('paquet-sons');
    expect(await moteurDe(p)).toContain(join(PAQUET, 'Contents/Resources/moteur/atelier-moteur'));
    expect(await p.app.page(APERCU_DEMO)).toMatchObject({ ok: true });
    await importer(p);
    await lesSonsDeLaBasse(p);
    // Les sons d'usine sont dans l'interface construite : « All sounds » les compte tous, versions poussées comprises.
    expect(INDEX).toHaveLength(265);
    await p.attendre(
      'tous les sons',
      `document.querySelector('[data-feuille="sons"] [data-rayon="tous"] .compte')?.textContent === '265'`,
    );
    await p.lire();
    await p.sonne(BASSE, 20);
    await p.app.page(
      `(() => { const c = document.querySelector('[data-feuille] input'); c.value = 'Reese'; c.dispatchEvent(new Event('input', { bubbles: true })); })()`,
    );
    const son = `[...document.querySelectorAll('[data-feuille] [data-son]')].find((b) => window.nom(b).startsWith('Reese'))`;
    await p.attendre('Reese', `${son} !== undefined`);
    await p.app.page(`${son}.click()`);
    await p.app.page(
      `[...document.querySelectorAll('[data-feuille] button')].findLast((b) => b.innerText.trim() === ${s(SONS_FEUILLE.choisir)}).click()`,
    );
    await p.attendre('chargé', `document.querySelector('[data-feuille]') === null`);
    await p.oublier();
    await p.sonne(BASSE, 20);
    await p.sansReproche();
  });

  it('sans atelier-apercu, l’app le dit et le reste marche', async () => {
    const sans = join(BUILD, `paquet-copie-${process.pid}`, 'TakoTakt Atelier.app');
    rmSync(join(sans, '..'), { recursive: true, force: true });
    mkdirSync(join(sans, '..'), { recursive: true });
    execFileSync('/bin/cp', ['-Rc', PAQUET, sans]);
    rmSync(join(sans, 'Contents/Resources/moteur/atelier-apercu'));
    execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', sans], { stdio: 'ignore' });
    process.env['ATELIER_PAQUET'] = sans;
    try {
      const p = await partir('paquet-sans-apercu');
      expect(await p.app.page(APERCU_DEMO)).toMatchObject({ ok: false });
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
