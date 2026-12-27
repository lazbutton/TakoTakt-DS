// L'app ne se ferme pas sur un projet non enregistré sans demander ; un fichier n'en remplace pas un autre.
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Reponse } from '../../src/pont/api';
import { DocumentOuvert } from '../../src/principal/document';
import { cheminLibre } from '../../src/principal/fichiers';
import { dossierDEssai } from './dossier';

const MODIFIE = { nom: 'Démo', chemin: null, modifie: true };

function monter(): {
  d: DocumentOuvert;
  questions: string[];
  repondre: (r: Reponse) => void;
  enregistrements: () => number;
} {
  const questions: string[] = [];
  let attente: (r: Reponse) => void = () => undefined;
  let n = 0;
  const d = new DocumentOuvert({
    fenetre: () => null,
    demander: (nom) => {
      questions.push(nom);
      return new Promise((ok) => (attente = ok));
    },
    faireEnregistrer: () => n++,
  });
  return { d, questions, repondre: (r) => attente(r), enregistrements: () => n };
}

describe('fermer', () => {
  it('rien à perdre : aucune question', async () => {
    const { d, questions } = monter();
    expect(await d.demanderAFermer()).toBe(true);
    d.dire({ ...MODIFIE, modifie: false });
    expect(d.peutFermer).toBe(true);
    expect(questions).toEqual([]);
  });

  it('une seule question, même demandée deux fois ; « annuler » garde l’app', async () => {
    const { d, questions, repondre } = monter();
    d.dire(MODIFIE);
    const [a, b] = [d.demanderAFermer(), d.demanderAFermer()];
    repondre('annuler');
    expect([await a, await b, d.peutFermer]).toEqual([false, false, false]);
    expect(questions).toEqual(['Démo']);
    const c = d.demanderAFermer();
    repondre('abandonner');
    expect([await c, d.peutFermer]).toEqual([true, true]);
  });

  it('« enregistrer » attend que la page ait écrit', async () => {
    const { d, repondre, enregistrements } = monter();
    d.dire(MODIFIE);
    const rate = d.demanderAFermer();
    repondre('enregistrer');
    await Promise.resolve();
    await Promise.resolve();
    expect(enregistrements()).toBe(1);
    d.enregistre(false);
    expect([await rate, d.peutFermer]).toEqual([false, false]);
    const fait = d.demanderAFermer();
    repondre('enregistrer');
    await Promise.resolve();
    await Promise.resolve();
    d.enregistre(true);
    expect(await fait).toBe(true);
  });

  it('une page partie avec son projet ne retient plus rien ; un état mal fait est laissé', () => {
    const { d } = monter();
    d.dire(MODIFIE);
    for (const faux of [null, 'x', {}, { nom: 1, chemin: null, modifie: false }, { ...MODIFIE, modifie: 'non' }])
      d.dire(faux);
    expect(d.peutFermer).toBe(false);
    d.perdu();
    expect(d.peutFermer).toBe(true);
  });
});

it('la barre de la fenêtre ne montre qu’un fichier que l’app a donné', () => {
  const montres: string[] = [];
  const d = new DocumentOuvert({
    fenetre: () => ({ setDocumentEdited: () => undefined, setRepresentedFilename: (c) => montres.push(c) }),
    demander: () => Promise.resolve('annuler'),
    faireEnregistrer: () => undefined,
  });
  const connu = (chemin: string): boolean => chemin === '/à moi/Démo.atelier';
  d.dire({ nom: 'Démo', chemin: '/à moi/Démo.atelier', modifie: false }, connu);
  d.dire({ nom: 'Démo', chemin: '/etc/hosts', modifie: true }, connu);
  expect(montres).toEqual(['/à moi/Démo.atelier', '']);
  // Le reste de ce que dit la page compte toujours : elle a quelque chose à perdre.
  expect(d.peutFermer).toBe(false);
});

it('un nom déjà pris en donne un autre', async () => {
  const dossier = dossierDEssai('libre');
  const libre = async (): Promise<string> => basename(await cheminLibre(dossier, 'Démo', '.atelier'));
  expect(await libre()).toBe('Démo.atelier');
  writeFileSync(join(dossier, 'Démo.atelier'), '');
  expect(await libre()).toBe('Démo 2.atelier');
  writeFileSync(join(dossier, 'Démo 2.atelier'), '');
  expect(await libre()).toBe('Démo 3.atelier');
});
