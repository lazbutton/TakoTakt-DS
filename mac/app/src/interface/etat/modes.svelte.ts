// TakoTakt Atelier, la fenêtre à deux modes (S100) : le mode (Compo, Live), le tiroir déplié par-dessus, la taille
// de la fenêtre et sa mise en page, les mesures qu'on demande à voir. Il s'ajoute à « lieux » sans rien lui retirer :
// la feuille ouverte, le pas tenu, la mesure regardée et l'accord choisi restent à lieux, la piste choisie à
// atelier.piste. Le mode d'emploi : ../modes/LISEZMOI.md.
//
//   modes.aller('live')             modes.basculer()               (Tab)
//   modes.ouvrirTiroir('son')       modes.fermerTiroir()           modes.basculerTiroir('accords')
//   modes.deplierLeMixage()         modes.replierLeMixage()        (le tiroir, ou les tranches d'une grande fenêtre)
//   modes.voirMesures(4)            modes.voirMesures(null)        (« Voir 1 · 2 · 4 » ; null : celles qui tiennent)
//   modes.taille                    la mise en page : modes/taille.ts, un seul calcul pour tous
//   modes.enFuts                    la piste choisie est un kit, et son écran est là (S300) : zones futs et fut
//   modes.expert                    « Expert » (S200) : ce qui sort de l'écran y revient. {#if modes.expert}, rien d'autre
//   modes.basculerExpert()          l'interrupteur de la barre, le menu, ⌥⌘E : il change, et l'app le dit
//   modes.mettreExpert(true)        sans rien dire : un essai, la galerie
import { aUnKit, BATTERIE, type Json } from '../../modele';
import { MESURES_VUES, seRecouvrent, taille, TIROIRS, type Mesures, type NomDeZone, type Place } from '../modes/taille';
import { SIMPLE } from '../textes/simple';
import { atelier } from './atelier.svelte';
import { futs } from './futs.svelte';
import { Garde } from './garder';
import { lieux } from './lieux.svelte';

export const MODES = ['compo', 'live'] as const;
export type Mode = (typeof MODES)[number];
/** Les zones de chaque mode, dans l'ordre où Tab les parcourt : le centre, la droite, le bas. */
export const ZONES_DU_MODE: Readonly<Record<Mode, readonly NomDeZone[]>> = {
  compo: ['grille', 'son', 'pistes'],
  live: ['scenes', 'live', 'pistes'],
};

/** Ce qui prend la place d'une zone quand on est devant un kit. */
const POUR_UN_KIT = { grille: 'futs', son: 'fut', scenes: 'scenes-futs', live: 'live-futs' } as const;

const CLE_VOIR = 'modes.voir';
const CLE_REPLIE = 'modes.replie';
/** Où « Expert » est gardé, dans le localStorage de l'app : « oui » ou « non ». */
export const CLE_EXPERT = 'modes.expert';
/** Ce qui est à l'app, et non au projet. Sans fenêtre (un essai sous Node), rien ne se garde. */
function lu(cle: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function noter(cle: string, valeur: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(cle, valeur);
  } catch (e) {
    console.warn(`${cle} : ${String(e)}`);
  }
}

const unMode = (v: Json): v is Mode => MODES.some((m) => m === v);
const desMesures = (v: number): v is Mesures => MESURES_VUES.some((m) => m === v);

export class Modes {
  /** Le tiroir déplié par-dessus les zones : le nom de son dossier dans modes/tiroirs/, ou rien. */
  tiroir = $state<string | null>(null);
  /** Ce que mesure la fenêtre, barre comprise. */
  largeur = $state(1440);
  hauteur = $state(900);
  /** Les mesures qu'on demande à voir ; null : celles qui tiennent. */
  voir = $state<Mesures | null>(((v) => (desMesures(v) ? v : null))(Number(lu(CLE_VOIR))));
  /** La bande repliée en places, dans une fenêtre où les tranches tiendraient. */
  replie = $state(lu(CLE_REPLIE) === 'oui');
  /** « Expert » : ce que le plan « au plus simple » sort de l'écran y revient. Éteint au premier lancement ; à l'app
   * (localStorage), jamais au morceau. Ce qu'il cache s'écrit {#if modes.expert} : ni focus, ni calcul. */
  expert = $state(lu(CLE_EXPERT) === 'oui');

