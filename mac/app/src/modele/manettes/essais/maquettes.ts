// Pour les essais : le morceau des maquettes (mac/maquettes/grille/donnees.json) tel que l'app le montrerait, et une
// petite app qui fait ce que les manettes demandent. S71 y trouve à quoi sert chaque action.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { deNorme, reglage } from '../../../gen/registre';
import { appliquer, type Operation } from '../../operations';
import { projetNeuf, type Adresse, type Projet } from '../../projet';
import {
  brancher,
  debrancher,
  ETAT_NEUF,
  lumieres,
  recevoir,
  REGLAGES,
  suivre,
  type Action,
  type Etat,
  type Evenement,
  type Grille,
  type Image,
  type Lumiere,
  type NomAppareil,
  type NoteDeGrille,
  type Reglages,
  type Suite,
} from '../index';

export const MAC = join(import.meta.dirname, '..', '..', '..', '..', '..');

interface NotePlacee {
  pas: number;
  duree: number;
  force: number;
}
interface Donnees {
  colonnes: string[];
  pistes: string[];
  sons: { nom: string; macros: { nom: string; valeur: number }[] }[];
  volumes_db: number[];
  echos: number[];
  batterie: { fut: string; frappes: { pas: number; force: number }[] }[];
  melodie: { notes: (NotePlacee & { rangee: number })[] };
  basse: { degres: string[]; notes: (NotePlacee & { degre: string })[] };
  arpege: { pas_muets_par_mesure: number[] };
  accords_pas: NotePlacee[];
  scenes: { nom: string; jouent: Record<string, number> }[];
  live: { faders: { nom: string; dose: number }[]; pads: { nom: string }[] };
}
export const DONNEES = JSON.parse(readFileSync(join(MAC, 'maquettes', 'grille', 'donnees.json'), 'utf8')) as Donnees;

export const PISTE = { accords: 0, basse: 1, arpege: 2, melodie: 3, batterie: 4 } as const;

/** Les cinq grilles, comme notes_piste de maquettes_grille_base.py. */
export function grillesDesMaquettes(): Grille[] {
  const d = DONNEES;
  const muets = d.arpege.pas_muets_par_mesure;
  const pas = Array.from({ length: 64 }, (_, k) => k);
  return [
    {
      rangees: 4,
      notes: d.accords_pas.flatMap((n) => [0, 1, 2, 3].map((rangee) => ({ ...n, rangee }))),
    },
    { rangees: 6, notes: d.basse.notes.map((n) => ({ ...n, rangee: d.basse.degres.indexOf(n.degre) })) },
    {
      rangees: 8,
      notes: pas
        .filter((p) => !muets.includes(p % 16))
        .map((p) => ({ pas: p, rangee: p % 8, duree: 1, force: p % 4 === 0 ? 1 : 0.72 })),
    },
    { rangees: 8, notes: d.melodie.notes },
    { rangees: 8, notes: d.batterie.flatMap((f, k) => f.frappes.map((x) => ({ ...x, duree: 1, rangee: 7 - k }))) },
  ];
}

const JOUENT = ['accords', 'basse', 'arpege', 'melodie', 'batterie', 'fut1', 'fut2', 'fut3'] as const;

function projetDesMaquettes(): Projet {
  let p = projetNeuf('Démo');
  const regler = (tranche: number, rang: number, id: Adresse['id'], valeur: number): void => {
    p = appliquer(p, { op: 'regler', adresse: { tranche, rang, id }, valeur }).projet;
  };
  regler(255, 0, 'morceau.tonique', 11);
  regler(255, 0, 'morceau.nb_scenes', DONNEES.scenes.length);
  DONNEES.scenes.forEach((s, k) => {
    JOUENT.forEach((id, c) => {
      regler(255, k, `scene.${id}`, s.jouent[DONNEES.colonnes[c] ?? ''] ?? 0);
    });
  });
  DONNEES.sons.forEach((s, piste) => {
    regler(piste, 0, 'motif.longueur', 64);
    regler(piste, 0, 'tranche.volume', DONNEES.volumes_db[piste] ?? 0);
    s.macros.forEach((m, k) => {
      regler(piste, k, 'macro.valeur', m.valeur);
    });
  });
  return p;
}
const PROJET = projetDesMaquettes();
const GRILLES = grillesDesMaquettes();

