// L'app ouverte, devant un faux pont : le projet et le moteur restent d'accord, les fichiers, l'écoute
// d'un projet de la carte, l'export, ce qui se dit quand cela rate.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ERREURS } from '../../src/gen/protocole';
import { reglage, TRANCHES } from '../../src/gen/registre';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { cleDe, Import } from '../../src/interface/etat/import.svelte';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { GARDE } from '../../src/interface/textes/garde';
import {
  aLaConsole,
  appliquer,
  auMorceau,
  ecrireProjet,
  importerProjet,
  lireProjet,
  projetNeuf,
} from '../../src/modele';
import type { DossierSds, FichierSds, MessageDeLInterface } from '../../src/pont/api';
import { DEMO, DEMO_SDS } from './demo';
import { FausseHorloge } from './horloge';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** La démo telle qu'un import d'avant S217 la laissait : ses cinq pistes à la console. */
const demo = aLaConsole(importerProjet(DEMO, DEMO_SDS));
const MUET = { tranche: 1, rang: 0, id: 'tranche.muet' } as const;

interface Monte {
  a: Atelier;
  i: Import;
  pont: FauxPont;
  /** Les sortes de messages partis depuis la dernière fois. */
  partis(): string[];
  messages(): MessageDeLInterface[];
}
async function monter(): Promise<Monte> {
  const h = new FausseHorloge();
  const pont = new FauxPont();
  const m = new Magasin(h);
  const a = new Atelier(m);
  const i = new Import(a);
  a.brancher(pont);
  i.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  const messages = (): MessageDeLInterface[] => {
    h.avancer(50);
    return pont.lots.splice(0).flatMap((l) => l.lot);
  };
  messages();
  return { a, i, pont, messages, partis: () => messages().map((x) => x.type) };
}
const passer = async (): Promise<void> => {
  for (let k = 0; k < 20; k++) await Promise.resolve();
};

describe('le projet et le moteur', () => {
  it('un moteur neuf reçoit le projet entier ; un réglage part seul ; annuler part aussi', async () => {
    const { a, pont, messages, partis } = await monter();
    await a.ouvrirImporte(demo);
    expect(partis()).toEqual(expect.arrayContaining(['transport', 'projet_debut', 'ds_projet', 'projet_fin']));
    a.basculer(1, 'tranche.muet');
    expect(messages()).toEqual([{ type: 'reglage', tranche: 1, rang: 0, id: reglage('tranche.muet').code, valeur: 1 }]);
    expect(a.valeur(MUET)).toBe(1);
    a.annuler();
    expect(messages()).toMatchObject([{ type: 'reglage', valeur: 0 }]);
    a.refaire();
    messages();
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    a.basculer(2, 'tranche.muet');
    pont.demarrer('arrete');
    // Ce qui a changé pendant la panne est dans le projet entier.
    const tout = messages();
    expect(tout[0]?.type).toBe('projet_debut');
    expect(tout.filter((m) => m.type === 'reglages').map((m) => m.tranche)).toEqual(expect.arrayContaining([1, 2]));
    expect(a.valeur({ ...MUET, tranche: 2 })).toBe(1);
  });

  it('un geste ne fait qu’une annulation ; le tempo se règle et part au dixième', async () => {
    const { a, messages } = await monter();
    await a.ouvrirImporte(demo);
    messages();
    for (const v of [125.2, 127.6, 130.437]) a.reglerTempo(v, 7);
    expect(a.valeur(auMorceau('morceau.tempo'))).toBe(130.4);
    expect(messages().at(-1)).toMatchObject({ type: 'reglage', id: reglage('morceau.tempo').code, valeur: 130.4 });
    a.annuler();
    expect(a.valeur(auMorceau('morceau.tempo'))).toBe(124);
    expect(a.aAnnuler).toBeNull();
  });
});

