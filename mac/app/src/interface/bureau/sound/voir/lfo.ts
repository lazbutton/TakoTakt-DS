// Les quatre LFO, l'un sous l'autre : leur onde qui avance, le point là où ils en sont d'après le moteur, et ce qu'ils visent. D'un
// LFO sans fil, le moteur ne dit rien : calé sur le morceau, il avance quand même avec lui ; libre, il reste immobile.
import { dessinDe, valeurDe, type Projet } from '../../../../modele';
import { teteDuLfo } from '../../../ecrans/modulation/sources';
import { atelier } from '../../../etat/atelier.svelte';
import { LFOS } from '../../../etabli/sections/sound/etapes/motion/liens';
import { hertz, tempsDe } from '../../../etabli/sections/sound/etapes/motion/lfo';
import { VOIR as T } from '../../../textes/compose-voir';
import { calme } from '../../mouvement';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, coupe, ETEINT, FAIBLE, grain, largeurMot, lib, trait } from '../../traits';
import { montre, son } from '../etat.svelte';
import { menes, type Mene } from '../liens';
import { allerVoir, type Aller } from './aller';
import { autour, TITRE, titre } from './communs';
import { ondeDuLfo } from './loi';
import { regarder } from './regarder.svelte';

/** Au-delà, en tours par seconde, une onde qui défile ne se lit plus : c'est le point qui court. */
const VITE = 3;
const Z = 1.35;
const signe = (q: number): string => (q > 0 ? `+${q}` : String(q));
/** « CUTOFF +25 », et combien d'autres ; sans la place de le dire, combien en tout. */
export function viseur(mene: readonly Mene[], place: number): string {
  const [un, ...autres] = mene;
  if (un === undefined) return T.rien;
  const premier = `${un.nom.toUpperCase()} ${signe(un.quantite)}`;
  if (autres.length === 0) return coupe(premier, place, Z);
  const tout = `${premier}  ${T.deplus(autres.length)}`;
  return largeurMot(tout, Z) <= place ? tout : T.combien(mene.length);
}

export function lesLfo(X: Contexte, l: number, h: number, aller: Aller = allerVoir): void {
  const { tranche } = son;
  regarder({ sondes: tranche });
  titre(X, l, T.lfo);
  const p = montre();
  const r = (h - TITRE) / LFOS.length;
  const w = Math.min(l * 0.38, 130);
  const ligne = autour(l);
  LFOS.forEach((_, i) => {
    X.dans(0, TITRE + i * r, (Y) => un(Y, p, tranche, i, l, r, w));
    X.cible(ligne.x, TITRE + i * r, ligne.l, r, {
      nom: `voir lfo ${i + 1}`,
      curseur: 'pointer',
      faire: () => aller({ etape: 'lfo', page: i, id: `lfo${i + 1}.vitesse@0` }),
    });
  });
}
function un(X: Contexte, p: Projet, tranche: number, i: number, l: number, r: number, w: number): void {
  const { E } = X;
  const lfo = LFOS[i];
  const sien = p.pistes[tranche]?.son;
  if (lfo === undefined || sien === undefined) return;
  const mene = menes(p, tranche, lfo);
  const m = r / 2;
  const la = son.etape === 'lfo' && son.page === i;
  lib(E, 0, m - 3.5, String(i + 1), { n: la ? BLANC : CLAIR, z: 1.4 });
  const t = tempsDe(p, tranche, lfo);
  const dites = atelier.regards.modulations(tranche);
  // Le pas ne se lit que s'il sert : il refait la vue à chaque image.
  const suivi = (dites?.phases[i] ?? null) !== null;
  const tete = teteDuLfo(dites, i + 1, t, !suivi && X.joue && t.synchro ? X.pas : null);
  const { onde, point } = ondeDuLfo({
    forme: valeurDe(p, { tranche, rang: 0, id: `${lfo}.forme` }),
    dessin: dessinDe(sien, lfo),
    place: tete?.place ?? null,
    valeur: tete?.valeur ?? null,
    seul: t.depart === 3,
    fige: calme() || hertz(t) > VITE,
  });
  const [x0, haut] = [12, Math.min(r / 2 - 3, 11)];
  const sert = mene.length > 0;
  trait(E, [[x0, m], [x0 + w, m]], ETEINT, { gras: 0.5 }); // prettier-ignore
  trait(E, onde.map(([x, v]) => [x0 + x * w, m - v * haut] as const), sert ? CLAIR : FAIBLE, { teinte: sert ? son.teinte : null, gras: 0.85 }); // prettier-ignore
  if (point !== null) grain(E, x0 + point[0] * w, m - point[1] * haut, sert ? BLANC : CLAIR, 1.9);
  const u = x0 + w + 10;
  lib(E, u, m - 3.5, viseur(mene, l - u), { n: sert ? CLAIR : FAIBLE, z: Z });
}
