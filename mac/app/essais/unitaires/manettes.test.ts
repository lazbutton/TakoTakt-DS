// Les contrôleurs dans l'app (S71), sans fenêtre ni moteur : des octets entrent, l'app change, des octets sortent. Les
// rôles eux-mêmes sont essayés dans modele/manettes/essais/ ; l'app entière dans essais/app/grille-manettes.test.ts.
//
// Sous Node, Svelte ne rejoue pas les effets : « a la souris » appelle ce qu'ils appelleraient.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { Manettes } from '../../src/interface/etat/manettes.svelte';
import { mesureDeLaPage, moitieDe, pageDe } from '../../src/interface/etat/manettes/pages';
import { composer } from '../../src/interface/lieux/composer/composer.svelte';
import { estIsolee } from '../../src/interface/lieux/jouer/gestes';
import { COLONNES } from '../../src/interface/lieux/jouer/colonnes';
import { auMorceau, lireFichierSon, valeurDe, valeurParmi, type Pas, type Projet } from '../../src/modele';
import { reglage, type IdReglage } from '../../src/gen/registre';
import type { MessageDeLInterface } from '../../src/pont/api';
import { Adieux } from '../../src/principal/manettes';
import { adieu, apc, Lampes, minilab, ports, type Envoi, type Qui } from './duo';
import { morceau } from './morceau';

const [BASSE, MELODIE, BATTERIE] = [1, 3, 4] as const;
const MORCEAU = morceau();
const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');

class Rangement {
  readonly m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
}

interface Monte {
  m: Manettes;
  pont: FauxPont;
  lampes: Lampes;
  rangement: Rangement;
  /** Branche ces appareils, et ceux-là seulement. */
  brancher(...qui: readonly Qui[]): void;
  jouer(...l: readonly Envoi[]): void;
  /** Une touche du clavier du MiniLab, telle que le moteur la dit, sur la piste qu'il croit jouer. */
  touche(note: number, velocite?: number): void;
  /** Ce qui est parti au moteur depuis la dernière fois. */
  partis<T extends MessageDeLInterface['type']>(type?: T): Extract<MessageDeLInterface, { type: T }>[];
  laisser(ms: number): void;
}
const finir: (() => void)[] = [];
let heure = 0;

async function monter(rangement = new Rangement(), projet: Projet | null = MORCEAU): Promise<Monte> {
  const pont = new FauxPont();
  // L'essai d'avant a laissé un projet modifié : il laisse sa place.
  pont.reponse = 'abandonner';
  lieux.interface = 'nouvelle';
  finir.push(atelier.brancher(pont));
  const m = new Manettes(rangement);
  finir.push(m.brancher());
  finir.push(magasin.brancher(pont));
  pont.demarrer();
  if (projet !== null) expect(await atelier.ouvrirImporte(projet)).toBe(true);
  live.remettre();
  lieux.aller('composer');
  lieux.choisirPiste(MELODIE);
  lieux.regarder(0);
  const lampes = new Lampes();
  let vus = 0;
  let pris = 0;
  /** L'appareil reçoit tout, l'essai lit ce qu'il veut. */
  const lire = (): void => {
    const l = pont.envoyes;
    for (const x of l.slice(vus)) if (x.type === 'midi_envoyer') lampes.recevoir(x.id, x.messages);
    vus = l.length;
  };
  const monte: Monte = {
    m,
    pont,
    lampes,
    rangement,
    brancher: (...qui) => {
      for (const a of ['apc', 'minilab'] as const) if (!qui.includes(a)) lampes.couper(a);
      pont.dire([ports(...qui)]);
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
      // Les envois partent soixante fois par seconde au plus.
      monte.laisser(40);
      const l = pont.envoyes.slice(pris);
      pris = pont.envoyes.length;
      return l.filter((x) => type === undefined || x.type === type) as never;
    },
    laisser: (ms) => {
      m.suivreLApp();
      vi.advanceTimersByTime(ms);
      lire();
    },
  };
  monte.laisser(100);
  return monte;
}

