// La loupe (S311) : le fût choisi en grand, sous les huit lignes. Ce qu'elle montre (les pas, chaque coup avec son onde,
// la voie qu'on règle) et ses gestes, sans écran : Piece.svelte lui dit où est la main, un essai aussi.
//
// Un seul geste : tirer vers le haut ou le bas. Balayer règle les frappes qu'on traverse et n'en crée aucune ; un clic
// dans le vide en pose une ; un clic sur une frappe la tient ; tirée jusqu'à rien, elle s'en va. Un geste, une annulation.
import { borner, reglage } from '../../../../../gen/registre';
import { joueTelQuel, PAS_VIDE, valeurParmi, type Pas, type Reglages } from '../../../../../modele';
import { FIN, nouveauGeste, parTouche } from '../../../../composants/gestes';
import { passerEnCouches } from '../../../../ecrans/batterie/fut';
import { FORCES } from '../../../../ecrans/morceau/force';
import { avec, versCela, type Motif } from '../../../../ecrans/pas/motifs';
import { atelier } from '../../../../etat/atelier.svelte';
import { futs } from '../../../../etat/futs.svelte';
import { Garde } from '../../../../etat/garder';
import { lieux, MESURES, PAS_PAR_MESURE } from '../../../../etat/lieux.svelte';
import { modes } from '../../../../etat/modes.svelte';
import { ondes, type Onde } from '../../../../etat/ondes.svelte';
import { FUTS_LOUPE } from '../../../../textes/futs-loupe';
import { jeuMontre } from '../jeu.svelte';
import type { Genre, JeuDUnFut } from '../lignes/cases';
import { ecriture } from '../../grille/ecriture.svelte';
import { sousLaMain } from '../../grille/geometrie';
import { retirerCeux } from '../../grille/gestes';
import { poser } from '../../grille/lois/gestes';
import { ideeDuFut } from '../../grille/lois/idees';
import {
  coupsDuPas,
  entre,
  direLaLongueur,
  etouffeurs,
  hauteursDe,
  LOIS,
  msParPas,
  reglagesDeLaFrappe,
  RIEN,
  tempsDe,
  valeurA,
  yDe,
  type Coup,
  type Ou,
} from './lois';
import { PAS_A_L_ECRAN } from '../../../../etendue';

const DECLIN = 'fut_huit.declin';
/** Les pas d'avant ce qu'on voit : la fin de leur onde y passe encore. */
const AVANT = 8;
/** En pixels : ce qu'il faut bouger avant qu'un clic devienne un trait. */
const SEUIL = 4;
/** Un cran de la molette de la souris, en pixels, et le temps après lequel la tourner encore est un autre geste (ms). */
const [CRAN, REPIT] = [40, 600];
const APERCU = 220;
/** Sous cette place entre la poignée et la frappe d'après, sa longueur ne s'écrit que pendant qu'on la tire. */
const PLACE_DU_MOT = 62;

export interface Colonne {
  readonly c: number;
  readonly k: number;
  readonly pas: Pas;
  /** La frappe telle qu'elle se joue : la sienne, celle qu'ajoute l'énergie ou un fill ; vide : rien ne sonne là. */
  readonly jouee: Pas;
  /** Ce qu'on en entend : écrite, ajoutée par l'énergie, tue par elle, jouée par le fill. */
  readonly genre: Genre;
  /** Elle est écrite : elle se règle. */
  readonly ecrite: boolean;
  /** Une redite de la boucle du fût : la régler règle le pas qu'elle redit. */
  readonly redit: boolean;
  readonly tenu: boolean;
}
export interface CoupVu extends Coup {
  readonly genre: Genre;
  readonly x: number;
  /** Où une autre frappe, ou un fût du même groupe, le reprend. */
  readonly fin: number;
  readonly onde: Onde | null;
}
interface Prise {
  readonly geste: number;
  readonly k: number;
  readonly x: number;
  readonly y: number;
  readonly pose: boolean;
  /** Les pas d'avant, et les frappes choisies qui bougent ensemble (celle-ci seule : balayer). */
  readonly avant: Motif;
  readonly ceux: readonly number[];
  readonly valeur: number;
  c: number;
  /** Où elle était, et ce que valait sa hauteur : de quoi régler ce qu'elle a sauté. */
  dernierX: number;
  derniere: number;
  /** Où en est la main ; avec Maj, elle avance dix fois moins. */
  main: number;
  dernierY: number;
  bouge: boolean;
  /** Tirées jusqu'à rien : elles s'en vont quand la main se lève. */
  readonly rien: Set<number>;
}

