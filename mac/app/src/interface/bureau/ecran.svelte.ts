// L'écran du Mac : ce qui se redessine, quand, et ce qui se touche. Une seule toile, découpée en zones (page.ts) : la barre,
// la colonne des bras, celles du lieu, de son panneau et de ce qu'on joue. Chacune se dessine dans un effet de Svelte : ce
// qu'elle lit en dessinant la salit quand cela change, et à l'image suivante, pas avant, les zones sales se refont. C'est
// la façon de l'iPhone (../bras/ecran.svelte.ts), avec des rectangles au lieu de bandes, et des zones que chaque lieu choisit.
//
// D'une page à l'autre, l'image d'avant s'efface en 150 ms : elle est copiée une fois sur une seconde toile, posée devant,
// que le compositeur fait disparaître. Rien ne se redessine pour elle.
//
// La boucle d'image est celle de l'établi (../etabli/battement.svelte.ts) : rien ne joue, rien n'a changé, rien ne tourne.
/* eslint-disable svelte/prefer-svelte-reactivity -- les zones posées ne se lisent pas de Svelte : l'image les tient. */
import { flushSync, untrack } from 'svelte';

import { ErreurOperation } from '../../modele';
import { nouveauGeste } from '../composants/gestes';
import { atelier } from '../etat/atelier.svelte';
import { battement, type Dessinable } from '../etabli/battement.svelte';
import { briques } from '../etabli/briques.svelte';
import { finesse } from '../etabli/toile';
import { barre } from './barre';
import { ICI } from './dessin';
import { colonne } from './colonne';
import { bureau } from './etat.svelte';
import type { Actes, Contexte, Lieu, Panneau, Zone } from './page';
import { mettreEnPlace, type Boite, type Place } from './place';
import { curseurDe, sousLePoint, Souris, type Cible, type Point } from './souris';
import { ToileDuMac, type Air } from './toile';
import { bandeNommee, feuilleNommee, lieuNomme, panneauNomme } from './trouver.svelte';
import { forme } from './traits';

/** Le fondu d'une page à l'autre, en millisecondes. */
export const FONDU = 150;
const SANS_AIR: Air = [0, 0, 0, 0];
/** Le gris du filet qui dit qu'une cible se touche. */
const SURVOL = 2.6;

type Suit = 'rien' | 'pas' | 'image';
const VIDE: Lieu = { besoins: () => ({ bras: true, droite: false, bas: 0 }), zones: () => [] };

/** Une zone posée : son effet, ses cibles, ce qu'elle suit. */
class Posee {
  sale = true;
  suit: Suit = 'rien';
  cibles: readonly Cible[] = [];
  /** Combien de fois elle s'est dessinée, et ce que cela a coûté (ms) : les essais le lisent. */
  fois = 0;
  cout = 0;
  private tour = $state(0);
  private ouverte = false;
  private readonly fin: () => void;

  constructor(
    public z: Zone,
    dessiner: (p: Posee) => void,
    salir: () => void,
  ) {
    this.fin = $effect.root(() => {
      $effect(() => {
        void this.tour;
        if (!this.ouverte) {
          this.sale = true;
          salir();
          return;
        }
        this.ouverte = false;
        const de = performance.now();
        dessiner(this);
        this.cout += performance.now() - de;
        this.fois++;
      });
    });
  }
  /** Se dessinera au prochain flushSync. */
  ouvrir(): void {
    this.sale = false;
    this.suit = 'rien';
    this.ouverte = true;
    this.tour++;
  }
  oter(): void {
    this.fin();
  }
}

export class Ecran {
  /** La taille de la page, en points : Fenetre.svelte la donne. */
  mesure = $state.raw<{ readonly l: number; readonly h: number }>({ l: 0, h: 0 });
  /** Les vides de la barre, en points : on y prend la fenêtre pour la déplacer. */
  prises = $state.raw<readonly Boite[]>([]);