// Une seule fausse horloge pour tout le fichier : le magasin est le même d'un essai à l'autre, et la sienne ne recule pas.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'queueMicrotask'] });
});
afterAll(() => void vi.useRealTimers());
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  for (const f of finir.splice(0).reverse()) f();
  vi.advanceTimersByTime(1000);
  lieux.interface = 'ancienne';
  vi.unstubAllGlobals();
});

const pasDe = (piste: number, rang: number): Pas | undefined => atelier.projet.pistes[piste]?.pas[rang];
const du = (p: Pas | undefined, id: IdReglage): number => valeurParmi(p?.reglages ?? {}, reglage(id));
const annulations = (jusqua: Projet): number => {
  let n = 0;
  while (atelier.projet !== jusqua && atelier.aAnnuler !== null && n < 50) {
    atelier.annuler();
    n++;
    if (JSON.stringify(atelier.projet) === JSON.stringify(jusqua)) break;
  }
  return n;
};

describe('reconnaître et brancher', () => {
  it('dit au moteur ce qui est une surface, dès qu’il est connu, et avant midi_lire à un moteur neuf', async () => {
    const d = await monter();
    expect(d.partis('midi_surface')).toEqual([]);
    d.brancher('apc', 'minilab');
    const roles = d.partis('midi_surface');
    expect(roles.map((x) => [x.id, x.canaux])).toEqual([
      ['apc-c', 0xffff],
      ['apc-n', 0xffff],
      ['mini', 512],
    ]);
    // Ses molettes sans fin y sont ; la modulation et la pédale restent au clavier.
    const { controles = [] } = roles[2] ?? {};
    expect(controles).toEqual(expect.arrayContaining([28, 29, 86, 14, 27, 105]));
    expect(controles).not.toContain(1);
    expect(controles).not.toContain(64);
    // Rien n'est redit tant que rien ne change.
    d.brancher('apc', 'minilab');
    expect(d.partis('midi_surface')).toEqual([]);

    d.pont.demarrer('arrete');
    d.laisser(50);
    const types = d.partis().map((x) => x.type);
    expect(types.indexOf('midi_surface')).toBeGreaterThanOrEqual(0);
    expect(types.lastIndexOf('midi_surface')).toBeLessThan(types.indexOf('midi_lire'));
    expect(types.filter((t) => t === 'midi_surface')).toHaveLength(3);
  });

  it('les pastilles et les repères suivent : aucun, un seul, les deux, puis plus rien', async () => {
    const d = await monter();
    const vu = (): unknown => {
      const { apc: a, minilab: b, reperes } = lieux.manettes;
      return [a, b, reperes];
    };
    expect(vu()).toEqual([false, false, false]);
    d.brancher('minilab');
    expect(vu()).toEqual([false, true, true]);
    d.brancher('minilab', 'apc');
    expect(vu()).toEqual([true, true, true]);
    lieux.choisirMode('complet');
    d.laisser(0);
    expect(vu()).toEqual([true, true, false]);
    lieux.choisirMode('simple');
    d.brancher();
    expect(vu()).toEqual([false, false, false]);
  });

  it('dans l’ancienne interface, un contrôleur n’est qu’un clavier', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.partis();
    lieux.interface = 'ancienne';
    // L'effet qui guette la fenêtre montrée ; sous Node, les ports redits font de même.
    d.pont.dire([ports('apc', 'minilab')]);
    vi.advanceTimersByTime(100);
    const l = d.partis();
    expect(l.filter((x) => x.type === 'midi_surface').map((x) => [x.canaux, x.controles.length])).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
    expect(l.filter((x) => x.type === 'midi_envoyer').map((x) => [...x.messages])).toEqual([
      adieu('apc'),
      adieu('minilab'),
    ]);
    const avant = atelier.projet;
    d.jouer(apc.pad(0, 1));
    expect(atelier.projet).toBe(avant);
  });
});

