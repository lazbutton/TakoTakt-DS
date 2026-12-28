// TakoTakt Atelier : le pont d'une coque. poser(coque) rend le même Pont que celui d'Electron (pont/api.ts) et le pose
// sous window.atelier, dans la page elle-même : l'interface ne sait pas lequel elle tient.
//
// Il reprend, sans Node, ce que fait le processus principal du Mac entre la page et le moteur :
//   - le codec fabriqué (gen/protocole), l'état du moteur, le bonjour et les pings : moteur.ts ;
//   - ce qui part : chaque message vérifié d'après les contrats (pont/valider.ts), comme principal/canaux.ts ;
//   - ce qui arrive : la télémétrie regroupée, 60 lots par seconde au plus, et le message pressé qui part sans
//     attendre son lot (pont/regroupeur.ts, principal/telemetrie.ts).
//
// Ce qu'un téléphone n'a pas (la carte de la DS, le Wi-Fi, l'écran de l'iPad, le menu de macOS, la mini-fenêtre) a
// ici sa réponse nette : la liste, fonction par fonction, est dans LISEZMOI.md.
import type { Echec, EtatMoteur, MessageDeLInterface, MessageDuMoteur, Pont } from '../pont/api';
import { HORLOGE, Regroupeur, type Horloge } from '../pont/regroupeur';
import { MessageRefuse, valider } from '../pont/valider';
import { cleDeTelemetrie, presse } from '../principal/telemetrie';
import type { Coque } from './coque';
import { fichiersDeCoque } from './fichiers';
import { MoteurDeCoque, type Cadence } from './moteur';

/** Comme sur le Mac (principal/canaux.ts) : un projet entier tient largement dans un lot. */
const LOT_MAX = 200_000;

const refus = (detail: string): Promise<Echec> => Promise.resolve({ ok: false, raison: 'refuse', detail });

export interface OptionsDePose {
  /** La version de l'app, pour le bonjour du moteur. */
  versionApp?: string;
  /** Où poser le pont ; null : nulle part (un essai sans page). */
  page?: { atelier?: Pont } | null;
  horloge?: Horloge;
  cadence?: Partial<Cadence>;
  /** Ce qui fait tomber le moteur : pour le journal. */
  journal?: (texte: string) => void;
}

function inscrire<T>(liste: T[], suite: T): () => void {
  liste.push(suite);
  return () => {
    const i = liste.indexOf(suite);
    if (i >= 0) liste.splice(i, 1);
  };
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
    recu: (m) => telemetrie.ajouter(m),
    journal: options.journal ?? ((texte) => console.warn(texte)),
    ...(options.cadence === undefined ? {} : { cadence: options.cadence }),
  });
  coque.vie.suivre((moment) => moteur.vivre(moment));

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
    fichiers: fichiersDeCoque(coque.dossier),
    // La carte de la DS : un téléphone n'a pas de lecteur. Aucune carte, aucun dossier de `.sds`. Un `.sds` arrivera
    // par Fichiers (S411) ; le relire et dessiner ses écrans demandent chacun un programme à part, qu'une app n'a pas.
    ds: {
      cartes: () => Promise.resolve([]),
      suivreCartes: () => () => undefined,
      choisirDossier: () => refus('no DS card in a shell'),
      importer: () => refus('import: not in a shell yet (S411)'),
      apercu: () => refus('no DS preview in a shell'),
      // Le Wi-Fi des DS : l'app n'écoute pas, et le dit. Rien n'arrive, rien n'est arrivé.
      ecouterLeWifi: () => Promise.resolve({ ecoute: 'non', adresses: [], arrive: null, fini: null }),
      suivreLeWifi: () => () => undefined,
      recus: () => Promise.resolve({ nom: '', chemin: '', fichiers: [] }),
    },
    // L'écran de l'iPad : c'est le Mac qui le sert. Ici, éteint, et ce qu'on lui dirait n'est pas écouté.
    aquarium: {
      ecouter: () => Promise.resolve({ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 }),
      dire: () => undefined,
      suivre: () => () => undefined,
      entendre: () => () => undefined,
    },
    document: {
      // Ni barre de titre ni point dans un bouton rouge : personne à qui le dire.
      dire: () => undefined,
      // Pas de boîte de dialogue : un morceau modifié s'enregistre, on ne le demande pas et rien ne se perd.
      quoiFaire: () => Promise.resolve('enregistrer'),
      // Une app de téléphone ne se ferme pas d'elle-même, elle passe derrière : S411 enregistrera à ce moment-là.
      suivreFermeture: () => () => undefined,
    },
    // Pas de « menu » : le menu de macOS n'existe pas ici. Les raccourcis du clavier restent à la page.
    vibrer: () => coque.systeme.vibrer(),
    prete: () => coque.vie.prete(),
  };

  const page = options.page === undefined ? (typeof window === 'undefined' ? null : window) : options.page;
  if (page !== null) page.atelier = pont;
  // Comme sur le Mac, où l'app lance le moteur avant que la page ne demande quoi que ce soit.
  moteur.lancer();
  return pont;
}
