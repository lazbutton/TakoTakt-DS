// L'iPhone debout ou couché : quelle interface montre la page d'une coque. Debout, sur un iPhone, celle-ci ; couché,
// l'établi (jusqu'à S533, qui y mettra le spectacle) ; ailleurs, l'établi, dans tous les sens. Tourner le téléphone
// change l'une pour l'autre, et rien d'autre : c'est le même atelier, le même morceau, le même moteur, qui joue toujours.
import { mount, unmount } from 'svelte';

import { atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { live } from '../etat/live.svelte';
import { magasin } from '../etat/magasin.svelte';
import { battement } from '../etabli/battement.svelte';
import { briques } from '../etabli/briques.svelte';
import { annulation } from '../etabli/defaire';
import { oterLEtabli, poserLEtabli } from '../etabli/poser';
import { ecran } from './ecran.svelte';
import { bras } from './etat.svelte';
import { suivreLeLive, surface } from './live/tenus.svelte';
import { ici } from './pas/ici.svelte';
import { rec } from './rec/rec.svelte';
import Toile from './Toile.svelte';
import { poserUneFeuille, poserUnePage } from './trouver.svelte';

let pose: { composant: ReturnType<typeof mount>; cible: HTMLElement; fin: () => void } | null = null;

export function poserLesBras(): void {
  if (pose !== null) return;
  const cible = document.createElement('div');
  cible.id = 'bras';
  document.body.append(cible);
  pose = { composant: mount(Toile, { target: cible }), cible, fin: suivreLeLive() };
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
      briques,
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

/** Pose l'interface qu'il faut, et suit le téléphone qu'on tourne. « iPhone » : la page est celle d'un iPhone. */
export function choisirLInterface({ iPhone, nue }: { iPhone: boolean; nue: boolean }): void {
  if (!iPhone) return poserLEtabli({ nue });
  const debout = matchMedia('(orientation: portrait)');
  const poser = (): void => {
    // Ce qu'on tenait se lâche avec l'interface qui s'en va ; le morceau, lui, continue.
    if (debout.matches) {
      oterLEtabli();
      poserLesBras();
    } else {
      oterLesBras();
      poserLEtabli({ nue });
    }
  };
  debout.addEventListener('change', poser);
  poser();
}