describe('Composer', () => {
  it('un pad pose un pas et le retire ; un geste, une annulation ; l’écran montre le pas tenu', async () => {
    const d = await monter();
    d.brancher('apc');
    // La planche : la Mélodie, F#4 aux pas 1 et 7 (rangée 3 depuis le haut) ; le pas 3 est vide.
    expect(du(pasDe(MELODIE, 2), 'pas.actif')).toBe(0);
    const avant = atelier.projet;
    d.jouer(apc.pad(0, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.actif')).toBe(1);
    expect(du(pasDe(MELODIE, 2), 'pas.note')).toBe(83);
    expect(lieux.pasTenu).toEqual({ pas: 2, rangee: 0 });
    d.jouer(apc.lever(0, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.actif')).toBe(1);
    d.jouer(apc.pad(0, 2), apc.lever(0, 2));
    expect(du(pasDe(MELODIE, 2), 'pas.actif')).toBe(0);
    expect(annulations(avant)).toBe(2);
  });

  it('tenir un pas et jouer une touche : la note et sa force, et le lever le garde ; sans touche, il le retire', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    // Un pas déjà posé (F#4, le premier) : sans la touche, le lever le retirerait. Le moteur dit toujours la touche avant
    // le lever qui l'a suivie (moteur/essais/lien/faux_ports.cpp) : rien n'attend ici.
    const avant = atelier.projet;
    d.jouer(apc.pad(3, 0));
    d.touche(75, 64);
    d.jouer(apc.lever(3, 0));
    expect([
      du(pasDe(MELODIE, 0), 'pas.actif'),
      du(pasDe(MELODIE, 0), 'pas.note'),
      du(pasDe(MELODIE, 0), 'pas.velocite'),
    ]).toEqual([1, 75, 64]);
    // Il garde sa durée.
    expect(du(pasDe(MELODIE, 0), 'pas.duree')).toBe(2);
    expect(annulations(avant)).toBe(1);
    // Sans touche, le même geste le retire, aussitôt.
    d.jouer(apc.pad(3, 0), apc.lever(3, 0));
    expect(du(pasDe(MELODIE, 0), 'pas.actif')).toBe(0);
  });

  it('un pas neuf tenu deux secondes, une note, une molette : une seule annulation', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.jouer(minilab.molette(0, 60));
    const avant = atelier.projet;
    d.jouer(apc.pad(0, 2));
    d.laisser(2000);
    d.touche(71, 50);
    d.laisser(2000);
    d.jouer(minilab.molette(0, 90), minilab.molette(0, 100));
    const p = pasDe(MELODIE, 2);
    expect([du(p, 'pas.note'), du(p, 'pas.velocite'), Object.keys(p?.verrous ?? {})]).toEqual([
      71,
      50,
      ['macro.valeur'],
    ]);
    d.jouer(apc.lever(0, 2));
    d.laisser(200);
    expect(annulations(avant)).toBe(1);
  });

  it('deux pas tenus et une touche : les deux la prennent, et s’annulent ensemble', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    const avant = atelier.projet;
    d.jouer(apc.pad(0, 2), apc.pad(0, 4));
    d.touche(76, 80);
    expect([2, 4].map((k) => du(pasDe(MELODIE, k), 'pas.note'))).toEqual([76, 76]);
    atelier.annuler();
    expect([2, 4].map((k) => du(pasDe(MELODIE, k), 'pas.note'))[0]).toBe(83);
    expect(annulations(avant)).toBe(1);
  });

  it('la batterie : un pad frappe son fût ; une touche ajoute le fût joué au pas tenu', async () => {
    const d = await monter();
    lieux.choisirPiste(BATTERIE);
    d.brancher('apc', 'minilab');
    const frappe = (fut: number, k: number): Pas | undefined => atelier.projet.pistes[BATTERIE]?.futs[fut]?.frappes[k];
    expect([0, 1].map((f) => du(frappe(f, 1), 'frappe.actif'))).toEqual([0, 0]);
    d.jouer(apc.pad(0, 1));
    d.touche(1, 61);
    expect([0, 1].map((f) => du(frappe(f, 1), 'frappe.actif'))).toEqual([1, 1]);
    expect(du(frappe(1, 1), 'frappe.velocite')).toBe(61);
  });

  it('la page : les pads, la mesure de l’écran et le repère vont ensemble, dans les deux sens', async () => {
    const d = await monter();
    d.brancher('apc');
    d.jouer(apc.droite(3));
    expect([lieux.mesure, composer.moitie]).toEqual([1, 1]);
    d.jouer(apc.pad(0, 0));
    expect(lieux.pasTenu?.pas).toBe(24);
    d.jouer(apc.lever(0, 0));
    lieux.regarder(3);
    d.laisser(100);
    expect(composer.moitie).toBe(0);
    expect(d.lampes.apc.get(0x70 + 6)).toBeDefined();
    expect(d.lampes.apc.get(0x70 + 3)).toBeUndefined();
  });

  it('l’octave de la Mélodie change la grille de l’écran et des pads', async () => {
    const d = await monter();
    d.brancher('apc');
    const bas = composer.grille.bas;
    d.jouer(apc.shift(), apc.bas(4), apc.shift(false));
    expect(composer.grille.bas).toBe(bas + 7);
  });

  it('une touche seule n’écrit rien ; la molette règle la macro, et un repos commence un autre geste', async () => {
    const d = await monter();
    d.brancher('minilab');
    const avant = atelier.projet;
    d.touche(60);
    expect(atelier.projet).toBe(avant);
    const macro = (): number => atelier.valeur({ tranche: MELODIE, rang: 2, id: 'macro.valeur' });
    const depart = macro();
    d.jouer(minilab.molette(2, 40));
    expect(macro()).toBe(depart);
    d.jouer(minilab.molette(2, 50), minilab.molette(2, 60));
    expect(macro()).toBeGreaterThan(depart);
    d.laisser(1000);
    d.jouer(minilab.molette(2, 70));
    expect(annulations(avant)).toBe(2);
  });

  it('les Accords, la Basse, l’Arpège : chaque pad est le pas de l’écran', async () => {
    const d = await monter();
    d.brancher('apc');
    for (const piste of [0, BASSE, 2]) {
      lieux.choisirPiste(piste);
      d.laisser(0);
      // Un pas où rien ne sonne : toucher la tenue d'une note, c'est toucher cette note.
      const { notes } = composer.grilleDe(atelier.projet, piste);
      const vide = Array.from({ length: 8 }, (_, k) => k).findIndex(
        (k) => !notes.some((n) => n.pas <= k && k < n.pas + n.duree),
      );
      d.jouer(apc.pad(7, vide));
      expect(du(pasDe(piste, vide), 'pas.actif'), `piste ${piste}`).toBe(1);
      if (piste === BASSE) expect(du(pasDe(piste, vide), 'pas.degre')).toBe(0);
      d.jouer(apc.lever(7, vide));
    }
  });
});

describe('Jouer', () => {
  it('les pads sont les scènes, la droite les lance, les faders règlent, Shift coupe', async () => {
    const d = await monter();
    lieux.aller('jouer');
    d.brancher('apc', 'minilab');
    const joue = (): number => valeurDe(atelier.projet, auMorceau('scene.basse', 0));
    const avant = joue();
    d.jouer(apc.pad(0, 1), apc.lever(0, 1));
    expect(joue()).toBe(1 - avant);
    d.partis();
    d.jouer(apc.droite(3));
    expect(d.partis('lire_deroule')).toEqual([{ type: 'lire_deroule', scene: 3, mesure: 0 }]);
    d.jouer(minilab.pad('B', 1));
    expect(d.partis('lire_deroule')).toEqual([{ type: 'lire_deroule', scene: 1, mesure: 0 }]);
    // Un fader ne règle rien avant d'être passé sur la valeur.
    const volume = (): number => atelier.valeur({ tranche: BASSE, rang: 0, id: 'tranche.volume' });
    const v = volume();
    d.jouer(apc.fader(1, 0));
    expect(volume()).toBe(v);
    d.jouer(apc.fader(1, 127));
    expect(volume()).toBeGreaterThan(v);
    d.jouer(apc.shift(), apc.bas(2), apc.shift(false));
    expect(live.banque).toBe('echo');
    live.banque = 'volumes';
  });

  it('un fût choisi se retient, se coupe et s’isole ; quitter la batterie l’oublie', async () => {
    const d = await monter();
    lieux.aller('jouer');
    d.brancher('apc');
    d.jouer(apc.bas(6));
    d.laisser(100);
    expect(atelier.piste).toBe(BATTERIE);
    expect(d.lampes.apc.has(0x64 + 6)).toBe(true);
    d.jouer(apc.shift(), apc.droite(2), apc.shift(false));
    expect(atelier.valeur({ tranche: BATTERIE, rang: 1, id: 'fut_jeu.muet' })).toBe(1);
    atelier.annuler();
    d.jouer(apc.shift(), apc.droite(1), apc.shift(false));
    expect(COLONNES[6] !== undefined && estIsolee(COLONNES[6])).toBe(true);
    // La batterie entière : les fûts qu'on avait fait taire reviennent.
    d.jouer(apc.bas(4), apc.shift(), apc.droite(1), apc.shift(false));
    expect(COLONNES[6] !== undefined && estIsolee(COLONNES[6])).toBe(false);
    expect(atelier.valeur({ tranche: BATTERIE, rang: 0, id: 'fut_jeu.muet' })).toBe(0);
  });

  it('les pads A tiennent les effets, la pression les dose ; les faders dosent les quatre autres', async () => {
    const d = await monter();
    d.brancher('minilab');
    d.jouer(minilab.pad('A', 3));
    expect(live.tenus).toEqual(['hachoir']);
    expect(live.doses.hachoir).toBe(0.5);
    d.jouer(minilab.pression(3, 127));
    expect(live.doses.hachoir).toBe(1);
    d.jouer(minilab.lever('A', 3));
    expect(live.tenus).toEqual([]);
    d.jouer(minilab.fader(1, 0), minilab.fader(1, 64));
    expect(live.doses.echo).toBeCloseTo(64 / 127);
  });
});

describe('débrancher et rebrancher en plein geste', () => {
  it('ni effet tenu, ni note tenue, ni pas à moitié ; rebranché, tout se rallume', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    const montre = new Map(d.lampes.apc);
    const ecran = d.lampes.ecran;
    // Un effet tenu, un pas déjà posé tenu, puis une note de l'APC en vue Notes.
    d.jouer(minilab.pad('A', 5), minilab.fader(0, 3), apc.pad(3, 0));
    expect(live.tenus).toEqual(['flanger']);
    const avant = atelier.projet;
    d.brancher();
    expect(live.tenus).toEqual([]);
    expect(atelier.projet).toBe(avant);
    d.laisser(500);
    expect(atelier.projet).toBe(avant);
    d.brancher('apc', 'minilab');
    expect(new Map(d.lampes.apc)).toEqual(montre);
    expect(d.lampes.ecran).toBe(ecran);

    d.jouer(apc.shift(), apc.droite(6), apc.shift(false), apc.pad(7, 0));
    expect(atelier.jeu.notes).toHaveLength(1);
    d.brancher('minilab');
    expect(atelier.jeu.notes).toEqual([]);
    expect(d.m.etat.apc.branche).toBe(false);
  });

  it('un pad levé juste avant de débrancher a déjà fait ce qu’il fait ; rien ne vient après coup', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.jouer(apc.pad(3, 0), apc.lever(3, 0));
    expect(du(pasDe(MELODIE, 0), 'pas.actif')).toBe(0);
    const avant = atelier.projet;
    d.brancher('minilab');
    d.laisser(300);
    expect(atelier.projet).toBe(avant);
  });

  it('la note d’un pas posé à l’arrêt se relâche, débranché ou non', async () => {
    const d = await monter();
    d.brancher('apc');
    d.jouer(apc.pad(0, 2));
    expect(atelier.jeu.notes).toEqual([83]);
    d.laisser(250);
    expect(atelier.jeu.notes).toEqual([]);
    d.jouer(apc.pad(0, 4));
    d.brancher();
    expect(atelier.jeu.notes).toEqual([]);
  });

  it('un moteur qui tombe rend tout ; le suivant réapprend tout', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    const montre = new Map(d.lampes.apc);
    d.jouer(minilab.pad('A', 0));
    d.pont.changer({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(live.tenus).toEqual([]);
    expect([lieux.manettes.apc, lieux.manettes.minilab]).toEqual([false, false]);
    d.lampes.couper('apc');
    d.pont.demarrer('arrete');
    d.brancher('apc', 'minilab');
    expect(new Map(d.lampes.apc)).toEqual(montre);
  });
});

