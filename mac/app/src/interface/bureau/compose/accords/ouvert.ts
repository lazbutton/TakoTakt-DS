// Ce qui s'ouvre sur place dans COMPOSE, devant tout : l'accord qu'on a cliqué dans la règle, et la tonalité. Le son du bras, à droite, ne bouge
// pas. D'après la maquette (vivant.js, « popover »), avec tout ce que l'app sait d'un accord : les trente et une sortes, BEATS, INVERT,
// SPREAD, OCTAVE. Les mêmes pièces qu'à droite de COMPO (../../panneaux/accord/, ../../panneaux/morceau/).
import { HARMONIE } from '../../../textes/bureau-harmonie';
import { ACCORDS as T } from '../../../textes/compose-accords';
import { atelier } from '../../../etat/atelier.svelte';
import { lAccord, tempsDe } from '../../../bras/chords/loi';
import { ecriture } from '../../compo/etat.svelte';
import { bureau } from '../../etat.svelte';
import { accord, nomDe } from '../../harmonie/accord.svelte';
import { teinteDesAccords } from '../../harmonie/teinte';
import { contour, ouvert as ouverture } from '../../mouvement';
import type { Contexte, Zone } from '../../page';
import type { Boite } from '../../place';
import { lAccordChoisi, LIGNES } from '../../panneaux/accord/accord';
import { dansLeTon, parmiTous, SEPT, TOUS } from '../../panneaux/accord/choix';
import { leMorceau } from '../../panneaux/morceau/morceau';
import { taper } from '../../panneaux/morceau/panneau';
import type { Groupe } from '../../panneaux/reglage/groupe';
import { LARGEUR, poserLesLignes, RANG } from '../../panneaux/reglage/ligne';
import { LARGE } from '../../panneaux/reglage/place';
import { BLANC, bouton, chevron, CLAIR, ETEINT, forme, largeurMot, lib, mots, MOT, trait, voile, type OptionsDeBouton } from '../../traits'; // prettier-ignore
import { compose } from '../etat.svelte';
import type { PlaceDeCompose } from '../place';
import { dit } from './dit.svelte';
import { ouvert, suiteTiree } from './etat.svelte';
import { motDeLaTonalite } from './harmonie';
import { ACCORDS_MAX, couper } from './loi';
import { echelle } from './regle';
import { vue } from './vue.svelte';

const [BORD, RANGEE] = [8, 26] as const;
const LARGEUR_DE_L_ACCORD = LARGE + 2 * BORD;
/** Une des deux flèches qui le rangent. */
const PAS_DE_COTE = 22;

/** Un fond noir, rien de dessous ne se touche au travers, et son contour se trace. */
function fond(X: Contexte, nom: string, cle: string, l: number, h: number): void {
  X.E.vider(0, 0, l, h);
  X.cible(0, 0, l, h, { nom, nue: true });
  contour(X, cle, 0.5, 0.5, l - 1, h - 1, CLAIR);
}

// --- L'accord -----------------------------------------------------------------------------------------------------------

const hautDuChoix = (): number => (accord.tous ? TOUS : SEPT);
function boiteDeLAccord(C: PlaceDeCompose): Boite | null {
  const { accords: r, grille } = C;
  if (compose.accord === null || r === null || grille === null || vue.regle.propose) return null;
  const a = vue.regle.accords.find((x) => x.k === accord.place);
  const x = grille.x + echelle(grille.l).x(a?.de ?? 0) - 5;
  const h = BORD + hautDuChoix() + RANG + 2 * RANGEE + 4;
  const l = LARGEUR_DE_L_ACCORD;
  return { x: Math.min(Math.max(x, grille.x - 5), grille.x + grille.l - l), y: r.y + r.h - 1, l, h };
}

