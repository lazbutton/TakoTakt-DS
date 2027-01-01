// Les contrôleurs dans la fenêtre à deux modes (S111), sans écran ni moteur : des octets entrent, l'app change, des octets
// sortent. Un essai par action des rôles, ce que fait chacun devant un tiroir et devant une feuille, débrancher en plein
// geste, changer de fenêtre, et les décisions qui attendaient ce branchement. Les rôles eux-mêmes :
// src/modele/manettes/compo/essais/ ; devant le vrai moteur : essais/app/compo-duo.test.ts.
//
// Sous Node, Svelte ne rejoue pas les effets : « laisser » appelle ce qu'ils appelleraient.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { reglage, type IdReglage } from '../../src/gen/registre';
import { sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { Manettes } from '../../src/interface/etat/manettes.svelte';
import { modes } from '../../src/interface/etat/modes.svelte';
import * as pages from '../../src/interface/feuilles/manettes/compo/vivant';
import { ecriture } from '../../src/interface/modes/zones/grille/ecriture.svelte';
import { macros } from '../../src/interface/modes/zones/son/macros.svelte';
import { bande } from '../../src/interface/modes/zones/pistes/bande.svelte';
import { estCoupee, estSeule } from '../../src/interface/modes/zones/pistes/gestes';
import {
  auMorceau,
  BATTERIE,
  lireFichierSon,
  motifVide,
  reglageDeScene,
  sansMacro,
  sorteDe,
  valeurParmi,
  type Pas,
  type Projet,
} from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { placeNeuve } from '../../src/modele/manettes/compo';
import { morceauCompo } from './compo-morceau';
import { apc, Lampes, minilab, ports, type Envoi, type Qui } from './duo';
import { avecShift, lacher, lampeADroite, lampeDeLaPlace, pad, place, tenant, tenir } from './duo-compo';

const [ACCORDS, BASSE, ARPEGE, MELODIE, ACIDE, GENERAL] = [0, 1, 2, 3, 8, 7] as const;
const MORCEAU = morceauCompo();
const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');

interface Monte {
  m: Manettes;
  pont: FauxPont;
  lampes: Lampes;
  brancher(...qui: readonly Qui[]): void;
  jouer(...l: readonly Envoi[]): void;
  /** Une touche du clavier du MiniLab, telle que le moteur la dit, sur la piste qu'il croit jouer. */
  touche(note: number, velocite?: number): void;
  partis<T extends MessageDeLInterface['type']>(type: T): Extract<MessageDeLInterface, { type: T }>[];
  /** Les effets passent, puis ce temps. */
  laisser(ms: number): void;
}
const finir: (() => void)[] = [];
let heure = 0;

async function monter(projet: Projet = MORCEAU, qui: readonly Qui[] = ['apc', 'minilab']): Promise<Monte> {
  const pont = new FauxPont();
  pont.reponse = 'abandonner';
  finir.push(atelier.brancher(pont));
  const m = new Manettes(null);
  finir.push(m.brancher());
  finir.push(magasin.brancher(pont));
  pont.demarrer();
  expect(await atelier.ouvrirImporte(projet)).toBe(true);
  live.remettre();
  bande.banque = 'volumes';
  lieux.fermer();
  modes.mesurer(1440, 900);
  modes.voirMesures(null);
  modes.aller('compo');
  modes.fermerTiroir();
  if (projet.places.includes(MELODIE)) lieux.choisirPiste(MELODIE);
  ecriture.regarder(0);
  const lampes = new Lampes();
  let [vus, pris] = [0, 0];
  const lire = (): void => {
    for (const x of pont.envoyes.slice(vus)) if (x.type === 'midi_envoyer') lampes.recevoir(x.id, x.messages);
    vus = pont.envoyes.length;
  };
  const monte: Monte = {
    m,
    pont,
    lampes,
    brancher: (...l) => {
      for (const a of ['apc', 'minilab'] as const) if (!l.includes(a)) lampes.couper(a);
      pont.dire([ports(...l)]);
      monte.laisser(100);
    },
    jouer: (...l) => {
      pont.dire(
        l.map(([entree, octets]) => ({
          type: 'surface_midi',
          entree,
          heure: (heure += 0.01),
          message: Uint8Array.from(octets),
        })),
      );
      monte.laisser(0);
    },
    touche: (note, velocite = 90) => {
      const tranche = pont.envoyes.findLast((x) => x.type === 'midi_piste')?.tranche ?? 0;
      pont.dire([{ type: 'note_jouee', tranche, note, velocite, midi: 1, lecture: 0, pas_morceau: 0 }]);
      monte.laisser(0);
    },
    partis: (type) => {
      monte.laisser(40);
      const l = pont.envoyes.slice(pris);
      pris = pont.envoyes.length;
      return l.filter((x) => x.type === type) as never;
    },
    laisser: (ms) => {
      m.suivreLApp();
      vi.advanceTimersByTime(ms);
      lire();
    },
  };
  monte.laisser(100);
  monte.brancher(...qui);
  return monte;
}

// Une seule fausse horloge pour tout le fichier : le magasin est le même d'un essai à l'autre, et la sienne ne recule pas.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'queueMicrotask'] });
});
afterAll(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  const { index } = sonotheque;
  finir.push(() => sonotheque.utiliser({ index, lire: () => Promise.reject(new Error('fini')) }));
  sonotheque.utiliser({
    index,
    lire: (id) => Promise.resolve(lireFichierSon(readFileSync(join(SONS, `${id}.json`)))),
  });
});
afterEach(() => {
  for (const f of finir.splice(0).reverse()) f();
  vi.advanceTimersByTime(1000);
  vi.unstubAllGlobals();
});

/** Les promesses en route (la lecture d'un son) arrivent. */
async function attendre(): Promise<void> {
  for (let k = 0; k < 30; k++) await Promise.resolve();
}
const pasDe = (piste: number, rang: number): Pas | undefined => atelier.projet.pistes[piste]?.pas[rang];
const frappe = (fut: number, k: number): Pas | undefined => atelier.projet.pistes[BATTERIE]?.futs[fut]?.frappes[k];
const du = (p: Pas | undefined, id: IdReglage): number => valeurParmi(p?.reglages ?? {}, reglage(id));
const valeur = (tranche: number, id: IdReglage, rang = 0): number => atelier.valeur({ tranche, rang, id });
/** Ce geste change le projet, et une seule annulation le rend tel qu'il était. */
async function dUnCoup(faire: () => unknown, voir: () => void): Promise<void> {
  const avant = atelier.projet;
  await faire();
  expect(atelier.projet).not.toEqual(avant);
  voir();
  atelier.annuler();
  expect(atelier.projet).toEqual(avant);
}

