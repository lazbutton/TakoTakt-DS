// La pieuvre, à gauche de la console : elle tient chaque piste d'un bras. Le bras choisi est blanc, et elle le regarde ; un
// bras coupé se range ; sa main tombe sur la piste quand elle joue, et le bras grossit avec le niveau ; elle bat avec la
// grosse caisse ; elle regarde ce qu'on touche ; une demi-minute sans rien, et elle s'endort. La toucher choisit un bras.
//
// À l'arrêt rien ne tourne : un geste la fait vivre (veille.svelte.ts), la lecture aussi, et elle se fige entre les deux.
// « Réduire les animations » l'immobilise. Ce que l'app annonce passe sur elle un instant, comme dans la colonne.
import { battement } from '../../../etabli/battement.svelte';
import { briques } from '../../../etabli/briques.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { dessinerA, frappe, TEMPO } from '../../../pupitre/morceau';
import { ICI, poserUnDessin } from '../../dessin';
import { bureau } from '../../etat.svelte';
import { bras, calme, EVEIL, pincer, RANGE, trace, tracer, vers } from '../../mouvement';
import { heure } from '../../mouvement/registre';
import type { Contexte, Zone } from '../../page';
import { BRAS_MAX } from '../../place';
import { couleurDuBras } from '../../traits';
import type { Piece } from '../piece';
import { ligneDeCompose, type PlaceDeCompose } from '../place';
import { niveauDe } from '../console/niveau';
import { vue } from '../console/vue.svelte';
import { cligne, COU, coupDe, MAIN, pose, RAYON, regardVers, YEUX } from './loi';
import { regard, tete } from './tete';
import { ELLE, GESTE, veille } from './veille.svelte';

/** Ses bras se déroulent à l'ouverture, l'un après l'autre. */
const OUVRE = 'elle ouvre ses bras';
/** La grosse caisse, chez les dessins ; entre deux cordes que pince le départ de la lecture, en millisecondes. */
const [CAISSE, ONDE] = [0, 55] as const;
/** Ce que l'app annonce : sa taille, en unités par point de dalle. */
const ANNONCE = 1.25;
let ouverte = false;
let jouait = false;

/** La lecture part : une onde descend les traits des bras. */
function partir(joue: boolean): void {
  if (joue && !jouait)
    for (let i = 0; i < atelier.places.length; i++) setTimeout(() => pincer(`rang ${i + 1}`, 0.9), i * ONDE);
  jouait = joue;
}
/** Depuis quand la grosse caisse a frappé, en secondes, en lecture. */
function depuisLaCaisse(): number {
  const tempo = battement.allure * TEMPO;
  if (tempo <= 0) return Infinity;
  dessinerA(0, atelier.piste);
  return (frappe(CAISSE, 0).age * 15) / tempo;
}

function elle(C: PlaceDeCompose): (X: Contexte, l: number, h: number) => void {
  return (X, l, h) => {
    veille.suivre();
    void X.age(ELLE, GESTE);
    if (!ouverte) {
      ouverte = true;
      tracer(OUVRE, BRAS_MAX, EVEIL);
    }
    partir(X.joue);
    const fige = calme();
    const { lignes } = vue;
    const n = heure();
    const dort = vers(X, 'elle dort', veille.dort && !X.joue ? 1 : 0, 0.5);
    const coup = X.joue && !fige ? coupDe(depuisLaCaisse()) : 0;
    const P = pose(coup, dort, fige ? 0 : Math.sin(n * 1.3));
    const cou = { x: COU.x, y: COU.y + P.y };

    // Ses bras, le choisi devant.
    const choisi = lignes.findIndex((b) => b.t === atelier.piste);
    const ligneDe = (i: number): { readonly y: number; readonly h: number } | null =>
      ligneDeCompose(C, i, i === choisi);
    const ordre = lignes.map((b, i) => ({ b, i })).sort((p, q) => Number(p.i === choisi) - Number(q.i === choisi));
    for (const { b, i } of ordre) {
      // La carte repliée n'en montre qu'un : elle tient les autres serrés contre elle.
      const la = ligneDe(i);
      const ou = la ?? ligneDe(choisi);
      if (ou === null) continue;
      const y = vers(X, `bras de ${b.t}`, ou.y - C.poulpe.y + ou.h / 2 - 0.5, 0.05);
      const long = vers(X, `long de ${b.t}`, b.entend && la !== null ? 1 : RANGE, 0.16) * trace(X, OUVRE, i, EVEIL);
      const niveau = niveauDe(X, 'bras', b.t);
      bras(X, cou, { x: MAIN, y }, { niveau, long, rang: i, combien: lignes.length, la: i === choisi, teinte: couleurDuBras(i + 1) }); // prettier-ignore
    }

    // Sa tête passe devant. Elle regarde ce qu'on touche, sinon le bras choisi.
    const touche = fige ? null : veille.regarde;
    const yChoisi = ligneDe(choisi);
    const cible =
      touche !== null
        ? { x: touche.x - C.poulpe.x, y: touche.y - C.poulpe.y }
        : { x: MAIN + 50, y: yChoisi === null ? COU.y : yChoisi.y - C.poulpe.y + yChoisi.h / 2 };
    const r = regardVers(cible.x - COU.x, cible.y - (COU.y - YEUX));
    const du = vers(X, 'elle regarde u', r.du, 0.09);
    const dv = vers(X, 'elle regarde v', r.dv, 0.09);
    // Les dessins comptent au milieu des points de leur dalle.
    const T = X.E.vueDeDessin({ z: 1 });
    const corps = { x: cou.x - 0.5, y: cou.y - 0.5, r: RAYON, ex: P.ex, ey: P.ey };
    const contour = tete(corps, 30);
    T.cacher(contour);
    T.trait(contour, 15);
    regard(T, corps, dort > 0.5 || (X.joue && !fige && cligne(n)) ? 'clos' : 'ouverts', { du, dv });
    T.finir();

    X.cible(0, 0, l, h, {
      nom: 'elle',
      nue: true,
      suivre: (_, y) => {
        // Sur sa tête, elle regarde, et c'est tout.
        const i = Math.floor((y - (C.carte.y - C.poulpe.y)) / C.r);
        const t = C.replie || i < 0 ? undefined : atelier.places[Math.min(i, atelier.places.length - 1)];
        if (t !== undefined && t !== atelier.piste) bureau.choisir(t);
      },
    });
  };
}
/** Ce qui s'annonce : sur elle, le temps de le dire, et ce qu'il couvre se touche toujours. */
function annonce(X: Contexte, l: number, h: number): void {
  void briques.passage;
  if (briques.sur(ICI) === null) return;
  X.E.vider(0, 0, l, h);
  poserUnDessin(X, null, 0, 0, ANNONCE, { annonces: true });
}

export const piece: Piece = {
  zones(C): readonly Zone[] {
    const { x, y } = C.poulpe;
    return [
      { nom: 'elle', ...C.poulpe, air: [8, 0, 1, 0], dessiner: elle(C) },
      { nom: 'ce qu’elle dit', x, y, l: 128 * ANNONCE, h: 64 * ANNONCE, dessus: true, dessiner: annonce },
    ];
  },
};
