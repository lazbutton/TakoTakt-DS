// Ce que ce Mac a envoyé à une DS : quel morceau, et lequel de ses états (sa marque, contrats/DOSSIER.md). C'est à l'app, pas au
// morceau, et rien ne s'en écrit dans le dossier partagé : sur un autre Mac, la colonne DS ne le sait pas.
const CLE = 'bureau.envoyes-ds';
/** Assez pour tous les morceaux d'un dossier ; au-delà, les plus vieux s'oublient. */
const MAX = 400;

export interface Envoye {
  readonly marque: string;
  /** Son nom sur la DS, et où : une carte, une console. */
  readonly fichier: string;
  readonly vers: string;
  readonly quand: number;
}
type Tous = Readonly<Record<string, Envoye>>;
const estUnEnvoi = (v: unknown): v is Envoye => {
  const x = v as Partial<Envoye> | null;
  return typeof x === 'object' && x !== null && typeof x.marque === 'string' && typeof x.fichier === 'string' && typeof x.vers === 'string' && typeof x.quand === 'number'; // prettier-ignore
};
function lus(): Tous {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) ?? '{}') as unknown;
    if (typeof v !== 'object' || v === null) return {};
    return Object.fromEntries(Object.entries(v).filter((x): x is [string, Envoye] => estUnEnvoi(x[1])));
  } catch {
    return {};
  }
}

class Registre {
  private tous = $state.raw<Tous | null>(null);
  de(chemin: string | null): Envoye | null {
    return chemin === null ? null : ((this.tous ?? lus())[chemin] ?? null);
  }
  noter(chemin: string, e: Envoye): void {
    this.poser({ ...(this.tous ?? lus()), [chemin]: e });
  }
  /** Un morceau qui change de nom garde ce qu'on sait de lui. */
  suivre(avant: string, apres: string): void {
    const { [avant]: e, ...reste } = this.tous ?? lus();
    if (e !== undefined && avant !== apres) this.poser({ ...reste, [apres]: e });
  }
  private poser(tous: Tous): void {
    const l = Object.entries(tous).sort(([, a], [, b]) => b.quand - a.quand);
    this.tous = Object.fromEntries(l.slice(0, MAX));
    try {
      localStorage.setItem(CLE, JSON.stringify(this.tous));
    } catch {
      // Un rangement plein : il vaut pour cette fois.
    }
  }
}
export const envoyes = new Registre();
