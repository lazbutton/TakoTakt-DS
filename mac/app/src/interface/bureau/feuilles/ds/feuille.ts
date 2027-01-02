// Avant d'envoyer un morceau à la DS : qui va à chacune de ses cinq places, ce que chacun devient, et ce qui se perd. Rien ne
// part d'ici sans que tout cela se soit vu.
import { FUTS } from '../../../../gen/registre';
import { nomDeLaPiste, SORTES, type LigneVersDs } from '../../../../modele';
import { VERS_LA_DS as T } from '../../../textes/bureau-ds';
import { poserUnDessin } from '../../dessin';
import { candidats, variationsPour, type Candidat } from '../../ds/choisir';
import { motsDe } from '../../ds/devenir';
import { bureau } from '../../etat.svelte';
import type { Contexte, Lieu, Zone } from '../../page';
import {
  BLANC,
  bouton,
  CLAIR,
  coupe,
  couleurDuBras,
  court,
  FAIBLE,
  largeurMot,
  lib,
  MOT,
  mot,
  mots,
  signe,
  trait,
  type OptionsDeBouton,
  type Teinte,
} from '../../traits';
import { versLaDs } from './etat.svelte';

const [DROITE, AIR, TETE, PIED] = [300, 40, 44, 44] as const;
/** Dans une place : son signe, son nom, et où commence ce qu'on y choisit. */
const [NOM, CHOIX] = [26, 92] as const;
/** Entre deux pertes : la police n'a pas de virgule. */
const ENTRE = 14;
/** Le morceau entier, puis l'envoi. */
const [ENTIER, ENVOI] = [100, 150] as const;
/** Les pas de son dessin : il paraît, la lettre au bec ; il se pose ; la lettre est à ses pieds. */
const [PARAIT, TOUCHE, POSE] = [1.5, 8, 16.4] as const;

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  zones(b): readonly Zone[] {
    const l = b.l - DROITE - AIR;
    const [y, h] = [b.y + 8 + TETE, b.h - 16 - TETE - PIED];
    const r = h / T.places.length;
    const xd = b.x + b.l - DROITE;
    const z = DROITE / 128;
    return [
      { nom: 'vers la ds', x: b.x, y: b.y + 8, l, h: TETE, air: [6, 0, 4, 0], dessiner: tete },
      ...T.places.map((_, k): Zone => ({ nom: `place ${k}`, x: b.x, y: y + k * r, l, h: r, air: [6, 0, 6, 0], dessiner: (X, w, hh) => unePlace(X, w, hh, k) })), // prettier-ignore
      { nom: 'ceux qui restent', x: b.x, y: y + h, l, h: PIED, air: [6, 0, 4, 0], dessiner: ceuxQuiRestent },
      { nom: 'le pigeon', x: xd, y: b.y + 8, l: DROITE, h: 64 * z, dessiner: (X) => lePigeon(X, z) },
      { nom: 'le morceau entier', x: xd, y: b.y + 8 + 64 * z + 10, l: DROITE, h: ENTIER, air: [6, 0, 6, 0], dessiner: leMorceau }, // prettier-ignore
      {
        nom: 'l’envoi',
        x: xd,
        y: b.y + 8 + 64 * z + 10 + ENTIER,
        l: DROITE,
        h: ENVOI,
        air: [10, 0, 10, 2],
        dessiner: lEnvoi,
      },
    ];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key !== 'Escape') return e.key !== ' ' && e.key !== 'Tab' && e.key.length === 1;
    revenir();
    return true;
  },
};
/** On en vient toujours. */
const revenir = (): void => bureau.ouvrir('songs');

function tete(X: Contexte, l: number, h: number): void {
  const w = mot(X.E, 0, h / 2 - 9, coupe(court(versLaDs.nom, 40), l - 90, 3), { n: BLANC, z: 3 });
  lib(X.E, w + 14, h / 2 - 3, T.titre, { n: MOT });
}

const teinteDe = (tranche: number): Teinte => couleurDuBras(versLaDs.projet.places.indexOf(tranche) + 1);
const nomDe = (c: Candidat): string => {
  const nom = court(nomDeLaPiste(versLaDs.projet, c.tranche), 16);
  return c.imprime ? T.imprime(nom) : nom;
};

