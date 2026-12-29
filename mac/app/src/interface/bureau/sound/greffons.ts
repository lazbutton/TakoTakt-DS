// La place des plugins dans SOUND (S622). Rien à inscrire : bureau/sound/greffons/greffons.ts exporte
// « greffons: Greffons », et la page le trouve à la construction. Sans lui, un plugin de la chaîne se montre par son nom et
// sa prise, s'éteint, se range et s'ôte comme un autre ; PLUG-INS et USE A PLUG-IN SYNTH ne paraissent pas.
import type { Groupe } from '../panneaux/reglage/groupe';
import type { Zone } from '../page';
import type { Boite } from '../place';

/** Un mot de plus sur la ligne TURN OFF, SWAP, REMOVE. */
export interface Acte {
  readonly mot: string;
  readonly faire: () => void;
  /** Blanc : ce qu'on fait d'abord. */
  readonly fort?: boolean;
  readonly la?: boolean;
}

export interface Greffons {
  /** Ce qu'on choisit, sous EFFECTS | PLUG-INS (« effet »), ou à la place de nos voix (« synthe ») ; ce qu'on a tapé est
   * dans « son.cherche ». Choisi : « son.accueillir(effet) » (etat.svelte.ts), ou le poser soi-même puis « son.pose(rang) ». */
  liste(b: Boite, quoi: 'effet' | 'synthe'): readonly Zone[];
  /** Entrée, pendant qu'on cherche : prendre le premier. */
  premier?(quoi: 'effet' | 'synthe'): void;
  /** Ses huit réglages ; « rang » : l'emplacement, ou SYNTHE. Leur ligne, leur dessin et la souris viennent avec. */
  groupe(tranche: number, rang: number): Groupe;
  /** OPEN WINDOW…, avant TURN OFF. */
  actes?(tranche: number, rang: number): readonly Acte[];
  /** Au bas du panneau, pour tous les bras : ce qu'il devient ailleurs, PRINT. */
  ailleurs?(b: Boite): readonly Zone[];
}

const POSES = import.meta.glob<{ greffons: Greffons }>('./greffons/greffons.ts', { eager: true });
/** Lu quand on le demande, jamais au chargement. */
export const lesGreffons = (): Greffons | null => POSES['./greffons/greffons.ts']?.greffons ?? null;
