// La plume de SONG · NAME (S442) : une lettre tournée récrit le nom. Celui de la scène, de la piste et de son son s'écrivent
// dans le morceau, et s'annulent. Celui du morceau est celui de son fichier : on tourne plusieurs lettres, et le fichier
// ne change de nom qu'une fois la main posée ailleurs (POSE), ou l'écran quitté.
import { nomDeLaPiste, nomPropre, type Nommable } from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import { live } from '../../../etat/live.svelte';
import { nomDuSon } from '../../../etat/vues';
import { nomsDesScenes } from '../../../pupitre/morceau';
import { ECRANS } from '../../../pupitre/ecrans/tous.js';
import { ETABLI_SONG as T } from '../../../textes/etabli-song';
import { briques } from '../../briques.svelte';
import type { Molette, MoletteLibre } from '../../brique';
import { enPetit, enPlume, PLACES, poserUnSigne } from './lois';

const SIGNES = (ECRANS['plume']?.FICHE.molettes[1]?.choix ?? [' ']).map(String);
/** SONG, SCENE, TRACK, SOUND. */
const COMBIEN_DE_NOMS = 4;
/** Après la dernière lettre, le fichier prend le nom au bout de ce temps, en ms. */
const POSE = 900;

export class Plume {
  place = $state(1);
  quoi = $state(0);
  /** Le nom du morceau qu'on est en train d'écrire, tant que son fichier ne l'a pas pris. */
  private brouillon = $state.raw<string | null>(null);
  /** Le même, hors de Svelte : l'écran qui s'en va le lit encore. */
  private tenu: { readonly nom: string; readonly chemin: string | null } | null = null;
  private pose: ReturnType<typeof setTimeout> | undefined;
  private enCours: Promise<void> = Promise.resolve();

  /** Le nom qu'on écrit, tel qu'il est. */
  readonly nom = $derived.by((): string => {
    const p = atelier.projet;
    switch (this.quoi) {
      case 1:
        return p.morceau.scenes[live.moment.scene]?.nom || (nomsDesScenes(p)[live.moment.scene] ?? '');
      case 2:
        return nomDeLaPiste(p, atelier.piste);
      case 3:
        return nomDuSon(p, atelier.piste);
      default:
        return this.brouillon ?? atelier.titre;
    }
  });
  /** Tel que la plume le montre. */
  readonly montre = $derived.by((): string => enPlume(this.nom));
  readonly petites = $derived.by((): boolean => enPetit(this.nom, this.place));
  /** Sur le Mac, le nom d'un morceau enregistré est au Finder. */
  readonly ecrit = $derived.by((): boolean => this.quoi !== 0 || this.ecritLeMorceau);
  private get ecritLeMorceau(): boolean {
    return atelier.fichier === null || window.atelier.morceaux !== undefined;
  }

  private get signe(): number {
    return Math.max(SIGNES.indexOf(([...this.montre][this.place - 1] ?? ' ').toUpperCase()), 0);
  }
  private poser(rang: number, petite: boolean, geste: number): void {
    if (!this.ecrit) return;
    const signe = SIGNES[(rang + SIGNES.length) % SIGNES.length] ?? ' ';
    const nom = poserUnSigne(this.nom, this.place, petite ? signe.toLowerCase() : signe);
    if (this.quoi === 0) return this.ecrireLeMorceau(nom);
    atelier.faire({ op: 'nommer', cible: this.cible(), nom }, geste);
  }
  /** Ce que la plume nomme en ce moment : le morceau, la scène qui joue, la piste choisie, son son. */
  cible(): Nommable {
    if (this.quoi === 0) return { quoi: 'projet' };
    return this.quoi === 1
      ? { quoi: 'scene', rang: live.moment.scene }
      : { quoi: this.quoi === 2 ? 'piste' : 'son', tranche: atelier.piste };
  }
  /** Un nom tapé d'un trait au clavier du téléphone (S450) : une seule annulation. Vide : rien ne change. La cible est
   * celle d'avant la frappe : une scène qui passe pendant qu'on tape ne l'emporte pas. */
  taper(cible: Nommable, tape: string): void {
    const nom = nomPropre(tape);
    if (nom === '' || (cible.quoi === 'projet' && !this.ecritLeMorceau)) return;
    if (cible.quoi !== 'projet') return void atelier.faire({ op: 'nommer', cible, nom }, nouveauGeste());
    this.ecrireLeMorceau(nom);
    void this.garder();
  }
  aLaPlace(place: number): void {
    this.place = Math.min(Math.max(place, 1), PLACES);
  }

