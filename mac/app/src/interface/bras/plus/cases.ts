// « MORE » : les réglages d'un bras qui ne sont ni son type, ni son son, ni ses pas. Où il est dans le mélange (VOLUME, PAN,
// ECHO, REVERB) ; et, pour le fût choisi d'un kit, ce qu'on garde du fichier de son qu'il joue.
import type { IdReglage } from '../../../gen/registre';
import { joueUnSample, type Echantillon, type Projet } from '../../../modele';
import { donnerLaCouleur } from '../../ecrans/batterie/fut';
import { atelier } from '../../etat/atelier.svelte';
import { futs } from '../../etat/futs.svelte';
import { PLUS as T } from '../../textes/bras-plus';
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { avancer, mener, type Meneur } from '../pas/mener';
import { CHOIX_PAR_TRAVERSEE, PAR_TRAVERSEE } from '../sound/course';
import { sousLeDoigt } from '../sousledoigt.svelte';
import { montrer, type Montre } from '../sound/montre';

/** Ce qu'on entend : le morceau, avec ce que des doigts tiennent. */
const montre = (): Projet => atelier.essai ?? atelier.projet;

export function casesDuMelange(p: Projet, tranche: number): readonly Montre[] {
  const c = T.cases;
  return (
    [
      ['tranche.volume', c.volume],
      ['tranche.pano', c.pano],
      ['tranche.envoi_echo', c.echo],
      ['tranche.envoi_reverbe', c.reverbe],
    ] as const
  ).map(([id, nom]) => ({ ...montrer(p, { tranche, rang: 0, id }, { nom }), id }));
}

/** Le fichier de son que joue le fût choisi ; null : il n'en joue pas. */
export function leSample(p: Projet = montre(), tranche = atelier.piste): Echantillon | null {
  const f = p.pistes[tranche]?.futs[futs.choisi];
  return f?.echantillon !== undefined && joueUnSample(f.reglages) ? f.echantillon : null;
}
/** Les deux coupes ne se touchent pas : il en reste toujours de quoi faire un bruit. */
const RESTE = 1;
/** Le fût choisi : ce qu'on garde de son fichier de son (START, END, WAY, LEVEL) ; sans fichier, où il est dans son kit
 * (LEVEL, PAN, ECHO, REVERB). */
export function casesDuFutChoisi(p: Projet, tranche: number): readonly Montre[] {
  const [rang, c] = [futs.choisi, T.coupes];
  const une = (id: IdReglage, nom: string): Montre => ({ ...montrer(p, { tranche, rang, id }, { nom }), id });
  if (leSample(p, tranche) === null)
    return [
      leNiveau(p, tranche, une('fut_couleur.volume', c.niveau)),
      une('fut_couleur.pano', T.cases.pano),
      une('fut_couleur.echo', T.cases.echo),
      une('fut_couleur.reverbe', T.cases.reverbe),
    ];
  const [debut, fin] = [une('fut_echantillon.debut', c.debut), une('fut_echantillon.fin', c.fin)];
  const sens = une('fut_echantillon.sens', c.sens);
  // Leur course va de 0 à 100 en ligne droite : une place est un centième.
  const marge = RESTE / 100;
  return [
    { ...debut, ecrire: (v, depart) => debut.ecrire(Math.min(v, fin.place - marge), depart) },
    { ...fin, ecrire: (v, depart) => fin.ecrire(Math.max(v, debut.place + marge), depart) },
    { ...sens, dit: T.sens[sens.place] ?? sens.dit },
    une('fut_echantillon.niveau', c.niveau),
  ];
}

/** Un son de la DS joué tel quel saute son volume : il lui faut d'abord sa couleur, dans la même annulation. */
const leNiveau = (p: Projet, tranche: number, m: Montre): Montre => ({
  ...m,
  ecrire(vers, depart) {
    const o = m.ecrire(vers, depart);
    const r = p.pistes[tranche]?.futs[futs.choisi]?.reglages ?? {};
    const avant = donnerLaCouleur(tranche, futs.choisi, r, 'fut_couleur.volume');
    return o === null || avant === null ? o : { op: 'ensemble', nom: 'niveau', operations: [avant, o] };
  },
});

const toutes = (p: Projet): readonly Montre[] => [
  ...casesDuMelange(p, atelier.piste),
  ...(atelier.kit ? casesDuFutChoisi(p, atelier.piste) : []),
];
export const choisie = (): Montre | null => toutes(montre()).find((m) => m.id === bras.croix) ?? null;
/** Plusieurs doigts à la fois : chacun s'entend tant qu'il tient, et s'écrit quand il se lève. */
export const meneur: Meneur = {
  lire: (id) => toutes(atelier.projet).find((m) => m.id === id) ?? null,
  ecrire: (o, _, numero) => sousLeDoigt.ecrire(o, numero),
  revenir: (numero) => sousLeDoigt.ecrire(null, numero),
};
const [COURSE, CRAN] = [90, 14];
export const actesDe = (m: Montre): Actes => ({
  nom: `réglage ${m.id}`,
  faire: () => (bras.croix === m.id ? avancer(meneur, m.id) : void (bras.croix = m.id)),
  glisser(d, _, g) {
    if (bras.croix !== m.id) bras.croix = m.id;
    mener(meneur, g.numero, m.id, d * (m.choix === null ? 1 / COURSE / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE));
  },
});
export { montre };
