// L'écran : ce qui se redessine, quand, et ce qui se touche. Tout tient sur une toile, mais rien ne la refait en entier :
// elle est coupée en bandes, d'un bord à l'autre (le haut, le dessin, la charnière, les bras, la page, ce qu'on joue,
// les onglets), et chacune ne se refait que si ce qu'elle a lu a changé.
//
// Comment une bande le sait : elle se dessine dans un effet de Svelte. Ce qu'elle lit en dessinant la salit quand cela
// change ; à l'image suivante, et pas avant, les bandes sales se refont. Dix changements entre deux images ne font qu'un
// dessin. Ce qui n'est pas un état de Svelte (où en est la lecture, les niveaux) se demande au contexte, qui note à
// quel rythme la bande le suit : à chaque pas, ou à chaque image.
//
// La boucle d'image est celle de l'établi (etabli/battement.svelte.ts) : rien ne joue, rien n'a changé, rien ne tourne.
import { flushSync, untrack } from 'svelte';

import { ErreurOperation } from '../../modele';
import { atelier } from '../etat/atelier.svelte';
import { nouveauGeste } from '../composants/gestes';
import { battement, type Dessinable } from '../etabli/battement.svelte';
import { vibration } from '../etabli/bande/vibration.svelte';
import { briques } from '../etabli/briques.svelte';
import { finesse } from '../etabli/toile';
import { dessiner as poserLeDessin, type Sujet } from '../pupitre/dessin';
import type { Ecran as DessinEnPropre } from '../pupitre/ecrans/tous.js';
import { secondes } from '../pupitre/morceau';
import { etabli } from '../etat/etabli.svelte';
import { dessinerLaBande } from './bande.svelte';
import { charniere, haut, onglets, rail } from './cadre';
import { Doigts, sousLePoint, type Actes, type Cible } from './doigts';
import { bras } from './etat.svelte';
import { imprime } from './imprime/imprime.svelte';
import type { Contexte, Page } from './page';
import { mettreEnPage, type Ecran as Mesure, type Place, type Rang } from './place';
import { sousLeDoigt } from './sousledoigt.svelte';
import { Toile } from './toile';
import { feuilleDe, pageDeLOnglet } from './trouver.svelte';

/** Le nom de l'écran du haut pour ce qui s'annonce (etabli/briques.svelte.ts) : c'est là que passe la pieuvre. */
export const ICI = 'bras';
/** Une annonce reste au moins ce temps-là avant qu'un doigt puisse l'ôter, en secondes. */
const ANNONCE_AU_MOINS = 0.4;

/** Un dessin dépasse un peu de sa dalle : le nom d'un bras du bout, quand elle en tient sept ou huit. En unités. */
const BORD = 4;

type Suit = 'rien' | 'pas' | 'image';

class Bande {
  sale = true;
  suit: Suit = 'rien';
  cibles: readonly Cible[] = [];
  /** Combien de fois elle s'est dessinée : les essais le comptent. */
  fois = 0;
  private tour = $state(0);
  private ouverte = false;

  constructor(
    readonly nom: string,
    private readonly dessiner: () => void,
    private readonly salir: () => void,
  ) {}
  /** À appeler dans un effet racine. */
  brancher(): void {
    $effect(() => {
      void this.tour;
      if (!this.ouverte) {
        this.sale = true;
        this.salir();
        return;
      }
      this.ouverte = false;
      this.dessiner();
      this.fois++;
    });
  }
  /** Se dessinera au prochain flushSync. */
  ouvrir(): void {
    this.sale = false;
    this.suit = 'rien';
    this.ouverte = true;
    this.tour++;
  }
}

const VIDE: Mesure = { l: 0, h: 0, haut: 0, bas: 0 };

export class Ecran {
  /** La taille de la page et ses marges sûres, en points : Toile.svelte la donne. */
  mesure = $state.raw<Mesure>(VIDE);

  /** Ce qu'on voit : une feuille, ou la page de l'onglet. */
  readonly page = $derived.by((): Page | null => {
    // Le moteur parti pour de bon se dit par-dessus tout (etabli/vie.svelte.ts).
    if (etabli.choix === 'panne') return feuilleDe('panne');
    const f = bras.feuille;
    return (f === null ? null : feuilleDe(f)) ?? pageDeLOnglet(bras.onglet);
  });
  // Par son texte : une place recalculée à l'identique ne salit rien.
  private readonly ecrite = $derived.by((): string => {
    const besoins = this.page?.besoins() ?? { page: 190, bande: 0, rail: true };
    return JSON.stringify(mettreEnPage(this.mesure, besoins));
  });
  readonly place = $derived(JSON.parse(this.ecrite) as Place);

