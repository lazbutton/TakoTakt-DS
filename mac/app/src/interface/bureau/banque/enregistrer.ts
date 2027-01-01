// L'écran de REC SAMPLE, à la place de la liste de FILES. Avant la prise : d'où elle vient, combien de mesures, quand elle part,
// ce qui entre, le rond. Après : son ruban, qu'on taille par ses deux bouts, et ce que le bras en fait.
import { nomDeLaPiste } from '../../../modele';
import { cretes, secondesDe } from '../../ecrans/prise/loi';
import { prise, type Faite } from '../../ecrans/prise/prise.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { DEPARTS, entree, MESURES_DE_PRISE } from '../../etat/entree.svelte';
import { BANQUE } from '../../textes/bureau-banque';
import { PRISE as T } from '../../textes/prise';
import { bureau } from '../etat.svelte';
import { uneLigne, type UnChoix } from '../feuilles/reglages/pieces';
import type { Contexte, Zone } from '../page';
import type { Boite } from '../place';
import { AMBRE, BLANC, bouton, CLAIR, couleurDuBras, court, ETEINT, FAIBLE, grain, largeurMot, lib, mot, MOT, mots, rond, ROUGE, trait } from '../traits'; // prettier-ignore
import { enregistreur, TRACE, type Devenir } from './enregistrer.svelte';
import { lesFuts } from './kits';
import { TETE } from './sons';

const [LIGNES, ROND, BAS, BARRES] = [164, 62, 34, 120] as const;
/** La force à l'écran, de 0 à 1 : en décibels, pour qu'un son doux se voie, et qu'il n'ait pas l'air fort. */
const haute = (x: number): number => Math.min(Math.max((20 * Math.log10(Math.max(x, 1e-6)) + 54) / 54, 0.01), 1);

export function lEnregistreur(b: Boite, kit: boolean): readonly Zone[] {
  let y = b.y + 8 + TETE;
  const zones: Zone[] = [{ nom: 'prise, la tête', x: b.x, y: b.y + 8, l: b.l, h: TETE, air: [6, 0, 14, 0], dessiner: laTete }]; // prettier-ignore
  const bas = b.y + b.h;
  if (prise.faite === null) {
    zones.push(
      { nom: 'prise, les choix', x: b.x, y: y + 6, l: b.l, h: LIGNES, air: [6, 0, 12, 0], dessiner: lesChoix },
      { nom: 'prise, ce qui entre', x: b.x, y: y + LIGNES + 10, l: b.l, h: bas - ROND - y - LIGNES - 16, dessiner: ceQuiEntre }, // prettier-ignore
      { nom: 'prise, le rond', x: b.x, y: bas - ROND, l: b.l, h: ROND, air: [6, 0, 6, 0], dessiner: leRond },
    );
    return zones;
  }
  if (kit) {
    zones.push(lesFuts(b, y + 6));
    y += 30;
  }
  zones.push(
    { nom: 'prise, le ruban', x: b.x, y: y + 10, l: b.l, h: bas - BAS - y - 16, air: [8, 0, 8, 0], dessiner: leRuban },
    { nom: 'prise, ce qu’on en fait', x: b.x, y: bas - BAS, l: b.l, h: BAS, air: [6, 4, 14, 0], dessiner: leBas },
  );
  return zones;
}

function laTete(X: Contexte, l: number, h: number): void {
  lib(X.E, 0, h / 2 - 5, T.ouvrir, { n: CLAIR });
  const [a, b] = [largeurMot(BANQUE.revenir, 1.5), largeurMot(BANQUE.fini, 1.5)];
  mots(X, l - a - b - 30, 0, h, [[BANQUE.revenir, () => enregistreur.fermer()], [BANQUE.fini, () => void enregistreur.prendre(), { n: BLANC }]], { ecart: 26 }); // prettier-ignore
}

