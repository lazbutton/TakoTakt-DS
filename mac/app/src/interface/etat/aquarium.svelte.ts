// L'écran de l'iPad, vu de la fenêtre : l'allumer, et lui dire soixante fois par seconde où en est le morceau et ce qui
// passe (../../aquarium/nouvelle.ts). La même régie que la mini-fenêtre choisit ce qui passe ; ici, rien ne se dessine.
//
// Tant qu'aucun iPad ne regarde, rien ne se calcule, et rien de tout cela n'est même chargé.
import type { Nouvelle } from '../../aquarium/nouvelle';
import type { EtatAquarium, Pont } from '../../pont/api';
import { magasin } from './magasin.svelte';

/** Où l'on se souvient que l'iPad était allumé, dans le localStorage de l'app. */
export const CLE_AQUARIUM = 'aquarium';
const souvenir = (): string | null => (typeof localStorage === 'undefined' ? null : localStorage.getItem(CLE_AQUARIUM));

/** Entre deux nouvelles, en millisecondes : l'iPad fait soixante images par seconde. */
const CADENCE = 16;
/** Quatre chiffres après la virgule : une image n'en voit pas plus, et le fil y gagne la moitié. */
const arrondir = (_: string, v: unknown): unknown =>
  typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v;

type Fenetre = typeof import('../pupitre/regie.svelte') & typeof import('../pupitre/morceau');

export class Aquarium {
  etat = $state.raw<EtatAquarium>({ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 });
  /** Un iPad regarde. */
  readonly regarde = $derived(this.etat.ecrans > 0);
  private pont: Pont['aquarium'] | null = null;
  private arreter: (() => void) | null = null;
  private suivante: () => void = () => undefined;
  private refuser: (ecran: string, raison: string) => void = () => undefined;

  brancher(pont: Pont): () => void {
    this.pont = pont.aquarium;
    const fins = [
      pont.aquarium.suivre((etat) => this.changer(etat)),
      pont.aquarium.entendre((r) => (r.quoi === 'suivante' ? this.suivante() : this.refuser(r.ecran, r.raison))),
    ];
    if (souvenir() === 'oui') void this.ecouter(true);
    return () => {
      for (const f of fins) f();
      this.arreter?.();
      this.pont = null;
    };
  }

  async ecouter(oui: boolean): Promise<void> {
    if (this.pont === null) return;
    if (typeof localStorage !== 'undefined') localStorage.setItem(CLE_AQUARIUM, oui ? 'oui' : 'non');
    this.changer(await this.pont.ecouter(oui));
  }

  private changer(etat: EtatAquarium): void {
    this.etat = etat;
    if (etat.ecrans > 0 && this.arreter === null) this.commencer();
    if (etat.ecrans === 0) this.arreter?.();
  }

  /** Un iPad est là. */
  private commencer(): void {
    let fini = false;
    let fin = (): void => undefined;
    this.arreter = () => {
      fini = true;
      this.arreter = null;
      fin();
    };
    void Promise.all([import('../pupitre/regie.svelte'), import('../pupitre/morceau')]).then(([regie, morceau]) => {
      if (!fini) fin = this.raconter({ ...regie, ...morceau });
    });
  }

  private raconter({ Regie, ...m }: Fenetre): () => void {
    const regie = new Regie();
    const fins = [regie.brancher()];
    const mains: [number, number, number][] = [];
    fins.push(
      magasin.entendre((x) => {
        if (x.type === 'note_jouee' && mains.length < 32) mains.push([x.tranche, x.note, x.velocite]);
      }),
    );
    this.suivante = () => regie.suivante();
    this.refuser = (ecran, raison) => regie.refuser(ecran, raison);
    let neuf = -1;
    let lu: Nouvelle['lu'];
    const dire = (): void => {
      const ms = performance.now();
      const sujet = regie.voir(ms);
      const { ici } = regie;
      if (ici === null || this.pont === null) return;
      const { instant: i, tempo } = ici;
      const tout = neuf !== this.etat.neuf;
      neuf = this.etat.neuf;
      // Le morceau tel que les dessins le lisent est un autre objet dès qu'il change.
      const maintenant = m.lireLe();
      const change = maintenant !== null && (tout || maintenant !== lu);
      lu = maintenant ?? undefined;
      const x: Nouvelle = {
        h: ms / 1000,
        pas: i.pas,
        tempo,
        joue: i.joue,
        niveaux: i.niveaux,
        sujet,
        cotes: regie.aCote(sujet),
        ...(mains.length === 0 ? {} : { mains: mains.splice(0) }),
        ...(change ? { lu: maintenant } : {}),
      };
      this.pont.dire(JSON.stringify(x, arrondir), change);
    };
    const horloge = setInterval(dire, CADENCE);
    return () => {
      clearInterval(horloge);
      for (const f of fins) f();
      this.suivante = () => undefined;
      this.refuser = () => undefined;
    };
  }
}

export const aquarium = new Aquarium();
