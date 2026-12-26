// Ce que la ligne d'aide reconnaît (S216) : d'un élément de la page, sa sorte. Les zones n'ont rien à faire pour être
// décrites : on les lit telles qu'elles sont, par leurs attributs data-…, leurs rôles, et quelques classes. Une sorte
// de plus : une ligne ici, ses gestes dans textes/simple-aide.ts, et de quoi les jouer dans son essai.
import { reglageNomme } from '../../../gen/registre';
import type { Sorte } from '../../textes/simple-aide';
import { ecriture } from '../zones/grille/ecriture.svelte';

interface Regle {
  readonly la: string;
  /** Sa sorte ; null : pas la sienne, on essaie la règle suivante. */
  readonly sorte: Sorte | ((e: Element) => Sorte | null);
  /** Ce qu'il contient est lui (un pad de la grille est la grille). */
  readonly entier?: true;
}

/** Ce que porte la fiche qui a des gestes à elle. */
export const AIDE = '[data-aide]';

/** Ces blocs-là parlent pour ce qu'ils contiennent : leur curseur, leurs boutons ont des gestes à eux, que la ligne de leur
 * sorte ne dirait pas. Ce qui y porte son propre data-aide garde la sienne. */
const ENTIERS = [
  'futs-energie',
  'futs-tous-les',
  'futs-molette',
  'futs-molette-frappe',
  'futs-voisin',
  'futs-grondement',
  'futs-pousse',
  'futs-etouffe',
  'futs-boucle',
  'futs-colle',
  'futs-mixage-colle',
  'futs-live-lequel',
  'futs-live-case',
  'futs-live-scene',
]
  .map((cle) => `[data-aide="${cle}"]`)
  .join(', ');

/** Un pas : selon ce qu'écrit la piste, les mêmes gestes ne font pas la même chose. */
const lePas = (): Sorte => {
  const { genre, chante } = ecriture.grille;
  return genre === 'batterie' ? 'pas-frappe' : chante ? 'pas-note' : 'pas-accord';
};

/** Un réglage du registre : un nombre se tape, un choix se prend dans une liste, une bascule bascule. */
const leReglage = (e: Element): Sorte => {
  const id = e.closest('[data-reglage]')?.getAttribute('data-reglage') ?? '';
  const genre = reglageNomme(id)?.genre;
  return genre === 'choix' ? 'choix' : genre === 'bascule' ? 'bascule' : 'reglage';
};

/** Le crayon d'un LFO est pris : il peint, par-dessus ses points aussi. */
const auCrayon = (e: Element): boolean => (e.closest('.rangee')?.querySelector('.outils.tenu') ?? null) !== null;

