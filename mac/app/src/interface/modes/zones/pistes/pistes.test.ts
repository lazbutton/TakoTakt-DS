// La bande des pistes sans écran : où tombent ses places et ses bulles à toutes les tailles, et les gestes qu'elle
// partage avec les contrôleurs (créer, dupliquer, retirer, déplacer, nommer, teinter, vider, doubler, tout rendre),
// chacun défait d'une seule annulation. À l'écran, et au moteur : essais/app/compo-pistes.test.ts.
import { beforeEach, describe, expect, it } from 'vitest';

import { morceauCompo } from '../../../../../essais/unitaires/compo-morceau';
import {
  BATTERIE,
  lesPistes,
  motifVide,
  nomDeLaPiste,
  sorteDe,
  teinteDeLaPiste,
  TRANCHES_DE_PISTE,
  type Projet,
} from '../../../../modele';
import { SORTES } from '../../../../modele/manettes/compo';
import type { MessageDuMoteur } from '../../../../pont/api';
import { cleDeTelemetrie } from '../../../../principal/telemetrie';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { FauxPont } from '../../../etat/faux';
import { lieux } from '../../../etat/lieux.svelte';
import { live } from '../../../etat/live.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { modes } from '../../../etat/modes.svelte';
import { Niveaux, SILENCE } from '../../../etat/niveaux.svelte';
import { COMPO_PISTES } from '../../../textes/compo-pistes';
import { taille } from '../../taille';
import { bande, ORDRE_DES_SORTES, PLACES } from './bande.svelte';
import {
  BEC,
  bulleSur,
  disposer,
  ecartee,
  hautDesPlaces,
  milieuDeLaPlace,
  placeGlissee,
  traitsDuMotif,
  traitsDUneMesure,
} from './geometrie';
import * as gestes from './gestes';

const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3] as const;
const ACIDE = 8;

const estEntendue = (tranche: number): boolean => bande.entendues[tranche] ?? false;
/** Ce geste change le projet, et une seule annulation le rend tel qu'il était. */
async function dUnCoup(faire: () => unknown, voir: (p: Projet) => void): Promise<void> {
  const avant = atelier.projet;
  await faire();
  expect(atelier.projet).not.toEqual(avant);
  voir(atelier.projet);
  atelier.annuler();
  expect(atelier.projet).toEqual(avant);
}

beforeEach(async () => {
  atelier.modifie = false;
  await atelier.ouvrirImporte(morceauCompo());
  lieux.fermer();
  lieux.choisirPiste(BATTERIE);
  modes.aller('compo');
  live.banque = 'volumes';
});

