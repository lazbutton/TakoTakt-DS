// TakoTakt Atelier : le processus principal d'Electron. Il ouvre la fenêtre, lance le moteur sonore,
// le relance s'il tombe et l'arrête en partant ; il lit et écrit les fichiers pour la fenêtre.
//
// Le mode d'essai (ATELIER_ESSAI=1) : fenêtre cachée, moteur sans carte son, données dans un dossier
// donné, et une photo de la fenêtre par capturePage. Voir essai.ts et essais/app/.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow, session } from 'electron';

import { PLUS_PETITE } from '../interface/modes/taille';
import { estUnGrossissement, type CommandeMenu } from '../interface/textes/menus';
import { CANAUX, type MessageDuMoteur } from '../pont/api';
import { HORLOGE, Regroupeur } from '../pont/regroupeur';
import { ouvrirCanaux } from './canaux';
import { demanderQuoiFaire } from './dialogues';
import { DocumentOuvert } from './document';
import { appareil, endroits, jeter } from './dossier';
import { importerSds, suivreVolumes } from './ds';
import { preparerEssai, suivreEssai, volumesDeLEssai } from './essai';
import { FEUX, LaFenetre, mettreEnPleinEcran, retrouver } from './fenetre';
import { Recents } from './fichiers';
import { Adieux } from './manettes';
import { poserMenus } from './menus';
import { laisserOuvrirLaMini } from './mini';
import { enDeveloppement, enEssai, env, refuserLesOptions } from './mode';
import { Morceaux } from './morceaux';
import { Moteur } from './moteur';
import { toutRendre } from './rechargement';
import { Recus } from './recus';
import { couperLeReseau, fermerLaPage, fermerLaSession } from './securite';
import { cleDeTelemetrie, presse } from './telemetrie';
import { Aquarium } from './aquarium';
import { Prise } from './prise';
import { VersDs } from './vers-ds';
import { Wifi } from './wifi';
import { SonsAMoi } from './sons';

const ICI = dirname(fileURLToPath(import.meta.url));
const INTERFACE = join(ICI, '..', 'interface');
const PAGE = join(INTERFACE, 'index.html');
// La teinte « facade » des maquettes : le fond de la fenêtre avant que l'interface ne se dessine.
const FOND = '#12121A';
/** Une page qui plante est rechargée, tant de fois au plus. */
const RECHARGES_MAX = 3;

refuserLesOptions();
// Toute page est en bac à sable, quoi qu'en dise l'environnement (ELECTRON_DISABLE_SANDBOX).
app.enableSandbox();
preparerEssai();
couperLeReseau();

/** atelier-moteur : celui qu'on nomme ; sinon, dans le paquet, celui des ressources ; sinon celui de la compilation (build/moteur/). */
const PROGRAMME =
  env('ATELIER_MOTEUR') ??
  (enDeveloppement()
    ? join(ICI, '..', '..', 'moteur', 'atelier-moteur')
    : join(process.resourcesPath, 'moteur', 'atelier-moteur'));

let fenetre: BrowserWindow | null = null;
/** Sa place, son plein écran, son grossissement : gardés, retrouvés. */
let suivie: LaFenetre | null = null;

/** Dit quelque chose à la fenêtre, s'il y en a encore une. */
function dire(canal: string, ...valeurs: unknown[]): void {
  if (fenetre !== null && !fenetre.isDestroyed() && !fenetre.webContents.isCrashed()) {
    fenetre.webContents.send(canal, ...valeurs);
  }
}

const telemetrie = new Regroupeur<MessageDuMoteur>(
  cleDeTelemetrie,
  (lot) => dire(CANAUX.moteurRecu, lot),
  HORLOGE,
  presse,
);
const adieux = new Adieux();
const moteur = new Moteur({
  programme: PROGRAMME,
  versionApp: app.getVersion(),
  sansSon: enEssai(),
  change: (etat) => {
    // Ce qu'un moteur tombé avait encore à dire ne doit pas arriver après l'annonce du suivant.
    if (etat.etat !== 'pret' && etat.etat !== 'muet') telemetrie.vider();
    dire(CANAUX.moteurChange, etat);
  },
  recu: (m) => {
    adieux.recu(m);
    telemetrie.ajouter(m);
  },
  envoyes: adieux.envoyes,
  adieux: adieux.messages,
  journal: (texte) => process.stderr.write(texte),
});

