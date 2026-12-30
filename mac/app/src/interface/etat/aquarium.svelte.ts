// L'écran de l'iPad, vu de la fenêtre : l'allumer, et lui dire soixante fois par seconde où en est le morceau et ce qui
// passe (../../aquarium/nouvelle.ts). La même régie que la mini-fenêtre choisit ce qui passe ; ici, rien ne se dessine.
//
// Tant qu'aucun iPad ne regarde, et que la page des réglages n'en montre pas l'image, rien ne se calcule, et rien de tout cela
// n'est même chargé.
import { D_OFFICE, lireDisposition, placesDe, type Disposition, type EcranDe } from '../../aquarium/disposition';
import type { Nouvelle } from '../../aquarium/nouvelle';
import type { EtatAquarium, Pont } from '../../pont/api';
import { magasin } from './magasin.svelte';
import { modes } from './modes.svelte';

/** Où l'on se souvient que l'iPad était allumé, dans le localStorage de l'app. */
export const CLE_AQUARIUM = 'aquarium';
const garde = (cle: string): string | null => (typeof localStorage === 'undefined' ? null : localStorage.getItem(cle));
/** Et ce qu'il montre, un écran par mode. À l'app, pas au morceau : on a le même iPad d'un morceau à l'autre. */
export const CLE_ECRANS = 'aquarium.ecrans';
function ecransGardes(): Record<EcranDe, Disposition> {
  let v: unknown = null;
  try {
    v = JSON.parse(garde(CLE_ECRANS) ?? 'null');
  } catch {
    // Illisible : ceux d'office.
  }
  const lu = (typeof v === 'object' && v !== null ? v : {}) as Partial<Record<EcranDe, unknown>>;
  return { compo: lireDisposition(lu.compo, D_OFFICE.compo), live: lireDisposition(lu.live, D_OFFICE.live) };
}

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
  /** Ce que montre l'iPad en Compo, et en Live. */
  ecrans = $state.raw(ecransGardes());
  /** L'image de l'iPad dans les réglages : quel écran, et à qui le dire. */
  private image: { readonly de: () => EcranDe; readonly dire: (x: Nouvelle, ms: number) => void } | null = null;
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
    if (garde(CLE_AQUARIUM) === 'oui') void this.ecouter(true);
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
    this.suivre();
  }
  /** Quelqu'un regarde, ou plus personne. */
  private suivre(): void {
    const oui = this.etat.ecrans > 0 || this.image !== null;
    if (oui && this.arreter === null) this.commencer();
    if (!oui) this.arreter?.();
  }

  /** Change un écran de l'iPad ; il le montre aussitôt, et l'app s'en souvient. */
  disposer(de: EcranDe, d: Disposition): void {
    this.ecrans = { ...this.ecrans, [de]: d };
    if (typeof localStorage !== 'undefined') localStorage.setItem(CLE_ECRANS, JSON.stringify(this.ecrans));
  }
  /** Montre dans la page ce que montrerait l'iPad ; rend de quoi arrêter. */
  apercevoir(de: () => EcranDe, dire: (x: Nouvelle, ms: number) => void): () => void {
    const image = { de, dire };
    this.image = image;
    this.suivre();
    return () => {
      if (this.image !== image) return;
      this.image = null;
      this.suivre();
    };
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
    let luDit = '';
    let motif: Nouvelle['motif'];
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
      // Un réglage qu'on tourne le refait sans rien y changer de ce qui se dessine : il ne repart que si son texte change.
      let change = false;
      if (maintenant !== null && (tout || maintenant !== lu)) {
        const texte = JSON.stringify(maintenant, arrondir);
        change = tout || texte !== luDit;
        luDit = texte;
      }
      lu = maintenant ?? undefined;
      const montrer = (de: EcranDe): Pick<Nouvelle, 'forme' | 'cases'> => {
        const { forme, cases } = this.ecrans[de];
        return { forme, cases: cases.slice(0, placesDe(forme).length).map((c) => regie.contenu(c)) };
      };
      const { ecrans } = this.etat;
      const x: Nouvelle = {
        h: ms / 1000,
        pas: i.pas,
        tempo,
        joue: i.joue,
        niveaux: i.niveaux,
        sujet,
        ...montrer(modes.mode),
        ...(mains.length === 0 ? {} : { mains: mains.splice(0) }),
        ...(change && maintenant !== null ? { lu: maintenant } : {}),
      };
      // Le motif se lit en montrant les cases : ce qu'elles en ont fait.
      const phrase = m.leMotif();
      const autre = tout || phrase !== motif;
      motif = phrase;
      if (ecrans > 0) this.pont.dire(JSON.stringify(autre ? { ...x, motif: phrase } : x, arrondir), change || autre);
      this.image?.dire({ ...x, ...montrer(this.image.de()) }, ms);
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
