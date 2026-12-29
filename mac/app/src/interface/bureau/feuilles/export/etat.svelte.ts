// Ce qu'on fait sortir, et où. Ce qui part au moteur et ce qu'on en dit d'avance sont ceux de la feuille d'avant
// (../../../feuilles/exporter/plan.ts, format.svelte.ts) : le même fichier, au même endroit, avec le même format gardé.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { fichier } from '../../../feuilles/exporter/format.svelte';
import { demandeDe, fichiersDesPistes, nomPropose, nomsDesFichiers, type Choix } from '../../../feuilles/exporter/plan';
import { bureau } from '../../etat.svelte';

export const FEUILLE = 'export';

class Sortie {
  private c = $state<Choix>('morceau');
  /** Où ira le fichier, ou le dossier des pistes ; null : on ne le sait pas encore. */
  chemin = $state.raw<string | null>(null);
  /** Le dernier export parti d'ici s'est fini sans erreur. */
  faite = $state(false);
  private partie = false;
  /** Ce qu'on a choisi pour l'un reste le sien tant que la feuille est ouverte. */
  private choisis: Partial<Record<Choix, string>> = {};
  private tour = 0;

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
    this.partie = await atelier.exporter(d.quoi, d.choix);
    // Un court morceau a pu finir avant qu'on sache qu'il était parti.
    if (!atelier.exporte) this.finir();
  }
  /** L'export s'est arrêté. Le prochain ne passe pas par-dessus : l'app propose un autre nom. */
  finir(): void {
    if (!this.partie) return;
    this.partie = false;
    this.faite = atelier.annonce?.erreur !== true;
    this.choisis = {};
    void this.proposer();
  }
}
export const sortie = new Sortie();

$effect.root(() => {
  $effect(() => {
    if (!atelier.exporte) untrack(() => sortie.finir());
  });
});

/** ⌘E, le menu, les morceaux et ALL y mènent. */
export function ouvrirLExport(): void {
  if (bureau.feuille === FEUILLE) return;
  bureau.ouvrir(FEUILLE);
  sortie.ouvrir();
}
