// Les raccords (S118) avec le vrai moteur : ce que les fiches de Compo ont laissé hors de leur dossier.
import { execFile } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterEach, describe, expect, it } from 'vitest';

import { fichiersDesPistes } from '../../src/interface/feuilles/exporter/plan';
import { CADRE } from '../../src/interface/textes/cadre';
import { EXPORTER } from '../../src/interface/textes/exporter';
import type { Projet } from '../../src/modele';
import { huitPistesCourtes } from '../unitaires/compo-raccords-morceau';
import { ouvrirCompo } from './compo';
import { MOTEUR } from './lancer';
import { enTrames, s, toutFermer } from './parcours';

const lancer = promisify(execFile);
const FEUILLE = '[role=dialog]';

/** Le rendu du moteur sans l'app : ses fichiers portent les noms qu'il leur donne, d'après la tranche. */
async function rendre(p: Projet, ou: string, ...options: string[]): Promise<void> {
  const fils = lancer(MOTEUR, ['--rendre', '-', ou, '--messages', ...options], { maxBuffer: 1 << 24 });
  fils.child.stdin?.end(enTrames(p));
  await fils;
}

describe('l’export piste par piste, à huit pistes', () => {
  afterEach(toutFermer);

  it('écrit les fichiers que la feuille annonce, sous les noms du projet, et les mêmes octets que le moteur', async () => {
    const p = huitPistesCourtes();
    const c = await ouvrirCompo('raccords-export', undefined, { projet: p });
    await c.app.demander({ faire: 'menu', id: 'exporter' });
    await c.attendre('la feuille', `document.querySelector('${FEUILLE} [data-chemin]')?.innerText`);
    await c.app.page(`document.querySelector('[data-choix=pistes]').click()`);
    const dans = (texte: string): Promise<unknown> =>
      c.app.page(
        `[...document.querySelectorAll('${FEUILLE} button')].find((b) => b.innerText.trim() === ${s(texte)}).click()`,
      );
    await dans('WAV 32 bits');
    await dans('44.1 kHz');
    const annonces = fichiersDesPistes(p);
    expect(annonces).toHaveLength(10);
    expect(await c.app.page<string>(`document.querySelector('${FEUILLE}').innerText`)).toContain('10 × ');

    const dossier = join(c.dossier, 'pistes');
    mkdirSync(dossier);
    await c.app.demander({ faire: 'dialogues', chemins: [dossier] });
    await dans(EXPORTER.changer);
    await c.attendre('le dossier choisi', `document.querySelector('[data-chemin]').title === ${s(dossier)}`);
    await dans(EXPORTER.exporter);
    await c.attendre(
      'l’export annoncé',
      `document.body.innerText.includes(${s(CADRE.annonces.pistesExportees('pistes'))})`,
      1_200_000,
    );

    // Exactement ce qui est annoncé : ni le dossier de travail du moteur, ni un nom qu'il aurait donné.
    expect(readdirSync(dossier).sort()).toEqual(annonces.map((f) => `${f}.wav`).sort());
    const reference = join(c.dossier, 'reference');
    rmSync(reference, { recursive: true, force: true });
    await rendre(p, reference, '--deroule', '--pistes', '--format', '32', '--frequence', '44100');
    const octets = (ou: string): Buffer[] =>
      readdirSync(ou)
        .map((f) => readFileSync(join(ou, f)))
        .sort(Buffer.compare);
    expect(octets(dossier)).toEqual(octets(reference));
    // Et chacun est celui de sa piste : la septième place est la tranche 9, que le moteur nomme « 10 Piste 7 ».
    const lu = (ou: string, f: string): Buffer => readFileSync(join(ou, `${f}.wav`));
    for (const [annonce, duMoteur] of [
      ['1 Accords', '1 Accords'],
      ['6 Acide', '9 Piste 6'],
      ['7 Nappe air haute', '10 Piste 7'],
      ['8 Accords', '11 Piste 8'],
      ['9 Écho', '6 Écho'],
      ['10 Réverbe', '7 Réverbe'],
    ] as const) {
      expect(lu(dossier, annonce).equals(lu(reference, duMoteur)), annonce).toBe(true);
    }
    await c.sansReproche();
  }, 1_200_000);
});