function lAccordOuvert(X: Contexte, l: number, h: number): void {
  fond(X, 'l’accord ouvert', 'accord ouvert', l, h);
  voile(X.E, ouverture(X, 'accord ouvert'), () => {
    X.dans(BORD, BORD - 2, accord.tous ? parmiTous : dansLeTon);
    let y = BORD + hautDuChoix();
    const lignes = lAccordChoisi.lire(atelier.projet).slice(0, LIGNES);
    poserLesLignes(X, BORD, y, lignes, lAccordChoisi, { teinte: teinteDesAccords() });
    y += RANG;
    lesActes(X, l, y);
    y += RANGEE;
    trait(X.E, [[BORD, y + 1], [l - BORD, y + 1]], ETEINT, { gras: 0.5 }); // prettier-ignore
    pourQui(X, l, y + 2);
  });
}
function lesActes(X: Contexte, l: number, y: number): void {
  const { nombre, place, vue: q } = accord;
  const coupe = nombre < ACCORDS_MAX && tempsDe(lAccord(q, place)) >= 2;
  // Le ranger : une place plus tôt, une place plus tard.
  for (const [i, [s, sens, oui]] of (
    [
      [HARMONIE.plusTot, -1, place > 0],
      [HARMONIE.plusTard, 1, place < nombre - 1],
    ] as const
  ).entries()) {
    // prettier-ignore
    const x = BORD + i * PAS_DE_COTE;
    chevron(X.E, x + PAS_DE_COTE / 2, y + RANGEE / 2, sens, oui ? CLAIR : ETEINT, 4);
    if (oui) X.cible(x, y, PAS_DE_COTE, RANGEE, { nom: s, faire: () => accord.deplacer(place + sens) });
  }
  mots(
    X,
    BORD + 2 * PAS_DE_COTE + 8,
    y,
    RANGEE,
    [
      [T.couper, coupe ? () => accord.refaire(couper) : null, { nom: 'couper l’accord' }],
      [HARMONIE.lier, nombre > 1 ? () => accord.lier() : null],
      [HARMONIE.oter, nombre > 1 ? () => accord.oter() : null, { nom: 'ôter l’accord' }],
    ],
    { ecart: 13 },
  );
  const { tous } = accord;
  const s = tous ? HARMONIE.dansLeTon : HARMONIE.toutAccord;
  const w = largeurMot(s, 1.5) + 12;
  bouton(X, l - BORD - w + 2, y, w, RANGEE, s, () => (accord.tous = !tous));
}
/** Pour cette section seule, ou aussi pour celles qui jouent les mêmes : la carte les éclaire. */
function pourQui(X: Contexte, l: number, y: number): void {
  const { memes } = vue;
  const { avec } = accord;
  const o = { teinte: teinteDesAccords(), z: 1.35 } as const satisfies OptionsDeBouton;
  const tient = (noms: string, place: number): string =>
    largeurMot(T.aussi(noms), o.z) <= place ? noms : T.autres(memes.length);
  const seul = T.seulement(nomDe(compose.section));
  const x = BORD + 4;
  const w = largeurMot(seul, o.z);
  const aussi = T.aussi(tient(memes.map(nomDe).join(' · '), l - x - w - 20 - BORD));
  const fin = mots(
    X,
    x,
    y,
    RANGEE,
    [
      [seul, () => (accord.avec = false), { la: !avec || memes.length === 0, nom: 'seulement ici' }],
      ...(memes.length === 0
        ? []
        : [[aussi, () => (accord.avec = true), { la: avec, nom: 'aussi dans les autres' }] as const]),
    ],
    { ecart: 16, ...o },
  );
  const s = dit.mot;
  if (s !== null && fin + 12 + largeurMot(s, 1) <= l - BORD)
    lib(X.E, l - BORD, y + RANGEE / 2 - 2.5, s, { n: MOT, a: 'd', z: 1 });
}

// --- La tonalité --------------------------------------------------------------------------------------------------------

