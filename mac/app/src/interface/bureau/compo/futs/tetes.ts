// Devant chaque ligne d'un kit (S805) : le nom du fût, son son dessous, sa petite onde telle que le moteur la rend, M, S,
// et un témoin qui s'allume à sa frappe. Serré, l'onde part la première, puis le nom du son ; M et S restent (loi.ts).
// Cliquer un nom ou son onde choisit le fût et le frappe ; glisser passe de l'un à l'autre ; le bouton droit le coupe.
import { FUTS, NOMBRES } from '../../../../gen/registre';
import { sonDuFut, type Piste, type Projet, type Reglages } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { ondes } from '../../../etat/ondes.svelte';
import { colonnesDe, formeDuSon } from '../../../modes/zones/futs/petite';
import { bureau } from '../../etat.svelte';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, couleurDuBras, coupe, court, FAIBLE, grain, lib, barre, MOT, mot, rond, trait, type Teinte } from '../../traits'; // prettier-ignore
import { entendreUnFut } from '../entendre';
import { depot, entendus, futsVises } from './commun';
import { eclat, MS, NOM, NOM_SEUL, ONDE, TEMOIN, tetesDans, type Temoin } from './loi';

const montre = (): Projet => atelier.essai ?? atelier.projet;

// --- Le son d'un fût ------------------------------------------------------------------------------------------------

/** Le chercher compare le fût à tous ceux de la carte : une fois par fût, tant que le morceau ne le change pas. */
const sons = new WeakMap<object, { readonly piste: string; readonly nom: string }>();
function nomDuSon(p: Projet, tranche: number, f: number): string {
  const piste = p.pistes[tranche];
  const fut = piste?.futs[f];
  if (piste === undefined || fut === undefined) return '';
  const deja = sons.get(fut);
  if (deja?.piste === piste.son.nom) return deja.nom;
  const nom = court(sonDuFut(p, tranche, f).nom, 16);
  sons.set(fut, { piste: piste.son.nom, nom });
  return nom;
}

const formes = new WeakMap<Reglages, Reglages>();
function formeDe(r: Reglages): Reglages {
  let f = formes.get(r);
  if (f === undefined) formes.set(r, (f = formeDuSon(r)));
  return f;
}
const VIDE: Reglages = {};

/** La frappe la plus forte du fût, en colonnes : un kick long, un charley sec. */
function uneOnde(
  { E }: Contexte,
  piste: Piste,
  f: number,
  x: number,
  m: number,
  demi: number,
  n: number,
  teinte: Teinte | null,
): void {
  const colonnes = colonnesDe(ONDE * 1.5);
  const o = ondes.de(f, formeDe(piste.futs[f]?.reglages ?? VIDE), {
    place: `tête ${atelier.piste} ${f}`,
    tranche: atelier.piste,
    colonnes,
  });
  if (o === null) return trait(E, [[x, m], [x + ONDE - 4, m]], FAIBLE, { gras: 0.6 }); // prettier-ignore
  const pas = (ONDE - 4) / o.colonnes;
  const points: [number, number][] = [];
  for (let i = 0; i < o.colonnes; i++) {
    const [bas, haut] = [o.points[2 * i] ?? 0, o.points[2 * i + 1] ?? 0];
    const u = x + (i + 0.5) * pas;
    // Un son éteint reste un trait au milieu.
    points.push([u, m - (haut / 127) * demi], [u, m - (Math.min(bas, haut - 1) / 127) * demi]);
  }
  trait(E, points, n, { teinte, gras: 0.6 });
}

// --- Les têtes ------------------------------------------------------------------------------------------------------

function basculer(f: number, id: 'fut_jeu.muet' | 'fut_jeu.solo'): void {
  const adresse = { tranche: atelier.piste, rang: f, id } as const;
  atelier.regler(adresse, atelier.valeur(adresse) === 0 ? 1 : 0);
}

/** M ou S d'un fût : toujours là ; allumé, il est blanc et souligné. */
function bascule(
  X: Contexte,
  x: number,
  y: number,
  h: number,
  lettre: 'M' | 'S',
  la: boolean,
  teinte: Teinte | null,
): void {
  const m = y + h / 2;
  mot(X.E, x + MS / 2, m - 3.2, lettre, { z: 1.25, a: 'c', n: la ? BLANC : MOT, teinte: la ? teinte : null });
  if (la) trait(X.E, [[x + MS / 2 - 4, m + 5.5], [x + MS / 2 + 4, m + 5.5]], BLANC, { teinte, gras: 1.1 }); // prettier-ignore
}

