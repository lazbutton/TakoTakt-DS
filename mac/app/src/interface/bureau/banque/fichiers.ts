// FILES : les fichiers à soi dans la banque, ceux des dossiers qu'on a choisis (principal/sons.ts). La loi de la banque : un
// clic fait entendre, DONE, Entrée ou un double clic prennent, BACK rend, les lettres cherchent. Ce qu'un fichier devient (un
// instrument, le sample d'un fût, une boucle) est à l'iPhone (../../bras/fichiers/) ; ici, ce qu'on en voit. Sous la liste,
// CHOP et KEYS.
import { DOSSIER_DES_PRISES, type SonAMoi } from '../../../pont/api';
import { fichiers } from '../../bras/fichiers/fichiers.svelte';
import { FICHIERS } from '../../textes/bras-fichiers';
import { BANQUE } from '../../textes/bureau-banque';
import { BUREAU_FICHIERS as T } from '../../textes/bureau-fichiers';
import { bureau } from '../etat.svelte';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { BLANC, bouton, CLAIR, couleurDuBras, ETEINT, largeurMot, mot, MOT, mots, rond, ROUGE, trait } from '../traits'; // prettier-ignore
import { PRISE } from '../../textes/prise';
import { lEnregistreur } from './enregistrer';
import { enregistreur } from './enregistrer.svelte';
import { banque } from './etat.svelte';
import { lesFuts } from './kits';
import { borner, dossiersDe, pourVoir, ranger, type Rangement } from './liste';
import { laReglette, lesFamilles, laZoneDeTete, TETE } from './sons';

const SORTES = ['sample', 'boucle', 'lab'] as const;
const [RANG, ECART, BAS] = [25, 20, 34] as const;
/** Une colonne de noms au moins large de tant : les noms de fichiers sont longs. */
const COLONNE = 190;
const Z = 1.6;

/** Les sous-dossiers, à la ligne quand il le faut. */
function placerLesDossiers(noms: readonly string[], l: number) {
  let [x, rang] = [0, 0];
  return noms.map((nom) => {
    const w = largeurMot(nom, 1.5) + ECART;
    if (x + w > l + ECART / 2 && x > 0) [x, rang] = [0, rang + 1];
    const ici = { x, rang, l: w };
    x += w;
    return ici;
  });
}

/** « kit » : le bras est un kit, le fichier va à son fût choisi. */
export function lesFichiers(b: Boite, kit: boolean): readonly Zone[] {
  if (enregistreur.ouvert) return lEnregistreur(b, kit);
  // D'un kit, les fûts, et KITS pour revenir ; d'un instrument, les familles, FILES allumé.
  const dessus = kit ? null : lesFamilles(b);
  let y = kit ? b.y + 8 + TETE : (dessus?.y ?? 0);
  const zones: Zone[] = [laZoneDeTete(b)];
  if (kit) {
    zones.push(retourAuxKits(b, y), lesFuts(b, y));
    y += 24 + 8;
  } else if (dessus !== null) zones.push(dessus.zone);
  zones.push({ nom: 'banque, les sortes', x: b.x, y, l: b.l, h: RANG, dessiner: lesSortes });
  y += RANG + 4;
  const noms = ['', ...dossiersDe(fichiers.liste)];
  if (noms.length > 1) {
    const ecrits = noms.map((n) => (n === '' ? T.tous : n === DOSSIER_DES_PRISES ? T.prises : n.toUpperCase()));
    const places = placerLesDossiers(ecrits, b.l);
    const h = ((places.at(-1)?.rang ?? 0) + 1) * RANG;
    zones.push({
      nom: 'banque, les dossiers',
      x: b.x,
      y,
      l: b.l,
      h,
      dessiner(X) {
        const teinte = couleurDuBras(bureau.place);
        for (const [i, nom] of noms.entries()) {
          const p = places[i];
          const ecrit = ecrits[i] ?? '';
          if (p === undefined) continue;
          const la = banque.recherche === '' && (banque.dossier ?? '') === nom;
          mots(X, p.x, p.rang * RANG, RANG, [
            [ecrit, () => banque.voirLeDossier(nom === '' ? null : nom), { la, teinte, n: MOT, nom: `dossier ${ecrit}` }],
          ], { ecart: ECART }); // prettier-ignore
        }
      },
    });
    y += h + 4;
  }
  zones.push(
    { nom: 'banque, les fichiers', x: b.x, y, l: b.l, h: b.y + b.h - y - BAS, air: [6, 0, 6, 0], dessiner: laListe },
    { nom: 'banque, les façons', x: b.x, y: b.y + b.h - BAS, l: b.l, h: BAS, air: [4, 0, 0, 0], dessiner: lesFacons },
  );
  return zones;
}