describe('le coupe-continu du général', () => {
  const CONTINU = { tranche: 7, rang: 0, id: 'general.continu' } as const;
  const cote = (tranche: number) => ({ tranche, rang: 0, id: 'piste.cote' }) as const;
  const code = reglage('general.continu').code;
  const dit = (m: MessageDeLInterface[]): number[] =>
    m.flatMap((x) => (x.type === 'reglage' && x.id === code ? [x.valeur] : []));

  it('suit la première piste à l’Atelier et la dernière revenue à la DS, au moteur aussi', async () => {
    const { a, messages } = await monter();
    expect(a.valeur(CONTINU)).toBe(1);
    await a.ouvrirImporte(demo);
    messages();
    expect(a.valeur(CONTINU)).toBe(0);
    a.basculer(1, 'piste.cote');
    expect(dit(messages())).toEqual([1]);
    a.annuler();
    expect(dit(messages())).toEqual([0]);
    expect([a.valeur(cote(1)), a.valeur(CONTINU)]).toEqual([0, 0]);
    expect(a.aAnnuler).toBeNull();
    a.refaire();
    a.basculer(7, 'general.continu');
    a.basculer(2, 'piste.cote');
    expect(a.valeur(CONTINU)).toBe(0);
  });

  it('suit aussi pendant une écoute sans charger, sans rien écrire au projet', async () => {
    const { a, messages } = await monter();
    await a.ouvrirImporte(demo);
    messages();
    const avant = a.projet;
    a.essayer({ op: 'regler', adresse: cote(2), valeur: 1 });
    expect(dit(messages())).toEqual([1]);
    expect(a.projet).toBe(avant);
    expect(a.valeur(CONTINU)).toBe(0);
    expect(a.aAnnuler).toBeNull();
    a.finirEssai();
    expect(dit(messages())).toEqual([0]);
  });

  it('un import aux sons poussés arrive avec', async () => {
    const { a } = await monter();
    await a.ouvrirImporte(appliquer(demo, { op: 'regler', adresse: cote(0), valeur: 1 }).projet);
    expect(a.valeur(CONTINU)).toBe(1);
  });
});

describe('écouter un projet de la carte', () => {
  const ecoute = { cle: 'x', projet: demo, sds: DEMO_SDS };

  it('joue à la place du projet ouvert, qui revient entier après, avec ce qu’on y a changé', async () => {
    const { a, messages, partis } = await monter();
    a.ecouter(ecoute);
    expect(partis()).toEqual(['ds_projet', 'transport']);
    expect(a.entendu).toBe(demo);
    // Un réglage du projet ouvert n'a pas à toucher celui qu'on écoute.
    a.basculer(1, 'tranche.muet');
    expect(messages()).toEqual([]);
    a.arreter();
    const suite = messages();
    expect(suite.map((m) => m.type)).toEqual(expect.arrayContaining(['transport', 'projet_debut', 'projet_fin']));
    const basse = suite.flatMap((m) => (m.type === 'reglages' && m.tranche === 1 ? m.valeurs : []));
    expect(basse).toContainEqual({ rang: 0, id: reglage('tranche.muet').code, valeur: 1 });
    expect(suite.some((m) => m.type === 'ds_projet')).toBe(false);
    expect(a.ecoute).toBeNull();
  });

  it('s’arrête quand on quitte Importer, et quand le moteur tombe', async () => {
    const { a, pont } = await monter();
    a.aller('importer');
    a.ecouter(ecoute);
    a.choisirPiste(2);
    expect(a.ecoute).toBeNull();
    a.ecouter(ecoute);
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(a.ecoute).toBeNull();
    // Sans moteur, rien ne commence.
    a.ecouter(ecoute);
    expect(a.ecoute).toBeNull();
  });
});