export function lesFuts(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const t = tetesDans(l);
  const r = h / NOMBRES.futs;
  const p = montre();
  const piste = p.pistes[atelier.piste];
  if (piste === undefined) return;
  const vises = futsVises();
  const oui = entendus(piste);
  const teinte = couleurDuBras(bureau.place);
  const large = t.son ? NOM : NOM_SEUL;
  // Deux lignes de mots demandent quatorze unités et demie ; en dessous, le nom du fût seul.
  const deux = t.son && r >= 14.5;
  const sous = (y: number): number => Math.min(Math.max(Math.floor(y / r), 0), NOMBRES.futs - 1);
  const auDessous = depot(sous);
  for (let f = 0; f < NOMBRES.futs; f++) {
    const [y, m] = [f * r, (f + 0.5) * r];
    const la = f === futs.choisi || vises.includes(f);
    const entend = oui[f] === true;
    const nom = coupe(court(FUTS[f]?.[0] ?? ''), large - 2, 1.25);
    const ecrire = entend ? lib : barre;
    ecrire(E, 0, deux ? m - 7 : m - 3.2, nom, { n: la ? BLANC : entend ? MOT : FAIBLE, z: 1.25 });
    if (deux) lib(E, 0, m + 1, coupe(nomDuSon(p, atelier.piste, f), large - 2, 1.25), { n: la ? CLAIR : FAIBLE, z: 1.25 }); // prettier-ignore
    if (t.onde) uneOnde(X, piste, f, large, m, Math.min(r / 2 - 2, 6), !entend ? FAIBLE : la ? BLANC : CLAIR, entend ? teinte : null); // prettier-ignore

    const muet = atelier.valeur({ tranche: atelier.piste, rang: f, id: 'fut_jeu.muet' }) !== 0;
    const seul = atelier.valeur({ tranche: atelier.piste, rang: f, id: 'fut_jeu.solo' }) !== 0;
    bascule(X, t.ms, y, r, 'M', muet, null);
    bascule(X, t.ms + MS, y, r, 'S', seul, teinte);
  }

  X.cible(-4, 0, t.ms + 4, h, {
    nom: 'fûts',
    nue: true,
    // Cliquer le choisit et le frappe ; glisser passe de l'un à l'autre.
    suivre(_, v, debut) {
      const f = sous(v);
      if (!debut && f === futs.choisi) return;
      futs.choisir(f);
      entendreUnFut(atelier.piste, f);
    },
    // Le bouton droit le coupe, ou le rend.
    droit: (g) => basculer(sous(g.y), 'fut_jeu.muet'),
    ...auDessous,
  });
  // Après, donc par-dessus le bord de « fûts » : M et S se cliquent, un fichier lâché dessus va au fût.
  for (let f = 0; f < NOMBRES.futs; f++) {
    const y = f * r;
    const dessus = depot(() => f);
    X.cible(t.ms, y, MS, r, { nom: `couper fût ${f + 1}`, faire: () => basculer(f, 'fut_jeu.muet'), ...dessus });
    X.cible(t.ms + MS, y, MS, r, { nom: `seul fût ${f + 1}`, faire: () => basculer(f, 'fut_jeu.solo'), ...dessus });
  }
}

// --- Les témoins ----------------------------------------------------------------------------------------------------

const vus = new Map<number, Temoin[]>();
function temoinsDe(tranche: number): Temoin[] {
  let l = vus.get(tranche);
  if (l === undefined) vus.set(tranche, (l = Array.from({ length: NOMBRES.futs }, () => ({ vu: -200, sommet: -200 }))));
  return l;
}
/** Dans une zone à part : le moteur dit les niveaux trente fois par seconde, et elle seule se redessine. */
export function temoins(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const r = h / NOMBRES.futs;
  const niveaux = atelier.niveaux.futs[atelier.piste];
  const teinte = couleurDuBras(bureau.place);
  const memoire = temoinsDe(atelier.piste);
  const cx = Math.min(l, TEMOIN) / 2;
  for (let f = 0; f < NOMBRES.futs; f++) {
    const m = (f + 0.5) * r;
    const t = memoire[f];
    const e = t === undefined ? 0 : eclat(t, niveaux?.[f] ?? -200);
    rond(E, cx, m, 2.4, e > 0 ? BLANC : FAIBLE, { teinte: e > 0 ? teinte : null, gras: 0.7 });
    if (e > 0) grain(E, cx, m, 6 + 9 * e, 1.2 + 1.2 * e, teinte);
  }
}
