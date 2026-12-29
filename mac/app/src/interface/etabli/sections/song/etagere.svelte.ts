// L'étagère de SONG (S442) : les morceaux du dossier de l'app, celui qu'on a devant soi, et ce qu'on en fait. Un morceau
// se lit sans s'ouvrir (« regarder »), un à un, et ne se relit que s'il a changé. Ce qui se passe s'annonce d'un dessin.
import { EMPTY, lireProjet, STYLES, type Style } from '../../../../modele';
import type { Recent } from '../../../../pont/api';
import { atelier } from '../../../etat/atelier.svelte';
import { projetVide } from '../../../etat/departs';
import { etabli } from '../../../etat/etabli.svelte';
import { projetDuStyle } from '../../../feuilles/depart/styles';
import { ETABLI_SONG as T } from '../../../textes/etabli-song';
import { enCourt, ETABLI_VIE } from '../../../textes/etabli-vie';
import { briques } from '../../briques.svelte';
import { court } from '../../lettres';
import {
  direLesquels,
  INCONNUE,
  nomDuDisque,
  pochetteDe,
  prendLaConsole,
  ranger,
  type Disque,
  type Pochette,
} from './lois';

/** Les cinq départs de NEW : quatre styles, et rien. */
export const DEPARTS: readonly { readonly nom: string; readonly tempo: number; readonly style: Style | null }[] = [
  ...STYLES.map((style) => ({ nom: style.nom, tempo: style.tempo, style })),
  { nom: T.vide, tempo: EMPTY.tempo, style: null },
];

/** L'écran où elle annonce ce qui arrive aux morceaux, s'il est sur la page. */
const DISQUES = 'disques';
const attendre = (s: number): Promise<void> => new Promise((ok) => setTimeout(ok, s * 1000));
/** Elle passe, et on attend qu'elle ait fini. */
async function passer(dessin: string, etat: Readonly<Record<string, unknown>>, duree: number): Promise<void> {
  briques.passer(dessin, etat, duree, DISQUES);
  await attendre(duree);
}
/** Un morceau encore dans iCloud : on n'en sait que le nom. */
const DANS_ICLOUD = { ...INCONNUE, ton: T.dansICloud };
const oups = (quoi: string): void => void briques.passer('annonce-oups', { quoi }, 1.8, DISQUES);
/** Il ne s'ouvre pas : la raison que l'app vient d'annoncer (« dit » : l'annonce d'avant), que la nôtre recouvrirait. */
function direLeRefus(dit: typeof atelier.annonce): void {
  const a = atelier.annonce;
  const raison = a !== null && a !== dit && a.erreur === true ? enCourt(a.texte) : ETABLI_VIE.autre;
  oups(raison === ETABLI_VIE.autre ? T.rate.ouvrir : raison);
}

export class Etagere {
  /** Les fichiers du dossier, du plus récent au plus ancien. */
  private fichiers = $state.raw<readonly Recent[]>([]);
  /** Ce qu'on a lu de chacun, sous son chemin et sa date. */
  private lus = $state.raw<Readonly<Record<string, Omit<Pochette, 'nom'>>>>({});
  /** L'ordre : RECENT, NAME, TEMPO. */
  tri = $state(0);
  /** Celui qu'on a devant soi ; null : le morceau ouvert. */
  private voulu = $state.raw<string | null>(null);
  private tour = 0;
  private enRoute = false;
  /** Le dossier que les appareils partagent (S651) : son nom, et s'il n'est plus là ; null : on n'en a pas choisi. */
  commun = $state.raw<{ readonly nom: string; readonly perdu: boolean } | null>(null);

  /** Ce que l'app a de plus qu'un Mac : son dossier. */
  readonly pont = (): NonNullable<typeof window.atelier.morceaux> | null => window.atelier.morceaux ?? null;

  private readonly tous = $derived.by((): readonly Disque[] => {
    const la = atelier.fichier?.chemin ?? null;
    const ouvert: Disque = {
      chemin: la,
      nom: nomDuDisque(atelier.titre),
      partage: estPartage(la),
      ...pochetteDe(atelier.projet),
    };
    const autres = this.fichiers.filter((r) => r.present && r.chemin !== la);
    // Le morceau ouvert est le plus récent, qu'il ait déjà un fichier ou non.
    return direLesquels([
      ouvert,
      ...autres.map((r) => ({
        chemin: r.chemin,
        nom: nomDuDisque(r.nom),
        partage: estPartage(r.chemin),
        ...(this.lus[cleDe(r)] ?? (r.pasLa === true ? DANS_ICLOUD : INCONNUE)),
      })),
    ]);
  });
  readonly liste = $derived.by((): readonly Disque[] => ranger(this.tous, this.tri));
  readonly rang = $derived.by((): number => {
    const chemin = this.voulu ?? atelier.fichier?.chemin ?? null;
    const i = this.liste.findIndex((d) => d.chemin === chemin);
    return i >= 0 ? i : Math.max(this.liste.indexOf(this.tous[0] as Disque), 0);
  });
  /** Celui qu'on a devant soi, et s'il est le morceau ouvert. */
  readonly ici = $derived.by((): Disque => this.liste[this.rang] ?? (this.tous[0] as Disque));
  readonly estOuvert = $derived.by((): boolean => this.ici === this.tous[0]);
  readonly nomOuvert = $derived.by((): string => this.tous[0]?.nom ?? '');

