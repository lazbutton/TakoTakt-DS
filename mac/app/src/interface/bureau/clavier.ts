// Le clavier de la fenêtre. Il va plus vite que la souris et ne cache rien : tout ce qu'il fait se fait aussi à l'écran.
//
//   espace            lire, arrêter
//   Tab, ⇧ Tab        le lieu d'après, celui d'avant
//   1 à 8             les bras
//   ⌘Z, ⇧⌘Z           défaire, refaire
//   ⌘N ⌘O ⌘S ⇧⌘S ⌘E   ceux de l'app
//   Échap             ce qui est ouvert se referme
//   A à ;             joue, comme un piano ; Z et X changent d'octave ; sur un kit, A à K sont les fûts
//
// Une touche passe d'abord par le lieu, puis par ce qu'il montre à droite et en bas (« touche », page.ts).
import { DO_DU_DEPART, futDeLaTouche, noteDeLaTouche, octaveDeLaTouche } from '../ecrans/morceau/clavierMac';
import { atelier } from '../etat/atelier.svelte';
import { annulation } from '../etabli/defaire';
import { exporter } from '../modes/actions';
import { lire } from './barre';
import { ecran } from './ecran.svelte';
import { bureau } from './etat.svelte';
import { montrerLesMorceaux } from './feuilles/songs/etat.svelte';

const VELOCITE = 100;
const COMMANDES: Readonly<Record<string, () => unknown>> = {
  n: () => montrerLesMorceaux(true),
  o: () => montrerLesMorceaux(),
  s: () => atelier.enregistrer(),
  S: () => atelier.enregistrerSous(),
  e: () => exporter(),
  z: () => annulation.defaire(),
  Z: () => annulation.refaire(),
};

export class Clavier {
  private premier = DO_DU_DEPART;
  /** Ce que joue chaque touche enfoncée : on a pu changer d'octave ou de bras depuis. */
  private readonly tenues = new Map<string, () => void>();

  /** Rend vrai si elle est prise : la page n'en fait alors rien d'autre. */
  enfoncer(e: KeyboardEvent): boolean {
    for (const p of [ecran.lieu, ecran.droite, ecran.bas]) if (p?.touche?.(e) === true) return true;
    if (e.metaKey && !e.ctrlKey && !e.altKey) {
      const lettre = e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase();
      const commande = Object.hasOwn(COMMANDES, lettre) ? COMMANDES[lettre] : undefined;
      if (commande === undefined) return false;
      if (!e.repeat || lettre.toLowerCase() === 'z') void commande();
      return true;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    switch (e.key) {
      case ' ':
        if (!e.repeat) lire();
        return true;
      case 'Tab':
        if (!e.repeat) bureau.voisin(e.shiftKey ? -1 : 1);
        return true;
      case 'Escape':
        return bureau.echapper();
    }
    // Par leur place, pas par leur signe : sur un clavier français, la rangée du haut donne « & é " ».
    const chiffre = /^Digit([1-8])$/.exec(e.code)?.[1];
    if (chiffre !== undefined) {
      const t = atelier.places[Number(chiffre) - 1];
      if (t !== undefined) bureau.choisir(t);
      return true;
    }
    return this.jouer(e.code, e.repeat);
  }
  lever(e: KeyboardEvent): void {
    this.tenues.get(e.code)?.();
    this.tenues.delete(e.code);
    // macOS ne dit pas qu'une touche se lève tant que ⌘ est tenue : on lâche tout avec elle.
    if (e.key === 'Meta') this.toutLacher();
  }
  toutLacher(): void {
    this.tenues.clear();
    atelier.jeu.toutLacher();
  }

  private jouer(code: string, repetee: boolean): boolean {
    const octave = octaveDeLaTouche(code, this.premier);
    if (octave !== null) {
      this.premier = octave;
      return true;
    }
    if (bureau.place === 0) return false;
    const { jeu, piste, kit } = atelier;
    const quoi = kit ? futDeLaTouche(code) : noteDeLaTouche(code, this.premier);
    if (quoi === null) return false;
    if (repetee || this.tenues.has(code)) return true;
    if (kit) jeu.frapper(piste, quoi, VELOCITE);
    else jeu.jouer(piste, quoi, VELOCITE);
    this.tenues.set(code, () => (kit ? jeu.lever(quoi) : jeu.relacher(quoi)));
    return true;
  }
}
export const clavier = new Clavier();
