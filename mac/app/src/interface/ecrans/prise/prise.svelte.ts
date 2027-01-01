// La prise en cours (REC SAMPLE) : d'où elle vient, combien de mesures, et ce qu'on en fait une fois faite. Sans écran : ceux
// du Mac (bureau/banque/) et de l'iPhone (bras/feuilles/fichiers/) s'en servent pareil.
//
//   prise.origine      « entree » (le micro, la carte), « tout » (ce que joue le morceau), ou la tranche d'un bras
//   prise.mesures      0, libre, ou 1, 2, 4, 8 ; CATCH, lui, en prend toujours au moins une
//   prise.commencer()  enregistre l'entrée ; de « tout » ou d'un bras, prend ce qui vient de passer
//   prise.faite        ce qui en est sorti, ou null ; prise.bouts, ce qu'on en garde
//   prise.ranger()     l'écrit dans le dossier de l'app, telle que taillée, et rend le fichier ; deux fois de suite, le même
//   prise.garder()     on n'y revient plus : elle reste rangée, et l'on peut en faire une autre
//   prise.jeter()      elle s'en va, et le fichier qu'on en avait fait
//
// ELLE RESTE. Une carte son qui s'en va arrête la prise, et ce qui était entré est là ; refermer l'écran aussi. Seul « jeter »
// l'ôte.
import type { SonAMoi } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { attraperCeQuiVientDePasser, type MesuresAAttraper } from '../../etat/attraper';
import { entree, type MesuresDePrise } from '../../etat/entree.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { SampleRefuse, type Sons } from '../batterie/sample';
import { deLaBoucle, ENTIERE, enWav, estEntiere, garderDe, tempsGardes, tirer, type Bouts } from './loi';
import { garderTelle } from './telles';

export type Origine = 'entree' | 'tout' | number;
export interface Faite {
  readonly sons: Sons;
  /** 0 : elle n'est pas comptée. */
  readonly mesures: number;
  readonly tempo: number;
  readonly origine: Origine;
  /** Le fichier tel que l'entrée l'a rendu : entière, c'est lui qu'on range, à l'octet près. */
  readonly wav?: Uint8Array<ArrayBuffer>;
}
/** Pourquoi CATCH n'a rien rendu, ou pourquoi elle ne se range pas. */
export type Souci = 'arret' | 'tot' | 'lent' | 'rate' | 'vide' | 'trop_gros' | 'fichier';
const PAR_NOIRE = 4;
/** La position qu'on lit est celle qu'on entend, un peu derrière le moteur. */
const LISIERE = 1;

let dernier = 0;
magasin.entendre((m) => {
  if (m.type === 'position' && m.lecture === 1) dernier = m.pas_morceau;
});

class Prise {
  private dOu = $state<Origine>('entree');
  /** Combien CATCH en prend. */
  private derniers = $state<MesuresAAttraper>(2);
  private attrapee = $state.raw<Faite | null>(null);
  private coupe = $state.raw<{ readonly de: Faite; readonly bouts: Bouts } | null>(null);
  private attrape = $state(false);
  /** Ce qui n'a pas marché, jusqu'au prochain geste. */
  souci = $state<Souci | null>(null);
  /** Ce qu'on en a écrit, et à quelle taille. */
  private rangee: { readonly x: SonAMoi; readonly de: Faite; readonly bouts: Bouts } | null = null;
  private tour = 0;

  get origine(): Origine {
    const o = this.dOu;
    // Le bras a pu s'en aller.
    return typeof o === 'number' && !atelier.places.includes(o) ? 'tout' : o;
  }
  set origine(o: Origine) {
    this.oublier();
    this.dOu = o;
  }
  get mesures(): MesuresDePrise {
    return this.origine === 'entree' ? entree.mesures : this.derniers;
  }
  set mesures(n: MesuresDePrise) {
    this.oublier();
    if (this.origine === 'entree') entree.mesures = n;
    else if (n !== 0) this.derniers = n;
  }

  private readonly deLEntree = $derived.by((): Faite | null => {
    const p = entree.prise;
    return p === null ? null : { sons: { frequence: p.frequence, voies: p.cotes }, mesures: p.mesures, tempo: p.tempo, origine: 'entree', wav: p.wav }; // prettier-ignore
  });
  get faite(): Faite | null {
    return this.attrapee ?? this.deLEntree;
  }
  get etat(): 'repos' | 'attend' | 'enregistre' | 'prete' {
    if (this.faite !== null) return 'prete';
    if (this.attrape) return 'attend';
    return entree.etat === 'attend' || entree.etat === 'enregistre' ? entree.etat : 'repos';
  }

