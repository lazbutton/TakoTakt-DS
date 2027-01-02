// Les morceaux qu'on a, celui qu'on regarde, et ce qu'on en fait (S650). Le dossier est à l'app (pont.dossier) ; ici, ce que
// la feuille en montre. Un morceau se lit sans s'ouvrir, un à la fois, et ne se relit que s'il a changé.
import { untrack } from 'svelte';

import { lesPistes, lireProjet, STYLES, type Projet, type Style } from '../../../../modele';
import type { MorceauDuDossier, SorteDeDossier } from '../../../../pont/api';
import { atelier } from '../../../etat/atelier.svelte';
import { projetVide } from '../../../etat/departs';
import { pochetteDe, type Pochette } from '../../../etabli/sections/song/lois';
import { projetDuStyle } from '../../../feuilles/depart/styles';
import { COQUE } from '../../../textes/coque';
import { ETABLI_SONG } from '../../../textes/etabli-song';
import type { Presence } from '../../appareils';
import { envoyes } from '../../ds/registre.svelte';
import { resumer, type Resume } from '../../ds/devenir';
import { bureau } from '../../etat.svelte';
import { versLaDs } from '../ds/etat.svelte';
import { lesSections, secondes } from '../export/sections';
import { convient, estUnTri, faireVoir, ranger, type Tri } from './loi';
import { ouvertures } from './ouvertures.svelte';

const FEUILLE = 'songs';
/** L'ordre choisi, d'une fois sur l'autre. */
const ORDRE = 'bureau.songs.tri';
const lOrdre = (): Tri => {
  const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(ORDRE);
  return estUnTri(v) ? v : 'recent';
};
/** Les cinq départs : quatre styles, et rien. */
export const DEPARTS: readonly { readonly nom: string; readonly style: Style | null }[] = [
  ...STYLES.map((style) => ({ nom: style.nom, style })),
  { nom: ETABLI_SONG.vide, style: null },
];

/** Ce qu'on sait d'un morceau sans l'ouvrir ; null : pas encore lu ; « illisible » : il ne s'ouvrira pas. */
type Lu = Omit<Pochette, 'nom'> & {
  readonly secondes: number;
  /** Les places de ses bras, de 1 à 8. */
  readonly bras: readonly number[];
  readonly sections: readonly { readonly nom: string; readonly mesures: number }[];
  readonly ailleurs: Resume;
  /** Son état, tel que son fichier le dit ; null : pas encore écrit. */
  readonly marque: string | null;
};
export interface Ligne {
  /** Son fichier ; null : le morceau ouvert, qui n'en a pas encore. */
  readonly chemin: string | null;
  readonly nom: string;
  /** C'est lui qui est ouvert. */
  readonly ouvert: boolean;
  readonly m: MorceauDuDossier | null;
  readonly lu: Lu | 'illisible' | null;
}
const cleDe = (m: MorceauDuDossier): string => `${m.chemin} ${m.modifie}`;
const decrire = (p: Projet, marque: string | null): Lu => ({
  ...pochetteDe(p),
  secondes: secondes(p),
  bras: lesPistes(p).map((x) => x.place),
  sections: lesSections(p).map(({ nom, mesures }) => ({ nom, mesures })),
  ailleurs: resumer(p),
  marque,
});

export class Chansons {
  private morceaux = $state.raw<readonly MorceauDuDossier[]>([]);
  private lus = $state.raw<Readonly<Record<string, Lu | 'illisible'>>>({});
  /** Où est le dossier ; null : pas encore demandé, ou il n'y en a aucun (« sansDossier »). */
  ou = $state.raw<{ readonly sorte: SorteDeDossier; readonly refuse: boolean } | null>(null);
  sansDossier = $state(false);
  /** La première rangée de fiches qu'on voit, combien il en tient, et combien de fiches par rangée. */
  debut = $state(0);
  tient = 1;
  colonnes = 1;
  /** Ce qu'on a tapé pour chercher, et l'ordre. */
  cherche = $state('');
  tri = $state<Tri>(lOrdre());
  /** NEW est ouvert. */
  neuf = $state(false);
  /** DELETE demande qu'on le redise. */
  aJeter = $state.raw<string | null>(null);
  /** Un geste est en route : le suivant attend. */
  enRoute = $state(false);
  /** Celui qu'on a devant soi ; null : le morceau ouvert. */
  private voulu = $state.raw<string | null>(null);
  /** Celui qu'on regardait en partant vers la DS : BACK le retrouve. */
  private retour: string | null = null;
  private tour = 0;

