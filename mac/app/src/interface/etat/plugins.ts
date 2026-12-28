// Les plugins du Mac, vus de l'app, sans Svelte : ce qu'on attend du moteur, et ce qu'on en fait. L'état d'un plugin est
// chez le moteur ; le morceau en garde une copie, relue quand le moteur dit qu'elle a changé. Ce que l'écran en lit :
// plugins.svelte.ts. Essayé dans essais/unitaires/simple-plugins.test.ts.
import { ETAT_MAX, pluginDe, versBase64, type Operation, type Projet } from '../../modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';

/** plugin_dit.presence (contrats/messages.json). */
export const PRESENCE = { manque: 0, la: 1, refuse: 2, ecarte: 3, attend: 4 } as const;
/** plugin_fenetre.etat. */
export const FENETRE = { fermee: 0, ouverte: 1, souvre: 2 } as const;

export type GarderEtat = Extract<Operation, { op: 'garder_etat' }>;

/** « tranche/emplacement ». */
export const place = (tranche: number, rang: number): string => `${tranche}/${rang}`;

/**
 * Ce qui était rangé par place, une fois l'effet de « de » passé en « vers » : ceux d'entre les deux glissent d'un cran,
 * comme dans le moteur, qui n'en dit rien.
 */
export function deplacees<T>(
  par: Readonly<Record<string, T>>,
  tranche: number,
  de: number,
  vers: number,
): Record<string, T> {
  const ou = (rang: number): number => {
    if (rang === de) return vers;
    if (de < vers) return rang > de && rang <= vers ? rang - 1 : rang;
    return rang >= vers && rang < de ? rang + 1 : rang;
  };
  return Object.fromEntries(
    Object.entries(par).map(([cle, v]) => {
      const [t, rang] = cle.split('/').map(Number);
      return [t === tranche && rang !== undefined ? place(tranche, ou(rang)) : cle, v];
    }),
  );
}

/** Pourquoi on lit un état. « tourne » : l'utilisateur y a touché, cela s'annule ; « garde » : on veut seulement le dernier
 * (il vient d'être posé, on enregistre), et cela ne s'annule pas. */
export type Raison = 'tourne' | 'garde';

interface Demande {
  readonly depuis: number;
  raison: Raison;
  /** L'état qui vient n'est plus celui qu'on voulait : un autre a été donné, l'emplacement a changé. */
  perdue: boolean;
  /** À relire dès que la réponse est là : on l'a redemandé entre-temps. */
  encore: Raison | null;
}

export interface Prises {
  envoyer(m: MessageDeLInterface): boolean;
  /** Le morceau que joue le moteur ; null : il en joue un autre (une écoute, un essai de son). */
  projet(): Projet | null;
  /** Range l'état au morceau. « geste » : le numéro de son annulation ; null : il ne s'annule pas. */
  garder(o: GarderEtat, geste: number | null): void;
  geste(): number;
  maintenant(): number;
}

/** Deux changements plus proches que cela sont du même geste. Le moteur les dit tous les quarts de seconde tant que cela
 * bouge, et une fois encore quand cela s'arrête. */
export const MEME_GESTE_MS = 800;
/** Ce que le plugin dit d'un état qu'on vient de lui donner n'est que son écho : le moteur le tait une demi-seconde, et ce
 * qui était déjà en route quand on l'a donné ne compte plus. */
export const ECHO_MS = 500;
/** Sans réponse depuis tout ce temps, elle ne viendra plus : le moteur n'avait pas de plugin là. */
const PERDUE_MS = 5000;

/** Lire les états, un à la fois par emplacement, et ne jamais ranger celui d'un autre. */
export class Lectures {
  private readonly demandes = new Map<string, Demande>();
  private readonly gestes = new Map<string, { numero: number; dernier: number }>();
  private readonly donnes = new Map<string, number>();
  private readonly attentes: (() => void)[] = [];

  constructor(private readonly p: Prises) {}

  /** Une lecture est en route. */
  get enCours(): boolean {
    const vieux = this.p.maintenant() - PERDUE_MS;
    return [...this.demandes.values()].some((d) => d.depuis > vieux);
  }

  lire(tranche: number, rang: number, raison: Raison): void {
    const projet = this.p.projet();
    if (projet === null || pluginDe(projet, tranche, rang) === undefined) return;
    const la = place(tranche, rang);
    const avant = this.demandes.get(la);
    if (avant !== undefined && avant.depuis > this.p.maintenant() - PERDUE_MS) {
      // La réponse en route a pu partir avant ce changement : on relira après elle. Elle peut aussi le porter déjà : elle
      // s'annulera donc comme lui.
      avant.encore = avant.encore === 'tourne' ? 'tourne' : raison;
      if (raison === 'tourne') avant.raison = raison;
      return;
    }
    const demande: Demande = { depuis: this.p.maintenant(), raison, perdue: false, encore: null };
    if (this.p.envoyer({ type: 'plugin_etat_lire', tranche, emplacement: rang })) this.demandes.set(la, demande);
  }

  /** Le moteur dit que cet état a changé. */
  aChange(tranche: number, rang: number): void {
    if (this.p.maintenant() - (this.donnes.get(place(tranche, rang)) ?? -Infinity) < ECHO_MS) return;
    this.geste(tranche, rang);
    this.lire(tranche, rang, 'tourne');
  }