describe('où sont les places', () => {
  it('huit places et le général tiennent à toutes les tailles, le fader et le motif dans leur place', () => {
    for (let w = 1180; w <= 3200; w += 37) {
      for (let h = 760; h <= 1800; h += 41) {
        const t = taille(w, h);
        const d = disposer(t);
        const z = t.zones.pistes;
        const ou = `${w} × ${h}`;
        expect(milieuDeLaPlace(t, PLACES) + d.largeur / 2 + 8 + 100, ou).toBeLessThanOrEqual(z.x + z.largeur - 14);
        expect(hautDesPlaces(t) + d.hauteur, ou).toBe(z.y + z.hauteur - 12);
        // Le nom, le son, le motif, puis M et S : la colonne de gauche ne déborde pas de sa place.
        expect(18 + 3 + 13 + 3 + 1 + 3 + d.motif[1] + 20, ou).toBeLessThanOrEqual(d.hauteur - 20);
        expect(d.motif[0] + 8 + 27 + 18, ou).toBeLessThanOrEqual(d.largeur);
        expect(d.fader, ou).toBeGreaterThanOrEqual(60);
      }
    }
    // Celles des planches, puis la plus petite fenêtre.
    expect(disposer(taille(1440, 900))).toEqual({
      largeur: 150,
      hauteur: 112,
      motif: [94, 28],
      serree: false,
      fader: 92,
    });
    expect(disposer(taille(1180, 760))).toMatchObject({ largeur: 117, serree: true, fader: 69 });
  });

  it('une bulle ne sort jamais de la fenêtre, et son bec vise sa place', () => {
    for (const [w, h] of [[1180, 760] as const, [1440, 900] as const, [2560, 1440] as const]) {
      const t = taille(w, h);
      for (const largeur of [252, 654]) {
        for (let place = 1; place <= PLACES; place++) {
          const b = bulleSur(t, place, largeur);
          expect(b.gauche).toBeGreaterThanOrEqual(0);
          expect(b.gauche + largeur).toBeLessThanOrEqual(w);
          expect(b.fin).toBeLessThan(hautDesPlaces(t));
          expect(Math.abs(b.gauche + b.bec - milieuDeLaPlace(t, place))).toBeLessThanOrEqual(BEC);
        }
      }
    }
    // Celles des planches : le menu de la place 6, « Nouvelle piste » à la place 7.
    expect(bulleSur(taille(1440, 900), 6, 252)).toEqual({ gauche: 769, fin: 746, bec: 126 });
    expect(bulleSur(taille(1440, 900), 7, 654)).toMatchObject({ gauche: 726, fin: 746 });
  });

  it('en glissant une place, les autres lui font de la place', () => {
    expect([placeGlissee(3, 70, 158, 6), placeGlissee(3, 90, 158, 6), placeGlissee(3, -9999, 158, 6)]).toEqual([
      3, 4, 1,
    ]);
    // Une place libre n'est pas une place où aller.
    expect(placeGlissee(3, 9999, 158, 6)).toBe(6);
    expect([1, 2, 3, 4, 5].map((p) => ecartee(p, 2, 4))).toEqual([0, 0, -1, -1, 0]);
    expect([1, 2, 3, 4, 5].map((p) => ecartee(p, 4, 2))).toEqual([0, 1, 1, 0, 0]);
  });
});