const documentOuvert = new DocumentOuvert({
  fenetre: () => fenetre,
  demander: (nom) => (fenetre === null ? Promise.resolve('abandonner') : demanderQuoiFaire(fenetre, nom)),
  faireEnregistrer: () => dire(CANAUX.documentEnregistrer),
});

// Un fichier du Finder. macOS peut le donner avant que l'app ne soit prête : l'écoute se pose maintenant, et il attend.
const recus = new Recus(() => dire(CANAUX.fichiersAttend));
app.on('open-file', (e, chemin) => {
  e.preventDefault();
  if (!enEssai() && fenetre?.isMinimized() === true) fenetre.restore();
  recus.recevoir(chemin);
});

function ouvrirFenetre(): BrowserWindow {
  const gardee = retrouver();
  const f = new BrowserWindow({
    width: gardee?.cadre.largeur ?? 1440,
    height: gardee?.cadre.hauteur ?? 900,
    ...(gardee === null ? {} : { x: gardee.cadre.x, y: gardee.cadre.y }),
    minWidth: PLUS_PETITE[0],
    minHeight: PLUS_PETITE[1],
    useContentSize: true,
    show: false,
    // Un essai photographie la fenêtre cachée à 1920 × 1080 et à 2560 × 1440, quel que soit l'écran de la machine.
    enableLargerThanScreen: enEssai(),
    backgroundColor: FOND,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: FEUX,
    webPreferences: {
      preload: join(ICI, '..', 'pont', 'pont.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
      devTools: enDeveloppement(),
      spellcheck: false,
      // Un instrument joue aussi derrière une autre fenêtre : sans cela, Chromium ralentit les
      // minuteries d'une page cachée à une par seconde, et les notes du clavier avec.
      backgroundThrottling: false,
      // Un essai s'ouvre sur la fenêtre d'avant, sauf s'il demande la nouvelle (ATELIER_FENETRE=neuve).
      additionalArguments: [
        ...(enEssai() && env('ATELIER_FENETRE') !== 'neuve' ? ['--fenetre-classique'] : []),
        // Chaque essai est un premier lancement : le tour n'y part de lui-même que s'il le demande (ATELIER_TOUR=1).
        ...(enEssai() && env('ATELIER_TOUR') !== '1' ? ['--sans-tour'] : []),
      ],
    },
  });
  suivie = new LaFenetre(f, gardee);
  laisserOuvrirLaMini(f);
  f.once('ready-to-show', () => {
    if (!enEssai()) f.show();
    if (gardee?.pleinEcran === true) mettreEnPleinEcran(f, true);
  });
  let recharges = 0;
  f.webContents.on('render-process-gone', (_, details) => {
    documentOuvert.perdu();
    if (details.reason === 'clean-exit' || recharges >= RECHARGES_MAX) return;
    recharges++;
    // La page repart de rien : ce qu'elle tenait ne sera jamais relâché par elle.
    moteur.envoyer(toutRendre());
    f.webContents.reload();
  });
  f.on('close', (e) => {
    if (documentOuvert.peutFermer) {
      suivie?.finir();
      return;
    }
    e.preventDefault();
    void documentOuvert.demanderAFermer().then((oui) => {
      if (oui && !f.isDestroyed()) f.close();
    });
  });
  void f.loadFile(PAGE);
  return f;
}

app.on('web-contents-created', (_, contenu) => fermerLaPage(contenu));

const arret = new AbortController();
const volumes = enEssai() ? volumesDeLEssai() : '/Volumes';
/** Où poser les copies que le moteur relit. */
const travail = enEssai() ? app.getPath('userData') : app.getPath('temp');
let nePlusSuivreLesVolumes: () => void = () => undefined;

const morceaux = new Morceaux({
  endroits: endroits(),
  donnees: app.getPath('userData'),
  programme: PROGRAMME,
  appareil,
  jeter,
  change: () => dire(CANAUX.dossierChange),
  journal: (texte) => process.stderr.write(texte),
});

/** Le port des DS, que se partagent ce qu'elles envoient et ce qu'on leur envoie. */
const prise = enEssai() ? new Prise(Number(env('ATELIER_WIFI') ?? 0), Number(env('ATELIER_PERTES') ?? 0)) : new Prise();

const wifi = new Wifi({
  dossier: join(app.getPath('userData'), 'from-ds'),
  juger: async (chemin) => {
    const r = await importerSds(chemin, { programme: PROGRAMME, travail, arret: arret.signal });
    return r.ok || r.raison !== 'illisible';
  },
  change: (etat) => dire(CANAUX.dsWifiChange, etat),
  prise,
});

const versDs = new VersDs({
  programme: PROGRAMME,
  travail,
  volumes,
  change: (etat) => dire(CANAUX.versDsChange, etat),
  prise,
  arret: arret.signal,
});

const aquarium = new Aquarium({
  page: join(ICI, '..', 'aquarium', 'aquarium.html'),
  icone: join(ICI, '..', 'aquarium', 'icone.png'),
  change: (etat) => dire(CANAUX.aquariumChange, etat),
  repondre: (r) => dire(CANAUX.aquariumRepond, r),
  essai: enEssai() ? Number(env('ATELIER_AQUARIUM') ?? 0) : undefined,
});

// Ce qu'une app tuée était en train d'écrire se finit avant que la page ne demande son dernier morceau. Un dossier qui ne
// répond pas ne retient pas l'app.
const repris = Promise.race([morceaux.reprendre(), new Promise((ok) => setTimeout(ok, 3000))]);

void Promise.all([app.whenReady(), repris]).then(() => {
  fermerLaSession(session.defaultSession, INTERFACE);
  const faire = (commande: CommandeMenu): void => {
    // Le grossissement se fait ici : la page ne le reçoit que refusé, pour le dire.
    if (estUnGrossissement(commande) && suivie?.faire(commande) === true) return;
    dire(CANAUX.menuCommande, commande);
  };
  poserMenus(faire);
  ouvrirCanaux({
    fenetre: () => fenetre,
    page: PAGE,
    moteur,
    programme: PROGRAMME,
    recents: new Recents(join(app.getPath('userData'), 'recents.json')),
    morceaux,
    document: documentOuvert,
    recus,
    montrer: (montree) => poserMenus(faire, montree),
    wifi,
    versDs,
    aquarium,
    sons: new SonsAMoi({
      donnees: app.getPath('userData'),
      programme: PROGRAMME,
      arret: arret.signal,
      // Dans les essais, des données de l'essai, comme les exports.
      prises: join(app.getPath(enEssai() ? 'userData' : 'music'), 'TakoTakt', 'Samples'),
      jeter,
    }),
    volumes,
    travail,
    arret: arret.signal,
  });
  fenetre = ouvrirFenetre();
  fenetre.on('closed', () => {
    fenetre = null;
    suivie = null;
    documentOuvert.ferme();
  });
  nePlusSuivreLesVolumes = suivreVolumes(volumes, () => {
    dire(CANAUX.dsCartesChangent);
    void versDs.volumesChangent();
  });
  void morceaux.commencer();
  suivreEssai(fenetre, moteur);
  moteur.lancer();
});

// Fermer la fenêtre ferme l'app (c'est un instrument, pas un éditeur de documents) ; le moteur
// s'arrête avant que l'app ne parte.
app.on('window-all-closed', () => app.quit());

let arrete = false;
app.on('before-quit', (e) => {
  if (arrete) return;
  e.preventDefault();
  void documentOuvert.demanderAFermer().then((oui) => {
    if (!oui) return;
    nePlusSuivreLesVolumes();
    wifi.fermer();
    morceaux.fermer();
    aquarium.fermer();
    const defait = versDs.fermer();
    arret.abort();
    return Promise.all([moteur.arreter(), defait]).finally(() => {
      arrete = true;
      app.quit();
    });
  });
});
