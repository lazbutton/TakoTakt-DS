// TakoTakt Atelier : le pont, chargé dans la fenêtre avant l'interface (preload, en bac à sable).
// Il ne pose sur window.atelier que les fonctions de api.ts, et ne laisse passer ni ipcRenderer ni
// un nom de canal choisi par la page. Rien n'est vérifié ici : c'est le processus principal qui
// juge ce qui lui arrive (principal/canaux.ts), puisque la page n'est pas à croire.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

import { CANAUX, type Pont } from './api';

/** Demande au processus principal ; le type rendu est celui que l'appelant annonce dans api.ts. */
const demander = <T>(canal: string, ...args: unknown[]): Promise<T> => ipcRenderer.invoke(canal, ...args) as Promise<T>;

function suivre<T>(canal: string, suite: (valeur: T) => void): () => void {
  const ecoute = (_: IpcRendererEvent, valeur: T): void => suite(valeur);
  ipcRenderer.on(canal, ecoute);
  return () => {
    ipcRenderer.removeListener(canal, ecoute);
  };
}

const pont: Pont = {
  moteur: {
    etat: () => demander(CANAUX.moteurEtat),
    suivre: (suite) => suivre(CANAUX.moteurChange, suite),
    envoyer: (lancement, lot) => demander(CANAUX.moteurEnvoyer, lancement, lot),
    recevoir: (suite) => suivre(CANAUX.moteurRecu, suite),
    relancer: () => ipcRenderer.send(CANAUX.moteurRelancer),
  },
  fichiers: {
    ouvrir: () => demander(CANAUX.fichiersOuvrir),
    rouvrir: (chemin) => demander(CANAUX.fichiersRouvrir, chemin),
    regarder: (chemin) => demander(CANAUX.fichiersRegarder, chemin),
    ouvrirSons: () => demander(CANAUX.fichiersOuvrirSons),
    enregistrer: (chemin, texte, marque) => demander(CANAUX.fichiersEnregistrer, chemin, texte, marque),
    enregistrerSous: (nom, texte) => demander(CANAUX.fichiersEnregistrerSous, nom, texte),
    enregistrerTous: (projets) => demander(CANAUX.fichiersEnregistrerTous, projets),
    recents: () => demander(CANAUX.fichiersRecents),
    oublierRecents: () => demander(CANAUX.fichiersOublierRecents),
    exporter: (demande) => demander(CANAUX.fichiersExporter, demande),
    destination: (demande) => demander(CANAUX.fichiersDestination, demande),
    prendreRecu: () => demander(CANAUX.fichiersPrendreRecu),
    lireRecu: () => demander(CANAUX.fichiersLireRecu),
    suivreRecus: (suite) => suivre(CANAUX.fichiersAttend, () => suite()),
  },
  dossier: {
    lister: () => demander(CANAUX.dossierLister),
    ranger: (nom, texte) => demander(CANAUX.dossierRanger, nom, texte),
    relire: (chemin, marque) => demander(CANAUX.dossierRelire, chemin, marque),
    garderAvant: (chemin, texte) => demander(CANAUX.dossierGarderAvant, chemin, texte),
    revenir: (chemin) => demander(CANAUX.dossierRevenir, chemin),
    renommer: (chemin, nom) => demander(CANAUX.dossierRenommer, chemin, nom),
    copier: (chemin) => demander(CANAUX.dossierCopier, chemin),
    jeter: (chemin) => demander(CANAUX.dossierJeter, chemin),
    suivre: (suite) => suivre(CANAUX.dossierChange, () => suite()),
  },
  lab: {
    cuire: (type, nom, wav) => demander(CANAUX.labCuire, type, nom, wav),
  },
  ds: {
    cartes: () => demander(CANAUX.dsCartes),
    suivreCartes: (suite) => suivre(CANAUX.dsCartesChangent, () => suite()),
    choisirDossier: () => demander(CANAUX.dsChoisirDossier),
    importer: (chemin) => demander(CANAUX.dsImporter, chemin),
    apercu: (sds) => demander(CANAUX.dsApercu, sds),
    ecouterLeWifi: (oui) => demander(CANAUX.dsEcouterLeWifi, oui),
    suivreLeWifi: (suite) => suivre(CANAUX.dsWifiChange, suite),
    recus: () => demander(CANAUX.dsRecus),
  },
  versDs: {
    chercher: (oui) => demander(CANAUX.versDsChercher, oui),
    suivre: (suite) => suivre(CANAUX.versDsChange, suite),
    preparer: (demande) => demander(CANAUX.versDsPreparer, demande),
    envoyer: (pret, vers) => demander(CANAUX.versDsEnvoyer, pret, vers),
    arreter: () => ipcRenderer.send(CANAUX.versDsArreter),
  },
  sons: {
    lister: () => demander(CANAUX.sonsLister),
    importer: (sorte) => demander(CANAUX.sonsImporter, sorte),
    lire: (chemin) => demander(CANAUX.sonsLire, chemin),
    retirer: (chemin) => demander(CANAUX.sonsRetirer, chemin),
    lireDuLab: (chemin) => demander(CANAUX.sonsDuLab, chemin),
    ouvrirLeLab: () => demander(CANAUX.sonsLab),
    ranger: (sorte, nom, wav) => demander(CANAUX.sonsRanger, sorte, nom, wav),
  },
  micro: {
    permission: () => demander(CANAUX.microPermission),
    demander: () => demander(CANAUX.microDemander),
  },
  aquarium: {
    ecouter: (oui) => demander(CANAUX.aquariumEcouter, oui),
    dire: (nouvelle, tout) => ipcRenderer.send(CANAUX.aquariumDire, nouvelle, tout),
    suivre: (suite) => suivre(CANAUX.aquariumChange, suite),
    entendre: (suite) => suivre(CANAUX.aquariumRepond, suite),
  },
  document: {
    dire: (etat) => ipcRenderer.send(CANAUX.documentDire, etat),
    quoiFaire: () => demander(CANAUX.documentQuoiFaire),
    suivreFermeture: (enregistrer) =>
      suivre(CANAUX.documentEnregistrer, () => {
        void enregistrer().then(
          (fait) => ipcRenderer.send(CANAUX.documentEnregistre, fait),
          () => ipcRenderer.send(CANAUX.documentEnregistre, false),
        );
      }),
  },
  menu: {
    suivre: (suite) => suivre(CANAUX.menuCommande, suite),
    montrer: (fenetre) => ipcRenderer.send(CANAUX.menuMontrer, fenetre),
    // Les essais de la fenêtre d'avant commencent sur elle (principal.ts) ; l'app, elle, s'ouvre sur la nouvelle.
    dOffice: process.argv.includes('--fenetre-classique') ? 'classique' : 'neuve',
    tour: !process.argv.includes('--sans-tour'),
  },
  prete: () => ipcRenderer.send(CANAUX.interfacePrete),
};

contextBridge.exposeInMainWorld('atelier', pont);