  /** Amène ce disque devant ; au-delà d'un bout, le dernier. */
  choisir(rang: number): void {
    const d = this.liste[Math.min(Math.max(rang, 0), this.liste.length - 1)];
    if (d !== undefined) this.voulu = d === this.tous[0] ? null : d.chemin;
  }

  /** Relit le dossier, puis ce qui y a changé, un fichier après l'autre. */
  async relire(): Promise<void> {
    const tour = ++this.tour;
    const { fichiers } = window.atelier;
    const commun = (await this.pont()?.commun.ou()) ?? null;
    const liste = await (this.pont()?.lister() ?? fichiers.recents());
    if (tour !== this.tour) return;
    // Il a disparu depuis la dernière fois : cela se dit, une fois. Le morceau ouvert, lui, n'a pas bougé.
    if (commun?.perdu === true && this.commun?.perdu !== true) oups(T.rate.perdu);
    this.commun = commun;
    this.fichiers = liste;
    for (const r of liste) {
      // Celui qui est encore dans iCloud ne descend pas pour si peu : sa pochette le dit.
      if (this.lus[cleDe(r)] !== undefined || r.chemin === atelier.fichier?.chemin || r.pasLa === true) continue;
      const lu = await fichiers.regarder(r.chemin);
      if (tour !== this.tour) return;
      let p: Omit<Pochette, 'nom'> = INCONNUE;
      try {
        if (lu.ok) p = pochetteDe(lireProjet(lu.texte));
      } catch (e) {
        // Il ne se lit pas : sa pochette n'en dit rien, et OPEN dira pourquoi.
        console.warn(`${r.chemin} : ${String(e)}`);
      }
      this.lus = { ...this.lus, [cleDe(r)]: p };
    }
  }

  // --- Ouvrir, commencer ----------------------------------------------------------------------------------------

  /** Un geste à la fois : le suivant attend que le morceau soit là. */
  private async unSeul(faire: () => Promise<void>): Promise<void> {
    if (this.enRoute) return;
    this.enRoute = true;
    try {
      await faire();
    } finally {
      this.enRoute = false;
      void this.relire();
    }
  }
  /** OPEN : le disque qu'on a devant soi. Le morceau qu'il remplace s'enregistre d'abord, s'il a changé. */
  ouvrir(): Promise<void> {
    const { chemin } = this.ici;
    if (chemin === null || this.estOuvert) return Promise.resolve();
    const pasLa = this.fichiers.find((f) => f.chemin === chemin)?.pasLa === true;
    return this.unSeul(async () => {
      // Il descend d'iCloud : elle attend avec nous, aussi longtemps qu'il faut.
      let la = false;
      const attente = async (): Promise<void> => {
        while (pasLa && !la) await passer('pieuvre-attend', { morceau: this.ici.nom }, 1.7);
      };
      void attente();
      const dit = atelier.annonce;
      await atelier.rouvrir(chemin);
      la = true;
      if (atelier.fichier?.chemin !== chemin) return direLeRefus(dit);
      this.voulu = null;
      briques.passer('pieuvre-noeud', { charge: 100 }, 1.3, DISQUES);
    });
  }
  /** FROM FILES : le sélecteur du système ; ce qu'on y choisit entre dans le dossier, en copie, et s'ouvre. */
  importer(): Promise<void> {
    return this.unSeul(async () => {
      const [avant, dit] = [atelier.projet, atelier.annonce];
      await atelier.ouvrir();
      if (atelier.projet === avant) {
        if (atelier.annonce !== dit && atelier.annonce?.erreur === true) direLeRefus(dit);
        return;
      }
      this.voulu = null;
      etabli.fermer();
    });
  }
  /** SHARED, et CHANGE : le sélecteur du système, pour le dossier que les appareils partagent. Ses morceaux arrivent dans
   * l'étagère ; ceux d'un dossier qu'on quitte y restent. Refermé sans rien choisir, rien ne change. */
  partager(): Promise<void> {
    return this.unSeul(async () => {
      const r = await this.pont()?.commun.choisir();
      if (r?.ok === false && r.raison !== 'annule') oups(T.rate.dossier);
      if (r?.ok === true) etabli.fermer();
    });
  }
  /** Ne plus le partager : ses morceaux restent où ils sont, et sortent de l'étagère. */
  nePlusPartager(): Promise<void> {
    return this.unSeul(async () => {
      await this.pont()?.commun.oublier();
      this.voulu = null;
    });
  }
  /** NEW : un style part de sa boucle, et joue aussitôt ; rien, en silence. On reste sur SONG. */
  commencer(style: Style | null): Promise<void> {
    return this.unSeul(async () => {
      if (!(await atelier.nouveau(style === null ? projetVide : () => projetDuStyle(style), style !== null))) return;
      this.voulu = null;
      etabli.aller('song');
      requestAnimationFrame(() => briques.passer('annonce-oeuf', { nom: court(atelier.titre) }, 2.2, DISQUES));
    });
  }