describe('les lumières', () => {
  it('seulement ce qui a changé', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    const avant = d.lampes.messages;
    d.laisser(500);
    expect(d.lampes.messages).toBe(avant);
    // Le pas 3 : un pad blanc, tenu ; puis sa teinte.
    d.jouer(apc.pad(0, 2));
    d.laisser(100);
    expect(d.lampes.messages - avant).toBe(1);
    d.jouer(apc.lever(0, 2));
    d.laisser(200);
    expect(d.lampes.messages - avant).toBe(2);
    // Ce que la souris change s'y voit aussi.
    lieux.choisirPiste(BATTERIE);
    d.laisser(100);
    expect(d.lampes.apc.has(0x64 + 4)).toBe(true);
    expect(d.lampes.apc.has(0x64 + 3)).toBe(false);
  });

  it('trente fois par seconde au plus, et la dernière est la bonne', async () => {
    const d = await monter();
    d.brancher('apc');
    d.laisser(1000);
    d.partis();
    for (let ms = 0; ms < 1000; ms += 5) {
      const pad = (ms / 5) % 2 === 0 ? apc.pad(0, 2) : apc.lever(0, 2);
      d.jouer(pad);
      d.laisser(5);
    }
    d.laisser(100);
    const envois = d.partis('midi_envoyer').length;
    expect(envois).toBeLessThanOrEqual(33);
    expect(envois).toBeGreaterThan(20);
    const pose = du(pasDe(MELODIE, 2), 'pas.actif') === 1;
    expect(d.lampes.apc.has(56 + 2)).toBe(pose);
  });

  it('au dernier moment, l’app éteint ceux dont elle s’est servie, et eux seuls', () => {
    const a = new Adieux();
    expect(a.messages()).toEqual([]);
    a.recu(ports('apc', 'minilab'));
    expect(a.messages()).toEqual([]);
    a.envoyes([{ type: 'midi_envoyer', id: 'apc-s', messages: Uint8Array.of(0x90, 1, 1) }]);
    expect(a.messages().map((m) => m.type === 'midi_envoyer' && [m.id, [...m.messages]])).toEqual([
      ['apc-s', adieu('apc')],
    ]);
    a.recu(ports('minilab'));
    expect(a.messages()).toEqual([]);
  });
});

