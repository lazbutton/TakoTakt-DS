// « Au plus simple », la sonothèque sans écran (mac/PLAN-SIMPLE.md, S211) : une autre version sur place, le son d'à
// côté dans sa famille, le tri à l'oreille, la liste d'une piste. Les sons sont les vrais de mac/sons/ ; ce que les
// variations donnent au moteur est mesuré par le vrai, hors ligne.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { coder } from '../../src/gen/protocole';
import type { Entree } from '../../src/interface/ecrans/sonotheque/catalogue';
import { numeroDeVariation, operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import type { Rangement } from '../../src/interface/ecrans/sonotheque/miens';
import { Sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { CLE_TRI } from '../../src/interface/ecrans/sonotheque/tri.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { SIMPLE_SONOTHEQUE } from '../../src/interface/textes/simple-sonotheque';
import { SONOTHEQUE as T } from '../../src/interface/textes/sonotheque';
import {
  BATTERIE,
  compiler,
  FAMILLES,
  FAMILLES_DE_LA_SORTE,
  famillesPour,
  projetNeuf,
  sonDeLaPiste,
  SORTES,
  uneVariation,
  varier,
  type FichierSon,
  type Projet,
} from '../../src/modele';
import { mesurer, sonDUsine, VISEE_LU } from '../../src/modele/essais/sons';

const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3] as const;
const MAC = join(import.meta.dirname, '..', '..', '..');
const DOSSIER = join(MAC, 'build', 'essais-unitaires', `simple-sonotheque-${process.pid}`);

/** Le stockage de l'app, en mémoire. */
function memoire(): Rangement & { plein: boolean } {
  const contenu = new Map<string, string>();
  return {
    plein: false,
    getItem: (c) => contenu.get(c) ?? null,
    setItem(c, v) {
      if (this.plein) throw new Error('QuotaExceededError');
      contenu.set(c, v);
    },
  };
}
const ids = (l: readonly Entree[]): string[] => l.map((e) => e.son.id);
const origine = (tranche = atelier.piste): string => atelier.projet.pistes[tranche]?.son.origine ?? '';
const nom = (tranche = atelier.piste): string => atelier.projet.pistes[tranche]?.son.nom ?? '';
/** Le son de la piste, sans rien qui le nomme : deux pareils ont les mêmes réglages. */
const leSon = (p: Projet, tranche: number): FichierSon =>
  sonDeLaPiste(p, tranche, { ...sonDUsine('nappes/choeur'), nom: 'x' });

function poser(tranche: number, id: string): void {
  atelier.piste = tranche;
  atelier.faire(operationCharger(atelier.projet, tranche, id, sonDUsine(id)).operation);
}

let rangement = memoire();
let s = new Sonotheque(rangement);
beforeEach(async () => {
  // Nu : aucune piste n'a de son d'usine, quoi que pose « New song ».
  await atelier.ouvrirImporte(projetNeuf('Nu'));
  expect(atelier.aAnnuler).toBeNull();
  atelier.piste = 0;
  rangement = memoire();
  s = new Sonotheque(rangement);
});

describe('« Vary », sur place', () => {
  it('chaque appui pose une autre version, d’une annulation ; trois annulations rendent le son', () => {
    poser(BASSE, 'basses/reese');
    const vus = [atelier.projet];
    for (let k = 1; k <= 3; k++) {
      s.varier();
      expect(nom()).toBe(T.varier.variationDe('Reese', k));
      expect(origine()).toBe('basses/reese');
      expect(atelier.essai).toBeNull();
      vus.push(atelier.projet);
    }
    const ecrits = vus.map((p) => JSON.stringify(leSon(p, BASSE)));
    expect(new Set(ecrits).size).toBe(4);
    for (const p of vus.slice(0, 3).reverse()) {
      atelier.annuler();
      expect(atelier.projet.pistes).toEqual(p.pistes);
    }
  });

  it('chaque appui part du son d’origine, avec une graine de plus, à « Écart » de lui', () => {
    const departs: { son: FichierSon; graine: number; ecart: number }[] = [];
    const { uneVariation: vraie } = s.melangeurs;
    s.melangeurs = {
      ...s.melangeurs,
      uneVariation: (son, graine, ecart, garde) => (
        departs.push({ son, graine, ecart }),
        vraie(son, graine, ecart, garde)
      ),
    };
    poser(MELODIE, 'solos/flute');
    for (let k = 0; k < 3; k++) s.varier();
    expect(departs.map((d) => d.graine)).toEqual([1, 2, 3]);
    expect(departs.map((d) => d.ecart)).toEqual([0.25, 0.25, 0.25]);
    for (const d of departs) expect(d.son).toEqual(departs[0]?.son);

    // Après une annulation, une neuve encore : pas celle qu'on vient de refuser. Refaire et varier, pareil.
    atelier.annuler();
    s.varier();
    atelier.annuler();
    atelier.annuler();
    atelier.annuler();
    expect(origine()).toBe('solos/flute');
    expect(nom()).toBe('Flûte');
    s.varier();
    expect(departs.map((d) => d.graine)).toEqual([1, 2, 3, 4, 5]);
    for (const d of departs) expect(d.son).toEqual(departs[0]?.son);
  });

  it('une variation retouchée est un son qu’on s’est fait : le suivant part d’elle, et son nom ne s’allonge pas', () => {
    poser(BASSE, 'basses/reese');
    s.varier();
    const coupure = { tranche: BASSE, rang: 0, id: 'filtre1.coupure' } as const;
    atelier.regler(coupure, 321);
    const retouche = leSon(atelier.projet, BASSE);
    const depart = vi.fn(s.melangeurs.uneVariation);
    s.melangeurs = { ...s.melangeurs, uneVariation: depart };
    s.varier();
    s.varier();
    for (const [son] of depart.mock.calls) expect(son.son).toEqual(retouche.son);
    expect(nom()).toBe(T.varier.variationDe('Reese', 3));
    expect(s.modifie(atelier.projet, BASSE)).toBe(false);
  });

  it('au-delà de huit, le nom dit toujours d’où elle vient', () => {
    poser(BASSE, 'basses/reese');
    for (let k = 0; k < 10; k++) s.varier();
    expect(nom()).toBe(T.varier.variationDe('Reese', 10));
    expect(numeroDeVariation(nom())).toBe(10);
    expect(s.modifie(atelier.projet, BASSE)).toBe(false);
    s.garder();
    expect(s.entrees.find((e) => e.origine === 'miens')?.son.nom).toBe(nom());
  });

  it('le fader, les pas et les autres pistes ne bougent pas ; sans piste, rien', () => {
    poser(BASSE, 'basses/reese');
    const volume = { tranche: BASSE, rang: 0, id: 'tranche.volume' } as const;
    atelier.regler(volume, -7);
    const avant = atelier.projet;
    s.varier();
    expect(atelier.valeur(volume)).toBe(-7);
    expect(atelier.projet.pistes[BASSE]?.pas).toEqual(avant.pistes[BASSE]?.pas);
    for (const t of [ACCORDS, ARPEGE, MELODIE, BATTERIE]) expect(atelier.projet.pistes[t]).toBe(avant.pistes[t]);
    const la = atelier.projet;
    atelier.piste = 9;
    s.varier();
    expect(atelier.projet).toBe(la);
  });

  it('une seule variation est la première des huit de sa graine', () => {
    const reese = sonDUsine('basses/reese');
    expect(uneVariation(reese, 4, { ampleur: 0.4 })).toEqual(varier(reese, 4, { ampleur: 0.4 })[0]);
  });
});

describe('« Vary », par le vrai moteur', () => {
  const MOTEUR = join(MAC, 'build', 'moteur', 'atelier-moteur');
  afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

  /** Une mesure du morceau, rendue hors ligne. */
  function rendre(p: Projet): Buffer {
    mkdirSync(DOSSIER, { recursive: true });
    const ou = join(DOSSIER, 'x.wav');
    const input = Buffer.concat(compiler(p).map((m) => coder(m)));
    execFileSync(MOTEUR, ['--rendre', '-', ou, '--messages', '--mesures', '1'], {
      input,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return readFileSync(ou);
  }
  /** Le plus grand écart entre deux rendus, en dB sous la pleine échelle (échantillons de 24 bits). */
  function ecart(a: Buffer, b: Buffer): number {
    let pire = 0;
    for (let i = 128; i + 3 <= Math.min(a.length, b.length); i += 3)
      pire = Math.max(pire, Math.abs(a.readIntLE(i, 3) - b.readIntLE(i, 3)));
    return 20 * Math.log10(pire / 2 ** 23 + 1e-10);
  }

  it.each([
    [BASSE, 'basses/reese'],
    [ACCORDS, 'nappes/choeur'],
    [MELODIE, 'solos/flute'],
    [BATTERIE, 'kits/neon'],
  ] as const)(
    'piste %i, %s : trois appuis, trois sons, au niveau du son ; trois annulations le rendent',
    { timeout: 120_000 },
    (tranche, id) => {
      poser(tranche, id);
      if (tranche === BATTERIE)
        atelier.faire({ op: 'regler', adresse: { tranche, rang: 0, id: 'frappe.actif' }, valeur: 1 });
      else atelier.faire({ op: 'regler', adresse: { tranche, rang: 0, id: 'pas.actif' }, valeur: 1 });
      const projets = [atelier.projet];
      for (let k = 0; k < 3; k++) {
        s.varier();
        projets.push(atelier.projet);
      }
      const rendus = projets.map(rendre);
      // Tous s'entendent, et aucun ne ressemble à un autre : jamais moins de −50 dB d'écart au pire échantillon.
      rendus.forEach((a, i) =>
        rendus.slice(i + 1).forEach((b, j) => expect(ecart(a, b), `${i} et ${i + 1 + j}`).toBeGreaterThan(-50)),
      );
      const niveaux = mesurer(projets.map((p) => leSon(p, tranche))).map((m) => m.lufs);
      console.info(id, niveaux.map((x) => x.toFixed(1)).join(' '));
      for (const n of niveaux.slice(1)) expect(Math.abs(n - (niveaux[0] ?? 0)), id).toBeLessThan(VISEE_LU);

      for (let k = 0; k < 3; k++) atelier.annuler();
      expect(rendre(atelier.projet).equals(rendus[0] ?? Buffer.alloc(0))).toBe(true);
    },
  );
});

describe('le son d’à côté', () => {
  /** Avance jusqu'à revenir au départ ; rend ce qu'on a traversé, le départ compris. */
  async function tour(sens: -1 | 1): Promise<string[]> {
    const vus = [origine()];
    for (let k = 0; k < 300; k++) {
      await s.voisin(sens);
      if (origine() === vus[0]) return vus;
      vus.push(origine());
    }
    throw new Error('il ne revient pas');
  }
  const dela = (famille: string): string[] => ids(s.entrees.filter((e) => e.son.famille === famille));

  it('fait le tour de la famille du son, dans l’ordre du nom, et revient ; à l’envers aussi', async () => {
    poser(BASSE, 'basses/reese');
    const basses = dela('basses');
    const i = basses.indexOf('basses/reese');
    const tourne = [...basses.slice(i), ...basses.slice(0, i)];
    expect(await tour(1)).toEqual(tourne);
    expect(await tour(-1)).toEqual([tourne[0], ...tourne.slice(1).reverse()]);
  });

  it('la famille du son, pas celle de la piste ; un kit parmi les kits ; les filtres de la feuille n’y comptent pas', async () => {
    s.recherche = 'rien de tel';
    s.choisirFamille('cloches');
    poser(BASSE, 'solos/flute');
    await s.voisin(1);
    expect(origine()).toMatch(/^solos\//);
    poser(BATTERIE, 'kits/neon');
    expect((await tour(1)).sort()).toEqual(dela('kits').sort());
  });

  it('un son sans origine : le premier de la famille de sa sorte, ou le dernier', () => {
    for (const [tranche, famille] of [
      [ACCORDS, 'nappes'],
      [BASSE, 'basses'],
      [ARPEGE, 'claviers'],
      [MELODIE, 'solos'],
      [BATTERIE, 'kits'],
    ] as const) {
      atelier.piste = tranche;
      expect(origine()).toBe('');
      expect(s.aCote(1)?.son.id).toBe(dela(famille)[0]);
      expect(s.aCote(-1)?.son.id).toBe(dela(famille).at(-1));
    }
    atelier.piste = 9;
    expect(s.aCote(1)).toBeNull();
  });

  it('revenu au son, on retrouve la version que la piste en avait', async () => {
    poser(BASSE, 'basses/reese_pousse');
    await s.voisin(1);
    await s.voisin(-1);
    expect(origine()).toBe('basses/reese_pousse');
    poser(BASSE, 'basses/reese');
    await s.voisin(1);
    await s.voisin(-1);
    expect(origine()).toBe('basses/reese');
  });

  it('un jeté n’y sort plus ; dès qu’un son de la famille est gardé, les gardés seuls', async () => {
    const [a, b, c, d] = dela('basses');
    if (a === undefined || b === undefined || c === undefined || d === undefined) throw new Error('quatre basses');
    poser(BASSE, a);
    s.tri.jeter(b);
    expect(s.aCote(1)?.son.id).toBe(c);
    // Gardés dans une autre famille : rien ne change ici.
    s.tri.garder('solos/flute');
    expect(s.aCote(1)?.son.id).toBe(c);
    s.tri.garder(d);
    // Le son de la piste n'est pas gardé : on part quand même de sa place.
    expect(s.aCote(1)?.son.id).toBe(d);
    s.tri.garder(c);
    await s.voisin(1);
    expect(await tour(1)).toEqual([c, d]);
    // Seul gardé, et déjà là : aucun autre, et le recharger effacerait ce qu'on y a réglé.
    s.tri.oublier(d);
    expect(origine()).toBe(c);
    const avant = atelier.projet;
    expect(s.aCote(1)).toBeNull();
    await s.voisin(1);
    expect(atelier.projet).toBe(avant);
  });

  it('« de » part d’un autre son : la molette du MiniLab, qui écoute sans charger', () => {
    poser(BASSE, 'basses/reese');
    const nappes = dela('nappes');
    expect(s.aCote(1, nappes[0])?.son.id).toBe(nappes[1]);
  });
});

describe('le tri', () => {
  it('garder, jeter, oublier ; la version poussée a l’état de sa ligne ; les comptes', () => {
    const tous = s.entrees.length;
    expect(s.tri.comptes()).toEqual({ gardes: 0, jetes: 0, reste: tous });
    s.tri.garder('basses/reese_pousse');
    s.tri.jeter('solos/flute');
    s.tri.jeter('nappes/choeur');
    expect(s.tri.etat('basses/reese')).toBe('garde');
    expect(s.tri.etat('basses/reese_pousse')).toBe('garde');
    expect(s.tri.comptes()).toEqual({ gardes: 1, jetes: 2, reste: tous - 3 });
    expect(s.tri.comptes(s.aTrier(BATTERIE))).toEqual({ gardes: 0, jetes: 0, reste: s.aTrier(BATTERIE).length });
    s.tri.garder('solos/flute');
    s.tri.oublier('nappes/choeur');
    expect(s.tri.etat('nappes/choeur')).toBeNull();
    expect(s.tri.comptes()).toEqual({ gardes: 2, jetes: 0, reste: tous - 2 });
  });

  it('vingt sons triés, l’app relancée : le tri est là, et reprend au vingt et unième', () => {
    const liste = s.aTrier(BASSE);
    expect(s.tri.reprise(liste)).toBe(liste[0]);
    liste.slice(0, 20).forEach((e, i) => {
      s.tri.noterIci(e.son.id);
      if (i % 3 === 0) s.tri.jeter(e.son.id);
      else s.tri.garder(e.son.id);
    });
    const relancee = new Sonotheque(rangement);
    expect(relancee.tri.comptes()).toEqual(s.tri.comptes());
    expect(relancee.tri.comptes()).toMatchObject({ gardes: 13, jetes: 7 });
    expect(relancee.tri.ici).toBe(liste[19]?.son.id);
    expect(ids(relancee.aTrier(BASSE))).toEqual(ids(liste));
    expect(relancee.tri.reprise(relancee.aTrier(BASSE))?.son.id).toBe(liste[20]?.son.id);
    // Passé sans décider : c'est à lui qu'on revient.
    relancee.tri.noterIci(liste[30]?.son.id ?? null);
    expect(relancee.tri.reprise(liste)).toBe(liste[30]);
  });

  it('à la fin de la liste, on revient aux sons passés sans décider ; tout trié : null', () => {
    const kits = s.aTrier(BATTERIE);
    const [passe, ...autres] = kits;
    for (const e of autres) s.tri.garder(e.son.id);
    s.tri.noterIci(kits.at(-1)?.son.id ?? null);
    expect(s.tri.reprise(kits)).toBe(passe);
    s.tri.jeter(passe?.son.id ?? '');
    expect(s.tri.reprise(kits)).toBeNull();
  });

  it('un tri abîmé se relit sans ce qui ne va pas ; plein, le stockage se dit', () => {
    rangement.setItem(
      CLE_TRI,
      '{"sons":{"basses/reese":"garde","solos/flute":"peut-être","futur/son":"jete"},"ici":7}',
    );
    s.relire();
    expect([s.tri.etat('basses/reese'), s.tri.etat('solos/flute'), s.tri.ici]).toEqual(['garde', null, null]);
    // Un son que cette version n'a pas garde son état, sans compter.
    expect(s.tri.etat('futur/son')).toBe('jete');
    expect(s.tri.comptes()).toMatchObject({ gardes: 1, jetes: 0 });
    for (const abime of ['pas du JSON', '[]', '3', '{"sons":4}']) {
      rangement.setItem(CLE_TRI, abime);
      s.relire();
      expect(s.tri.comptes()).toMatchObject({ gardes: 0, jetes: 0 });
    }
    const bruit = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    rangement.plein = true;
    s.tri.garder('basses/reese');
    expect(s.tri.etat('basses/reese')).toBe('garde');
    expect(atelier.annonce).toEqual({ texte: SIMPLE_SONOTHEQUE.annonces.triPlein, erreur: true });
    bruit.mockRestore();
  });

  it('un son à soi effacé emporte son tri : le prochain du même nom n’en hérite pas', () => {
    poser(BASSE, 'basses/reese');
    atelier.regler({ tranche: BASSE, rang: 0, id: 'filtre1.coupure' }, 321);
    s.garder();
    const mien = s.entrees.find((e) => e.origine === 'miens')?.son.id ?? '';
    s.tri.jeter(mien);
    s.effacer(mien);
    s.garder();
    expect(s.entrees.find((e) => e.origine === 'miens')?.son.id).toBe(mien);
    expect(s.tri.etat(mien)).toBeNull();
  });
});

describe('la liste d’une piste', () => {
  /** Les familles, dans l'ordre où la liste les montre. */
  const familles = (l: readonly Entree[]): string[] => [...new Set(l.map((e) => e.son.famille))];

  it('les familles de sa sorte d’abord, puis les autres ; une famille d’un bloc, par nom', () => {
    for (const [tranche, devant] of [
      [ACCORDS, ['nappes', 'claviers']],
      [BASSE, ['basses']],
      [ARPEGE, ['claviers', 'cloches']],
      [MELODIE, ['solos', 'voix']],
    ] as const) {
      const l = s.pourLaPiste(tranche);
      const vues = familles(l);
      expect(vues.slice(0, devant.length)).toEqual(devant);
      expect(vues).toHaveLength(FAMILLES.length - 1);
      expect(l.filter((e) => e.son.famille === 'kits')).toEqual([]);
      expect(l).toHaveLength(s.entrees.length - s.pourLaPiste(BATTERIE).length);
      expect(ids(l)).toEqual(vues.flatMap((f) => ids(s.entrees.filter((e) => e.son.famille === f))));
    }
    expect(familles(s.pourLaPiste(BATTERIE))).toEqual(['kits']);
    expect(s.pourLaPiste(9)).toEqual([]);
  });

  it('les gardés en tête de chaque famille ; les jetés seulement si on les demande', () => {
    const basses = ids(s.pourLaPiste(BASSE)).filter((id) => id.startsWith('basses/'));
    const [premiere = '', , , quatrieme = ''] = basses;
    s.tri.garder(quatrieme);
    s.tri.garder('solos/flute');
    s.tri.jeter(premiere);
    const l = s.pourLaPiste(BASSE);
    expect(ids(l)[0]).toBe(quatrieme);
    expect(ids(l)).not.toContain(premiere);
    expect(l.find((e) => e.son.famille === 'solos')?.son.id).toBe('solos/flute');
    expect(ids(s.pourLaPiste(BASSE, { montrer: 'gardes' }))).toEqual([quatrieme, 'solos/flute']);
    expect(ids(s.pourLaPiste(BASSE, { montrer: 'tous' })).slice(0, 2)).toEqual([quatrieme, premiere]);
    // Trier ne bouge pas l'ordre où l'on trie.
    expect(ids(s.aTrier(BASSE)).slice(0, basses.length)).toEqual(basses);
  });

  it('chaque sorte a ses familles, sans doublon, et toutes celles qui lui vont', () => {
    for (const sorte of SORTES) {
      const l = famillesPour(sorte);
      expect(new Set(l).size).toBe(l.length);
      expect(l.slice(0, FAMILLES_DE_LA_SORTE[sorte].length)).toEqual(FAMILLES_DE_LA_SORTE[sorte]);
      expect([...l].sort()).toEqual(FAMILLES.filter((f) => (f === 'kits') === (sorte === 'batterie')).sort());
    }
  });
});
