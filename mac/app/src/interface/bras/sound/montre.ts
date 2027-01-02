// Un réglage tel que l'iPhone debout le montre : son mot, sa place sur sa course, ce qu'on lit, ce qu'écrit le doigt, et
// le dessin du Pupitre qui le porte. Une photo du projet, sans écran : on la redemande quand le projet change. Ce qui
// s'écrit est une opération du modèle, jamais un message au moteur.
import { deNorme, ecrire, reglage, versNorme, type IdReglage, type Reglage } from '../../../gen/registre';
import { valeurDe, type Adresse, type Operation, type Projet } from '../../../modele';
import { parChoix } from '../../etabli/brique';
import type { Ecran } from '../../pupitre/ecrans/tous.js';
import { surLaSection } from '../../etat/suite.svelte';
import { pageDe, type Page } from '../../pupitre/pages';
import { CHOIX_COURTS, NOMS_COURTS, SOUND } from '../../textes/bras-sound';
import type { Contexte } from '../page';
import type { Teinte } from '../toile';
import type { Course } from './course';

/** Un dessin, et ce qu'il porte du réglage. « page.molette » : celle des quatre qui s'allume ; −1 : il montre le sujet,
 * sans écrire la valeur. */
export interface Dessin {
  readonly page: Page;
  /** Qui le dessine, si ce n'est pas le Pupitre tel quel : le boulier, un dessin épuré (epure.ts). */
  readonly dessin?: Ecran;
  /** Par molette, ce qui s'écrit à la place du nombre : une coupure compte en hertz, son iris en centièmes. */
  readonly ecrits?: (p: Projet) => readonly (string | undefined)[];
}

export interface Montre extends Course {
  /** Son nom dans la page : c'est lui qu'on garde quand on l'a choisi. */
  readonly id: string;
  /** Le mot de sa case. */
  readonly nom: string;
  /** Ce qu'il écrit d'abord. */
  readonly adresse: Adresse;
  /** De 0 à 1 ; le rang, pour un choix. */
  readonly place: number;
  /** D'où part sa jauge : 0, ou le milieu de ce qui va des deux côtés. */
  readonly centre: number;
  /** Ce qu'on lit. */
  readonly dit: string;
  /** Il ne ferait rien : il se montre éteint. */
  readonly vain: boolean;
  /** Sa jauge, quand celle d'une case ne dit pas ce qu'il faut : de « a » à « b », à la hauteur « y ». */
  readonly jauge?: (X: Contexte, a: number, b: number, y: number, encre: number, teinte: Teinte | null) => void;
  readonly dessin: Dessin;
  /** Le même de près, tant qu'un doigt le vise sur sa case. */
  readonly enGrand?: Dessin;
  /** Le chemin d'un doigt sur sa case pour toute la course, en unités ; rien : celui de toutes. */
  readonly course?: number;
  /** Il se vise au pas près : ce chemin pour toute sa course, sur les deux apps. */
  readonly auPas?: number;
  /** L'écrire refait tout un sample : mener.ts ne le fait qu'aussi vite qu'il le peut. */
  readonly lourd?: true;
  /** D'une découpe : la tranche dont il règle la coupe. */
  readonly rang?: number;
  /** Le projet de la photo : ce que « depart » rend. */
  readonly projet: Projet;
  /** Le mener là ; null : il y est déjà. « depart » : la photo prise quand le doigt s'est posé ; y revenir rend la valeur
   * exacte, et non la même à un arrondi près. */
  readonly ecrire: (place: number, depart?: Montre) => Operation | null;
}

export const ensemble = (operations: readonly Operation[]): Operation | null =>
  operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom: 'regler', operations };
export const regler = (adresse: Adresse, valeur: number): Operation => ({ op: 'regler', adresse, valeur });
/** Ces réglages tels qu'ils étaient dans ce projet-là ; null : ils n'ont pas bougé. */
export const remettre = (p: Projet, avant: Projet, adresses: readonly Adresse[]): Operation | null =>
  ensemble(adresses.flatMap((a) => (valeurDe(p, a) === valeurDe(avant, a) ? [] : [regler(a, valeurDe(avant, a))])));

// --- Ce qu'on lit -------------------------------------------------------------------------------------