  /** Le numéro du geste en cours chez ce plugin, ou d'un nouveau : ce qu'on y tourne s'annule d'un coup, un bouton tenu et l'état
   * qui le suit ensemble. */
  geste(tranche: number, rang: number): number {
    const la = place(tranche, rang);
    const ici = this.p.maintenant();
    const g = this.gestes.get(la);
    if (g !== undefined && ici - g.dernier <= MEME_GESTE_MS) {
      g.dernier = ici;
      return g.numero;
    }
    const neuf = { numero: this.p.geste(), dernier: ici };
    this.gestes.set(la, neuf);
    return neuf.numero;
  }

  /** La réponse du moteur. */
  recevoir(m: Extract<MessageDuMoteur, { type: 'plugin_etat_dit' }>): void {
    const la = place(m.tranche, m.emplacement);
    const d = this.demandes.get(la);
    this.demandes.delete(la);
    if (d?.perdue === false) this.ranger(m, d.raison);
    if (d !== undefined && d.encore !== null) this.lire(m.tranche, m.emplacement, d.encore);
    if (!this.enCours) for (const finir of this.attentes.splice(0)) finir();
  }

  private ranger(m: Extract<MessageDuMoteur, { type: 'plugin_etat_dit' }>, raison: Raison): void {
    const projet = this.p.projet();
    const plugin = projet === null ? undefined : pluginDe(projet, m.tranche, m.emplacement);
    if (plugin?.id !== m.id || m.etat.length === 0 || m.etat.length > ETAT_MAX) return;
    const etat = versBase64(m.etat);
    if (etat === plugin.etat) return;
    // Le premier qu'on lit d'un plugin est celui qu'il a en arrivant : personne n'y a encore touché.
    const tourne = raison === 'tourne' && plugin.etat !== '';
    const numero = tourne ? (this.gestes.get(place(m.tranche, m.emplacement))?.numero ?? this.p.geste()) : null;
    this.p.garder({ op: 'garder_etat', tranche: m.tranche, emplacement: m.emplacement, id: m.id, etat }, numero);
  }

  /** Ce qui part au moteur, une fois en route : ce qu'on attendait d'un emplacement peut ne plus y être. */
  envoye(m: MessageDeLInterface): void {
    if (m.type === 'plugin_etat') {
      // Une annulation l'emporte sur ce qu'on lisait.
      const la = place(m.tranche, m.emplacement);
      this.donnes.set(la, this.p.maintenant());
      this.gestes.delete(la);
      this.perdre(la);
    } else if (m.type === 'effet') this.perdre(place(m.tranche, m.emplacement));
    else if (m.type === 'effet_deplacer') this.suivre(m.tranche, m.de, m.vers);
    else if (m.type === 'projet_debut' || m.type === 'ds_projet') {
      for (const la of this.demandes.keys()) this.perdre(la);
      this.gestes.clear();
    }
  }

  private perdre(la: string): void {
    const d = this.demandes.get(la);
    if (d === undefined) return;
    d.perdue = true;
    d.encore = null;
  }

  private suivre(tranche: number, de: number, vers: number): void {
    const attendues: [number, Raison][] = [];
    for (const [la, d] of this.demandes) {
      const [t, rang = 0] = la.split('/').map(Number);
      if (t !== tranche) continue;
      if (!d.perdue) attendues.push([rang, d.encore === 'tourne' ? 'tourne' : d.raison]);
      this.perdre(la);
    }
    // Ce qu'on attendait de cette place se redemande là où l'effet est passé.
    const ou = deplacees(Object.fromEntries(attendues.map(([r, x]) => [place(tranche, r), x])), tranche, de, vers);
    for (const [la, raison] of Object.entries(ou)) this.lire(tranche, Number(la.split('/')[1]), raison);
  }

  /** Un autre moteur, ou plus aucun : rien de ce qu'on attendait ne viendra. */
  oublier(): void {
    this.demandes.clear();
    this.gestes.clear();
    this.donnes.clear();
    for (const finir of this.attentes.splice(0)) finir();
  }

  /** Quand plus aucune lecture n'est en route ; « auPlus » millisecondes : un plugin retenu par un menu ne répond pas. */
  finies(auPlus: number): Promise<void> {
    if (!this.enCours) return Promise.resolve();
    return new Promise((ok) => {
      const minuterie = setTimeout(ok, auPlus);
      this.attentes.push(() => {
        clearTimeout(minuterie);
        ok();
      });
    });
  }
}

/** Un plugin qu'on peut poser, tel que le moteur le présente. */
export type Trouve = Extract<MessageDuMoteur, { type: 'plugins' }>['trouves'][number];

export interface Editeur {
  readonly nom: string;
  readonly plugins: readonly Trouve[];
}

const sansAccents = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const range = (a: string, b: string): number => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

/** Les plugins par éditeur, chacun dans l'ordre des lettres. « cherche » : chaque mot est dans le nom ou l'éditeur.
 * « inconnu » : le nom sous lequel se rangent ceux qui n'en disent pas. */
export function parEditeur(trouves: readonly Trouve[], cherche: string, inconnu: string): readonly Editeur[] {
  const mots = sansAccents(cherche)
    .split(/\s+/)
    .filter((m) => m !== '');
  const par = new Map<string, Trouve[]>();
  for (const t of trouves) {
    const dit = sansAccents(`${t.nom} ${t.editeur}`);
    if (!mots.every((m) => dit.includes(m))) continue;
    const editeur = t.editeur.trim() || inconnu;
    par.set(editeur, [...(par.get(editeur) ?? []), t]);
  }
  return [...par]
    .map(([nom, plugins]) => ({ nom, plugins: plugins.sort((a, b) => range(a.nom, b.nom)) }))
    .sort((a, b) => range(a.nom, b.nom));
}
