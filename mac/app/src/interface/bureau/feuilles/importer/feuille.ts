// Reprendre un morceau de la DS : d'où il vient (la carte, un dossier, ce qu'elle envoie par le Wi-Fi), la liste, et celui
// qu'on regarde : ses accords, ses sons, ses deux écrans. On l'écoute, tel que la DS le joue, puis on le prend. Rien ne
// s'écrit jamais sur la carte.
import { progression } from '../../../etat/accords';
import { imports, type Source } from '../../../etat/import.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { tempo, tonalite } from '../../../etat/vues';
import { auMorceau, valeurDe, type Projet } from '../../../../modele';
import { sonotheque } from '../../../ecrans/sonotheque/sonotheque.svelte';
import { arrivees } from '../../../feuilles/importer/arrivees';
import { POUSSES, sonsDeLImport, TELS_QUELS } from '../../../feuilles/importer/sons.svelte';
import { IMPORT_DU_BUREAU as T } from '../../../textes/bureau-import';
import type { Contexte, Lieu, Zone } from '../../page';
import { enPixels } from '../../pixels';
import { BLANC, bouton, chevron, CLAIR, coupe, couleurDuBras, court, ETEINT, FAIBLE, largeurMot, lib, MOT, mot, mots, nombre, sous, trait } from '../../traits'; // prettier-ignore
import { leJour } from '../songs/loi';
import { reprise } from './etat.svelte';

const [DROITE, AIR, LIGNE, TETE] = [400, 36, 40, 62] as const;
/** L'image des deux écrans (moteur/src/outils/apercu.c) : 256 × 192 au double, l'un sur l'autre, douze lignes entre eux. */
const [IL, IH, SAUT] = [512, 384, 396] as const;
const SOURCES = ['carte', 'dossier', 'wifi'] as const satisfies readonly Source[];
/** La police n'a que des capitales, sans accent ni virgule. */
const net = (s: string): string => court(s.replaceAll(', ', ' · '), 60);

export const feuille: Lieu = {
  besoins: () => ({ bras: false, droite: false, bas: 0 }),
  arriver: () => reprise.arriver(),
  zones(b): readonly Zone[] {
    const l = b.l - DROITE - AIR;
    const xd = b.x + b.l - DROITE;
    const y = b.y + 8;
    return [
      { nom: 'd’où', x: b.x, y, l, h: TETE, air: [12, 0, 4, 0], dessiner: dOu },
      {
        nom: 'les morceaux de la ds',
        x: b.x,
        y: y + TETE,
        l,
        h: b.h - 8 - TETE,
        air: [6, 2, 14, 0],
        dessiner: laListe,
      },
      { nom: 'le morceau de la ds', x: xd, y, l: DROITE, h: b.h - 8, air: [10, 0, 10, 0], dessiner: leMorceau },
    ];
  },
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const pas = { ArrowUp: -1, ArrowDown: 1, PageUp: -reprise.tient, PageDown: reprise.tient }[e.key];
    if (pas !== undefined) reprise.choisir(imports.choisi + pas);
    else if (e.key === 'Enter') void (e.repeat || reprise.prendre());
    // Ici l'espace écoute celui qu'on regarde.
    else if (e.key === ' ') void (e.repeat || imports.basculerEcoute());
    else if (e.key === 'Escape') reprise.fermer();
    else return e.key !== 'Tab' && e.key.length === 1;
    return true;
  },
};

function dOu(X: Contexte, l: number): void {
  const { E } = X;
  const { source, vu } = imports;
  mots(X, 0, 0, 32, SOURCES.map((x) => [T.sources[x], () => void imports.choisirSource(x), { la: x === source, nom: `source ${x}` }]), { ecart: 24, z: 2 }); // prettier-ignore
  if (source === 'wifi') {
    const { ecoute, adresses } = imports.wifi;
    const allume = ecoute === 'oui' || ecoute === 'refuse';
    const W = T.wifi;
    const etat = ecoute === 'oui' ? (adresses.length === 0 ? W.etat.sansReseau : W.etat.oui(adresses)) : W.etat[ecoute];
    lib(E, 0, 44, coupe(etat, l - 90, 1.5), { n: MOT });
    mots(X, l - 62, 34, 28, [
      [W.oui, () => void (allume || imports.ecouterLeWifi(true)), { la: allume, nom: 'wifi oui' }],
      [W.non, () => void (allume && imports.ecouterLeWifi(false)), { la: !allume, nom: 'wifi non' }],
    ], { ecart: 16, n: MOT }); // prettier-ignore
    return;
  }
  if (vu === null) return;
  const n = T.morceaux(imports.fichiers.length);
  lib(E, 0, 44, source === 'dossier' ? `${coupe(net(vu.nom), l - 220, 1.5)} · ${n}` : n, { n: MOT });
  if (source === 'dossier') bouton(X, l - 100, 34, 100, 28, T.autre, () => void imports.choisirDossier(), { a: 'd', marge: 8 }); // prettier-ignore
}

