// Les plugins de ce Mac dans SOUND (S622) : les choisir, leur fenêtre, leurs huit réglages, et ce que le bras devient sur les
// autres appareils. La place est celle que laisse ../greffons.ts ; ce que le moteur en dit et ce qu'on lui demande passe par
// atelier.plugins (../../../etat/plugins.svelte.ts). Un plugin joue dans le moteur : ici, on n'en voit que ce qu'il dit.
import { effetDe, idDeLaPlace, PLUGIN, SYNTHE, type Effet, type Projet } from '../../../../modele';
import { sansCadre } from '../../../bras/sound/epure';
import { montrer, regler, type Dessin, type Montre } from '../../../bras/sound/montre';
import { atelier } from '../../../etat/atelier.svelte';
import type { PlaceMontree } from '../../../etat/boutons';
import { magasin } from '../../../etat/magasin.svelte';
import { parEditeur, type Trouve } from '../../../etat/plugins';
import { pageDeLEffet } from '../../../pupitre/pages';
import { GREFFONS as T } from '../../../textes/bureau-greffons';
import { bureau } from '../../etat.svelte';
import type { Contexte, Zone } from '../../page';
import type { Case, Groupe } from '../../panneaux/reglage/groupe';
import type { Boite } from '../../place';
import { inserer, remplacer } from '../effets';
import { emplacementDe } from '../etapes';
import { montre, son } from '../etat.svelte';
import type { Greffons } from '../greffons';
import {
  BLANC,
  bouton,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  ETEINT,
  FAIBLE,
  forme,
  largeurMot,
  lib,
  MOT,
  mot,
  trait,
  type Teinte,
} from '../../traits';
import { greffes, PRES } from './etat.svelte';
import { laLigne, lesLettres } from './imprimer';
import { ailleurs, aUnPlugin, type Devient } from './loi';

type Quoi = 'effet' | 'synthe';

// --- Les choisir ------------------------------------------------------------------------------------------------------

/** Une colonne, au moins ; une rangée ; ce que prend la tête. */
const [COLONNE, RANGEE, TETE] = [190, 40, 34] as const;

/** Ceux qu'on cherche, par éditeur, dans l'ordre. */
function trouves(quoi: Quoi): readonly Trouve[] {
  const { liste, synthes } = atelier.plugins;
  const l = quoi === 'synthe' ? synthes : (liste?.trouves ?? []);
  return parEditeur(l, son.cherche, T.sansEditeur).flatMap((e) => e.plugins);
}
function liste(b: Boite, quoi: Quoi): readonly Zone[] {
  return [
    { nom: 'les plugins, combien', ...b, h: TETE, air: [2, 0, 2, 0], dessiner: (X, l, h) => laTete(X, l, h, quoi) },
    { nom: 'les plugins', ...b, y: b.y + TETE, h: b.h - TETE, air: [4, 0, 10, 0], dessiner: (X, l, h) => lesNoms(X, l, h, quoi) }, // prettier-ignore
  ];
}
function laTete(X: Contexte, l: number, h: number, quoi: Quoi): void {
  const { liste: x } = atelier.plugins;
  const la = trouves(quoi).length;
  const cherche = !magasin.pret || x === null || x.cherche === 1;
  const tape = son.cherche.trim() !== '';
  const dit = cherche && la === 0 ? T.cherche(x?.faits ?? 0, x?.total ?? 0) : tape && la === 0 ? T.rien : T.combien(la, quoi); // prettier-ignore
  lib(X.E, 0, h / 2 - 4, dit, { n: MOT });
  bouton(X, l - 90, 0, 90, h - 4, T.encore, cherche ? null : () => atelier.plugins.chercher(true), { a: 'd', n: MOT });
}
function lesNoms(X: Contexte, l: number, h: number, quoi: Quoi): void {
  const { E } = X;
  const ceux = trouves(quoi);
  const colonnes = Math.max(Math.floor(l / COLONNE), 1);
  const w = l / colonnes;
  const vues = Math.max(Math.floor(h / RANGEE), 1);
  const rangees = Math.ceil(ceux.length / colonnes);
  const plusBas = Math.max(rangees - vues, 0);
  const haut = Math.min(greffes.haut, plusBas);
  const molette = (crans: number): void => void (greffes.haut = Math.min(Math.max(haut - crans, 0), plusBas));
  for (const [k, t] of ceux.slice(haut * colonnes, (haut + vues) * colonnes).entries()) {
    const [x, y] = [(k % colonnes) * w, Math.floor(k / colonnes) * RANGEE];
    prise(E, x + 7, y + RANGEE / 2 - 1, MOT, 0.55);
    mot(E, x + 24, y + 6, coupe(court(t.nom, 40), w - 34, 2), { n: CLAIR });
    lib(E, x + 24, y + 22, coupe(court(t.editeur.trim() || T.sansEditeur, 40), w - 34, 1.25), { n: FAIBLE, z: 1.25 });
    X.cible(x - 4, y, w - 6, RANGEE, { nom: `prendre ${t.nom}`, faire: () => prendre(t, quoi), molette });
  }
  if (plusBas === 0) return;
  const y = (haut / rangees) * h;
  trait(E, [[l + 6, y], [l + 6, y + (vues / rangees) * h]], ETEINT, { gras: 1.2 }); // prettier-ignore
}
/** Le poser tel qu'il est neuf ; sa fenêtre s'ouvrira d'elle-même : c'est là qu'il se règle. */
function prendre(t: Trouve, quoi: Quoi): void {
  const { projet: p, piste: tranche } = atelier;
  const plugin = { id: t.id, nom: t.nom, editeur: t.editeur, etat: '' };
  if (quoi === 'synthe') {
    atelier.plugins.poserUnSynthe(tranche, t);
    son.cherche = '';
    son.aller('synthe');
    return;
  }
  const effet: Effet = { sorte: PLUGIN, reglages: {}, plugin };
  const i = emplacementDe(son.etape);
  const fait = son.choix === 'remplacer' && i !== null ? remplacer(tranche, i, effet) : inserer(p, tranche, i, effet);
  if (fait === null) return son.fermer();
  atelier.faire(fait.operation);
  greffes.attendu = { tranche, rang: fait.emplacement, id: t.id };
  son.pose(fait.emplacement);
}