  // Gardé avec le projet (etat/garder.ts) : un projet rouvert revient dans son mode.
  private readonly gardeMode = new Garde<Mode>('modes.mode', 'compo', unMode);

  /** Le mode où l'on est. */
  readonly mode = $derived(this.gardeMode.v);
  /** La mise en page de la fenêtre : ce que chaque zone lit, sans rien recalculer. */
  readonly taille = $derived(
    taille(this.largeur, this.hauteur, { voir: this.voir, replie: this.replie, forme: futs.vue === 'forme' }),
  );
  /** Les zones que la fenêtre a de quoi montrer (trouver.ts), qu'elle dit en arrivant. Une zone d'un kit qui n'y est pas
   * laisse celle de tous. */
  posees = $state.raw<readonly NomDeZone[]>([]);
  /** On écrit un kit, dans son écran à lui : huit lignes, et non la grille de tous. */
  readonly enFuts = $derived.by(() => this.posees.includes('futs') && aUnKit(atelier.projet, atelier.piste));
  /** Les zones que montre le mode : celles d'un kit quand on est devant un kit. En Live, celles des fûts sont à la
   * batterie, et s'ouvrent chacune de son côté (futs.scenes, futs.panneau). */
  readonly zones = $derived.by((): readonly NomDeZone[] => {
    const kit = aUnKit(atelier.projet, atelier.piste);
    const batterie = atelier.projet.pistes[BATTERIE] !== undefined;
    const veut = { grille: kit, son: kit, scenes: batterie && futs.scenes, live: batterie && futs.panneau };
    const l = ZONES_DU_MODE[this.mode].map((nom): NomDeZone => {
      if (nom !== 'grille' && nom !== 'son' && nom !== 'scenes' && nom !== 'live') return nom;
      const sienne = POUR_UN_KIT[nom];
      return veut[nom] && this.posees.includes(sienne) ? sienne : nom;
    });
    return l.every((nom, i) => nom === ZONES_DU_MODE[this.mode][i]) ? ZONES_DU_MODE[this.mode] : l;
  });
  /** La place du tiroir déplié ; un tiroir que la mise en page ne connaît pas prend le rang du haut. */
  readonly placeDuTiroir = $derived.by((): Place | null => {
    const nom = this.tiroir;
    if (nom === null) return null;
    const connu = TIROIRS.find((t) => t === nom);
    return this.taille.tiroirs[connu ?? 'son'];
  });
  /** Le mixage est sous les yeux : dans son tiroir, ou dans la bande d'une grande fenêtre. */
  readonly mixageDeplie = $derived(this.tiroir === 'mixage' || this.taille.bande === 'tranches');
  /** Le mixage montre les huit fûts du kit choisi, à la place des pistes. */
  readonly mixeLesFuts = $derived.by(() => futs.mixage && this.mixageDeplie && aUnKit(atelier.projet, atelier.piste));
  /** La teinte de la fenêtre (--piste) : celle de la piste choisie quand on écrit, celle de l'app quand on joue. */
  readonly teinte = $derived(this.mode === 'compo' ? (atelier.teinteDe(atelier.piste) ?? 'rose') : 'rose');

  // --- Aller ---------------------------------------------------------------------------------------

  /** Change de mode : le tiroir se replie, le pas tenu se lâche, un son à l'essai se décide. */
  aller(mode: Mode): void {
    if (mode === this.mode) return;
    atelier.finirEssai();
    this.tiroir = null;
    lieux.tenir(null);
    this.gardeMode.v = mode;
  }
  basculer(): void {
    this.aller(this.mode === 'compo' ? 'live' : 'compo');
  }
  // --- Les tiroirs ---------------------------------------------------------------------------------