describe('écrire', () => {
  it('poser : un pad pose un pas là où est la case ; il se voit tenu, et sonne à l’arrêt', async () => {
    const d = await monter();
    await dUnCoup(
      () => d.jouer(apc.pad(0, 2)),
      () => {
        expect([du(pasDe(MELODIE, 2), 'pas.actif'), du(pasDe(MELODIE, 2), 'pas.note')]).toEqual([1, 83]);
        expect(lieux.pasTenu).toEqual({ pas: 2, rangee: 0 });
        expect(atelier.jeu.notes).toEqual([83]);
      },
    );
    d.laisser(300);
    expect(atelier.jeu.notes).toEqual([]);
  });

  it('retirer : un pad allumé se retire quand on le lâche ; la tenue d’une note, c’est la note', async () => {
    const d = await monter();
    await dUnCoup(
      () => d.jouer(...pad(3, 7)),
      () => expect(du(pasDe(MELODIE, 6), 'pas.actif')).toBe(0),
    );
  });

  it('retirer, CLIP STOP et un pad : le pas perd aussi ses verrous, même sans note', async () => {
    const d = await monter();
    atelier.faire({ op: 'verrouiller', tranche: MELODIE, pas: 6, cible: 'macro.valeur', valeur: 74 });
    await dUnCoup(
      () => d.jouer(...tenant('CLIP STOP', ...pad(3, 6))),
      () => expect(pasDe(MELODIE, 6)).toEqual({ reglages: {}, verrous: {} }),
    );
    // Les verrous d'un pas qui ne joue plus : le pad est éteint, et les ôte quand même.
    atelier.faire({ op: 'verrouiller', tranche: MELODIE, pas: 2, cible: 'macro.valeur', valeur: 10 });
    d.laisser(0);
    d.jouer(...tenant('CLIP STOP', ...pad(0, 2)));
    expect(pasDe(MELODIE, 2)?.verrous).toEqual({});
  });

  it('chaque sorte de piste : la case du pad est celle de l’écran', async () => {
    const d = await monter();
    lieux.choisirPiste(BATTERIE);
    d.laisser(0);
    d.jouer(...pad(5, 1));
    expect(du(frappe(5, 1), 'frappe.actif')).toBe(1);
    // La Basse : six degrés, de la fondamentale en bas à l'octave.
    lieux.choisirPiste(BASSE);
    // Les lumières de la Basse arrivent au lot suivant : la frappe d'avant est partie tout de suite (S412).
    d.laisser(40);
    const vide = [1, 2, 3, 4, 5, 6, 7].find((k) => !d.lampes.apc.has(k) && [0, 1, 2, 3, 4, 5].every((r) => !d.lampes.apc.has(r * 8 + k))) ?? 0; // prettier-ignore
    d.laisser(100);
    d.jouer(...pad(7, vide));
    expect([du(pasDe(BASSE, vide), 'pas.actif'), du(pasDe(BASSE, vide), 'pas.degre')]).toEqual([1, 0]);
    for (const tranche of [ACCORDS, ARPEGE, ACIDE]) {
      lieux.choisirPiste(tranche);
      d.laisser(100);
      const image = d.m.compo.image;
      const libre = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => image.grille?.notes.every((n) => k < n.pas || k >= n.pas + n.duree)); // prettier-ignore
      if (libre === undefined) continue;
      d.jouer(...pad(7, libre));
      expect(du(pasDe(tranche, libre), 'pas.actif'), `tranche ${tranche}`).toBe(1);
    }
  });

  it('en « Toutes », les pads tiennent huit notes de la gamme, et y écrivent', async () => {
    const d = await monter();
    const avant = d.m.compo.image.grille;
    ecriture.choisirLesNotes(1);
    d.laisser(0);
    expect(ecriture.vue.rangees).toBe(13);
    expect(d.m.compo.image.grille).toEqual(avant);
    // La deuxième rangée depuis le haut est A#, pas le demi-ton sous B.
    d.jouer(...pad(1, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.note')).toBe(82);
    ecriture.choisirLesNotes(0);
  });

  it('poser_note : tenir un pas et jouer une touche ; un pas neuf, sa note et un verrou ne font qu’une annulation', async () => {
    const d = await monter();
    d.jouer(minilab.molette(0, 60));
    await dUnCoup(
      () => {
        d.jouer(apc.pad(0, 2));
        d.laisser(2000);
        d.touche(71, 50);
        d.laisser(2000);
        d.jouer(minilab.molette(0, 90), minilab.molette(0, 100), apc.lever(0, 2));
      },
      () => {
        const p = pasDe(MELODIE, 2);
        expect([du(p, 'pas.note'), du(p, 'pas.velocite')]).toEqual([71, 50]);
        expect(Object.keys(p?.verrous ?? {})).toEqual(['macro.valeur']);
      },
    );
    // À la batterie, la touche est la note de cette frappe (S330) : elle arrive telle quelle, et n'ajoute aucun fût.
    lieux.choisirPiste(BATTERIE);
    d.laisser(40);
    expect(du(frappe(0, 1), 'frappe.actif')).toBe(0);
    await dUnCoup(
      () => {
        d.jouer(apc.pad(0, 1));
        d.laisser(2000);
        d.jouer(minilab.touche(71, 61), minilab.touche(71, 0), minilab.touche(60, 61), minilab.touche(60, 0));
        const grave = frappe(0, 1)?.verrous['fut_huit.accord'];
        d.jouer(minilab.touche(71, 61), minilab.touche(71, 0), apc.lever(0, 1));
        // Onze demi-tons de plus que le do.
        expect(Number(frappe(0, 1)?.verrous['fut_huit.accord']) - Number(grave)).toBeCloseTo(11);
      },
      () => {
        expect([0, 1].map((f) => du(frappe(f, 1), 'frappe.actif'))).toEqual([1, 0]);
        expect(Object.keys(frappe(0, 1)?.verrous ?? {})).toEqual(['fut_huit.accord']);
      },
    );
  });

  it('verrouiller : tenir un pas et tourner une molette ne change que ce pas ; elle se montre tenue', async () => {
    const d = await monter();
    const macro = valeur(MELODIE, 'macro.valeur');
    d.jouer(minilab.molette(0, 60), apc.pad(3, 6));
    await dUnCoup(
      () => d.jouer(minilab.molette(0, 70), minilab.molette(0, 80)),
      () => {
        expect(pasDe(MELODIE, 6)?.verrous['macro.valeur']).toBeGreaterThan(macro);
        expect(valeur(MELODIE, 'macro.valeur')).toBe(macro);
        expect(lieux.manettes.molettes).toEqual([0]);
      },
    );
    d.laisser(900);
    expect(lieux.manettes.molettes).toEqual([]);
  });

  it('choisir_pas : SELECT et des pads ; une touche, une molette les changent tous, d’une annulation', async () => {
    const d = await monter();
    d.jouer(minilab.molette(1, 40), tenir('SELECT'), ...pad(3, 0));
    // Un seul pas choisi l'est déjà : le suivant s'y ajoute.
    expect([ecriture.choisis, d.m.compo.image.choisis]).toEqual([[0], [{ pas: 0, rangee: 4 }]]);
    d.jouer(...pad(5, 3), ...pad(3, 6));
    expect(ecriture.choisis).toEqual([0, 3, 6]);
    await dUnCoup(
      () => d.touche(78, 33),
      () => expect([0, 3, 6].map((k) => du(pasDe(MELODIE, k), 'pas.velocite'))).toEqual([33, 33, 33]),
    );
    await dUnCoup(
      () => d.jouer(minilab.molette(1, 80)),
      () => expect([0, 3, 6].every((k) => 'macro.valeur@1' in (pasDe(MELODIE, k)?.verrous ?? {}))).toBe(true),
    );
    d.jouer(lacher('SELECT'));
    d.laisser(100);
    expect(ecriture.choisis).toEqual([0, 3, 6]);
    expect(d.lampes.apc.has(lampeADroite('SELECT'))).toBe(true);
    // Seul, SELECT les oublie.
    d.jouer(...tenant('SELECT'));
    d.laisser(100);
    expect([ecriture.choisis, lieux.pasTenu]).toEqual([[], null]);
    expect(d.lampes.apc.has(lampeADroite('SELECT'))).toBe(false);
  });

  it('les pas choisis s’oublient quand la piste change ; le pas qu’on tient n’en est pas un', async () => {
    const d = await monter();
    d.jouer(...tenant('SELECT', ...pad(3, 0), ...pad(5, 3)));
    d.jouer(...place(2));
    expect([ecriture.choisis, d.m.compo.image.choisis]).toEqual([[], []]);
    d.jouer(...place(4), apc.pad(3, 6), minilab.molette(0, 3), apc.lever(3, 6), ...pad(0, 2));
    d.laisser(100);
    // Posé, tenu à l'écran, mais pas choisi : le pad reprend sa teinte.
    expect([ecriture.choisis, d.m.compo.image.choisis]).toEqual([[2], []]);
    expect(d.lampes.apc.has(lampeADroite('SELECT'))).toBe(false);
  });

  it('page : les huit pas des pads, la mesure de l’écran et ses coins vont ensemble, dans les deux sens', async () => {
    const d = await monter();
    d.jouer(...avecShift('►'));
    expect([ecriture.page, lieux.mesure, ecriture.pads?.c0]).toEqual([1, 0, 8]);
    d.jouer(...avecShift('►'));
    expect([ecriture.page, lieux.mesure]).toEqual([2, 1]);
    ecriture.regarder(3);
    d.laisser(0);
    expect(d.m.compo.image.page).toBe(6);
    d.jouer(...avecShift('◄'));
    expect(ecriture.page).toBe(5);
  });

  it('après la fin du motif, les pads tiennent les pas que l’écran redit, et ses coins les entourent', async () => {
    const d = await monter();
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 16);
    ecriture.regarder(3);
    d.laisser(100);
    expect([ecriture.page, ecriture.pads]).toEqual([0, { c0: 0, c1: 7, r0: 0, r1: 7 }]);
    expect(d.lampes.apc.has(4 * 8)).toBe(true);
    d.jouer(...avecShift('◄'));
    // La première page : rien avant elle, et surtout pas un motif doublé.
    expect(valeur(MELODIE, 'motif.longueur')).toBe(16);
    d.jouer(...pad(0, 2));
    expect([du(pasDe(MELODIE, 2), 'pas.actif'), lieux.mesure]).toEqual([1, 3]);
  });

  it('octave : la grille monte d’une octave ; sur deux octaves, les pads passent de l’une à l’autre', async () => {
    const d = await monter();
    const { bas } = ecriture.grille;
    d.jouer(...avecShift('▲'));
    expect([ecriture.grille.bas, ecriture.premiereRangee]).toEqual([bas + 7, 0]);
    d.jouer(...avecShift('▼'));
    modes.mesurer(2560, 1440);
    d.laisser(0);
    expect([d.m.compo.image.grille?.rangees, d.m.compo.image.grille?.premiere]).toEqual([15, 0]);
    d.jouer(...avecShift('▲'));
    expect([ecriture.premiereRangee, d.m.compo.image.grille?.premiere]).toEqual([7, 7]);
    // Le pad du haut à gauche est la note du haut de l'écran.
    d.jouer(...pad(0, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.note')).toBe(ecriture.grille.notesDesRangees[0]);
    // La Basse n'a pas d'octave : rien ne lève, rien ne bouge.
    lieux.choisirPiste(BASSE);
    d.laisser(0);
    d.jouer(...avecShift('▲'));
  });

  it('couper_fut : MUTE et un pad de la batterie', async () => {
    const d = await monter();
    lieux.choisirPiste(BATTERIE);
    d.laisser(0);
    await dUnCoup(
      () => d.jouer(...tenant('MUTE', ...pad(1, 0))),
      () => {
        expect([0, 1, 2].map((f) => ecriture.estCoupe(f))).toEqual([false, true, false]);
        expect(d.m.compo.image.kit?.futs[1]?.coupe).toBe(true);
      },
    );
  });
});

describe('les pistes', () => {
  it('choisir : le bouton d’une place, et la molette avec Shift ; le clavier suit, les tranches de plus aussi', async () => {
    const d = await monter();
    const clavier = (): number | undefined => d.pont.envoyes.findLast((x) => x.type === 'midi_piste')?.tranche;
    d.jouer(...place(6));
    d.laisser(100);
    expect([atelier.piste, clavier()]).toEqual([ACIDE, ACIDE]);
    expect([4, 6].map((n) => d.lampes.apc.has(lampeDeLaPlace(n)))).toEqual([false, true]);
    expect(d.lampes.ecran).toContain('Acide');
    d.jouer(minilab.centrale(-1, true));
    d.laisser(100);
    expect([atelier.piste, clavier()]).toEqual([BATTERIE, BATTERIE]);
  });

  it('couper, isoler : la valeur à atteindre, pas une bascule ; sur une piste de plus aussi', async () => {
    const d = await monter();
    await dUnCoup(
      () => d.jouer(...tenant('MUTE', ...place(6))),
      () => expect([estCoupee(ACIDE), estCoupee(BATTERIE), valeur(BATTERIE, 'fut_jeu.muet', 3)]).toEqual([true, false, 0]), // prettier-ignore
    );
    await dUnCoup(
      () => d.jouer(...tenant('SOLO', ...place(6))),
      () => expect([estSeule(ACIDE), estSeule(BATTERIE)]).toEqual([true, false]),
    );
    // Un fût écouté seul : la batterie l'est, et SOLO la rend toute.
    atelier.regler({ tranche: BATTERIE, rang: 2, id: 'fut_jeu.solo' }, 1);
    d.laisser(0);
    d.jouer(...tenant('SOLO', ...place(5)));
    expect([estSeule(BATTERIE), valeur(BATTERIE, 'fut_jeu.solo', 2)]).toEqual([false, 0]);
    // Plusieurs d'un coup, puis rendues.
    d.jouer(...tenant('MUTE', ...place(1), ...place(2)));
    expect([ACCORDS, BASSE].map(estCoupee)).toEqual([true, true]);
    d.jouer(...tenant('MUTE', ...place(1), ...place(2)));
    expect([ACCORDS, BASSE].map(estCoupee)).toEqual([false, false]);
  });

  it('vider, puis retirer_piste : CLIP STOP et une piste, deux fois', async () => {
    const d = await monter();
    await dUnCoup(
      () => d.jouer(...tenant('CLIP STOP', ...place(6))),
      () => expect([motifVide(atelier.projet, ACIDE), atelier.placeDe(ACIDE)]).toEqual([true, 6]),
    );
    d.jouer(...tenant('CLIP STOP', ...place(6)));
    await dUnCoup(
      () => d.jouer(...tenant('CLIP STOP', ...place(6))),
      () => expect(atelier.placeDe(ACIDE)).toBeNull(),
    );
  });

  it('demander, sorte, creer, son, garder_son : une piste de plus, à la molette', async () => {
    const d = await monter();
    const avant = atelier.projet;
    d.jouer(...place(7));
    d.laisser(100);
    expect([lieux.feuille?.nom, bande.nouvelle]).toEqual(['piste', { place: 7, sorte: 'melodie' }]);
    expect(d.lampes.apc.get(lampeDeLaPlace(7))?.[1]).toBe(2);
    expect(d.lampes.ecran).toContain(placeNeuve(7));
    // Jusqu'au bout : une batterie de plus, puis la sorte d'avant.
    d.jouer(...Array.from({ length: 5 }, () => minilab.centrale(-1)));
    expect(bande.nouvelle?.sorte).toBe('batterie');
    d.jouer(minilab.centrale(1));
    expect(bande.nouvelle?.sorte).toBe('basse');
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await attendre();
    d.laisser(100);
    expect([lieux.feuille, atelier.piste, atelier.placeDe(9), sorteDe(atelier.projet, 9)]).toEqual([null, 9, 7, 'basse']); // prettier-ignore
    expect(d.lampes.apc.get(lampeDeLaPlace(7))?.[1]).toBe(1);
    // Tourner encore : ses sons, sans rien écrire ; appuyer garde.
    const cree = atelier.projet;
    d.jouer(minilab.centrale(1));
    await attendre();
    expect(atelier.projet).toBe(cree);
    const nom = atelier.essai?.pistes[9]?.son.nom ?? '';
    expect(nom).not.toBe(cree.pistes[9]?.son.nom);
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await attendre();
    expect(atelier.projet.pistes[9]?.son.nom).toBe(nom);
    atelier.annuler();
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  });

  it('demander : represser la place y renonce, choisir une piste aussi', async () => {
    const d = await monter();
    d.jouer(...place(8), ...place(8));
    expect(bande.nouvelle).toBeNull();
    d.jouer(...place(8), ...place(1));
    expect([bande.nouvelle, atelier.piste]).toEqual([null, ACCORDS]);
  });

  it('sans aucune piste : rien ne lève, une place demande la première', async () => {
    const d = await monter();
    for (const t of [...atelier.places]) atelier.faire({ op: 'retirer_piste', tranche: t });
    d.laisser(100);
    expect([d.m.compo.image.choisie, d.m.compo.image.grille]).toEqual([null, null]);
    d.jouer(...pad(0, 0), minilab.molette(0, 3), minilab.molette(0, 90), minilab.centrale(1), apc.fader(0, 3), apc.fader(0, 100)); // prettier-ignore
    d.jouer(...avecShift('►'), ...tenant('CLIP STOP', ...place(1)), ...place(1), minilab.pousser());
    await attendre();
    expect(atelier.places).toHaveLength(1);
  });
});

describe('les faders et les molettes', () => {
  it('regler : un fader se reprend au passage, et se montre tenu tant qu’il mène ; un repos commence un autre geste', async () => {
    const d = await monter();
    const avant = atelier.projet;
    const depart = valeur(BASSE, 'tranche.volume');
    d.jouer(apc.fader(1, 0));
    expect([valeur(BASSE, 'tranche.volume'), bande.tenus]).toEqual([depart, []]);
    d.jouer(apc.fader(1, 127), apc.fader(1, 110));
    expect(valeur(BASSE, 'tranche.volume')).not.toBe(depart);
    expect(bande.tenus).toEqual([1]);
    d.jouer(apc.fader(8, 0), apc.fader(8, 127));
    expect([valeur(GENERAL, 'tranche.volume') !== 0, bande.tenus]).toEqual([true, [1, 8]]);
    d.laisser(900);
    expect(bande.tenus).toEqual([]);
    atelier.annuler();
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  });

  it('banque : VOLUME, PAN, SEND deux fois, DEVICE ; une piste de plus a son fader', async () => {
    const d = await monter();
    for (const [nom, banque, id] of [
      ['PAN', 'panos', 'tranche.pano'],
      ['SEND', 'echo', 'tranche.envoi_echo'],
      ['SEND', 'reverbe', 'tranche.envoi_reverbe'],
      ['VOLUME', 'volumes', 'tranche.volume'],
    ] as const) {
      d.jouer(...avecShift(nom));
      expect(bande.banque).toBe(banque);
      await dUnCoup(
        () => d.jouer(apc.fader(5, 0), apc.fader(5, 127), apc.fader(5, 50)),
        () => expect(valeur(ACIDE, id)).toBe(bande.fader(6)?.valeur),
      );
    }
  });

  it('la molette d’un son ne le fait pas sauter quand on change de piste', async () => {
    const d = await monter();
    d.jouer(minilab.molette(2, 100));
    d.jouer(...place(2));
    const depart = valeur(BASSE, 'macro.valeur', 2);
    d.jouer(minilab.molette(2, 101));
    expect(Math.abs(valeur(BASSE, 'macro.valeur', 2) - depart)).toBeLessThan(5);
  });
});

describe('le morceau et le live', () => {
  it('annuler, refaire : CLIP STOP seul, et avec Shift', async () => {
    const d = await monter();
    const avant = atelier.projet;
    d.jouer(...pad(0, 2));
    const apres = atelier.projet;
    d.jouer(...tenant('CLIP STOP'));
    expect(atelier.projet).toEqual(avant);
    d.jouer(...avecShift('CLIP STOP'));
    expect(atelier.projet).toEqual(apres);
  });

  it('lire, arreter : STOP ALL ; stop et lecture du MiniLab', async () => {
    const d = await monter();
    d.partis('transport');
    d.jouer(...tenant('STOP ALL'));
    expect(d.partis('transport')).toMatchObject([{ lecture: 1 }]);
    d.jouer(minilab.shiftPad(5));
    expect(d.partis('transport')).toMatchObject([{ lecture: 0 }]);
    d.jouer(minilab.shiftPad(6));
    expect(d.partis('transport')).toMatchObject([{ lecture: 1 }]);
  });

  it('garder : ce qu’on vient de jouer, sur la piste du clavier d’abord, sans quitter celle de l’écran', async () => {
    const d = await monter();
    const jouer = (tranche: number): void =>
      d.pont.dire([
        { type: 'note_jouee', tranche, note: 78, velocite: 90, midi: 1, lecture: 1, pas_morceau: 5 },
        { type: 'note_jouee', tranche, note: 78, velocite: 0, midi: 1, lecture: 1, pas_morceau: 6 },
      ]);
    jouer(MELODIE);
    d.laisser(100);
    expect(d.lampes.apc.has(lampeADroite('REC ARM'))).toBe(true);
    await dUnCoup(
      () => d.jouer(...tenant('REC ARM')),
      () => expect(du(pasDe(MELODIE, 5), 'pas.note')).toBe(78),
    );
    d.m.regler({ clavier: 'melodie' });
    lieux.choisirPiste(BATTERIE);
    jouer(MELODIE);
    d.laisser(0);
    d.jouer(minilab.shiftPad(7));
    expect([du(pasDe(MELODIE, 5), 'pas.note'), atelier.piste]).toEqual([78, BATTERIE]);
  });

  it('aller : Shift et le pad 4, dans les deux sens', async () => {
    const d = await monter();
    d.jouer(minilab.shiftPad(4));
    expect(modes.mode).toBe('live');
    d.jouer(minilab.shiftPad(4));
    expect(modes.mode).toBe('compo');
  });

  it('scene, lancer : en Live, les pads sont la matrice, la droite lance ; une piste de plus y a sa colonne', async () => {
    const d = await monter();
    modes.aller('live');
    d.laisser(100);
    const scene = (tranche: number, rang: number): number => {
      const id = reglageDeScene(tranche);
      return id === null ? -1 : atelier.valeur(auMorceau(id, rang));
    };
    for (const [tranche, colonne] of [[BASSE, 1], [ACIDE, 5]] as const) {
      const avant = scene(tranche, 0);
      expect(d.lampes.apc.has(56 + colonne)).toBe(avant !== 0);
      await dUnCoup(
        () => d.jouer(...pad(0, colonne)),
        () => expect(scene(tranche, 0)).toBe(1 - avant),
      );
    } // prettier-ignore
    d.partis('lire_deroule');
    d.jouer(apc.droite(3));
    expect(d.partis('lire_deroule')).toEqual([{ type: 'lire_deroule', scene: 3, mesure: 0 }]);
    // Aucun moteur ne répond ici : passé un instant, on n'est toujours pas parti.
    d.laisser(200);
    d.jouer(minilab.pad('B', 1), minilab.lever('B', 1));
    expect(d.partis('lire_deroule')).toEqual([{ type: 'lire_deroule', scene: 1, mesure: 0 }]);
  });

  it('tenir, doser : les pads A et leur pression, les quatre faders ; rien ne s’annule', async () => {
    const d = await monter();
    const avant = atelier.aAnnuler;
    d.jouer(minilab.pad('A', 3));
    expect([live.tenus, live.doses.hachoir]).toEqual([['hachoir'], 0.5]);
    d.jouer(minilab.pression(3, 127));
    expect(live.doses.hachoir).toBe(1);
    d.jouer(minilab.lever('A', 3), minilab.fader(1, 0), minilab.fader(1, 64));
    expect([live.tenus, live.doses.echo]).toEqual([[], 64 / 127]);
    expect(atelier.aAnnuler).toBe(avant);
  });

  it('note, fut : la vue Notes joue la gamme de la piste choisie, ou ses fûts', async () => {
    const d = await monter();
    d.jouer(...tenant('NOTE'), apc.pad(4, 0), apc.pad(4, 2));
    expect(atelier.jeu.notes).toEqual([59, 63]);
    d.jouer(apc.lever(4, 0), apc.lever(4, 2));
    expect(atelier.jeu.notes).toEqual([]);
    d.partis('frappe');
    // Un kit : une rangée par fût, quatre forces à gauche ; à droite, tenus, ses roulements (S330).
    d.jouer(...place(5), ...pad(2, 0), ...pad(0, 3));
    expect(d.partis('frappe')).toMatchObject([
      { fut: 2, velocite: 40 },
      { fut: 0, velocite: 127 },
    ]);
    d.partis('fut_rouler');
    d.jouer(...pad(2, 7));
    expect(d.partis('fut_rouler')).toMatchObject([
      { tranche: BATTERIE, fut: 2, pas: 4 },
      { tranche: BATTERIE, fut: 2, pas: 0 },
    ]);
  });

  it('envoyer, rallumer : Shift et NOTE rendent les pads à l’app, et tout se rallume', async () => {
    const d = await monter();
    const allumes = d.lampes.apc.size;
    d.lampes.couper('apc');
    d.jouer(...avecShift('DRUM'));
    d.laisser(100);
    expect(d.lampes.apc.size).toBe(allumes);
  });
});

describe('devant un tiroir ou une feuille, chacun garde son rôle', () => {
  /** Un pad écrit, une molette règle, un fader mixe, une place choisit. */
  function toutMarche(d: Monte): void {
    const avant = atelier.projet;
    d.jouer(...pad(0, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.actif')).toBe(1);
    const macro = valeur(MELODIE, 'macro.valeur', 4);
    d.jouer(minilab.molette(4, 20), minilab.molette(4, 60));
    expect(valeur(MELODIE, 'macro.valeur', 4)).toBeGreaterThan(macro);
    const volume = valeur(BASSE, 'tranche.volume');
    d.jouer(apc.fader(1, 0), apc.fader(1, 127));
    expect(valeur(BASSE, 'tranche.volume')).toBeGreaterThan(volume);
    for (let i = 0; i < 3; i++) atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  }

  it('le son en grand : il suit la piste qu’on choisit', async () => {
    const d = await monter();
    modes.ouvrirTiroir('son');
    d.laisser(0);
    toutMarche(d);
    d.jouer(...place(2));
    expect([modes.tiroir, atelier.piste]).toEqual(['son', BASSE]);
  });

  it('les accords : l’accord choisi ne bouge pas, tiroir ouvert ou refermé', async () => {
    const d = await monter();
    lieux.choisirAccord(2);
    modes.ouvrirTiroir('accords');
    d.laisser(0);
    toutMarche(d);
    expect([modes.tiroir, lieux.accord]).toEqual(['accords', 2]);
    // Refermé, l'accord reste posé : le pas pris d'un pad se montre quand même dans la grille.
    modes.fermerTiroir();
    d.jouer(apc.pad(0, 2));
    expect([lieux.accord, lieux.pasTenu?.pas]).toEqual([2, 2]);
  });

  it('le mixage', async () => {
    const d = await monter();
    modes.deplierLeMixage();
    d.laisser(0);
    expect(modes.mixageDeplie).toBe(true);
    toutMarche(d);
  });

  it('« Nouvelle piste » : la molette et l’appui sont à elle, le reste ne change pas', async () => {
    const d = await monter();
    d.jouer(...place(7));
    toutMarche(d);
    d.jouer(minilab.centrale(-1));
    expect([bande.nouvelle?.sorte, atelier.essai]).toEqual(['arpege', null]);
  });

  it('la feuille des sons : la molette écoute le suivant, l’appui le garde', async () => {
    const d = await monter();
    lieux.ouvrir('sons-complet');
    d.laisser(0);
    toutMarche(d);
    d.jouer(minilab.centrale(1));
    await attendre();
    expect(sonotheque.ecoute).not.toBeNull();
    await dUnCoup(async () => {
      d.jouer(minilab.pousser());
      await attendre();
    }, () => expect(sonotheque.ecoute).toBeNull()); // prettier-ignore
  });
});

describe('partir et revenir', () => {
  it('débranchés en plein geste : ni note tenue, ni effet, ni fader, ni pad allumé ; rebranchés, tout se rallume', async () => {
    const d = await monter();
    const [montre, ecran] = [new Map(d.lampes.apc), d.lampes.ecran];
    d.jouer(
      apc.shift(),
      minilab.pad('A', 5),
      minilab.molette(3, 40),
      apc.fader(1, 0),
      apc.fader(1, 127),
      apc.pad(3, 0),
    );
    d.jouer(...place(7));
    expect([live.tenus, bande.tenus, lieux.manettes.molettes]).toEqual([['flanger'], [1], [3]]);
    atelier.annuler();
    const avant = atelier.projet;
    d.brancher();
    expect([live.tenus, bande.tenus, lieux.manettes.molettes]).toEqual([[], [], []]);
    expect([lieux.manettes.apc, lieux.manettes.minilab, lieux.manettes.reperes]).toEqual([false, false, false]);
    d.laisser(1000);
    expect(atelier.projet).toBe(avant);
    lieux.fermer();
    lieux.choisirPiste(MELODIE);
    d.brancher('apc', 'minilab');
    // Shift, tenu au départ, ne l'est plus : les places se choisissent.
    expect([new Map(d.lampes.apc), d.lampes.ecran]).toEqual([montre, ecran]);
    d.jouer(...tenant('NOTE'), apc.pad(4, 0));
    expect(atelier.jeu.notes).toHaveLength(1);
    d.brancher('minilab');
    expect(atelier.jeu.notes).toEqual([]);
  });

  it('une piste demandée survit au débranchement : la souris la finit, l’appareil revenu la montre', async () => {
    const d = await monter();
    d.jouer(...place(7));
    d.brancher();
    expect(bande.nouvelle?.place).toBe(7);
    d.brancher('apc');
    expect(d.lampes.apc.get(lampeDeLaPlace(7))?.[1]).toBe(2);
  });

  it('un moteur qui tombe rend tout ; le suivant réapprend tout', async () => {
    const d = await monter();
    const montre = new Map(d.lampes.apc);
    d.jouer(minilab.pad('A', 0));
    d.pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect([live.tenus, lieux.manettes.apc]).toEqual([[], false]);
    d.lampes.couper('apc');
    d.pont.demarrer('arrete');
    d.brancher('apc', 'minilab');
    expect(new Map(d.lampes.apc)).toEqual(montre);
  });

  it('pendant l’écoute d’un projet de la DS, rien ne s’écrit', async () => {
    const d = await monter();
    const avant = atelier.projet;
    atelier.ecouter({ cle: 'x', projet: MORCEAU, sds: new Uint8Array() });
    d.jouer(...pad(0, 2), ...tenant('MUTE', ...place(1)), ...tenant('CLIP STOP', ...place(2)), ...tenant('CLIP STOP'));
    expect(atelier.projet).toBe(avant);
    atelier.finirEcoute();
  });
});

describe('n’importe quoi, dans n’importe quel ordre', () => {
  it.each([1, 2, 3, 4])(
    'graine %i : rien ne lève, et débranchés, rien ne reste tenu ni allumé',
    async (graine) => {
      const d = await monter();
      let x = graine * 7919;
      const hasard = (n: number): number => (x = (x * 48271) % 2147483647) % n;
      const v = (): number => hasard(128);
      const gestes: readonly (() => void)[] = [
        () => d.jouer(apc.pad(hasard(8), hasard(8))),
        () => d.jouer(apc.lever(hasard(8), hasard(8))),
        () => d.jouer(...place(1 + hasard(8))),
        () => d.jouer(apc.droite(hasard(8))),
        () => d.jouer(['apc-c', [0x80, 0x70 + hasard(8), 0]]),
        () => d.jouer(apc.shift(hasard(2) === 0)),
        () => d.jouer(apc.fader(hasard(9), v()), apc.fader(hasard(9), v())),
        () => d.jouer(minilab.molette(hasard(8), v()), minilab.molette(hasard(8), v())),
        () => d.jouer(minilab.fader(hasard(4), v())),
        () => d.jouer(minilab.pad(hasard(2) === 0 ? 'A' : 'B', hasard(8))),
        () => d.jouer(minilab.lever('A', hasard(8)), minilab.pression(hasard(8), v())),
        () => d.jouer(minilab.centrale(hasard(2) * 2 - 1, hasard(3) === 0)),
        () => d.jouer(minilab.pousser(hasard(2) === 0), minilab.shiftPad(4 + hasard(5))),
        () => d.jouer(['mini', [0xb0, v(), v()]], ['apc-c', [0x90, v(), v()]], ['apc-n', [0x90, v(), v()]]),
        () => {
          // Une touche se lève toujours : débranché, c'est le moteur qui le dit.
          const note = v();
          d.touche(note, v());
          d.touche(note, 0);
        },
        () => lieux.choisirPiste(atelier.places[hasard(Math.max(atelier.places.length, 1))] ?? 0),
        () =>
          atelier.faire({
            op: 'regler',
            adresse: { tranche: atelier.piste, rang: 0, id: 'motif.division' },
            valeur: hasard(5),
          }),
        () => ecriture.regarder(hasard(4)),
        () => modes.mesurer(hasard(2) === 0 ? 1440 : 2560, hasard(2) === 0 ? 900 : 1440),
        // Tout ce qui est tenu se rend, de temps en temps (comme le faisait le changement de fenêtre).
        () =>
          hasard(4) === 0
            ? atelier.jeu.toutLacher()
            : modes.ouvrirTiroir(['son', 'accords', 'mixage'][hasard(3)] ?? 'son'),
        () => d.brancher(...(['apc', 'minilab'] as const).filter(() => hasard(4) > 0)),
      ];
      for (let k = 0; k < 700; k++) {
        // Un projet sans piste ne se règle pas : la souris ne le ferait pas non plus.
        if (atelier.places.length === 0) await atelier.ouvrirImporte(MORCEAU);
        gestes[hasard(gestes.length)]?.();
        if (hasard(5) === 0) d.laisser(hasard(300));
        if (hasard(20) === 0) await attendre();
      }
      await attendre();
      // Ce qui attendait de partir part avant qu'on débranche : ensuite, plus rien ne doit s'allumer.
      d.laisser(1000);
      d.brancher();
      d.laisser(1000);
      expect([atelier.jeu.notes, atelier.jeu.futs, live.tenus, bande.tenus]).toEqual([[], [], [], []]);
      expect([d.lampes.apc.size, d.lampes.minilab.size]).toEqual([0, 0]);
      expect(lieux.manettes).toMatchObject({ apc: false, minilab: false, reperes: false });
      modes.aller('compo');
      d.brancher('apc', 'minilab');
      expect(d.lampes.apc.get(lampeDeLaPlace(atelier.placeDe(atelier.piste) ?? 1))?.[1] ?? 1).toBe(1);
    },
    60_000,
  );
});

describe('les lumières et les repères', () => {
  it('seulement ce qui a changé ; ce que fait la souris s’y voit aussi', async () => {
    const d = await monter();
    const avant = d.lampes.messages;
    d.laisser(500);
    expect(d.lampes.messages).toBe(avant);
    d.jouer(apc.pad(0, 2));
    d.laisser(100);
    // Le pad, blanc ; CLIP STOP n'a pas de lumière à lui.
    expect(d.lampes.messages - avant).toBe(1);
    lieux.choisirPiste(BASSE);
    d.laisser(100);
    expect(d.lampes.apc.has(lampeDeLaPlace(2))).toBe(true);
  });

  it('les coins blancs de la grille se taisent quand les pads montrent les notes, ou les scènes', async () => {
    const d = await monter();
    expect(lieux.manettes).toMatchObject({ apc: true, minilab: true, reperes: true, pads: true });
    d.jouer(...tenant('NOTE'));
    expect(lieux.manettes).toMatchObject({ reperes: true, pads: false });
    d.jouer(...tenant('DRUM'));
    expect(lieux.manettes.pads).toBe(true);
    modes.aller('live');
    d.laisser(0);
    expect(lieux.manettes.pads).toBe(false);
    d.m.montrerLesReperes(false);
    d.laisser(0);
    expect(lieux.manettes.reperes).toBe(false);
  });

  it('les pages Contrôleurs lisent les rôles sans lever', async () => {
    const d = await monter();
    const lire = (): void => {
      const image = d.m.compo.image;
      for (const a of ['apc', 'minilab'] as const) expect(pages.lumieresDe(a, image)).toBeInstanceOf(Array);
      expect(pages.fadersApc(image)).toHaveLength(9);
      expect(pages.molettes(image)).toHaveLength(8);
      expect(pages.fadersMinilab(image)).toHaveLength(4);
      pages.ecranDe(image);
    };
    for (const tranche of [...atelier.places]) {
      lieux.choisirPiste(tranche);
      d.jouer(apc.pad(7, 0));
      lire();
      expect(pages.padsTenus()).toEqual([]); // celles de l'app, pas de cet essai
      expect(d.m.compo.etat.apc.tenus).toHaveProperty('pad 0');
      d.jouer(apc.lever(7, 0), ...tenant('NOTE'), apc.pad(1, 1));
      lire();
      d.jouer(apc.lever(1, 1), ...tenant('DRUM'));
    }
    expect([d.m.compo.etat.apc.branche, d.m.compo.etat.minilab.branche]).toEqual([true, true]);
  });
});

describe('les décisions qui attendaient l’essai de S111', () => {
  it('les boutons de droite de l’APC font ce qui est imprimé, sans Shift ; la page passe sous Shift', async () => {
    const d = await monter();
    // Le premier bouton de droite était la page 1 : il annule.
    d.jouer(...pad(0, 2));
    d.jouer(...tenant('CLIP STOP'));
    expect([du(pasDe(MELODIE, 2), 'pas.actif'), ecriture.page]).toEqual([0, 0]);
    d.jouer(...avecShift('►'));
    expect(ecriture.page).toBe(1);
  });

  it('► au bout du motif le double, d’une annulation, et les pads montrent la copie ; pas au-delà de 64 pas', async () => {
    const d = await monter();
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 16);
    d.laisser(0);
    d.jouer(...avecShift('►'));
    expect([valeur(MELODIE, 'motif.longueur'), ecriture.page]).toEqual([16, 1]);
    await dUnCoup(
      () => d.jouer(...avecShift('►')),
      () => {
        expect([valeur(MELODIE, 'motif.longueur'), ecriture.page, lieux.mesure]).toEqual([32, 2, 1]);
        expect(du(pasDe(MELODIE, 16), 'pas.note')).toBe(du(pasDe(MELODIE, 0), 'pas.note'));
      },
    );
    atelier.regler({ tranche: MELODIE, rang: 0, id: 'motif.longueur' }, 64);
    d.laisser(0);
    const plein = atelier.projet;
    for (let i = 0; i < 9; i++) d.jouer(...avecShift('►'));
    expect([atelier.projet, ecriture.page]).toEqual([plein, 7]);
  });

  it('le rôle des boutons du bas est dit à l’écran : tenu, gardé par Shift, et couper en Live', async () => {
    const d = await monter();
    const bas = (): unknown => lieux.manettes.bas;
    expect(bas()).toEqual({ role: 'choisir', garde: false });
    d.jouer(tenir('MUTE'));
    expect(bas()).toEqual({ role: 'couper', garde: false });
    d.jouer(lacher('MUTE'), tenir('CLIP STOP'));
    expect(bas()).toEqual({ role: 'effacer', garde: false });
    d.jouer(lacher('CLIP STOP'), ...avecShift('SOLO'));
    expect(bas()).toEqual({ role: 'isoler', garde: true });
    d.jouer(...avecShift('SELECT'));
    expect(bas()).toEqual({ role: 'choisir', garde: false });
    modes.aller('live');
    d.laisser(0);
    expect(bas()).toEqual({ role: 'couper', garde: false });
  });

  it('CLIP STOP seul annule quand on le lâche, pas à l’appui', async () => {
    const d = await monter();
    d.jouer(...pad(0, 2));
    const pose = atelier.projet;
    d.jouer(tenir('CLIP STOP'));
    expect(atelier.projet).toBe(pose);
    d.jouer(lacher('CLIP STOP'));
    expect(atelier.projet).toEqual(MORCEAU);
  });

  it('une piste demandée plus loin que la première place libre va à la première libre', async () => {
    const d = await monter();
    d.jouer(...place(8), minilab.pousser(), minilab.pousser(false));
    await attendre();
    expect([atelier.placeDe(9), atelier.piste]).toEqual([7, 9]);
  });

  it('« Macros » : le fader de la place 3 est la troisième macro de la piste choisie', async () => {
    const d = await monter();
    d.jouer(...avecShift('DEVICE'));
    await dUnCoup(
      () => d.jouer(apc.fader(2, 0), apc.fader(2, 127), apc.fader(2, 90)),
      () => {
        expect(valeur(MELODIE, 'macro.valeur', 2)).toBe(bande.fader(3)?.valeur);
        expect(bande.tenus).toEqual([2]);
      },
    );
  });

  it('en Live, les boutons du bas coupent d’un doigt', async () => {
    const d = await monter();
    modes.aller('live');
    d.laisser(0);
    d.jouer(...place(2));
    expect([estCoupee(BASSE), atelier.piste]).toEqual([true, MELODIE]);
  });

  it('aucun fût sur les pads du MiniLab, aucune tranche de piste sur ses faders', async () => {
    const d = await monter();
    lieux.choisirPiste(BATTERIE);
    d.laisser(0);
    const avant = atelier.projet;
    d.partis('frappe');
    for (let k = 0; k < 8; k++) d.jouer(minilab.pad('A', k), minilab.lever('A', k));
    for (let k = 0; k < 4; k++) d.jouer(minilab.fader(k, 0), minilab.fader(k, 127), minilab.fader(k, 0));
    expect([d.partis('frappe'), atelier.projet]).toEqual([[], avant]);
  });
});

describe('assigner une macro (S120)', () => {
  const cibles = (rang: number): string[] =>
    (atelier.projet.pistes[MELODIE]?.son.fils ?? []).flatMap((f) =>
      f?.source === `macro${rang + 1}` ? [f.cible] : [],
    );

  it('pendant qu’elle attend, une molette la désigne et ne règle rien ; après, elle règle comme avant', async () => {
    const d = await monter();
    d.jouer(minilab.molette(4, 60));
    const valeurs = (): number[] => Array.from({ length: 8 }, (_, k) => valeur(MELODIE, 'macro.valeur', k));
    const [avant, projet] = [valeurs(), atelier.projet];
    macros.ouvrir(0);
    // Le volet ouvert seul ne change rien au rôle des molettes.
    d.jouer(minilab.molette(4, 64));
    expect([macros.montree, atelier.projet === projet]).toEqual([0, false]);
    atelier.annuler();

    macros.assigner(true);
    d.jouer(minilab.molette(4, 70), minilab.molette(4, 90));
    expect([macros.montree, macros.attend, valeurs()]).toEqual([4, true, avant]);
    expect(lieux.manettes.molettes).toContain(4);
    await dUnCoup(
      () => macros.lier('tranche.pano'),
      () => {
        expect([cibles(4), macros.attend, valeur(MELODIE, 'macro.valeur', 4)]).toEqual([['tranche.pano'], false, 0]);
        // Elle repart de 0 : la molette, tournée jusqu'à 90 pendant l'attente, ne la fait pas sauter.
        d.jouer(minilab.molette(4, 92));
        expect(valeur(MELODIE, 'macro.valeur', 4)).toBeGreaterThan(0);
        expect(valeur(MELODIE, 'macro.valeur', 4)).toBeLessThan(15);
        atelier.annuler();
      },
    );
    macros.fermer();
  });

  it('renoncer rend les molettes à leurs macros', async () => {
    const d = await monter();
    d.jouer(minilab.molette(2, 60));
    macros.ouvrir(2);
    macros.assigner(false);
    macros.renoncer();
    await dUnCoup(
      () => d.jouer(minilab.molette(2, 80)),
      () => expect(macros.montree).toBe(2),
    );
    macros.fermer();
  });

  it('une piste d’un projet d’avant, sans macros, reçoit les siennes au premier cran, d’une annulation', async () => {
    const d = await monter();
    const son = atelier.projet.pistes[MELODIE]?.son;
    if (son === undefined) throw new Error('pas de son');
    const [fils, sans] = [son.fils.map(() => null), son.macros.map(() => ({ nom: '', reglages: {} }))];
    // Remises telles quelles : charger un son les poserait.
    atelier.faire({ op: 'remettre', noeuds: [{ chemin: ['pistes', MELODIE, 'son'], valeur: { ...son, fils, macros: sans } }] }); // prettier-ignore
    d.jouer(minilab.molette(0, 60));
    const nu = atelier.projet.pistes[MELODIE]?.son;
    if (nu === undefined || !sansMacro(nu)) throw new Error('le premier message ne fait que dire où est la molette');
    await dUnCoup(
      () => d.jouer(minilab.molette(0, 62), minilab.molette(0, 64)),
      () => {
        expect(atelier.projet.pistes[MELODIE]?.son.macros.every((m) => m.nom !== '')).toBe(true);
        // Elle part de son repos, sans saut.
        const v = valeur(MELODIE, 'macro.valeur');
        expect(v).toBeGreaterThan(50);
        expect(v).toBeLessThan(60);
      },
    );
  });
});