describe('les réglages', () => {
  it('se retrouvent après un redémarrage ; un rangement abîmé ne casse rien', async () => {
    const r = new Rangement();
    const d = await monter(r);
    d.brancher('apc', 'minilab');
    d.m.regler({ lies: false, clavier: 'melodie', ramene: true, lumiere: 0.2, padsSuivent: false });
    d.m.utiliser('apc', false);
    d.m.montrerLesReperes(false);
    const relu = new Manettes(r);
    expect(relu.reglages).toEqual(d.m.reglages);
    expect([relu.utilise('apc'), relu.utilise('minilab'), relu.reperes]).toEqual([false, true, false]);
    for (const mal of [
      '',
      '{',
      '[]',
      '{"reglages":3,"connus":{"a":1},"utilises":null}',
      '{"reglages":{"appris":[{}],"lumiere":"x"}}',
    ]) {
      r.setItem('manettes', mal);
      expect(new Manettes(r).reglages.lumiere, mal).toBe(0.75);
    }
  });

  it('ne plus se servir de l’APC l’éteint et le tait ; s’en resservir le rallume', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    const montre = new Map(d.lampes.apc);
    d.m.utiliser('apc', false);
    d.laisser(100);
    expect(d.lampes.apc.size).toBe(0);
    expect(lieux.manettes.apc).toBe(false);
    const avant = atelier.projet;
    d.jouer(apc.pad(0, 2));
    expect(atelier.projet).toBe(avant);
    d.m.utiliser('apc', true);
    d.laisser(100);
    expect(new Map(d.lampes.apc)).toEqual(montre);
  });

  it('indépendants : le clavier garde sa piste pendant que l’APC en choisit une autre', async () => {
    const d = await monter();
    lieux.choisirPiste(BASSE);
    d.brancher('apc', 'minilab');
    const piste = (): number | undefined => {
      d.laisser(40);
      return d.pont.envoyes.findLast((x) => x.type === 'midi_piste')?.tranche;
    };
    d.m.regler({ lies: false });
    d.laisser(0);
    d.jouer(apc.bas(4));
    expect([atelier.piste, piste()]).toEqual([BATTERIE, BASSE]);
    expect(lieux.manettes.reperes).toBe(false);
    // Sa molette, avec Shift, change la sienne, pas celle de l'écran.
    d.jouer(minilab.centrale(1, true));
    expect([atelier.piste, piste()]).toEqual([BATTERIE, 2]);
    // Liés de nouveau : une seule.
    d.m.regler({ lies: true });
    d.laisser(0);
    expect(piste()).toBe(BATTERIE);
    d.m.regler({ clavier: 'melodie' });
    d.laisser(0);
    expect(piste()).toBe(MELODIE);
    d.brancher('apc');
    expect(piste()).toBe(BATTERIE);
  });

  it('une touche jouée sur une autre piste que celle de l’écran se voit, jusqu’à ce qu’elle se lève', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.m.regler({ clavier: 'melodie' });
    lieux.choisirPiste(BATTERIE);
    d.laisser(0);
    const note = (tranche: number, n: number, velocite: number, midi = 1) =>
      ({ type: 'note_jouee', tranche, note: n, velocite, midi, lecture: 0, pas_morceau: 0 }) as const;
    d.pont.dire([note(MELODIE, 60, 90), note(MELODIE, 64, 90), note(MELODIE, 67, 90, 0), note(BATTERIE, 3, 90)]);
    expect(atelier.jeu.notes).toEqual([]);
    expect(d.m.touches).toEqual([60, 64]);
    d.pont.dire([note(MELODIE, 60, 0)]);
    expect(d.m.touches).toEqual([64]);
    // Débranché touche enfoncée : elle ne reste pas en bas.
    d.brancher('apc');
    expect(d.m.touches).toEqual([]);
  });

  it('garder ce qu’on joue sur la piste du clavier, sans quitter celle de l’écran', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.m.regler({ clavier: 'melodie' });
    lieux.choisirPiste(BATTERIE);
    d.laisser(0);
    d.pont.dire([
      { type: 'note_jouee', tranche: MELODIE, note: 78, velocite: 90, midi: 1, lecture: 1, pas_morceau: 5 },
      { type: 'note_jouee', tranche: MELODIE, note: 78, velocite: 0, midi: 1, lecture: 1, pas_morceau: 6 },
    ]);
    d.jouer(minilab.shiftPad(7));
    expect(du(pasDe(MELODIE, 5), 'pas.note')).toBe(78);
    expect(atelier.piste).toBe(BATTERIE);
  });

  it('ramener dans la gamme part au moteur, pour le MiniLab seul', async () => {
    const d = await monter();
    d.brancher('apc', 'minilab');
    d.partis();
    d.m.regler({ ramene: true });
    d.laisser(20);
    expect(d.partis('midi_gamme')).toEqual([{ type: 'midi_gamme', id: 'mini', ramener: 1 }]);
  });
});

