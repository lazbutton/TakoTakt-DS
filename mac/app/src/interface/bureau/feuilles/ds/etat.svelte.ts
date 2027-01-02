// Le morceau qu'on destine à la DS : lequel, et ses cinq bras. Rien ne s'en écrit au morceau. Celui qui est ouvert se suit :
// on le change, l'écran le dit ; un autre se lit de son fichier, sans s'ouvrir.
import { untrack } from 'svelte';

import {
  choixDOffice,
  lireProjet,
  versDs,
  type ChoixDs,
  type LigneVersDs,
  type Projet,
  type ReponseVersDs,
  type VersDs,
} from '../../../../modele';
import type { DestinationDs, EtatVersDs, Pont, RaisonVersDs } from '../../../../pont/api';
import { atelier } from '../../../etat/atelier.svelte';
import { COQUE } from '../../../textes/coque';
import { asseoir, changerLaVariation, changerLeFut, encore, type Candidat } from '../../ds/choisir';
import { dOffice } from '../../ds/devenir';
import { apresLeMoteur, nouvelles } from '../../ds/envoi';
import { envoyes } from '../../ds/registre.svelte';
import { bureau } from '../../etat.svelte';

export const FEUILLE_DS = 'ds';

type Envoyeur = NonNullable<Pont['versDs']>;
/** Un morceau écrit pour la DS, et ce qu'on lui avait demandé : autre chose de changé, il ne vaut plus. */
interface Pret {
  readonly demande: string;
  readonly pret: string;
  readonly reponse: ReponseVersDs;
}
/** Ce qui se passe, ou ce qui vient de se passer. */
export type Moment =
  | { readonly quoi: 'rien' }
  | { readonly quoi: 'prepare' }
  | { readonly quoi: 'part'; readonly nom: string; readonly vers: string }
  | { readonly quoi: 'fini'; readonly fichier: string; readonly vers: string }
  | { readonly quoi: 'lourd'; readonly demande: string }
  | { readonly quoi: 'rate'; readonly raison: RaisonVersDs };
/** Les projets de la DS d'aujourd'hui : des accords par scène. Ceux d'avant se lisent partout, et l'écran n'en dit rien. */
const VERSION_A_DIRE = 11;
const RIEN: Moment = { quoi: 'rien' };
const PERSONNE: EtatVersDs = { ecoute: 'non', destinations: [], envoi: null };

class VersLaDs {
  /** Un morceau lu de son fichier ; null : celui qui est ouvert. */
  private lu = $state.raw<{
    readonly chemin: string;
    readonly nom: string;
    readonly projet: Projet;
    readonly marque: string | null;
  } | null>(null);
  /** Ce qu'on a choisi ; null : ce qu'on propose. */
  private voulu = $state.raw<ChoixDs | null>(null);
  private tour = 0;

  readonly projet: Projet = $derived(this.lu?.projet ?? atelier.projet);
  readonly nom: string = $derived(this.lu?.nom ?? atelier.titre);
  readonly chemin: string | null = $derived(this.lu?.chemin ?? atelier.fichier?.chemin ?? null);
  readonly choix: ChoixDs = $derived(this.voulu === null ? choixDOffice(this.projet) : encore(this.projet, this.voulu));
  readonly devient: VersDs = $derived(this.voulu === null ? dOffice(this.projet) : versDs(this.projet, this.choix));

  /** Montre ce qu'il devient, avant que rien ne parte. « chemin » null : le morceau ouvert. */
  async montrer(chemin: string | null, nom: string): Promise<void> {
    const moi = ++this.tour;
    if (chemin === null || chemin === atelier.fichier?.chemin) this.lu = null;
    else {
      const r = await window.atelier.fichiers.regarder(chemin);
      if (moi !== this.tour) return;
      if (!r.ok) return void (r.raison === 'annule' || atelier.annoncer(COQUE.fichiers[r.raison], true));
      try {
        this.lu = { chemin, nom, projet: lireProjet(r.texte), marque: r.marque ?? null };
      } catch (e) {
        console.warn(`${nom} : ${String(e)}`);
        return atelier.annoncer(COQUE.fichiers.illisible, true);
      }
    }
    this.voulu = null;
    if (!this.occupe) this.moment = RIEN;
    if (bureau.feuille !== FEUILLE_DS) bureau.ouvrir(FEUILLE_DS);
  }
  asseoir(place: number, c: Candidat | null): void {
    this.voulu = asseoir(this.projet, this.choix, place, c);
  }
  varier(place: number, variation: number): void {
    this.voulu = changerLaVariation(this.choix, place, variation);
  }
  changerLeFut(rang: number): void {
    this.voulu = changerLeFut(this.choix, rang);
  }

  // --- L'envoi (S652) ------------------------------------------------------------------------------------------
  //
  // SEND fait écrire le morceau par le moteur. Il n'en sort rien de plus que ce que l'écran disait : il part. Sinon l'écran le
  // dit, et attend un second SEND.

  private pont = $state.raw<Envoyeur | null>(null);
  /** L'app sait envoyer. Sinon l'écran montre ce qui se perd, et n'offre rien d'autre. */
  get peut(): boolean {
    return (this.pont ?? window.atelier.versDs) !== undefined;
  }
  private etat = $state.raw<EtatVersDs>(PERSONNE);
  moment = $state.raw<Moment>(RIEN);
  private pret = $state.raw<Pret | null>(null);
  /** Depuis combien de secondes il se prépare : l'attente peut en durer dix. */
  attente = $state(0);
  /** Le SEND qui compte ; STOP en change, et ce que rend celui d'avant se perd. */
  private tentative = 0;
  private vise = $state<string | null>(null);

