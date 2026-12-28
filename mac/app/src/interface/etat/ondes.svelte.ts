// TakoTakt Atelier : l'onde d'une frappe d'un fût, telle que le moteur la rend (S303). Un écran la demande en la
// lisant : « ondes.de(fut, reglages, …) » dans un $derived ou une toile, et ce qui l'a lue se redessine quand elle
// arrive. Rien ici ne refait une loi du son. Le mode d'emploi : LISEZMOI.md, « L'onde d'un fût ».
//
// Ce qui est demandé deux fois n'est calculé qu'une. Une place de l'écran (« place ») n'attend qu'une onde à la fois :
// celle qu'un glissé demande remplace celle qui attendait encore, ici comme dans le moteur.
/* eslint-disable svelte/prefer-svelte-reactivity -- la mémoire n'est pas un état : une lecture l'écrit, et seuls les
   drapeaux redessinent. */
import type { MsgFutOndeLire, Valeur } from '../../gen/protocole';
import { reglageNomme } from '../../gen/registre';
import type { Echantillon, Reglages } from '../../modele';
import type { MessageDuMoteur } from '../../pont/api';
import { atelier } from './atelier.svelte';
import type { Magasin } from './magasin.svelte';
import { magasin } from './magasin.svelte';

const cles = new WeakMap<Echantillon, string>();
let samples = 0;
/** Ce qui distingue ce sample d'un autre : deux samples du même fût, sous les mêmes réglages, n'ont pas la même onde. */
function cleDuSample(e: Echantillon): string {
  let cle = cles.get(e);
  if (cle === undefined) cles.set(e, (cle = `s${++samples}`));
  return cle;
}
/** Le sample que joue un fût : la piste où le moteur le lira, et ce qui le distingue. */
export interface SampleDuFut {
  readonly tranche: number;
  readonly cle: string;
}
/** Celui de ce fût, sur cette piste ou, sans elle, sur la piste choisie ; null : il n'en a pas. */
export type SampleDe = (fut: number, tranche?: number) => SampleDuFut | null;

export const COUCHES = ['tout', 'corps', 'claque', 'bruit'] as const;
export type Couche = (typeof COUCHES)[number];

export interface DemandeOnde {
  /** La vélocité de la frappe, de 1 à 127. */
  force?: number | undefined;
  /** Une couche seule. */
  couche?: Couche | undefined;
  /** Combien de colonnes, 2 048 au plus. */
  colonnes?: number | undefined;
  /** Ce qu'elles couvrent, en ms ; rien : tout le son. */
  ms?: number | undefined;
  /** L'endroit de l'écran, d'un mot (« loupe 3 »). Il ne garde qu'une demande à la fois, et l'onde d'avant s'y lit
   * (« juste » : false) jusqu'à ce que la nouvelle arrive. */
  place?: string | undefined;
  /** La piste de ce fût, s'il joue un sample ; rien : la piste choisie. Le sample se trouve de lui-même (SampleDe). */
  tranche?: number | undefined;
}

export interface Onde {
  /** Celle de ces réglages-ci ; faux : celle d'avant, à la même place, en attendant. */
  readonly juste: boolean;
  readonly colonnes: number;
  /** Deux valeurs par colonne, le plus bas puis le plus haut, de −127 à 127 : la crête du son en vaut 127. */
  readonly points: Int8Array;
  /** Ce que couvrent les colonnes, en ms. */
  readonly couverte: number;
  /** Le temps que met le son à perdre 60 dB, en ms. */
  readonly duree: number;
  /** De 0 à 1 (la pleine échelle), et au-delà. */
  readonly crete: number;
  /** La somme de ses carrés, en secondes de pleine échelle. */
  readonly energie: number;
  /** La note de son corps, en Hz ; 0 : il n'en a pas. */
  readonly hauteur: number;
}

const FORCE = 100;
const COLONNES = 128;
const COLONNES_MAX = 2048;
const AUCUNE_TRANCHE = 255;
/** Celles qu'on garde ; au-delà, celles qu'on n'a pas lues depuis le plus longtemps s'oublient. */
export const GARDEES = 768;
/** Les places prennent les premières clés du protocole ; une demande sans place, une des autres, à tour de rôle. */
const CLES_DES_PLACES = 0x8000;
/** Les drapeaux que lisent les écrans : créés d'avance, car un état né dans un $derived n'y est pas suivi. */
const DRAPEAUX = 256;

class Drapeau {
  n = $state(0);
}