describe('ajouter, dupliquer, retirer', () => {
  it('chaque sorte arrive avec son premier son, choisie, à la première place libre', async () => {
    for (const sorte of ['basse', 'accords', 'arpege', 'melodie', 'batterie'] as const) {
      await dUnCoup(
        async () => expect(await gestes.creer(8, sorte)).toBe(9),
        (p) => {
          expect(p.places).toEqual([0, 1, 2, 3, 4, ACIDE, 9]);
          expect(sorteDe(p, 9)).toBe(sorte);
          expect(p.pistes[9]?.son.origine).toBe(gestes.PREMIERS_SONS[sorte]);
          expect(atelier.piste).toBe(9);
        },
      );
    }
    await gestes.retirer(BATTERIE);
    await dUnCoup(
      async () => expect(await gestes.creer(6, 'batterie')).toBe(BATTERIE),
      (p) => expect(p.pistes[BATTERIE]?.son.origine).toBe('kits/neon'),
    );
  });

  it('les premiers sons existent, et un kit seul reçoit un son de kit', () => {
    for (const [sorte, id] of Object.entries(gestes.PREMIERS_SONS)) {
      const son = sonotheque.index.find((x) => x.id === id);
      expect(son, id).toBeDefined();
      expect(son?.famille === 'kits', id).toBe(sorte === 'batterie');
    }
  });

  it('deux créations demandées d’un coup n’en font qu’une', async () => {
    const [a, b] = await Promise.all([gestes.creer(7, 'basse'), gestes.creer(7, 'basse')]);
    expect([a, b]).toEqual([9, null]);
    expect(atelier.places).toHaveLength(7);
  });

  it('jusqu’à huit, puis plus rien ne s’ajoute ; jusqu’à aucune, puis on repart', async () => {
    while (atelier.places.length < PLACES) expect(await gestes.creer(8, 'melodie')).not.toBeNull();
    expect(atelier.places).toHaveLength(TRANCHES_DE_PISTE.length);
    expect([await gestes.creer(8, 'basse'), gestes.dupliquer(ACCORDS)]).toEqual([null, null]);
    bande.demander(8);
    expect([lieux.feuille, bande.nouvelle]).toEqual([null, null]);
    for (const t of [...atelier.places]) gestes.retirer(t);
    expect(atelier.places).toEqual([]);
    for (let place = 1; place <= PLACES; place++) expect(bande.fader(place)).toBeNull();
    gestes.toutRendre();
    expect(await gestes.creer(5, 'accords')).toBe(0);
    expect([atelier.places, atelier.piste]).toEqual([[0], 0]);
  });

  it('dupliquer choisit la copie ; celle de la batterie est un kit de plus', async () => {
    await dUnCoup(
      () => expect(gestes.dupliquer(ACIDE)).toBe(9),
      (p) => {
        expect(p.places.at(-1)).toBe(9);
        expect(p.pistes[9]?.pas).toEqual(p.pistes[ACIDE]?.pas);
        expect([nomDeLaPiste(p, 9), atelier.piste]).toEqual(['Acide 2', 9]);
      },
    );
    await dUnCoup(
      () => expect(gestes.dupliquer(BATTERIE)).toBe(9),
      (p) => {
        expect([sorteDe(p, 9), nomDeLaPiste(p, 9), atelier.piste]).toEqual(['batterie', 'Batterie 2', 9]);
        expect(p.pistes[9]?.futs).toEqual(p.pistes[BATTERIE]?.futs);
      },
    );
    expect([gestes.seDuplique(atelier.projet, 10), gestes.dupliquer(10)]).toEqual([false, null]);
  });

  it('retirer lâche le pas tenu et rend la main à une autre piste', async () => {
    lieux.choisirPiste(ACIDE);
    lieux.tenir({ pas: 3, rangee: 0 });
    await dUnCoup(
      () => gestes.retirer(ACIDE),
      (p) => expect([p.places, lieux.pasTenu, atelier.piste]).toEqual([[0, 1, 2, 3, 4], null, BATTERIE]),
    );
    const avant = atelier.projet;
    gestes.retirer(10);
    expect(atelier.projet).toBe(avant);
  });
});

describe('sa place, son nom, sa teinte, son motif', () => {
  it('déplacer, nommer, teinter, vider', async () => {
    await dUnCoup(
      () => gestes.deplacer(ACIDE, 1),
      (p) => expect(p.places).toEqual([ACIDE, 0, 1, 2, 3, 4]),
    );
    await dUnCoup(
      () => gestes.nommer(BASSE, 'Sub'),
      (p) => expect(nomDeLaPiste(p, BASSE)).toBe('Sub'),
    );
    await dUnCoup(
      () => gestes.nommer(ACIDE, ' '),
      (p) => expect(nomDeLaPiste(p, ACIDE)).toBe('Mélodie'),
    );
    await dUnCoup(
      () => gestes.teinter(ACIDE, 'lilas'),
      (p) => expect(teinteDeLaPiste(p, ACIDE)).toBe('lilas'),
    );
    for (const tranche of [ACIDE, BATTERIE])
      await dUnCoup(
        () => gestes.vider(tranche),
        (p) => expect(motifVide(p, tranche)).toBe(true),
      );
    // Ce qui ne change rien n'ajoute rien à annuler.
    const avant = [atelier.projet, atelier.aAnnuler];
    gestes.deplacer(ACIDE, 6);
    gestes.deplacer(ACIDE, 0);
    gestes.deplacer(ACIDE, 9);
    gestes.nommer(ACIDE, 'Acide');
    gestes.teinter(ACIDE, 'ambre');
    expect([atelier.projet, atelier.aAnnuler]).toEqual(avant);
  });

  it('doubler recopie le motif à sa suite, tant qu’il tient en 64 pas, sur n’importe quelle piste', async () => {
    // Les Accords du morceau : un motif d'une mesure.
    await dUnCoup(
      () => expect(gestes.doubler(ACCORDS)).toBe(true),
      (p) => {
        expect(atelier.valeur({ tranche: ACCORDS, rang: 0, id: 'motif.longueur' })).toBe(32);
        const pas = p.pistes[ACCORDS]?.pas ?? [];
        expect(pas.slice(16, 32)).toEqual(pas.slice(0, 16));
      },
    );
    lieux.choisirPiste(ACCORDS);
    gestes.doubler(ACCORDS);
    expect(lieux.mesure).toBe(1);
    const avant = atelier.projet;
    expect([gestes.doubler(MELODIE), gestes.doubler(10)]).toEqual([false, false]);
    expect(atelier.projet).toBe(avant);
  });

  it('un même numéro de geste ne vaut qu’une annulation', () => {
    const avant = atelier.projet;
    gestes.vider(ACIDE, 9001);
    gestes.retirer(BASSE, 9001);
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);
  });
});

