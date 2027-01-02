// Quand chaque morceau a été ouvert pour la dernière fois. C'est à l'app, pas au morceau : rien ne s'en écrit dans le dossier
// partagé, et sur un autre Mac la fiche dit quand il a été changé.
const CLE = 'bureau.ouvertures';
/** Assez pour tous les morceaux d'un dossier ; au-delà, les plus vieux s'oublient. */
const MAX = 400;
type Toutes = Readonly<Record<string, number>>;

function lues(): Toutes {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) ?? '{}') as unknown;
    if (typeof v !== 'object' || v === null) return {};
    return Object.fromEntries(Object.entries(v).filter((x): x is [string, number] => typeof x[1] === 'number'));
  } catch {
    return {};
  }
}

class Ouvertures {
  private toutes = $state.raw<Toutes>(typeof localStorage === 'undefined' ? {} : lues());
  de(chemin: string | null): number | null {
    return chemin === null ? null : (this.toutes[chemin] ?? null);
  }
  noter(chemin: string, quand = Date.now()): void {
    this.poser({ ...this.toutes, [chemin]: quand });
  }
  /** Un morceau qui change de nom garde ce qu'on sait de lui. */
  suivre(avant: string, apres: string): void {
    const { [avant]: quand, ...reste } = this.toutes;
    if (quand !== undefined && avant !== apres) this.poser({ ...reste, [apres]: quand });
  }
  private poser(toutes: Toutes): void {
    const l = Object.entries(toutes).sort(([, a], [, b]) => b - a);
    this.toutes = Object.fromEntries(l.slice(0, MAX));
    try {
      localStorage.setItem(CLE, JSON.stringify(this.toutes));
    } catch {
      // Un rangement plein : il vaut pour cette fois.
    }
  }
}
export const ouvertures = new Ouvertures();
