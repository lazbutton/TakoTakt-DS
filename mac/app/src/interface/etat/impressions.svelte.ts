// TakoTakt Atelier : les bras imprimés (PRINT, S642). Un bras joué par un plugin se rend en boucles, rangées dans le morceau à
// côté de lui ; un appareil qui n'a pas le plugin les joue. Les écrans passent par atelier.impressions, jamais par les
// messages. Le mode d'emploi : LISEZMOI.md, « Les bras imprimés ». Les lois : modele/imprimer.ts.
import { coder, type MessageVersMoteur } from '../../gen/protocole';
import {
  compiler,
  ecritDuBras,
  empreinteDuBras,
  etatDImpression,
  impulsionsDuBras,
  placePourImprimer,
  joueSonImpression,
  poidsDUneImpression,
  poidsPrevu,
  pourquoiPasImprimer,
  projetAImprimer,
  SANS_PLUGIN,
  variationsDuBras,
  versBase64,
  type BoucleImprimee,
  type EtatDImpression,
  type Impression,
  type Machine,
  type Operation,
  type Projet,
} from '../../modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';

/** Ce qu'il faut de l'app ouverte (atelier.svelte.ts). */
export interface HoteDesImpressions {
  projet(): Projet;
  /** Le moteur joue-t-il ce morceau ? */
  leNotre(): boolean;
  envoyer(m: MessageDeLInterface): boolean;
  /** Relit l'état des plugins du morceau ; null : rien à relire. */
  relire(): Promise<void> | null;
  /** Les plugins de ce bras qui ne jouent pas, par leur nom. */
  muets(tranche: number): readonly string[];
  operer(o: Operation): void;
  /** Ce que joue cette machine a changé. « dire » faux : le moteur recevra bientôt tout le morceau. */
  jouerSur(m: Machine, dire: boolean): void;
}

/** Pourquoi un bras ne s'est pas imprimé. « plugin » : l'un des siens ne joue pas ici, il n'y a rien à rendre ; « kit »,
 * « ds », « entree », « suite », « long » : pourquoiPasImprimer ; « lourd » : elle ne tient pas dans le morceau, qui n'a pas changé ; « vide » : rien
 * n'y sonne ; « autre » : le bras n'est plus là ; « arret » : on l'a arrêtée ; « moteur » : il n'est pas là, ou il a échoué. */
export type PasImprime =
  'plugin' | 'kit' | 'ds' | 'entree' | 'suite' | 'long' | 'lourd' | 'vide' | 'autre' | 'arret' | 'moteur';
export type FinDImpression =
  | { readonly ok: true; readonly poids: number }
  | { readonly ok: false; readonly raison: PasImprime; readonly detail: string };

/** Ce qu'on peut dire d'un bras avant de l'imprimer. */
export interface AvantDImprimer {
  /** Ce qui l'en empêche ; null : rien. */
  readonly pourquoi: PasImprime | null;
  /** À peu près, dans les 16 Mo du morceau, et ce qu'il y reste. En octets de son fichier. */
  readonly poids: number;
  readonly place: number;
}

let jetons = 0;

export class Impressions {
  /** Celle qui se fait : son bras, et où elle en est, de 0 à 1 ; null : aucune. */
  enCours = $state.raw<{ readonly tranche: number; readonly part: number } | null>(null);
  /** Les bras dont on écoute l'impression, alors qu'on a leurs plugins. */
  ecoutes = $state.raw<readonly number[]>([]);
  /** Les plugins qui ne jouent pas ici, tels que le moteur l'a dit : il n'y en a pas, ou il a été refusé, ou écarté. */
  private absents: Readonly<Record<string, 'absent' | 'ecarte'>> = {};
  private telephone = false;
  private demande: { readonly jeton: number; readonly boucles: BoucleImprimee[]; readonly finir: (f: FinDImpression) => void } | null = null; // prettier-ignore

  constructor(private readonly h: HoteDesImpressions) {}

  // Lire