describe('les fichiers', () => {
  it('un projet neuf n’est pas à enregistrer ; un projet importé, si', async () => {
    const { a, pont } = await monter();
    expect(a.modifie).toBe(false);
    expect(pont.documents.at(-1)).toEqual({ nom: CADRE.sansTitre, chemin: null, modifie: false });
    await a.ouvrirImporte(demo);
    expect(pont.documents.at(-1)).toEqual({ nom: 'Démo', chemin: null, modifie: true });
  });

  it('s’enregistre là où il est, garde l’onglet, et prend le nom de son fichier', async () => {
    const { a, pont } = await monter();
    const ecrits: string[][] = [];
    pont.fichiers.enregistrerSous = (nom, texte) => {
      ecrits.push(['sous', nom, texte]);
      return Promise.resolve({ ok: true, chemin: '/x/Mon morceau.atelier', nom: 'Mon morceau' });
    };
    pont.fichiers.enregistrer = (chemin, texte) => {
      ecrits.push(['la', chemin, texte]);
      return Promise.resolve({ ok: true, chemin, nom: 'Mon morceau' });
    };
    await a.ouvrirImporte(demo);
    a.choisirPiste(3);
    a.onglet = 'pas';
    expect(await a.enregistrer()).toBe(true);
    expect(ecrits[0]?.slice(0, 2)).toEqual(['sous', 'Démo']);
    expect([a.titre, a.modifie]).toEqual(['Mon morceau', false]);
    a.basculer(0, 'tranche.muet');
    expect(a.modifie).toBe(true);
    await a.enregistrer();
    expect(ecrits[1]?.slice(0, 2)).toEqual(['la', '/x/Mon morceau.atelier']);
    expect(a.modifie).toBe(false);
    // Rouvert, il revient sur la même piste et le même onglet.
    const autre = await monter();
    const texte = ecrits[1]?.[2] ?? '';
    autre.pont.fichiers.ouvrir = () => Promise.resolve({ ok: true, chemin: '/x/y.atelier', nom: 'y', texte });
    await autre.a.ouvrir();
    expect([autre.a.piste, autre.a.onglet, autre.a.titre]).toEqual([3, 'pas', 'y']);
    expect(autre.a.modifie).toBe(false);
  });

  it('changé pendant que la boîte est ouverte, il reste à enregistrer', async () => {
    const { a, pont } = await monter();
    await a.ouvrirImporte(demo);
    pont.fichiers.enregistrerSous = () => {
      a.basculer(0, 'tranche.muet');
      return Promise.resolve({ ok: true, chemin: '/x/a.atelier', nom: 'a' });
    };
    expect(await a.enregistrer()).toBe(true);
    expect(a.modifie).toBe(true);
  });

  it('un échec se dit, une boîte refermée non, et le projet reste', async () => {
    const { a, pont } = await monter();
    await a.ouvrirImporte(demo);
    expect(await a.enregistrer()).toBe(false);
    expect(a.annonce).toBeNull();
    pont.fichiers.enregistrerSous = () => Promise.resolve({ ok: false, raison: 'carte_ds', detail: '' });
    expect(await a.enregistrer()).toBe(false);
    expect(a.annonce).toEqual({ texte: COQUE.fichiers.carte_ds, erreur: true });
    expect(a.modifie).toBe(true);
    const lire = (texte: string): Promise<void> => {
      pont.reponse = 'abandonner';
      pont.fichiers.ouvrir = () => Promise.resolve({ ok: true, chemin: '/x', nom: 'x', texte });
      return a.ouvrir();
    };
    await lire('pas un projet');
    expect(a.annonce?.texte).toBe(CADRE.projets.illisible);
    await lire(JSON.stringify({ format: 'takotakt-atelier', version: 99 }));
    expect(a.annonce?.texte).toBe(CADRE.projets.version);
    expect(a.projet.nom).toBe('Démo');
  });

  it('ne laisse pas sa place sans demander', async () => {
    const { a, pont } = await monter();
    await a.ouvrirImporte(demo);
    const ouvrir = vi.fn(() =>
      Promise.resolve({ ok: true, chemin: '/x', nom: 'autre', texte: ecrireProjet(projetNeuf('Autre')) } as const),
    );
    pont.fichiers.ouvrir = ouvrir;
    await a.ouvrir();
    await a.nouveau();
    expect(await a.ouvrirImporte(demo)).toBe(false);
    expect(ouvrir).not.toHaveBeenCalled();
    expect(a.titre).toBe('Démo');
    // « Enregistrer », mais l'écriture rate : il ne la laisse pas non plus.
    pont.reponse = 'enregistrer';
    await a.ouvrir();
    expect(ouvrir).not.toHaveBeenCalled();
    pont.reponse = 'abandonner';
    await a.ouvrir();
    expect(a.titre).toBe('autre');
  });

  it('l’app qui se ferme fait enregistrer, et sait si c’est écrit', async () => {
    const { a, pont } = await monter();
    await a.ouvrirImporte(demo);
    expect(await pont.fermer()).toBe(false);
    pont.fichiers.enregistrerSous = () => Promise.resolve({ ok: true, chemin: '/x/a.atelier', nom: 'a' });
    expect(await pont.fermer()).toBe(true);
    expect(pont.documents.at(-1)).toEqual({ nom: 'a', chemin: '/x/a.atelier', modifie: false });
  });
});