  /** Ce qu'on voit au milieu : une feuille, ou le lieu. */
  readonly lieu = $derived.by((): Lieu => {
    const f = bureau.feuille;
    return (f === null ? null : feuilleNommee(f)) ?? lieuNomme(bureau.lieu) ?? VIDE;
  });
  // Par son texte : une place recalculée à l'identique ne salit rien.
  private readonly ecrite = $derived(
    JSON.stringify(mettreEnPlace(Math.max(this.mesure.l, 1), Math.max(this.mesure.h, 1), this.lieu.besoins())),
  );
  readonly place = $derived(JSON.parse(this.ecrite) as Place);
  private readonly nomDroite = $derived(this.lieu.droite?.() ?? null);
  private readonly nomBas = $derived(this.lieu.bas?.() ?? null);
  readonly droite = $derived(this.nomDroite === null ? null : panneauNomme(this.nomDroite));
  readonly bas = $derived(this.nomBas === null ? null : bandeNommee(this.nomBas));
  // Chacune à part : ce que l'une lit pour se ranger ne refait pas les autres.
  private readonly auDessus = $derived([{ nom: 'barre', ...this.place.barre, dessiner: barre }] as const);
  private readonly aGauche = $derived(this.place.bras === null ? [] : colonne(this.place.bras));
  private readonly auMilieu = $derived(this.lieu.zones(this.place.milieu, this.place));
  private readonly aDroite = $derived(this.dans(this.droite, this.place.droite));
  private readonly enBas = $derived(this.dans(this.bas, this.place.bas));
  /** Toutes les zones de l'écran, dans l'ordre. */
  readonly zones = $derived<readonly Zone[]>([
    ...this.auDessus,
    ...this.aGauche,
    ...this.auMilieu,
    ...this.aDroite,
    ...this.enBas,
  ]);
  /** Ce qu'on montre : un autre nom, et l'on y passe en fondu. */
  readonly page = $derived(
    [bureau.lieu, bureau.feuille ?? '', this.lieu.page?.() ?? '', this.nomDroite ?? ''].join('|'),
  );

  readonly souris: Souris;
  /** Les images dessinées, et ce qu'elles ont coûté de calcul en tout (ms). */
  images = 0;
  cout = 0;
  /** Combien de fondus ont eu lieu. */
  fondus = 0;

  private toile: ToileDuMac | null = null;
  private voile: HTMLCanvasElement | null = null;
  private posees = new Map<string, Posee>();
  private rangees = '';
  private vue = '';
  private dernierPas = -1;
  private dites: readonly string[] = [];
  private toutes: readonly Cible[] | null = null;
  /** Où est la souris, en unités ; null : hors de la fenêtre. */
  private ici: Point | null = null;
  private dessus: { readonly nom: string; readonly zone: string } | null = null;

  constructor() {
    this.souris = new Souris({
      trouver: (x, y) => sousLePoint(this.cibles, x, y),
      nouveauGeste,
      echelle: () => untrack(() => this.place.s),
      bouge: () => battement.reveiller(),
      faire: (geste) => {
        try {
          return geste();
        } catch (x) {
          // Ce qu'elle réglait n'est plus là : un « défaire » l'a ôté. Rien à faire, rien à dire.
          if (x instanceof ErreurOperation) return null;
          throw x;
        }
      },
    });
  }
  private dans(p: Panneau | null, b: Boite | null): readonly Zone[] {
    return p === null || b === null ? [] : p.zones(b, this.place);
  }

  /** Tout ce qui se touche en ce moment, en unités ; la dernière est dessus. */
  get cibles(): readonly Cible[] {
    return (this.toutes ??= [...this.posees.values()].flatMap((p) => p.cibles));
  }
  /** Combien de fois chaque zone s'est dessinée, et ce qu'elle a coûté en tout (ms). */
  get releve(): Readonly<Record<string, readonly [number, number]>> {
    return Object.fromEntries([...this.posees].map(([nom, p]) => [nom, [p.fois, p.cout] as const]));
  }
  enUnites(x: number, y: number): [number, number] {
    const { s } = untrack(() => this.place);
    return [x / s, y / s];
  }

  // --- Ce qui est sous la souris ---------------------------------------------------------------------------------

  /** La souris est là (en unités) ; null : elle est sortie. */
  survoler(p: Point | null): void {
    this.ici = p;
    this.eclairer();
  }
  /** La forme que prend la souris. */
  get curseur(): string {
    return this.ici === null ? 'default' : curseurDe(sousLePoint(this.cibles, this.ici.x, this.ici.y));
  }
  private eclairer(): void {
    // Pendant qu'on tient quelque chose, rien d'autre ne s'éclaire.
    const p = this.souris.tient === null ? this.ici : null;
    const q = p === null ? null : sousLePoint(this.cibles, p.x, p.y);
    const zone = q === null ? undefined : [...this.posees].find(([, z]) => z.cibles.includes(q))?.[0];
    const la = q === null || q.nue === true || zone === undefined ? null : { nom: q.nom, zone };
    if (la?.nom === this.dessus?.nom && la?.zone === this.dessus?.zone) return;
    for (const nom of [this.dessus?.zone, la?.zone]) {
      const z = nom === undefined ? undefined : this.posees.get(nom);
      if (z !== undefined) z.sale = true;
    }
    this.dessus = la;
    this.salir();
  }