/** Sous cette part de sa crête (sur 127), une onde n'est plus qu'un trait. */
const TRAIT = 3;
/** Où l'onde s'éteint à l'œil, de 0 à 1 de ce que couvrent ses colonnes. */
const bouts = new WeakMap<Int8Array, number>();
function boutDe(o: Onde): number {
  let b = bouts.get(o.points);
  if (b === undefined) {
    let i = o.points.length - 1;
    while (i > 0 && Math.abs(o.points[i] ?? 0) < TRAIT) i--;
    b = (Math.floor(i / 2) + 1) / Math.max(o.colonnes, 1);
    bouts.set(o.points, b);
  }
  return b;
}

const frappeNeuve = (force: number, coups: number): Pas => ({
  reglages: { 'frappe.actif': 1, 'frappe.velocite': Math.round(force), 'frappe.roulement': coups },
  verrous: {},
});

/** Ce que joue ce pas. « j » : ce qu'en dit le jeu du kit ; undefined : il se joue tel qu'il est écrit. */
function jouee(p: Pas, j: ReturnType<JeuDUnFut> | undefined, ou: Ou): Pas {
  if (j === undefined) return p;
  if (j === null || j.genre === 'retire') return PAS_VIDE;
  // Ce qu'ajoutent l'énergie et un fill ne porte rien de ce qui est écrit là.
  if (j.genre !== 'ecrit') return LOIS.note.ecrire(frappeNeuve(j.force, j.coups), j.tune ?? 0, ou);
  // L'énergie peut faire rouler une frappe écrite.
  const memes = [
    ['frappe.velocite', j.force],
    ['frappe.roulement', j.coups],
  ] as const;
  const autres = memes.filter(([id, x]) => valeurParmi(p.reglages, reglage(id)) !== x);
  return autres.length === 0 ? p : avec(p, Object.fromEntries(autres));
}

export class Loupe {
  private readonly idees = new Garde<number>('futs.idee', 0, (v): v is number => Number.isInteger(v) && Number(v) >= 0);

  readonly taille = $derived.by(() => modes.taille.futs);
  readonly fut = $derived.by(() => futs.choisi);
  readonly grille = $derived.by(() => ecriture.grille);
  readonly piste = $derived.by(() => atelier.projet.pistes[atelier.piste]);
  /** Les réglages du fût. */
  readonly de = $derived.by((): Reglages => this.piste?.futs[this.fut]?.reglages ?? {});
  readonly ou = $derived.by((): Ou => ({ fut: this.fut, de: this.de }));
  readonly muet = $derived.by(() => ecriture.eteintes[this.fut] === true);

  /** Le premier pas montré, et où tombe chacun : ceux des lignes d'au-dessus. */
  readonly debut = $derived.by(() => ecriture.debut);
  readonly disposition = $derived.by(() => ecriture.disposition);
  /** Ce qu'Energy et un fill changent à ce qui est écrit ; null : rien. */
  private readonly jeu = $derived.by(() => jeuMontre.du(this.fut));
  readonly hauteurs = $derived.by(() => hauteursDe(this.taille.pieces.loupe.hauteur));
  private readonly temps = $derived.by(() => tempsDe(this.grille));
  readonly parPas = $derived.by(() => msParPas(this.temps));
  /** Ce que vaut un pas, en pixels, là où l'onde se dessine : le même partout. */
  private readonly pasPx = $derived.by(() => (this.disposition.xs[1] ?? 1) - (this.disposition.xs[0] ?? 0));

  /** La place d'un instant, en pas depuis le début du morceau. */
  xDe(place: number): number {
    const { xs } = this.disposition;
    const p = place - this.debut;
    const c = Math.min(Math.max(Math.floor(p), 0), xs.length - 1);
    const de = xs[c] ?? 0;
    // Avant le premier pas et après le dernier, rien ne s'ajoute entre les temps.
    const large = p < 0 || c + 1 >= xs.length ? this.pasPx : (xs[c + 1] ?? 0) - de;
    return de + (p - c) * large;
  }

