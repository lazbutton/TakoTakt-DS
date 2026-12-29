// L'iPhone debout ou couché : quelle interface montre la page d'une coque. Debout, sur un iPhone, celle-ci ; couché, le
// spectacle, ou l'établi si VIEW l'a choisi (spectacle/couche.svelte.ts) ; ailleurs, l'établi, dans tous les sens. Tourner
// le téléphone change l'une pour l'autre, et rien d'autre : c'est le même atelier, le même morceau, le même moteur, qui joue toujours.
import { mount, unmount } from 'svelte';

import { atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { live } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import { vibration } from '../etabli/bande/vibration.svelte';
import { battement } from '../etabli/battement.svelte';
import { briques } from '../etabli/briques.svelte';
import { etagere } from '../etabli/sections/song/etagere.svelte';
import { annulation } from '../etabli/defaire';
import { oterLEtabli, poserLEtabli } from '../etabli/poser';
import * as banc from './banc/banc';
import { ecran } from './ecran.svelte';
import { bras } from './etat.svelte';
import { suivreLeLive, surface } from './live/tenus.svelte';
import { ici } from './pas/ici.svelte';
import { rec } from './rec/rec.svelte';
import { sousLeDoigt } from './sousledoigt.svelte';
import { couche } from './spectacle/couche.svelte';
import { spectacle } from './spectacle/vue.svelte';
import Spectacle from './spectacle/Spectacle.svelte';
import { suivreLeTelephone } from './spectacle/telephone.svelte';
import Toile from './Toile.svelte';
import { poserUneFeuille, poserUnePage } from './trouver.svelte';

let pose: { composant: ReturnType<typeof mount>; cible: HTMLElement; fin: () => void } | null = null;

export function poserLesBras(): void {
  if (pose !== null) return;
  const cible = document.createElement('div');
  cible.id = 'bras';
  document.body.append(cible);
  // Ce que des doigts règlent ensemble (sousledoigt.svelte.ts).
  sousLeDoigt.tient = (numero) => ecran.doigts.tientLeGeste(numero);
  sousLeDoigt.direct = () => rec.ouverte;
  const fins = [sousLeDoigt.suivre(), suivreLeLive()];
  pose = { composant: mount(Toile, { target: cible }), cible, fin: () => fins.forEach((f) => f()) };
  // Pour les essais, et pour qui regarde la page de près.
  Object.assign(window, {
    brasOuverts: {
      atelier,
      bras,
      ecran,
      ici,
      rec,
      etabli,
      magasin,
      battement,
      live,
      surface,
      vibration,
      briques,
      etagere,
      annulation,
      poserUnePage,
      poserUneFeuille,
    },
  });
}
export function oterLesBras(): void {
  if (pose === null) return;
  const { composant, cible, fin } = pose;
  pose = null;
  Object.assign(window, { brasOuverts: undefined });
  void unmount(composant);
  fin();
  cible.remove();
}

/** Un iPhone, pas un iPad : son Split View est étroit et haut lui aussi, et l'établi y a sa mise en page. */
export const estUnIPhone = (agent: string): boolean => /\b(?:iPhone|iPod)\b/.test(agent);

let couchee: { composant: ReturnType<typeof mount>; cible: HTMLElement } | null = null;
export function poserLeSpectacle(): void {
  if (couchee !== null) return;
  const cible = document.createElement('div');
  cible.id = 'spectacle';
  document.body.append(cible);
  couchee = { composant: mount(Spectacle, { target: cible }), cible };
  Object.assign(window, { spectacleOuvert: { atelier, couche, spectacle, etabli, magasin, battement, briques, live } });
}
export function oterLeSpectacle(): void {
  if (couchee === null) return;
  const { composant, cible } = couchee;
  couchee = null;
  Object.assign(window, { spectacleOuvert: undefined });
  void unmount(composant);
  cible.remove();
}

/** Pose l'interface qu'il faut, et suit le téléphone qu'on tourne. « iPhone » : la page est celle d'un iPhone. */
export function choisirLInterface({ iPhone, nue }: { iPhone: boolean; nue: boolean }): void {
  if (!iPhone) return poserLEtabli({ nue });
  // Pour les parcours de la coque (mac/iphone/essais/) : window.brasCouche.montrer('etabli').
  // Et le banc de l'app (mac/iphone/Atelier/Banc/). Chargé avec le reste : à la demande, il couperait autrement la page en
  // morceaux, ses feuilles de style changeraient d'ordre, et l'établi de l'iPad déborderait (essais/app/etabli-socle.test.ts).
  Object.assign(window, { brasCouche: couche, bancDeLApp: () => Promise.resolve(banc) });
  const poser = (quoi: 'bras' | 'spectacle' | 'etabli'): void => {
    // Ce qu'on tenait se lâche avec l'interface qui s'en va ; le morceau, lui, continue.
    if (quoi !== 'bras') oterLesBras();
    if (quoi !== 'spectacle') oterLeSpectacle();
    if (quoi !== 'etabli') oterLEtabli();
    if (quoi === 'bras') poserLesBras();
    else if (quoi === 'spectacle') poserLeSpectacle();
    else poserLEtabli({ nue });
  };
  suivreLeTelephone(poser);
}
