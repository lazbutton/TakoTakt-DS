// La fenêtre d'aujourd'hui montre cinq pistes ; un projet en a de zéro à huit (S101). Devant le vrai moteur : autant de
// pistes que le contrat en permet, moins de cinq, aucune batterie, aucune piste. Elle s'ouvre, passe par chaque lieu,
// n'écrit que ce qu'on y change, et ne perd rien de ce qu'elle ne montre pas. Et une piste ajoutée s'entend.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { FENETRE } from '../../src/interface/textes/fenetre';
import {
  appliquer,
  ecrireProjet,
  lireProjet,
  SORTES,
  trancheLibre,
  TRANCHES_DE_PISTE,
  type Operation,
  type Projet,
} from '../../src/modele';
import { lireVecteur } from '../../src/modele/essais/exemples';
import { sonDUsine } from '../../src/modele/essais/sons';
import { morceau, ouvrirLaGrille, partout, type Grille } from './grille';
import { ACCORDS, BASSE, BATTERIE, MELODIE, projetFait, regle, toutFermer } from './parcours';

afterEach(toutFermer);

const NOTE = 57;
/** Une piste de plus, qui joue à chaque temps, avec un vrai son. */
function unePisteQuiJoue(p: Projet): readonly [Projet, number] {
  const sorte = SORTES.find((x) => trancheLibre(p, x) !== null) ?? 'melodie';
  const tranche = trancheLibre(p, sorte);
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

/** Chaque lieu du mode simple et du mode complet, sur cette seule piste : « partout » en choisit que tous n'ont pas. */
async function chaqueLieu(g: Grille, piste: number): Promise<void> {
  for (const mode of ['simple', 'complet'] as const) {
    const complet = mode === 'complet' ? '-complet' : '';
    await g.mode(mode);
    // La progression y est restée choisie.
    await g.lieu('composer', mode === 'complet' ? 'accords' : 'composer');
    await g.choisir(piste);
    await g.attendre(`composer${complet}`, `document.querySelector('.fenetre').dataset.lieu === 'composer${complet}'`);
    await g.toucher(FENETRE.boucle.choisirProgression);
    await g.lieu('jouer', `jouer${complet}`);
  }
  await g.lieu('composer', 'accords');
  await g.choisir(piste);
  await g.lieu('sculpter');
  await g.lieu('mixer');
}

describe('la fenêtre d’aujourd’hui', () => {
  it('ouvre un projet plein à ras bord, passe partout, joue, et le rend tel quel', async () => {
    const depart = projetFait(rempli(morceau()), [
      { op: 'deplacer_piste', tranche: BATTERIE, place: 1 },
      { op: 'teinter_piste', tranche: MELODIE, teinte: 'menthe' },
      { op: 'nommer', cible: { quoi: 'piste', tranche: BASSE }, nom: 'Sub' },
    ]);
    expect(depart.places).toHaveLength(TRANCHES_DE_PISTE.length);
    const g = await ouvrirLaGrille('pistes-toutes', { projet: depart });
    await g.lire();
    await partout(g, async () => {
      await g.releves(3);
    });
    await g.photo('mixer');
    await g.arreter();
    const { projet } = await g.enregistrer('apres');
    expect(sansEcran(projet)).toBe(sansEcran(depart));
    // Un réglage d'une des cinq : les autres pistes n'en savent rien, et il s'annule.
    await g.mode('simple');
    await g.lieu('composer');
    await g.choisir(ACCORDS);
    await g.regler('macro.valeur', 'ArrowRight');
    const regle2 = (await g.enregistrer('regle')).projet;
    expect(regle2.pistes[ACCORDS]).not.toEqual(depart.pistes[ACCORDS]);
    for (const t of depart.places.filter((x) => x !== ACCORDS))
      expect(regle2.pistes[t], `${t}`).toEqual(depart.pistes[t]);
    await g.annuler();
    expect(sansEcran((await g.enregistrer('annule')).projet)).toBe(sansEcran(depart));
    await g.sansReproche();
  });

  it('s’ouvre sur la piste que dit le projet, même une qu’elle ne montre pas', async () => {
    const depart = rempli(morceau());
    const derniere = Math.max(...depart.places);
    const g = await ouvrirLaGrille('pistes-derniere', { projet: { ...depart, ecran: { piste: derniere } } });
    await g.photo('arrivee');
    await g.mode('complet');
    for (const lieu of ['composer', 'sculpter', 'mixer', 'jouer'] as const) {
      await g.lieu(lieu, lieu === 'composer' || lieu === 'jouer' ? `${lieu}-complet` : lieu);
      await g.photo(lieu);
    }
    await g.lieu('composer', 'composer-complet');
    await g.mode('simple');
    await g.sansReproche();
    await chaqueLieu(g, BASSE);
    expect(sansEcran((await g.enregistrer('apres')).projet)).toBe(sansEcran(depart));
    await g.sansReproche();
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
  ])('ouvre %s, passe par chaque lieu, et le rend tel quel', async (nom, depart) => {
    const g = await ouvrirLaGrille(`pistes-${nom.length}`, { projet: depart });
    await g.lire();
    await chaqueLieu(g, depart.places[0] ?? BATTERIE);
    await g.releves(3);
    await g.photo('mixer');
    await g.arreter();
    expect(sansEcran((await g.enregistrer('apres')).projet)).toBe(sansEcran(depart));
    await g.sansReproche();
  });
});

describe('avec le vrai moteur', () => {
  it('une piste ajoutée s’entend ; retirée, elle se tait', async () => {
    const [avec, tranche] = unePisteQuiJoue(projetFait(morceau(), [{ op: 'retirer_piste', tranche: MELODIE }]));
    expect(tranche).toBe(MELODIE);
    const g = await ouvrirLaGrille('pistes-son', { projet: avec });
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