/** La première qui convient l'emporte. */
const REGLES: readonly Regle[] = [
  {
    la: '[data-zone="grille"] [role="application"], [data-piece="lignes"] [role="application"]',
    sorte: lePas,
    entier: true,
  },
  { la: '[data-zone="grille"] .voie', sorte: 'voie', entier: true },

  { la: '[data-zone="pistes"] [data-tranche] > .choisir', sorte: 'piste' },
  { la: '[data-tiroir="mixage"] [data-tranche] > .choisir', sorte: 'tranche' },

  { la: '.verrou.libre [role="slider"]', sorte: 'verrou-libre' },
  { la: '.verrou [role="slider"]', sorte: 'verrou' },
  {
    la: '[data-zone="son"] [data-macro] [role="slider"], [data-tiroir="son"] [data-reglage="macro.valeur"] [role="slider"]',
    sorte: 'macro',
  },
  { la: '.puce[data-fil] .dose', sorte: 'fil' },
  { la: 'tr[data-fil] .qui', sorte: 'fil-en-liste' },

  { la: '[data-scene] > .lancer', sorte: 'scene' },
  { la: '[data-case]', sorte: 'case' },
  { la: '[data-live] button[data-effet]', sorte: 'tenir' },
  { la: '[data-live] [role="slider"]', sorte: 'dose' },

  { la: '[data-tiroir="accords"] [data-accord]', sorte: 'accord' },
  {
    la: '[data-tiroir="accords"] .palette .rangee button[aria-label][aria-pressed], [data-tiroir="accords"] .couleur [role="radio"]',
    sorte: 'accord-a-poser',
  },
  { la: '[data-tiroir="accords"] .progression > button', sorte: 'accord-a-ajouter' },

  { la: 'button[data-source]', sorte: 'source' },
  { la: '[data-emplacement].vide > .fond', sorte: 'effet-libre' },
  { la: '[data-emplacement] > .fond', sorte: 'effet' },
  { la: '.chaine button.effet[data-rang]', sorte: 'effet-en-liste' },
  // Pas « [data-bande] » seul : la fenêtre le porte aussi (la bande en places ou en tranches).
  { la: '.prise[data-bande] [role="slider"]', sorte: 'bande' },
  { la: '[data-dessin] [data-point]', sorte: (e) => (auCrayon(e) ? 'forme-au-crayon' : 'point-de-forme') },
  { la: '[data-dessin].modifiable', sorte: (e) => (auCrayon(e) ? 'forme-au-crayon' : 'forme'), entier: true },
  { la: '[role="slider"][data-premiere]', sorte: 'clavier' },

  { la: '[data-son], [data-variation]', sorte: 'son' },
  { la: '.carte-des-sons', sorte: 'carte', entier: true },
  { la: '[data-croiser]', sorte: 'croiser', entier: true },
  { la: '[data-curseur]', sorte: 'curseur' },
  { la: '[data-ligne]', sorte: 'projet' },
  { la: 'button[data-sorte]', sorte: 'sorte' },

  // Une poignée sur une courbe (composants/Poignee.svelte) ne dit pas son sens : elle en a deux.
  { la: '[data-tiroir="son"] [role="slider"]:not([aria-orientation])', sorte: 'poignee' },
  { la: '[role="slider"], [data-reglage] [role="switch"]', sorte: leReglage },
  { la: '[role="radio"]', sorte: 'parmi' },
  { la: 'button, input, a[href], [role="button"], [role="switch"], [role="option"], [role="tab"]', sorte: 'simple' },

  // Une place, hors de ce qui s'y règle, se touche comme son nom.
  { la: '[data-tranche]', sorte: (e) => (e.querySelector(':scope > .choisir') === null ? null : 'piste') },
];

const TOUT = [AIDE, ...REGLES.map((r) => r.la)].join(', ');

export interface Cible {
  readonly element: Element;
  /** Sa sorte, ou la clé que porte son data-aide. */
  readonly sorte: Sorte | { readonly cle: string };
}

/**
 * Ce qu'on touche là : l'élément le plus proche qu'on reconnaisse, en remontant ; null : rien. « lignes » : les clés
 * de data-aide que connaissent les fiches ; une clé sans ligne ne cache pas l'élément, il se dit par sa sorte.
 */
export function reconnaitre(e: EventTarget | null, lignes: Readonly<Record<string, string>>): Cible | null {
  const bloc = e instanceof Element ? e.closest(AIDE) : null;
  const depart = bloc?.matches(ENTIERS) === true ? bloc : e;
  for (let ici = depart instanceof Element ? depart.closest(TOUT) : null; ici !== null; ici = plusHaut(ici)) {
    const cle = ici.getAttribute('data-aide');
    if (cle !== null && Object.hasOwn(lignes, cle)) return { element: ici, sorte: { cle } };
    for (const r of REGLES) {
      const element = r.entier === true ? ici.closest(r.la) : ici.matches(r.la) ? ici : null;
      if (element === null) continue;
      const sorte = typeof r.sorte === 'string' ? r.sorte : r.sorte(element);
      if (sorte === null) continue;
      // Le vide d'une place : on dit son bouton, avec les gestes qu'il a là où il est.
      const choisir = element.matches('[data-tranche]') ? element.querySelector(':scope > .choisir') : null;
      return choisir === null ? { element, sorte } : reconnaitre(choisir, lignes);
    }
  }
  return null;
}
const plusHaut = (e: Element): Element | null => e.parentElement?.closest(TOUT) ?? null;
