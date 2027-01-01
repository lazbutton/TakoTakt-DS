// TakoTakt Atelier : le pont d'une coque. poser(coque) rend le même Pont que celui d'Electron (pont/api.ts) et le pose
// sous window.atelier, dans la page elle-même : l'interface ne sait pas lequel elle tient.
//
// Il reprend, sans Node, ce que fait le processus principal du Mac entre la page et le moteur :
//   - le codec fabriqué (gen/protocole), l'état du moteur, le bonjour et les pings : moteur.ts ;
//   - ce qui part : chaque message vérifié d'après les contrats (pont/valider.ts), comme principal/canaux.ts ;
//   - ce qui arrive : la télémétrie regroupée, 60 lots par seconde au plus, et le message pressé qui part sans
//     attendre son lot (pont/regroupeur.ts, principal/telemetrie.ts).
//
// Les morceaux vivent dans le dossier de la coque (fichiers.ts), et s'y enregistrent tout seuls : un téléphone ferme une
// app sans prévenir. Un morceau qui a changé s'écrit quand l'app passe derrière, et toutes les trente secondes.
//
// Ce qu'un téléphone n'a pas (la carte de la DS, le Wi-Fi, l'écran de l'iPad, le menu de macOS, la mini-fenêtre) a
// ici sa réponse nette : la liste, fonction par fonction, est dans LISEZMOI.md.
import type { EtatDocument, EtatMoteur, MessageDeLInterface, MessageDuMoteur, Pont } from '../pont/api';
import { HORLOGE, Regroupeur, type Horloge } from '../pont/regroupeur';
import { MessageRefuse, valider } from '../pont/valider';
import { cleDeTelemetrie, presse } from '../principal/telemetrie';
import type { Coque } from './coque';
import { dsDeCoque } from './ds';
import { fichiersDeCoque, type Rangement } from './fichiers';
import { MoteurDeCoque, type Cadence } from './moteur';
import { sonsDeCoque } from './sons';
import { VieDeLApp } from './vie';

/** Comme sur le Mac (principal/canaux.ts) : un projet entier tient largement dans un lot. */
const LOT_MAX = 200_000;
/** Un morceau qui a changé s'écrit au plus tard au bout de ce temps, en millisecondes. */
export const GARDE = 30_000;

export interface OptionsDePose {
  /** La version de l'app, pour le bonjour du moteur. */
  versionApp?: string;
  /** Où poser le pont ; null : nulle part (un essai sans page). */
  page?: { atelier?: Pont } | null;
  horloge?: Horloge;
  cadence?: Partial<Cadence>;
  /** Ce qui fait tomber le moteur : pour le journal. */
  journal?: (texte: string) => void;
  /** Où garder le dernier morceau ouvert ; sans rien : le localStorage de la page, s'il y en a un. */
  rangement?: Rangement | null;
  /** Tous les combien un morceau qui a changé s'enregistre, en millisecondes ; sans rien : GARDE. */
  garde?: number;
}

function inscrire<T>(liste: T[], suite: T): () => void {
  liste.push(suite);
  return () => {
    const i = liste.indexOf(suite);
    if (i >= 0) liste.splice(i, 1);
  };
}

