// TakoTakt Atelier : le projet ouvert, vu du processus principal. La fenêtre le tient et dit où il en
// est ; ici, macOS le montre (le point dans le bouton rouge, le fichier dans la barre), et l'app ne se
// ferme pas sur un projet non enregistré sans demander.
//
// Dans la nouvelle fenêtre, le morceau s'enregistre seul (« seul ») : rien ne le dit modifié, et l'app l'écrit avant de se
// fermer, sans demander. S'il ne s'écrit pas, la question revient : c'est mieux que de le perdre.
//
// La question se pose d'ici, pas de la page : même si la page ne répond plus, « Ne pas enregistrer »
// ferme l'app.
import type { EtatDocument, Reponse } from '../pont/api';

/** Ce qu'il faut de la fenêtre. */
export interface FenetreDuDocument {
  setDocumentEdited(modifie: boolean): void;
  setRepresentedFilename(chemin: string): void;
}

export interface OptionsDocument {
  fenetre: () => FenetreDuDocument | null;
  demander: (nom: string) => Promise<Reponse>;
  /** Dit à la page d'enregistrer ; elle répond par « enregistre ». */
  faireEnregistrer: () => void;
}

/** Une page qui ne répond plus n'empêche pas de fermer l'app : la question se pose alors. En millisecondes. */
const PATIENCE_MS = 10_000;
const RIEN = { nom: '', chemin: null, modifie: false, seul: false } as const;

export class DocumentOuvert {
  private etat: Required<EtatDocument> = { ...RIEN };
  /** L'utilisateur a répondu, ou il n'y a plus de fenêtre : l'app peut se fermer. */
  private libre = false;
  private question: Promise<boolean> | null = null;
  private reponse: ((fait: boolean) => void) | null = null;

  constructor(private readonly o: OptionsDocument) {}

  get nom(): string {
    return this.etat.nom;
  }

  /** Rien ne serait perdu en fermant maintenant. */
  get peutFermer(): boolean {
    return this.libre || !this.etat.modifie;
  }

  /** Ce que la page en dit ; elle n'est pas à croire, un état mal fait est laissé. « connu » : ce chemin vient de l'app. */
  dire(etat: unknown, connu: (chemin: string) => boolean = () => true): void {
    if (typeof etat !== 'object' || etat === null) return;
    const { nom, chemin, modifie, seul = false } = etat as Record<string, unknown>;
    if (typeof nom !== 'string' || typeof modifie !== 'boolean') return;
    if (chemin !== null && typeof chemin !== 'string') return;
    const sien = chemin !== null && connu(chemin) ? chemin : null;
    this.etat = { nom: nom.slice(0, 200), chemin: sien, modifie, seul: seul === true };
    const f = this.o.fenetre();
    f?.setDocumentEdited(modifie && seul !== true);
    f?.setRepresentedFilename(this.etat.chemin ?? '');
  }

  /** La page a fini d'enregistrer, ou n'a pas pu. */
  enregistre(fait: boolean): void {
    this.reponse?.(fait);
    this.reponse = null;
  }

  /** La page est partie avec le projet : il n'y a plus rien à garder. */
  perdu(): void {
    this.etat = { ...RIEN };
    this.enregistre(false);
  }

  /** La fenêtre est fermée. */
  ferme(): void {
    this.libre = true;
    this.enregistre(false);
  }

  /** Demande s'il le faut, une fois même si on la pose deux ; vrai : l'app peut se fermer. */
  demanderAFermer(): Promise<boolean> {
    if (this.peutFermer) return Promise.resolve(true);
    this.question ??= this.demander().finally(() => (this.question = null));
    return this.question;
  }

  private async demander(): Promise<boolean> {
    if (this.etat.seul && (await this.faireEnregistrer(PATIENCE_MS))) return (this.libre = true);
    const quoi = await this.o.demander(this.etat.nom);
    if (quoi === 'annuler') return false;
    if (quoi === 'enregistrer' && !(await this.faireEnregistrer())) return false;
    return (this.libre = true);
  }
  /** La page l'écrit, et dit si c'est fait ; « patience » : ce qu'on lui laisse, si elle ne répond plus. */
  private faireEnregistrer(patience?: number): Promise<boolean> {
    return new Promise<boolean>((ok) => {
      const montre = patience === undefined ? undefined : setTimeout(() => this.enregistre(false), patience);
      this.reponse = (fait) => {
        clearTimeout(montre);
        ok(fait);
      };
      this.o.faireEnregistrer();
    });
  }
}