/** Ce que montrent les maquettes : la Mélodie, première page ; la scène 3 (Refrain) joue. */
export const IMAGE: Image = {
  projet: PROJET,
  lieu: 'composer',
  colonne: PISTE.melodie,
  page: 0,
  banque: 'volumes',
  grilles: GRILLES,
  sons: DONNEES.sons.map((s) => s.nom),
  lit: true,
  scene: 2,
  demandee: null,
  aGarder: true,
  doses: DONNEES.live.faders.map((f) => f.dose),
};

export type Branches = readonly NomAppareil[];
export const LES_DEUX: Branches = ['apc', 'minilab'];

/** Une app sans écran : elle tient l'image, fait les actions, et retient tout ce qu'on lui a demandé. */
export class PetiteApp {
  etat: Etat = ETAT_NEUF;
  image: Image;
  reglages: Reglages;
  /** Tout ce qui a été demandé depuis le dernier « lire ». */
  private faites: Action[] = [];

  constructor(branches: Branches = LES_DEUX, image: Partial<Image> = {}, reglages: Partial<Reglages> = {}) {
    this.image = { ...IMAGE, ...image };
    this.reglages = { ...REGLAGES, ...reglages };
    for (const a of branches) this.brancher(a);
    this.lire();
  }

  brancher(a: NomAppareil): void {
    this.prendre(brancher(this.etat, a));
  }
  debrancher(a: NomAppareil): void {
    this.prendre(debrancher(this.etat, a));
  }
  /** L'utilisateur change quelque chose à l'écran, ou dans les réglages. */
  montrer(image: Partial<Image>, reglages: Partial<Reglages> = {}): void {
    this.image = { ...this.image, ...image };
    this.reglages = { ...this.reglages, ...reglages };
    this.etat = suivre(this.etat, this.image, this.reglages);
  }
  recevoir(...evenements: readonly Evenement[]): readonly Action[] {
    this.recevoirSansLire(...evenements);
    return this.lire();
  }
  recevoirSansLire(...evenements: readonly Evenement[]): void {
    for (const ev of evenements) this.prendre(recevoir(this.etat, this.image, this.reglages, ev));
  }
  /** Ce qui a été demandé, et on n'en parle plus. */
  lire(): readonly Action[] {
    const l = this.faites;
    this.faites = [];
    return l;
  }
  lumieres(a: NomAppareil): readonly Lumiere[] {
    return lumieres(this.etat, this.image, this.reglages)[a];
  }
  lumiere(a: NomAppareil, cle: string): readonly number[] {
    return this.lumieres(a).find((l) => l.cle === cle)?.octets ?? [];
  }

  private prendre(s: Suite): void {
    this.etat = s.etat;
    for (const a of s.actions) this.faire(a);
    // L'app a pu changer : ce qu'un appareil détaché garde pour lui doit l'apprendre avant l'événement suivant.
    this.etat = suivre(this.etat, this.image, this.reglages);
    this.faites.push(...s.actions);
  }
  private operer(o: Operation): void {
    this.image = { ...this.image, projet: appliquer(this.image.projet, o).projet };
  }
  private grille(piste: number, change: (n: readonly NoteDeGrille[]) => readonly NoteDeGrille[]): void {
    const grilles = this.image.grilles.map((g, k) => (k === piste ? { ...g, notes: change(g.notes) } : g));
    this.image = { ...this.image, grilles };
  }
  private faire(a: Action): void {
    const i = this.image;
    switch (a.faire) {
      case 'regler':
        return this.operer({ op: 'regler', adresse: a.adresse, valeur: a.valeur });
      case 'verrouiller':
        return this.operer({ op: 'verrouiller', tranche: a.piste, pas: a.pas, cible: a.cible, valeur: a.valeur });
      case 'poser':
        return this.grille(a.piste, (n) => [...n, { pas: a.pas, rangee: a.rangee, duree: 1, force: 1 }]);
      case 'retirer':
        return this.grille(a.piste, (n) => n.filter((x) => x.pas !== a.pas || x.rangee !== a.rangee));
      case 'choisir':
        this.image = { ...i, colonne: a.colonne };
        return;
      case 'aller':
        this.image = { ...i, lieu: a.lieu };
        return;
      case 'page':
        this.image = { ...i, page: a.page };
        return;
      case 'banque':
        this.image = { ...i, banque: a.banque };
        return;
      case 'lire':
      case 'arreter':
        this.image = { ...i, lit: a.faire === 'lire' };
        return;
      case 'lancer':
        this.image = { ...i, demandee: a.scene };
        return;
      case 'doser': {
        const k = ['filtre', 'echo', 'reverbe', 'distorsion'].indexOf(a.effet);
        this.image = { ...i, doses: i.doses.map((d, j) => (j === k ? a.dose : d)) };
        return;
      }
      default:
        return;
    }
  }
}