  get destinations(): readonly DestinationDs[] {
    return this.etat.destinations;
  }
  get ecoute(): EtatVersDs['ecoute'] {
    return this.etat.ecoute;
  }
  /** Où il ira : celle qu'on a choisie, tant qu'elle est là ; seule, elle l'est d'office. */
  readonly destination: DestinationDs | null = $derived.by(() => {
    const l = this.etat.destinations;
    return l.find((d) => d.id === this.vise) ?? (l.length === 1 ? (l[0] ?? null) : null);
  });
  /** Cette DS est d'avant ce que demande le morceau : elle le refuserait. Une carte ne dit rien de la sienne (« peut-être »). */
  readonly tropVieille: 'non' | 'peut-être' | 'oui' = $derived.by(() => {
    const [{ version }, vers] = [this.devient, this.destination];
    if (vers === null) return 'non';
    if (vers.lit !== undefined) return version > vers.lit ? 'oui' : 'non';
    return version >= VERSION_A_DIRE ? 'peut-être' : 'non';
  });
  viser(id: string): void {
    this.vise = id;
  }
  get occupe(): boolean {
    return this.moment.quoi === 'prepare' || this.moment.quoi === 'part';
  }
  /** De 0 à 1, pendant qu'il vole. */
  get part(): number {
    return this.etat.envoi?.part ?? 0;
  }
  /** Ce que le moteur en a fait, tant que rien n'a changé depuis. */
  readonly reponse: ReponseVersDs | null = $derived(
    this.pret?.demande === this.devient.demande ? this.pret.reponse : null,
  );
  /** Ce qu'il a trouvé de plus, et qu'on n'avait pas dit. */
  readonly deplus: readonly string[] = $derived(this.reponse === null ? [] : nouvelles(this.reponse));
  readonly bras: readonly LigneVersDs[] = $derived(this.devient.bras.map((l) => apresLeMoteur(l, this.reponse)));
  /** Trop lourd, tel qu'on l'a choisi. */
  readonly lourd: boolean = $derived(this.moment.quoi === 'lourd' && this.moment.demande === this.devient.demande);

  /** On cherche où envoyer tant que la feuille est là, et jusqu'au bout d'un envoi : il continue sans elle. */
  private readonly cherche = $derived(bureau.feuille === FEUILLE_DS || this.occupe);
  suivre(): (() => void) | undefined {
    if (!this.cherche) return undefined;
    return untrack(() => {
      const pont = this.pont ?? window.atelier.versDs ?? null;
      this.pont = pont;
      if (pont === null) return undefined;
      const lacher = pont.suivre((e) => (this.etat = e));
      void pont.chercher(true).then((e) => (this.etat = e));
      return () => {
        lacher();
        void pont.chercher(false);
      };
    });
  }
  /** Pour les essais : un faux pont à la place du vrai. */
  brancher(pont: Envoyeur): void {
    this.pont = pont;
  }

  async envoyer(): Promise<void> {
    const [pont, vers] = [this.pont, this.destination];
    if (pont === null || vers === null || this.occupe || this.tropVieille === 'oui') return;
    const { demande } = this.devient;
    const { chemin, nom } = this;
    let pret = this.pret?.demande === demande ? this.pret : null;
    if (pret === null) {
      const moi = ++this.tentative;
      this.moment = { quoi: 'prepare' };
      this.attente = 0;
      const compter = setInterval(() => this.attente++, 1000);
      const r = await pont.preparer(demande).finally(() => clearInterval(compter));
      if (moi !== this.tentative) return;
      // On a changé un bras pendant ce temps : ce qu'il a écrit n'est plus ce qu'on voit.
      if (this.devient.demande !== demande) return void (this.moment = RIEN);
      if (!r.ok) {
        console.warn(`vers la DS : ${r.raison} ${r.detail}`);
        this.moment = r.raison === 'lourd' ? { quoi: 'lourd', demande } : { quoi: 'rate', raison: 'moteur' };
        return;
      }
      pret = this.pret = { demande, pret: r.pret, reponse: r.reponse };
      // Il s'y perd autre chose que ce que l'écran avait dit : il le dit, et l'on redemande.
      if (nouvelles(r.reponse).length > 0) return void (this.moment = RIEN);
    }
    this.moment = { quoi: 'part', nom, vers: vers.nom };
    const marque = await this.marqueDe(chemin);
    const fin = await pont.envoyer(pret.pret, vers.id);
    if (fin.ok) {
      this.moment = { quoi: 'fini', fichier: fin.fichier, vers: vers.nom };
      if (chemin !== null && marque !== null)
        envoyes.noter(chemin, { marque, fichier: fin.fichier, vers: vers.nom, quand: Date.now() });
      return;
    }
    console.warn(`vers la DS : ${fin.raison} ${fin.detail}`);
    if (fin.raison === 'oublie') this.pret = null;
    this.moment = { quoi: 'rate', raison: fin.raison };
  }
  arreter(): void {
    if (this.moment.quoi === 'part') return void this.pont?.arreter();
    if (this.moment.quoi !== 'prepare') return;
    // Le moteur finit seul ce qu'il écrit sur le Mac ; rien n'en partira.
    this.tentative++;
    this.moment = { quoi: 'rate', raison: 'arret' };
  }
  /** Lequel des états de ce morceau part. Celui qui est ouvert s'écrit d'abord ; null : il n'a pas encore de fichier. */
  private async marqueDe(chemin: string | null): Promise<string | null> {
    if (this.lu !== null) return this.lu.marque;
    if (chemin === null) return null;
    if (atelier.modifie && !(await atelier.enregistrer())) return null;
    return atelier.fichier?.marque ?? null;
  }
}
export const versLaDs = new VersLaDs();