describe('exporter', () => {
  it('ne dit pas « fini » avant le moteur, et dit s’il meurt en route', async () => {
    const { a, pont } = await monter();
    const demandes: unknown[] = [];
    pont.fichiers.exporter = (d) => {
      demandes.push(d);
      return Promise.resolve({ ok: true, chemin: '/x/Démo.wav' });
    };
    await a.ouvrirImporte(demo);
    await a.exporter();
    expect(demandes).toEqual([{ nom: 'Démo', quoi: 0, format: 0, frequence: 48_000, mesures: 0 }]);
    expect(a.exporte).toBe(true);
    await a.exporter();
    expect(demandes).toHaveLength(1);
    pont.dire([{ type: 'export_fini', ok: 1, chemin: '/x/Démo.wav', texte: '' }]);
    expect([a.exporte, a.annonce?.texte]).toEqual([false, CADRE.annonces.exporte('Démo.wav')]);
    await a.exporter();
    pont.dire([{ type: 'export_fini', ok: 0, chemin: '/x/Démo.wav', texte: 'disque plein' }]);
    expect(a.annonce).toEqual({ texte: CADRE.annonces.exportRate('disque plein'), erreur: true });
    // Les pistes : un dossier, pris avant le général, et cela se dit.
    await a.exporter('pistes');
    expect(demandes.at(-1)).toMatchObject({ quoi: 1 });
    pont.dire([{ type: 'export_fini', ok: 1, chemin: '/x/Démo', texte: '' }]);
    expect(a.annonce?.texte).toBe(CADRE.annonces.pistesExportees('Démo'));
    await a.exporter();
    pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect([a.exporte, a.annonce?.texte]).toEqual([false, CADRE.annonces.exportCoupe]);
    // Sans moteur, rien ne part.
    const n = demandes.length;
    await a.exporter();
    expect(demandes).toHaveLength(n);
  });

  it('ce qui attendait dans le lot part avant la demande : elle passe par un autre canal', async () => {
    const { a, pont, messages } = await monter();
    await a.ouvrirImporte(demo);
    messages();
    const avant: string[][] = [];
    pont.fichiers.exporter = () => {
      avant.push(pont.lots.flatMap((l) => l.lot).map((m) => m.type));
      return Promise.resolve({ ok: true, chemin: '/x/Démo.wav' });
    };
    // Un réglage, et l'export sans que l'horloge du lot ait avancé.
    a.regler(MUET, 1);
    await a.exporter();
    expect(avant).toEqual([['reglage']]);
  });

  it('ce que le moteur ne peut pas faire se dit : la sortie, un projet de la DS, trop de verrous', async () => {
    const { a, pont } = await monter();
    for (const [code, texte] of [
      [ERREURS.sortie, CADRE.annonces.sortie],
      [ERREURS.projet_ds, CADRE.annonces.projetDs],
      [ERREURS.verrous, CADRE.annonces.verrous],
    ] as const) {
      a.annoncer('');
      pont.dire([{ type: 'erreur', code, texte: 'le détail' }]);
      expect(a.annonce).toEqual({ texte, erreur: true });
    }
  });

  it('le garde-fou du moteur a joué : la tranche se dit, et l’annonce reste', async () => {
    const { a, pont } = await monter();
    for (const { n, nom } of TRANCHES) {
      a.annoncer('');
      pont.dire([{ type: 'son_ecarte', tranche: n, etage: 0 }]);
      expect(a.annonce).toEqual({ texte: GARDE.ecarte(nom), erreur: true });
      expect(a.annonce?.texte).toContain(nom);
    }
    vi.advanceTimersByTime(60_000);
    expect(a.annonce).not.toBeNull();
  });

  it('une bonne nouvelle s’efface seule, une mauvaise attend', async () => {
    const { a } = await monter();
    a.annoncer('bien');
    vi.advanceTimersByTime(10_000);
    expect(a.annonce).toBeNull();
    a.annoncer('mal', true);
    vi.advanceTimersByTime(60_000);
    expect(a.annonce?.texte).toBe('mal');
  });
});