  /** Tous les morceaux, sans ordre : le morceau ouvert d'abord. */
  readonly toutes = $derived.by((): readonly Ligne[] => {
    const la = atelier.fichier?.chemin ?? null;
    const sien = this.morceaux.find((m) => m.chemin === la) ?? null;
    const ouvert: Ligne = {
      chemin: la,
      nom: atelier.titre,
      ouvert: true,
      m: sien,
      lu: decrire(atelier.projet, atelier.modifie ? null : (atelier.fichier?.marque ?? null)),
    };
    const autres = this.morceaux
      .filter((m) => m.chemin !== la)
      .map((m): Ligne => ({ chemin: m.chemin, nom: m.nom, ouvert: false, m, lu: this.lus[cleDe(m)] ?? null }));
    return [ouvert, ...autres];
  });
  /** Ceux qu'on montre : ceux qui conviennent à la recherche, dans l'ordre choisi. */
  readonly liste = $derived.by((): readonly Ligne[] => {
    const a = this.toutes.map((ligne) => {
      const lu = ligne.lu === null || ligne.lu === 'illisible' ? null : ligne.lu;
      return {
        ligne,
        nom: ligne.nom,
        quand: ligne.ouvert ? Infinity : Math.max(ouvertures.de(ligne.chemin) ?? 0, ligne.m?.modifie ?? 0),
        ...(lu === null ? {} : { tempo: lu.tempo, ton: lu.ton, secondes: lu.secondes }),
      };
    });
    return ranger(this.cherche === '' ? a : a.filter((q) => convient(q, this.cherche)), this.tri).map((q) => q.ligne);
  });
  readonly rang = $derived.by((): number =>
    Math.max(
      this.liste.findIndex((l) => (this.voulu === null ? l.ouvert : l.chemin === this.voulu && !l.ouvert)),
      0,
    ),
  );
  /** Rien ne convient à la recherche : celui qui est ouvert reste devant soi. */
  readonly ici = $derived.by((): Ligne => this.liste[this.rang] ?? (this.toutes[0] as Ligne));

  /** Où en est ce morceau sur chaque appareil. L'iPhone lit le même dossier : ce qui est dans iCloud Drive y est, quand son app
   * sait l'ouvrir. La DS : ce qu'on en sait d'ici. On le lui a
   * envoyé, tel qu'il est ou avant de le changer ; ou il en vient, et elle a celui d'où il est parti. */
  presence(l: Ligne): { readonly ds: Presence; readonly telephone: Presence; readonly mac: Presence } {
    const lu = l.lu === null || l.lu === 'illisible' ? null : l.lu.ailleurs;
    const commun = this.ou?.sorte === 'icloud' && l.m?.dedans === true;
    const envoye = envoyes.de(l.chemin);
    const marque = l.lu === null || l.lu === 'illisible' ? null : l.lu.marque;
    return {
      ds: envoye === null ? (lu?.deLaDs === true ? 'autre' : 'non') : envoye.marque === marque ? 'la' : 'autre',
      telephone: !commun ? 'non' : lu?.telephone.ouvre === false || l.lu === 'illisible' ? 'autre' : 'la',
      mac: l.m?.la === false ? 'autre' : 'la',
    };
  }

