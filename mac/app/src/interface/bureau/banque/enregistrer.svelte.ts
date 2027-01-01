// REC SAMPLE dans FILES, à la souris : la prise (../../ecrans/prise/) devant les lois de la banque. SAMPLE, DRUM, LOOP et CHOP
// la font entendre sur le bras sans rien écrire au morceau ; DONE, Entrée ou un double clic la prennent ; KEEP la range sans
// s'en servir ; BACK revient à la liste, et la prise reste.
import { untrack } from 'svelte';

import { DOSSIER_DES_PRISES, type SonAMoi } from '../../../pont/api';
import { nomDeLaPiste } from '../../../modele';
import { fichiers } from '../../bras/fichiers/fichiers.svelte';
import type { Bouts } from '../../ecrans/prise/loi';
import { prise, type Faite, type Souci } from '../../ecrans/prise/prise.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { entree } from '../../etat/entree.svelte';
import { PRISE as T } from '../../textes/prise';
import { bureau } from '../etat.svelte';
import { BANQUE, banque } from './etat.svelte';

/** Ce qu'on fait d'une prise : un instrument, ou le fût choisi d'un kit ; une boucle ; coupée à ses coups. */
export type Devenir = 'son' | 'boucle' | 'decoupe';
/** Combien de relevés du niveau on montre : trois secondes, à trente par seconde. */
export const TRACE = 90;

class Enregistreur {
  private entendu = $state<Devenir | null>(null);
  /** Le niveau qui vient d'entrer, le plus récent à la fin. */
  trace = $state.raw<readonly number[]>([]);
  private travaille = false;

  get ouvert(): boolean {
    return banque.enregistre;
  }
  ouvrir(): void {
    banque.lacherLesFichiers();
    banque.enregistre = true;
    this.entendu = null;
  }
  /** Retour à la liste. Ce qui s'enregistrait s'arrête, et se garde. */
  fermer(): void {
    if (prise.etat === 'attend' || prise.etat === 'enregistre') prise.arreter();
    banque.lacherLesFichiers();
    banque.enregistre = false;
  }
  /** Le rond, et Entrée tant qu'il n'y a pas de prise. */
  basculer(): void {
    if (prise.etat === 'repos') prise.commencer();
    else if (prise.etat !== 'prete') prise.arreter();
  }

  // Ce que lisent les essais.
  get faite(): Faite | null {
    return prise.faite;
  }
  get souci(): Souci | null {
    return prise.souci;
  }
  get bouts(): Bouts {
    return prise.bouts;
  }
  /** Ce que le bras en fait en ce moment, sans l'avoir pris. */
  get essaye(): Devenir | null {
    return fichiers.vise === null ? null : this.entendu;
  }
  private get nom(): string {
    const o = prise.faite?.origine;
    return typeof o === 'number' ? nomDeLaPiste(atelier.projet, o) || T.nom : T.nom;
  }
  private async ranger(): Promise<SonAMoi | null> {
    const x = await prise.ranger(this.nom);
    if (x !== null) await fichiers.relire();
    return x;
  }

  /** La fait entendre ainsi sur le bras ; « prendre » : et la prend aussitôt. */
  async essayer(quoi: Devenir, prendre = false): Promise<void> {
    if (this.travaille) return;
    this.travaille = true;
    try {
      const x = await this.ranger();
      if (x === null || !this.ouvert) return;
      if (fichiers.rayon !== 'sample') fichiers.rayon = 'sample';
      const facon = quoi === 'decoupe' ? 'decoupe' : 'entier';
      if (fichiers.facon !== facon) fichiers.vouloir(facon === 'entier' ? fichiers.facon : facon);
      this.entendu = quoi;
      // Une prise est un sample ; comme boucle, elle passe par la loi de LOOPS.
      await banque.essayerUnFichier(quoi === 'boucle' ? { ...x, sorte: 'boucle' } : x);
    } finally {
      this.travaille = false;
    }
    if (prendre) await this.prendre();
  }
  /** DONE : ce qu'on entend est écrit au bras ; sans rien d'entendu, la prise est rangée. */
  async prendre(): Promise<void> {
    if (prise.faite === null) return banque.revenir();
    if (fichiers.vise === null) return this.garder();
    await banque.prendre();
    prise.garder();
  }
  /** KEEP : elle est dans MY TAKES, et l'on y va. */
  async garder(): Promise<void> {
    if ((await this.ranger()) === null) return;
    prise.garder();
    this.fermer();
    banque.voirLaSorte('sample');
    banque.voirLeDossier(DOSSIER_DES_PRISES);
  }
  /** AGAIN : elle s'en va, on en fait une autre. */
  async encore(): Promise<void> {
    banque.lacherLesFichiers();
    await prise.jeter();
  }
  tirer(bout: 'de' | 'a', ou: number, juste: boolean): void {
    // Ce qu'on entendait n'est plus ce qu'on garde.
    banque.lacherLesFichiers();
    prise.tirer(bout, ou, juste);
  }
  touche(e: KeyboardEvent): boolean {
    if (e.key === 'Enter') {
      if (prise.faite === null) this.basculer();
      else void this.prendre();
    } else if (e.key === 'Escape') this.fermer();
    else return false;
    return true;
  }
}
export const enregistreur = new Enregistreur();

$effect.root(() => {
  // Le micro n'écoute que le temps qu'il faut : l'écran ouvert, sur INPUT, et pas encore de prise.
  const ecoute = $derived(
    bureau.feuille === BANQUE && enregistreur.ouvert && prise.origine === 'entree' && prise.faite === null,
  );
  $effect(() => {
    if (!ecoute) return;
    untrack(() => void entree.ouvrir());
    return () => untrack(() => entree.fermer());
  });
  $effect(() => {
    if (!ecoute) return untrack(() => void (enregistreur.trace = []));
    const de = setInterval(() => {
      enregistreur.trace = [...enregistreur.trace, entree.niveau].slice(-TRACE);
    }, 33);
    return () => clearInterval(de);
  });
});
