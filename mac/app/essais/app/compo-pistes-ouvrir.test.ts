// Un projet a de zéro à huit pistes (S101). Devant le vrai moteur : autant que le contrat en permet, moins de cinq,
// aucune batterie, aucune piste. La fenêtre l'ouvre, passe partout, n'écrit que ce qu'on y change et ne perd rien ; et
// ce que le moteur rend des pistes de plus, un fichier chacune.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { coder } from '../../src/gen/protocole';

import {
  appliquer,
  compiler,
  ecrireProjet,
  empreinteDe,
  Historique,
  lireProjet,
  SORTES,
  tranchePour,
  TRANCHES_DE_PISTE,
  type Messages,
  type Operation,
  type Projet,
} from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';
import { sonDUsine } from '../../src/modele/essais/sons';
import { morceau } from '../unitaires/morceau';
import { ouvrirCompo, partoutEnCompo, PORTABLE, type Compo } from './compo';
import { MOTEUR } from './lancer';
import {
  ACCORDS,
  BASSE,
  BATTERIE,
  BUILD,
  ECHO,
  MELODIE,
  projetFait,
  projetNu,
  regle,
  REVERBE,
  toutFermer,
} from './parcours';

afterEach(toutFermer);

const NOTE = 57;
/** Une piste de plus, qui joue à chaque temps, avec un vrai son. */
function unePisteQuiJoue(p: Projet): readonly [Projet, number] {
  const sorte = SORTES.find((x) => tranchePour(p, x) !== null) ?? 'melodie';
  const tranche = tranchePour(p, sorte);
  if (tranche === null) throw new Error('plus de place');
  const [id, actif] =
    sorte === 'batterie' ? (['kits/neon', 'frappe.actif'] as const) : (['basses/reese_pousse', 'pas.actif'] as const);
  const operations: Operation[] = [
    { op: 'ajouter_piste', sorte, son: { id, fichier: sonDUsine(id) } },
    ...[0, 4, 8, 12].flatMap((pas) => [
      regle(tranche, actif, 1, pas),
      ...(sorte === 'melodie' ? [regle(tranche, 'pas.note', NOTE, pas)] : []),
    ]),
  ];
  return [projetFait(p, operations), tranche];
}
function rempli(p: Projet): Projet {
  let q = p;
  while (q.places.length < TRANCHES_DE_PISTE.length) [q] = unePisteQuiJoue(q);
  return q;
}
/** Ce qu'un projet enregistré a de plus que ce qu'on a ouvert : l'état de l'écran, et rien d'autre. */
const sansEcran = (p: Projet): string => ecrireProjet({ ...p, ecran: {} });

/** Partout : avec au moins une piste, chaque grille, tiroir et page ; sans aucune, Compo et Live. */
async function passer(c: Compo, projet: Projet, faire: () => Promise<void>): Promise<void> {
  if (projet.places.length > 0) return partoutEnCompo(c, faire);
  for (const mode of ['live', 'compo'] as const) {
    await c.mode(mode);
    await faire();
  }
}

describe('ouvrir', () => {
  it('ouvre un projet plein à ras bord, passe partout, joue, et le rend tel quel', async () => {
    const depart = projetFait(rempli(morceau()), [
      { op: 'deplacer_piste', tranche: BATTERIE, place: 1 },
      { op: 'teinter_piste', tranche: MELODIE, teinte: 'menthe' },
      { op: 'nommer', cible: { quoi: 'piste', tranche: BASSE }, nom: 'Sub' },
    ]);
    expect(depart.places).toHaveLength(TRANCHES_DE_PISTE.length);
    const c = await ouvrirCompo('pistes-toutes', PORTABLE, { projet: depart });
    await c.lire();
    await passer(c, depart, async () => {
      await c.releves(3);
    });
    await c.photo('apres-le-tour');
    await c.arreter();
    expect(sansEcran((await c.enregistrer('apres')).projet)).toBe(sansEcran(depart));
    await c.sansReproche();
  });

  it('s’ouvre sur la piste que dit le projet, même la dernière', async () => {
    const depart = rempli(morceau());
    const derniere = depart.places.at(-1) ?? 0;
    const c = await ouvrirCompo('pistes-derniere', PORTABLE, { projet: { ...depart, ecran: { piste: derniere } } });
    await c.attendre(
      'la dernière piste choisie',
      `document.querySelector('section[data-zone="pistes"] [data-tranche="${derniere}"] .choisir')?.ariaPressed === 'true'`,
    );
    expect(sansEcran((await c.enregistrer('apres')).projet)).toBe(sansEcran(depart));
    await c.sansReproche();
  });

  it.each([
    ['trois pistes, sans batterie', lireProjet(lireVecteur('projets/v2_trois.atelier'))],
    [
      'la batterie seule',
      projetFait(
        morceau(),
        [0, 1, 2, 3].map((tranche): Operation => ({ op: 'retirer_piste', tranche })),
      ),
    ],
    [
      'aucune piste',
      projetFait(
        morceau(),
        [0, 1, 2, 3, 4].map((tranche): Operation => ({ op: 'retirer_piste', tranche })),
      ),
    ],
  ])('ouvre %s, passe partout, et le rend tel quel', async (nom, depart) => {
    const c = await ouvrirCompo(`pistes-${nom.length}`, PORTABLE, { projet: depart });
    await c.lire();
    await passer(c, depart, async () => {
      await c.releves(1);
    });
    await c.arreter();
    expect(sansEcran((await c.enregistrer('apres')).projet)).toBe(sansEcran(depart));
    await c.sansReproche();
  });
});