  choisir(rang: number): void {
    const l = this.liste[Math.min(Math.max(rang, 0), this.liste.length - 1)];
    if (l === undefined) return;
    this.voulu = l.ouvert ? null : l.chemin;
    this.aJeter = null;
    this.montrer();
  }
  /** La rangée de celui qu'on a devant soi. */
  private montrer(): void {
    const { colonnes } = this;
    this.debut = faireVoir(this.debut, Math.floor(this.rang / colonnes), this.tient, Math.ceil(this.liste.length / colonnes)); // prettier-ignore
  }
  defiler(crans: number): void {
    const rangees = Math.ceil(this.liste.length / this.colonnes);
    this.debut = Math.min(Math.max(this.debut + crans, 0), Math.max(rangees - this.tient, 0));
  }
  /** Ce qu'on cherche change : on repart d'en haut. */
  chercher(tape: string): void {
    this.cherche = tape.slice(0, 32);
    this.aJeter = null;
    this.debut = 0;
    this.voulu = this.liste[0]?.ouvert === false ? (this.liste[0].chemin ?? null) : null;
  }
  trier(tri: Tri): void {
    this.tri = tri;
    try {
      localStorage.setItem(ORDRE, tri);
    } catch {
      // Un rangement plein : il vaut pour cette fois.
    }
    this.montrer();
  }

  /** Suit la feuille et le dossier tant que la fenêtre est là ; rend de quoi arrêter. */
  suivre(): () => void {
    const relire = (): void => {
      if (bureau.feuille === FEUILLE) void this.relire();
    };
    const fin = $effect.root(() => {
      // Le morceau qu'on ouvre : sa fiche le dira.
      const chemin = $derived(atelier.fichier?.chemin ?? null);
      $effect(() => {
        const c = chemin;
        if (c !== null) untrack(() => ouvertures.noter(c));
      });
      // Seule : ce que lit « feuille » (le moteur, les bras) change sans qu'elle se referme.
      const ouverte = $derived(bureau.feuille === FEUILLE);
      $effect(() => {
        if (!ouverte) return;
        // Elle s'ouvre sur le morceau ouvert, sans ce qu'on y faisait la dernière fois.
        untrack(() => {
          this.voulu = this.retour;
          this.retour = null;
          this.debut = 0;
          this.cherche = '';
          void this.relire();
        });
        return () => {
          this.neuf = false;
          this.aJeter = null;
        };
      });
    });
    const lacher = window.atelier.dossier?.suivre(relire);
    return () => {
      fin();
      lacher?.();
    };
  }
  /** Relit le dossier, puis ce qui y a changé. */
  async relire(): Promise<void> {
    const pont = window.atelier;
    const tour = ++this.tour;
    const la = await pont.dossier?.lister();
    if (tour !== this.tour || la === undefined) return;
    this.sansDossier = !la.ok;
    if (!la.ok) return console.warn(`${la.raison} : ${la.detail}`);
    this.ou = { sorte: la.sorte, refuse: la.refuse };
    this.morceaux = la.morceaux;
    for (const m of la.morceaux) {
      // Celui qui n'est encore que dans iCloud ne se fait pas descendre pour si peu.
      if (!m.la || this.lus[cleDe(m)] !== undefined || m.chemin === atelier.fichier?.chemin) continue;
      const lu = await pont.fichiers.regarder(m.chemin);
      if (tour !== this.tour) return;
      let dit: Lu | 'illisible' = 'illisible';
      try {
        if (lu.ok) dit = decrire(lireProjet(lu.texte), lu.marque ?? null);
      } catch (e) {
        console.warn(`${m.nom} : ${String(e)}`);
      }
      this.lus = { ...this.lus, [cleDe(m)]: dit };
    }
  }

  // --- Ce qu'on fait ------------------------------------------------------------------------------------------------

  private async unSeul(faire: () => Promise<void>): Promise<void> {
    if (this.enRoute) return;
    this.enRoute = true;
    this.aJeter = null;
    try {
      await faire();
    } finally {
      this.enRoute = false;
      void this.relire();
    }
  }
  private rater(raison: keyof typeof COQUE.fichiers | 'annule'): void {
    if (raison !== 'annule') atelier.annoncer(COQUE.fichiers[raison], true);
  }