  // --- Des fichiers du Finder ------------------------------------------------------------------------------------

  private visee: Cible | null = null;
  /** Ils sont là (en unités) ; null : partis. Rend vrai si quelqu'un les prendrait. */
  viser(p: Point | null, combien: number): boolean {
    const q = p === null ? null : sousLePoint(this.cibles, p.x, p.y);
    const la = q?.deposer === undefined ? null : q;
    if (this.visee !== null && this.visee.nom !== la?.nom) this.visee.viser?.(null, 0);
    this.visee = la;
    if (la === null || p === null) return false;
    la.viser?.(la.vers?.(p.x, p.y) ?? p, combien);
    return true;
  }
  deposer(p: Point, fichiers: readonly File[]): void {
    const q = sousLePoint(this.cibles, p.x, p.y);
    this.viser(null, 0);
    if (fichiers.length > 0) q?.deposer?.(fichiers, q.vers?.(p.x, p.y) ?? p);
  }

  // --- Poser, ôter -------------------------------------------------------------------------------------------------

  /** Dessine sur ce canvas, jusqu'à ce qu'on appelle ce qu'il rend. « voile » : celui du fondu, posé devant. */
  brancher(canvas: HTMLCanvasElement, voile: HTMLCanvasElement): () => void {
    this.toile = new ToileDuMac(canvas);
    this.voile = voile;
    this.rangees = '';
    this.vue = '';
    const fins = [
      battement.brancher(),
      $effect.root(() => {
        $effect(() => {
          void [this.zones, this.page];
          this.salir();
        });
      }),
      $effect.root(() => {
        $effect(() => {
          const { lieu } = this;
          return untrack(() => lieu.arriver?.());
        });
      }),
      battement.inscrire(this.dessinable),
      // La pieuvre de la colonne montre ce que l'app annonce, là où il y a une colonne.
      briques.poser({ id: ICI, ou: 'etabli', tenue: () => this.souris.tient === 'elle' || !this.posees.has('elle') }),
    ];
    return () => {
      this.souris.toutLacher();
      fins.forEach((f) => f());
      for (const p of this.posees.values()) p.oter();
      this.posees = new Map();
      this.toutes = null;
      this.ici = null;
      this.dessus = null;
      this.toile = null;
      this.voile = null;
    };
  }
  private readonly salir = (): void => {
    this.dessinable.sale = true;
    battement.reveiller();
  };

  // --- Une image ---------------------------------------------------------------------------------------------------

  private readonly dessinable: Dessinable = {
    sale: true,
    vivante: () => briques.sur(ICI) !== null,
    dessiner: () => this.image(),
  };

  /** Ce qu'un clic vient de changer se dessine tout de suite, sans attendre la prochaine image. */
  montrer(): void {
    if (battement.direct === null) return;
    flushSync();
    if (!this.dessinable.sale) return;
    this.dessinable.sale = false;
    this.image();
  }

  private image(): void {
    const T = this.toile;
    const { l, h } = untrack(() => this.mesure);
    if (T === null || l <= 0 || h <= 0) return;
    const de = performance.now();
    const d = finesse();
    const place = untrack(() => this.place);
    const page = untrack(() => this.page);
    const zones = untrack(() => this.zones);
    const rangees = `${l} ${h} ${d} ${JSON.stringify(zones.map((z) => [z.nom, z.x, z.y, z.l, z.h, z.air]))}`;
    const memeTaille = T.canvas.width === Math.round(l * d) && T.canvas.height === Math.round(h * d);
    if (this.vue !== '' && this.vue !== page && memeTaille) this.fondre(T.canvas);
    this.vue = page;
    const perdue = T.regler(l, h, { x: 0, y: 0, s: place.s }, d);
    this.ranger(zones);
    if (perdue || rangees !== this.rangees) {
      // Tout a changé de place : l'écran repart de rien.
      T.noircir();
      for (const p of this.posees.values()) p.sale = true;
      this.rangees = rangees;
    }
    const pas = Math.floor(battement.direct?.pas ?? 0);
    const auPas = pas !== this.dernierPas;
    this.dernierPas = pas;
    for (const p of this.posees.values()) if (p.sale || p.suit === 'image' || (p.suit === 'pas' && auPas)) p.ouvrir();
    T.cadres = 0;
    flushSync();
    // Une cible a pu venir sous la souris, ou s'en aller.
    this.eclairer();
    this.lesPrises();
    this.images++;
    this.cout += performance.now() - de;
  }
  /** Les zones que veut l'écran, et rien d'autre. */
  private ranger(zones: readonly Zone[]): void {
    const voulues = new Map(zones.map((z) => [z.nom, z]));
    for (const [nom, p] of this.posees)
      if (!voulues.has(nom)) {
        p.oter();
        this.posees.delete(nom);
        this.toutes = null;
      }
    const posees = new Map<string, Posee>();
    for (const z of voulues.values()) {
      let p = this.posees.get(z.nom);
      if (p === undefined) p = new Posee(z, (x) => this.dessiner(x), this.salir);
      else if (p.z.dessiner !== z.dessiner) p.sale = true;
      p.z = z;
      posees.set(z.nom, p);
    }
    this.posees = posees;
  }