describe('la molette du MiniLab : les sons', () => {
  const attendre = async (): Promise<void> => {
    for (let k = 0; k < 20; k++) await Promise.resolve();
  };
  beforeEach(() => {
    const index = sonotheque.index;
    finir.push(() => sonotheque.utiliser({ index, lire: () => Promise.reject(new Error('fini')) }));
    sonotheque.utiliser({
      index,
      lire: (id) => Promise.resolve(lireFichierSon(readFileSync(join(SONS, `${id}.json`)))),
    });
  });

  it('un cran écoute le suivant sans l’écrire ; deux crans vite, deux sons plus loin ; appuyer le garde', async () => {
    const d = await monter();
    d.brancher('minilab');
    const avant = atelier.projet;
    const liste = sonotheque.liste;
    const ici = liste.findIndex((e) => [e.son.id, e.pousse?.id].includes(avant.pistes[MELODIE]?.son.origine));
    d.jouer(minilab.centrale(1), minilab.centrale(1));
    await attendre();
    expect(atelier.projet).toBe(avant);
    const attendu = liste[(ici + 2) % liste.length]?.son.nom;
    expect(sonotheque.ecoute?.son.nom).toBe(attendu);
    d.laisser(100);
    expect(d.lampes.ecran).toContain('|');
    d.jouer(minilab.pousser(), minilab.pousser(false));
    await attendre();
    expect(atelier.projet.pistes[MELODIE]?.son.nom).toBe(attendu);
    expect(annulations(avant)).toBe(1);
  });

  it('détaché, il cherche un son pour sa piste, sans toucher à celle de l’écran', async () => {
    const d = await monter();
    lieux.choisirPiste(BASSE);
    d.brancher('apc', 'minilab');
    d.m.regler({ lies: false });
    d.laisser(0);
    d.jouer(apc.bas(4));
    const avant = atelier.projet;
    d.jouer(minilab.centrale(-1));
    await attendre();
    const nom = atelier.essai?.pistes[BASSE]?.son.nom;
    expect(nom).not.toBe(avant.pistes[BASSE]?.son.nom);
    expect(atelier.essai?.pistes[BATTERIE]).toBe(avant.pistes[BATTERIE]);
    expect([atelier.projet, atelier.piste]).toEqual([avant, BATTERIE]);
    d.jouer(minilab.pousser());
    await attendre();
    expect(atelier.projet.pistes[BASSE]?.son.nom).toBe(nom);
    expect(annulations(avant)).toBe(1);
  });
});