interface Entree {
  cle: string;
  drapeau: Drapeau;
  onde: Onde | null;
  message: MsgFutOndeLire;
  /** Elle est partie au moteur, et rien ne l'a remplacée. */
  partie: boolean;
  /** Les places qui l'attendent ; vide : quelqu'un sans place. */
  places: Set<Place>;
  sansPlace: boolean;
}
interface Place {
  cle: number;
  /** Celle qu'elle demande, et la dernière qu'elle a eue. */
  voulue: Entree | null;
  derniere: Onde | null;
}

/** Ce qui ne change pas l'onde d'une frappe : le jeu du morceau (couper, la boucle), sa note, son groupe, ses envois. */
const SANS_EFFET = new Set(['fut.note', 'fut.groupe', 'fut_couleur.echo', 'fut_couleur.reverbe']);

/** Les réglages d'un fût en valeurs du protocole : ceux qui font son onde, et qui ne sont pas à leur défaut. */
export function valeursDuFut(reglages: Reglages): Valeur[] {
  const valeurs: Valeur[] = [];
  for (const [id, v] of Object.entries(reglages)) {
    const r = reglageNomme(id);
    if (r?.portee !== 'fut' || r.prefixe === 'fut_jeu' || SANS_EFFET.has(id)) continue;
    if (typeof v !== 'number' || !Number.isFinite(v) || v === r.defaut) continue;
    valeurs.push({ rang: 0, id: r.code, valeur: v });
  }
  return valeurs.sort((a, b) => a.id - b.id);
}

export class Ondes {
  /** De la moins récemment lue à la plus récente. */
  private readonly entrees = new Map<string, Entree>();
  private readonly parJeton = new Map<number, Entree>();
  private readonly places = new Map<string, Place>();
  private readonly drapeaux = Array.from({ length: DRAPEAUX }, () => new Drapeau());
  /** Les réglages d'un projet ne changent jamais sur place : ce qu'on en a tiré vaut tant qu'ils vivent. */
  private readonly lus = new WeakMap<Reglages, { valeurs: Valeur[]; texte: string }>();
  private jeton = 0;
  private libre = CLES_DES_PLACES;
  private rang = 0;

  constructor(
    private readonly m: Magasin,
    private readonly sampleDe: SampleDe = () => null,
  ) {
    m.entendre((x) => this.prendre(x));
    m.auChangement(() => this.moteurNeuf());
  }

  /** L'onde de ce fût (0 à 7) avec ces réglages : ceux du projet, verrous et essais posés par-dessus. null tant qu'elle
   * n'est pas arrivée ; avec une « place », celle d'avant en attendant. */
  de(fut: number, reglages: Reglages, d: DemandeOnde = {}): Onde | null {
    const place = d.place === undefined ? null : this.placeDe(d.place);
    const e = this.entreeDe(fut, reglages, d);
    // Ce qui lit se redessinera quand elle arrivera.
    void e.drapeau.n;
    if (place !== null) this.montrer(place, e);
    if (e.onde !== null) return e.onde;
    if (place === null) e.sansPlace = true;
    this.demander(e);
    return place?.derniere ?? null;
  }

  /** Une onde est en route : ce qui n'est pas pressé attend son tour (futs/kits/preparer.ts). */
  get occupees(): boolean {
    for (const e of this.entrees.values()) if (e.partie && e.onde === null) return true;
    return false;
  }

  private placeDe(nom: string): Place {
    let p = this.places.get(nom);
    if (p === undefined) {
      p = { cle: this.places.size % CLES_DES_PLACES, voulue: null, derniere: null };
      this.places.set(nom, p);
    }
    return p;
  }

