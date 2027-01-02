// CATCH : les dernières mesures entendues deviennent un bras : une, deux, quatre ou huit ; de tout, ou d'un seul bras. Le moteur les a déjà (etat/attraper.ts) ; ici, ce qu'on
// en fait, et ce qu'on dit quand il n'y en a pas encore.
//
//   capture.demander()           une piste neuve            capture.demander(tranche)     ce bras-là devient la boucle
//   capture.mot                  « PRESS PLAY », « LISTENING »… ; null : rien à dire
//   capture.refus(tranche?)      pourquoi on ne peut pas, avant même de demander ; null : on peut
//   capture.mesures, allonger    combien, et passer à la durée d'à côté
//   capture.de, changer          d'où : ce bras-là, ou undefined, tout ; et passer au bras d'à côté
//
// LES AUTRES SE TAISENT. La boucle porte tout ce qu'on entendait : jouée par-dessus, elle le doublerait. Ils sont donc
// coupés du même geste, et on les rend un à un, d'un toucher sur leur nom ; un seul « défaire » rend le tout. Attrapée d'un
// seul bras, elle ne remplace que lui : lui seul se tait, et elle envoie à l'écho et à la réverbe ce qu'il y envoyait.
//
// SA PLACE. Un motif de deux mesures joue sa première aux mesures paires du morceau ; un de huit, toutes les huit. Une boucle
// qui commence ailleurs y serait décalée : ses tranches tournent, et elle retombe où on l'a entendue (aSaPlace). Le moteur dit
// de quelle mesure elle vient.
//
// TROP TÔT. Le moteur dit combien il manque ; on attend ce temps-là, et on redemande. Un second toucher, l'arrêt, un autre
// morceau : on n'attend plus.
import { tick } from 'svelte';

