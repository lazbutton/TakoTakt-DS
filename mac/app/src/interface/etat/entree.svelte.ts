// TakoTakt Atelier : l'entrée son, et la prise qu'on en fait. Un micro, une carte, une machine branchée. Aucun écran ici :
// ceux de l'iPhone et du Mac lisent `entree` et l'appellent. Le mode d'emploi : LISEZMOI.md, « Enregistrer une entrée ».
//
//     await entree.ouvrir()          la permission, puis le micro ; `niveau` bouge
//     entree.mesures = 4; entree.depart = 'bar'
//     await entree.commencer()       attend → enregistre → prete
//     entree.prise                   à tailler, à écouter, à poser sur un bras (prise.wav se lit comme un fichier)
//     await entree.garder('Bass')    la range dans Samples, et rend le son
//     entree.jeter(); entree.fermer()
//
// L'entrée est au moteur (moteur/src/materiel/entree.h) : il la cale sur le morceau. Ce qui s'en choisit reste à l'app, et
// survit à un moteur qui tombe ; la prise qu'il faisait, non.
import type { EntreeSon, MsgEntreeOuverte } from '../../gen/protocole';
import { PriseRassemblee, type PriseDEntree } from '../../modele/prise';
import type { Pont, Resultat, SonAMoi, SorteDeSonAMoi } from '../../pont/api';
import { magasin, type Magasin } from './magasin.svelte';

export type { PriseDEntree };

/** Quand la prise commence : sous le doigt, au premier son, à la barre de mesure qui vient. */
export const DEPARTS = ['now', 'sound', 'bar'] as const;
export type Depart = (typeof DEPARTS)[number];
/** 0 : libre, jusqu'à arreter(). */
export const MESURES_DE_PRISE = [0, 1, 2, 4, 8] as const;
export type MesuresDePrise = (typeof MESURES_DE_PRISE)[number];
/** Une prise ne dure jamais plus, en secondes. */
export const PRISE_MAX_S = 60;

/**
 *   « repos »      rien ne se prend. L'entrée écoute ou non : voir `ouverte`.
 *   « attend »     la prise attend le premier son, ou la barre (`reste`).
 *   « enregistre » elle se fait (`secondes`, `duree`), ou finit d'arriver.
 *   « prete »      elle est dans `prise`. Une entrée qui s'en va en route la laisse là, avec ce qu'elle avait.
 *   « refusee »    l'entrée ne s'ouvre pas : `pourquoi`.
 */
export type EtatDEntree = 'repos' | 'attend' | 'enregistre' | 'prete' | 'refusee';
/** Le système refuse le micro ; l'entrée choisie n'est pas là ; débranchée en route ; elle ne s'ouvre pas ; le moteur n'est
 * pas là. */
export type PourquoiPas = 'permission' | 'absente' | 'partie' | 'materiel' | 'moteur';
const POURQUOI = [null, 'permission', 'absente', 'partie', 'materiel'] as const satisfies (PourquoiPas | null)[];

const CLE = 'atelier.entree';
const rangement = typeof localStorage === 'undefined' ? null : localStorage;

export class EntreeDuSon {
  /** Le système laisse l'app écouter ; null : on ne le lui a pas encore demandé. */
  permise = $state.raw<boolean | null>(null);
  /** Les entrées qu'on peut choisir. Vide tant que lire() ou ouvrir() ne les a pas demandées. */
  choix = $state.raw<readonly EntreeSon[]>([]);
  /** L'id de celle qu'on a choisie ; vide : celle du système. */
  choisie = $state(rangement?.getItem(CLE) ?? '');
  /** Celle qui écoute : son nom, ses canaux, son retard ; null : fermée. */
  ouverte = $state.raw<MsgEntreeOuverte | null>(null);
  /** La crête de ce qui entre, de 0 à 1, trente fois par seconde ; 1 : ça sature. */
  niveau = $state(0);

  mesures = $state<MesuresDePrise>(4);
  depart = $state<Depart>('bar');
  /** Ce qui fait un premier son, en dB. */
  seuil = $state(-36);