  readonly doigts: Doigts;
  /** Les images dessinées, et ce qu'elles ont coûté de calcul en tout (ms) : les essais les lisent. */
  images = 0;
  cout = 0;

  private toile: Toile | null = null;
  private posee = '';
  private dernierPas = -1;
  private dites: readonly string[] = [];
  private readonly bandes: readonly Bande[];

  constructor() {
    const bande = (nom: string, ou: (p: Place) => Rang, faire: (X: Contexte, y: number, h: number) => void): Bande => {
      const b: Bande = new Bande(
        nom,
        () => {
          const { y, h } = ou(this.place);
          const cibles: Cible[] = [];
          const T = this.toile;
          if (T !== null && h > 0)
            T.bande(y, h, () => this.essayer(nom, () => faire(this.contexte(b, T, cibles), y, h)));
          b.cibles = cibles;
        },
        () => this.salir(),
      );
      return b;
    };
    this.bandes = [
      bande('haut', (p) => p.haut, haut),
      // De la fin de la ligne du haut au début de la charnière : l'air autour du dessin est à lui.
      bande('dessin', (p) => ({ y: p.haut.h, h: p.charniere.y - p.haut.h }), (X) => this.leDessin(X)), // prettier-ignore
      bande('charnière', (p) => p.charniere, charniere),
      bande('bras', (p) => p.rail, rail),
      bande('page', (p) => ({ y: p.page.y, h: p.bande.y - p.page.y }), (X, y) => this.page?.dessiner(X, y, this.place.page.h)), // prettier-ignore
      bande(
        'ce qu’on joue',
        (p) => ({ y: p.bande.y, h: p.onglets.y - p.bande.y }),
        (X, y) => {
          if (this.place.bande.h > 0) dessinerLaBande(X, y, this.place.bande.h);
        },
      ),
      bande('onglets', (p) => p.onglets, onglets),
    ];
    this.doigts = new Doigts({
      trouver: (x, y) => sousLePoint(this.cibles, x, y),
      nouveauGeste,
      echelle: () => untrack(() => this.place.s),
      sentir: () => vibration.coup(),
      leve: () => sousLeDoigt.lever(),
      bouge: () => battement.reveiller(),
      faire: (geste) => {
        try {
          return geste();
        } catch (x) {
          // Ce qu'il réglait n'est plus là : un autre doigt l'a ôté, ou un « défaire ». Rien à faire, rien à dire.
          if (x instanceof ErreurOperation) return null;
          throw x;
        }
      },
    });
  }

  /** Tout ce qui se touche en ce moment, en unités ; la dernière est dessus. */
  get cibles(): readonly Cible[] {
    return this.bandes.flatMap((b) => b.cibles);
  }
  /** Combien de cadres la dernière image a tracés : un au plus, sur un écran refait en entier. */
  get cadres(): number {
    return this.toile?.cadres ?? 0;
  }
  /** Combien de fois chaque bande s'est dessinée. */
  get fois(): Readonly<Record<string, number>> {
    return Object.fromEntries(this.bandes.map((b) => [b.nom, b.fois]));
  }

  /** D'un point de la page à un point de l'écran, en unités. */
  enUnites(x: number, y: number): [number, number] {
    const p = untrack(() => this.place);
    return [x / p.s - p.x0, y / p.s - p.y0];
  }

  /** Dessine sur ce canvas, jusqu'à ce qu'on appelle ce qu'il rend. */
  brancher(canvas: HTMLCanvasElement): () => void {
    const toile = new Toile(canvas);
    this.toile = toile;
    this.posee = '';
    const fins = [
      battement.brancher(),
      $effect.root(() => {
        for (const b of this.bandes) b.brancher();
      }),
      battement.inscrire(this.dessinable),
      // C'est sur le dessin du haut que passe ce que l'app annonce. Un doigt posé dessus le garde.
      briques.poser({ id: ICI, ou: 'etabli', tenue: () => this.doigts.tenues.includes('dessin') }),
    ];
    return () => {
      this.doigts.toutLever();
      fins.forEach((f) => f());
      this.toile = null;
    };
  }
  private salir(): void {
    this.dessinable.sale = true;
    battement.reveiller();
  }

  // --- Une image ---------------------------------------------------------------------------------------------

  private readonly dessinable: Dessinable = {
    sale: true,
    vivante: () => briques.sur(ICI) !== null,
    lacher: () => {
      const c = this.toile?.canvas;
      if (c !== undefined) c.width = c.height = 0;
      this.posee = '';
    },
    dessiner: () => this.image(),
  };