function unePlace(X: Contexte, l: number, h: number, place: number): void {
  const { E } = X;
  const { projet: p, choix, bras } = versLaDs;
  const ici = choix[place] ?? null;
  const teinte = ici === null ? null : teinteDe(ici.tranche);
  const m = Math.min(h * 0.24, 20);
  trait(E, [[0, 0], [l, 0]], 2, { gras: 0.5 }); // prettier-ignore
  signe(E, SORTES[place] ?? 'melodie', 9, m, ici === null ? FAIBLE : BLANC, teinte);
  lib(E, NOM, m - 3.5, T.places[place] ?? '', { n: ici === null ? FAIBLE : CLAIR });

  // Qui peut y aller ; celui qui y va est souligné, à sa teinte. Personne : la place part vide.
  const l_ = candidats(p, place);
  const est = (c: Candidat): boolean => ici?.tranche === c.tranche && ici.imprime === c.imprime;
  const liste: (readonly [string, () => void, OptionsDeBouton])[] = [
    ...l_.map((c) => [nomDe(c), () => versLaDs.asseoir(place, c), { la: est(c), teinte: teinteDe(c.tranche), nom: `place ${place} ${c.imprime ? 'imprimé' : 'bras'} ${c.tranche}` }] as const), // prettier-ignore
    [T.personne, () => versLaDs.asseoir(place, null), { la: ici === null, nom: `place ${place} personne` }],
  ];
  const large = liste.reduce((s, [nom]) => s + largeurMot(nom, 1.5) + 18, 0);
  mots(X, CHOIX, m - 12, 24, liste, { ecart: large > l - CHOIX ? 11 : 18, z: large > l - CHOIX ? 1.25 : 1.5, n: MOT });
  if (ici === null) return;

  // Ce qu'il devient, d'abord ; puis ce qu'il perd.
  const y = m + 14;
  const [sort, pertes] = motsDe(bras.find((x) => x.tranche === ici.tranche) ?? { tranche: ici.tranche, place: null, sort: 'laisse', pertes: [] }); // prettier-ignore
  const w = lib(E, CHOIX, y + 4, sort, { n: BLANC, teinte });
  let u = CHOIX + w;
  let v = y + 4;
  for (const x of pertes) {
    const large_ = largeurMot(x, 1.5) + ENTRE;
    // Deux lignes : tout se lit.
    if (u + large_ > l && v < y + 16) [u, v] = [CHOIX, v + 13];
    u += lib(E, u + ENTRE, v, x, { n: MOT }) + ENTRE;
  }

  // Sa variation, et d'un kit, ses trois fûts.
  const yv = h - 26;
  const variations = variationsPour(p, place, ici);
  let x = CHOIX;
  if (variations.length > 1)
    x = mots(X, CHOIX, yv, 24, variations.map((k) => [T.variations[k] ?? '', () => versLaDs.varier(place, k), { la: k === ici.variation, teinte, nom: `place ${place} variation ${k}` }]), { ecart: 18, n: MOT }) + 34; // prettier-ignore
  if (ici.futs === undefined) return;
  mots(X, x, yv, 24, ici.futs.map((f, rang) => [court(FUTS[f]?.[0] ?? ''), () => versLaDs.changerLeFut(rang), { nom: `fût ${rang}` }]), { ecart: 20, n: CLAIR }); // prettier-ignore
}

function ceuxQuiRestent(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { projet: p, devient } = versLaDs;
  const la = devient.bras.filter((x) => x.place === null);
  // Un bras qui reste là de lui-même dit pourquoi.
  const nomEtRaison = ({ tranche, pertes }: LigneVersDs): string =>
    [court(nomDeLaPiste(p, tranche), 16), ...pertes.map((x) => T.pertes[x])].join(' · ');
  trait(E, [[0, 0], [l, 0]], 2, { gras: 0.5 }); // prettier-ignore
  const m = h / 2 - 3.5;
  if (la.length === 0) return void lib(E, 0, m, T.toutVa, { n: MOT });
  lib(E, 0, m, T.restent, { n: BLANC });
  lib(E, CHOIX, m, coupe(la.map(nomEtRaison).join('   '), l - CHOIX, 1.5), { n: MOT });
}