// --- Les messages des appareils, écrits comme dans mac/contrats/MANETTES.md -------------------------------

const note = (appareil: NomAppareil, canal: number, numero: number, valeur: number): Evenement => ({
  appareil,
  sorte: 'note',
  canal,
  numero,
  valeur,
});
const controle = (appareil: NomAppareil, numero: number, valeur: number): Evenement => ({
  appareil,
  sorte: 'controle',
  canal: 0,
  numero,
  valeur,
});

/** Un pad de l'APC, par sa rangée depuis le haut et sa colonne, comme sur les planches. */
export const numeroDuPad = (rangee: number, colonne: number): number => (7 - rangee) * 8 + colonne;
export const apc = {
  pad: (rangee: number, colonne: number): Evenement => note('apc', 0, numeroDuPad(rangee, colonne), 127),
  leverPad: (rangee: number, colonne: number): Evenement => note('apc', 0, numeroDuPad(rangee, colonne), 0),
  droite: (k: number): Evenement => note('apc', 0, 0x70 + k, 127),
  bas: (k: number): Evenement => note('apc', 0, 0x64 + k, 127),
  shift: (tenu = true): Evenement => note('apc', 0, 0x7a, tenu ? 127 : 0),
  fader: (k: number, valeur: number): Evenement => controle('apc', 0x30 + k, valeur),
};
/** Une phrase pour un bouton : Shift, le bouton, puis tout relâcher. */
export const avecShift = (bouton: Evenement): Evenement[] => [apc.shift(), bouton, apc.shift(false)];

const MOLETTES = [86, 87, 89, 90, 110, 111, 116, 117];
const FADERS = [14, 15, 30, 31];
export const minilab = {
  pad: (banque: 'A' | 'B', k: number, force = 100): Evenement =>
    note('minilab', 9, (banque === 'A' ? 36 : 44) + k, force),
  leverPad: (banque: 'A' | 'B', k: number): Evenement => note('minilab', 9, (banque === 'A' ? 36 : 44) + k, 0),
  pression: (k: number, valeur: number): Evenement => ({
    appareil: 'minilab',
    sorte: 'pression',
    canal: 9,
    numero: 36 + k,
    valeur,
  }),
  molette: (k: number, valeur: number): Evenement => controle('minilab', MOLETTES[k] ?? 0, valeur),
  fader: (k: number, valeur: number): Evenement => controle('minilab', FADERS[k] ?? 0, valeur),
  centrale: (crans: number, shift = false): Evenement => controle('minilab', shift ? 29 : 28, 64 + crans),
  appuyer: (valeur = 127): Evenement => controle('minilab', 118, valeur),
  /** Shift et un pad, de 4 à 8 comme sur l'appareil. */
  shiftPad: (n: number, heure?: number): Evenement => ({
    ...(controle('minilab', 101 + n, 127) as Extract<Evenement, { appareil: NomAppareil }>),
    ...(heure === undefined ? {} : { heure }),
  }),
};
export const touche = (piste: number, n: number, velocite: number): Evenement => ({
  sorte: 'touche',
  piste,
  note: n,
  velocite,
});

/** La valeur que donne une place de 0 à 127 à ce réglage. */
export const valeurA = (id: Adresse['id'], place: number): number => deNorme(reglage(id), place / 127);