/** Ce qu'il y a à faire quand la liste est vide. */
function vide(): readonly string[] {
  const { source, cartes, vu, wifi } = imports;
  if (source === 'wifi') return wifi.ecoute === 'refuse' ? [...T.vide.wifi, T.wifi.autoriser] : T.vide.wifi;
  if (vu !== null) return T.vide.sansMorceau;
  return source === 'dossier' ? T.vide.dossier : cartes === null ? T.vide.cherche : T.vide.carte;
}

function laListe(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { fichiers, choisi, source, wifi } = imports;
  const { arrive } = wifi;
  let haut = 0;
  if (source === 'wifi' && arrive !== null) {
    lib(E, 0, 6, coupe(T.wifi.arrive(net(arrive.morceau), net(arrive.console), Math.round(arrive.part * 100)), l, 1.5), { n: BLANC }); // prettier-ignore
    trait(E, [[0, 22], [l, 22]], ETEINT); // prettier-ignore
    if (arrive.part > 0) trait(E, [[0, 22], [l * arrive.part, 22]], BLANC); // prettier-ignore
    haut = 34;
  }
  if (fichiers.length === 0) {
    if (haut > 0) return;
    for (const [i, dit] of vide().entries()) lib(E, 0, haut + 8 + i * 18, dit, { n: i === 0 ? CLAIR : MOT });
    if (source === 'dossier' && imports.vu === null) bouton(X, 0, haut + 34, 110, 30, T.autre, () => void imports.choisirDossier(), { a: 'g', marge: 8, n: BLANC, nom: 'choisir un dossier' }); // prettier-ignore
    return;
  }
  const place = h - haut;
  const tient = Math.max(Math.floor(place / LIGNE), 1);
  reprise.tient = tient;
  const { debut } = reprise;
  const xs = l - 104;
  for (const [k, f] of fichiers.slice(debut, debut + tient).entries()) {
    const i = debut + k;
    const y = haut + k * LIGNE;
    const la = i === choisi;
    const lu = imports.lireUn(f);
    const p = lu.etat === 'lu' ? lu.projet : null;
    const nom = coupe(net((p?.nom ?? '') || f.nom), xs - 16, 2);
    const w = mot(E, 0, y + 8, nom, { n: la ? BLANC : p === null ? MOT : CLAIR });
    const dessous =
      p === null ? (lu.etat === 'echec' ? net(lu.pourquoi) : T.lit) : `${tempo(p)} BPM · ${net(tonalite(p))}`;
    lib(E, 0, y + 23, coupe(dessous, xs - 16, 1.25), { n: FAIBLE, z: 1.25 });
    if (la) sous(E, 0, w, y + 35, { n: BLANC });
    if (p !== null) lib(E, xs, y + 12, T.scenes(valeurDe(p, auMorceau('morceau.nb_scenes'))), { n: MOT, z: 1.25 });
    lib(E, l, y + 12, leJour(f.modifie), { n: MOT, z: 1.25, a: 'd' });
    X.cible(-6, y, l + 12, LIGNE, {
      nom: `de la ds ${i + 1}`,
      faire: () => reprise.choisir(i),
      double: () => {
        reprise.choisir(i);
        void reprise.prendre();
      },
      molette: (crans) => reprise.defiler(-crans),
    });
  }
  if (fichiers.length <= tient) return;
  const y = haut + (debut / fichiers.length) * place;
  trait(E, [[l + 11, y], [l + 11, y + (tient / fichiers.length) * place]], ETEINT, { gras: 1.2 }); // prettier-ignore
}

