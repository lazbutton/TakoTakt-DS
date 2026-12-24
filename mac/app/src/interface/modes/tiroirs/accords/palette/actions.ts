// Ce qu'on fait des accords : chaque geste est une opération du projet, donc une annulation. « seulement » (Option) :
// faire entendre ce que donnerait le geste, sans rien écrire.
import { NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
import { auMorceau, valeurParmi, type Reglages } from '../../../../../modele';
import { atelier } from '../../../../etat/atelier.svelte';
import { lieux, MESURES } from '../../../../etat/lieux.svelte';
import { gammeDe } from '../../../../ecrans/morceau/gamme';
import { ecouter } from './ecoute';
import { mesuresDe } from './gestes';
import { suivant, type AccordPropose } from './harmonie';

/** La progression : les réglages de ses accords, dans l'ordre. */
export function progression(): readonly Reglages[] {
  const n = Math.min(atelier.valeur(auMorceau('morceau.nb_accords')), NOMBRES.accords);
  return atelier.projet.morceau.accords.slice(0, n);
}
export const dureeDe = (a: Reglages): number => valeurParmi(a, reglage('accord.duree'));
const choisi = (): { rang: number; accord: Reglages } => {
  const rang = lieux.accord ?? 0;
  return { rang, accord: progression()[rang] ?? {} };
};

/** Choisit cet accord, et regarde sa mesure dans la boucle. */
export function choisir(rang: number): void {
  lieux.choisirAccord(rang);
  const { premiere } = mesuresDe(progression().map(dureeDe), rang);
  if (premiere <= MESURES) lieux.regarder(premiere - 1);
}

/** Change des réglages de l'accord choisi, et le fait entendre. */
export function changer(valeurs: Partial<Record<IdReglage, number>>, seulement = false): void {
  const { rang, accord } = choisi();
  if (!seulement) {
    atelier.faire({
      op: 'ensemble',
      nom: 'accord',
      operations: Object.entries(valeurs).map(([id, valeur]) => ({
        op: 'regler',
        adresse: auMorceau(id as IdReglage, rang),
        valeur,
      })),
    });
  }
  ecouter({ ...accord, ...valeurs });
}

/** Un accord de la palette à la place de l'accord choisi : sa durée et sa couleur restent. */
export const poser = (a: AccordPropose, seulement: boolean): void =>
  changer({ 'accord.fondamentale': a.fondamentale, 'accord.qualite': a.qualite }, seulement);

export const ecouterLeChoisi = (): void => ecouter(choisi().accord);

export function durer(rang: number, temps: number, geste?: number): void {
  atelier.regler(auMorceau('accord.duree', rang), temps, geste);
}

export function deplacer(de: number, vers: number): void {
  if (de === vers || vers < 0 || vers >= progression().length) return;
  atelier.faire({ op: 'deplacer_accord', de, vers });
  choisir(vers);
}

/** Il en reste toujours un. */
export function retirer(rang: number): void {
  const n = progression().length;
  if (n <= 1) return;
  atelier.faire({ op: 'retirer_accord', rang });
  choisir(Math.min(rang, n - 2));
}

/** Celui que « + Accord » ajouterait au bout. */
export const prochain = (): AccordPropose => suivant(gammeDe(atelier.projet), progression().at(-1) ?? {});

/** Ajoute au bout un accord qui suit bien le dernier ; il en prend la durée et la couleur. */
export function ajouter(seulement: boolean): void {
  const accords = progression();
  if (accords.length >= NOMBRES.accords) return;
  const { fondamentale, qualite } = prochain();
  const accord = { ...accords.at(-1), 'accord.fondamentale': fondamentale, 'accord.qualite': qualite };
  if (!seulement) {
    atelier.faire({ op: 'inserer_accord', rang: accords.length, accord });
    choisir(accords.length);
  }
  ecouter(accord);
}
