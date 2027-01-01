// La chaîne d'effets d'une tranche, telle que l'établi la règle : les huit places d'une piste, d'un retour ou du
// général, l'ordre des effets dans leur feuille, ce que mène chaque molette. Sans écran ; ce qu'est une chaîne (busDe,
// mouille, nomDEffet) vient du mixage de la fenêtre du Mac. Essayé dans essais/unitaires/etabli-effects.test.ts.
import { NOMBRES, reglage, reglageNomme, type IdReglage } from '../../../../gen/registre';
import { valeurDe, type Adresse, type Effet, type Operation, type Projet } from '../../../../modele';
import { busDe, mouille, nomDEffet } from '../../../modes/tiroirs/mixage/pieces/chaine';
import { EFFETS_DESSINES } from '../../../pupitre/effets';
import { CHAINE as T } from '../../../textes/etabli-effects';
import { parChoix, suivant, tourner, type Molette, type MoletteLibre } from '../../brique';

export const PLACES = NOMBRES.emplacements;
const PLUGIN = 'plugin';

/** L'effet de cette place ; null : elle est vide. */
export const effetDe = (p: Projet, tranche: number, place: number): Effet | null =>
  busDe(p, tranche)?.effets[place] ?? null;
export const estUnPlugin = (e: Effet | null): boolean => e?.sorte === PLUGIN;
export const nomDe = (e: Effet | null): string =>
  e === null ? T.vide : estUnPlugin(e) ? e.plugin?.nom || T.plugin : nomDEffet(e.sorte);
export const estAllume = (p: Projet, tranche: number, place: number): boolean =>
  valeurDe(p, { tranche, rang: place, id: 'emplacement.actif' }) !== 0;

/** Les effets dans l'ordre de leur feuille, les parents côte à côte : l'espace, ce qui ondule, le timbre, la saleté, le
 * niveau. Un effet que cette liste ne nomme pas vient à la fin ; les plugins ne se posent que sur le Mac. */
const RANGES = [
  ...['echo', 'reverbe', 'gel', 'grains', 'largeur', 'chorus', 'flanger', 'phaser', 'rotatif'],
  ...['vibrato', 'tremolo', 'hachoir', 'fx_filtre', 'egaliseur', 'exciteur', 'resonateur', 'anneau', 'saturation'],
  ...['distorsion', 'pli', 'bits', 'compresseur', 'multibande', 'limiteur', 'porte', 'pompe'],
];
export const EFFETS: readonly string[] = [
  ...RANGES,
  ...Object.keys(EFFETS_DESSINES).filter((s) => s !== PLUGIN && !RANGES.includes(s)),
];

/** Ce que dose AMOUNT : le réglage qui fait le plus l'effet ; sa part, pour celui qui n'en a pas un. */
const DOSES: Readonly<Record<string, string>> = {
  echo: 'retour',
  reverbe: 'duree',
  gel: 'taille',
  grains: 'densite',
  largeur: 'largeur',
  chorus: 'profondeur',
  flanger: 'profondeur',
  phaser: 'profondeur',
  rotatif: 'ecart',
  vibrato: 'profondeur',
  tremolo: 'profondeur',
  hachoir: 'profondeur',
  fx_filtre: 'coupure',
  exciteur: 'quantite',
  resonateur: 'duree',
  anneau: 'frequence',
  saturation: 'gain',
  distorsion: 'gain',
  pli: 'gain',
  bits: 'bits',
  compresseur: 'taux',
  multibande: 'quantite',
  limiteur: 'gain',
  porte: 'plage',
  pompe: 'quantite',
};
const nomme = (sorte: string, court: string): IdReglage | null => reglageNomme(`${sorte}.${court}`)?.id ?? null;
export const doseDe = (sorte: string): IdReglage | null => nomme(sorte, DOSES[sorte] ?? 'melange');
export const partDe = (sorte: string): IdReglage | null => nomme(sorte, 'melange');

/** Un effet neuf : celui du registre ; sur un retour, un écho ou une réverbe y est tout entier. */
export const neuf = (tranche: number, sorte: string): Effet => ({ sorte, reglages: mouille(tranche, sorte) });
export const poser = (tranche: number, place: number, effet: Effet | null): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement: place,
  effet,
});
/** Le déplacer d'une place à l'autre : ceux d'entre les deux glissent d'un cran. */
export const deplacer = (tranche: number, de: number, vers: number): Operation => ({
  op: 'deplacer_effet',
  tranche,
  de,
  vers,
});

// --- Les quatre molettes d'un effet -------------------------------------------------------------------

/** Écrire un réglage : ce que fait atelier.regler. */
export type Regler = (a: Adresse, valeur: number, geste: number) => void;

/**
 * Ce qu'écrit chaque molette du dessin de cet effet : le réglage qu'elle montre (pupitre/effets.ts). Une vitesse ou un
 * temps calés sur le morceau se tournent par divisions : c'est elles que le dessin lit alors.
 */
export function molettesDe(p: Projet, tranche: number, place: number, regler: Regler): readonly Molette[] {
  const e = effetDe(p, tranche, place);
  if (e === null || estUnPlugin(e)) return [];
  const a = (id: IdReglage): Adresse => ({ tranche, rang: place, id });
  const synchro = nomme(e.sorte, 'synchro');
  const calee = synchro !== null && valeurDe(p, a(synchro)) === 1;
  return (EFFETS_DESSINES[e.sorte]?.molettes ?? []).map((m) => {
    const court = typeof m === 'string' ? m : m?.[0];
    if (court === undefined) return null;
    const id = nomme(e.sorte, (calee ? { vitesse: 'division', temps: 'temps_pas' }[court] : undefined) ?? court);
    if (id === null) return null;
    // Le hachoir libre montre sa division : la tourner, c'est le caler.
    return court === 'division' && synchro !== null && !calee ? caler(p, a(id), a(synchro), regler) : a(id);
  });
}
function caler(p: Projet, division: Adresse, synchro: Adresse, regler: Regler): MoletteLibre {
  const r = reglage(division.id);
  const ecrire = (v: number, geste: number): void => {
    regler(division, v, geste);
    regler(synchro, 1, geste);
  };
  return {
    choix: parChoix(r),
    tourner: (crans, geste) => ecrire(tourner(r, valeurDe(p, division), crans), geste),
    toucher: (_, geste) => ecrire(suivant(r, valeurDe(p, division)), geste),
  };
}

// --- Le fil des lampions ------------------------------------------------------------------------------

/** Où pend chaque lampion, en points de la dalle (128 de large) : celui qu'on a choisi prend la place de deux. */
export const lampionEn = (place: number, choisi: number): number =>
  8 + 14 * place + (place === choisi ? 7 : place > choisi ? 14 : 0);
/** Le fil, à cette abscisse. */
const fil = (x: number): number => 25 - 0.0039 * (x - 48) ** 2;
/** Le lampion sous ce point ; null : on est sur les mots. */
export function lampionSous(x: number, y: number, choisi: number): number | null {
  if (y < fil(x) - 4 || y > 46.5 || (x < 90 && y < 22)) return null;
  return lampionPres(x, choisi);
}
/** Le plus proche, à cette hauteur ou non. */
export function lampionPres(x: number, choisi: number): number {
  let pres = 0;
  for (let i = 1; i < PLACES; i++)
    if (Math.abs(x - lampionEn(i, choisi)) < Math.abs(x - lampionEn(pres, choisi))) pres = i;
  return pres;
}
