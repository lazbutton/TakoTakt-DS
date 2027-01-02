// Le clavier de la fenêtre. Il va plus vite que la souris et ne cache rien : tout ce qu'il fait se fait aussi à l'écran.
//
//   espace            lire, arrêter
//   Tab, ⇧ Tab        le lieu d'après, celui d'avant
//   1 à 8             les bras
//   ⌘Z, ⇧⌘Z           défaire, refaire
//   ⌘N ⌘O ⌘S ⇧⌘S ⌘E   ceux de l'app
//   Entrée            taper la valeur du réglage encadré (taper.ts)
//   Échap             ce qui est ouvert se referme
//   A à ;             joue ce que montre la bande du bas (bandes/jouer/) : le piano, à partir de sa première touche, que Z et
//                     X décalent d'une octave ; les fûts, les tranches ; les sept accords de la gamme, de A à J
//
// Une touche passe d'abord par ce qui est devant tout (une bulle, un menu), puis par le lieu, puis par ce qu'il montre à
// droite et en bas (« touche », page.ts).
import { futDeLaTouche, noteDeLaTouche, octaveDeLaTouche } from '../ecrans/morceau/clavierMac';
import { atelier } from '../etat/atelier.svelte';
import { annulation } from '../etabli/defaire';
import { tenirLesNotes } from './bandes/jouer/bande';
import { lesSept, quoiJouer, touches } from './bandes/jouer/touches.svelte';
import { lire } from './barre';
import { laMain } from './compose/main.svelte';
import { ecran } from './ecran.svelte';
import { bureau } from './etat.svelte';
import { ouvrirLExport } from './feuilles/export/etat.svelte';
import { montrerLesMorceaux } from './feuilles/songs/etat.svelte';

const VELOCITE = 100;
const lePas = (): number => atelier.magasin.position?.pas_morceau ?? 0;
const COMMANDES: Readonly<Record<string, () => unknown>> = {
  n: () => montrerLesMorceaux(true),
  o: () => montrerLesMorceaux(),
  s: () => atelier.enregistrer(),
  S: () => atelier.enregistrerSous(),
  e: () => ouvrirLExport(),
  z: () => annulation.defaire(),
  Z: () => annulation.refaire(),
};

export class Clavier {
  /** Ce que joue chaque touche enfoncée : on a pu changer d'octave ou de bras depuis. */
  private readonly tenues = new Map<string, () => void>();

  /** Rend vrai si elle est prise : la page n'en fait alors rien d'autre. */
  enfoncer(e: KeyboardEvent): boolean {
    if (e.key.startsWith('Arrow')) laMain.fleche = true;
    for (const p of [...ecran.parDessus.toReversed(), ecran.lieu, ecran.droite, ecran.bas])
      if (p?.touche?.(e) === true) return true;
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
      case 'Enter': {
        const taper = ecran.cibles.findLast((c) => c.taper !== undefined)?.taper;
        if (taper !== undefined && !e.repeat) taper();
        return taper !== undefined;
      }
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
    if (e.key.startsWith('Arrow')) laMain.fleche = false;
    this.tenues.get(e.code)?.();
    this.tenues.delete(e.code);
    // macOS ne dit pas qu'une touche se lève tant que ⌘ est tenue : on lâche tout avec elle.
    if (e.key === 'Meta') this.toutLacher();
  }
  toutLacher(): void {
    laMain.fleche = false;
    this.tenues.clear();
    atelier.jeu.toutLacher();
  }

  private jouer(code: string, repetee: boolean): boolean {
    if (bureau.place === 0) return false;
    const { jeu, piste } = atelier;
    const quoi = quoiJouer(piste);
    const premier = touches.premiere(piste);
    const octave = quoi === 'touches' ? octaveDeLaTouche(code, premier) : null;
    if (octave !== null) {
      touches.partirDe(piste, octave);
      return true;
    }
    const n = quoi === 'touches' ? noteDeLaTouche(code, premier) : futDeLaTouche(code);
    if (n === null) return false;
    const degre = quoi === 'degres' ? lesSept(piste, atelier.joue ? lePas() : null).degres[n] : undefined;
    if (quoi === 'degres' && degre === undefined) return false;
    if (repetee || this.tenues.has(code)) return true;
    if (quoi === 'futs' || quoi === 'tranches') {
      jeu.frapper(piste, n, VELOCITE);
      this.tenues.set(code, () => jeu.lever(n));
    } else this.tenues.set(code, tenirLesNotes(piste, degre?.notes ?? [n], VELOCITE));
    return true;
  }
}
export const clavier = new Clavier();