  // --- Les quatre molettes ---------------------------------------------------------------------------------------

  /** Le doigt s'est posé sur une lettre du nom : ce qu'il glisse la tourne, où qu'elle soit sur l'écran. */
  private visee: { geste: number | null } | null = null;
  /** Le doigt se pose : sur cette lettre du nom, ou ailleurs (null). */
  viser(place: number | null): void {
    this.visee = place === null ? null : { geste: null };
    if (place !== null) this.aLaPlace(place);
  }
  /** Ce geste est-il celui du doigt posé sur une lettre ? La roulette, qui ne se pose pas, a le sien. */
  private estVisee(geste: number): boolean {
    if (this.visee === null) return false;
    this.visee.geste ??= geste;
    if (this.visee.geste !== geste) this.visee = null;
    return this.visee !== null;
  }
  private une(tourner: MoletteLibre['tourner'], toucher: (geste: number) => void): MoletteLibre {
    return {
      choix: true,
      tourner: (n, geste) => (this.estVisee(geste) ? this.lettre(n, geste) : tourner(n, geste)),
      toucher: (_, geste) => {
        if (!this.estVisee(geste)) toucher(geste);
      },
    };
  }
  private lettre(n: number, geste: number): void {
    this.poser((this.signe + n) % SIGNES.length, this.petites, geste);
  }
  readonly molettes: readonly Molette[] = [
    this.une(
      (n) => this.aLaPlace(this.place + n),
      () => (this.place = (this.place % PLACES) + 1),
    ),
    // Touchée, la lettre passe à la place d'après.
    this.une(
      (n, geste) => this.lettre(n, geste),
      () => this.aLaPlace(this.place + 1),
    ),
    this.une(
      (n, geste) => this.poser(this.signe, n > 0, geste),
      (geste) => this.poser(this.signe, !this.petites, geste),
    ),
    this.une(
      (n) => this.aNommer(Math.min(Math.max(this.quoi + n, 0), COMBIEN_DE_NOMS - 1)),
      () => this.aNommer((this.quoi + 1) % COMBIEN_DE_NOMS),
    ),
  ];

  private aNommer(quoi: number): void {
    void this.garder();
    this.quoi = quoi;
    this.place = 1;
  }

  // --- Le nom du morceau, donc de son fichier --------------------------------------------------------------------------

  private ecrireLeMorceau(nom: string): void {
    this.tenu = { nom, chemin: atelier.fichier?.chemin ?? null };
    this.brouillon = nom;
    clearTimeout(this.pose);
    this.pose = setTimeout(() => void this.garder(), POSE);
  }
  /** Donne au fichier le nom qu'on a écrit. À appeler aussi en quittant l'écran. */
  garder(): Promise<void> {
    clearTimeout(this.pose);
    this.enCours = this.enCours.then(() => this.renommer());
    return this.enCours;
  }
  private async renommer(): Promise<void> {
    const { tenu } = this;
    if (tenu === null) return;
    this.tenu = null;
    const f = atelier.fichier;
    // Un autre morceau s'est ouvert entre-temps : ce nom n'était pas pour lui.
    const lui = tenu.chemin === (f?.chemin ?? null);
    const nom = tenu.nom.trim();
    if (lui && nom !== '' && nom !== atelier.titre) {
      if (f === null) atelier.faire({ op: 'nommer', cible: { quoi: 'projet' }, nom });
      else await this.renommerLeFichier(f.chemin, nom);
    }
    // Une lettre tournée pendant ce temps attend son tour.
    if (this.tenu === null) this.brouillon = null;
  }
  private async renommerLeFichier(chemin: string, nom: string): Promise<void> {
    const pont = window.atelier.morceaux;
    if (pont === undefined) return;
    // Ce qui a changé s'écrit d'abord, sous l'ancien nom : un fichier ne reste pas derrière.
    if (atelier.modifie && !(await atelier.enregistrer())) return this.rate();
    const r = await pont.renommer(chemin, nom);
    if (!r.ok) return this.rate();
    if (atelier.fichier?.chemin !== chemin) return;
    atelier.fichier = { chemin: r.chemin, nom: r.nom };
    // La lettre tournée pendant ce temps est pour le même morceau, sous son nouveau chemin.
    if (this.tenu !== null) this.tenu = { ...this.tenu, chemin: r.chemin };
  }
  private rate(): void {
    briques.passer('annonce-oups', { quoi: T.rate.ecrire }, 1.8, 'plume');
  }
}
export const plume = new Plume();