  private entreeDe(fut: number, reglages: Reglages, d: DemandeOnde): Entree {
    let lu = this.lus.get(reglages);
    if (lu === undefined) {
      const valeurs = valeursDuFut(reglages);
      lu = { valeurs, texte: valeurs.map((v) => `${v.id}:${v.valeur}`).join(' ') };
      this.lus.set(reglages, lu);
    }
    const velocite = Math.min(Math.max(Math.round(d.force ?? FORCE), 1), 127);
    const colonnes = Math.min(Math.max(Math.round(d.colonnes ?? COLONNES), 1), COLONNES_MAX);
    const couche = COUCHES.indexOf(d.couche ?? 'tout');
    const duree = Math.max(d.ms ?? 0, 0);
    // La piste ne compte que si le fût joue un sample.
    const sample = reglages['fut_echantillon.actif'] === 1 ? this.sampleDe(fut, d.tranche) : null;
    const tranche = sample?.tranche ?? AUCUNE_TRANCHE;
    const quoi = `${fut} ${velocite} ${couche} ${colonnes} ${duree} ${tranche} ${sample?.cle ?? ''}`;
    const cle = `${quoi}|${lu.texte}`;
    let e = this.entrees.get(cle);
    if (e === undefined) {
      const drapeau = this.drapeaux[this.rang++ % DRAPEAUX] ?? new Drapeau();
      const message: MsgFutOndeLire = {
        type: 'fut_onde_lire',
        jeton: 0,
        cle: 0,
        fut,
        couche,
        velocite,
        colonnes,
        duree,
        tranche,
        reglages: lu.valeurs,
      };
      e = { cle, drapeau, onde: null, message, partie: false, places: new Set(), sansPlace: false };
    } else this.entrees.delete(cle);
    this.entrees.set(cle, e);
    this.oublierDeTrop();
    return e;
  }

  /** Cette place veut cette onde-là : celle qu'elle attendait n'est plus calculée que si une autre la veut. */
  private montrer(p: Place, e: Entree): void {
    const avant = p.voulue;
    if (avant !== e) {
      p.voulue = e;
      if (avant?.places.delete(p) === true && avant.onde === null && avant.partie && avant.message.cle === p.cle) {
        // Le moteur va la remplacer.
        avant.partie = false;
        if (avant.places.size > 0 || avant.sansPlace) this.demander(avant, p);
      }
      e.places.add(p);
      if (e.onde !== null) p.derniere = { ...e.onde, juste: false };
    }
  }

  /** Part au moteur, si elle n'y est pas. « sauf » : la place dont la clé vient de servir à une autre. */
  private demander(e: Entree, sauf?: Place): void {
    if (e.partie) return;
    const place = [...e.places].find((p) => p !== sauf && p.voulue === e);
    this.parJeton.delete(e.message.jeton);
    this.jeton = (this.jeton + 1) >>> 0;
    e.message = { ...e.message, jeton: this.jeton, cle: place?.cle ?? this.cleLibre() };
    this.parJeton.set(this.jeton, e);
    // Sans moteur, elle repartira vers le prochain (moteurNeuf).
    e.partie = this.m.envoyer(e.message);
  }
  private cleLibre(): number {
    const cle = this.libre;
    this.libre = cle >= 0xffff ? CLES_DES_PLACES : cle + 1;
    return cle;
  }

  private prendre(m: MessageDuMoteur): void {
    if (m.type !== 'fut_onde') return;
    const e = this.parJeton.get(m.jeton);
    this.parJeton.delete(m.jeton);
    if (e === undefined) return;
    const points = new Int8Array(m.colonnes.buffer, m.colonnes.byteOffset, m.colonnes.length);
    e.onde = {
      juste: true,
      colonnes: points.length >> 1,
      points,
      couverte: m.couverte,
      duree: m.duree,
      crete: m.crete,
      energie: m.energie,
      hauteur: m.hauteur,
    };
    e.partie = false;
    e.sansPlace = false;
    for (const p of e.places) if (p.voulue === e) p.derniere = { ...e.onde, juste: false };
    e.drapeau.n++;
  }

  /** Oublie celles que rien ne montre : la mémoire manque (S452). Relues, elles se redemandent. */
  oublier(): void {
    for (const [cle, e] of this.entrees) {
      const vue = [...e.places].some((p) => p.voulue === e);
      if (vue || (e.partie && e.onde === null)) continue;
      this.entrees.delete(cle);
      this.parJeton.delete(e.message.jeton);
    }
  }

  /** Celles qu'on lui avait demandées ne viendront plus : ce qui les lit encore les redemandera. */
  private moteurNeuf(): void {
    this.parJeton.clear();
    for (const e of this.entrees.values()) {
      if (e.onde !== null) continue;
      e.partie = false;
      e.drapeau.n++;
    }
  }

  private oublierDeTrop(): void {
    if (this.entrees.size <= GARDEES) return;
    for (const [cle, e] of this.entrees) {
      this.entrees.delete(cle);
      this.parJeton.delete(e.message.jeton);
      if (this.entrees.size <= GARDEES) return;
    }
  }
}

/** Les ondes de l'app. */
export const ondes = new Ondes(magasin, (fut, tranche = atelier.piste) => {
  const e = atelier.projet.pistes[tranche]?.futs[fut]?.echantillon;
  return e === undefined ? null : { tranche, cle: cleDuSample(e) };
});
