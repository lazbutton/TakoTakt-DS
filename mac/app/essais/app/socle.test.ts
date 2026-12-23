// L'app entière, fenêtre cachée : elle lance le moteur, affiche sa version, et ne laisse aucun
// moteur derrière elle, qu'elle se ferme ou qu'elle plante.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import { beforeAll, describe, expect, it } from 'vitest';

import { REGLAGES } from '../../src/gen/registre';
import { CADRE } from '../../src/interface/textes/cadre';
import { DEPART } from '../../src/interface/textes/depart';
import { TEXTES } from '../../src/interface/textes/textes';
import { APP, attendreLaFin, lancerApp, montrerLInterface, MOTEUR, vivant } from './lancer';

const pixel = (p: PNG, x: number, y: number): string =>
  '#' +
  [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 3)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');

beforeAll(() => {
  expect(existsSync(MOTEUR), `${MOTEUR} : make -C mac moteur`).toBe(true);
  expect(existsSync(APP), `${APP} : npm run construire`).toBe(true);
});

describe('le socle', () => {
  it('ouvre sa fenêtre cachée, affiche la version du moteur, et l’arrête en se fermant', async () => {
    const version = execFileSync(MOTEUR, ['--version'], { encoding: 'utf8' }).trim();
    const app = lancerApp('socle');
    const r = await app.resultat();
    expect(r.moteur.etat).toBe('pret');
    expect(r.moteur.version).toBe(version);
    expect(r.moteur.reglages).toBe(REGLAGES.length);
    expect(r.texte).toContain(DEPART.titre);
    // Il va bien : rien ne s'annonce.
    expect(r.texte).not.toContain(TEXTES.moteur.attente);
    expect(r.fenetreVisible).toBe(false);
    expect([r.largeur, r.hauteur]).toEqual([1440, 900]);
    expect(await app.fin).toBe(0);
    // Le moteur ne survit pas à l'app.
    expect(r.moteur.pid).not.toBeNull();
    expect(await attendreLaFin(r.moteur.pid ?? 0)).toBe(true);
    expect(existsSync(r.moteur.prise ?? '')).toBe(false);
    // La capture : à une image par pixel, aux teintes des maquettes.
    const p = PNG.sync.read(readFileSync(app.capture));
    expect([p.width, p.height]).toEqual([1440, 900]);
    expect(pixel(p, 720, 4)).toBe('#050509'); // nuit : la barre du haut
    expect(pixel(p, 720, 51)).toBe('#2b2b38'); // filet : sous la barre
    expect(pixel(p, 4, 880)).toBe('#0a0a11'); // le fond du départ, qui prend toute la fenêtre
  });

  it('l’ancienne interface, rendue par le menu : ses teintes, et la version du moteur sous la charge', async () => {
    const version = execFileSync(MOTEUR, ['--version'], { encoding: 'utf8' }).trim();
    const app = lancerApp('version', { ATELIER_RESTE: '1' });
    await app.resultat();
    await montrerLInterface(app, 'ancienne');
    expect(await app.page('document.body.innerText')).toContain(CADRE.sansTitre);
    const capture = join(app.dossier, 'ancienne.png');
    await app.demander({ faire: 'capture', chemin: capture });
    const p = PNG.sync.read(readFileSync(capture));
    // La marge entre les pistes et l'écran de la page : à la teinte de la fenêtre, quel que soit cet écran.
    expect(pixel(p, 223, 300)).toBe('#12121a'); // facade : la fenêtre
    expect(pixel(p, 720, 4)).toBe('#050509'); // nuit : la barre du haut
    expect(pixel(p, 720, 51)).toBe('#2b2b38'); // filet : sous la barre
    expect(pixel(p, 160, 200)).toBe('#1a1a24'); // panneau : une carte de piste
    expect(pixel(p, 1330, 26)).toBe('#f773ad'); // rose : Exporter
    const titres = await app.page<string>(`[...document.querySelectorAll('[title]')].map((e) => e.title).join('\\n')`);
    app.processus.kill('SIGTERM');
    expect(titres).toContain(TEXTES.moteur.pret(version));
    expect(titres).toContain(TEXTES.moteur.reglages(REGLAGES.length));
    expect(await app.fin).toBe(0);
  });

  it('ne laisse aucun moteur quand elle plante', async () => {
    const app = lancerApp('plante', { ATELIER_RESTE: '1' });
    const r = await app.resultat();
    expect(r.moteur.etat).toBe('pret');
    const pid = r.moteur.pid ?? 0;
    expect(vivant(pid)).toBe(true);
    // L'app tuée net, sans rien pouvoir faire : le système ferme l'entrée du moteur, qui s'arrête.
    expect(existsSync(r.moteur.prise ?? '')).toBe(true);
    app.processus.kill('SIGKILL');
    await app.fin;
    expect(await attendreLaFin(pid)).toBe(true);
    // Le moteur a retiré sa prise et son dossier : rien ne reste dans le dossier temporaire.
    expect(existsSync(r.moteur.prise ?? '')).toBe(false);
  });

  it('dit que le moteur ne répond pas quand il manque', async () => {
    const app = lancerApp('sans-moteur', { ATELIER_MOTEUR: '/nulle/part/atelier-moteur' });
    const r = await app.resultat();
    expect(r.moteur.etat).toBe('absent');
    expect(r.texte).toContain(TEXTES.moteur.absent);
    expect(await app.fin).toBe(0);
  });
});
