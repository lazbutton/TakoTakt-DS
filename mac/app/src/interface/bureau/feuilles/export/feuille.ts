// EXPORT : ce qu'on fait sortir, comment, et où. La planche `mac/maquettes/bureau/export.png` ; en plus, où va le fichier. La
// bouteille part du bord et s'éloigne avec ce qui est fait ; au repos, elle n'a pas bougé.
import { auMorceau, brasDuDehors } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { fichier } from '../../../feuilles/exporter/format.svelte';
import { CHOIX, fichiersDesPistes, MESURES_DE_LA_BOUCLE, montrer, type Choix } from '../../../feuilles/exporter/plan';
import { EXPORT as T } from '../../../textes/bureau-export';
import { COMPOSE_EXPORT as A } from '../../../textes/compose-export';
import { EXPORTER } from '../../../textes/exporter';
import { poserUnDessin } from '../../dessin';
import { bureau } from '../../etat.svelte';
import type { Contexte, Lieu } from '../../page';
import { BLANC, bouton, CLAIR, coupe, court, FAIBLE, largeurMot, lib, MOT, mot, mots, sous, trait } from '../../traits';
import { sortie } from './etat.svelte';
import { forceDite, poidsDit, tempsDit } from './loi';

const LARGE = 760;
const Z = 2.5;
/** Du bas des trois choix au bas de la feuille : un choix, ce qu'il annonce, ses réglages, où il va. */
const [UN, ANNONCE, REGLAGES, RANGEE, OU] = [50, 156, 216, 32, 288] as const;

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  zones(b) {
    const l = Math.min(LARGE, b.l - 40);
    const [x, y] = [b.x + (b.l - l) / 2, b.y + 30];
    return [
      { nom: 'sortir', x, y, l: l - 128 * Z - 12, h: b.h - 40, air: [10, 10, 0, 0], dessiner: quoi },
      { nom: 'la bouteille', x: x + l - 128 * Z, y, l: 128 * Z, h: 64 * Z, dessiner: bouteille },
    ];
  },
};
const net = (s: string): string => s.toUpperCase().replaceAll('\u202f', ' ').replaceAll('\u00a0', ' ');

function quoi(X: Contexte, l: number): void {
  const { E } = X;
  const p = atelier.projet;
  const [morceau, boucle] = [net(EXPORTER.duree(sortie.nominal('morceau'))), net(EXPORTER.duree(sortie.nominal('boucle')))]; // prettier-ignore
  const dit: Readonly<Record<Choix, string>> = {
    morceau: T.scenes(atelier.valeur(auMorceau('morceau.nb_scenes')), morceau),
    boucle: T.boucle(MESURES_DE_LA_BOUCLE, boucle),
    pistes: T.fichiers(fichiersDesPistes(p).length, morceau),
  };
  for (const [i, c] of CHOIX.entries()) {
    const y = i * UN;
    const la = sortie.choix === c;
    mot(E, 0, y, T.choix[c], { n: la ? BLANC : CLAIR, z: 2.4 });
    lib(E, 0, y + 18, dit[c], { n: la ? CLAIR : FAIBLE });
    if (la) sous(E, 0, largeurMot(T.choix[c], 2.4), y + 31, { n: BLANC });
    X.cible(-8, y - 9, l, UN - 2, { nom: `sortir ${c}`, faire: () => sortie.prendre(c) });
  }
  annonce(X, l);
  lib(E, 0, REGLAGES + 10, T.qualite, { n: FAIBLE });
  mots(X, 76, REGLAGES, 28, [2, 0, 1].map((code) => [T.bits[code] ?? '', () => (fichier.format = code), { la: fichier.format === code }] as const), { ecart: 22, n: MOT }); // prettier-ignore
  lib(E, 0, REGLAGES + RANGEE + 10, T.cadence, { n: FAIBLE });
  mots(X, 76, REGLAGES + RANGEE, 28, [...EXPORTER.frequences].reverse().map(({ hz, nom }) => [net(nom), () => (fichier.frequence = hz), { la: fichier.frequence === hz }] as const), { ecart: 22, n: MOT }); // prettier-ignore

  // Où : le chemin que propose l'app, jamais par-dessus un fichier, ou le dossier qu'on lui a donné.
  const ou =
    sortie.chemin === null ? '' : net(court(montrer(sortie.chemin).replaceAll(' › ', ' / ').replaceAll('…', '..'), 80));
  lib(E, 0, OU + 10, T.dans, { n: FAIBLE });
  const w = lib(E, 76, OU + 10, coupe(ou, l - 76 - 90, 1.5), { n: CLAIR });
  bouton(X, 76 + w + 14, OU, 70, 28, T.changer, () => void sortie.changer(), { a: 'g', n: MOT });
  // Ce que le rendu n'aura pas se dit avant : une ligne chacun, entre le chemin et le bouton.
  const [sans, dehors] = [atelier.plugins.muets(p).length, brasDuDehors(p).length];
  const manque = [...(dehors > 0 ? [T.dehors(dehors)] : []), ...(sans > 0 ? [T.sans(sans)] : [])];
  for (const [i, ligne] of manque.entries())
    lib(E, 0, OU + (manque.length > 1 ? 34 + i * 12 : 42), coupe(ligne, l, 1.35), { n: CLAIR, z: 1.35 });

  const y = OU + 62;
  const { part } = sortie;
  const w1 = largeurMot(T.exporter, 1.8) + 14;
  bouton(X, 0, y, w1, 34, part === null ? T.exporter : T.part(part), sortie.prete ? () => void sortie.exporter() : null, { a: 'g', n: BLANC, z: 1.8, nom: 'exporter' }); // prettier-ignore
  bouton(X, w1 + 16, y, 60, 34, T.fermer, () => bureau.fermer(), { a: 'g' });
  if (sortie.faite) lib(E, w1 + 96, y + 13, T.fait, { n: CLAIR });
}

