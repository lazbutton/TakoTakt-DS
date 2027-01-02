// PRINT dans SOUND (S642 à l'écran) : au bas du panneau, sous MAC, PHONE et DS. Un bras joué par un plugin s'imprime en
// boucles, que jouent ceux qui n'ont pas le plugin. Ce que le moteur en sait : atelier.impressions
// (../../../etat/impressions.svelte.ts). Un bras sans plugin s'entend partout : il n'y a rien à imprimer.
import { variationsDuBras, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import type { FinDImpression } from '../../../etat/impressions.svelte';
import { briques } from '../../../etabli/briques.svelte';
import { PAS } from '../../../textes/bras-pas';
import { GREFFONS } from '../../../textes/bureau-greffons';
import type { Contexte } from '../../page';
import { BLANC, bouton, court, ETEINT, FAIBLE, largeurMot, lib, MOT, mots, trait, type Teinte } from '../../traits';
import { greffes } from './etat.svelte';
import { aUnPlugin } from './loi';

const T = GREFFONS.imprimer;
const H = 24;
const PETIT = 1.25;
/** Ce que prend une lettre ; combien il en tient. */
const [PAR_LETTRE, LETTRES] = [13, 8] as const;

/** Ses variations, A à D et celles d'après qui servent : claires, un téléphone les joue telles quelles ; grises, une scène les
 * joue et elles ne sont pas imprimées : il y joue les voix du bras, sans le plugin. « x » : où elles commencent ; rend où elles
 * finissent. */
export function lesLettres(X: Contexte, x: number, y: number, p: Projet, tranche: number): number {
  const boucles = p.pistes[tranche]?.imprime?.boucles ?? [];
  const jouees = variationsDuBras(p, tranche);
  const imprimee = (v: number): boolean => boucles.some((b) => b.variation === v);
  const vues = PAS.lettres.map((_, v) => v).filter((v) => v < 4 || imprimee(v) || jouees.includes(v));
  const montrees = vues.slice(0, LETTRES);
  for (const [i, v] of montrees.entries())
    lib(X.E, x + i * PAR_LETTRE, y, PAS.lettres[v] ?? '', {
      n: imprimee(v) ? BLANC : jouees.includes(v) ? MOT : ETEINT,
    });
  return x + montrees.length * PAR_LETTRE;
}

/** Sa ligne : l'imprimer, où il en est, ce qu'on peut en faire, ou pourquoi il ne s'imprime pas. */
export function laLigne(X: Contexte, y: number, l: number, p: Projet, tranche: number, teinte: Teinte): void {
  const { E } = X;
  const { impressions } = atelier;
  const { enCours } = impressions;
  if (enCours?.tranche === tranche) {
    const part = Math.min(Math.max(enCours.part, 0), 1);
    lib(E, 8, y + H / 2 - 4, T.part(part), { n: BLANC });
    trait(E, [[8, y + H - 2], [l - 70, y + H - 2]], ETEINT); // prettier-ignore
    if (part > 0) trait(E, [[8, y + H - 2], [8 + (l - 78) * part, y + H - 2]], BLANC, { teinte, gras: 1.3 }); // prettier-ignore
    bouton(X, l - 60, y, 60, H, T.arreter, () => impressions.arreter(), { a: 'd', nom: 'arrêter l’impression' });
    return;
  }
  const etat = impressions.etat(tranche);
  if (etat === null && !aUnPlugin(p, tranche)) return;
  const libre = enCours === null;
  if (etat !== null) {
    const vieux = etat.perime || etat.manque.length > 0;
    const ecoute = impressions.ecoutes.includes(tranche);
    // On ne compare que ce qu'on a des deux côtés.
    const deux = ecoute || !impressions.joue(tranche);
    mots(
      X,
      8,
      y,
      H,
      [
        [T.refaire, libre ? () => void imprimer(tranche) : null, { n: vieux ? BLANC : MOT, nom: 'imprimer' }],
        [
          T.ecouter,
          deux ? () => impressions.ecouter(tranche, !ecoute) : null,
          { la: ecoute, nom: 'écouter l’imprimé' },
        ],
        [T.oter, libre ? () => retirer(tranche) : null, { nom: 'ôter l’imprimé' }],
      ],
      { z: 1.35, ecart: 14 },
    );
    return;
  }
  const { pourquoi, poids, place } = impressions.avant(tranche);
  const rate = greffes.rate?.tranche === tranche ? greffes.rate.raison : null;
  // Ce qui l'empêche est à sa place ; ce qui a raté une fois se retente.
  if (pourquoi !== null) return void lib(E, 8, y + H / 2 - 4, T.pourquoi[pourquoi], { n: FAIBLE });
  bouton(X, 0, y, largeurMot(T.faire, 1.35) + 16, H, T.faire, libre ? () => void imprimer(tranche) : null, { z: 1.35, n: BLANC, nom: 'imprimer' }); // prettier-ignore
  const dit = rate === null ? T.poids(poids, place) : T.pourquoi[rate];
  lib(E, l - largeurMot(dit, PETIT), y + H / 2 - 3, dit, { n: FAIBLE, z: PETIT });
}

async function imprimer(tranche: number): Promise<void> {
  greffes.rate = null;
  // On compare au plugin d'aujourd'hui, pas à la boucle d'hier.
  atelier.impressions.ecouter(tranche, false);
  const nom = atelier.nomDe(tranche);
  const fin: FinDImpression = await atelier.impressions.imprimer(tranche);
  if (fin.ok) return void briques.passer('bocal', { quoi: T.fait, nom: court(nom, 9) }, 2.2);
  const { raison } = fin;
  if (raison === 'arret' || raison === 'autre') return;
  greffes.rate = { tranche, raison };
  // Déjà imprimé, sa ligne n'a pas la place de le dire : la pieuvre s'en charge.
  if (atelier.impressions.etat(tranche) !== null) briques.passer('annonce-oups', { quoi: T.pourquoi[raison] }, 2.2);
}
function retirer(tranche: number): void {
  atelier.impressions.ecouter(tranche, false);
  atelier.impressions.retirer(tranche);
}