describe('couper, écouter seule, tout rendre', () => {
  it('pour les huit pistes : une piste de plus n’est pas un fût', () => {
    const avant = atelier.projet.pistes[BATTERIE];
    for (const { tranche } of lesPistes(atelier.projet)) {
      gestes.couper(tranche);
      expect([gestes.estCoupee(tranche), estEntendue(tranche)], `${tranche}`).toEqual([true, false]);
      gestes.couper(tranche);
      gestes.isoler(tranche);
      const seules = lesPistes(atelier.projet).filter((x) => estEntendue(x.tranche));
      expect(seules.map((x) => x.tranche)).toEqual([tranche]);
      gestes.isoler(tranche);
    }
    expect(atelier.projet.pistes[BATTERIE]).toEqual(avant);
  });

  it('dit ce qui se tait, et rend tout d’un coup : un fût ou un retour écouté seul aussi, pas un fût coupé', async () => {
    const dit = (): string => {
      const { seules, coupees } = gestes.lesTues(atelier.projet);
      return COMPO_PISTES.dit(
        seules.map((t) => atelier.nomDe(t)),
        coupees.map((t) => atelier.nomDe(t)),
      );
    };
    expect(dit()).toBe('');
    gestes.couper(ACCORDS);
    gestes.isoler(BASSE);
    expect(dit()).toBe(COMPO_PISTES.dit(['Basse'], ['Accords']));
    gestes.isoler(ACIDE);
    gestes.couper(ARPEGE);
    expect(dit()).toBe(COMPO_PISTES.dit(['Basse', 'Acide'], ['Accords', 'Arpège']));
    atelier.regler({ tranche: BATTERIE, rang: 2, id: 'fut_jeu.solo' }, 1);
    atelier.regler({ tranche: BATTERIE, rang: 3, id: 'fut_jeu.muet' }, 1);
    atelier.regler({ tranche: 5, rang: 0, id: 'tranche.solo' }, 1);
    expect(dit()).toBe(COMPO_PISTES.dit(['Basse', 'Batterie', 'Acide', 'Écho'], ['Accords', 'Arpège']));
    await dUnCoup(
      () => gestes.toutRendre(),
      () => {
        expect(dit()).toBe('');
        expect(lesPistes(atelier.projet).every((x) => estEntendue(x.tranche))).toBe(true);
        expect(atelier.valeur({ tranche: BATTERIE, rang: 3, id: 'fut_jeu.muet' })).toBe(1);
      },
    );
  });
});