function leMorceau(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { fichier, lecture } = imports;
  bouton(X, l - 60, h - 34, 60, 30, T.fermer, () => reprise.fermer(), { a: 'd', z: 2, marge: 8 });
  if (fichier === null) return;
  const p = lecture.etat === 'lu' ? lecture.projet : null;
  const nom = net((p?.nom ?? '') || fichier.nom);
  nombre(E, 0, 2, court(nom, 16), { n: BLANC });
  if (p === null) return void lib(E, 0, 34, coupe(lecture.etat === 'echec' ? net(lecture.pourquoi) : T.lit, l, 1.5), { n: MOT }); // prettier-ignore
  lib(E, 0, 30, `${tempo(p)} BPM · ${net(tonalite(p))} · ${T.scenes(valeurDe(p, auMorceau('morceau.nb_scenes')))}`, { n: MOT }); // prettier-ignore
  lesAccords(X, l, 48, p);
  lesSons(X, l, 88, p);

  // Ce qui reste, entre les sons et les boutons, est aux deux écrans.
  lesEcrans(X, l, 244, h - 244 - 48);
  const ecoute = imports.enEcoute;
  bouton(X, 0, h - 34, 74, 30, T.prendre, reprise.enRoute ? null : () => void reprise.prendre(), { a: 'g', z: 2, n: BLANC, marge: 8, nom: 'IMPORT' }); // prettier-ignore
  bouton(X, 96, h - 34, 74, 30, ecoute ? T.arreter : T.ecouter, magasin.pret ? () => imports.basculerEcoute() : null, { a: 'g', z: 2, marge: 8, la: ecoute, nom: 'LISTEN' }); // prettier-ignore
}

/** La suite d'accords, chacun large de ce qu'il dure. */
function lesAccords({ E }: Contexte, l: number, y: number, p: Projet): void {
  const accords = progression(p);
  const tout = accords.reduce((s, a) => s + a.duree, 0);
  let x = 0;
  for (const a of accords) {
    const w = (a.duree / tout) * l;
    // « m7 » et « M7 » ne se confondent pas dans ces lettres-là.
    if (w > 26) nombre(E, x, y, a.nom, { r: 1.5, z: 1.5, n: CLAIR });
    trait(E, [[x, y + 26], [x + w - 4, y + 26]], ETEINT); // prettier-ignore
    x += w;
  }
}

function lesSons(X: Contexte, l: number, y: number, p: Projet): void {
  const { E } = X;
  const { choix } = sonsDeLImport;
  const lui = (rang: number) => () => sonsDeLImport.choisir(rang);
  lib(E, 0, y + 10, T.sons, { n: FAIBLE });
  mots(X, 74, y, 28, [
    [T.telsQuels, lui(TELS_QUELS), { la: choix === TELS_QUELS, nom: 'sons tels quels' }],
    [T.pousses, lui(POUSSES), { la: choix === POUSSES, nom: 'sons poussés' }],
  ], { ecart: 18, n: MOT }); // prettier-ignore
  lib(E, l, y + 11, T.sonsAide[choix === POUSSES ? 1 : 0], { n: FAIBLE, z: 1.15, a: 'd' });
  for (const [i, a] of arrivees(p, sonotheque.index, choix === POUSSES).entries()) {
    const m = y + 36 + i * 21;
    lib(E, 0, m, coupe(net(a.piste), 70, 1.5), { n: CLAIR, teinte: couleurDuBras(i + 1) });
    const kit = i === 4;
    const avant = coupe(net(a.avant), kit ? l - 74 : 140, 1.5);
    const w = lib(E, 74, m, avant, { n: a.pousse ? FAIBLE : CLAIR });
    if (a.pousse) chevron(E, 74 + w + 12, m + 3.8, 1, FAIBLE, 3);
    if (a.pousse) lib(E, 74 + w + 24, m, coupe(net(a.apres), l - 98 - w, 1.5), { n: BLANC });
    else if (a.manquent.length > 0)
      lib(E, l, m, coupe(T.manque(net(a.manquent.join(' '))), l - 90 - w, 1.25), { n: BLANC, z: 1.25, a: 'd' }); // prettier-ignore
    else if (a.aLaConsole && largeurMot(T.console, 1.25) < l - 84 - w)
      lib(E, l, m, T.console, { n: MOT, z: 1.25, a: 'd' });
  }
}

/** Les vrais, tels que la console les montre, côte à côte, sans rien lisser : un nombre entier de pixels par point quand
 * la place le permet. */
function lesEcrans({ E }: Contexte, l: number, y: number, h: number): void {
  const { apercu } = imports;
  const { image } = reprise;
  if (h < 70) return;
  lib(E, 0, y, apercu === null ? T.sansApercu : T.surLaDs, { n: FAIBLE });
  const z = Math.min((l - 12) / 2 / 256, (h - 20) / 192);
  const la = typeof apercu === 'string' && image?.de === apercu ? image.lui : null;
  for (const [i, x] of [0, l - 256 * z].entries()) {
    if (la === null) continue;
    enPixels(E, [x, y + 16, 256 * z, 192 * z], (c, L, H) => {
      const pas = Math.floor(L / 256) || L / 256;
      c.imageSmoothingEnabled = pas < 1;
      const [w, v] = [Math.round(256 * pas), Math.round(192 * pas)];
      c.drawImage(la, 0, i * SAUT, IL, IH, i === 0 ? 0 : L - w, 0, w, Math.min(v, H));
    });
  }
}