  private image(): void {
    const T = this.toile;
    const { l, h } = untrack(() => this.mesure);
    if (T === null || l <= 0 || h <= 0) return;
    const de = performance.now();
    const d = finesse();
    const place = untrack(() => this.place);
    const posee = `${untrack(() => this.ecrite)} ${l} ${h} ${d}`;
    const { x0, y0, s } = place;
    const perdue = T.regler(l, h, { x: x0, y: y0, s }, d);
    if (perdue || posee !== this.posee) {
      // Tout a changé de place : l'écran repart de rien.
      T.noircir();
      for (const b of this.bandes) b.sale = true;
      this.posee = posee;
    }
    const pas = Math.floor(battement.direct?.pas ?? 0);
    const auPas = pas !== this.dernierPas;
    this.dernierPas = pas;
    for (const b of this.bandes)
      // Le dessin du haut se refait à chaque image : tant que rien ne bouge, il n'y en a pas.
      if (b.sale || b.suit === 'image' || (b.suit === 'pas' && auPas) || b.nom === 'dessin') b.ouvrir();
    T.cadres = 0;
    flushSync();
    this.images++;
    this.cout += performance.now() - de;
  }

  private contexte(b: Bande, E: Toile, cibles: Cible[]): Contexte {
    const suivre = (s: Suit): void => {
      if (b.suit !== 'image') b.suit = s;
    };
    const pas = (): number => battement.direct?.pas ?? 0;
    return {
      E,
      cible: (x, y, l, h, actes) => void cibles.push({ ...actes, x, y, l, h }),
      get joue() {
        return atelier.joue;
      },
      get pas() {
        suivre('image');
        return pas();
      },
      get pasEntier() {
        suivre('pas');
        return Math.floor(pas());
      },
      niveau: (tranche) => {
        suivre('image');
        return battement.direct?.niveaux[tranche] ?? 0;
      },
    };
  }

  /** Une bande qui échoue reste noire et le dit une fois ; les autres, et le son, continuent. */
  private essayer(nom: string, faire: () => void): void {
    try {
      faire();
    } catch (x) {
      if (this.dites.includes(nom)) return;
      console.error(`bras, ${nom} :`, x);
      this.dites = [...this.dites, nom];
    }
  }

  // --- Le dessin du haut ---------------------------------------------------------------------------------------

  private leDessin(X: Contexte): void {
    const { x, y, z, h } = this.place.dessin;
    const boite = [x, y, 128 * z, h] as const;
    const s = this.sujet();
    if (s !== null) {
      const T = X.E.vueDeDessin({ z, x, y, coupe: [x - BORD, y, 128 * z + 2 * BORD, h] });
      if (s.sien === undefined) poserLeDessin(T, s, 0);
      else s.sien.dessiner(T, s.etat, s.t);
      T.finir();
    }
    const actes = this.surLeDessin();
    if (actes === null) return;
    // Suivi de point en point : dans les points de la dalle. Glissé : en unités, comme tout réglage.
    const vers = (u: number, v: number): { x: number; y: number } =>
      actes.suivre === undefined ? { x: u, y: v } : { x: (u - x) / z, y: (v - y) / z };
    X.cible(...boite, { ...actes, nom: 'dessin', vers } as Actes);
  }
  private sujet(): (Sujet & { readonly sien?: DessinEnPropre }) | null {
    // Lu avant tout le reste : ce qui commence à passer salit la bande.
    void briques.passage;
    const d = battement.direct;
    if (d === null) return null;
    const passe = briques.sur(ICI);
    if (passe !== null)
      return {
        cle: passe.ecran,
        ecran: passe.ecran,
        nature: 'annonce',
        t: battement.n - passe.debut,
        v: 1,
        tranche: atelier.piste,
        etat: { v: [0, 0, 0, 0], ...passe.etat, actif: -1 },
      };
    const page = this.page?.dessin() ?? null;
    if (page === null) return null;
    const p = atelier.essai ?? atelier.projet;
    const { v, ...reste } = page.etat(p, d);
    const noms = page.noms?.(p);
    const dits = page.dits?.(p);
    return {
      cle: page.cle,
      ecran: page.ecran,
      nature: 'geste',
      t: secondes(page.pas?.(p, d) ?? d.pas),
      v: battement.allure,
      tranche: page.tranche,
      etat: { ...reste, v, actif: page.molette },
      ...(page.sien === undefined ? {} : { sien: page.sien }),
      ...(noms === undefined ? {} : { noms }),
      ...(dits === undefined ? {} : { dits }),
    };
  }
  private surLeDessin(): Actes | null {
    const passe = briques.sur(ICI);
    if (passe === null) return this.page?.surLeDessin?.() ?? null;
    if (battement.n - passe.debut < ANNONCE_AU_MOINS) return null;
    return { nom: 'dessin', faire: imprime.toucher(passe) ?? (() => void (briques.passage = null)) };
  }
}

export const ecran = new Ecran();
