// CATCH : les deux dernières mesures entendues deviennent un bras. Le moteur les a déjà (etat/attraper.ts) ; ici, ce qu'on
// en fait, et ce qu'on dit quand il n'y en a pas encore.
//
//   capture.demander()           une piste neuve            capture.demander(tranche)     ce bras-là devient la boucle
//   capture.mot                  « PRESS PLAY », « LISTENING »… ; null : rien à dire
//   capture.refus(tranche?)      pourquoi on ne peut pas, avant même de demander ; null : on peut
//
// LES AUTRES SE TAISENT. La boucle porte tout ce qu'on entendait : jouée par-dessus, elle le doublerait. Ils sont donc
// coupés du même geste, et on les rend un à un, d'un toucher sur leur nom ; un seul « défaire » rend le tout.
//
// SA PLACE. Un motif de deux mesures joue sa première aux mesures paires du morceau. Une boucle qui commence sur une
// impaire y serait à l'envers, une mesure trop tôt ou trop tard : ses deux moitiés s'échangent, et elle retombe où on l'a
// entendue.
//
// TROP TÔT. Le moteur dit combien il manque ; on attend ce temps-là, et on redemande. Un second toucher, l'arrêt, un autre
// morceau : on n'attend plus.
import { tick } from 'svelte';

