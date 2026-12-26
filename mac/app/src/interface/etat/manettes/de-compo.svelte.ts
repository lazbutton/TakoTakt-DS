// Les rôles des contrôleurs dans la fenêtre à deux modes (S111) : ce qu'elle leur montre (l'image), et ce que font leurs
// actions. Ce que fait chaque bouton est décidé dans modele/manettes/compo/ (son LISEZMOI.md dit l'image champ par
// champ, et chaque action). Une action de plus y demande son « case » dans « faire » et son essai.
//
// Les rôles ne changent ni devant un tiroir, ni devant une feuille : les pads tiennent les pas de la piste choisie, les
// molettes ses macros, les faders ce que dit leur banque. Seule « Nouvelle piste » prend la molette centrale.
import { NOMBRES } from '../../../gen/registre';
import { auMorceau, BATTERIE, lesPistes, motifVide, reglageDeScene, sorteDe, type Operation } from '../../../modele';
import {
  brancher,
  clavier,
  commandeDe,
  debrancher,
  EFFETS_DOSES,
  ETAT_NEUF,
  kitEnMain,
  lumieres,
  PLACES,
  recevoir,
  roleDuBas,
  surfaceDuMinilab,
  vueDesPads,
  type Action,
  type CaseVisee,
  type Commande,
  type Etat,
  type Evenement,
  type GrilleMontree,
  type Image,
  type Lumieres,
  type Message,
  type NomAppareil,
  type PisteMontree,
  type RoleDuBas,
  type Suite,
} from '../../../modele/manettes/compo';
import { tonaliteDe } from '../../../modele/manettes/gamme';
import { nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { bande } from '../../modes/zones/pistes/bande.svelte';
import { couper, creer, doubler, estCoupee, estSeule, isoler, retirer, vider } from '../../modes/zones/pistes/gestes';
import { lancer, mettre } from '../../modes/zones/scenes/gestes';
import { ecriture } from '../../modes/zones/grille/ecriture.svelte';
import { GrilleDeCompo } from '../../modes/zones/grille/grille';
import { macros } from '../../modes/zones/son/macros.svelte';
import { atelier } from '../atelier.svelte';
import { futs } from '../futs.svelte';
import { lieux, type Manettes as Montrees } from '../lieux.svelte';
import { live } from '../live.svelte';
import { modes } from '../modes.svelte';
import { nomDuSon } from '../vues';
import { Apercu } from './apercu';
import { garder, pisteAGarder } from './garder';
import { Gestes } from './gestes';
import * as pads from './grille-de-compo';
import type { Hote } from './jeu';
import { avecSesCouches, ECLAIR, futsDeLaScene, kitMontre, mettreLeFut, viderLeFut } from './kit';
import { Menes } from './menes';
import { SonsDACote } from './sons.svelte';
import { SonsDesFuts } from './sons-des-futs';

const GENERAL = 7;
const memes = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((x, k) => x === b[k]);

export class RolesDeCompo {
  /** Ce que les rôles retiennent : ce qui est tenu, Shift, la vue des pads, le rôle gardé en bas. */
  etat = $state.raw<Etat>(ETAT_NEUF);
  /** Les molettes du MiniLab qu'une main tourne. */
  private molettes = $state.raw<readonly number[]>([]);
  /** Les pas que SELECT a choisis, par leur rang. La grille, elle, compte aussi comme choisi le seul pas qu'on tient. */
  private parLesPads = $state.raw<{ readonly tranche: number; readonly rangs: readonly number[] } | null>(null);

  private readonly gestes = new Gestes();
  private readonly sons = new SonsDACote();
  private readonly sonsDesFuts = new SonsDesFuts();
  private readonly apercu: Apercu;
  private readonly faders: Menes;
  private readonly tournees: Menes;
  private readonly fadersDesFuts: Menes;
  private futsMenes = $state.raw<readonly number[]>([]);
  private gardee: { readonly de: readonly unknown[]; readonly grille: GrilleMontree } | null = null;

  constructor(private readonly hote: Hote) {
    this.apercu = new Apercu(hote.horloge);
    this.faders = new Menes(hote.horloge, (tenus) => (bande.tenus = tenus));
    this.fadersDesFuts = new Menes(hote.horloge, (tenus) => {
      this.futsMenes = tenus;
      this.suivre();
    });
    this.tournees = new Menes(hote.horloge, (tenus) => {
      this.molettes = tenus;
      this.suivre();
    });
  }

  // --- Ce que l'app montre ---------------------------------------------------------------------------------

  private readonly places = $derived.by((): readonly (PisteMontree | null)[] => {
    const p = atelier.projet;
    const l = Array.from({ length: PLACES }, (): PisteMontree | null => null);
    for (const { place, tranche } of lesPistes(p)) {
      const valeur = (id: 'tranche.volume' | 'tranche.pano' | 'tranche.envoi_echo' | 'tranche.envoi_reverbe') =>
        atelier.valeur({ tranche, rang: 0, id });
      l[place - 1] = {
        tranche,
        sorte: sorteDe(p, tranche) ?? 'melodie',
        nom: atelier.nomDe(tranche),
        son: nomDuSon(atelier.essai ?? p, tranche),
        teinte: atelier.teinteDe(tranche) ?? 'rose',
        coupee: estCoupee(tranche),
        seule: estSeule(tranche),
        vide: motifVide(p, tranche),
        volume: valeur('tranche.volume'),
        pano: valeur('tranche.pano'),
        echo: valeur('tranche.envoi_echo'),
        reverbe: valeur('tranche.envoi_reverbe'),
      };
    }
    return l;
  });
  private readonly grille = $derived.by(() => this.laGrille());
  private readonly choisis = $derived.by((): readonly CaseVisee[] => {
    const { choisis } = ecriture;
    const siens = this.parLesPads;
    const desPads = siens !== null && siens.tranche === atelier.piste && memes(siens.rangs, choisis);
    if (this.grille === null || (choisis.length < 2 && !desPads)) return [];
    const { notes } = this.grille;
    const g = this.aEcrire(atelier.piste);
    return choisis.map((rang) => pads.caseDe(g, rang, notes));
  });
  private readonly scene = $derived(live.moment.quoi === 'arret' ? null : live.moment.scene);
  private readonly scenes = $derived.by((): readonly (readonly boolean[])[] =>
    Array.from({ length: nombreDeScenes() }, (_, scene) =>
      this.places.map((p) => {
        const id = p === null ? null : reglageDeScene(p.tranche);
        return id !== null && atelier.valeur(auMorceau(id, scene)) !== 0;
      }),
    ),
  );
  private readonly kit = $derived.by(() => kitMontre(atelier.piste));
  /** Les scènes par fût, telles que le Live les montre. */
  private readonly scenesDesFuts = $derived.by((): Image['scenesDesFuts'] => {
    const kit = modes.mode === 'live' && futs.scenes ? kitMontre(BATTERIE) : null;
    return kit === null ? null : { kit, jouent: Array.from({ length: nombreDeScenes() }, (_, s) => futsDeLaScene(s)) };
  });
  private readonly aGarder = $derived.by(() => this.ouGarder() !== null);

  /** Ce que les rôles lisent de l'app. Toujours à jour : la lire après une action voit ce qu'elle a changé. Sans
   * contrôleur, personne ne la lit et rien ne se calcule. */
  readonly image = $derived.by((): Image => {
    const { piste } = atelier;
    return {
      mode: modes.mode,
      places: this.places,
      choisie: atelier.placeDe(piste),
      grille: this.grille,
      macros: Array.from({ length: PLACES }, (_, rang) => atelier.valeur({ tranche: piste, rang, id: 'macro.valeur' })),
      kit: this.kit,
      scenesDesFuts: this.scenesDesFuts,
      choisis: this.choisis,
      page: ecriture.page,
      banque: bande.banque,
      general: atelier.valeur({ tranche: GENERAL, rang: 0, id: 'tranche.volume' }),
      nouvelle: bande.nouvelle,
      tonalite: tonaliteDe(atelier.projet),
      lit: atelier.joue,
      scenes: this.scenes,
      scene: this.scene,
      demandee: atelier.demandee,
      aGarder: this.aGarder,
      aAnnuler: atelier.aAnnuler !== null,
      aRefaire: atelier.aRefaire !== null,
      doses: EFFETS_DOSES.map((e) => live.doses[e]),
    };
  });

  /** Ce que font les boutons du bas de l'APC, et si Shift l'y a gardé : ce que l'écran peut rappeler. */
  readonly bas = $derived.by((): { readonly role: RoleDuBas; readonly garde: boolean } =>
    roleDuBas(this.etat, modes.mode),
  );

  /** Ce que l'app prend au clavier du MiniLab, en ce moment. */
  get surface(): { readonly bande: boolean; readonly touches: boolean } {
    return surfaceDuMinilab(this.etat, this.image);
  }

  /** La grille où s'écrivent les pas d'une piste : celle de l'écran, sans ses demi-tons. */
  private aEcrire(tranche: number): GrilleDeCompo {
    const bas = tranche === atelier.piste ? ecriture.grille.bas : null;
    return new GrilleDeCompo(atelier.projet, tranche, { bas, octaves: ecriture.octaves });
  }
  /** Refaite seulement si les pas, le motif, la gamme ou l'octave ont changé : une macro qu'on tourne change la piste
   * cent fois par seconde. */
  private laGrille(): GrilleMontree | null {
    const { projet, piste: tranche } = atelier;
    const piste = projet.pistes[tranche];
    if (piste === undefined) return null;
    const { premiereRangee: premiere, octaves } = ecriture;
    const de = [projet.morceau, tranche, piste.motif, piste.pas, piste.futs, ecriture.grille.bas, octaves, premiere];
    if (this.gardee === null || de.some((x, k) => x !== this.gardee?.de[k]))
      this.gardee = { de, grille: pads.montrer(this.aEcrire(tranche), premiere) };
    return this.gardee.grille;
  }

  // --- Brancher --------------------------------------------------------------------------------------------

  branche(a: NomAppareil): boolean {
    return this.etat[a].branche;
  }
  get programme(): 'daw' | 'arturia' | null {
    return this.etat.minilab.programme;
  }
  brancher(a: NomAppareil): void {
    this.executer(brancher(this.etat, a));
  }
  debrancher(a: NomAppareil): void {
    if (a === 'apc') {
      this.apercu.lacher();
      this.faders.oublier();
      this.fadersDesFuts.oublier();
    } else this.tournees.oublier();
    this.executer(debrancher(this.etat, a));
  }
  saluer(a: NomAppareil): void {
    for (const x of brancher(ETAT_NEUF, a).actions) this.faire(x);
  }

  observer(): void {
    const { apc, minilab } = this.etat;
    // Sans contrôleur, une note qu'on pose ne coûte rien de plus.
    if (apc.branche || minilab.branche) void this.image;
  }

  /** Les zones montrent ce que tient chacun. Les coins blancs de la grille se taisent quand les pads montrent les notes
   * ou les scènes. Une seule piste est choisie pour tous : ils sont toujours liés. */
  suivre(): void {
    const { apc, minilab } = this.etat;
    const v: Montrees = {
      apc: apc.branche,
      minilab: minilab.branche,
      bcr: false,
      reperes: this.hote.reperes && (apc.branche || minilab.branche),
      pads: apc.branche && vueDesPads(this.etat, this.image) === 'pas',
      bas: this.bas,
      molettes: this.molettes,
      molettesAuFut: this.image.kit?.onglet === 'fut',
      basAuxFuts: apc.branche && kitEnMain(this.etat, this.image) !== null,
      fadersDesFuts: this.futsMenes,
    };
    if (JSON.stringify(v) !== JSON.stringify(lieux.manettes)) lieux.manettes = v;
  }

  lumieres(): Lumieres {
    return lumieres(this.etat, this.image, this.hote.reglages);
  }

  // --- Ce qui arrive ---------------------------------------------------------------------------------------

  commandeDe(m: Message): Commande | null {
    return commandeDe(m, this.hote.reglages);
  }

  recevoir(ev: Evenement): void {
    if (this.designe(ev)) return;
    const avant = this.etat;
    this.executer(recevoir(avant, this.image, this.hote.reglages, ev));
    this.montrerLePasTenu(avant);
    if ('canal' in ev) this.montrerLaMain(ev);
  }

  /** Pendant qu'une macro attend son réglage, une molette tournée dit laquelle on assigne : elle ne règle rien. Sa
   * position se retient, pour que la valeur ne saute pas quand elle réglera de nouveau. */
  private designe(ev: Evenement): boolean {
    if (!macros.attend || !('canal' in ev) || ev.appareil !== 'minilab') return false;
    const c = this.commandeDe(ev);
    if (c?.nom !== 'molette') return false;
    const { minilab } = this.etat;
    this.etat = { ...this.etat, minilab: { ...minilab, molettes: minilab.molettes.with(c.n, ev.valeur) } };
    macros.designer(c.n);
    this.tournees.bouger(c.n);
    return true;
  }

  private executer(s: Suite): void {
    this.etat = s.etat;
    for (const a of s.actions) this.faire(a);
  }

  /** Le pas qu'on vient de prendre d'un pad se voit dans la grille et dans le panneau, comme pris à la souris. Ce qu'on
   * regarde ne bouge pas. */
  private montrerLePasTenu(avant: Etat): void {
    for (const [cle, t] of Object.entries(this.etat.apc.tenus)) {
      if (t.quoi !== 'pas' || t.tranche !== atelier.piste) continue;
      const deja = avant.apc.tenus[cle];
      // « servi » change l'objet, pas le pas.
      if (deja?.quoi === 'pas' && deja.geste === t.geste && deja.pas === t.pas) continue;
      this.parLesPads = null;
      ecriture.choisirCeux([pads.rangDe(this.aEcrire(t.tranche), t)]);
    }
  }
  /** Le fader qui mène quelque chose, la molette qu'on tourne : l'écran les montre tenus. */
  private montrerLaMain(ev: Message): void {
    const c = this.commandeDe(ev);
    if (c === null || !this.etat[ev.appareil].branche) return;
    if (ev.appareil === 'apc' && c.nom === 'fader' && typeof this.etat.apc.faders[c.n]?.pose === 'number')
      (kitEnMain(this.etat, this.image) === null ? this.faders : this.fadersDesFuts).bouger(c.n);
    if (ev.appareil === 'minilab' && c.nom === 'molette') this.tournees.bouger(c.n);
  }

  // --- Faire ce que demandent les rôles --------------------------------------------------------------------

  private faire(a: Action): void {
    // Pendant qu'on écoute un projet de la carte, le nôtre ne s'entend pas : on n'y écrit rien sans le savoir.
    if (atelier.ecoute !== null && ecrit(a)) return;
    switch (a.faire) {
      case 'regler': {
        const { adresse } = a;
        const geste = this.numero(a.geste);
        // Une piste sans macros reçoit les siennes au premier cran ; les suivants les règlent.
        if (adresse.id === 'macro.valeur' && macros.poserSiVides(adresse.tranche, geste)) return;
        if (adresse.id.startsWith('fut_huit.')) {
          atelier.faire(
            avecSesCouches(adresse.tranche, adresse.rang, { op: 'regler', adresse, valeur: a.valeur }),
            geste,
          );
          return;
        }
        atelier.regler(adresse, a.valeur, geste);
        return;
      }

      case 'choisir':
        lieux.choisirPiste(a.tranche);
        return;
      // Ceux de la bande basculent : l'action, elle, dit où arriver.
      case 'couper':
        if (estCoupee(a.tranche) !== a.coupee) couper(a.tranche);
        return;
      case 'isoler':
        if (estSeule(a.tranche) !== a.seule) isoler(a.tranche);
        return;
      case 'couper_fut': {
        const adresse = { tranche: a.tranche, rang: a.fut, id: 'fut_jeu.muet' } as const;
        atelier.regler(adresse, a.coupe ? 1 : 0, this.numero(a.geste));
        return;
      }
      case 'choisir_fut':
        if (a.tranche === atelier.piste) futs.choisir(a.fut);
        return;
      case 'regler_le_kit':
        if (a.tranche === atelier.piste) futs.onglet = 'kit';
        return;
      case 'isoler_fut': {
        const adresse = { tranche: a.tranche, rang: a.fut, id: 'fut_jeu.solo' } as const;
        atelier.regler(adresse, a.seul ? 1 : 0, this.numero(a.geste));
        return;
      }
      case 'vider_fut':
        this.ecrire(a.tranche, (g) => viderLeFut(g, a.fut), a.geste);
        return;
      case 'prendre_fut':
        this.sonsDesFuts.prendre(a.tranche, a.fut, a.kit, this.numero(a.geste));
        return;
      case 'vider':
        vider(a.tranche, this.numero(a.geste));
        return;
      case 'retirer_piste':
        retirer(a.tranche, this.numero(a.geste));
        return;
      case 'demander':
        bande.demander(a.place);
        return;
      case 'sorte':
        bande.montrer(a.sorte);
        return;
      case 'creer':
        void creer(a.place, a.sorte, this.numero(a.geste));
        return;

      case 'poser':
        this.ecrire(a.tranche, (g) => pads.poser(g, a), a.geste);
        this.donnerLaNote(a.tranche, a);
        return;
      case 'retirer':
        this.ecrire(a.tranche, (g) => pads.retirer(g, a), a.geste);
        return;
      case 'poser_note':
        this.ecrire(a.tranche, (g) => pads.prendreLaNote(g, a, a.note, a.velocite), a.geste);
        return;
      case 'verrouiller': {
        const { tranche, rang: pas, cible, valeur } = a;
        const geste = this.numero(a.geste);
        if (cible.startsWith('macro.valeur') && macros.poserSiVides(tranche, geste)) return;
        const o = { op: 'verrouiller', tranche, pas, cible, valeur } as const;
        const duFut = cible.startsWith('fut_huit.');
        atelier.faire(duFut ? avecSesCouches(tranche, Math.floor(pas / NOMBRES.pas), o) : o, geste);
        return;
      }
      case 'choisir_pas': {
        const { tranche } = a;
        if (tranche !== atelier.piste) return;
        const g = this.aEcrire(tranche);
        ecriture.choisirCeux(a.pas.map((c) => pads.rangDe(g, c)));
        this.parLesPads = a.pas.length === 0 ? null : { tranche, rangs: ecriture.choisis };
        return;
      }
      case 'doubler':
        doubler(a.tranche, this.numero(a.geste));
        return;

      case 'page':
        ecriture.allerALaPage(a.page);
        return;
      case 'octave':
        if (a.tranche === atelier.piste) ecriture.changerOctave(a.sens);
        return;
      case 'banque':
        bande.banque = a.banque;
        return;
      case 'aller':
        modes.aller(a.mode);
        return;

      case 'annuler':
        atelier.annuler();
        return;
      case 'refaire':
        atelier.refaire();
        return;
      case 'garder':
        garder(this.ouGarder());
        return;
      case 'lire':
        if (!atelier.joue) atelier.basculerLecture();
        return;
      case 'arreter':
        atelier.arreter();
        return;

      // Les gestes du Live sont ceux de sa matrice à l'écran : une scène ou une piste qui n'existe pas ne fait rien.
      case 'lancer':
        lancer(a.scene);
        return;
      case 'scene':
        mettre(a.scene, a.tranche, a.joue, this.numero(a.geste));
        return;
      case 'scenes_des_futs':
        futs.scenes = a.ouvertes;
        return;
      case 'scene_fut':
        mettreLeFut(a.scene, a.fut, a.joue, this.numero(a.geste));
        return;
      case 'energie':
        live.energie = a.dose;
        return;
      case 'rouler':
        live.rouler(a.tranche, a.fut, a.pas);
        return;
      case 'tenir':
      case 'doser':
        live.doser(a.effet, a.dose);
        return;

      case 'note':
        if (a.velocite > 0) atelier.jeu.jouer(a.tranche, a.note, a.velocite);
        else atelier.jeu.relacher(a.note);
        return;
      case 'fut':
        atelier.jeu.frapper(a.tranche, a.fut, a.velocite);
        this.hote.horloge.plusTard(ECLAIR, () => atelier.jeu.lever(a.fut));
        return;
      case 'son':
        void this.sons.tourner(a.tranche, a.sens);
        return;
      case 'son_fut':
        this.sonsDesFuts.tourner(a.tranche, a.fut, a.sens);
        return;
      case 'garder_fut':
        this.sonsDesFuts.garder(a.tranche, a.fut);
        return;
      case 'garder_son':
        void this.sons.garder(a.tranche);
        return;

      case 'envoyer':
        this.hote.envoyer(a.appareil, a.octets);
        return;
      case 'rallumer':
        this.hote.rallumer(a.appareil);
        return;
      default:
        a satisfies never;
    }
  }

  private numero(geste: number): number {
    const tenu = Object.values(this.etat.apc.tenus).some((t) => t.quoi === 'pas' && t.geste === geste);
    return this.gestes.numero(geste, tenu, this.hote.horloge.maintenant());
  }

  /** Change les pas d'une piste. Dès qu'on écrit, les notes que montre une mélodie ne bougent plus : la prochaine ne
   * déplacera pas les rangées sous les doigts (la grille fait de même ; c'est la même valeur gardée). */
  private ecrire(tranche: number, f: (g: GrilleDeCompo) => Operation | null, geste: number): void {
    const g = this.aEcrire(tranche);
    const o = f(g);
    if (o === null) return;
    if (g.genre === 'melodie' && tranche === atelier.piste) atelier.noterEcran(`composer.bas.${tranche}`, g.bas);
    atelier.faire(o, this.numero(geste));
  }

  /** À l'arrêt, un pas posé se fait entendre, comme à la souris. */
  private donnerLaNote(tranche: number, v: CaseVisee): void {
    if (atelier.joue) return;
    const g = this.aEcrire(tranche);
    const r = pads.rangeeDuHaut(g, v.rangee);
    const force = g.valeur(g.pasA(v.pas, r), 'velocite');
    this.apercu.donner({ tranche, notes: g.notesA(v.pas, r), fut: g.genre === 'batterie' ? r : null }, force);
  }

  // --- Le clavier du MiniLab -------------------------------------------------------------------------------

  /** Celle de l'écran, sauf si le MiniLab joue toujours la Mélodie. */
  pisteDuClavier(): number {
    if (!this.etat.minilab.branche) return atelier.piste;
    return clavier(this.image, this.hote.reglages).tranche ?? atelier.piste;
  }
  private ouGarder(): number | null {
    if (!this.etat.minilab.branche || this.hote.reglages.clavier === 'choisie') return pisteAGarder([atelier.piste]);
    const melodie = this.places.find((p) => p?.sorte === 'melodie')?.tranche;
    return pisteAGarder(melodie === undefined ? [atelier.piste] : [melodie, atelier.piste]);
  }
}

/** Cette action change-t-elle le projet ? */
const ecrit = (a: Action): boolean =>
  'geste' in a || ['garder', 'garder_son', 'garder_fut', 'annuler', 'refaire'].includes(a.faire);