  readonly colonnes = $derived.by((): readonly Colonne[] => {
    const { grille: g, fut, debut, jeu, ou } = this;
    if (g.genre !== 'batterie') return [];
    const { choisis } = ecriture;
    return this.disposition.xs.map((_, c) => {
      const k = debut + c;
      const pas = g.pasA(k, fut);
      const ecrite = g.actif(pas);
      const j = jeu === null ? undefined : jeu(k);
      const genre: Genre = j === undefined ? (ecrite ? 'ecrit' : 'vide') : (j?.genre ?? 'vide');
      return {
        ...{ c, k, pas, ecrite, genre, jouee: jouee(pas, j, ou) },
        redit: g.redit(k, fut),
        tenu: ecrite && choisis.includes(g.rang(k, fut)),
      };
    });
  });

  /** Chaque coup, à sa place, avec l'onde que le moteur en rend. */
  readonly coups = $derived.by((): readonly CoupVu[] => {
    const { grille: g, fut, debut, temps, de, disposition: d, pasPx, parPas, jeu, ou } = this;
    if (g.genre !== 'batterie') return [];
    const coups: (Coup & { genre: Genre })[] = [];
    const taisent: number[] = [];
    const ceux = etouffeurs(this.piste, fut).filter((f) => ecriture.eteintes[f] !== true);
    for (let k = Math.max(debut - AVANT, 0); k < debut + d.xs.length; k++) {
      const j = jeu?.(k);
      const joue = jouee(g.pasA(k, fut), j, ou);
      if (g.actif(joue)) coups.push(...coupsDuPas(temps, k, joue).map((a) => ({ ...a, genre: j?.genre ?? 'ecrit' })));
      for (const f of ceux) {
        const q = jouee(g.pasA(k, f), jeuMontre.du(f)?.(k), ou);
        const premier = g.actif(q) ? coupsDuPas(temps, k, q)[0] : undefined;
        if (premier !== undefined) taisent.push(premier.place);
      }
    }
    coups.sort((a, b) => a.place - b.place);
    // Une colonne par point, et la même étendue pour toutes : deux frappes pareilles n'ont qu'une onde.
    const n = Math.min(Math.ceil(d.largeur / 64) * 64, 2048);
    const ms = Math.round(((n * parPas) / pasPx) * 100) / 100;
    return coups.flatMap((a, i) => {
      const reprise = Math.min(coups[i + 1]?.place ?? Infinity, ...taisent.filter((t) => t > a.place));
      const x = this.xDe(a.place);
      const fin = Math.min(reprise === Infinity ? Infinity : this.xDe(reprise), d.largeur + 2);
      if (fin <= 0) return [];
      // Le fût et sa piste en sont : l'onde d'avant n'attend la nouvelle que si c'est le même.
      const place = `loupe ${g.tranche} ${fut} ${a.k - debut} ${a.rang}`;
      const onde = ondes.de(fut, reglagesDeLaFrappe(a.pas, fut, de), {
        force: a.force,
        colonnes: n,
        ms,
        place,
        tranche: g.tranche,
      });
      return [{ ...a, x, fin, onde }];
    });
  });

  /** La poignée blanche : au bout de l'onde de la première frappe qui suit le déclin du fût. */
  readonly queue = $derived.by(() => {
    const cible = `${DECLIN}${this.fut === 0 ? '' : `@${this.fut}`}`;
    const i = this.coups.findIndex(
      (a) =>
        a.k >= this.debut &&
        a.genre === 'ecrit' &&
        a.onde !== null &&
        !(cible in a.pas.verrous) &&
        LOIS.coups.lire(a.pas, this.ou) === 1,
    );
    const a = this.coups[i];
    if (a === undefined || a.onde === null) return null;
    const ms = boutDe(a.onde) * a.onde.couverte;
    const suivante = Math.min(this.coups[i + 1]?.x ?? Infinity, this.disposition.largeur);
    const large = Math.max(16, suivante - a.x - 10);
    const x = a.x + Math.min(Math.max((ms / this.parPas) * this.pasPx, 14), large);
    return { x, depart: a.x, texte: direLaLongueur(ms, this.parPas), place: suivante - x > PLACE_DU_MOT };
  });

  /** La tête de lecture, en pixels ; null : ailleurs, ou à l'arrêt. */
  readonly tete = $derived.by(() => {
    const p = atelier.ecoute === null ? atelier.magasin.position : null;
    if (p?.lecture !== 1) return null;
    const pas = Math.max(p.pas_morceau, 0) % (MESURES * PAS_PAR_MESURE);
    const k = (pas * this.grille.colonnes) / PAS_PAR_MESURE;
    return k >= this.debut && k < this.debut + this.disposition.xs.length ? this.xDe(k) : null;
  });