  commencer(): void {
    if (this.etat !== 'repos') return;
    this.souci = null;
    if (this.origine === 'entree') void entree.commencer();
    else void this.attraper(++this.tour);
  }
  /** L'arrête, ou cesse d'attendre. */
  arreter(): void {
    if (this.attrape) this.oublier();
    else entree.arreter();
  }
  private oublier(): void {
    this.tour++;
    this.attrape = false;
    this.souci = null;
  }

  private async attraper(tour: number): Promise<void> {
    const encore = (): boolean => tour === this.tour;
    const { origine } = this;
    const rater = (s: Souci): void => {
      if (!encore()) return;
      this.attrape = false;
      this.souci = s;
    };
    this.attrape = true;
    for (;;) {
      const b = await attraperCeQuiVientDePasser(this.derniers, magasin, typeof origine === 'number' ? origine : undefined); // prettier-ignore
      if (!encore()) return;
      if (b === null) return rater('rate');
      if (!('pourquoi' in b)) {
        this.attrape = false;
        this.attrapee = { sons: deLaBoucle(b), mesures: b.mesures, tempo: b.tempo, origine };
        return;
      }
      if (b.pourquoi !== 'tot') return rater(b.pourquoi);
      // Ces mesures n'ont pas encore toutes passé : on les attend.
      this.souci = 'tot';
      if (!(await quandPasse(dernier + b.manque * PAR_NOIRE + LISIERE, encore))) return rater('arret');
      if (!encore()) return;
      this.souci = null;
    }
  }

  get bouts(): Bouts {
    const f = this.faite;
    return f !== null && this.coupe?.de === f ? this.coupe.bouts : ENTIERE;
  }
  /** Tire un bout du ruban. « juste » : sur un temps, quand elle est comptée. */
  tirer(bout: 'de' | 'a', ou: number, juste = true): void {
    const f = this.faite;
    if (f === null) return;
    const pas = juste && f.mesures > 0 ? 4 * f.mesures : null;
    this.coupe = { de: f, bouts: tirer(f.sons, this.bouts, bout, ou, pas) };
  }

  /** « nom » : celui du fichier, que le dossier rend libre (« Take 2 »). Null : « souci » dit pourquoi. */
  async ranger(nom: string): Promise<SonAMoi | null> {
    const [f, { bouts }, pont] = [this.faite, this, window.atelier.sons];
    if (f === null || pont === undefined) return null;
    const avant = this.rangee;
    if (avant !== null && avant.de === f && avant.bouts === bouts) return avant.x;
    this.souci = null;
    try {
      const wav =
        f.wav !== undefined && estEntiere(bouts)
          ? f.wav
          : enWav(garderDe(f.sons, bouts), tempsGardes(f.mesures, bouts), f.tempo);
      const r = await pont.ranger('sample', nom, wav);
      if (!r.ok) {
        this.souci = r.raison === 'trop_grand' ? 'trop_gros' : 'fichier';
        return null;
      }
      // On l'a retaillée depuis : la version d'avant n'est plus à personne.
      if (avant !== null && avant.de === f) void pont.retirer(avant.x.chemin);
      garderTelle(r.son);
      this.rangee = { x: r.son, de: f, bouts };
      return r.son;
    } catch (e) {
      if (!(e instanceof SampleRefuse)) throw e;
      this.souci = e.raison === 'trop_gros' ? 'trop_gros' : 'vide';
      return null;
    }
  }
  garder(): void {
    this.rangee = null;
    this.vider();
  }
  async jeter(): Promise<void> {
    const r = this.rangee;
    this.garder();
    if (r !== null) await window.atelier.sons?.retirer(r.x.chemin);
  }
  private vider(): void {
    this.oublier();
    this.attrapee = null;
    this.coupe = null;
    if (entree.prise !== null) entree.jeter();
  }
}
export const prise = new Prise();

/** Attend que la lecture ait passé ce pas ; faux : elle s'est arrêtée, ou l'on n'attend plus. */
function quandPasse(pas: number, encore: () => boolean): Promise<boolean> {
  return new Promise((rendre) => {
    const fin = magasin.entendre((m) => {
      if (m.type !== 'position') return;
      if (m.lecture === 1 && encore() && m.pas_morceau < pas) return;
      fin();
      rendre(m.lecture === 1 && encore());
    });
  });
}
