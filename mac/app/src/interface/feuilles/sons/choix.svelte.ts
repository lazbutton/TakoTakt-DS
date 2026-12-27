// La feuille des sons ouverte : le rayon, les caractères, la recherche, ce que les flèches tiennent, et les gestes
// (écouter, essayer une variation, choisir, annuler). Elle n'a pas de sons à elle : tout vient de la Sonothèque
// (ecrans/sonotheque/sonotheque.svelte.ts : ses sons, l'écoute sans charger, les variations, « Charger »). La
// feuille en grand (S81) peut en faire une de la même façon.
//
// Écouter n'écrit rien : `atelier.essayer`. Choisir fait un seul `atelier.faire`. Annuler, Échap et un clic sur le
// voile finissent l'essai.
import { type Caractere, type FichierSon } from '../../../modele';
import { entreeDe, type Entree } from '../../ecrans/sonotheque/catalogue';
import { nomSansVariation } from '../../ecrans/sonotheque/charger';
import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { lieux } from '../../etat/lieux.svelte';
import { SONOTHEQUE } from '../../textes/sonotheque';
import { avancer, comptesDe, listeDe, rayonDuSon, type Rayon } from './choix';

/** Les tuiles et les pads de variation par rangée : les flèches haut et bas en sautent autant. */
export const COLONNES = 4;

/** Ce que les flèches parcourent : la grille des sons, ou les huit variations (la feuille en grand). */
export type Cible = 'sons' | 'variations';

/** Ce qu'une feuille change à ce qu'elle parcourt ; sans rien, tous les sons et le rayon du son de la piste. */
export interface Reglage {
  /** Les sons parmi lesquels elle filtre, dans l'ordre où elle les montre. */
  readonly source?: () => readonly Entree[];
  /** Le rayon où elle s'ouvre. */
  readonly rayon?: Rayon;
}

export class ChoixDeSon {
  rayon = $state<Rayon>('tous');
  caracteres = $state.raw<readonly Caractere[]>([]);
  recherche = $state('');
  cible = $state<Cible>('sons');
  /** La ligne dernièrement demandée : les flèches en partent. */
  private curseur = $state<string | null>(null);
  /** La ligne dont le fichier se lit encore : Entrée la charge quand même. */
  private enRoute = $state<string | null>(null);
  private fini = false;

  constructor(private readonly reglage: Reglage = {}) {}

  /** La ligne dernièrement demandée, sinon celle qu'on entend : ce que les flèches tiennent. */
  get demandee(): string | null {
    return this.curseur ?? this.ecoutee?.son.id ?? null;
  }

  /** Une piste qui est un kit ne prend que des kits. */
  readonly kits = $derived(atelier.kit);
  readonly comptes = $derived(comptesDe(sonotheque.entrees));
  readonly liste = $derived.by(() =>
    listeDe(this.reglage.source?.() ?? sonotheque.entrees, {
      rayon: this.rayon,
      caracteres: this.caracteres,
      recherche: this.recherche,
      kits: this.kits,
    }),
  );
  /** La ligne du son que la piste a. */
  readonly courante = $derived(sonotheque.deLaPiste(atelier.projet, atelier.piste));
  /** La ligne qu'on écoute ; null : rien, ou un son sans ligne. */
  readonly ecoutee = $derived.by((): Entree | null => {
    const e = sonotheque.ecoute;
    return e === null ? null : entreeDe(sonotheque.entrees, e.id);
  });
  /** La tuile tenue : celle qu'on demande, sinon celle qu'on écoute. */
  readonly tenue = $derived(this.enRoute ?? this.ecoutee?.son.id ?? null);

  /** À l'ouverture, et quand la piste change sous la feuille. « pour » : ce que dit `lieux.ouvrir`. */
  commencer(pour: unknown): void {
    const courante = this.courante;
    this.rayon = this.reglage.rayon ?? rayonDuSon(courante, this.kits);
    this.caracteres = [];
    this.recherche = '';
    this.curseur = null;
    this.enRoute = null;
    this.cible = pour === 'varier' ? 'variations' : 'sons';
    this.fini = false;
    // La tuile du son de la piste fait entendre la version que la piste a.
    if (courante !== null && courante.pousse !== null)
      sonotheque.choisirPousse(courante, courante.pousse.id === atelier.projet.pistes[atelier.piste]?.son.origine);
  }

  choisirRayon(r: Rayon): void {
    this.rayon = r;
    this.cible = 'sons';
  }
  basculerCaractere(c: Caractere): void {
    this.caracteres = this.caracteres.includes(c) ? this.caracteres.filter((x) => x !== c) : [...this.caracteres, c];
    this.cible = 'sons';
  }
  chercher(texte: string): void {
    this.recherche = texte;
    this.cible = 'sons';
  }

  /** Fait entendre ce son, sans le charger. */
  async ecouter(e: Entree): Promise<void> {
    this.cible = 'sons';
    this.curseur = e.son.id;
    this.enRoute = e.son.id;
    await sonotheque.ecouter(e);
    if (this.enRoute === e.son.id) this.enRoute = null;
  }

  /** La variation de ce rang (de 0 à 7), si elle est faite. */
  essayerVariation(rang: number): void {
    const son: FichierSon | undefined = sonotheque.variations[rang];
    if (son === undefined || !sonotheque.variationsAJour) return;
    this.cible = 'variations';
    this.enRoute = null;
    const nom = SONOTHEQUE.varier.variationDe(nomSansVariation(sonotheque.depart.son.nom), rang + 1);
    sonotheque.essayerInvente(son, nom);
  }

  /** La version poussée (ou non) de ce son : on l'écoute. */
  choisirVersion(e: Entree, pousse: boolean): void {
    sonotheque.choisirPousse(e, pousse);
    void this.ecouter(e);
  }

  /** Les flèches : « pas » vaut ±1, ou ±COLONNES. */
  deplacer(pas: number): void {
    if (this.cible === 'variations') {
      const i = sonotheque.variations.findIndex((v) => v === sonotheque.ecoute?.son);
      const vers = avancer(sonotheque.variations.length, i, pas);
      if (vers !== null) this.essayerVariation(vers);
      return;
    }
    const de = this.curseur ?? this.ecoutee?.son.id ?? this.courante?.son.id;
    const i = this.liste.findIndex((e) => e.son.id === de);
    const vers = avancer(this.liste.length, i, pas);
    const e = vers === null ? undefined : this.liste[vers];
    if (e !== undefined) void this.ecouter(e);
  }

  /** Charge ce qu'on écoute, et ferme la feuille : une seule annulation. Sans rien d'écouté, elle se ferme. */
  async choisir(): Promise<void> {
    if (this.fini) return;
    this.fini = true;
    const route = this.enRoute === null ? null : entreeDe(sonotheque.entrees, this.enRoute);
    if (route !== null) await sonotheque.charger(route);
    else sonotheque.chargerEcoute();
    lieux.fermer();
  }

  /** Rend à la piste son son, et ferme la feuille. */
  annuler(): void {
    this.fini = true;
    sonotheque.rendre();
    lieux.fermer();
  }
}