  private dessiner(p: Posee): void {
    const T = this.toile;
    if (T === null) return;
    const { z } = p;
    const cibles: Cible[] = [];
    const { place } = this;
    const { traverser } = this.lieu;
    T.zone(z, z.air ?? SANS_AIR, () =>
      this.essayer(z.nom, () => {
        if (traverser !== undefined) {
          T.compterDe(0, 0);
          traverser.call(this.lieu, this.contexte(p, T, [], place, 0, 0), place);
        }
        T.compterDe(z.x, z.y);
        z.dessiner(this.contexte(p, T, cibles, place, z.x, z.y), z.l, z.h);
        const q = this.dessus?.zone === z.nom ? cibles.findLast((c) => c.nom === this.dessus?.nom) : undefined;
        if (q === undefined) return;
        T.compterDe(0, 0);
        forme(T, q.x + 1, q.y + 1, q.l - 2, q.h - 2, SURVOL, { r: 5 });
      }),
    );
    p.cibles = cibles;
    this.toutes = null;
  }

  private contexte(p: Posee, E: ToileDuMac, cibles: Cible[], place: Place, ox: number, oy: number): Contexte {
    const suivre = (s: Suit): void => {
      if (p.suit !== 'image') p.suit = s;
    };
    const pas = (): number => battement.direct?.pas ?? 0;
    const moi: Contexte = {
      E,
      place,
      cible: (x, y, l, h, { vers, ...actes }: Actes & { vers?: (x: number, y: number) => Point }) =>
        void cibles.push({
          ...actes,
          x: x + ox,
          y: y + oy,
          l,
          h,
          vers: (u, v) => (vers === undefined ? { x: u - ox, y: v - oy } : vers(u - ox, v - oy)),
        }),
      dans: (x, y, faire) => {
        E.compterDe(ox + x, oy + y);
        try {
          faire(this.contexte(p, E, cibles, place, ox + x, oy + y));
        } finally {
          E.compterDe(ox, oy);
        }
      },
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
    return moi;
  }

  /** Une zone qui échoue garde ce qu'elle a pu tracer et le dit une fois ; les autres, et le son, continuent. */
  private essayer(nom: string, faire: () => void): void {
    try {
      faire();
    } catch (x) {
      if (this.dites.includes(nom)) return;
      console.error(`bureau, ${nom} :`, x);
      this.dites = [...this.dites, nom];
    }
  }

  /** L'image d'avant, posée devant, et qui s'en va. */
  private fondre(canvas: HTMLCanvasElement): void {
    const v = this.voile;
    const c = v?.getContext('2d', { alpha: false });
    if (v === null || c === null || c === undefined) return;
    if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (v.width !== canvas.width || v.height !== canvas.height) {
      v.width = canvas.width;
      v.height = canvas.height;
    }
    c.drawImage(canvas, 0, 0);
    for (const a of v.getAnimations()) a.cancel();
    v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FONDU, easing: 'ease-out' });
    this.fondus++;
  }

  /** Entre deux cibles de la barre, la fenêtre se prend. */
  private lesPrises(): void {
    const { s, L, barre: b } = untrack(() => this.place);
    const l = [...(this.posees.get('barre')?.cibles ?? [])].sort((p, q) => p.x - q.x);
    const vides: Boite[] = [];
    let x = 0;
    for (const q of [...l, { x: L, l: 0 }]) {
      if (q.x - x > 4) vides.push({ x: x * s, y: 0, l: (q.x - x) * s, h: b.h * s });
      x = Math.max(x, q.x + q.l);
    }
    if (JSON.stringify(vides) !== JSON.stringify(untrack(() => this.prises))) this.prises = vides;
  }
}

export const ecran = new Ecran();
