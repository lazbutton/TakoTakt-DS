// Pour les essais : le morceau des maquettes de Compo (mac/maquettes/compo/donnees.json) tel que l'app le montrerait, et
// une petite app qui fait ce que les manettes demandent. S111 y trouve à quoi sert chaque action.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { GAMMES } from '../../gamme';
import {
  brancher,
  debrancher,
  ETAT_NEUF,
  HUIT_DU_FUT,
  lumieres,
  PLACES,
  recevoir,
  REGLAGES,
  type Action,
  type Etat,
  type Evenement,
  type GrilleMontree,
  type Image,
  type Lumiere,
  type Mene,
  type NomAppareil,
  type NoteDeGrille,
  type KitMontre,
  type PisteMontree,
  type Reglages,
  type Sorte,
  type Suite,
  type Teinte,
} from '../index';

export const MAC = join(import.meta.dirname, '..', '..', '..', '..', '..', '..');

interface NotePlacee {
  pas: number;
  duree: number;
  force: number;
}
type NoteEnRangee = NotePlacee & { rangee: number };
interface Donnees {
  pistes: {
    nom: string;
    sorte: string;
    son: string;
    teinte: Teinte;
    volume_db: number;
    pano: number;
    echo: number;
    reverbe: number;
    macros: { nom: string; valeur: number }[];
  }[];
  futs: string[];
  batterie: { fut: string; frappes: { pas: number; force: number }[] }[];
  melodie: { notes: NoteEnRangee[] };
  acide: { notes: NoteEnRangee[] };
  melodie_deux_octaves: { rangees: number; notes: NoteEnRangee[] };
  basse: { degres: string[]; notes: (NotePlacee & { degre: string })[] };
  arpege: { pas_muets_par_mesure: number[] };
  accords_pas: NotePlacee[];
  scenes: { nom: string; jouent: Record<string, number> }[];
  live: { faders: { nom: string; dose: number }[]; pads: { nom: string }[] };
  sortes: { nom: string }[];
}
export const DONNEES = JSON.parse(readFileSync(join(MAC, 'maquettes', 'compo', 'donnees.json'), 'utf8')) as Donnees;

/** Les places du morceau, et la tranche de chacune : l'Acide, la sixième, est à la tranche 8. */
export const PLACE = { accords: 1, basse: 2, arpege: 3, melodie: 4, batterie: 5, acide: 6 } as const;
export const TRANCHE = { accords: 0, basse: 1, arpege: 2, melodie: 3, batterie: 4, acide: 8 } as const;
const TRANCHES = Object.values(TRANCHE);
/** Une place et sa tranche, comme dans une action. */
export const ou = (nom: keyof typeof PLACE): { place: number; tranche: number } => ({
  place: PLACE[nom],
  tranche: TRANCHE[nom],
});

/** Les planches sont en français ; l'app dit les sortes en anglais. */
const SORTES_DES_PLANCHES: Readonly<Record<string, Sorte>> = {
  Batterie: 'batterie',
  Basse: 'basse',
  Accords: 'accords',
  Arpège: 'arpege',
  Mélodie: 'melodie',
};
const sorteNommee = (nom: string): Sorte => SORTES_DES_PLANCHES[nom] ?? 'melodie';

/** Ce qu'une piste a en propre dans cette app : l'image n'en montre la grille et les macros que choisie. */
interface Piste {
  readonly vue: PisteMontree;
  readonly grille: GrilleMontree;
  readonly macros: readonly number[];
}

function notesDe(nom: string): Pick<GrilleMontree, 'rangees' | 'notes'> {
  const d = DONNEES;
  const muets = d.arpege.pas_muets_par_mesure;
  switch (nom) {
    case 'Accords':
      return { rangees: 4, notes: d.accords_pas.flatMap((n) => [0, 1, 2, 3].map((rangee) => ({ ...n, rangee }))) };
    case 'Basse':
      return { rangees: 6, notes: d.basse.notes.map((n) => ({ ...n, rangee: d.basse.degres.indexOf(n.degre) })) };
    case 'Arpège':
      return {
        rangees: 8,
        notes: Array.from({ length: 64 }, (_, k) => k)
          .filter((p) => !muets.includes(p % 16))
          .map((p) => ({ pas: p, rangee: p % 8, duree: 1, force: p % 4 === 0 ? 1 : 0.72 })),
      };
    case 'Batterie':
      return {
        rangees: 8,
        notes: d.batterie.flatMap((f, k) => f.frappes.map((x) => ({ ...x, duree: 1, rangee: 7 - k }))),
      };
    default:
      return { rangees: 8, notes: nom === 'Acide' ? d.acide.notes : d.melodie.notes };
  }
}

