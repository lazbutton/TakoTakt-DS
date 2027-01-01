// REC SAMPLE : enregistrer un sample, du micro, de tout ce qui joue ou d'un bras. Avant : d'où il vient, combien de mesures, quand
// il part, et le rond. La prise arrive sur le ruban du haut ; un doigt dessus en tire les deux bouts, sur les temps. Après : ce
// que le bras en fait.
import { secondesDe } from '../../../ecrans/prise/loi';
import { prise } from '../../../ecrans/prise/prise.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { DEPARTS, entree, MESURES_DE_PRISE } from '../../../etat/entree.svelte';
import { BRAS_PRISE as T } from '../../../textes/bras-prise';
import { bras } from '../../etat.svelte';
import { enregistreur, type Devenir } from '../../fichiers/enregistrer.svelte';
import { fichiers } from '../../fichiers/fichiers.svelte';
import type { Contexte, Page } from '../../page';
import { DOIGT } from '../../place';
import { rubanDUnFichier } from '../../sound/epure';
import type { Teinte } from '../../toile';
import { AMBRE, BLANC, choix, CLAIR, couleurDuBras, ETEINT, FAIBLE, grain, lib, MOT, mot, rond, ROUGE } from '../../traits'; // prettier-ignore

const [MARGE, LARGE, RANGEE] = [4, 248, 30];
const RUBAN = rubanDUnFichier();