/** Le localStorage de la page ; null : il n'y en a pas (un essai sans page), ou la page n'y a pas droit. */
function rangementDeLaPage(): Rangement | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function poser(coque: Coque, options: OptionsDePose = {}): Pont {
  const etats: ((etat: EtatMoteur) => void)[] = [];
  const ecoutes: ((lot: MessageDuMoteur[]) => void)[] = [];

  const telemetrie = new Regroupeur<MessageDuMoteur>(
    cleDeTelemetrie,
    (lot) => {
      for (const suite of [...ecoutes]) suite(lot);
    },
    options.horloge ?? HORLOGE,
    presse,
  );
  const moteur = new MoteurDeCoque({
    tuyau: coque.tuyau,
    versionApp: options.versionApp ?? '0.0.0',
    change: (etat) => {
      // Ce qu'un moteur tombé avait encore à dire ne doit pas arriver après l'annonce du suivant.
      if (etat.etat !== 'pret' && etat.etat !== 'muet') telemetrie.vider();
      for (const suite of [...etats]) suite(etat);
    },
    recu: (m) => {
      // La fin d'un export se range avant de se dire (fichiers.ts) : elle seule attend.
      const retouche = coffre.retoucher(m);
      if (retouche instanceof Promise) void retouche.then((x) => telemetrie.ajouter(x));
      else telemetrie.ajouter(retouche);
    },
    journal: options.journal ?? ((texte) => console.warn(texte)),
    ...(options.cadence === undefined ? {} : { cadence: options.cadence }),
  });
  const cartes = dsDeCoque(coque);
  const coffre = fichiersDeCoque({
    coque,
    envoyer: (messages) => moteur.envoyer(messages),
    rangement: options.rangement === undefined ? rangementDeLaPage() : options.rangement,
    garderUnSds: cartes.garderUnSds,
  });

  // ---- Un morceau s'enregistre tout seul ----
  // L'interface dit où en est le projet ouvert (document.dire) et donne de quoi l'écrire (document.suivreFermeture) :
  // sur le Mac, c'est pour la question posée en fermant. Ici personne ne demande rien : ce qui a changé s'écrit.
  let ouvert: EtatDocument | null = null;
  let ecrire: (() => Promise<boolean>) | null = null;
  let ecrit = false;
  async function garder(): Promise<void> {
    if (ecrire === null || ouvert?.modifie !== true || ecrit) return;
    ecrit = true;
    try {
      await ecrire();
    } catch (e) {
      console.warn('coque : le morceau ne s’est pas enregistré', e);
    } finally {
      ecrit = false;
    }
  }
  setInterval(() => void garder(), options.garde ?? GARDE);
  const vie = new VieDeLApp({
    vie: coque.vie,
    surveiller: (moment) => moteur.vivre(moment),
    garder: () => void garder(),
  });

  const pont: Pont = {
    moteur: {
      etat: () => Promise.resolve(moteur.etat),
      suivre: (suite) => inscrire(etats, suite),
      envoyer: (lancement, lot) => {
        if (typeof lancement !== 'number' || !Array.isArray(lot) || lot.length > LOT_MAX) {
          return Promise.resolve(['unreadable batch']);
        }
        const bons: MessageDeLInterface[] = [];
        const refuses: string[] = [];
        for (const m of lot as readonly unknown[]) {
          try {
            bons.push(valider(m));
          } catch (e) {
            if (!(e instanceof MessageRefuse)) throw e;
            refuses.push(e.message);
          }
        }
        moteur.envoyer(bons, lancement);
        return Promise.resolve(refuses);
      },
      recevoir: (suite) => inscrire(ecoutes, suite),
      relancer: () => moteur.relancer(),
    },
    fichiers: coffre.fichiers,
    morceaux: coffre.morceaux,
    sons: sonsDeCoque(coque),
    micro: {
      permission: () => coque.systeme.micro?.(false) ?? Promise.resolve('refusee'),
      demander: () => coque.systeme.micro?.(true) ?? Promise.resolve('refusee'),
    },
    // La carte de la DS et le Wi-Fi n'existent pas ; un `.sds` arrive en fichier (ds.ts).
    ds: cartes.ds,
    // L'écran de l'iPad : c'est le Mac qui le sert. Ici, éteint, et ce qu'on lui dirait n'est pas écouté.
    aquarium: {
      ecouter: () => Promise.resolve({ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 }),
      dire: () => undefined,
      suivre: () => () => undefined,
      entendre: () => () => undefined,
    },
    document: {
      // Ni barre de titre ni point dans un bouton rouge : c'est l'enregistrement tout seul qui s'en sert.
      dire: (etat) => {
        ouvert = etat;
        vie.titre(etat.nom);
      },
      // Pas de boîte de dialogue : un morceau modifié s'enregistre, on ne le demande pas et rien ne se perd.
      quoiFaire: () => Promise.resolve('enregistrer'),
      // Une app de téléphone ne se ferme pas d'elle-même : ce que l'interface donne là pour « enregistrer en fermant »
      // sert quand l'app passe derrière, et toutes les trente secondes.
      suivreFermeture: (enregistrer) => {
        ecrire = enregistrer;
        return () => {
          if (ecrire === enregistrer) ecrire = null;
        };
      },
    },
    // Pas de « menu » : le menu de macOS n'existe pas ici. Les raccourcis du clavier restent à la page.
    vibrer: () => coque.systeme.vibrer(),
    vie: { suivre: (suite) => vie.suivre(suite) },
    prete: () => coque.vie.prete(),
  };

  const page = options.page === undefined ? (typeof window === 'undefined' ? null : window) : options.page;
  if (page !== null) page.atelier = pont;
  // Comme sur le Mac, où l'app lance le moteur avant que la page ne demande quoi que ce soit.
  moteur.lancer();
  return pont;
}