  /** L'impression de ce bras : à jour ou non, les variations qui lui manquent, son poids ; null : il n'en a pas. */
  etat(tranche: number): EtatDImpression | null {
    return etatDImpression(this.h.projet(), tranche);
  }
  /** Joue-t-on ses boucles en ce moment, faute de plugin ou parce qu'on l'a demandé ? (Ses notes changées, non : ses voix.) */
  joue(tranche: number): boolean {
    return joueSonImpression(this.h.projet(), tranche, this.machine);
  }
  avant(tranche: number): AvantDImprimer {
    const p = this.h.projet();
    const muets = this.h.muets(tranche);
    return {
      pourquoi: pourquoiPasImprimer(p, tranche) ?? (muets.length > 0 ? 'plugin' : null),
      poids: poidsPrevu(p, tranche),
      place: placePourImprimer(p, tranche),
    };
  }

  // Faire

  /** Imprime ce bras, et le range au morceau en une opération qui s'annule. La musique continue. Une seule à la fois. */
  async imprimer(tranche: number): Promise<FinDImpression> {
    const non = (raison: PasImprime, detail = ''): FinDImpression => ({ ok: false, raison, detail });
    if (this.demande !== null || this.enCours !== null || !this.h.leNotre()) return non('moteur');
    const deja = pourquoiPasImprimer(this.h.projet(), tranche);
    if (deja !== null) return non(deja);
    this.enCours = { tranche, part: 0 };
    try {
      // Le plugin tel qu'il est maintenant, pas tel qu'on l'a enregistré la dernière fois.
      const relu = this.h.relire();
      if (relu !== null) await relu;
      const p = this.h.projet();
      const muets = this.h.muets(tranche);
      const pourquoi = pourquoiPasImprimer(p, tranche);
      if (pourquoi !== null) return non(pourquoi);
      if (muets.length > 0) return non('plugin', muets.join(', '));
      const [cle, ecrit] = [empreinteDuBras(p, tranche), ecritDuBras(p, tranche)];
      const fin = await this.demander(p, tranche);
      if (!fin.ok) return fin;
      const boucles = fin.boucles;
      if (boucles.length === 0) return non('vide');
      const imprime: Impression = { cle, ecrit, boucles };
      const [poids, la] = [poidsDUneImpression(imprime), this.h.projet()];
      if (la.pistes[tranche] === undefined || pourquoiPasImprimer(la, tranche) === 'kit') return non('autre');
      // Elle pèse ce qu'elle pèse : trop pour le morceau, celle d'avant y reste, et rien n'est perdu.
      if (poids > placePourImprimer(la, tranche)) return non('lourd');
      this.h.operer({ op: 'imprimer', tranche, imprime });
      return { ok: true, poids };
    } finally {
      this.enCours = null;
    }
  }
  /** Arrête celle qui se fait ; le morceau n'a pas changé. */
  arreter(): void {
    const d = this.demande;
    if (d === null) return;
    this.h.envoyer({ type: 'imprimer', jeton: d.jeton, tranche: 0, impulsions: 0, variations: 0, projet: new Uint8Array() }); // prettier-ignore
    this.finir({ ok: false, raison: 'arret', detail: '' });
  }
  /** Ce bras n'est plus imprimé. */
  retirer(tranche: number): void {
    this.h.operer({ op: 'imprimer', tranche, imprime: null });
  }
  /** Écoute l'impression à la place du bras vivant, pour les comparer ; rien n'en va au morceau. */
  ecouter(tranche: number, oui: boolean): void {
    if (this.ecoutes.includes(tranche) === oui) return;
    const autres = this.ecoutes.filter((t) => t !== tranche);
    this.ecoutes = oui ? [...autres, tranche] : autres;
    this.direLaMachine();
  }