function lesChoix(X: Contexte, l: number): void {
  const { origine, mesures } = prise;
  const libre = prise.etat === 'repos';
  const si = (faire: () => void): (() => void) | null => (libre ? faire : null);
  const sources: UnChoix[] = [
    [T.entree, si(() => (prise.origine = 'entree')), { la: origine === 'entree' }],
    [T.tout, si(() => (prise.origine = 'tout')), { la: origine === 'tout' }],
    ...atelier.places.map((t, i): UnChoix => [
      court(nomDeLaPiste(atelier.projet, t), 10),
      si(() => (prise.origine = t)),
      { la: origine === t, teinte: couleurDuBras(i + 1), nom: `prise du bras ${i + 1}` },
    ]),
  ];
  let y = uneLigne(X, 0, l, T.deQuoi, sources);
  const deLEntree = origine === 'entree';
  const combien = MESURES_DE_PRISE.filter((n) => deLEntree || n !== 0);
  y = uneLigne(X, y + 4, l, T.mesures, combien.map((n) => [n === 0 ? T.libre : String(n), si(() => (prise.mesures = n)), { la: mesures === n, nom: `mesures ${n}` }])); // prettier-ignore
  if (!deLEntree) return;
  uneLigne(X, y + 4, l, T.depart, DEPARTS.map((d) => [T.departs[d], si(() => (entree.depart = d)), { la: entree.depart === d, nom: `départ ${d}` }])); // prettier-ignore
}

/** Ce qui entre, tel qu'il entre : les trois dernières secondes, le présent à droite. */
function ceQuiEntre(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const m = h / 2;
  trait(E, [[0, m], [l, m]], ETEINT, { gras: 0.7 }); // prettier-ignore
  if (prise.origine !== 'entree') return;
  const { trace } = enregistreur;
  const pas = l / TRACE;
  const teinte = prise.etat === 'enregistre' ? ROUGE : null;
  const haut = Math.min(h / 2 - 2, 90);
  for (const [i, v] of trace.entries()) {
    const x = l - (trace.length - i - 0.5) * pas;
    const d = haute(v) * haut;
    trait(E, [[x, m - d], [x, m + d]], v >= 0.999 ? BLANC : CLAIR, { teinte: v >= 0.999 ? ROUGE : teinte, gras: 1.4 }); // prettier-ignore
  }
  const { ouverte } = entree;
  if (ouverte !== null) lib(E, 0, h - 12, court(ouverte.nom, 40), { n: FAIBLE });
}

function leRond(X: Contexte, _: number, h: number): void {
  const { E } = X;
  const { etat, origine, mesures } = prise;
  const [x, y] = [22, h / 2];
  const marche = etat === 'enregistre';
  const attend = etat === 'attend';
  rond(E, x, y, 15, marche || attend ? BLANC : MOT, { teinte: marche ? ROUGE : attend ? AMBRE : null });
  if (marche) grain(E, x, y, BLANC, 8, ROUGE);
  else rond(E, x, y, 9, CLAIR, { teinte: attend ? AMBRE : ROUGE });
  const dit = marche || attend ? T.arreter : origine === 'entree' ? T.enregistrer : T.attraper(mesures);
  const w = mot(E, 50, y - 12, dit, { n: BLANC, z: 2 });
  const souci = prise.souci;
  const dessous =
    souci !== null
      ? T.souci[souci]
      : marche
        ? T.secondes(entree.secondes) + (mesures > 0 ? ` · ${T.combien(mesures)}` : '')
        : attend && origine === 'entree'
          ? entree.depart === 'bar' && entree.reste === null
            ? T.sansMesure
            : T.attend[entree.depart]
          : entree.pourquoi !== null && origine === 'entree'
            ? T.pourquoi[entree.pourquoi]
            : '';
  if (dessous !== '') lib(E, 50, y + 6, dessous, { n: marche || attend ? CLAIR : MOT });
  X.cible(0, 4, 62 + Math.max(w, 120), h - 8, { nom: 'le rond', faire: () => enregistreur.basculer() });
}

let dessinee: { readonly de: Faite; readonly barres: readonly number[]; readonly crete: number } | null = null;
function barresDe(f: Faite): { readonly barres: readonly number[]; readonly crete: number } {
  if (dessinee?.de !== f) {
    const barres = cretes(f.sons, BARRES);
    dessinee = { de: f, barres, crete: Math.max(...barres) };
  }
  return dessinee;
}