  /** La frappe qu'on tient, pour qui ne voit pas l'écran. */
  readonly tenue = $derived.by(() => {
    const t = lieux.pasTenu;
    if (t?.rangee !== this.fut) return null;
    const pas = this.grille.pas[this.fut * PAS_A_L_ECRAN + t.pas] ?? PAS_VIDE;
    if (!this.grille.actif(pas)) return null;
    const loi = LOIS[futs.voie];
    return { k: t.pas, valeur: loi.lire(pas, this.ou), texte: loi.dire(pas, this.ou), min: loi.min, max: loi.max };
  });

  // --- La souris -------------------------------------------------------------------------------------------

  private prise: Prise | null = null;

  prendre(x: number, y: number): void {
    const { grille: g, fut } = this;
    if (g.genre !== 'batterie' || !ecriture.presente) return;
    const c = this.sous(x);
    const k = this.debut + c;
    const rang = g.rang(k, fut);
    const p = g.pas[rang] ?? PAS_VIDE;
    const pose = !g.actif(p);
    const { choisis } = ecriture;
    const geste = nouveauGeste();
    this.prise = {
      ...{ geste, k, x, y, c, pose, avant: g.pas, main: y, dernierX: x, dernierY: y, bouge: false },
      rien: new Set<number>(), // eslint-disable-line svelte/prefer-svelte-reactivity
      derniere: valeurA(futs.voie, y, this.hauteurs, false),
      ceux: !pose && choisis.length > 1 && choisis.includes(rang) ? choisis : [rang],
      valeur: LOIS[futs.voie].lire(p, this.ou),
    };
    if (!pose) return;
    lieux.tenir(null);
    this.changer(poser(g, g.pas, k, fut, FORCES.fort), geste);
    this.entendre(k);
  }
  glisser(x: number, y: number, fin = false): void {
    const p = this.prise;
    if (p === null) return;
    if (!p.bouge && Math.hypot(x - p.x, y - p.y) < SEUIL) return;
    // Partie de côté d'une case vide, la main balaie : ce que l'appui a posé s'en va, rien ne se crée.
    if (!p.bouge && p.pose && Math.abs(x - p.x) > Math.abs(y - p.y)) this.changer(p.avant, p.geste);
    p.bouge = true;
    p.main += (y - p.dernierY) * (fin ? FIN : 1);
    p.dernierY = y;
    const valeur = valeurA(futs.voie, p.main, this.hauteurs, fin);
    const c = this.sous(x);
    if (p.ceux.length > 1) {
      // Ensemble : chacune garde son écart aux autres.
      this.regler(p.avant, p.ceux, (v) => v + valeur - p.valeur, p.geste, p.rien);
    } else {
      // Un trait rapide saute des cases : chacune prend la valeur qu'avait la main en passant à son milieu.
      const { xs, pw } = this.disposition;
      const [de, a] = [Math.min(p.c, c), Math.max(p.c, c)];
      const valeurs = new Map<number, number>(); // eslint-disable-line svelte/prefer-svelte-reactivity
      for (let i = de; i <= a; i++) {
        const t = de === a ? 1 : ((xs[i] ?? 0) + pw / 2 - p.dernierX) / (x - p.dernierX);
        valeurs.set(this.grille.rang(this.debut + i, this.fut), entre(futs.voie, p.derniere, valeur, t, fin));
      }
      this.regler(this.grille.pas, [...valeurs.keys()], (_, rang) => valeurs.get(rang) ?? valeur, p.geste, p.rien);
    }
    p.c = c;
    p.dernierX = x;
    p.derniere = valeur;
  }
  lacher(): void {
    const p = this.prise;
    this.prise = null;
    if (p === null) return;
    if (p.bouge) {
      if (p.rien.size > 0) this.retirer([...p.rien], p.geste);
      else if (futs.voie !== 'force' && this.colonnes[p.c]?.ecrite === true) this.entendre(this.debut + p.c);
      return;
    }
    if (p.pose) return;
    const { grille: g, fut } = this;
    const t = lieux.pasTenu;
    if (t?.rangee === fut && t.pas === g.rang(p.k, fut) % PAS_A_L_ECRAN) lieux.tenir(null);
    else {
      ecriture.tenir(p.k, fut);
      this.entendre(p.k);
    }
  }
  private sous(x: number): number {
    return sousLaMain(this.disposition, 1, x, 0).c;
  }