  private demander(
    p: Projet,
    tranche: number,
  ): Promise<{ ok: true; boucles: readonly BoucleImprimee[] } | Extract<FinDImpression, { ok: false }>> {
    const jeton = (jetons = (jetons + 1) % 0x1_0000_0000);
    const boucles: BoucleImprimee[] = [];
    const messages: readonly MessageVersMoteur[] = compiler(projetAImprimer(p, tranche));
    const lettres = variationsDuBras(p, tranche).reduce((n, v) => n | (1 << v), 0);
    return new Promise((rendre) => {
      this.demande = {
        jeton,
        boucles,
        finir: (f) => rendre(f.ok ? { ok: true, boucles } : f),
      };
      const parti = this.h.envoyer({
        // Après H, les lettres ne tiennent plus dans l'octet du premier message.
        type: lettres > 0xff ? 'imprimer_lettres' : 'imprimer',
        jeton,
        tranche,
        impulsions: impulsionsDuBras(p, tranche),
        variations: lettres,
        projet: boutABout(messages.map((m) => coder(m))),
      });
      if (!parti) this.finir({ ok: false, raison: 'moteur', detail: '' });
    });
  }
  private finir(f: FinDImpression): void {
    const d = this.demande;
    this.demande = null;
    d?.finir(f);
  }

  // Suivre le moteur

  readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type !== 'imprimee' && m.type !== 'impression_avance' && m.type !== 'impression_finie') return;
    const d = this.demande;
    if (d?.jeton !== m.jeton) return;
    if (m.type === 'imprimee') {
      const { variation, impulsions, trames, tete, gain, octets } = m;
      d.boucles.push({ variation, impulsions, trames, tete, gain, octets: versBase64(octets) });
    } else if (m.type === 'impression_avance') {
      if (this.enCours !== null) this.enCours = { ...this.enCours, part: m.part };
    } else if (m.ok === 1) this.finir({ ok: true, poids: 0 });
    else this.finir({ ok: false, raison: 'moteur', detail: m.texte });
  };
  /** Le moteur est parti : ce qu'il rendait avec lui, et ce qu'il disait de ses plugins. */
  moteurNeuf(): void {
    this.finir({ ok: false, raison: 'moteur', detail: '' });
    this.absents = {};
    this.direLaMachine(false);
  }
  /** Un autre morceau s'ouvre. */
  autreMorceau(): void {
    this.arreter();
    this.ecoutes = [];
    this.direLaMachine(false);
  }

  // Ce que joue cette machine

  /** Une app de téléphone : aucun plugin, jamais. */
  surUnTelephone(): void {
    this.telephone = true;
    this.direLaMachine(false);
  }
  /** Ce plugin ne joue pas ici (absent ; refusé, ou écarté après un plantage) : les bras imprimés qui le voulaient passent à
   * leurs boucles. null : il joue. */
  manque(id: string, comment: 'absent' | 'ecarte' | null): void {
    if ((this.absents[id] ?? null) === comment) return;
    const autres = Object.fromEntries(Object.entries(this.absents).filter(([x]) => x !== id));
    this.absents = comment === null ? autres : { ...autres, [id]: comment };
    this.direLaMachine();
  }
  /** On cherche de nouveau : ceux qu'on avait écartés ont droit à un autre essai. « trouves » : seulement les absents, que la
   * liste vient de trouver (un écarté y est toujours, et replanterait). */
  reessayer(trouves?: readonly string[]): void {
    const restent = Object.entries(this.absents).filter(([id, x]) => trouves !== undefined && (x === 'ecarte' || !trouves.includes(id))); // prettier-ignore
    if (restent.length === Object.keys(this.absents).length) return;
    this.absents = Object.fromEntries(restent);
    this.direLaMachine();
  }
  machine: Machine = { manque: () => false };
  private direLaMachine(dire = true): void {
    const { absents, ecoutes } = this;
    this.machine = {
      manque: this.telephone ? SANS_PLUGIN.manque : (id) => absents[id] !== undefined,
      ...(ecoutes.length === 0 ? {} : { imprimes: ecoutes }),
    };
    this.h.jouerSur(this.machine, dire);
  }
}

function boutABout(l: readonly Uint8Array[]): Uint8Array {
  const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0));
  l.reduce((ou, x) => (o.set(x, ou), ou + x.length), 0);
  return o;
}
