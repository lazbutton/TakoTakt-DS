// « DS original » (S217, le menu du morceau) : tant qu'il est coché, la console joue les pistes que le morceau tient de
// la DS, à la place de l'Atelier. Rien ne s'écrit : ni au morceau, ni dans l'annulation, ni dans le fichier. Seul le
// moteur le sait : il reçoit « aLaConsole » du morceau (modele/continu.ts) au lieu du morceau, soit le côté de cinq
// pistes et le coupe-continu. L'export, que le moteur rend tel qu'il joue, le suit.
//
// L'app parle au moteur du morceau tel qu'il est : ce qui touche au côté d'une piste (le bouton DS | ATELIER, une
// annulation, un moteur relancé, la fin d'une écoute) la rendrait à l'Atelier. « tenir » le redit alors, d'un effet de
// la barre.
import { NOMBRES, reglage } from '../../gen/registre';
import { aLaConsole, aUnSonDs, valeurDe, type Origine, type Projet } from '../../modele';
import { REPRISE } from '../textes/simple-reprise';
import { atelier, type Atelier } from './atelier.svelte';

const cote = (tranche: number) => ({ tranche, rang: 0, id: 'piste.cote' }) as const;
const CONTINU = { tranche: 7, rang: 0, id: 'general.continu' } as const;

export class Original {
  /** D'où vient le morceau pour lequel c'est coché : un autre morceau, ou le même rouvert, ne l'est donc plus. */
  private pour = $state.raw<Origine | null>(null);
  /** Ce que le moteur savait quand on lui a dit la dernière fois ; vide : tout est à redire. */
  private dit = '';

  constructor(private readonly a: Atelier) {}

  /** La console joue le morceau à la place de l'Atelier. */
  readonly coche = $derived.by(() => this.pour !== null && this.a.projet.origine === this.pour);
  /** Le morceau a-t-il de quoi ? Il vient de la DS, et l'Atelier joue au moins une piste que la console sait jouer :
   * un morceau repris avant S217, resté à la console, sonne déjà ainsi. */
  readonly offert = $derived.by(() => {
    const p = this.a.projet;
    return p.places.some((t) => aUnSonDs(p, t) && valeurDe(p, cote(t)) !== 0);
  });

  basculer(): void {
    if (this.coche) this.rendre();
    else if (this.offert) {
      this.pour = this.a.projet.origine;
      this.dit = '';
      this.tenir();
      this.a.annoncer(REPRISE.original.allume);
    }
  }
  private rendre(): void {
    const la = this.joue;
    this.pour = null;
    // Pendant l'écoute d'un .sds, le moteur joue autre chose : le morceau lui sera redonné en entier après.
    if (this.a.ecoute === null) this.dire(la);
    this.a.annoncer(REPRISE.original.eteint);
  }

  /** Le projet dont le moteur tient les réglages : celui qu'on fait entendre sans le charger, sinon le morceau. */
  private get joue(): Projet {
    return this.a.essai ?? this.a.projet;
  }

  /** Redit au moteur que la console joue, si ce qu'il vient de recevoir a pu l'en défaire. */
  tenir(): void {
    if (!this.coche || this.a.ecoute !== null) {
      this.dit = '';
      return;
    }
    const la = this.joue;
    const moteur = this.a.magasin.moteur;
    // Une piste retirée puis revenue repart de l'Atelier : les places comptent, pas seulement les côtés.
    const savait = JSON.stringify([
      moteur.etat === 'pret' || moteur.etat === 'muet' ? moteur.lancement : null,
      la.places.map((t) => [t, aUnSonDs(la, t), valeurDe(la, cote(t))]),
      valeurDe(la, CONTINU),
    ]);
    if (savait === this.dit) return;
    if (this.dire(aLaConsole(la))) this.dit = savait;
  }

  /** Le côté des cinq pistes de la DS et le coupe-continu, tels que ce projet les veut. Tous, et pas l'écart : ce que
   * le moteur a gardé de la fois d'avant n'est plus sûr. Une tranche vide aussi : la prochaine piste y sera neuve. */
  private dire(p: Projet): boolean {
    const cotes = Array.from({ length: NOMBRES.pistes_ds }, (_, tranche) => cote(tranche));
    return this.a.magasin.envoyer(
      ...[...cotes, CONTINU].map((a) => ({
        type: 'reglage' as const,
        tranche: a.tranche,
        rang: a.rang,
        id: reglage(a.id).code,
        valeur: valeurDe(p, a),
      })),
    );
  }
}

/** Celui de l'app : la barre le montre, et le tient. */
export const original = new Original(atelier);
