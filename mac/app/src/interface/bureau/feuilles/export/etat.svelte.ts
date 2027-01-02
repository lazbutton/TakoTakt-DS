// Ce qu'on fait sortir, et où. Ce qui part au moteur et ce qu'on en dit d'avance sont ceux de la feuille d'avant
// (../../../feuilles/exporter/plan.ts, format.svelte.ts) : le même fichier, au même endroit, avec le même format gardé.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { SILENCE } from '../../../etat/niveaux.svelte';
import { fichier } from '../../../feuilles/exporter/format.svelte';
import {
  demandeDe,
  fichiersDesPistes,
  MESURES_DE_LA_BOUCLE,
  nomPropose,
  nomsDesFichiers,
  type Choix,
} from '../../../feuilles/exporter/plan';
import { auMorceau, secondes, valeurDe, type Projet } from '../../../../modele';
import { bureau } from '../../etat.svelte';
import { octets, queues } from './loi';

export const FEUILLE = 'export';
/** Combien de secondes de rendu par seconde de son, au dernier export. */
const DUREE_DU_RENDU = 'bureau.export.rendu';

function lireLeRapport(): number | null {
  const v = typeof localStorage === 'undefined' ? null : Number(localStorage.getItem(DUREE_DU_RENDU));
  return v === null || !(v > 0) ? null : v;
}

export interface Entendue {
  readonly lufs: number;
  /** Le morceau tel qu'il était quand la lecture a commencé, et combien de temps elle a duré. */
  readonly projet: Projet;
  readonly secondes: number;
}

class Sortie {
  private c = $state<Choix>('morceau');
  /** Où ira le fichier, ou le dossier des pistes ; null : on ne le sait pas encore. */
  chemin = $state.raw<string | null>(null);
  /** Le dernier export parti d'ici s'est fini sans erreur. */
  faite = $state(false);
  private partie = false;
  /** Ce qu'on a mesuré sur le dernier fichier écrit, du morceau tel qu'il est parti. */
  private mesuree = $state.raw<{ readonly lufs: number; readonly projet: Projet; readonly choix: Choix } | null>(null);
  /** Ce qu'on a choisi pour l'un reste le sien tant que la feuille est ouverte. */
  private choisis: Partial<Record<Choix, string>> = {};
  private tour = 0;
  /** Quand l'export en cours est parti, et ce qu'il doit jouer, en secondes. */
  private depuis: { readonly a: number; readonly son: number; readonly projet: Projet; readonly choix: Choix } | null =
    null;
  private rapport = $state.raw<number | null>(lireLeRapport());
  /** L'intensité de ce qui vient de jouer : le morceau entier et la boucle ne sonnent pas pareil (une scène du déroulé
   * tait des pistes), chacun garde la sienne. */
  entendues = $state.raw<Readonly<Partial<Record<'morceau' | 'boucle', Entendue>>>>({});
  get choix(): Choix {
    return this.c;
  }
  /** La part faite, de 0 à 1 ; null : aucun export en cours. */
  get part(): number | null {
    return atelier.exporte ? (magasin.exportAvance ?? 0) : null;
  }
  readonly prete = $derived.by(
    () =>
      !atelier.exporte &&
      magasin.pret &&
      this.chemin !== null &&
      (this.c !== 'pistes' || fichiersDesPistes(atelier.projet).length > 0),
  );

  /** Ce que ce choix ferait entendre, s'il vient de jouer et que rien n'a changé depuis ; les pistes ont chacune la leur. */
  get entendu(): Entendue | null {
    const e = this.c === 'pistes' ? undefined : this.entendues[this.c];
    return e?.projet === atelier.projet ? e : null;
  }
  /** L'intensité du fichier qu'on vient d'écrire, tant que le morceau n'a pas changé ; null : on ne la sait pas, ou ce sont des
   * pistes, qui ont chacune la leur. */
  get mesure(): { readonly lufs: number } | null {
    const m = this.mesuree;
    return m?.choix === this.c && m.projet === atelier.projet ? m : null;
  }
  /** Ce que jouera le choix, sans la queue, en secondes. */
  nominal(c: Choix = this.c): number {
    const p = atelier.projet;
    return c === 'boucle' ? (MESURES_DE_LA_BOUCLE * 240) / valeurDe(p, auMorceau('morceau.tempo')) : secondes(p);
  }
  /** Le poids de ce qui sortira, en octets ; null : aucun fichier. */
  get poids(): number | null {
    const p = atelier.projet;
    const noms = nomsDesFichiers(p);
    const ecrits = fichiersDesPistes(p);
    const tranches = noms.filter((f) => ecrits.includes(f.nom)).map((f) => f.tranche);
    const pistes = this.c === 'pistes' ? tranches.filter((t) => t !== 5 && t !== 6) : tranches;
    const retours = tranches.filter((t) => t === 5 || t === 6);
    const morceaux = queues(p, this.c, pistes, retours);
    if (this.c === 'pistes' && morceaux.length === 0) return null;
    const son = this.nominal();
    const { format, frequence } = fichier;
    return morceaux.reduce((total, q) => total + octets(son + q, frequence, format), 0);
  }
  /** Le temps qu'il faudra, d'après le dernier export ; null : aucun encore. */
  get temps(): number | null {
    return this.rapport === null ? null : this.rapport * this.nominal();
  }