describe('ce que les faders et la feuille montrent', () => {
  it('chaque banque règle la piste de la place, ou une macro de la piste choisie ; le général reste', () => {
    const lu = (place: number): unknown => {
      const f = bande.fader(place);
      return f === null ? null : [f.adresse.tranche, f.adresse.rang, f.adresse.id, f.texte];
    };
    expect([lu(1), lu(6), lu(7)]).toEqual([
      [0, 0, 'tranche.volume', '−15,5'],
      [ACIDE, 0, 'tranche.volume', '−8,5'],
      null,
    ]);
    bande.banque = 'panos';
    expect([bande.fader(1)?.texte, bande.fader(3)?.texte.replace(/\s/, ' '), bande.fader(6)?.texte.replace(/\s/, ' ')])
      .toEqual(['C', 'G 18', 'D 24']); // prettier-ignore
    bande.banque = 'echo';
    expect(bande.fader(4)?.texte.replace(/\s/, ' ')).toBe('49 %');
    bande.banque = 'macros';
    lieux.choisirPiste(ACIDE);
    expect(bande.fader(3)).toMatchObject({
      adresse: { tranche: ACIDE, rang: 2, id: 'macro.valeur' },
      macro: 'Grain',
      etiquette: 'Grain, Acide',
    });
    expect(bande.general().adresse).toEqual({ tranche: 7, rang: 0, id: 'tranche.volume' });
    // La même banque que Jouer et l'APC, et non une seconde.
    expect(live.banque).toBe('macros');
  });

  it('« Nouvelle piste » garde la place pressée, et propose la sorte qui manque', () => {
    expect(ORDRE_DES_SORTES).toEqual(SORTES.map((x) => x.id));
    bande.demander(8);
    expect([lieux.feuille?.nom, bande.nouvelle]).toEqual(['piste', { place: 8, sorte: 'melodie' }]);
    bande.montrer('arpege');
    expect(bande.nouvelle).toEqual({ place: 8, sorte: 'arpege' });
    bande.demander(null);
    expect([lieux.feuille, bande.nouvelle]).toEqual([null, null]);
    gestes.retirer(BATTERIE);
    bande.demander(6);
    expect(bande.nouvelle?.sorte).toBe('batterie');
    // Une autre feuille ouverte n'est pas à elle : y renoncer ne la ferme pas.
    lieux.ouvrir('exporter');
    bande.demander(null);
    expect(lieux.feuille?.nom).toBe('exporter');
  });

  it('la sorte proposée, quand il ne manque que la batterie', async () => {
    gestes.retirer(BATTERIE);
    while (atelier.places.length < 7) await gestes.creer(8, 'melodie');
    expect(gestes.sorteProposee(atelier.projet, ORDRE_DES_SORTES)).toBe('batterie');
    await gestes.creer(8, 'batterie');
    expect(gestes.sorteProposee(atelier.projet, ORDRE_DES_SORTES)).toBeNull();
  });
});