  // --- Ce que seule une coque sait faire de son dossier ---------------------------------------------------------------

  /** Une copie, à côté : elle vient devant. */
  doubler(): Promise<void> {
    return this.avecSonFichier(async (chemin, pont) => {
      const r = await pont.dupliquer(chemin);
      if (!r.ok) return oups(T.rate.ecrire);
      this.fichiers = [{ chemin: r.chemin, nom: r.nom, present: true }, ...this.fichiers];
      this.voulu = r.chemin;
      etabli.fermer();
      requestAnimationFrame(() => briques.passer('annonce-copie', { quoi: court(r.nom) }, 1.5, DISQUES));
    });
  }
  /** La feuille de partage du système, pour ce morceau. */
  envoyer(): Promise<void> {
    return this.avecSonFichier(async (chemin, pont) => {
      const r = await pont.partager(chemin);
      if (!r.ok && r.raison !== 'annule') oups(T.rate.exporter);
    });
  }
  /** Le retire pour de bon : la feuille l'a demandé. S'il est ouvert, le suivant s'ouvre d'abord, ou un morceau vide. */
  retirer(): Promise<void> {
    // Un morceau qui ne se lit pas (trop récent, abîmé) ne prend pas la suite : on ne pourrait plus rien ôter.
    const suivant =
      this.liste.find((d) => d !== this.ici && d.chemin !== null && d.ton !== INCONNUE.ton)?.chemin ?? null;
    const ouvert = this.estOuvert;
    return this.avecSonFichier(async (chemin, pont) => {
      if (ouvert) {
        if (suivant === null) await atelier.nouveau();
        else await atelier.rouvrir(suivant);
        // Il est encore là : rien ne se retire sous un morceau ouvert.
        if (atelier.fichier?.chemin === chemin) return oups(T.rate.ouvrir);
        etabli.aller('song');
      }
      const r = await pont.retirer(chemin);
      this.voulu = null;
      if (!r.ok) return oups(T.rate.ecrire);
      this.fichiers = this.fichiers.filter((f) => f.chemin !== chemin);
    });
  }
  /** Le morceau ouvert s'écrit d'abord : ce qu'on copie ou qu'on envoie est ce qu'on entend. */
  private avecSonFichier(
    faire: (chemin: string, pont: NonNullable<typeof window.atelier.morceaux>) => Promise<void>,
  ): Promise<void> {
    const pont = this.pont();
    if (pont === null) return Promise.resolve();
    const [{ chemin }, ouvert] = [this.ici, this.estOuvert];
    return this.unSeul(async () => {
      if (ouvert && (chemin === null || atelier.modifie) && !(await atelier.enregistrer())) return oups(T.rate.ecrire);
      const ou = ouvert ? (atelier.fichier?.chemin ?? null) : chemin;
      if (ou !== null) await faire(ou, pont);
    });
  }

  // --- Exporter ----------------------------------------------------------------------------------------------------

  /** EXPORT : le morceau ouvert, en WAV. La bouteille part, elle attend, c'est fait ; dans une coque, la feuille de
   * partage s'ouvre à la fin. */
  async exporter(): Promise<void> {
    if (atelier.exporte) return;
    const nom = court(atelier.titre);
    // Dans une coque, un morceau repris de la DS prend la console : la musique se tait le temps de l'export.
    const seTait = atelier.joue && this.pont() !== null && prendLaConsole(atelier.projet);
    if (!(await atelier.exporter())) return oups(T.rate.exporter);
    if (seTait) await passer('pieuvre-chut', { piste: T.musique.toUpperCase() }, 1.7);
    await passer('bouteille', { nom }, 1.9);
    while (atelier.exporte) {
      // Ailleurs que devant les disques, elle ne couvre rien : on attend sans le dire.
      if (briques.posees.some((b) => b.id === DISQUES)) await passer('pieuvre-attend', { morceau: nom }, 1.7);
      else await attendre(0.3);
    }
    if (atelier.annonce?.erreur === true) oups(T.rate.exporter);
    else briques.passer('annonce-bravo', { quoi: T.export.toUpperCase() }, 1.8, DISQUES);
  }
}

/** Un morceau du dossier partagé se nomme « commun/… » (pont-coque/fichiers.ts). */
const estPartage = (chemin: string | null): boolean => chemin?.startsWith('commun/') === true;
const cleDe = (r: Recent): string => `${r.chemin} ${r.modifie ?? ''}`;

export const etagere = new Etagere();