import {
  attraper,
  auMorceau,
  aUnePiste,
  ErreurOperation,
  poidsDUneBoucle,
  pourquoiPasDeBoucle,
  reglageDeScene,
  trancheDeLaBoucle,
  valeurDe,
  type Boucle,
  type Operation,
  type Projet,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { attraperCeQuiVientDePasser } from '../../etat/attraper';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { futsSeuls } from '../../etat/vues';
import { briques } from '../../etabli/briques.svelte';
import { joueDans } from '../../modes/zones/scenes/gestes';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { ICI } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { volumes } from '../live/volumes.svelte';
import { gardeEnKit } from './loi';

type Mot = keyof typeof T.mots;
const [PAR_MESURE, PAR_NOIRE] = [16, 4];
/** Un mot reste ce temps-là, en ms ; « LISTENING », tant qu'on attend. */
const RESTE = 2400;
/** Si près d'une barre de mesure, en pas, on ne sait pas laquelle le moteur a entendue : on la laisse passer. */
const LISIERE = 1;

/** Le dernier pas qu'on a entendu : à l'arrêt, c'est lui qui dit quelles mesures étaient les dernières. */
let dernier = 0;
magasin.entendre((m) => {
  if (m.type === 'position' && m.lecture === 1) dernier = m.pas_morceau;
});

class Capture {
  private dit = $state<Mot | null>(null);
  private numero = 0;

  get mot(): string | null {
    return this.dit === null ? null : T.mots[this.dit];
  }
  /** On attend que deux mesures soient passées. */
  get ecoute(): boolean {
    return this.dit === 'tot';
  }

  /** Une boucle prendrait la place d'un kit qu'on ne retrouverait pas : ce bras ne la prend pas, elle va dans un autre. */
  prendrait(tranche: number): boolean {
    const p = atelier.projet;
    return trancheDeLaBoucle(p, { tranche }) !== null && gardeEnKit(p, tranche) !== 'kit';
  }
  refus(tranche?: number): Mot | null {
    const tempo = valeurDe(atelier.projet, { tranche: 255, rang: 0, id: 'morceau.tempo' });
    return pourquoiPasDeBoucle(atelier.projet, poidsDUneBoucle(tempo), tranche === undefined ? {} : { tranche });
  }

  demander(tranche?: number): void {
    if (this.ecoute) return this.oublier();
    void this.essayer(++this.numero, tranche);
  }
  /** N'attend plus rien. */
  oublier(): void {
    this.numero++;
    this.dit = null;
  }

  private async essayer(numero: number, tranche?: number): Promise<void> {
    const encore = (): boolean => numero === this.numero && (tranche === undefined || aUnePiste(atelier.projet, tranche)); // prettier-ignore
    const chemin = atelier.fichier?.chemin;
    for (;;) {
      const refus = this.refus(tranche);
      if (refus !== null) return this.dire(refus);
      await this.loinDUneBarre();
      if (!encore()) return;
      const pas = dernier;
      const b = await attraperCeQuiVientDePasser(2);
      if (!encore()) return;
      if (b === null) return this.dire('rate');
      if (!('pourquoi' in b)) {
        this.dit = null;
        if (chemin === atelier.fichier?.chemin) await this.poser(b, Math.floor(pas / PAR_MESURE), tranche);
        return;
      }
      if (b.pourquoi !== 'tot') return this.dire(b.pourquoi);
      this.dit = 'tot';
      if (!(await this.attendre(dernier + b.manque * PAR_NOIRE + LISIERE, encore))) {
        if (encore()) this.dire('arret');
        return;
      }
    }
  }
  private dire(mot: Mot): void {
    const { numero } = this;
    this.dit = mot;
    setTimeout(() => {
      if (numero === this.numero && this.dit === mot) this.dit = null;
    }, RESTE);
  }
  /** Attend que la lecture ait passé ce pas ; faux : elle s'est arrêtée, ou l'on n'attend plus. */
  private attendre(pas: number, encore: () => boolean): Promise<boolean> {
    return new Promise((rendre) => {
      const fin = magasin.entendre((m) => {
        if (m.type !== 'position') return;
        if (m.lecture === 1 && encore() && m.pas_morceau < pas) return;
        fin();
        rendre(m.lecture === 1 && encore());
      });
    });
  }
  private async loinDUneBarre(): Promise<void> {
    if (!atelier.joue) return;
    const { numero } = this;
    const reste = PAR_MESURE - (dernier % PAR_MESURE);
    if (reste < LISIERE) await this.attendre(dernier + reste + LISIERE / 2, () => numero === this.numero);
  }

  private async poser(b: Boucle, mesure: number, tranche?: number): Promise<void> {
    const p = atelier.projet;
    const ou = tranche === undefined ? {} : { tranche };
    const vers = trancheDeLaBoucle(p, ou);
    if (vers === null) return this.dire('pistes');
    const droite = mesure % 2 === 0 ? b : { ...b, tranches: [...b.tranches.slice(4), ...b.tranches.slice(0, 4)] };
    const prise = attraper(p, droite, ou);
    try {
      const operations = [...prise.operations, ...taire(p, tranche), ...laFaireJouer(vers, tranche)];
      // Elle a pu se faire attendre : on tient peut-être un volume, dans MIX.
      volumes.pendant(() => atelier.faire({ ...prise, operations }));
    } catch (x) {
      // Le poids se juge au vrai sample : la prévision était un peu juste.
      if (x instanceof ErreurOperation) return this.dire('poids');
      throw x;
    }
    // Une case lancée à la main la ferait lire ailleurs que là où elle est écrite, ou taire.
    atelier.lancerLaCase(vers, null);
    atelier.choisirPiste(vers);
    bras.fermer();
    await tick();
    briques.passer('bocal', { quoi: T.prise, nom: T.mesures }, 1.6, ICI);
  }
}
export const capture = new Capture();

/** Un bras que la scène taisait se tairait encore, et avec lui tout le morceau. */
function laFaireJouer(vers: number, tranche?: number): readonly Operation[] {
  const { scene } = live.moment;
  const id = reglageDeScene(vers);
  return tranche === undefined || id === null || joueDans(scene, tranche)
    ? []
    : [{ op: 'regler', adresse: auMorceau(id, scene), valeur: 1 }];
}

/** Coupe tous les bras sauf celui-là, et n'en écoute plus aucun seul : c'est la boucle qu'on entend. */
function taire(p: Projet, sauf?: number): readonly Operation[] {
  return p.places.flatMap((tranche): readonly Operation[] => {
    const mener = (
      id: 'tranche.muet' | 'tranche.solo' | 'fut_jeu.solo',
      valeur: number,
      rang = 0,
    ): readonly Operation[] =>
      valeurDe(p, { tranche, rang, id }) === valeur ? [] : [{ op: 'regler', adresse: { tranche, rang, id }, valeur }];
    return [
      ...(tranche === sauf ? [] : [...mener('tranche.muet', 1), ...mener('tranche.solo', 0)]),
      ...(tranche === sauf ? [] : futsSeuls(p, tranche).flatMap((f) => mener('fut_jeu.solo', 0, f))),
    ];
  });
}