describe('avec le vrai moteur', () => {
  it('une piste ajoutée s’entend ; retirée, elle se tait', async () => {
    const [avec, tranche] = unePisteQuiJoue(projetFait(morceau(), [{ op: 'retirer_piste', tranche: MELODIE }]));
    expect(tranche).toBe(MELODIE);
    const g = await ouvrirCompo('pistes-son', PORTABLE, { projet: avec });
    await g.lire();
    await g.sonne(tranche, 10);
    await g.arreter();
    const chemin = join(g.dossier, 'sans.atelier');
    writeFileSync(chemin, ecrireProjet(appliquer(avec, { op: 'retirer_piste', tranche }).projet));
    await g.ouvrir(chemin);
    await g.lire();
    await g.sonne(BASSE, 10);
    await g.tait(tranche, 20);
    await g.sansReproche();
  });
});

describe('ce que le moteur rend des pistes de plus, un fichier chacune', () => {
  const DOSSIER = join(BUILD, `pistes-rendues-${process.pid}`);
  afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

  /** L'empreinte de chaque fichier, par tranche. Deux mesures ; un fichier manque quand la piste se tait. */
  function rendre(nom: string, messages: Messages): Map<number, string> {
    const ou = join(DOSSIER, nom);
    mkdirSync(DOSSIER, { recursive: true });
    const options = ['--rendre', '-', ou, '--messages', '--pistes', '--mesures', '2'];
    const input = Buffer.concat(messages.map((m) => coder(m)));
    expect(spawnSync(MOTEUR, options, { input, encoding: 'utf8' }).stderr).toBe('');
    // « 9 Piste 6.wav » : la tranche, comptée de 1.
    return new Map(
      readdirSync(ou).map((f) => [parseInt(f) - 1, empreinteDe(new Uint8Array(readFileSync(join(ou, f))))]),
    );
  }
  // Peu de chose à calculer : les accords et la basse, d'un sinus.
  const depart = projetNu(
    ...[0, 6, 12].flatMap((pas) => [regle(ACCORDS, 'pas.actif', 1, pas), regle(BASSE, 'pas.actif', 1, pas + 2)]),
  );
  const directes = (m: Map<number, string>): unknown[] => [...m].filter(([t]) => t !== ECHO && t !== REVERBE);

  it('ajoutée, elle sonne sans changer les autres ; dupliquée, sa copie rend le même son', () => {
    // Un son sans hasard : celui de chaque piste est semé d'après sa tranche.
    const tranche = 8;
    const id = 'basses/basse_acide';
    const avec = projetFait(depart, [
      { op: 'ajouter_piste', sorte: 'melodie', son: { id, fichier: sonDUsine(id) } },
      ...[0, 4, 8, 12].flatMap((pas) => [regle(tranche, 'pas.actif', 1, pas), regle(tranche, 'pas.note', NOTE, pas)]),
    ]);
    const [cinq, six] = [rendre('cinq', compiler(depart)), rendre('six', compiler(avec))];
    expect([...cinq.keys()].sort()).toEqual([ACCORDS, BASSE]);
    expect(six.has(tranche)).toBe(true);
    for (const t of depart.places) expect(six.get(t), `${t}`).toBe(cinq.get(t));
    const copiee = rendre('copie', compiler(appliquer(avec, { op: 'dupliquer_piste', tranche }).projet));
    expect(copiee.get(9)).toBe(six.get(tranche));
    expect(rendre('coupee', compiler(projetFait(avec, [regle(tranche, 'tranche.muet', 1)]))).has(tranche)).toBe(false);
  });

  it('ajoutée puis retirée en route, elle ne laisse rien : ni à elle, ni à celle qui prend sa tranche', () => {
    const [neuve] = unePisteQuiJoue(depart);
    const h = new Historique(depart);
    const messages = [...h.tout()];
    const fin = messages.pop();
    if (fin?.type !== 'projet_fin') throw new Error('un projet finit par projet_fin');
    const son = { id: 'basses/basse_acide_pousse', fichier: sonDUsine('basses/basse_acide_pousse') };
    for (const o of [
      { op: 'ajouter_piste', sorte: 'melodie', son },
      regle(8, 'pas.actif', 1, 3),
      regle(8, 'tranche.volume', -20),
      regle(8, 'motif.longueur', 7),
      { op: 'verrouiller', tranche: 8, pas: 3, cible: 'filtre1.coupure', valeur: 300 },
      { op: 'dessiner', tranche: 8, lfo: 'lfo1', points: [[0, 1, 0]] },
      { op: 'retirer_piste', tranche: 8 },
    ] satisfies Operation[])
      messages.push(...h.faire(o));
    expect(ecrireProjet(h.projet)).toBe(ecrireProjet(depart));
    expect(rendre('partie', [...messages, fin])).toEqual(rendre('jamais', compiler(depart)));
    // Une autre arrive à la même tranche : elle sonne comme si la première n'avait jamais été là.
    const avant = messages.length;
    const operations: Operation[] = [
      {
        op: 'ajouter_piste',
        sorte: 'accords',
        son: { id: 'basses/reese_pousse', fichier: sonDUsine('basses/reese_pousse') },
      },
      ...[0, 4, 8, 12].map((pas) => regle(8, 'pas.actif', 1, pas)),
    ];
    for (const o of operations) messages.push(...h.faire(o));
    expect(messages.length).toBeGreaterThan(avant);
    expect(directes(rendre('suivante', [...messages, fin]))).toEqual(directes(rendre('neuve', compiler(neuve))));
  });
});
