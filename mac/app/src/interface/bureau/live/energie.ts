// LIVE, sous les scènes, quand il y a la batterie : ce que la scène qu'on entend ajoute à son énergie, ce que la main y ajoute
// en ce moment, et le fill qu'on tient. La première s'écrit au morceau ; les deux autres se jouent, rien n'en reste écrit.
// C'est le seul kit que le moteur mène ainsi (modele/futs/jeu.ts) : sans elle, la rangée n'y est pas.
import { aUnePiste, auMorceau, BATTERIE, ENERGIE_MAX } from '../../../modele';
import { laScene } from '../../bras/scenes/jeu.svelte';
import { dessinDe, montrer, regler } from '../../bras/sound/montre';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { LIVE as T } from '../../textes/bureau-live';
import { TAPER } from '../../textes/bureau-taper';
import { AIMANT, direLEnergie, tenirUnFill } from '../compo/energie';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import type { Groupe } from '../panneaux/reglage/groupe';
import { dessinerUneLigne, HAUTEUR, poserUneLigne } from '../panneaux/reglage/ligne';
import { ouvrirLeChamp } from '../taper';
import { couleurDuBras } from '../traits';

export const ENERGIE = 42;
export const aUneEnergie = (): boolean => aUnePiste(atelier.projet, BATTERIE);
const [LARGE, TENIR] = [92, 110] as const;
/** Le chemin de la souris pour toute la course, en unités. */
const COURSE = 90;

const DE_LA_SCENE = 'scene.energie';
const deLaScene = (k: number): Groupe => ({
  lire(p) {
    const dessin = dessinDe(p, { tranche: BATTERIE, rang: 0, id: 'motif.energie' });
    const m = montrer(p, auMorceau(DE_LA_SCENE, k), { nom: T.deLaScene, dessin });
    const v = enEnergie(m.place);
    return [
      {
        ...m,
        id: DE_LA_SCENE,
        dit: direLEnergie(v),
        ecrire(place, depart) {
          if (depart !== undefined && place === depart.place) return m.ecrire(place, depart);
          const vers = aimantee(enEnergie(place));
          return vers === v ? null : regler(m.adresse, vers);
        },
      },
    ];
  },
});
const enEnergie = (place: number): number => Math.round(ENERGIE_MAX * (2 * place - 1));
const aimantee = (v: number): number => (Math.abs(v) <= AIMANT ? 0 : v);

/** Ce que la main ajoute, tout de suite : un geste joué n'attend pas son lot. */
function alaMain(v: number): void {
  live.energie = Math.min(Math.max(v, -ENERGIE_MAX), ENERGIE_MAX) / ENERGIE_MAX;
  magasin.presser();
}
const A_LA_MAIN = 'live.energie';
function laMain(X: Contexte, x: number, h: number): void {
  const v = Math.round(live.energie * ENERGIE_MAX);
  const la = bureau.croix === A_LA_MAIN;
  const ligne = { id: A_LA_MAIN, nom: T.alaMain, choix: null, place: (live.energie + 1) / 2, centre: 0.5, dit: direLEnergie(v), vain: false }; // prettier-ignore
  dessinerUneLigne(X, x, (h - HAUTEUR) / 2, LARGE, ligne, couleurDeLaBatterie());
  X.cible(x, 0, LARGE, h, {
    nom: `réglage ${A_LA_MAIN}`,
    curseur: 'ew-resize',
    nue: la,
    molette: true,
    valeur: () => live.energie * ENERGIE_MAX,
    faire: () => void (bureau.croix = A_LA_MAIN),
    double() {
      bureau.croix = A_LA_MAIN;
      alaMain(0);
    },
    glisser(d, v0) {
      bureau.croix = A_LA_MAIN;
      alaMain(aimantee(Math.round(v0 + (d * 2 * ENERGIE_MAX) / COURSE)));
    },
    ...(la
      ? {
          taper: () =>
            ouvrirLeChamp(
              A_LA_MAIN,
              { texte: String(v), unite: '', bornes: TAPER.bornes(`-${ENERGIE_MAX}`, `+${ENERGIE_MAX}`) },
              (texte) => {
                // prettier-ignore
                const n = Number.parseFloat(texte.replace(',', '.'));
                if (Number.isFinite(n)) alaMain(Math.round(n));
              },
            ),
        }
      : {}),
  });
}
const couleurDeLaBatterie = () => couleurDuBras(atelier.placeDe(BATTERIE) ?? 1);

export function energie(X: Contexte, _: number, h: number): void {
  const g = deLaScene(laScene());
  for (const m of g.lire(atelier.projet)) if (m !== null) poserUneLigne(X, -4, 0, m, g, { teinte: couleurDeLaBatterie(), l: LARGE, h }); // prettier-ignore
  laMain(X, LARGE, h);
  tenirUnFill(X, 2 * LARGE + 14, TENIR, h, { tenu: live.fill !== null, teinte: couleurDeLaBatterie() });
}
