// TakoTakt Atelier : le pont, chargé dans la fenêtre avant l'interface (preload, en bac à sable).
// Il ne pose sur window.atelier que les fonctions de api.ts, et ne laisse passer ni ipcRenderer ni
// un nom de canal choisi par la page.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

import { CANAUX, type EtatMoteur, type Pont } from './api';

const pont: Pont = {
  moteur: {
    etat: () => ipcRenderer.invoke(CANAUX.moteurEtat) as Promise<EtatMoteur>,
    suivre(suite) {
      const ecoute = (_: IpcRendererEvent, etat: EtatMoteur): void => suite(etat);
      ipcRenderer.on(CANAUX.moteurChange, ecoute);
      return () => {
        ipcRenderer.removeListener(CANAUX.moteurChange, ecoute);
      };
    },
  },
  prete: () => ipcRenderer.send(CANAUX.interfacePrete),
};

contextBridge.exposeInMainWorld('atelier', pont);
