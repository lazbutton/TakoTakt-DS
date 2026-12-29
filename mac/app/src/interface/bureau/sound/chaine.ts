// La chaîne d'un bras : de sa ligne, à gauche, le son se déroule. Une vignette par étape, posée sur le fil ; son nom dessous.
// Cliquer y va ; un effet se tire de côté pour se ranger, se double-clique pour s'éteindre. + en choisit un de plus.
import type { Projet } from '../../../modele';
import { dessinDeLaPlace } from '../../bras/sound/chaine';
import { dessinDe, type Dessin } from '../../bras/sound/montre';
import { ECRANS, type Ecran } from '../../pupitre/ecrans/tous.js';
import { estAllume, PLACES } from '../../etabli/pieces/chaine/loi';
import { atelier } from '../../etat/atelier.svelte';
import { poserUnDessin } from '../dessin';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import { dessinDuGroupe } from '../panneaux/reglage/groupe';
import { BLANC, choix, CLAIR, coupe, couleurDuBras, court, FAIBLE, grain, MOT, plus, trait, voile } from '../traits';
import { emplacementDe, groupeDe, nomDeLEtape, pris, type Etape } from './etapes';
import { montre, son } from './etat.svelte';
import { filDe, onduler, VIGNETTE, type PlaceDeSound } from './place';

/** Une étape prend au plus cela ; à douze, elles se serrent. */
const LARGE = 104;
/** Ce que le fil ondule au plus fort, en unités, et à partir de quel niveau il ne bouge plus davantage. */
const [ONDE, FORT] = [5, 0.3];

/** Les dessins d'un morceau ne changent pas : une étape ne le cherche qu'une fois. */
const VUS = new WeakMap<Projet, Map<string, Dessin | null>>();
/** Ce que montre une étape de loin : son premier dessin, sans rien d'allumé. */
function vignette(p: Projet, tranche: number, etape: Etape): Dessin | null {
  let ceux = VUS.get(p);
  if (ceux === undefined) VUS.set(p, (ceux = new Map()));
  const cle = `${tranche} ${etape}`;
  let d = ceux.get(cle);
  if (d === undefined) {
    d = deLoin(p, tranche, etape);
    ceux.set(cle, d);
  }
  return d;
}

function deLoin(p: Projet, tranche: number, etape: Etape): Dessin | null {
  const i = emplacementDe(etape);
  // Le kit entier : ses huit verres. Le fût a son dessin à lui.
  if (etape === 'kit') return dessinDe(p, { tranche, rang: 0, id: 'fut_couleur.volume' });
  const d =
    i !== null
      ? dessinDeLaPlace(p, tranche, i)
      : dessinDuGroupe(groupeDe({ tranche, etape, page: 0, fut: 0 }, p).lire(p), null);
  if (d === null || ECRANS[d.page.ecran] === undefined) return d;
  // Un dessin épuré (bras/sound/epure.ts) écrit lui-même ses mots : de loin, c'est celui du Pupitre, muet et sans cadre.
  return { page: d.page, dessin: muet(d.page.ecran) };
}

/** Un dessin du Pupitre sans un mot ni un cartouche (un cadre de huit points de haut, d'un seul trait). */
function muet(nom: string): Ecran {
  const e = ECRANS[nom] as Ecran;
  return {
    FICHE: e.FICHE,
    dessiner(T, etat, t) {
      const trait = T.trait.bind(T);
      T.trait = (P, ...reste) => (P.length === 5 && Math.abs((P[2]?.[1] ?? 0) - (P[1]?.[1] ?? 0)) === 8 && P[0]?.[1] === P[1]?.[1] ? T : trait(P, ...reste)); // prettier-ignore
      try {
        e.dessiner(T, { ...e.FICHE.repos, ...etat, nom: '' }, t);
      } finally {
        // Le sien, posé par-dessus celui de sa classe.
        delete (T as { trait?: typeof T.trait }).trait;
      }
    },
  };
}

/** Le fil, dans les unités de la fenêtre : chaque zone qu'il traverse le trace, et n'en montre que sa part. */
function leFil(X: Contexte, L: PlaceDeSound, x: number, y: number): void {
  const force = X.joue ? Math.min(X.niveau(atelier.piste) / FORT, 1) * ONDE : 0;
  X.dans(-x, -y, (Y) =>
    trait(Y.E, onduler(filDe(L), force, X.joue ? X.pas : 0), CLAIR, {
      teinte: couleurDuBras(bureau.place),
      gras: 1.1,
    }),
  );
}
export const filHorsDElle = (L: PlaceDeSound): readonly Zone[] =>
  (
    [
      ['le fil monte', L.montee],
      ['le fil descend', L.descente],
    ] as const
  ).map(([nom, b]) => ({
    nom,
    ...b,
    dessiner: (X) => leFil(X, L, b.x, b.y),
  }));

export const laChaine = (L: PlaceDeSound): Zone => ({
  nom: 'la chaîne',
  ...L.chaine,
  dessiner(X, l, h) {
    const { E } = X;
    const p = montre();
    const { piste: tranche } = atelier;
    leFil(X, L, L.chaine.x, L.chaine.y);
    const { etapes, etape } = son;
    const effets = pris(p, tranche);
    const w = Math.min(LARGE, l / (etapes.length + 1));
    const z = Math.min(VIGNETTE, (w - 8) / 128);
    const sol = L.sol - L.chaine.y;
    const teinte = couleurDuBras(bureau.place);
    const debut = etapes.length - effets.length;
    for (const [k, e] of etapes.entries()) {
      const [x, cx] = [k * w, (k + 0.5) * w];
      const la = e === etape && son.choix !== 'ajouter';
      const i = emplacementDe(e);
      const eteint = i !== null && !estAllume(p, tranche, i);
      const d = vignette(p, tranche, e);
      if (d !== null)
        voile(
          E,
          la ? 1 : eteint ? 0.25 : 0.6,
          () =>
          poserUnDessin(X, { ...d.page, molette: -1, ...(d.dessin === undefined ? {} : { sien: d.dessin }) }, cx - 64 * z, sol - 7 - 64 * z, z, { bord: 0, muet: true }), // prettier-ignore
        );
      grain(E, cx, sol, la ? BLANC : MOT, la ? 1.8 : 1.1, la ? teinte : null);
      choix(E, cx, sol + 10, coupe(court(nomDeLEtape(p, tranche, e), 20), w - 4, 1.35), la, {
        z: 1.35,
        teinte,
        n: eteint ? FAIBLE : MOT,
        barree: eteint,
      });
      const ici = { nom: `étape ${e}`, faire: () => son.aller(e) };
      if (i === null) X.cible(x, 0, w, h, ici);
      else
        X.cible(x, 0, w, h, {
          ...ici,
          curseur: 'pointer',
          double: () => son.basculer(i),
          // Il prend la place qu'il survole, et les autres se poussent.
          glisser: (_, __, g) => {
            if (son.etape !== e && emplacementDe(son.etape) === null) son.aller(e);
            son.ranger(Math.min(Math.max(Math.floor(g.x / w) - debut, 0), effets.length - 1), g.numero);
          },
          prendre: () => son.aller(e),
        });
    }
    if (effets.length >= PLACES) return;
    const cx = (etapes.length + 0.5) * w;
    E.vider(cx - 10, sol - 9, 20, 18);
    plus(E, cx, sol, son.choix === 'ajouter' ? BLANC : CLAIR, 6);
    X.cible(cx - Math.min(26, w / 2), 0, Math.min(52, w), h, {
      nom: 'un effet de plus',
      faire: () => son.choisir('ajouter'),
    });
  },
});