const PISTES: readonly (Piste | null)[] = Array.from({ length: PLACES }, (_, k) => {
  const p = DONNEES.pistes[k];
  if (p === undefined) return null;
  return {
    vue: {
      tranche: TRANCHES[k] ?? 9,
      sorte: sorteNommee(p.sorte),
      nom: p.nom,
      son: p.son,
      teinte: p.teinte,
      coupee: false,
      seule: false,
      vide: false,
      volume: p.volume_db,
      pano: p.pano,
      echo: p.echo,
      reverbe: p.reverbe,
    },
    grille: { ...notesDe(p.nom), premiere: 0, longueur: 64, verrous: {} },
    macros: p.macros.map((m) => m.valeur),
  };
});

const SCENES = DONNEES.scenes.length;
/** Le kit de batterie/DrumsDuo : le Charley choisi, chaque fût du kit que dit la planche « Pick ». */
const KIT: KitMontre = {
  place: PLACE.batterie,
  tranche: TRANCHE.batterie,
  volume: 0,
  choisi: 2,
  onglet: 'fut',
  futs: ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride'].map((nom, rang) => {
    const mene = (id: Mene['adresse']['id'], valeur: number): Mene => ({ adresse: { tranche: 4, rang, id }, valeur });
    return {
      nom,
      son: nom === 'Hat' ? 'Wire' : `Son ${nom}`,
      coupe: false,
      seul: false,
      longueur: 64,
      huit: [0, 0, 0, 0, 0, 1, 0, 0],
      menes: {
        volumes: mene('fut_couleur.volume', 80),
        panos: mene('fut_couleur.pano', 0),
        echo: mene('fut_couleur.echo', 0),
        reverbe: mene('fut_couleur.reverbe', 0),
      },
      kit: [0, 4, 2, 6, 0, 3, 1, 2][rang] ?? null,
      racine: 60,
    };
  }),
  kits: 8,
  enScenes: true,
};

/** Ce que montrent CompoDuo et CompoReperes : la Mélodie, première page ; la scène 3 (Refrain) joue. */
const SANS_PISTES: Omit<Image, 'places' | 'grille' | 'macros' | 'kit' | 'scenesDesFuts'> = {
  mode: 'compo',
  choisie: PLACE.melodie,
  choisis: [],
  page: 0,
  banque: 'volumes',
  general: 0,
  nouvelle: null,
  tonalite: { tonique: 11, gamme: GAMMES[0] ?? [] },
  lit: true,
  scenes: DONNEES.scenes.map((s) =>
    Array.from({ length: PLACES }, (_, k) => {
      const nom = DONNEES.pistes[k]?.nom ?? '';
      // Le morceau des maquettes ne dit rien de l'Acide : elle joue partout.
      return nom !== '' && s.jouent[nom] !== 0;
    }),
  ),
  scene: 2,
  demandee: null,
  aGarder: false,
  aAnnuler: true,
  aRefaire: true,
  doses: DONNEES.live.faders.map((f) => f.dose),
};

export type Branches = readonly NomAppareil[];
export const LES_DEUX: Branches = ['apc', 'minilab'];

/** Une app sans écran : elle tient les pistes, fait les actions, et retient tout ce qu'on lui a demandé. */
export class PetiteApp {
  etat: Etat = ETAT_NEUF;
  reglages: Reglages;
  pistes: readonly (Piste | null)[] = PISTES;
  private reste = SANS_PISTES;
  /** Ce que montre le kit, quand c'est lui qu'on a choisi. */
  kit: KitMontre = KIT;
  /** Les fûts dans chaque scène, et si le Live les montre. */
  futsDesScenes: readonly (readonly boolean[])[] = Array.from({ length: SCENES }, () =>
    Array.from({ length: 8 }, () => true),
  );
  scenesOuvertes = false;
  /** Ce que montre l'image à la place de ce que l'app sait : un essai qui veut dire n'importe quoi. */
  private force: Partial<Image> = {};
  /** Tout ce qui a été demandé depuis le dernier « lire ». */
  private faites: Action[] = [];

  constructor(branches: Branches = LES_DEUX, image: Partial<Image> = {}, reglages: Partial<Reglages> = {}) {
    this.force = {};
    this.reglages = { ...REGLAGES, ...reglages };
    this.montrer(image);
    for (const a of branches) this.brancher(a);
    this.lire();
  }

  get image(): Image {
    const p = this.pistes[(this.reste.choisie ?? 0) - 1];
    return {
      ...this.reste,
      places: this.pistes.map((x) => x?.vue ?? null),
      grille: p?.grille ?? null,
      macros: p?.macros ?? [],
      kit: p?.vue.sorte === 'batterie' ? this.leKit(this.reste.choisie ?? 0) : null,
      scenesDesFuts: this.scenesOuvertes ? { kit: this.leKit(PLACE.batterie), jouent: this.futsDesScenes } : null,
      ...this.force,
    };
  }

