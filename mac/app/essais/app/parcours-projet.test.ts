// Le parcours entier avec le vrai moteur (S42) : la démo importée de la carte, un geste sur chaque écran, la
// lecture, l'enregistrement, l'app fermée puis rouverte sur le même projet, l'export. Ce qui est dans le fichier
// est ce qu'on a fait, ce que joue le moteur, et ce que dit le WAV.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { EFFETS } from '../../src/interface/textes/effets';
import { MIXAGE } from '../../src/interface/textes/mixage';
import { PAS } from '../../src/interface/textes/pas';
import { lireProjet, valeurDe, type Projet } from '../../src/modele';
import { MOTEUR } from './lancer';
import {
  ACCORDS,
  ARPEGE,
  BASSE,
  BATTERIE,
  enTrames,
  GENERAL,
  importer,
  MELODIE,
  partir,
  s,
  toutFermer,
  type Parcours,
} from './parcours';

afterEach(toutFermer);

/** Le WAV que le moteur rend du projet de ce fichier, sans l'app. */
function rendu(p: Parcours, projet: Projet): Buffer {
  const ou = join(p.dossier, 'reference.wav');
  const r = spawnSync(MOTEUR, ['--rendre', '-', ou, '--messages'], { input: enTrames(projet), encoding: 'utf8' });
  expect(r.stderr).toBe('');
  expect(r.status).toBe(0);
  return readFileSync(ou);
}

