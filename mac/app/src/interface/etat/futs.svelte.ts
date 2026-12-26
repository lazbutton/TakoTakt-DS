// TakoTakt Atelier, la batterie (S300) : où l'on est dans un kit. Le fût choisi (celui qu'on touche, qu'on voit et qu'on
// règle), ce que montre le centre, la voie de la loupe, l'onglet du panneau, les fûts qui restent quand le kit change,
// et ce que le Live montre des fûts. Il vaut pour la piste choisie, quand elle est un kit. La frappe tenue reste
// lieux.pasTenu, les frappes choisies ecriture.choisis.
//
//   futs.choisi                     de 0 à 7 ; futs.choisir(2) le change, sans rien faire entendre
//   futs.toucher(2, { entendre: true, force: 100 })     le choisit et le frappe une fois
//   futs.vue = 'kits'               'lignes', 'kits', 'forme' (« Shape » : les lignes se tassent)
//   futs.voie = 'chance'            'force', 'coups', 'chance', 'avance', 'note'
//   futs.onglet = 'kit'             'fut', 'kit' ; choisir un fût ramène au sien
//   futs.epingles[2]                ce fût reste quand le kit change ; futs.epingler(2) le change
//   futs.scenes, futs.panneau       le Live montre les fûts à gauche, à droite
//   futs.mixage                     le mixage montre les huit fûts, quand la piste choisie est un kit (S324)
//   futs.teinte(2)                  le nom de sa teinte ('aigu') : style={enTeinte(futs.teinte(f))}
//
// Un fût frappé à la main (une touche du Mac, un pad, une touche d'un contrôleur) se choisit de lui-même ; une frappe du
// séquenceur, jamais.
import { NOMBRES } from '../../gen/registre';
import { choix } from '../ecrans/batterie/choix';
import { atelier } from './atelier.svelte';
import { Garde, parmi } from './garder';
import { lieux } from './lieux.svelte';

export const VUES_DES_FUTS = ['lignes', 'kits', 'forme'] as const;
export type VueDesFuts = (typeof VUES_DES_FUTS)[number];
/** Velocity, Rolls, Chance, Timing, Tune. */
export const VOIES_DES_FUTS = ['force', 'coups', 'chance', 'avance', 'note'] as const;
export type VoieDesFuts = (typeof VOIES_DES_FUTS)[number];
export type OngletDesFuts = 'fut' | 'kit';

/** La teinte de chaque fût, celles des planches (modes/teintes.css) : Kick, Snare, Hat, Open, Clap, Tom, Perc, Ride. */
export const TEINTES_DES_FUTS = ['grave', 'medium', 'aigu', 'aigu', 'medium', 'grave', 'medium', 'aigu'] as const;
export type TeinteDeFut = (typeof TEINTES_DES_FUTS)[number];

/** Ce que dure la lueur d'un pad touché une fois, en ms. */
const ECLAIR = 120;
/** La force d'un fût qu'on touche sans la dire. */
const FORCE = 100;

export class Futs {
  /** Ce que montre le centre d'un kit. */
  vue = $state<VueDesFuts>('lignes');
  /** Ce que règle la loupe. */
  voie = $state<VoieDesFuts>('force');
  /** L'onglet du panneau : le fût, ou le kit. */
  onglet = $state<OngletDesFuts>('fut');
  /** En Live : les huit fûts à la place des pistes ; leur panneau à la place de celui du morceau. */
  scenes = $state(false);
  panneau = $state(false);
  /** « Tracks | Drums », en tête du mixage : ce qu'on y a voulu. Une piste qui n'est pas un kit montre les pistes, et le
   * rend au kit suivant. */
  mixage = $state(false);

  private readonly gardeEpingles = new Garde('futs.epingles', 0, parmi(1 << NOMBRES.futs));

  /** Le fût choisi, de 0 à 7, gardé avec le projet : celui de la page « Drum » aussi (ecrans/batterie/choix.ts). */
  get choisi(): number {
    return choix.fut;
  }
  /** Les fûts qui restent quand le kit change, gardés avec le projet. */
  readonly epingles = $derived.by((): readonly boolean[] =>
    Array.from({ length: NOMBRES.futs }, (_, f) => ((this.gardeEpingles.v >> f) & 1) === 1),
  );

  constructor() {
    // Ce qu'on joue à la main se choisit.
    atelier.jeu.auFut = (tranche, fut) => {
      if (tranche === atelier.piste) this.choisir(fut);
    };
  }

  /** Choisit ce fût, sans rien faire entendre. La frappe qu'on tenait sur un autre se lâche ; le panneau revient au fût. */
  choisir(fut: number): void {
    if (!Number.isInteger(fut) || fut < 0 || fut >= NOMBRES.futs) return;
    if (lieux.pasTenu !== null && lieux.pasTenu.rangee !== fut) lieux.tenir(null);
    this.onglet = 'fut';
    if (choix.fut !== fut) choix.fut = fut;
  }
  /** Choisit ce fût, et le frappe une fois si on le demande (la force est une vélocité, 100 par défaut). */
  toucher(fut: number, { entendre = false, force = FORCE }: { entendre?: boolean; force?: number } = {}): void {
    this.choisir(fut);
    if (!entendre || !atelier.kit) return;
    atelier.jeu.frapper(atelier.piste, fut, force);
    setTimeout(() => atelier.jeu.lever(fut), ECLAIR);
  }
  /** Ce fût reste quand le kit change, ou ne reste plus. */
  epingler(fut: number, oui = !this.epingles[fut]): void {
    const bit = 1 << fut;
    this.gardeEpingles.v = oui ? this.gardeEpingles.v | bit : this.gardeEpingles.v & ~bit;
  }
  /** Le nom de sa teinte. */
  teinte(fut: number): TeinteDeFut {
    return TEINTES_DES_FUTS[fut] ?? 'medium';
  }
}

/** Celui de l'app. */
export const futs = new Futs();