describe('les pages de huit pas', () => {
  it.each([16, 8, 32, 12])('à %i pas par mesure, chaque page se montre dans sa mesure', (colonnes) => {
    for (let page = 0; page < 8 && mesureDeLaPage(page, colonnes) < 4; page++) {
      const mesure = mesureDeLaPage(page, colonnes);
      expect(pageDe(page, mesure, colonnes, 64)).toBe(page);
      expect(moitieDe(page, mesure, colonnes, 64)).toBeGreaterThanOrEqual(0);
      // Une autre mesure regardée : la page suit, et y est.
      const autre = (mesure + 1) % Math.min(4, 64 / colonnes);
      const suivie = pageDe(page, autre, colonnes, 64);
      expect(mesureDeLaPage(suivie, colonnes), `page ${page}, mesure ${autre}`).toBe(Math.trunc(autre));
    }
  });
  it('un motif plus court que la boucle se répète : les pads montrent ce qu’on voit', () => {
    expect([0, 1, 2, 3].map((m) => pageDe(0, m, 16, 16))).toEqual([0, 0, 0, 0]);
    expect(pageDe(1, 3, 16, 16)).toBe(1);
    expect([0, 1, 2, 3].map((m) => pageDe(0, m, 16, 32))).toEqual([0, 2, 0, 2]);
  });
});