function retourAuxKits(b: Boite, y: number): Zone {
  return {
    nom: 'banque, retour aux kits',
    x: b.x,
    y,
    l: 80,
    h: 24,
    air: [8, 0, 0, 0],
    dessiner(X, _, h) {
      mots(X, 0, 0, h, [[BANQUE.kits, () => banque.aller({ quoi: 'tous' }), { n: MOT }]]);
    },
  };
}

function lesSortes(X: Contexte, l: number, h: number): void {
  const teinte = couleurDuBras(bureau.place);
  mots(X, 10, 0, h, SORTES.map((sorte) => {
    const s = FICHIERS.rayons[sorte];
    return [s, () => banque.voirLaSorte(sorte), { la: fichiers.rayon === sorte, teinte, n: MOT, nom: `sorte ${s}` }] as const;
  }), { ecart: 22 }); // prettier-ignore
  const w = largeurMot(T.choisir, 1.5);
  mots(X, l - w - 10, 0, h, [[T.choisir, () => void fichiers.choisirLeDossier(), { n: CLAIR }]]);
}

/** Un nom trop long garde son début et sa fin : c'est souvent la fin qui le distingue. */
function auMilieu(nom: string, l: number): string {
  if (largeurMot(nom, Z) <= l) return nom;
  for (let n = nom.length - 1; n > 4; n--) {
    const tete = Math.ceil(n * 0.4);
    const s = `${nom.slice(0, tete)}..${nom.slice(nom.length - (n - tete))}`;
    if (largeurMot(s, Z) <= l) return s;
  }
  return `${nom.slice(0, 4)}..`;
}

const rangementDe = (combien: number, l: number, h: number): Rangement =>
  ranger(combien, l, h, Math.max(2, Math.floor(l / COLONNE)));
/** Celui qu'on a cliqué, sinon celui que le bras joue. */
const ici = (): SonAMoi | null => fichiers.vise?.x ?? fichiers.sien;

function vue(l: number, h: number): { readonly x: Rangement; readonly haut: number } {
  const liste = banque.fichiersMontres;
  const x = rangementDe(liste.length, l, h);
  const celui = ici();
  const rang = celui === null ? -1 : liste.findIndex((f) => f.chemin === celui.chemin);
  const haut = banque.haut === null ? (rang < 0 ? 0 : pourVoir(0, rang, x)) : borner(banque.haut, x);
  return { x, haut };
}