function leRuban(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const f = prise.faite;
  if (f === null) return;
  const { de, a } = prise.bouts;
  const { barres, crete } = barresDe(f);
  const teinte = couleurDuBras(bureau.place);
  const duree = secondesDe(f.sons, prise.bouts);
  const temps = 4 * f.mesures * (a - de);
  const entieres = f.mesures > 0 && Math.abs(temps / 4 - Math.round(temps / 4)) < 0.01 ? Math.round(temps / 4) : 0;
  lib(E, 0, 2, [T.secondes(duree), ...(entieres > 0 ? [T.combien(entieres)] : []), T.crete(crete)].join('   '), { n: crete >= 0.999 ? BLANC : MOT }); // prettier-ignore
  const souci = prise.souci;
  if (souci !== null) lib(E, l, 2, T.souci[souci], { n: BLANC, a: 'd' });
  const [haut, bas] = [20, h - 4];
  const m = (haut + bas) / 2;
  const demie = Math.min((bas - haut) / 2, 110);
  // Les temps, quand elle est comptée : les bouts s'y posent.
  for (let k = 1; k < 4 * f.mesures; k++) {
    const x = (k * l) / (4 * f.mesures);
    trait(E, [[x, m - demie], [x, m + demie]], ETEINT, { gras: k % 4 === 0 ? 1 : 0.5 }); // prettier-ignore
  }
  for (const [i, v] of barres.entries()) {
    const ou = (i + 0.5) / barres.length;
    const la = ou >= de && ou <= a;
    const d = haute(v) * demie;
    trait(E, [[ou * l, m - d], [ou * l, m + d]], la ? CLAIR : ETEINT, { teinte: la ? teinte : null, gras: 1.8 }); // prettier-ignore
  }
  for (const [bout, ou] of [
    ['de', de],
    ['a', a],
  ] as const) {
    const x = ou * l;
    const s = bout === 'de' ? 6 : -6;
    trait(E, [[x + s, m - demie], [x, m - demie], [x, m + demie], [x + s, m + demie]], BLANC, { gras: 1.4 }); // prettier-ignore
  }
  // Une seule cible : le bout le plus proche de l'appui, puis c'est lui qu'on tient.
  X.cible(-8, m - demie, l + 16, 2 * demie, {
    nom: 'le ruban',
    nue: true,
    curseur: 'ew-resize',
    suivre(x, _, debut, __, g) {
      const ou = (x - 8) / l;
      if (debut) tenu = Math.abs(ou - prise.bouts.de) <= Math.abs(ou - prise.bouts.a) ? 'de' : 'a';
      // L'appui seul ne coupe rien : il faut tirer.
      if (!debut) enregistreur.tirer(tenu, ou, !g.maj);
    },
  });
}
let tenu: 'de' | 'a' = 'de';

function leBas(X: Contexte, l: number, h: number): void {
  const teinte = couleurDuBras(bureau.place);
  trait(X.E, [[0, 1], [l, 1]], ETEINT, { gras: 0.7 }); // prettier-ignore
  const faire = (quoi: Devenir, dit: string): UnChoix => [
    dit,
    () => void enregistreur.essayer(quoi),
    { la: enregistreur.essaye === quoi, teinte, n: BLANC, double: () => void enregistreur.essayer(quoi, true) },
  ];
  mots(X, 10, 4, h - 4, [
    faire('son', atelier.kit ? T.faire.fut : T.faire.son),
    faire('boucle', T.faire.boucle),
    faire('decoupe', T.faire.decoupe),
  ], { ecart: 26 }); // prettier-ignore
  const w = largeurMot(T.garder, 1.5);
  bouton(X, l - w - largeurMot(T.encore, 1.5) - 46, 4, largeurMot(T.encore, 1.5) + 26, h - 4, T.encore, () => void enregistreur.encore(), { n: MOT }); // prettier-ignore
  bouton(X, l - w - 20, 4, w + 26, h - 4, T.garder, () => void enregistreur.garder(), { n: CLAIR });
}
