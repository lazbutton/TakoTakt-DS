// L'établi (S410, mac/PLAN-IPHONE.md) : où l'on est dans la nouvelle interface. La section (en haut), l'étape du son,
// lequel d'une série on règle (OSC 1 2 3), l'écran qu'une place montre quand plusieurs se la partagent, la rangée qu'un
// téléphone a amenée ; et ce qui s'ouvre à la place des écrans (les pistes, le plan). Il s'ajoute à « atelier » sans
// rien lui retirer : la piste choisie reste atelier.piste.
//
//   etabli.section                  etabli.aller('mix')
//   etabli.etape                    etabli.passerA('tone')          (celle de la piste choisie : un instrument, un kit)
//   etabli.quelDe('iris')           etabli.regler('iris', 1)        (FILTER 2)
//   etabli.voletDe('mix.3')         etabli.amenerLeVolet('mix.3', 1) (ECHO à la place de MASTER)
//   etabli.rangeeDe('mix')          etabli.amener('mix', 1)         (sur un téléphone : la seconde rangée d'écrans)
//   etabli.choix                    etabli.ouvrir('pistes')         etabli.fermer()
//
// Tout, sauf « choix », est gardé avec le projet (etat/garder.ts) : un morceau rouvert revient où on l'a laissé. Cela ne
// s'annule pas et ne dit pas le morceau modifié. Relu d'un fichier, donc de n'importe quoi : ce qui ne va pas vaut le
// défaut. Le mode d'emploi : ../etabli/LISEZMOI.md.
import type { Json } from '../../modele';
import { atelier } from './atelier.svelte';
import { Garde } from './garder';

/** Les cinq sections, dans l'ordre de la ligne du haut. Le nom d'une section est celui de son dossier. */
export const SECTIONS = ['song', 'compose', 'sound', 'mix', 'live'] as const;
export type Section = (typeof SECTIONS)[number];
/** Ce qu'est la piste choisie, pour les étapes de son son : un instrument, ou un kit. */
export type Sorte = 'inst' | 'kit';
/** La première étape de chacune, tant qu'on n'en a pas choisi d'autre. */
export const PREMIERE_ETAPE = 'pick';

/** Un rang par clé : des entiers de 0 à 63, rien d'autre. */
type Rangs = Readonly<Record<string, number>>;
type Etapes = Readonly<Record<Sorte, string>>;

const estUneSection = (v: Json): v is Section => typeof v === 'string' && (SECTIONS as readonly string[]).includes(v);
const estUnObjet = (v: Json): v is { readonly [cle: string]: Json } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const sontDesRangs = (v: Json): v is Rangs =>
  estUnObjet(v) && Object.values(v).every((x) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < 64);
const sontDesEtapes = (v: Json): v is Etapes =>
  estUnObjet(v) && typeof v['inst'] === 'string' && typeof v['kit'] === 'string' && Object.keys(v).length === 2;

export class Etabli {
  private readonly gardee = new Garde<Section>('etabli.section', 'sound', estUneSection);
  private readonly etapes = new Garde<Etapes>(
    'etabli.etapes',
    { inst: PREMIERE_ETAPE, kit: PREMIERE_ETAPE },
    sontDesEtapes,
  );
  private readonly quels = new Garde<Rangs>('etabli.quel', {}, sontDesRangs);
  private readonly volets = new Garde<Rangs>('etabli.volet', {}, sontDesRangs);
  private readonly rangees = new Garde<Rangs>('etabli.feuille', {}, sontDesRangs);

  /** Ce qui est ouvert à la place des écrans : le nom d'une feuille (« pistes », « plan »…) ; null : rien. À l'app,
   * pas au morceau : un morceau rouvert s'ouvre sur ses écrans. */
  choix = $state<string | null>(null);

  // --- La section -----------------------------------------------------------------------------------

  get section(): Section {
    return this.gardee.v;
  }
  /** Change de section ; ce qui était ouvert à la place des écrans se referme. */
  aller(section: Section): void {
    this.choix = null;
    this.gardee.v = section;
  }

  // --- L'étape du son -------------------------------------------------------------------------------

  /** Ce qu'est la piste choisie. */
  get sorte(): Sorte {
    return atelier.kit ? 'kit' : 'inst';
  }
  /** L'étape où l'on est, pour la piste choisie : un instrument et un kit ont chacun la leur. */
  get etape(): string {
    return this.etapes.v[this.sorte];
  }
  passerA(etape: string): void {
    this.choix = null;
    this.etapes.v = { ...this.etapes.v, [this.sorte]: etape };
  }

  // --- Lequel, quel volet, quelle rangée --------------------------------------------------------------

  /** Lequel d'une série cet écran montre (OSC 1 2 3, FILTER 1 2), compté de 0. « ecran » : son nom sur la page. */
  quelDe(ecran: string): number {
    return this.quels.v[ecran] ?? 0;
  }
  regler(ecran: string, rang: number): void {
    this.quels.v = { ...this.quels.v, [ecran]: rang };
  }
  /** L'écran que montre une place que plusieurs se partagent, compté de 0. « place » : sa clé. */
  voletDe(place: string): number {
    return this.volets.v[place] ?? 0;
  }
  /** Amène un autre écran à cette place : rien d'autre ne bouge sur la page. */
  amenerLeVolet(place: string, rang: number): void {
    this.volets.v = { ...this.volets.v, [place]: rang };
  }
  /** Sur un téléphone, la rangée d'écrans qu'on voit : deux places côte à côte. « page » : la clé de la page ;
   * « depart » : celle qu'on voit tant qu'on n'en a amené aucune. */
  rangeeDe(page: string, depart = 0): number {
    return this.rangees.v[page] ?? depart;
  }
  amener(page: string, rangee: number): void {
    this.choix = null;
    this.rangees.v = { ...this.rangees.v, [page]: rangee };
  }

  // --- À la place des écrans --------------------------------------------------------------------------

  /** Ouvre cette feuille à la place des écrans ; redemandée, elle se referme. */
  ouvrir(feuille: string): void {
    this.choix = this.choix === feuille ? null : feuille;
  }
  fermer(): void {
    this.choix = null;
  }
}

export const etabli = new Etabli();