  /** Déplie un tiroir : le nom de son dossier dans modes/tiroirs/. Un seul à la fois. */
  ouvrirTiroir(nom: string): void {
    // Là où la bande porte déjà les tranches, il n'y a rien à déplier.
    if (nom === 'mixage' && this.taille.bande === 'tranches') return;
    this.tiroir = nom;
  }
  fermerTiroir(): void {
    this.tiroir = null;
  }
  basculerTiroir(nom: string): void {
    if (this.tiroir === nom) this.fermerTiroir();
    else this.ouvrirTiroir(nom);
  }
  /** « Mixage » : les tranches dans la bande si la fenêtre a la hauteur, sinon le tiroir. */
  deplierLeMixage(): void {
    if (taille(this.largeur, this.hauteur, { voir: this.voir }).bande === 'tranches') this.replier(false);
    else this.ouvrirTiroir('mixage');
  }
  /** « Replier » : le tiroir se ferme ; dans une grande fenêtre, la bande revient à ses places. */
  replierLeMixage(): void {
    if (this.tiroir === 'mixage') this.fermerTiroir();
    else if (this.taille.bande === 'tranches') this.replier(true);
  }
  private replier(oui: boolean): void {
    this.replie = oui;
    noter(CLE_REPLIE, oui ? 'oui' : 'non');
  }
  /** Le tiroir déplié recouvre-t-il cette zone ? Elle s'assombrit alors, et ne se touche plus. */
  couverte(zone: NomDeZone): boolean {
    const place = this.placeDuTiroir;
    return place !== null && seRecouvrent(place, this.taille.zones[zone]);
  }

  // --- Expert --------------------------------------------------------------------------------------

  /** Allume ou éteint Expert, et le garde pour le lancement suivant. Sans annonce : un essai, la galerie. La fenêtre
   * referme le tiroir ou la feuille qui lui sont réservés quand on le quitte (Fenetre.svelte). */
  mettreExpert(oui: boolean): void {
    if (oui === this.expert) return;
    this.expert = oui;
    noter(CLE_EXPERT, oui ? 'oui' : 'non');
  }
  /** L'interrupteur de la barre, Présentation › Expert, ⌥⌘E : il change, et l'app le dit. */
  basculerExpert(): void {
    this.mettreExpert(!this.expert);
    atelier.annoncer(this.expert ? SIMPLE.expert.allume : SIMPLE.expert.eteint);
  }

  /** Le réglage a changé hors d'ici (un autre document de l'app ; dans un essai, « expert » d'essais/app/compo.ts) :
   * la fenêtre le relit, sans rien dire. « cle » : celle que nomme l'événement « storage » ; null : tout a été vidé. */
  relireExpert(cle: string | null): void {
    if (cle === null || cle === CLE_EXPERT) this.expert = lu(CLE_EXPERT) === 'oui';
  }

  // --- La taille -----------------------------------------------------------------------------------

  /** La fenêtre dit ce qu'elle mesure : à son arrivée, puis chaque fois qu'on la tire. */
  mesurer(largeur: number, hauteur: number): void {
    this.largeur = largeur;
    this.hauteur = hauteur;
    // Agrandie jusqu'à porter les tranches : le tiroir du mixage n'a plus rien à montrer de plus.
    if (this.tiroir === 'mixage' && this.taille.bande === 'tranches') this.tiroir = null;
  }
  /** « Voir 1 · 2 · 4 » ; null : celles qui tiennent d'elles-mêmes. */
  voirMesures(mesures: Mesures | null): void {
    this.voir = mesures;
    noter(CLE_VOIR, String(mesures ?? 0));
  }
}

/** Où l'on est, dans la fenêtre à deux modes. */
export const modes = new Modes();