// --- Ses huit réglages ---------------------------------------------------------------------------------------------------

const PRISE = sansCadre('prise');
/** Au-delà, un bouton à crans se tourne comme un nombre. */
const CRANS_AU_PLUS = 12;

/** Sa fiche dans la prise, et quatre de ses réglages en perles sur le fil : la moitié où est celui-ci. */
function dessinDe(tranche: number, rang: number, place: number): Dessin {
  const base = pageDeLEffet(tranche, Math.min(rang, SYNTHE - 1), PLUGIN);
  if (base === null) throw new Error('pas de dessin pour un plugin');
  const de = place < 4 ? 0 : 4;
  return {
    page: {
      ...base,
      molette: place - de,
      cle: `plugin ${tranche} ${rang} ${de}`,
      etat(p, d) {
        const e = effetDe(p, tranche, rang);
        const quatre = atelier.plugins.places(tranche, rang, e).slice(de, de + 4);
        return {
          ...base.etat(p, d),
          v: [0, 1, 2, 3].map((i) => Math.round((quatre[i]?.valeur ?? 0.5) * 100)),
          noms: [0, 1, 2, 3].map((i) => court(quatre[i]?.nom ?? '', 10)),
          nom: court(e?.plugin?.nom ?? '', 10),
          fort: d.niveaux[tranche] ?? 0,
        };
      },
    },
    dessin: PRISE,
  };
}
function laCase(p: Projet, tranche: number, rang: number, place: number, x: PlaceMontree | null): Montre {
  const adresse = { tranche, rang, id: idDeLaPlace(place) };
  const m = montrer(p, adresse, { nom: x?.nom ?? T.place(place + 1), dessin: dessinDe(tranche, rang, place) });
  if (x === null) return { ...m, vain: true, dit: T.libre, place: 0 };
  const clair = atelier.plugins.enClair(tranche, rang, x.bouton);
  const deux = x.crans === 1 ? (x.valeur > 0.5 ? T.oui : T.non) : String(Math.round(x.valeur * 100));
  const dit = clair !== undefined && Math.abs(clair.valeur - x.valeur) <= PRES && clair.texte.trim() !== '' ? court(clair.texte, 12) : deux; // prettier-ignore
  const tenue = { ...m, dit, vain: x.la === false };
  if (x.crans < 1 || x.crans > CRANS_AU_PLUS) return tenue;
  // Un bouton à positions avance de l'une à l'autre.
  return {
    ...tenue,
    choix: x.crans + 1,
    place: Math.round(x.valeur * x.crans),
    ecrire(vers) {
      const v = Math.min(Math.max(Math.round(vers), 0), x.crans) / x.crans;
      return v === x.valeur ? null : regler(adresse, v);
    },
  };
}
const groupe = (tranche: number, rang: number): Groupe => ({
  lire(p): readonly Case[] {
    const e = effetDe(p, tranche, rang);
    return atelier.plugins.places(tranche, rang, e).map((x, k) => laCase(p, tranche, rang, k, x));
  },
  // La valeur que le plugin dit être la sienne au départ.
  remettre(p, m) {
    const x = atelier.plugins.places(tranche, rang, effetDe(p, tranche, rang)).find((y) => y !== null && idDeLaPlace(y.place) === m.adresse.id); // prettier-ignore
    return x === null || x === undefined || x.la === undefined || x.valeur === x.defaut
      ? null
      : regler(m.adresse, x.defaut);
  },
});

// --- Ce que le bras devient ailleurs --------------------------------------------------------------------------------------

const LIGNE = 22;

