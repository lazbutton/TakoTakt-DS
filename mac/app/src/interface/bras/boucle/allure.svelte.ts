// L'allure d'une boucle : /2 et X2, d'où elle part, et la remettre au tempo du morceau (S712). Sa hauteur ne bouge pas : elle
// s'étire. Une boucle venue d'un fichier se refait chaque fois de ce fichier, dix allers-retours n'y laissent rien ; attrapée, ou
// son fichier parti, elle se refait de ses huit tranches.
//
// Des touchers rapides s'ajoutent : le prochain calcul les prend tous d'un coup, et ne fait qu'un « défaire ».
import { estUneBoucle, mesuresDeLaBoucle, valeurDe, valeurParmi, type Boucle, type Projet } from '../../../modele';
import { reglage } from '../../../gen/registre';
import { atelier } from '../../etat/atelier.svelte';
import { fichiers } from '../fichiers/fichiers.svelte';
import { autrement, boucleRefaite, lireOrigine, recoller } from '../fichiers/loi';
import { volumes } from '../live/volumes.svelte';
import { refaireLesTranches } from './loi';

interface Voulu {
  readonly tranche: number;
  /** 2 : deux fois plus vite ; 0,5 : deux fois moins. */
  readonly fois: number;
  /** De combien partir plus tard, en doubles croches. */
  readonly depart: number;
}

class Allure {
  /** On la refait. */
  occupe = $state(false);
  private voulu: Voulu | null = null;

  /** Rien à changer : elle se remet seulement au tempo. */
  changer(tranche: number, { fois = 1, depart = 0 }: Partial<Omit<Voulu, 'tranche'>> = {}): void {
    const v = this.voulu?.tranche === tranche ? this.voulu : { tranche, fois: 1, depart: 0 };
    this.voulu = { tranche, fois: v.fois * fois, depart: v.depart + depart };
    if (!this.occupe) void this.suivre();
  }
  private async suivre(): Promise<void> {
    this.occupe = true;
    try {
      for (let v = this.voulu; v !== null; v = this.voulu) {
        this.voulu = null;
        await this.refaire(v);
      }
    } catch (e) {
      this.voulu = null;
      fichiers.refuser(e);
    } finally {
      this.occupe = false;
    }
  }
  private async refaire({ tranche, fois, depart }: Voulu): Promise<void> {
    if (!estUneBoucle(atelier.projet, tranche)) return;
    const f = await fichiers.deLaBoucle(tranche);
    const b =
      f === null ? desTranches(atelier.projet, tranche, fois, depart) : f.refaire(autrement(f.lecture, fois, depart));
    if (b === null) return;
    await atelier.enSourdine(tranche, () => {
      const o = refaireLesTranches(atelier.projet, tranche, b);
      if (o !== null) volumes.pendant(() => atelier.faire(o));
    });
    if (atelier.piste === tranche) fichiers.entendreLaBoucle(tranche, b);
  }
}
export const allure = new Allure();

function desTranches(p: Projet, tranche: number, fois: number, depart: number): Boucle | null {
  const futs = p.pistes[tranche]?.futs ?? [];
  const samples = futs.flatMap((x) => (x.echantillon === undefined ? [] : [x.echantillon]));
  const gain = valeurParmi(futs[0]?.reglages ?? {}, reglage('fut_echantillon.gain'));
  const r = recoller(samples, mesuresDeLaBoucle(p, tranche), gain);
  return r === null
    ? null
    : boucleRefaite(r, valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' }), fois, depart);
}
/** D'où part la boucle de ce bras dans son fichier, en doubles croches ; null : on l'a attrapée. */
export function departDe(p: Projet, tranche: number): number | null {
  const o = lireOrigine(p.pistes[tranche]?.son.origine ?? '');
  return o === null ? null : (o.lecture?.depart ?? 0);
}