/** Avant de partir : le poids, le temps, l'intensité. Ce qui s'estime le dit. */
function annonce({ E }: Contexte, l: number): void {
  trait(E, [[0, ANNONCE - 8], [l - 12, ANNONCE - 8]], FAIBLE, { gras: 0.5 }); // prettier-ignore
  const { poids, temps, entendu, mesure } = sortie;
  const force =
    mesure !== null
      ? { dit: forceDite(mesure.lufs), de: A.duFichier }
      : entendu === null
        ? null
        : { dit: forceDite(entendu.lufs), de: entendu.secondes >= 0.95 * sortie.nominal() ? A.entendu : A.partie(Math.max(Math.round(entendu.secondes), 1)) }; // prettier-ignore
  const colonnes = [
    { titre: A.poids, valeur: poids === null ? null : A.environ(poidsDit(poids)), dessous: '', sinon: '' },
    { titre: A.temps, valeur: temps === null ? null : A.environ(tempsDit(temps)), dessous: '', sinon: A.pasDeTemps },
    { titre: A.force, valeur: force?.dit ?? null, dessous: force?.de ?? '', sinon: A.pasJoue[sortie.choix] },
  ];
  const large = (l - 12) / colonnes.length;
  for (const [i, { titre, valeur, dessous, sinon }] of colonnes.entries()) {
    const x = i * large;
    lib(E, x, ANNONCE, titre, { n: FAIBLE });
    if (valeur !== null) mot(E, x, ANNONCE + 16, valeur, { n: BLANC, z: 2.4 });
    else if (sinon !== '') lib(E, x, ANNONCE + 20, coupe(sinon, large - 8, 1.35), { n: MOT, z: 1.35 });
    if (dessous !== '') lib(E, x, ANNONCE + 34, coupe(dessous, large - 8, 1.25), { n: FAIBLE, z: 1.25 });
  }
}

function bouteille(X: Contexte): void {
  // Elle vit tant que l'export avance : lu à chaque image.
  poserUnDessin(
    X,
    {
      ecran: 'bouteille',
      molette: -1,
      tranche: -1,
      cle: 'bouteille',
      etat: () => ({
        v: [0, 0, 0, 0],
        film: 0,
        fait: Math.round(100 * (sortie.part ?? (sortie.faite ? 1 : 0))),
        nom: '',
      }),
    },
    0,
    0,
    Z,
    { bord: 0, muet: true },
  );
  const { part } = sortie;
  if (part !== null) mot(X.E, 128 * Z, 60 * Z - 20, T.part(part), { n: BLANC, z: 3, a: 'd' });
}