import {
  IMPULSIONS,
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
  type Echantillon,
  type Operation,
  type Projet,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import type { IdReglage } from '../../../gen/registre';
import { attraperCeQuiVientDePasser, type MesuresAAttraper } from '../../etat/attraper';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { serrerLeFut } from '../../etat/serre.svelte';
import { ouSuite, ouSuiteA } from '../../etat/suite.svelte';
import { futsSeuls } from '../../etat/vues';
import { briques } from '../../etabli/briques.svelte';
import { joueDans } from '../../modes/zones/scenes/gestes';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { ICI } from '../ecran.svelte';
import { bras } from '../etat.svelte';
import { volumes } from '../live/volumes.svelte';
import { aSaPlace, gardeEnKit } from './loi';

type Mot = keyof typeof T.mots;
export const DUREES: readonly MesuresAAttraper[] = [1, 2, 4, 8];
const PAR_NOIRE = 4;
/** Un mot reste ce temps-là, en ms ; « LISTENING », tant qu'on attend. */
const RESTE = 2400;
/** Un pas de plus que ce que dit le moteur : la position qu'on lit est celle qu'on entend, un peu derrière lui. */
const LISIERE = 1;

/** Le dernier pas qu'on a entendu. */
let dernier = 0;
magasin.entendre((m) => {
  if (m.type === 'position' && m.lecture === 1) dernier = m.pas_morceau;
});

class Capture {
  private dit = $state<Mot | null>(null);
  private numero = 0;
  private combien = $state<MesuresAAttraper>(2);
  private bras = $state<number | null>(null);

  get mesures(): MesuresAAttraper {
    return this.combien;
  }
  /** La durée d'à côté ; au bout, sans « tourner », on y reste. */
  allonger(sens: number, tourner = false): void {
    this.combien = voisin(DUREES, this.combien, sens, tourner);
  }
  /** Le seul bras qu'on prendra ; undefined : tout ce qui joue. Un bras qu'on a ôté n'en est plus un. */
  get de(): number | undefined {
    return this.bras !== null && aUnePiste(atelier.projet, this.bras) ? this.bras : undefined;
  }
  changer(sens: number, tourner = false): void {
    this.bras = voisin([null, ...atelier.projet.places], this.de ?? null, sens, tourner);
  }

  get mot(): string | null {
    return this.dit === null ? null : T.mots[this.dit];
  }
  /** On attend qu'assez de mesures soient passées. */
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
    return pourquoiPasDeBoucle(
      atelier.projet,
      poidsDUneBoucle(tempo, this.mesures),
      tranche === undefined ? {} : { tranche },
    );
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
    // Ce qu'on a demandé, même si l'on y touche pendant qu'elle se fait attendre.
    const { mesures, de } = this;
    for (;;) {
      const refus = this.refus(tranche);
      if (refus !== null) return this.dire(refus);
      const b = await attraperCeQuiVientDePasser(mesures, magasin, de);
      if (!encore()) return;
      if (b === null) return this.dire('rate');
      if (!('pourquoi' in b)) {
        this.dit = null;
        if (chemin === atelier.fichier?.chemin) await this.poser(b, tranche, de);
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
  private async poser(b: Boucle, tranche?: number, de?: number): Promise<void> {
    // En jouant, elle se lira dans la section qu'on entend ; à l'arrêt, dans celle où on l'a attrapée.
    const section = atelier.joue ? ouSuite() : ouSuiteA(b.mesure * 16);
    const longs = await serres(aSaPlace(b, section.motifs / IMPULSIONS.mesure));
    const p = atelier.projet;
    const ou = tranche === undefined ? {} : { tranche };
    const vers = trancheDeLaBoucle(p, ou);
    if (vers === null) return this.dire('pistes');
    if (de !== undefined && !aUnePiste(p, de)) return this.dire('rate');
    const prise = attraper(p, longs.boucle, ou);
    try {
      const operations = [
        ...prise.operations.map(longs.ranger),
        ...(de === undefined ? taire(p, tranche) : prendreSaPlace(p, de, vers, tranche)),
        ...laFaireJouer(vers, tranche),
      ];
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
    briques.passer('bocal', { quoi: T.prise, nom: T.mesures(b.mesures) }, 1.6, ICI);
  }
}
export const capture = new Capture();

function voisin<T>(l: readonly T[], la: T, sens: number, tourner: boolean): T {
  const i = l.indexOf(la) + sens;
  return l[tourner ? (i + l.length) % l.length : Math.min(Math.max(i, 0), l.length - 1)] ?? la;
}
/** Huit mesures lentes ont des tranches longues : elles se rangent avant d'entrer au morceau (etat/serre.svelte.ts). */
async function serres(boucle: Boucle): Promise<{ boucle: Boucle; ranger: (o: Operation) => Operation }> {
  const { frequence, canaux } = boucle;
  const rangees: { readonly de: string; readonly e: Echantillon }[] = [];
  for (const octets of boucle.tranches) {
    const e = await serrerLeFut({ nom: '', frequence, canaux, octets });
    if (e.serre !== undefined) rangees.push({ de: octets, e });
  }
  return {
    boucle,
    ranger: (o) => {
      if (o.op !== 'poser_fut' || !o.echantillon) return o;
      const { octets } = o.echantillon;
      const e = rangees.find((r) => r.de === octets)?.e;
      return e === undefined ? o : { ...o, echantillon: { ...e, nom: o.echantillon.nom } };
    },
  };
}
/** La boucle d'un seul bras, à sa place à lui : il se tait, elle prend ses envois, et reste seule à s'entendre s'il l'était. */
function prendreSaPlace(p: Projet, de: number, vers: number, tranche?: number): readonly Operation[] {
  const mener = (t: number, id: IdReglage, valeur: number): Operation => ({ op: 'regler', adresse: { tranche: t, rang: 0, id }, valeur }); // prettier-ignore
  const sien = (id: IdReglage): number => valeurDe(p, { tranche: de, rang: 0, id });
  const envois = (['tranche.envoi_echo', 'tranche.envoi_reverbe'] as const)
    .filter((id) => sien(id) !== 0)
    .map((id) => mener(vers, id, sien(id)));
  const seul = sien('tranche.solo') === 1;
  return [
    ...envois,
    ...(seul ? [mener(vers, 'tranche.solo', 1)] : []),
    ...(de === tranche ? [] : [mener(de, 'tranche.muet', 1), ...(seul ? [mener(de, 'tranche.solo', 0)] : [])]),
  ];
}

/** Un bras que la scène taisait se tairait encore, et avec lui tout le morceau. */
export function laFaireJouer(vers: number, tranche?: number): readonly Operation[] {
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