  private roule = { geste: 0, quand: -Infinity, reste: 0 };
  /** La molette de la souris change les coups de la frappe qui est dessous. */
  rouler(x: number, dy: number, quand: number): boolean {
    const { grille: g, fut } = this;
    const rang = g.rang(this.debut + this.sous(x), fut);
    if (g.genre !== 'batterie' || !g.actif(g.pas[rang] ?? PAS_VIDE)) return false;
    if (quand - this.roule.quand > REPIT) this.roule = { geste: nouveauGeste(), quand, reste: 0 };
    this.roule.quand = quand;
    this.roule.reste -= dy / CRAN;
    const crans = Math.trunc(this.roule.reste);
    this.roule.reste -= crans;
    const { choisis } = ecriture;
    const ceux = choisis.includes(rang) ? choisis : [rang];
    if (crans !== 0) this.regler(g.pas, ceux, (v) => v + crans, this.roule.geste, null, 'coups');
    return true;
  }

  // --- Changer les frappes ---------------------------------------------------------------------------------

  /** Règle ces frappes dans la voie ; ce qui ne joue pas reste vide. « rien » : celles qu'on tire jusqu'à rien. */
  private regler(
    avant: Motif,
    rangs: readonly number[],
    f: (valeur: number, rang: number) => number,
    geste: number,
    rien: Set<number> | null,
    voie = futs.voie,
  ): void {
    const { grille: g } = this;
    const loi = LOIS[voie];
    const ceux = new Set(rangs); // eslint-disable-line svelte/prefer-svelte-reactivity
    const ouDe = (rang: number): Ou => {
      const fut = Math.floor(rang / PAS_A_L_ECRAN);
      return { fut, de: this.piste?.futs[fut]?.reglages ?? {} };
    };
    const faire = (): Motif =>
      avant.map((p, i) => {
        if (!ceux.has(i) || !g.actif(p)) return p;
        const ou = ouDe(i);
        const v = f(loi.lire(p, ou), i);
        if (voie === 'force' && rien !== null) {
          if (v < RIEN) rien.add(i);
          else rien.delete(i);
        }
        return loi.ecrire(p, Math.min(Math.max(v, loi.min), loi.max), ou);
      });
    const apres = faire();
    // Un son de la DS joué tel quel n'a pas de Tune : il passe en couches, dans la même annulation.
    if (voie === 'note' && apres.some((p, i) => p !== avant[i])) this.enCouches(geste);
    this.changer(apres, geste);
  }
  private changer(apres: Motif, geste: number): void {
    const o = versCela(atelier.piste, this.grille.pas, apres);
    if (o !== null) atelier.faire(o, geste);
  }
  private retirer(rangs: readonly number[], geste: number): void {
    const t = lieux.pasTenu;
    if (t !== null && rangs.includes(t.rangee * PAS_A_L_ECRAN + t.pas)) lieux.tenir(null);
    this.changer(retirerCeux(this.grille.pas, rangs), geste);
  }
  private enCouches(geste: number): void {
    if (!joueTelQuel(this.de)) return;
    atelier.faire(passerEnCouches(atelier.piste, this.fut, this.de), geste);
    atelier.annoncer(FUTS_LOUPE.enCouches);
  }

  // --- La poignée ------------------------------------------------------------------------------------------

  private tire: { geste: number; de: number; depart: number; large: number } | null = null;
  tiree = $state(false);
  get declin(): number {
    return valeurParmi(this.de, reglage(DECLIN));
  }
  private reglerLeDeclin(valeur: number, geste: number): void {
    this.enCouches(geste);
    atelier.regler({ tranche: atelier.piste, rang: this.fut, id: DECLIN }, valeur, geste);
  }
  prendreLaQueue(x: number): void {
    const q = this.queue;
    if (q === null) return;
    this.tire = { geste: nouveauGeste(), de: this.declin, depart: q.depart, large: Math.max(10, x - q.depart) };
    this.tiree = true;
  }
  tirerLaQueue(x: number): void {
    const t = this.tire;
    if (t === null) return;
    const v = borner(reglage(DECLIN), (t.de * Math.max(5, x - t.depart)) / t.large);
    this.reglerLeDeclin(Math.round(v * 100) / 100, t.geste);
  }
  lacherLaQueue(): void {
    if (this.tire === null) return;
    this.tire = null;
    this.tiree = false;
    this.entendre(null);
  }
  toucheDeLaQueue(key: string, fin: boolean): boolean {
    const v = parTouche(reglage(DECLIN), this.declin, key, fin);
    if (v === null) return false;
    this.reglerLeDeclin(v, nouveauGeste());
    return true;
  }

