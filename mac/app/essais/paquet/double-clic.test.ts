// Ce qu'une app publiée fait d'un fichier qu'on lui donne (S48). La forme gardée d'abord, celle à publier qui finit au
// moment de créer sa fenêtre : elle s'en charge avant d'être prête, et n'en lit rien tant qu'aucune page ne le demande.
// Puis les parcours d'essais/app/double-clic.test.ts, tels quels, sur la forme d'essai : son archive, ses programmes.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ecrireProjet, projetNeuf } from '../../src/modele';
import { lancerGardee } from '../app/gardee';
import { BUILD } from '../app/parcours';
import { GARDEE, PROGRAMME } from './formes';
import '../app/double-clic.test';

const DOSSIER = join(BUILD, `double-clic-paquet-${process.pid}`);
const TRAVAIL = join(DOSSIER, 'travail');
const programme = join(GARDEE, PROGRAMME);
const chemin = join(DOSSIER, 'Donné.atelier');

beforeAll(() => {
  rmSync(DOSSIER, { recursive: true, force: true });
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(chemin, ecrireProjet(projetNeuf('Donné')));
});
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

describe('une app publiée, à qui macOS donne un fichier', () => {
  it('s’en charge avant d’être prête, et le garde sans le lire', () => {
    for (const c of [chemin, join(DOSSIER, 'nuit.sds'), '/etc/hosts']) {
      const r = lancerGardee(programme, TRAVAIL, [], { GARDE_FICHIER: c });
      expect(r, c).toMatchObject({ ecoute: false, fichiers: [{ chemin: c, pris: true, prete: false }] });
      expect(existsSync(join(TRAVAIL, 'donnees', 'recents.json'))).toBe(false);
    }
  });

  it('n’en prend ni de son environnement, ni de sa ligne de commande', () => {
    for (const r of [
      lancerGardee(programme, TRAVAIL, [], { ATELIER_FICHIER: chemin }),
      lancerGardee(programme, TRAVAIL, [chemin]),
    ]) {
      expect(r).toMatchObject({ ecoute: false });
      expect(r).not.toHaveProperty('fichiers');
    }
  });

  it('les parcours qui suivent sont ceux du paquet d’essai', () => {
    expect(process.env['ATELIER_PAQUET']).toContain('paquet/essai/');
  });
});