  etat = $state<EtatDEntree>('repos');
  pourquoi = $state<PourquoiPas | null>(null);
  /** Les noires d'ici la barre qu'elle attend ; null : elle n'en attend pas, ou le morceau ne joue pas. */
  reste = $state.raw<number | null>(null);
  /** Ce qui est enregistré, et ce que la prise durera (0 : libre), en secondes. */
  secondes = $state(0);
  duree = $state(0);
  prise = $state.raw<PriseDEntree | null>(null);

  private jeton = 0;
  private arrive: PriseRassemblee | null = null;
  /** On la veut ouverte : un moteur neuf la rouvrira, et l'app qui revient devant aussi. */
  private voulue = false;
  /** Les fermetures demandées dont la réponse n'est pas encore là : elle n'est pas celle d'une ouverture d'après. */
  private seFerme = 0;
  private attendent: ((ouverte: boolean) => void)[] = [];

  constructor(
    private readonly m: Magasin = magasin,
    private readonly pont: () => Pick<Pont, 'micro' | 'sons' | 'vie'> = () => window.atelier,
  ) {}

  /** Écoute ce que le moteur en dit ; rend de quoi arrêter. Une fois par app : celle qui monte l'interface le fait. */
  brancher(): () => void {
    const fins = [
      this.m.entendre((x) => {
        switch (x.type) {
          case 'entrees':
            this.choix = x.liste;
            break;
          case 'entree_ouverte':
            this.ouvertures(x);
            break;
          case 'entree_niveau':
            this.niveau = Math.max(x.gauche, x.droite);
            break;
          case 'entree_suite':
            if (x.jeton !== this.jeton) break;
            if (x.etat === 0) this.etat = 'attend';
            else if (x.etat === 3) this.etat = 'repos';
            else this.etat = 'enregistre';
            this.reste = x.etat === 0 && this.depart === 'bar' && x.reste >= 0 ? x.reste : null;
            this.secondes = x.secondes;
            this.duree = x.duree;
            break;
          case 'entree_prise':
          case 'entree_prise_son': {
            const p = this.arrive?.prendre(x) ?? null;
            if (p === null) break;
            this.arrive = null;
            this.prise = p;
            this.etat = 'prete';
            break;
          }
          default:
            break;
        }
      }),
      this.m.auChangement(() => this.moteurNeuf()),
    ];
    // Un téléphone : derrière, le moteur s'endort et le micro se ferme. (La galerie n'a pas de pont du tout.)
    const { vie } = (this.pont() as Pick<Pont, 'vie'> | undefined) ?? {};
    if (vie !== undefined)
      fins.push(
        vie.suivre((moment) => {
          if (moment === 'devant' && this.voulue && this.ouverte === null) void this.demander();
        }),
      );
    return () => {
      for (const f of fins) f();
    };
  }

  /** La liste des entrées, sans en ouvrir aucune : aucune permission n'est demandée. */
  lire(): void {
    this.m.envoyer({ type: 'entrees_lire' });
  }

  /** Celle qu'on prendra désormais ; ouverte, l'autre la remplace aussitôt. */
  async choisir(id: string): Promise<boolean> {
    this.choisie = id;
    rangement?.setItem(CLE, id);
    return this.ouverte === null ? true : this.demander();
  }

  /** Se met à écouter. La première fois, le système demande s'il le veut bien. Rend faux si elle ne s'ouvre pas. */
  async ouvrir(): Promise<boolean> {
    if (this.ouverte !== null) return true;
    const { micro } = this.pont();
    if (micro !== undefined) {
      let p = await micro.permission();
      if (p === 'a_demander') p = await micro.demander();
      this.permise = p === 'accordee';
      if (!this.permise) return this.refuser('permission');
    }
    return this.demander();
  }

  /** N'écoute plus. Une prise en route s'arrête là, et reste. */
  fermer(): void {
    this.voulue = false;
    this.niveau = 0;
    this.ouverte = null;
    if (this.etat === 'refusee') this.etat = 'repos';
    this.pourquoi = null;
    if (this.m.envoyer({ type: 'entree_fermer' })) this.seFerme++;
    this.m.presser();
  }