describe('la liste d’Importer', () => {
  const fichier = (nom: string, modifie: number): FichierSds => ({ nom, chemin: `/c/${nom}.sds`, taille: 9, modifie });
  const carte = (...fichiers: FichierSds[]): DossierSds => ({ nom: 'R4', chemin: '/c', fichiers });

  async function regarder(): Promise<Monte & { cartes: DossierSds[] }> {
    const x = await monter();
    const cartes = [carte(fichier('vieux', 1), fichier('casse', 2), fichier('neuf', 3))];
    x.pont.ds.cartes = () => Promise.resolve([...cartes]);
    x.pont.ds.importer = (chemin) =>
      Promise.resolve(
        chemin.includes('casse')
          ? { ok: false, raison: 'illisible', detail: '' }
          : { ok: true, projet: { ...DEMO, nom: chemin }, sds: DEMO_SDS },
      );
    await x.i.regarderLesCartes();
    await passer();
    return { ...x, cartes };
  }

  it('du plus récent au plus vieux ; un fichier abîmé se montre et ne se coche pas', async () => {
    const { i } = await regarder();
    expect(i.fichiers.map((f) => f.nom)).toEqual(['neuf', 'casse', 'vieux']);
    expect(i.choisi).toBe(0);
    expect(i.lireUn(i.fichiers[1] ?? null).etat).toBe('echec');
    i.cocher(1);
    expect(i.coches.size).toBe(0);
    i.toutCocher();
    expect(i.coches.size).toBe(2);
    expect(i.tousCoches).toBe(true);
    i.toutCocher();
    expect(i.coches.size).toBe(0);
  });

  it('importe les cochés, celui qu’on regarde d’abord ; sans rien de coché, celui qu’on regarde', async () => {
    const { i, a, pont } = await regarder();
    expect(i.cibles.map((p) => p.nom)).toEqual(['/c/neuf.sds']);
    i.choisir(2);
    i.toutCocher();
    expect(i.cibles.map((p) => p.nom)).toEqual(['/c/vieux.sds', '/c/neuf.sds']);
    pont.fichiers.enregistrerTous = (projets) =>
      Promise.resolve({
        ok: true,
        dossier: 'mes projets',
        fichiers: projets.map((p, k) => ({ chemin: `/m/${k}.atelier`, nom: lireProjet(p.texte).nom })),
      });
    await i.importer();
    expect([a.projet.nom, a.fichier?.chemin, a.modifie]).toEqual(['/c/vieux.sds', '/m/0.atelier', false]);
    expect(i.coches.size).toBe(0);
  });

  it('oublie ce qui part avec la carte, l’écoute aussi', async () => {
    const { i, a, cartes } = await regarder();
    i.toutCocher();
    i.basculerEcoute();
    expect(i.enEcoute).toBe(true);
    expect(a.ecoute?.cle).toBe(cleDe(fichier('neuf', 3)));
    cartes.length = 0;
    await i.regarderLesCartes();
    expect([i.vu, i.fichiers.length, i.choisi, i.coches.size, a.ecoute]).toEqual([null, 0, -1, 0, null]);
    expect(i.cibles).toEqual([]);
  });

  it('dessine les écrans de celui qu’on regarde, un dessin à la fois, et les garde', async () => {
    const { i, pont } = await regarder();
    const suites: ((image: string | null) => void)[] = [];
    pont.ds.apercu = () =>
      new Promise((ok) =>
        suites.push((image) => ok(image === null ? { ok: false, raison: 'moteur', detail: '' } : { ok: true, image })),
      );
    const demander = async (rang: number): Promise<unknown> => {
      i.choisir(rang);
      void i.dessinerApercu();
      await passer();
      return i.apercu;
    };
    const finir = async (image: string | null): Promise<unknown> => {
      suites.at(-1)?.(image);
      await passer();
      return i.apercu;
    };
    expect(await demander(0)).toBeUndefined();
    // On passe au fichier abîmé, qui n'en a pas, puis au vieux : le premier dessin n'est pas perdu, et le
    // vieux est dessiné ensuite, sans qu'on le redemande.
    expect(await demander(1)).toBeNull();
    expect(await demander(2)).toBeUndefined();
    expect(suites).toHaveLength(1);
    expect(await finir('neuf')).toBeUndefined();
    expect(suites).toHaveLength(2);
    expect(await finir('vieux')).toBe('vieux');
    expect(await demander(0)).toBe('neuf');
    expect(suites).toHaveLength(2);
  });

  it('un dessin raté se dit, et se retente quand on y revient ; huit images gardées au plus', async () => {
    const { i, pont } = await regarder();
    pont.ds.apercu = () => Promise.resolve({ ok: false, raison: 'moteur', detail: '' });
    await i.dessinerApercu();
    expect(i.apercu).toBeNull();
    let dessins = 0;
    pont.ds.apercu = () => Promise.resolve({ ok: true, image: `${++dessins}` });
    await i.dessinerApercu();
    expect([i.apercu, dessins]).toEqual([null, 0]);
    i.choisir(2);
    await i.dessinerApercu();
    i.choisir(0);
    await i.dessinerApercu();
    expect([i.apercu, dessins]).toEqual(['2', 2]);

    pont.ds.cartes = () => Promise.resolve([carte(...Array.from({ length: 10 }, (_, k) => fichier(`p${k}`, 100 - k)))]);
    await i.regarderLesCartes();
    await passer();
    for (let k = 0; k < 10; k++) {
      i.choisir(k);
      await i.dessinerApercu();
    }
    expect(dessins).toBe(12);
    i.choisir(2);
    expect(i.apercu).toBe('5');
    i.choisir(1);
    expect(i.apercu).toBeUndefined();
  });

  it('un échec passager se retente quand on regarde de nouveau', async () => {
    const { i, pont } = await regarder();
    const appels: string[] = [];
    pont.ds.importer = (chemin) => {
      appels.push(chemin);
      return Promise.resolve({ ok: false, raison: 'moteur', detail: '' });
    };
    pont.ds.cartes = () => Promise.resolve([carte(fichier('casse', 2), fichier('lent', 4))]);
    await i.regarderLesCartes();
    await passer();
    await i.regarderLesCartes();
    await passer();
    // Le fichier abîmé, lui, ne se relit pas.
    expect(appels).toEqual(['/c/lent.sds', '/c/lent.sds']);
  });
});