/** Les lettres des dessins n'ont que le trait d'union, et une case n'a pas la place d'une espace. */
const net = (s: string): string => s.replaceAll('−', '-').replaceAll('–', '-');
export const motDuChoix = (nom: string): string => net(CHOIX_COURTS[nom] ?? nom);
/** Une valeur comme une case l'écrit : 134, 1.3K, 2.4S, +12, L20. L'unité ne se dit que quand elle change en route. */
export function dire(r: Reglage, v: number): string {
  if (r.genre === 'choix') return motDuChoix(r.choix[Math.round(v)] ?? '');
  const { texte, unite } = ecrire(r, v);
  if (texte.includes('∞')) return SOUND.eteint;
  // Une voyelle se lit seule quand on y est ; entre deux, on lit les deux.
  if (r.ecriture === 'etapes') {
    const place = versNorme(r, v) * (r.choix.length - 1);
    const la = Math.round(place);
    return Math.abs(place - la) < 0.15 ? net(r.choix[la] ?? '') : net(texte);
  }
  if (r.ecriture === 'pano') return texte === '0' ? 'C' : texte.replace(' ', '');
  // Des décibels se lisent à l'unité.
  if (unite === 'dB') return net(texte.replace(/\.0$/, ''));
  const suite = unite === 'kHz' ? 'K' : unite === 's' ? 'S' : '';
  const plus = r.min < 0 && v > 0 && r.unite !== 'dB' && /[1-9]/.test(texte) && !texte.startsWith('+') ? '+' : '';
  return net(`${plus}${texte}${suite}`);
}
export const nomDuReglage = (r: Reglage): string => NOMS_COURTS[`${r.module}.${r.court}`] ?? r.nom;

// --- Sa place -----------------------------------------------------------------------------------------

export const placeDuReglage = (r: Reglage, v: number): number =>
  parChoix(r) ? Math.round(v) - r.min : versNorme(r, v);
export const valeurALaPlace = (r: Reglage, place: number): number =>
  parChoix(r) ? r.min + Math.round(place) : deNorme(r, place);
export const choixDe = (r: Reglage): number | null => (parChoix(r) ? r.max - r.min + 1 : null);
const centreDe = (r: Reglage): number => (r.min < 0 && r.max > 0 && r.courbe === 'lin' ? versNorme(r, 0) : 0);

// --- Un réglage du registre ---------------------------------------------------------------------------

export interface Plus {
  readonly nom?: string;
  readonly dessin?: Dessin;
  readonly vain?: boolean;
  /** Ce qui doit valoir quoi pour qu'il s'entende ; « quand » : pour cette valeur-là seulement. Du même geste. */
  readonly avec?: { readonly id: IdReglage; readonly vaut: number; readonly quand?: (valeur: number) => boolean };
}

/** Le dessin d'une adresse, tel que la mini-fenêtre du Mac le choisit. */
export function dessinDe(p: Projet, a: Adresse): Dessin {
  const page = pageDe(p, a);
  if (page === null) throw new Error(`« ${a.id} » n'a pas de dessin`);
  // L'arpège montre les notes de l'accord qu'on entend.
  return { page: a.id.startsWith('motif.') ? surLaSection(page) : page };
}
/** Le même dessin, sur une autre de ses molettes. */
export const surLaMolette = (d: Dessin, molette: number): Dessin => ({ ...d, page: { ...d.page, molette } });
/** Le même, qui lit autre chose par-dessus : un cartouche laissé vide. */
export const avecEnPlus = (d: Dessin, plus: (p: Projet) => Readonly<Record<string, unknown>>): Dessin => ({
  ...d,
  page: { ...d.page, etat: (p, direct) => ({ ...d.page.etat(p, direct), ...plus(p) }) },
});

export function montrer(p: Projet, adresse: Adresse, { nom, dessin, vain = false, avec }: Plus = {}): Montre {
  const r = reglage(adresse.id);
  const v = valeurDe(p, adresse);
  const place = placeDuReglage(r, v);
  return {
    id: `${adresse.id}@${adresse.rang}`,
    nom: nom ?? nomDuReglage(r),
    adresse,
    choix: choixDe(r),
    place,
    centre: centreDe(r),
    dit: dire(r, v),
    vain,
    dessin: dessin ?? dessinDe(p, adresse),
    ecrire(vers, depart) {
      const la = avec === undefined ? null : { ...adresse, id: avec.id };
      if (vers === depart?.place) return remettre(p, depart.projet, la === null ? [adresse] : [la, adresse]);
      const w = valeurALaPlace(r, vers);
      const aussi = la !== null && avec !== undefined && valeurDe(p, la) !== avec.vaut && (avec.quand?.(w) ?? true);
      return ensemble([...(aussi ? [regler(la, avec.vaut)] : []), ...(w === v ? [] : [regler(adresse, w)])]);
    },
    projet: p,
  };
}

// --- Ce que montre la marionnette -----------------------------------------------------------------------

/** « Ceci mène cela, d'autant » : un fil, ou un réglage qui dit la même chose (l'enveloppe d'un filtre, son suivi, la FM).
 * « source » : le rang de ce qui la fait bouger ; « but » : le membre qu'il tire. */
export function marionnette(
  tranche: number,
  cle: string,
  molette: number,
  lire: (p: Projet) => {
    readonly source: number;
    readonly but: number;
    readonly quantite: number;
    readonly courbe?: number;
  },
  mots: (p: Projet) => readonly [de: string, vers: string],
): Dessin {
  return {
    page: {
      ecran: 'marionnette',
      molette,
      tranche,
      cle: `marionnette ${tranche} ${cle}`,
      etat(p) {
        const { source, but, quantite, courbe = 0 } = lire(p);
        return { v: [source, but, quantite, courbe] };
      },
      dits: (p) => mots(p).map(net),
    },
  };
}