  // --- Le clavier ------------------------------------------------------------------------------------------

  private gesteTenu = 0;
  /** Une touche du Mac sur la loupe ; vrai si elle y fait quelque chose. */
  touche(key: string, { fin = false, repetee = false } = {}): boolean {
    const { grille: g, fut } = this;
    const sens = { ArrowLeft: -1, ArrowRight: 1 }[key];
    const monte = { ArrowUp: 1, ArrowDown: -1 }[key];
    const t = this.tenue;
    if (sens !== undefined) return this.voisine(sens);
    if (key === 'Escape') {
      if (t === null) return false;
      lieux.tenir(null);
      return true;
    }
    if (monte === undefined && key !== 'Delete' && key !== 'Backspace') return false;
    // Rien n'est tenu : la première flèche tient la première frappe qu'on voit.
    if (t === null) return monte !== undefined && this.voisine(1);
    if (!repetee || this.gesteTenu === 0) this.gesteTenu = nouveauGeste();
    const { choisis } = ecriture;
    if (monte === undefined) this.retirer(choisis, this.gesteTenu);
    else {
      const de = (monte * LOIS[futs.voie].cran) / (fin ? LOIS[futs.voie].cran : 1);
      this.regler(g.pas, choisis, (v) => v + de, this.gesteTenu, null);
      this.entendre(g.rang(t.k, fut) % PAS_A_L_ECRAN);
    }
    return true;
  }
  /** La frappe d'à côté dans la boucle du fût ; d'abord, la première de ce qu'on voit. */
  private voisine(sens: number): boolean {
    const { grille: g, fut } = this;
    const long = g.longueurDe(fut);
    const t = lieux.pasTenu?.rangee === fut ? lieux.pasTenu.pas : null;
    let k = t ?? (this.debut % long) - sens;
    for (let i = 0; i < long; i++) {
      k = (((k + sens) % long) + long) % long;
      if (!g.actif(g.pasA(k, fut))) continue;
      ecriture.tenir(k, fut);
      this.entendre(k);
      return true;
    }
    return false;
  }

  // --- Les trois boutons -----------------------------------------------------------------------------------

  readonly vide = $derived.by(() => {
    const p = this.piste?.futs[this.fut]?.frappes ?? [];
    return p.every((x) => !this.grille.actif(x));
  });
  vider(): void {
    const { fut } = this;
    const siens = Array.from({ length: PAS_A_L_ECRAN }, (_, i) => fut * PAS_A_L_ECRAN + i);
    this.retirer(siens, nouveauGeste());
  }
  /** Une autre ligne pour ce fût, et lui seul. */
  proposer(): void {
    const { grille: g, fut } = this;
    if (g.genre !== 'batterie' || !ecriture.presente) return;
    lieux.tenir(null);
    let n = this.idees.v;
    let o = ideeDuFut(g, fut, n);
    // Celle qu'il joue déjà n'en serait pas une autre.
    for (let i = 0; o === null && i < 8; i++) o = ideeDuFut(g, fut, ++n);
    if (o !== null) atelier.faire(o, nouveauGeste());
    this.idees.v = n + 1;
  }

  // --- Entendre --------------------------------------------------------------------------------------------

  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Fait entendre cette frappe à l'arrêt, à sa force ; en lecture, la boucle la joue à son tour. */
  private entendre(k: number | null): void {
    if (atelier.joue) return;
    const { grille: g, fut } = this;
    const p = k === null ? PAS_VIDE : g.pasA(k, fut);
    const force = g.actif(p) ? LOIS.force.lire(p, this.ou) : FORCES.fort;
    clearTimeout(this.minuterie);
    atelier.jeu.lever(fut);
    // Ce qu'on essaie n'est pas joué pour de bon : ● ne le garde pas.
    if (atelier.magasin.pret) atelier.prises.ecarter(g.tranche, fut);
    atelier.jeu.frapper(g.tranche, fut, force);
    this.minuterie = setTimeout(() => atelier.jeu.lever(fut), APERCU);
  }

  /** On s'en va la main dessus : rien ne reste tenu. */
  quitter(): void {
    this.lacher();
    this.tire = null;
    this.tiree = false;
  }
  /** La hauteur de la barre d'une frappe dans la voie. */
  yDe(p: Pas): number {
    return yDe(futs.voie, LOIS[futs.voie].lire(p, this.ou), this.hauteurs);
  }
}

export const loupe = new Loupe();