describe('ce que le moteur dit des places 6 à 8 (les messages « suite »)', () => {
  const niveau = (db: number) => ({ crete_g: db, crete_d: db - 3, rms_g: db, rms_d: db });
  const NIVEAUX: MessageDuMoteur = {
    type: 'niveaux',
    tranches: Array.from({ length: 8 }, () => niveau(-20)),
    futs: [],
    intensite: -20,
    intensite_morceau: -20,
    vraie_crete: -1,
  };
  const suite = (...db: number[]): MessageDuMoteur => ({
    type: 'niveaux_suite',
    premiere: 8,
    tranches: db.map(niveau),
  });

  it('leurs niveaux se rangent à leur tranche, dans un ordre ou dans l’autre, et redescendent', () => {
    for (const lot of [
      [NIVEAUX, suite(-6, -12, SILENCE)],
      [suite(-6, -12, SILENCE), NIVEAUX],
    ]) {
      // Sans images sous Node : c'est l'essai qui les compte.
      const n = new Niveaux();
      const image = globalThis.requestAnimationFrame;
      globalThis.requestAnimationFrame = () => 0;
      lot.forEach(n.prendre);
      globalThis.requestAnimationFrame = image;
      n.descendre(0);
      expect(n.tranches).toHaveLength(11);
      expect([n.tranches[3], n.tranches[8], n.tranches[9]]).toEqual([
        [-20, -23],
        [-6, -9],
        [-12, -15],
      ]);
      expect(n.tranches[10]).toEqual([SILENCE, SILENCE]);
      n.eteindre();
      n.descendre(100);
      expect(n.tranches[8]?.[0]).toBeCloseTo(-10, 9);
    }
  });

  it('ce qu’elles jouent : la scène en coupe une, et l’écran le sait', async () => {
    const pont = new FauxPont();
    const fin = magasin.brancher(pont);
    pont.demarrer();
    await atelier.ouvrirImporte(morceauCompo());
    pont.dire([
      { type: 'jouent', pistes: [1, 1, 0, 1, 1], futs: [1, 1, 1, 1, 1, 1, 1, 1] },
      { type: 'jouent_suite', premiere: 8, pistes: [0, 1, 1] },
      { type: 'voix_suite', premiere: 8, pistes: [3, 0, 0] },
    ]);
    expect([atelier.entendues[ARPEGE], atelier.entendues[MELODIE], atelier.entendues[ACIDE]]).toEqual([
      false,
      true,
      false,
    ]);
    expect(atelier.parLaScene(ACIDE)).toBe('coupe');
    // Une tranche sans piste ne s'entend pas, quoi que dise le moteur.
    expect(atelier.entendues[9] ?? false).toBe(false);
    expect(magasin.voixSuite?.pistes).toEqual([3, 0, 0]);
    // Le moteur tombe : rien n'en reste.
    pont.changer({ etat: 'attente' });
    expect([magasin.jouentSuite, magasin.niveauxSuite, magasin.voixSuite]).toEqual([null, null, null]);
    expect(atelier.entendues[ACIDE]).toBe(true);
    fin();
  });

  it('en route, ils se regroupent par image, chacun à part de celui dont il est la suite', () => {
    const cles = [
      NIVEAUX,
      suite(-6),
      { type: 'voix', total: 0, pistes: [] } as const,
      { type: 'voix_suite', premiere: 8, pistes: [] } as const,
      { type: 'jouent', pistes: [], futs: [] } as const,
      { type: 'jouent_suite', premiere: 8, pistes: [] } as const,
    ].map((m) => cleDeTelemetrie(m as MessageDuMoteur));
    expect(cles).not.toContain(null);
    expect(new Set(cles).size).toBe(6);
  });
});

describe('le motif en petit, une mesure à la fois', () => {
  const note = (pas: number, force = 1, duree = 1, rangee = 2) => ({ pas, rangee, duree, force });

  it('dans la première mesure, les contours du motif entier, à la même échelle', () => {
    const notes = [note(0), note(4, 0.7), note(8, 0.4, 3), note(12, 1, 2, 7)];
    const [fort, moyen, doux] = traitsDUneMesure(notes, 8, 0, 88, 34);
    expect([fort, moyen, doux]).toEqual(traitsDuMotif(notes, 8, 4 * 88, 34).map((t) => t.d));
  });

  it('chaque mesure ne dit que ses notes ; une note tenue se prolonge dans la suivante', () => {
    const [seule, tenue] = [note(17), note(30, 1, 4)];
    expect(traitsDUneMesure([seule, tenue], 8, 0, 88, 34)).toEqual(['', '', '']);
    expect(traitsDUneMesure([seule, tenue], 8, 1, 88, 34)[0]).toBe(
      traitsDUneMesure([note(1), note(14, 1, 2)], 8, 0, 88, 34)[0],
    );
    expect(traitsDUneMesure([seule, tenue], 8, 2, 88, 34)[0]).toBe(traitsDUneMesure([note(0, 1, 2)], 8, 0, 88, 34)[0]);
    expect(traitsDUneMesure([seule, tenue], 8, 3, 88, 34)).toEqual(['', '', '']);
  });
});