  private leKit(place: number): KitMontre {
    const vue = this.pistes[place - 1]?.vue;
    return { ...this.kit, place, tranche: vue?.tranche ?? 4, volume: vue?.volume ?? 0 };
  }

  brancher(a: NomAppareil): void {
    this.prendre(brancher(this.etat, a));
  }
  debrancher(a: NomAppareil): void {
    this.prendre(debrancher(this.etat, a));
  }
  /** L'utilisateur change quelque chose à l'écran, ou dans les réglages. */
  montrer(image: Partial<Image>, reglages: Partial<Reglages> = {}): void {
    const { places, grille, macros, kit, scenesDesFuts, ...reste } = image;
    this.reste = { ...this.reste, ...reste };
    if (places !== undefined) this.force = { ...this.force, places };
    if (grille !== undefined) this.force = { ...this.force, grille };
    if (scenesDesFuts !== undefined) this.force = { ...this.force, scenesDesFuts };
    if (kit !== undefined) this.force = { ...this.force, kit };
    if (macros !== undefined) this.force = { ...this.force, macros };
    this.reglages = { ...this.reglages, ...reglages };
  }
  /** Change une piste : ce qu'on en voit, sa grille. null : elle s'en va. */
  changer(place: number, change: { vue?: Partial<PisteMontree>; grille?: Partial<GrilleMontree> } | null): void {
    this.pistes = this.pistes.map((p, k) => {
      if (k !== place - 1 || p === null) return p;
      if (change === null) return null;
      return { ...p, vue: { ...p.vue, ...change.vue }, grille: { ...p.grille, ...change.grille } };
    });
  }
  recevoir(...evenements: readonly Evenement[]): readonly Action[] {
    for (const ev of evenements) this.prendre(recevoir(this.etat, this.image, this.reglages, ev));
    return this.lire();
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
  /** Les boutons de cette rangée allumés (1), ou qui clignotent (2) : ceux de droite et du bas, de 1 à 8. */
  boutons(ou: 'droite' | 'bas', comment: 1 | 2 = 1): number[] {
    return this.lumieres('apc').flatMap((l) =>
      l.cle.startsWith(ou) && l.octets[2] === comment ? [Number(l.cle.split(' ')[1]) + 1] : [],
    );
  }

  private prendre(s: Suite): void {
    this.etat = s.etat;
    for (const a of s.actions) this.faire(a);
    this.faites.push(...s.actions);
  }
  private notes(place: number, change: (n: readonly NoteDeGrille[]) => readonly NoteDeGrille[]): void {
    const grille = this.pistes[place - 1]?.grille;
    if (grille === undefined) return;
    const notes = change(grille.notes);
    this.changer(place, { grille: { notes }, vue: { vide: notes.length === 0 } });
  }
  /** Change un fût du kit. */
  changerFut(fut: number, change: Partial<KitMontre['futs'][number]>): void {
    this.kit = { ...this.kit, futs: this.kit.futs.map((f, k) => (k === fut ? { ...f, ...change } : f)) };
  }
  private regler(a: Extract<Action, { faire: 'regler' }>): void {
    const { tranche, rang, id } = a.adresse;
    if (id.startsWith('fut_huit.')) {
      const k = HUIT_DU_FUT.findIndex((h) => h === id);
      return this.changerFut(rang, { huit: (this.kit.futs[rang]?.huit ?? []).map((v, j) => (j === k ? a.valeur : v)) });
    }
    if (id.startsWith('fut_couleur.')) {
      const f = this.kit.futs[rang];
      if (f === undefined) return;
      const menes = Object.entries(f.menes).map(([b, m]) => [b, m.adresse.id === id ? { ...m, valeur: a.valeur } : m]);
      return this.changerFut(rang, { menes: Object.fromEntries(menes) as typeof f.menes });
    }
    if (id === 'tranche.volume' && tranche === 7) {
      this.reste = { ...this.reste, general: a.valeur };
      return;
    }
    const champs: Partial<Record<string, keyof PisteMontree>> = {
      'tranche.volume': 'volume',
      'tranche.pano': 'pano',
      'tranche.envoi_echo': 'echo',
      'tranche.envoi_reverbe': 'reverbe',
    };
    const champ = champs[id];
    this.pistes = this.pistes.map((p) => {
      if (p?.vue.tranche !== tranche) return p;
      if (champ !== undefined) return { ...p, vue: { ...p.vue, [champ]: a.valeur } };
      return { ...p, macros: p.macros.map((v, k) => (id === 'macro.valeur' && k === rang ? a.valeur : v)) };
    });
  }
  private faire(a: Action): void {
    const i = this.reste;
    const montrer = (change: Partial<typeof i>): void => void (this.reste = { ...i, ...change });
    switch (a.faire) {
      case 'regler':
        return this.regler(a);
      case 'choisir':
        // Les pas choisis ensemble sont à la piste qu'on quitte.
        return montrer({ choisie: a.place, choisis: a.place === i.choisie ? i.choisis : [] });
      case 'couper':
        return this.changer(a.place, { vue: { coupee: a.coupee } });
      case 'isoler':
        return this.changer(a.place, { vue: { seule: a.seule } });
      case 'couper_fut':
        return this.changerFut(a.fut, { coupe: a.coupe });
      case 'choisir_fut':
        this.kit = { ...this.kit, choisi: a.fut, onglet: 'fut' };
        return;
      case 'regler_le_kit':
        this.kit = { ...this.kit, onglet: 'kit' };
        return;
      case 'isoler_fut':
        return this.changerFut(a.fut, { seul: a.seul });
      case 'vider_fut':
        return this.notes(a.place, (n) => n.filter((x) => 7 - x.rangee !== a.fut));
      case 'prendre_fut':
        return this.changerFut(a.fut, { kit: a.kit });
      case 'scenes_des_futs':
        this.scenesOuvertes = a.ouvertes;
        return;
      case 'scene_fut':
        this.futsDesScenes = this.futsDesScenes.map((s, k) =>
          k === a.scene ? s.map((j, f) => (f === a.fut ? a.joue : j)) : s,
        );
        return;
      case 'vider':
        return this.notes(a.place, () => []);
      case 'retirer_piste':
        this.changer(a.place, null);
        return montrer({ choisie: i.choisie === a.place ? null : i.choisie });
      case 'demander':
        return montrer({ nouvelle: a.place === null ? null : { place: a.place, sorte: 'melodie' } });
      case 'sorte':
        return montrer({ nouvelle: i.nouvelle === null ? null : { ...i.nouvelle, sorte: a.sorte } });
      case 'creer': {
        const modele = PISTES.find((p) => p?.vue.sorte === a.sorte) ?? null;
        if (modele === null) return;
        const libre = [0, 1, 2, 3, 8, 9, 10].find((t) => !this.pistes.some((p) => p?.vue.tranche === t)) ?? 0;
        const vue = { ...modele.vue, tranche: a.sorte === 'batterie' ? 4 : libre, vide: true };
        const grille = { ...modele.grille, longueur: 16, notes: [] };
        this.pistes = this.pistes.map((p, k) => (k === a.place - 1 ? { ...modele, vue, grille } : p));
        return montrer({ choisie: a.place, nouvelle: null });
      }
      case 'poser':
        return this.notes(a.place, (n) => [...n, { pas: a.pas, rangee: a.rangee, duree: 1, force: 1 }]);
      case 'retirer':
        return this.notes(a.place, (n) => n.filter((x) => x.pas !== a.pas || x.rangee !== a.rangee));
      case 'verrouiller': {
        const verrous = this.pistes[a.place - 1]?.grille.verrous ?? {};
        const avec = { ...verrous, [a.rang]: { ...verrous[a.rang], [a.cible]: a.valeur } };
        return this.changer(a.place, { grille: { verrous: avec } });
      }
      case 'choisir_pas':
        return montrer({ choisis: a.pas });
      case 'doubler': {
        const { longueur = 0, notes = [] } = this.pistes[a.place - 1]?.grille ?? {};
        const copie = notes.map((n) => ({ ...n, pas: n.pas + longueur }));
        return this.changer(a.place, { grille: { longueur: 2 * longueur, notes: [...notes, ...copie] } });
      }
      case 'page':
        return montrer({ page: a.page });
      case 'octave': {
        // Une grille de deux octaves : les pads passent de l'une à l'autre.
        const g = this.pistes[a.place - 1]?.grille;
        if (g === undefined || g.rangees <= 8) return;
        return this.changer(a.place, { grille: { premiere: Math.min(Math.max(g.premiere + 7 * a.sens, 0), 7) } });
      }
      case 'banque':
        return montrer({ banque: a.banque });
      case 'aller':
        return montrer({ mode: a.mode });
      case 'lire':
      case 'arreter':
        return montrer({ lit: a.faire === 'lire' });
      case 'lancer':
        return montrer({ demandee: a.scene });
      case 'scene':
        return montrer({
          scenes: i.scenes.map((s, k) => (k === a.scene ? s.map((j, p) => (p === a.place - 1 ? a.joue : j)) : s)),
        });
      case 'doser': {
        const k = ['filtre', 'echo', 'reverbe', 'distorsion'].indexOf(a.effet);
        return montrer({ doses: i.doses.map((d, j) => (j === k ? a.dose : d)) });
      }
      default:
        return;
    }
  }
}