describe('un projet, de la carte au WAV', () => {
  it('importer, régler sur chaque écran, jouer, enregistrer, rouvrir dans une autre app, exporter', async () => {
    const p = await partir('entier');
    const { app } = p;
    const donnees = join(app.dossier, 'donnees');
    await importer(p);

    // Son : la Basse passe à l'Atelier, et son filtre se ferme un peu.
    await p.piste(BASSE);
    await p.toucher(CADRE.onglets.cotes[1]);
    const coupure = await p.regler('filtre1.coupure', 'PageDown', 'ArrowDown');

    // Effets : une Saturation, puis un Écho qu'on fait passer devant.
    await p.onglet('effets');
    await p.toucher(EFFETS.poser('Saturation'));
    await p.toucher(EFFETS.poser('Écho'));
    await p.touche('ArrowLeft', {}, `[aria-label="${EFFETS.poignee('Écho')}"]`);
    await p.attendre('l’Écho devant', `document.querySelector('[data-emplacement="0"] [data-sorte="echo"]') !== null`);

    // Modulation : le LFO 1 mène la résonance.
    await p.onglet('modulation');
    await p.attendre('la grille', `document.querySelector('[data-pad="lfo1 filtre1.reso"]') !== null`);
    await app.page(`document.querySelector('[data-pad="lfo1 filtre1.reso"]').click()`);

    // Pas : sur la Mélodie, du côté Atelier, un pas de plus et un verrou.
    await p.piste(MELODIE);
    await p.toucher(CADRE.onglets.cotes[1]);
    await p.onglet('pas');
    const rouleau = `[aria-label="${PAS.rouleau('Mélodie')}"]`;
    for (let i = 0; i < 5; i++) await p.touche('ArrowRight', {}, rouleau);
    await p.touche('Enter', {}, rouleau);
    await p.toucher(PAS.verrouiller);
    await p.toucher('Filtre 1, Coupure');
    await p.attendre('le verrou', `document.querySelector('.verrou [data-reglage="filtre1.coupure"]') !== null`);
    await p.touche('PageDown', {}, '.verrou [data-reglage="filtre1.coupure"] [tabindex]');

    // Batterie : un autre modèle au Kick.
    await p.piste(BATTERIE);
    await p.onglet('son');
    await p.attendre('les modèles', `document.querySelectorAll('.modeles [role=radio]').length > 4`);
    await app.page(`document.querySelectorAll('.modeles [role=radio]')[5].click()`);

    // Mixage : l'Arpège se tait, le plafond du général descend.
    await p.mixage();
    await p.toucher(MIXAGE.tranche.couper('Arpège'));
    const plafond = await p.regler('general.plafond', 'ArrowDown');
    await p.photo('mixage');

    // Jouer : tout s'entend, sauf ce qu'on a coupé.
    await p.lire();
    for (const t of [ACCORDS, BASSE, MELODIE, BATTERIE, GENERAL]) await p.sonne(t, 30);
    await p.tait(ARPEGE, 30);
    await p.arreter();
    await p.photo('fini');

    // Ce qui est écrit est ce qu'on a fait.
    const { chemin, projet, texte } = await p.enregistrer('Entier');
    const v = (tranche: number, id: Parameters<typeof valeurDe>[1]['id'], rang = 0): number =>
      valeurDe(projet, { tranche, rang, id });
    expect([0, 1, 2, 3, 4].map((t) => v(t, 'piste.cote'))).toEqual([0, 1, 0, 1, 0]);
    expect(v(BASSE, 'filtre1.coupure')).toBeCloseTo(coupure, 3);
    expect(projet.pistes[BASSE]?.effets.slice(0, 3).map((e) => e?.sorte ?? null)).toEqual(['echo', 'saturation', null]);
    expect(projet.pistes[BASSE]?.son.fils.some((f) => f?.source === 'lfo1' && f.cible === 'filtre1.reso')).toBe(true);
    expect(v(MELODIE, 'pas.actif', 5)).toBe(1);
    expect(Object.keys(projet.pistes[MELODIE]?.pas[5]?.verrous ?? {})).toEqual(['filtre1.coupure']);
    expect(v(BATTERIE, 'fut.modele')).not.toBe(0);
    expect(v(ARPEGE, 'tranche.muet')).toBe(1);
    expect(v(GENERAL, 'general.plafond')).toBeCloseTo(plafond, 3);
    await p.sansReproche();

    // Enregistré, l'app se ferme sans rien demander.
    void app.demander({ faire: 'quitter' }).catch(() => undefined);
    expect(await app.fin).toBe(0);

    // Une autre app, les mêmes données : le projet est dans les récents ; rouvert puis réécrit, les mêmes octets.
    const q = await partir('entier-rouvert', { env: { ATELIER_DONNEES: donnees } });
    await q.toucher(CADRE.barre.projet(CADRE.sansTitre));
    await q.toucher('Entier');
    await q.attendre('le projet rouvert', `window.bouton(${s(CADRE.barre.projet('Entier'))}) !== undefined`);
    await q.photo('rouvert');
    const encore = await q.enregistrer('Entier bis');
    expect(encore.texte).toBe(texte);
    await q.lire();
    for (const t of [ACCORDS, BASSE, MELODIE, BATTERIE, GENERAL]) await q.sonne(t, 30);
    await q.tait(ARPEGE, 30);
    await q.arreter();

    // Le WAV de l'app est celui du fichier, octet pour octet.
    const wav = join(q.dossier, 'Entier.wav');
    await q.app.demander({ faire: 'dialogues', chemins: [wav] });
    await q.toucher(CADRE.barre.exporter);
    await q.attendre('l’export', `document.body.innerText.includes(${s(CADRE.annonces.exporte('Entier.wav'))})`);
    const [a, b] = [readFileSync(wav), rendu(q, lireProjet(readFileSync(chemin, 'utf8')))];
    expect(a.length).toBeGreaterThan(1_000_000);
    expect(a.equals(b)).toBe(true);

    // Et ses pistes, une à une : celles qui s'entendent, et l'écho.
    const pistes = join(q.dossier, 'pistes');
    await q.app.demander({ faire: 'dialogues', chemins: [pistes] });
    await q.mixage();
    await q.toucher(MIXAGE.exporter);
    await q.attendre('les pistes', `document.body.innerText.includes(${s(CADRE.annonces.pistesExportees('pistes'))})`);
    expect(existsSync(pistes)).toBe(true);
    const noms = readdirSync(pistes).sort();
    expect(noms.map((n) => n.replace(/\.wav$/, ''))).toEqual([
      '1 Accords',
      '2 Basse',
      '4 Mélodie',
      '5 Batterie',
      '6 Écho',
    ]);
    for (const n of noms) expect(statSync(join(pistes, n)).size, n).toBeGreaterThan(1_000_000);
    await q.sansReproche();
  });
});