export const feuille: Page = {
  besoins: () => ({ page: 7 * RANGEE, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const teinte = couleurDuBras(fichiers.neuf ? Math.min(atelier.places.length + 1, 8) : bras.place);
    const bas = Math.max(h * 0.145, DOIGT / X.E.s);
    if (prise.faite === null) avantLaPrise(X, y, h - bas);
    else ceQuOnEnFait(X, y, h - bas, teinte);
    leBas(X, y + h - bas, bas);
  },
  dessin() {
    const f = prise.faite;
    const { de, a } = prise.bouts;
    const entiere = de <= 0 && a >= 1;
    const dit = f === null ? (prise.etat === 'enregistre' ? T.secondes(entree.secondes) : '') : entiere ? duree() : '';
    return {
      ecran: 'ciseaux',
      molette: -1,
      tranche: atelier.piste,
      cle: 'prise',
      etat: () => ({
        v: [de * 100, a * 100, 0, 100],
        forme: enregistreur.forme,
        lecture: -1,
        // Taillée, les ciseaux sont là où l'on dirait sa durée : elle passe dessous, à la place de sa crête.
        nom: f === null ? T.ouvrir : entiere ? T.crete(f) : duree(),
        dit,
      }),
      sien: RUBAN,
    };
  },
  surLeDessin: () =>
    prise.faite === null
      ? null
      : {
          nom: 'dessin',
          suivre: (x, _y, debut) => {
            const ou = Math.min(Math.max((x - 8) / 111, 0), 1);
            const { de, a } = prise.bouts;
            // Le bout le plus proche du doigt ; on le garde ensuite, et l'appui seul ne coupe rien.
            if (debut) tenu = Math.abs(ou - de) <= Math.abs(ou - a) ? 'de' : 'a';
            else prise.tirer(tenu, ou);
          },
        },
};
let tenu: 'de' | 'a' = 'de';

/** Ce qu'on en garde : ses mesures quand elles tombent juste, sinon ses secondes. */
function duree(): string {
  const f = prise.faite;
  if (f === null) return '';
  const { de, a } = prise.bouts;
  const mesures = f.mesures * (a - de);
  const juste = f.mesures > 0 && Math.abs(mesures - Math.round(mesures)) < 0.01 && Math.round(mesures) > 0;
  const s = T.secondes(secondesDe(f.sons, prise.bouts));
  return juste ? `${T.combien(Math.round(mesures))} · ${s}` : s;
}

interface Mot {
  readonly mot: string;
  readonly nom: string;
  readonly la: boolean;
  readonly faire: (() => void) | null;
  readonly teinte?: Teinte | null;
  readonly part?: number;
  readonly glisser?: (d: number) => void;
}
/** Une rangée : ce qu'on y choisit, et le mot dessous la dit. */
function rangee(X: Contexte, y: number, h: number, titre: string, l: readonly Mot[]): void {
  const parts = l.reduce((n, m) => n + (m.part ?? 1), 0);
  lib(X.E, 128, y + 4, titre, { n: FAIBLE, a: 'c', z: 1.1 });
  let x = MARGE;
  for (const m of l) {
    const w = (LARGE * (m.part ?? 1)) / parts;
    choix(X.E, x + w / 2, y + h / 2 + 1, m.mot, m.la, { teinte: m.teinte ?? null, n: m.faire === null ? ETEINT : MOT, z: 1.8 }); // prettier-ignore
    if (m.faire !== null) X.cible(x, y, w, h, { nom: m.nom, faire: m.faire });
    x += w;
  }
}

function avantLaPrise(X: Contexte, y: number, h: number): void {
  const r = Math.max(h / 5, DOIGT / X.E.s);
  const { origine, mesures, etat } = prise;
  const si = (faire: () => void): (() => void) | null => (etat === 'repos' ? faire : null);
  const micro = origine === 'entree';
  const unBras = typeof origine === 'number' ? origine : null;
  // Un bras : le toucher prend celui qu'on a choisi ; encore, celui d'après.
  const place = atelier.places.indexOf(unBras ?? atelier.piste) + 1;
  const suivant = (): void => {
    const l = atelier.places;
    const t = unBras === null ? l[Math.max(place - 1, 0)] : l[(l.indexOf(unBras) + 1) % l.length];
    if (t !== undefined) prise.origine = t;
  };
  rangee(X, y, r, T.deQuoi, [
    { mot: T.micro, nom: 'du micro', la: micro, faire: si(() => (prise.origine = 'entree')) },
    { mot: T.tout, nom: 'de tout', la: origine === 'tout', faire: si(() => (prise.origine = 'tout')) },
    ...(atelier.places.length === 0
      ? []
      : [{ mot: T.bras(Math.max(place, 1)), nom: 'd’un bras', la: unBras !== null, teinte: couleurDuBras(Math.max(place, 1)), faire: si(suivant) }]), // prettier-ignore
  ]);
  rangee(
    X,
    y + r,
    r,
    T.mesures,
    MESURES_DE_PRISE.filter((n) => micro || n !== 0).map((n) => ({
      mot: n === 0 ? T.libre : String(n),
      nom: `mesures ${n}`,
      la: mesures === n,
      faire: si(() => (prise.mesures = n)),
    })),
  );
  if (micro)
    rangee(
      X,
      y + 2 * r,
      r,
      T.depart,
      DEPARTS.map((d) => ({ part: d === 'now' ? 0.7 : 1.15, mot: T.departs[d], nom: `départ ${d}`, la: entree.depart === d, faire: si(() => (entree.depart = d)) })), // prettier-ignore
    );
  leRond(X, y + 3 * r, h - 3 * r);
}

function leRond(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const { etat, origine, mesures, souci } = prise;
  const [marche, attend, micro] = [etat === 'enregistre', etat === 'attend', origine === 'entree'];
  const [cx, cy, R] = [44, y + h / 2, Math.min(h / 2 - 4, 20)];
  rond(E, cx, cy, R, marche || attend ? BLANC : MOT, { teinte: marche ? ROUGE : attend ? AMBRE : null });
  if (marche) grain(E, cx, cy, BLANC, R * 0.6, ROUGE);
  else rond(E, cx, cy, R * 0.62, CLAIR, { teinte: attend ? AMBRE : ROUGE });
  const sourd = micro && entree.pourquoi !== null ? T.pourquoi[entree.pourquoi] : null;
  const dit = marche || attend ? T.arreter : micro ? T.enregistrer : T.attraper;
  const dessous =
    souci !== null
      ? T.souci[souci]
      : marche
        ? T.ecrit
        : attend && micro
          ? entree.depart === 'bar' && entree.reste === null
            ? T.sansMesure
            : T.attend[entree.depart]
          : (sourd ?? (micro ? '' : T.derniere(mesures)));
  mot(E, 78, cy - (dessous === '' ? 5 : 12), dit, { n: BLANC, z: 2.4 });
  if (dessous !== '') lib(E, 78, cy + 7, dessous, { n: CLAIR, z: 1.25 });
  X.cible(MARGE, y, LARGE, h, { nom: 'le rond', faire: () => enregistreur.basculer() });
}

/** Ce que le bras en fait : le toucher la lui donne. */
function ceQuOnEnFait(X: Contexte, y: number, h: number, teinte: Teinte): void {
  const { fait, occupe, auFut } = enregistreur;
  const r = h / 3;
  const l: readonly (readonly [Devenir, string, string])[] = [
    ['son', auFut ? T.faire.fut : T.faire.son, auFut ? T.dits.fut : T.dits.son],
    ['boucle', T.faire.boucle, T.dits.boucle],
    ['decoupe', T.faire.decoupe, T.dits.decoupe],
  ];
  for (const [i, [quoi, nom, dit]] of l.entries()) {
    const m = y + (i + 0.5) * r;
    choix(X.E, 128, m - 13, nom, fait === quoi, { teinte, z: 2.4, n: occupe ? ETEINT : CLAIR });
    lib(X.E, 128, m + 11, dit, { a: 'c', n: occupe ? ETEINT : FAIBLE, z: 1.2 });
    if (!occupe)
      X.cible(MARGE, y + i * r, LARGE, r, { nom: `en faire ${quoi}`, faire: () => void enregistreur.donner(quoi) });
  }
}

function leBas(X: Contexte, y: number, h: number): void {
  const m = y + h / 2 - 5;
  const faite = prise.faite !== null;
  const souci = faite && prise.souci !== null ? T.souci[prise.souci] : null;
  const l = [
    { mot: T.fini, nom: 'fini', n: CLAIR, faire: () => enregistreur.finir() },
    ...(faite
      ? [
          { mot: T.encore, nom: 'encore', n: CLAIR, faire: () => enregistreur.encore() },
          { mot: souci ?? T.garder, nom: 'garder', n: BLANC, faire: () => void enregistreur.garder() },
        ]
      : [{ mot: T.liste, nom: 'la liste', n: CLAIR, faire: () => enregistreur.revenir() }]),
  ];
  const w = LARGE / l.length;
  for (const [i, { mot: dit, nom, n, faire }] of l.entries()) {
    mot(X.E, MARGE + (i + 0.5) * w, m, dit, { n: enregistreur.occupe ? ETEINT : n, a: 'c', z: 1.8 });
    X.cible(MARGE + i * w, y, w, h, { nom, faire });
  }
}