  ouvrir(): void {
    this.choisis = {};
    this.faite = false;
    void this.proposer();
  }
  prendre(c: Choix): void {
    this.c = c;
    this.faite = false;
    void this.proposer();
  }
  private demande(changer: boolean) {
    return { nom: nomPropose(this.c, atelier.titre), quoi: this.c === 'pistes' ? 1 : 0, changer } as const;
  }
  private async proposer(): Promise<void> {
    const n = ++this.tour;
    const chemin = this.choisis[this.c] ?? (await atelier.destination(this.demande(false)));
    if (n === this.tour) this.chemin = chemin;
  }
  async changer(): Promise<void> {
    const { c } = this;
    const r = await atelier.destination(this.demande(true));
    if (r === null) return;
    this.choisis[c] = r;
    this.faite = false;
    if (this.c === c) this.chemin = r;
  }
  async exporter(): Promise<void> {
    if (!this.prete || this.chemin === null) return;
    const { format, frequence } = fichier;
    const d = demandeDe(
      { choix: this.c, format, frequence },
      nomPropose(this.c, atelier.titre),
      this.chemin,
      nomsDesFichiers(atelier.projet),
    );
    this.faite = false;
    this.depuis = { a: performance.now(), son: this.nominal(), projet: atelier.projet, choix: this.c };
    this.partie = await atelier.exporter(d.quoi, d.choix);
    // Un court morceau a pu finir avant qu'on sache qu'il était parti.
    if (!atelier.exporte) this.finir();
  }
  /** L'export s'est arrêté. Le prochain ne passe pas par-dessus : l'app propose un autre nom. */
  finir(): void {
    if (!this.partie) return;
    this.partie = false;
    this.faite = atelier.annonce?.erreur !== true;
    const [ecrit, autre] = magasin.exportMesures;
    if (this.faite && this.depuis !== null && ecrit !== undefined && autre === undefined && ecrit.intensite > SILENCE) {
      const { projet, choix } = this.depuis;
      if (choix !== 'pistes') this.mesuree = { lufs: ecrit.intensite, projet, choix };
    }
    if (this.faite && this.depuis !== null && this.depuis.son > 0) {
      this.rapport = (performance.now() - this.depuis.a) / 1000 / this.depuis.son;
      try {
        localStorage.setItem(DUREE_DU_RENDU, String(this.rapport));
      } catch {
        // Un rangement plein : il vaut pour cette fois.
      }
    }
    this.depuis = null;
    this.choisis = {};
    void this.proposer();
  }
}
export const sortie = new Sortie();
// Pour les essais de l'app : la toile ne laisse rien lire de ce qu'elle annonce.
if (typeof window !== 'undefined') Object.assign(window, { sortieDuBureau: sortie });

$effect.root(() => {
  $effect(() => {
    if (!atelier.exporte) untrack(() => sortie.finir());
  });
  // L'intensité depuis le début de la lecture : le moteur la dit pendant qu'elle joue, et la garde après.
  let depart = 0;
  let entame: Projet | null = null;
  $effect(() => {
    if (!atelier.joue) return;
    depart = performance.now();
    entame = untrack(() => atelier.projet);
  });
  $effect(() => {
    const lufs = magasin.niveaux?.intensite_morceau;
    if (lufs === undefined || lufs <= SILENCE) return;
    untrack(() => {
      if (!atelier.joue || entame === null) return;
      const arrondie = Math.round(lufs * 10) / 10;
      const duree = (performance.now() - depart) / 1000;
      const quoi = atelier.joueLeMorceau ? 'morceau' : 'boucle';
      const e = sortie.entendues[quoi];
      // Ce qui s'affiche : au dixième et à la seconde, pas soixante fois par seconde.
      if (e?.lufs === arrondie && e.projet === entame && Math.round(e.secondes) === Math.round(duree)) return;
      sortie.entendues = { ...sortie.entendues, [quoi]: { lufs: arrondie, projet: entame, secondes: duree } };
    });
  });
});

/** ⌘E, le menu, les morceaux et ALL y mènent. */
export function ouvrirLExport(): void {
  if (bureau.feuille === FEUILLE) return;
  bureau.ouvrir(FEUILLE);
  sortie.ouvrir();
}