  /** OPEN, ou un double clic. Celui qu'il remplace s'écrit d'abord ; déjà ouvert, on y revient. */
  ouvrir(l: Ligne = this.ici): Promise<void> {
    if (l.ouvert || l.chemin === null) return Promise.resolve(bureau.fermer());
    const { chemin } = l;
    return this.unSeul(async () => {
      await atelier.rouvrir(chemin);
      if (atelier.fichier?.chemin === chemin) bureau.fermer();
    });
  }
  /** Un des cinq départs. Un style joue aussitôt, et donne son nom au morceau ; rien, en silence. */
  commencer(style: Style | null): Promise<void> {
    const faire =
      style === null ? projetVide : async (): Promise<Projet> => ({ ...(await projetDuStyle(style)), nom: style.nom });
    return this.unSeul(async () => {
      if (!(await atelier.nouveau(faire, style !== null))) return;
      this.neuf = false;
      bureau.fermer();
    });
  }
  /** Un `.atelier` pris ailleurs, par la boîte de macOS : il y reste. */
  dUnFichier(): Promise<void> {
    return this.unSeul(async () => {
      const avant = atelier.fichier;
      await atelier.ouvrir();
      if (atelier.fichier !== avant) bureau.fermer();
    });
  }
  /** SEND TO DS : ce qu'il devient, d'abord. */
  versLaDs(l: Ligne = this.ici): Promise<void> {
    this.retour = l.ouvert ? null : l.chemin;
    return this.unSeul(() => versLaDs.montrer(this.retour, l.nom));
  }
  renommer(): void {
    const l = this.ici;
    this.aJeter = null;
    bureau.nommer('morceau', l.nom, (nom) => void this.nommer(l, nom), 60);
  }
  private nommer(l: Ligne, nom: string): Promise<void> {
    return this.unSeul(async () => {
      const avant = l.chemin;
      if (l.ouvert) {
        await atelier.renommer(nom);
        const apres = atelier.fichier?.chemin;
        if (avant !== null && apres !== undefined) {
          envoyes.suivre(avant, apres);
          ouvertures.suivre(avant, apres);
        }
        return;
      }
      const r = await window.atelier.dossier?.renommer(l.chemin ?? '', nom);
      if (r?.ok === false) return this.rater(r.raison);
      if (r?.ok !== true) return;
      if (avant !== null) {
        envoyes.suivre(avant, r.chemin);
        ouvertures.suivre(avant, r.chemin);
      }
      this.voulu = r.chemin;
    });
  }
  /** Une copie, à côté ; on reste où l'on est. Le morceau ouvert s'écrit d'abord : ce qu'on copie est ce qu'on entend. */
  copier(): Promise<void> {
    const l = this.ici;
    return this.unSeul(async () => {
      if (l.ouvert && (atelier.modifie || atelier.fichier === null) && !(await atelier.enregistrer())) return;
      const chemin = l.ouvert ? atelier.fichier?.chemin : l.chemin;
      const r = await window.atelier.dossier?.copier(chemin ?? '');
      if (r?.ok === false) return this.rater(r.raison);
      if (r?.ok === true) this.voulu = r.chemin;
    });
  }
  /** Demandé deux fois : à la corbeille du Mac, d'où il se reprend. Le morceau ouvert ne se jette pas. */
  jeter(): Promise<void> {
    const { chemin, ouvert } = this.ici;
    // Aucun ne convient : celui qu'on ne voit pas ne se jette pas.
    if (ouvert || chemin === null || this.liste.length === 0) return Promise.resolve();
    if (this.aJeter !== chemin) return Promise.resolve(void (this.aJeter = chemin));
    const suivant = this.rang;
    return this.unSeul(async () => {
      const r = await window.atelier.dossier?.jeter(chemin);
      if (r?.ok === false) return this.rater(r.raison);
      this.morceaux = this.morceaux.filter((m) => m.chemin !== chemin);
      this.choisir(suivant);
    });
  }
  /** La version d'avant reprend sa place ; celle d'aujourd'hui devient celle d'avant. */
  revenir(): Promise<void> {
    const l = this.ici;
    return this.unSeul(async () => {
      if (l.ouvert) return void (await atelier.revenir());
      const r = await window.atelier.dossier?.revenir(l.chemin ?? '');
      if (r?.ok === false) this.rater(r.raison);
    });
  }
}

export const chansons = new Chansons();

/** Ouvre la feuille (⌘O, le menu) ; « neuf » : sur les cinq départs (⌘N). */
export function montrerLesMorceaux(neuf = false): void {
  if (bureau.feuille !== FEUILLE) bureau.ouvrir(FEUILLE);
  chansons.neuf = neuf;
}