function lesAppareils(X: Contexte, l: number): void {
  const { E } = X;
  const p = montre();
  const { piste: tranche } = atelier;
  const { telephone, ds } = ailleurs(p, tranche);
  const teinte = couleurDuBras(bureau.place);
  // Là où un plugin manque, l'imprimé le remplace sur ce Mac aussi.
  const imprime = atelier.impressions.joue(tranche);
  const ici = imprime ? null : surCeMac(p, tranche);
  const lignes: readonly (readonly [Appareil, string, string, boolean])[] = [
    [mac, T.appareils.mac, imprime ? T.ailleurs.ecoute : (ici ?? T.ailleurs.telQuel), ici === null],
    [telephone_, T.appareils.telephone, T.ailleurs[telephone], bien(telephone)],
    [laDs, T.appareils.ds, T.ailleurs[ds], bien(ds)],
  ];
  for (const [k, [glyphe, nom, dit, va]] of lignes.entries()) {
    const m = (k + 0.5) * LIGNE;
    glyphe(E, 20, m, va ? BLANC : MOT, va ? teinte : null);
    lib(E, 42, m - 4, nom, { n: CLAIR });
    lib(E, 88, m - 4, coupe(court(dit, 40), 160, 1.5), { n: va ? BLANC : MOT });
  }
  // Ce qui est imprimé se voit même tant que son app ne sait pas ouvrir le morceau.
  if (p.pistes[tranche]?.imprime !== undefined && aUnPlugin(p, tranche)) {
    const x = 88 + largeurMot(T.ailleurs[telephone], 1.5) + 12;
    lesLettres(X, x, 1.5 * LIGNE - 4, p, tranche);
    if (atelier.impressions.etat(tranche)?.perime === true)
      lib(E, x + 62, 1.5 * LIGNE - 3, T.ailleurs.change, { n: CLAIR, z: 1.25 });
  }
  laLigne(X, 3 * LIGNE + 2, l, p, tranche, teinte);
}
const bien = (d: Devient): boolean => d === 'telQuel' || d === 'imprime';
/** Pourquoi l'un de ses plugins ne joue pas ici ; null : ils jouent tous. */
function surCeMac(p: Projet, tranche: number): string | null {
  const siens = atelier.plugins.muets({ ...p, pistes: p.pistes.map((x, t) => (t === tranche ? x : undefined)) as Projet['pistes'] }); // prettier-ignore
  const [un] = siens;
  if (un === undefined) return null;
  return un.etat === 'charge' ? T.ailleurs.charge : un.etat === 'manque' ? T.ailleurs.manque : T.ailleurs.arrete;
}

// Les trois appareils et la fiche, au même trait que le reste (outils/maquettes_bureau/source/glyphes.js).
type Appareil = (E: Contexte['E'], x: number, y: number, n: number, teinte: Teinte | null) => void;
const Z = 0.8;
const mac: Appareil = (E, x, y, n, teinte) => {
  forme(E, x - 9.5 * Z, y - 8 * Z, 19 * Z, 13 * Z, n, { r: 1.6 * Z, teinte });
  trait(E, [[x - 12 * Z, y + 7 * Z], [x + 12 * Z, y + 7 * Z]], n, { teinte }); // prettier-ignore
};
const telephone_: Appareil = (E, x, y, n, teinte) =>
  forme(E, x - 5 * Z, y - 9 * Z, 10 * Z, 18 * Z, n, { r: 2.4 * Z, teinte });
const laDs: Appareil = (E, x, y, n, teinte) => {
  forme(E, x - 8 * Z, y - 9 * Z, 16 * Z, 9 * Z, n, { r: 2 * Z, teinte });
  forme(E, x - 8 * Z, y, 16 * Z, 9 * Z, n, { r: 2 * Z, teinte });
};
function prise(E: Contexte['E'], x: number, y: number, n: number, z: number): void {
  const l = (P: readonly (readonly [number, number])[]): void => trait(E, P.map(([a, b]) => [x + a * z, y + b * z]), n); // prettier-ignore
  l([[-3.4, -15], [-3.4, -8]]); // prettier-ignore
  l([[3.4, -15], [3.4, -8]]); // prettier-ignore
  l([[-7, -8], [7, -8], [7, -2], [5.8, 1.6], [3.4, 4], [1.7, 6.2], [1.4, 9], [-1.4, 9], [-1.7, 6.2], [-3.4, 4], [-5.8, 1.6], [-7, -2], [-7, -8]]); // prettier-ignore
  l([[0, 9], [0, 18]]); // prettier-ignore
}

export const greffons: Greffons = {
  liste,
  premier(quoi) {
    const [t] = son.cherche.trim() === '' ? [] : trouves(quoi);
    if (t !== undefined) prendre(t, quoi);
  },
  groupe,
  actes(tranche, rang) {
    const id = effetDe(montre(), tranche, rang)?.plugin?.id;
    if (id === undefined) return [];
    const etat = atelier.plugins.etat(tranche, rang, id);
    if (etat === 'la') return [{ mot: T.fenetre, faire: () => atelier.plugins.ouvrir(tranche, rang), fort: true }];
    // Il manque, ou le moteur l'a écarté : regarder encore lui rend sa chance.
    return etat === 'charge' ? [] : [{ mot: T.encore, faire: () => atelier.plugins.chercher(true), fort: true }];
  },
  ailleurs: (b) => [
    { nom: 'ailleurs', ...b, h: Math.min(3 * LIGNE + 28, b.h), air: [2, 1, 2, 1], dessiner: lesAppareils },
  ],
};
