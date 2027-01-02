// Un son de la bande, tiré sur un bras : il le lui donne. Le lâcher trouve le bras sous la souris, dans la console comme sur la
// carte ; si l'une des deux l'a déjà pris (compose.tire), il n'y a plus rien à faire ici.
import { aUnKit } from '../../../../modele';
import { prendre } from '../../../bras/sound/prendre';
import type { Entree } from '../../../ecrans/sonotheque/catalogue';
import { atelier } from '../../../etat/atelier.svelte';
import { gardes } from '../../banque/gardes.svelte';
import { nomDe } from '../../banque/liste';
import { compose, type Tire } from '../etat.svelte';
import { ligneDeCompose, type PlaceDeCompose } from '../place';
import { BLANC, court, mot } from '../../traits';
import type { Point } from '../../souris';

class SonTire {
  /** Où est la souris, en unités de la fenêtre ; null : on ne tire rien. */
  ou = $state.raw<Point | null>(null);
  private tire: Tire | null = null;
  /** Où sont les bras, la dernière fois que la page s'est rangée. */
  place: PlaceDeCompose | null = null;
  /** Où est la liste d'où il part. */
  noms: Point = { x: 0, y: 0 };

  /** « p » : la souris, dans la liste. « rendre » : ce qu'on essayait s'en va avant qu'un bras prenne celui-ci. */
  mener(e: Entree, p: Point, rendre: () => void): void {
    this.ou = { x: this.noms.x + p.x, y: this.noms.y + p.y };
    if (this.tire !== null) return;
    this.tire = {
      sorte: 'son',
      dessiner: (X, x, y) => void mot(X.E, x + 10, y - 5, court(nomDe(e), 24), { n: BLANC, z: 1.6 }),
      lacher({ tranche }) {
        // Un kit ne prend que des kits ; une boucle n'a pas de son.
        if (tranche === null || atelier.projet.pistes[tranche] === undefined || aUnKit(atelier.projet, tranche)) return;
        rendre();
        gardes.noter(e.son.id);
        void prendre(e, tranche);
      },
    };
    compose.tire = this.tire;
  }
  lacher(annule: boolean): void {
    const { tire, ou } = this;
    this.tire = null;
    this.ou = null;
    if (tire === null || compose.tire !== tire) return;
    compose.tire = null;
    if (!annule && ou !== null) tire.lacher({ section: null, tranche: this.brasSous(ou) });
  }
  private brasSous({ x, y }: Point): number | null {
    const C = this.place;
    if (C === null || x < C.poulpe.x || x > C.carte.x + C.carte.l) return null;
    const la = atelier.places.find((t, i) => {
      const r = ligneDeCompose(C, i, t === atelier.piste);
      return r !== null && y >= r.y && y < r.y + r.h;
    });
    return la ?? null;
  }
}
export const sonTire = new SonTire();