/** KEY, SCALE, SWING : le tempo est dans la barre, TAP le tape d'ici. */
const DANS_L_ORDRE = ['morceau.tonique', 'morceau.mode', 'morceau.swing'];
const laTonalite: Groupe = {
  ...leMorceau,
  lire: (p) => DANS_L_ORDRE.map((id) => leMorceau.lire(p).find((m) => m?.id === id) ?? null),
};
const TAPER = 46;
function boiteDeLaTonalite(C: PlaceDeCompose): Boite | null {
  if (!ouvert.tonalite) return null;
  const l = 3 * LARGEUR + TAPER + 2 * BORD;
  const fin = C.harmonie.x + C.console.l;
  return { x: Math.max(fin - l, C.harmonie.x), y: C.harmonie.y + C.harmonie.h + 1, l, h: RANG + BORD };
}
function laTonaliteOuverte(X: Contexte, l: number, h: number): void {
  fond(X, 'la tonalité ouverte', 'tonalité ouverte', l, h);
  voile(X.E, ouverture(X, 'tonalité ouverte'), () => {
    poserLesLignes(X, BORD, BORD / 2, laTonalite.lire(atelier.projet), laTonalite, { teinte: null });
    // Dès l'appui : c'est là qu'on tape. Deux de suite sont deux temps, jamais un double clic.
    bouton(X, l - BORD - TAPER, BORD / 2, TAPER, RANG, HARMONIE.tap, () => undefined, {
      n: BLANC,
      z: 1.8,
      prendre: taper,
    });
  });
}

// --- Ce qu'on tire -----------------------------------------------------------------------------------------------------

/** Les accords d'une section, sous la souris. */
function etiquette(): Zone | null {
  const { tient } = suiteTiree;
  const l = tient === null ? undefined : vue.ligne[tient.de];
  if (tient === null || l === undefined) return null;
  const s = l.accords.map((a) => a.dit).join('  ');
  const w = largeurMot(s, 1.7) + 14;
  return {
    nom: 'les accords qu’on tire',
    x: tient.x + 8,
    y: tient.y - 20,
    l: w,
    h: 16,
    dessus: true,
    dessiner(X, _l, h) {
      X.E.vider(0, 0, w, h);
      forme(X.E, 0.5, 0.5, w - 1, h - 1, CLAIR);
      lib(X.E, 7, h / 2 - 4, s, { n: BLANC, z: 1.7 });
    },
  };
}

// --- Devant tout -------------------------------------------------------------------------------------------------------

/** La règle, ou la tonalité : un clic là n'a pas à refermer ce qu'il ouvre ou ferme lui-même. */
function garder(C: PlaceDeCompose, accordOuvert: Boite | null, tonalite: Boite | null): void {
  const w = largeurMot(motDeLaTonalite(), 1.25) + 10;
  const leMot = { x: C.harmonie.x + C.console.l - w, y: C.harmonie.y - 2, l: w + 2, h: C.harmonie.h + 4 };
  ouvert.garde = {
    accord: [C.accords, accordOuvert].flatMap((b) => (b === null ? [] : [b])),
    tonalite: [leMot, ...(tonalite === null ? [] : [tonalite])],
  };
}
export function zonesOuvertes(): readonly Zone[] {
  const { C } = ouvert;
  // Ce qui range la page (../../lieux/compose/lieu.ts) : la place qu'on vient de lire a changé avec.
  void [compose.partage, compose.etage, compose.banque, ecriture.sorte, atelier.places.length];
  if (C === null || bureau.lieu !== 'compose' || bureau.feuille !== null) return [];
  const [a, t] = [boiteDeLAccord(C), boiteDeLaTonalite(C)];
  garder(C, a, t);
  const tiree = etiquette();
  return [
    ...(a === null ? [] : [{ nom: 'l’accord, sur place', ...a, dessus: true as const, dessiner: lAccordOuvert }]),
    ...(t === null
      ? []
      : [{ nom: 'la tonalité, sur place', ...t, dessus: true as const, dessiner: laTonaliteOuverte }]),
    ...(tiree === null ? [] : [tiree]),
  ];
}
