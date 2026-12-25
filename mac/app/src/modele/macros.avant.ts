// Les macros d'office d'un kit de la DS tel quel, comme elles étaient avant les huit molettes (S120). Ses fûts n'ont pas de
// couches à mener : lui donner les huit demande trois effets sur sa piste (macros.ts, « Un kit dont aucun fût n'est en
// couches »), et c'est à l'utilisateur de choisir entre elles et des emplacements libres. D'ici là, rien ne change pour lui.
// Son choix fait, ce fichier s'en va, avec KITS_DE_LA_DS de macros.ts.
import { FUTS, reglage, versNorme, type IdReglage } from '../gen/registre';
import type { MacroDOffice, Vu } from './macros';
import { ecrireCible, VIDE, type Reglages } from './projet';
import { agit } from './varier.commun';

type Macro = MacroDOffice;
type But = readonly [id: IdReglage, quantite: number, rang?: number];
/** Au-dessus, ajouter à une dose ne s'entend plus assez : une macro la retire. */
const DEJA_HAUT = 60;

function macro(nom: string, repos: number, buts: readonly But[], reglages: Reglages = VIDE): Macro {
  const fils = buts.map(([id, quantite, rang = 0]) => ({
    source: '',
    cible: ecrireCible(id, rang),
    reglages: { 'fil.quantite': quantite, ...(repos === 0 ? {} : { 'fil.decalage': -repos }) },
  }));
  return { nom, repos, fils, reglages, effets: [] };
}
/** À 0, elle n'ajoute rien. */
const monter = (nom: string, ...buts: readonly But[]): Macro => macro(nom, 0, buts);
/** À 50, elle ne change rien : elle va des deux côtés. */
const balancer = (nom: string, ...buts: readonly But[]): Macro => macro(nom, 50, buts);
/** À 100, elle ne change rien : elle retire. */
const retirer = (nom: string, ...buts: readonly But[]): Macro => macro(nom, 100, buts);

/** La dose d'un effet posé : on l'ajoute, ou on la retire s'il en a déjà beaucoup. */
function dose(v: Vu, nom: string, sorte: string, id: IdReglage, quantite: number): Macro | null {
  const rang = v.effet(sorte);
  if (rang === null) return null;
  const place = 100 * versNorme(reglage(id), v.regle(id, rang));
  return place > DEJA_HAUT
    ? retirer(nom, [id, Math.min(100, Math.round(place)), rang])
    : monter(nom, [id, quantite, rang]);
}

/** Ce qui s'entend le mieux de chaque effet, et le nom de sa macro. L'écho, la réverbe, la largeur, l'exciteur et la
 * saturation ont leur place dans la règle ; ils reviennent ici quand elle a pris autre chose. */
const EFFETS: Readonly<Record<string, readonly [nom: string, id: IdReglage, quantite: number]>> = {
  saturation: ['Chaleur', 'saturation.melange', 60],
  distorsion: ['Distorsion', 'distorsion.melange', 60],
  pli: ['Pli', 'pli.melange', 60],
  bits: ['Pixels', 'bits.melange', 60],
  exciteur: ['Air', 'exciteur.quantite', 60],
  fx_filtre: ['Couleur', 'fx_filtre.melange', 60],
  anneau: ['Anneau', 'anneau.melange', 50],
  resonateur: ['Caisse', 'resonateur.melange', 50],
  chorus: ['Chorus', 'chorus.melange', 50],
  flanger: ['Flanger', 'flanger.melange', 50],
  phaser: ['Phaser', 'phaser.melange', 50],
  rotatif: ['Rotatif', 'rotatif.melange', 60],
  tremolo: ['Tremblé', 'tremolo.profondeur', 60],
  vibrato: ['Ondule', 'vibrato.profondeur', 40],
  hachoir: ['Hachoir', 'hachoir.profondeur', 60],
  grains: ['Grains', 'grains.melange', 50],
  gel: ['Gel', 'gel.melange', 50],
  pompe: ['Pompe', 'pompe.quantite', 50],
  echo: ['Écho', 'echo.melange', 40],
  reverbe: ['Salle', 'reverbe.melange', 50],
};

type Candidate = Macro | null;