function laListe(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const liste = banque.fichiersMontres;
  if (liste.length === 0) {
    const s = fichiers.liste.length === 0 ? T.aucun : T.rien;
    mot(E, 0, 12, s, { n: MOT });
    return;
  }
  const { x, haut } = vue(l - 8, h);
  const defiler = (crans: number): void => void (banque.haut = borner(haut - crans, x));
  if (x.rangees > x.vues) X.cible(0, 0, l, h, { nom: 'défiler les fichiers', nue: true, molette: defiler });
  const w = (l - 8) / x.colonnes;
  const teinte = couleurDuBras(bureau.place);
  const celui = ici()?.chemin;
  const entendu = fichiers.essaye !== null;
  const touches = fichiers.facon === 'touches';
  const coches = fichiers.coches;
  for (const [i, f] of liste.slice(haut * x.colonnes, (haut + x.vues) * x.colonnes).entries()) {
    const [xx, yy] = [(i % x.colonnes) * w, Math.floor(i / x.colonnes) * x.r];
    const coche = touches && coches.some((c) => c.chemin === f.chemin);
    const la = f.chemin === celui;
    const m = yy + x.r / 2;
    const lw = mot(E, xx, m - 2.5 * Z - 1, auMilieu(f.nom, w - 14), { z: Z, n: la || coche ? BLANC : CLAIR });
    // Coché : il fera partie de l'instrument. En pointillé : on l'entend, il n'est pas écrit.
    if (coche) trait(E, [[xx, m + 7.5], [xx + lw, m + 7.5]], BLANC, { teinte, gras: 1.6 }); // prettier-ignore
    else if (la) trait(E, [[xx, m + 7.5], [xx + lw, m + 7.5]], BLANC, { teinte, gras: 1.1, tirets: entendu ? [2.4, 2.4] : null }); // prettier-ignore
    X.cible(xx - 5, yy, w - 2, x.r, {
      nom: `fichier ${f.nom}`,
      faire: () => void banque.essayerUnFichier(f),
      // Avec KEYS, un clic coche : le second n'y prend rien, il décoche.
      ...(touches ? {} : { double: () => void banque.prendreUnFichier(f) }),
      molette: defiler,
    });
  }
  if (x.rangees > x.vues) laReglette(X, l, h, x, haut);
}

/** CHOP : le fichier se découpe à ses coups. KEYS : plusieurs font un instrument ; TAKE les prend. */
function lesFacons(X: Contexte, l: number, h: number): void {
  const teinte = couleurDuBras(bureau.place);
  trait(X.E, [[0, 1], [l, 1]], ETEINT, { gras: 0.7 }); // prettier-ignore
  if (fichiers.rayon === 'lab') return;
  const rec = largeurMot(PRISE.ouvrir, 1.5);
  rond(X.E, l - rec - 14, 4 + (h - 4) / 2, 4, CLAIR, { teinte: ROUGE });
  bouton(X, l - rec - 26, 4, rec + 26, h - 4, PRISE.ouvrir, () => enregistreur.ouvrir(), {
    n: CLAIR,
    a: 'd',
    marge: 0,
  });
  const liste: Parameters<typeof mots>[4][number][] = [
    [FICHIERS.decouper, () => banque.vouloir('decoupe'), { la: fichiers.facon === 'decoupe', teinte, n: MOT }],
  ];
  if (fichiers.rayon === 'sample')
    liste.push([FICHIERS.touches, () => banque.vouloir('touches'), { la: fichiers.facon === 'touches', teinte, n: MOT }]); // prettier-ignore
  const u = mots(X, 10, 4, h - 4, liste, { ecart: 26 });
  if (fichiers.facon !== 'touches') return;
  const n = fichiers.coches.length;
  mots(X, u + 40, 4, h - 4, [
    [FICHIERS.prendre(n), n === 0 ? null : () => void banque.prendre(), { n: BLANC, nom: 'prendre les touches' }],
  ]); // prettier-ignore
}

/** Les flèches : le fichier d'à côté dans la liste, qu'on entend. « dl » : d'une rangée. */
export function voisinDeFichier(dc: number, dl: number, b: Boite): void {
  const liste = banque.fichiersMontres;
  if (liste.length === 0) return;
  const { x, haut } = vue(b.l - 8, b.h);
  const celui = ici();
  const rang = celui === null ? -1 : liste.findIndex((f) => f.chemin === celui.chemin);
  const vers = rang < 0 ? 0 : Math.min(Math.max(rang + dc + dl * x.colonnes, 0), liste.length - 1);
  const f = liste[vers];
  if (f === undefined || vers === rang) return;
  banque.haut = pourVoir(haut, vers, x);
  // Avec KEYS, un essai cocherait : les flèches ne font alors qu'avancer.
  if (fichiers.facon !== 'touches') void banque.essayerUnFichier(f);
}