/** Le pigeon attend, la lettre à ses pieds ; pendant l'envoi il vole avec elle, et la pose quand elle est arrivée. */
function lePigeon(X: Contexte, z: number): void {
  const { moment, part, nom } = versLaDs;
  const vole = moment.quoi === 'part';
  poserUnDessin(
    X,
    {
      ecran: 'pigeon',
      molette: -1,
      tranche: 0,
      cle: 'pigeon',
      // Il avance avec ce qui est fait, pas avec le temps.
      pas: () => (vole ? PARAIT + (TOUCHE - PARAIT) * part : POSE),
      etat: () => ({ v: [0, 0, 0, 0], nom: court(moment.quoi === 'part' ? moment.nom : nom, 12) }),
    },
    0,
    0,
    z,
    { fige: true, muet: true },
  );
  if (vole) lib(X.E, 0, 57 * z, part >= 1 ? T.range : T.vole(part), { n: BLANC, z: 2 });
}

function leMorceau(X: Contexte, l: number): void {
  const { E } = X;
  const { bras, devient, deplus } = versLaDs;
  const vont = bras.filter((x) => x.place !== null).length;
  mot(E, 0, 4, vont === bras.length ? T.toutes : T.sur(vont, bras.length), { n: BLANC });
  lib(E, 0, 30, T.duMorceau, { n: FAIBLE });
  const pertes = [...devient.morceau.map((x): string => T.morceau[x]), ...deplus];
  for (const [i, dit] of (pertes.length === 0 ? [T.rien] : pertes).entries())
    lib(E, 66, 30 + i * 14, coupe(dit, l - 66, 1.5), { n: pertes.length === 0 ? MOT : deplus.includes(dit) ? BLANC : CLAIR }); // prettier-ignore
}

function lEnvoi(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { destinations, destination, ecoute, moment, occupe, deplus, lourd, tropVieille } = versLaDs;
  bouton(X, l - 60, h - 34, 60, 30, T.annuler, revenir, { a: 'd', z: 2, marge: 8 });
  if (!versLaDs.peut) return;
  lib(E, 0, 8, T.vers, { n: FAIBLE });
  if (destinations.length === 0) {
    lib(E, 30, 8, T.personneLa, { n: CLAIR });
    const lignes = ecoute === 'refuse' || ecoute === 'pris' ? T.sansWifi[ecoute] : T.comment;
    for (const [i, dit] of lignes.entries()) lib(E, 30, 26 + i * 14, coupe(dit, l - 30, 1.25), { n: MOT, z: 1.25 });
  } else {
    let x = 30;
    let y = 0;
    for (const d of destinations.slice(0, 6)) {
      const nom = coupe(court(d.nom, 24), l - 40, 1.5);
      const w = largeurMot(nom, 1.5) + 18;
      if (x + w > l + 9) [x, y] = [30, y + 26];
      bouton(X, x - 9, y, w, 24, nom, occupe ? null : () => versLaDs.viser(d.id), { la: d.id === destination?.id, n: MOT, nom: `vers ${d.nom}` }); // prettier-ignore
      x += w;
    }
    // Avant que rien ne parte : cette DS est trop vieille, ou l'est peut-être.
    const lignes = tropVieille === 'oui' ? T.tropVieille : tropVieille === 'peut-être' ? T.surUneCarte : [];
    for (const [i, ligne] of lignes.entries())
      lib(E, 30, y + 32 + i * 14, coupe(ligne, l - 30, 1.25), { n: i === 0 ? CLAIR : MOT, z: 1.25 });
  }

  const dit =
    moment.quoi === 'prepare'
      ? `${T.prepare} ${'. '.repeat(versLaDs.attente % 4)}`
      : moment.quoi === 'fini'
        ? T.arrive(court(moment.fichier.replaceAll('_', ' '), 24), court(moment.vers, 16))
        : moment.quoi === 'rate'
          ? T.rate[moment.raison]
          : lourd
            ? T.lourd
            : '';
  if (dit !== '') lib(E, 0, h - 52, coupe(dit, l, 1.5), { n: BLANC });
  if (occupe)
    bouton(X, 0, h - 34, 60, 30, T.arreter, () => versLaDs.arreter(), { z: 2, n: BLANC, a: 'g', marge: 8 }); // prettier-ignore
  else {
    const peut = destination !== null && !lourd && tropVieille !== 'oui' && versLaDs.bras.some((x) => x.place !== null);
    const mot_ = deplus.length > 0 ? T.partQuandMeme : T.part;
    bouton(X, 0, h - 34, largeurMot(mot_, 2) + 10, 30, mot_, peut ? () => void versLaDs.envoyer() : null, { z: 2, n: BLANC, a: 'g', nom: 'SEND', marge: 8 }); // prettier-ignore
  }
}