/** Espace et Écho : l'effet de la piste, sinon l'envoi vers un retour qui a le sien. */
function espace(v: Vu): Candidate {
  const [r, e] = [v.effet('reverbe'), v.effet('echo')];
  if (r !== null && v.regle('reverbe.melange', r) <= DEJA_HAUT) {
    if (e !== null && v.regle('echo.melange', e) <= DEJA_HAUT)
      return monter('Espace', ['reverbe.melange', 40, r], ['echo.melange', 30, e]);
    return monter('Espace', ['reverbe.melange', 50, r]);
  }
  return v.reverbe ? monter('Espace', ['tranche.envoi_reverbe', 60]) : null;
}
const echo = (v: Vu): Candidate =>
  v.echo ? monter('Écho', ['tranche.envoi_echo', 60]) : dose(v, 'Écho', 'echo', 'echo.melange', 40);

/** Les effets posés, dans l'ordre de la chaîne. */
const desEffets = (v: Vu): Candidate[] =>
  v.piste.effets.map((e) => {
    const quoi = agit(e) && Object.hasOwn(EFFETS, e.sorte) ? EFFETS[e.sorte] : undefined;
    return e === null || quoi === undefined ? null : dose(v, quoi[0], e.sorte, quoi[1], quoi[2]);
  });

/** Ce que toute piste a : son côté, son niveau. Il n'y a rien de mieux quand la règle arrive là. */
const duMixage = (volume: IdReglage): Candidate[] => [
  balancer('Côté', ['tranche.pano', 80]),
  retirer('Niveau', [volume, volume === 'ampli.volume' ? 85 : 25]),
];

const [KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM] = [0, 1, 2, 3, 4, 5];

/** Celles d'un kit dont aucun fût n'est en couches : ses six premières places n'ont rien à mener. */
function dUnKit(v: Vu): { places: readonly (readonly Candidate[])[]; reserve: readonly Candidate[] } {
  const largeur = v.effet('largeur');
  // L'envoi d'un fût vers un retour, quand ce retour a son effet.
  const envoi = (nom: string, rang: number): Candidate =>
    v.echo || v.reverbe ? monter(nom, [v.echo ? 'fut_couleur.echo' : 'fut_couleur.reverbe', 70, rang]) : null;
  const places: Candidate[][] = [
    ...Array.from({ length: 6 }, (): Candidate[] => []),
    [largeur === null ? null : balancer('Largeur', ['largeur.largeur', 60, largeur])],
    [espace(v), echo(v)],
  ];
  const reserve: Candidate[] = [
    ...desEffets(v),
    echo(v),
    envoi('Kick loin', KICK),
    envoi('Caisse loin', CAISSE),
    envoi('Charley loin', CHARLEY),
    // La caisse d'un côté, le charley de l'autre.
    balancer('Écart', ['fut_couleur.pano', -90, CAISSE], ['fut_couleur.pano', 90, CHARLEY]),
    ...duMixage('tranche.volume'),
    v.echo ? monter('Lointain', ['tranche.volume', -8], ['tranche.envoi_echo', 90]) : null,
    ...[KICK, CAISSE, CHARLEY, CLAP, TOM, OUVERT].map((rang) =>
      balancer(`${FUTS[rang]?.[0] ?? rang} côté`, ['fut_couleur.pano', 80, rang]),
    ),
  ];
  return { places, reserve };
}

const lesButs = (m: Macro): string => m.fils.map((f) => `${f.source}>${f.cible}`).join();

/** Toujours huit, chacune menant autre chose : une place dont rien ne s'entend prend la première libre de la réserve. */
export function huitDAvant(v: Vu): readonly MacroDOffice[] {
  const { places, reserve } = dUnKit(v);
  const choisies = places.map((c) => c.find((x) => x !== null) ?? null);
  const prises = choisies.filter((x) => x !== null);
  return choisies.map((m) => {
    if (m !== null) return m;
    const autre = reserve.find((x) => x !== null && !prises.some((y) => y.nom === x.nom || lesButs(y) === lesButs(x)));
    if (!autre) throw new Error('la règle d’avant n’en a pas huit');
    prises.push(autre);
    return autre;
  });
}
