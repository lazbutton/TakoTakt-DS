// Un effet de la chaîne, tiré sur un autre bras : il s'y copie, avec ses réglages, au bout des siens. Tiré de côté, il se range
// dans sa chaîne (../../sound/chaine.ts) ; parti vers le haut, ou sorti d'elle, il est à qui le reçoit : la console et la carte
// le prennent par compose.tire.
import { ErreurOperation } from '../../../../modele';
import { effetDe } from '../../../etabli/pieces/chaine/loi';
import { atelier } from '../../../etat/atelier.svelte';
import type { Boite } from '../../place';
import type { Sortie } from '../../sound/chaine';
import { inserer } from '../../sound/effets';
import { nomDeLEffet } from '../../sound/etapes';
import { son } from '../../sound/etat.svelte';
import type { Geste, Point } from '../../souris';
import { BLANC, CLAIR, court, forme, largeurMot, mot } from '../../traits';
import { compose, type Tire } from '../etat.svelte';

/** Ce qu'il faut sortir de la chaîne pour la quitter, en unités. */
const DEHORS = 14;

/** L'effet de cet emplacement, copié au bout de la chaîne de « vers ». Rend faux : elle est pleine, ou c'est le même bras. */
export function copierLEffet(de: number, emplacement: number, vers: number): boolean {
  const p = atelier.projet;
  const effet = effetDe(p, de, emplacement);
  if (effet === null || de === vers || p.pistes[vers] === undefined) return false;
  const fait = inserer(p, vers, null, effet);
  if (fait === null) return false;
  try {
    atelier.faire(fait.operation);
  } catch (x) {
    // L'état d'un plug-in, de trop pour ce morceau : rien n'a changé.
    if (x instanceof ErreurOperation) return false;
    throw x;
  }
  return true;
}

class EffetTire implements Sortie {
  /** Où est la souris, en unités de la fenêtre ; null : on ne tire rien. */
  ou = $state.raw<Point | null>(null);
  private tire: Tire | null = null;
  /** Où est la chaîne, la dernière fois que la page s'est rangée. */
  chaine: Boite = { x: 0, y: 0, l: 0, h: 0 };

  mener(emplacement: number, g: Geste, h: number): boolean {
    const parti = this.tire !== null || g.sens === 'y' || g.y < -DEHORS || g.y > h + DEHORS;
    // L'écho, la réverbe et ALL gardent les leurs : ils n'ont pas de bras à côté d'eux.
    if (!parti || son.bus !== null) return false;
    this.ou = { x: this.chaine.x + g.x, y: this.chaine.y + g.y };
    if (this.tire === null) {
      son.derangerSous(g.numero);
      const de = son.tranche;
      const nom = court(nomDeLEffet(atelier.projet, de, emplacement).toUpperCase(), 24);
      this.tire = {
        sorte: 'effet',
        dessiner: (X, x, y) => {
          // Sous la souris, sur du noir : le nom du bras qu'on vise reste à lire au-dessus.
          const l = largeurMot(nom, 1.5) + 12;
          X.E.vider(x + 6, y + 8, l, 15);
          forme(X.E, x + 6, y + 8, l, 15, CLAIR);
          mot(X.E, x + 12, y + 11.8, nom, { n: BLANC, z: 1.5 });
        },
        lacher: ({ tranche }) => {
          if (tranche !== null) copierLEffet(de, emplacement, tranche);
        },
      };
      compose.tire = this.tire;
    }
    return true;
  }
  /** Personne ne l'a pris en route : il s'en va. */
  lacher(): void {
    if (this.tire !== null && compose.tire === this.tire) compose.tire = null;
    this.tire = null;
    this.ou = null;
  }
}
export const effetTire = new EffetTire();
