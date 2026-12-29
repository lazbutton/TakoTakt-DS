// L'établi et la vie de l'app (S452) : ce qu'il fait quand elle passe derrière, revient, manque de mémoire ou se met à
// sonner dans un casque sans fil ; et ce qu'il dit quand quelque chose ne va pas. Ce qui s'entend quand la page est figée
// (un appel, la veille, l'écran verrouillé) est au moteur et à la coque : pont-coque/coque.ts, « La vie de l'app ».
//
// Il dit d'un dessin, jamais d'une phrase, sur le premier écran libre (briques.svelte.ts) :
//
//   au démarrage               la pieuvre qu'un réveil réveille
//   ce que l'app annonce       elle hausse les épaules, et deux mots (textes/etabli-vie.ts) ; les bonnes nouvelles
//   d'erreur                   (« saved », toutes les trente secondes) ne se disent pas
//   le moteur tombé, muet      pareil ; parti pour de bon, une feuille le dit, avec RESTART (panne/)
//   un casque sans fil         la pieuvre sous un casque, une seule fois pour cet appareil
//
// Une chose à la fois, dans l'ordre ; et ce qui n'a pas d'écran où passer attend qu'il y en ait un.
import { untrack } from 'svelte';

import type { MomentDeVie, Pont } from '../../pont/api';
import { atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { magasin } from '../etat/magasin.svelte';
import { ondes } from '../etat/ondes.svelte';
import { CADRE } from '../textes/cadre';
import { aSavoir, enCourt, ETABLI_VIE as T } from '../textes/etabli-vie';
import { battement } from './battement.svelte';
import { partieQuiTourne } from './boucle.svelte';
import { briques } from './briques.svelte';

/** Le casque s'est dit : l'app s'en souvient. */
export const CLE_CASQUE = 'etabli.casque';
/** Le temps que chacun passe à l'écran, en secondes. */
const DUREES = { reveil: 2.6, oups: 2.2, casque: 3.4 } as const;

/** Ce qui attend de passer : un dessin, ce qu'il lit, et ce qu'on fait une fois qu'il est passé. */
interface Dit {
  readonly dessin: string;
  readonly etat: Readonly<Record<string, unknown>>;
  readonly duree: number;
  readonly passe?: () => void;
}

export class AnnoncesDeLApp {
  private file = $state.raw<readonly Dit[]>([]);
  private enCours = false;

  dire(d: Dit): void {
    const pareil = (x: Dit): boolean => x.dessin === d.dessin && x.etat['quoi'] === d.etat['quoi'];
    if (!this.file.some(pareil)) this.file = [...this.file, d];
  }
  oups(quoi: string): void {
    this.dire({ dessin: 'annonce-oups', etat: { quoi }, duree: DUREES.oups });
  }
  // Les trois qui suivent se lisent chacun dans un effet.

  private derniere: typeof atelier.annonce = null;
  /** Ce que l'app annonce d'erreur, et qu'un morceau en fait deux : une fois, même si l'annonce reste. */
  releverLesErreurs(): void {
    const a = atelier.annonce;
    if (a === null || a === this.derniere || (a.erreur !== true && !aSavoir(a.texte))) return;
    this.derniere = a;
    untrack(() => {
      // Pendant l'export d'un morceau de la DS, rien ne joue : ce n'est pas la sortie qui manque.
      // Rien n'a raté : le morceau de l'autre appareil et le nôtre sont là tous les deux.
      if (aSavoir(a.texte))
        return this.dire({ dessin: 'annonce-copie', etat: { quoi: enCourt(a.texte) }, duree: DUREES.oups });
      const export_ = atelier.exporte && a.texte === CADRE.annonces.sortie;
      this.oups(export_ ? T.exporte : enCourt(a.texte));
    });
  }
  private moteur = untrack(() => magasin.moteur.etat);
  /** Le moteur tombe, se tait, s'en va, revient. */
  releverLeMoteur(): void {
    const { etat } = magasin.moteur;
    if (etat === this.moteur) return;
    this.moteur = etat;
    untrack(() => {
      if (etat === 'relance') this.oups(T.moteur.relance);
      if (etat === 'muet') this.oups(T.moteur.muet);
      if (etat === 'absent' && etabli.choix !== 'panne') etabli.ouvrir('panne');
      if (etat === 'pret' && etabli.choix === 'panne') etabli.fermer();
    });
  }
  /** Fait passer la suivante, s'il y a où. */
  passer(): void {
    const [d] = this.file;
    // Un écran de plus sur la page : on réessaie.
    void briques.posees;
    if (d === undefined || this.enCours) return;
    if (!untrack(() => briques.passer(d.dessin, d.etat, d.duree))) return;
    this.enCours = true;
    d.passe?.();
    setTimeout(() => {
      this.enCours = false;
      this.file = this.file.slice(1);
    }, d.duree * 1000);
  }
}

const note = {
  lue(): boolean {
    try {
      return localStorage.getItem(CLE_CASQUE) !== null;
    } catch {
      return false;
    }
  },
  poser(): void {
    try {
      localStorage.setItem(CLE_CASQUE, 'dit');
    } catch (e) {
      console.warn(`${CLE_CASQUE} : ${String(e)}`);
    }
  },
};

/** Branche l'établi sur la vie de l'app ; rend de quoi le débrancher. « reveil » : l'annonce du démarrage. */
export function vivreAvecLApp(
  pont: Pont,
  { reveil = true, annonces = new AnnoncesDeLApp() }: { reveil?: boolean; annonces?: AnnoncesDeLApp } = {},
): () => void {
  let derriere = false;
  /** Ce que le moteur tient à notre place. */
  let tenue = 0;

  function tenir(laquelle: number): void {
    if (laquelle === tenue) return;
    tenue = laquelle;
    magasin.envoyer({ type: 'partie_tenue', laquelle });
  }

  function vivre(moment: MomentDeVie): void {
    switch (moment) {
      case 'derriere':
        derriere = true;
        // La page n'a plus la main : tout ce que tiennent les doigts se lâche, partout, comme quand une fenêtre la perd.
        window.dispatchEvent(new Event('blur'));
        atelier.jeu.toutLacher();
        tenir(partieQuiTourne.aTenir);
        // Les minuteries d'une page cachée dorment : rien n'attend son lot.
        magasin.presser();
        break;
      case 'devant':
        derriere = false;
        tenir(0);
        battement.refaire();
        break;
      case 'memoire':
        ondes.oublier();
        // Devant, les images sont sous les yeux.
        if (derriere) battement.lacher();
        break;
      case 'casque':
        if (!note.lue())
          annonces.dire({
            dessin: 'annonce-casque',
            etat: { nom: T.casque },
            duree: DUREES.casque,
            passe: () => note.poser(),
          });
        break;
    }
  }

  if (reveil) annonces.dire({ dessin: 'allume-reveil', etat: {}, duree: DUREES.reveil });
  const fins = [
    pont.vie?.suivre(vivre) ?? (() => undefined),
    // Un moteur neuf ne tient rien.
    magasin.auChangement(() => (tenue = 0)),
    $effect.root(() => {
      $effect(() => annonces.releverLesErreurs());
      $effect(() => annonces.releverLeMoteur());
      $effect(() => annonces.passer());
    }),
  ];
  return () => fins.forEach((f) => f());
}
