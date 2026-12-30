// SETTINGS : la lumière de la page (BRIGHT, DIM, SLEEP), la vibration, l'horloge MIDI. Les deux premières sont à l'app
// (localStorage), l'horloge au morceau : un morceau réglé sur une horloge du dehors l'attend, et ne partirait pas sans elle.
import { auMorceau } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { metronome } from '../../etat/metronome.svelte';
import { vibration } from '../../etabli/bande/vibration.svelte';
import { lumiere, LUMIERE_D_ORIGINE, type QuelleLumiere } from '../../etabli/lumiere.svelte';
import { pageDe, pageDeLaLumiere, type Page as PageDuPupitre } from '../../pupitre/pages';
import { SONG as T } from '../../textes/bras-song';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { avancer, mener, type Meneur } from '../pas/mener';
import { montrer, type Montre } from '../sound/montre';

const COURSES: Readonly<Record<QuelleLumiere, readonly [min: number, max: number]>> = {
  clair: [20, 100],
  repos: [0, 100],
  veille: [1, 60],
};
export const laLumiere = (molette: number): PageDuPupitre => ({
  ...pageDeLaLumiere(lumiere.clair, lumiere.repos, lumiere.veille),
  molette,
});
/** Une case qui n'écrit rien au morceau : ce qu'elle montre, et ce qu'y fait un doigt. */
export interface Case {
  readonly m: Montre;
  readonly actes: Actes;
}
const COURSE = 90;

function uneLumiere(quoi: QuelleLumiere, molette: number): Case {
  const [min, max] = COURSES[quoi];
  const v = lumiere[quoi];
  const id = `lumiere.${quoi}`;
  return {
    m: caseDe(id, T.lumiere[quoi], (v - min) / (max - min), quoi === 'veille' ? T.apres(v) : String(v), null, molette),
    actes: {
      nom: `réglage ${id}`,
      // Déjà choisie, un toucher de plus rend celle d'origine.
      faire: () => (bras.croix === id ? lumiere.regler(quoi, LUMIERE_D_ORIGINE[quoi]) : void (bras.croix = id)),
      valeur: () => lumiere[quoi],
      glisser(d, v0) {
        bras.croix = id;
        lumiere.regler(quoi, v0 + (d / COURSE) * (max - min));
      },
    },
  };
}
const caseDe = (
  id: string,
  nom: string,
  place: number,
  dit: string,
  choix: number | null,
  molette: number,
): Montre => ({
  id,
  nom,
  // Ni adresse ni écriture : rien n'en va au morceau.
  adresse: auMorceau('morceau.tempo'),
  choix,
  place,
  centre: 0,
  dit,
  vain: false,
  dessin: { page: laLumiere(molette) },
  projet: atelier.projet,
  ecrire: () => null,
});

/** BRIGHT, DIM, SLEEP, et BUZZ là où l'appareil vibre. */
export function casesDeLApp(): readonly Case[] {
  const vibre: readonly Case[] =
    window.atelier.vibrer === undefined
      ? []
      : [
          {
            m: caseDe('vibre', T.vibre, vibration.oui ? 1 : 0, T.oui_non[vibration.oui ? 1 : 0], 2, -1),
            actes: {
              nom: 'réglage vibre',
              faire() {
                vibration.oui = !vibration.oui;
                // On la sent revenir.
                vibration.coup();
              },
            },
          },
        ];
  return [uneLumiere('clair', 0), uneLumiere('repos', 1), uneLumiere('veille', 2), ...vibre];
}

// --- Le métronome et REC --------------------------------------------------------------------------------------

/** CLICK, COUNT IN, et REC au pas ou libre : un toucher bascule. */
export function casesDeLaPrise(): readonly Case[] {
  const une = (quoi: 'clic' | 'decompte' | 'libre', nom: string, mots: readonly string[]): Case => {
    const rang = metronome[quoi] ? 1 : 0;
    const id = `prise.${quoi}`;
    return {
      m: caseDe(id, nom, rang, mots[rang] ?? '', 2, -1),
      actes: { nom: `réglage ${id}`, faire: () => void (metronome[quoi] = !metronome[quoi]) },
    };
  };
  return [une('clic', T.clic, T.oui_non), une('decompte', T.decompte, T.oui_non), une('libre', T.rec, T.facons)];
}

// --- L'horloge ------------------------------------------------------------------------------------------------

export function casesDeLHorloge(): readonly Montre[] {
  const p = atelier.projet;
  const une = (id: 'morceau.horloge' | 'morceau.envoi_horloge', nom: string): Montre => {
    const page = pageDe(p, auMorceau(id));
    return { ...montrer(p, auMorceau(id), { nom, ...(page === null ? {} : { dessin: { page } }) }), id };
  };
  const envoi = une('morceau.envoi_horloge', T.envoi);
  return [une('morceau.horloge', T.horloge), { ...envoi, dit: T.oui_non[envoi.place === 0 ? 0 : 1] }];
}
const meneur: Meneur = {
  lire: (id) => casesDeLHorloge().find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => atelier.faire(o, numero),
};
const CRAN = 14 * 8;
export const actesDeLHorloge = (m: Montre): Actes => ({
  nom: `réglage ${m.id}`,
  faire: () => (bras.croix === m.id ? avancer(meneur, m.id) : void (bras.croix = m.id)),
  glisser(d, _, g) {
    bras.croix = m.id;
    mener(meneur, g.numero, m.id, d / CRAN);
  },
});