  /** Une prise neuve, comme le disent `mesures` et `depart` ; celle d'avant est perdue. Ouvre l'entrée s'il le faut. */
  async commencer(): Promise<boolean> {
    if (!(await this.ouvrir())) return false;
    this.jeter();
    this.jeton = (this.jeton + 1) % 0x1_0000_0000;
    this.arrive = new PriseRassemblee(this.jeton);
    const { jeton, mesures, seuil } = this;
    this.etat = this.depart === 'now' ? 'enregistre' : 'attend';
    if (!this.m.envoyer({ type: 'entree_prendre', jeton, depart: DEPARTS.indexOf(this.depart), mesures, seuil }))
      return this.refuser('moteur');
    // Sous le doigt : elle n'attend pas le lot qui vient.
    this.m.presser();
    return true;
  }

  /** La prise s'arrête, et reste ; elle attendait encore : il n'y en a pas. */
  arreter(): void {
    if (this.etat !== 'attend' && this.etat !== 'enregistre') return;
    this.m.envoyer({ type: 'entree_arreter', jeton: this.jeton });
    this.m.presser();
  }

  /** La range parmi les sons à soi, sous ce nom ou un nom libre, et rend le son. Elle reste dans `prise`. */
  async garder(nom: string, sorte: SorteDeSonAMoi = 'sample'): Promise<Resultat<{ son: SonAMoi }>> {
    const { sons } = this.pont();
    if (this.prise === null || sons === undefined) return { ok: false, raison: 'refuse', detail: 'nothing to keep' };
    return sons.ranger(sorte, nom, this.prise.wav);
  }

  /** Plus de prise : ni celle qui est là, ni celle qui se fait. */
  jeter(): void {
    if (this.arrive !== null) this.m.envoyer({ type: 'entree_oublier', jeton: this.jeton });
    this.arrive = null;
    this.prise = null;
    this.reste = null;
    this.secondes = this.duree = 0;
    if (this.etat !== 'refusee') this.etat = 'repos';
  }

  // ---- Ce que dit le moteur

  private demander(): Promise<boolean> {
    this.voulue = true;
    if (!this.m.envoyer({ type: 'entree_ouvrir', id: this.choisie })) return Promise.resolve(this.refuser('moteur'));
    return new Promise((rendre) => void this.attendent.push(rendre));
  }

  private ouvertures(x: MsgEntreeOuverte): void {
    if (x.ouverte === 1) {
      this.ouverte = x;
      this.permise = true;
      this.pourquoi = null;
      if (this.etat === 'refusee') this.etat = 'repos';
      this.repondre(true);
      return;
    }
    if (x.pourquoi === 0 && this.seFerme > 0) {
      this.seFerme--;
      return;
    }
    this.ouverte = null;
    this.niveau = 0;
    const pourquoi = POURQUOI[x.pourquoi] ?? (x.pourquoi === 0 ? null : 'materiel');
    if (pourquoi === null) return this.repondre(false);
    if (pourquoi === 'permission') this.permise = false;
    this.voulue = false;
    this.refuser(pourquoi);
  }

  private moteurNeuf(): void {
    this.seFerme = 0;
    this.ouverte = null;
    this.niveau = 0;
    this.arrive = null;
    if (this.etat === 'attend' || this.etat === 'enregistre') this.etat = 'repos';
    this.repondre(false);
    if (this.voulue && this.m.pret) void this.demander();
  }

  /** L'entrée n'écoute pas. Une prise qui était là, ou qui finit d'arriver, n'en souffre pas. */
  private refuser(pourquoi: PourquoiPas): false {
    this.pourquoi = pourquoi;
    if (this.prise === null && this.etat !== 'enregistre') this.etat = 'refusee';
    this.repondre(false);
    return false;
  }

  private repondre(ouverte: boolean): void {
    const l = this.attendent;
    this.attendent = [];
    for (const rendre of l) rendre(ouverte);
  }
}

export const entree = new EntreeDuSon();
