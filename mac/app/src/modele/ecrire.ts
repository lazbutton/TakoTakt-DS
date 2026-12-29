// Écrire un fichier .atelier. Le même projet donne toujours les mêmes octets : les clés du format dans leur ordre,
// les réglages par ordre alphabétique (connus ou non : une version plus neuve écrit donc pareil), rien de ce qui
// est vide ou à sa valeur par défaut.
import {
  aDesSonsDuLab,
  aDesSynthes,
  BATTERIE,
  estDeLOrigine,
  lesPlugins,
  lesSamples,
  poidsDesImpressions,
  SORTES,
} from './projet';
import type {
  BoutonTenu,
  Bus,
  Echantillon,
  Effet,
  Fil,
  Fut,
  GardeDeSorte,
  Gardes,
  Impression,
  Json,
  Nomme,
  Origine,
  Pas,
  Piste,
  PluginPose,
  Projet,
  Reglages,
  SampleDePiste,
  Son,
  SonDuFut,
} from './projet';
import {
  FORMAT,
  VERSION_DES_IMPRESSIONS,
  VERSION_DES_KITS,
  VERSION_DES_PLUGINS,
  VERSION_DES_SAMPLES,
  VERSION_DES_SONS_DU_LAB,
  VERSION_DES_SYNTHES,
  VERSION_SANS_KIT_DE_PLUS,
} from './lire';
import { aUnKit, lesPistes } from './pistes';

type Paires = readonly (readonly [cle: string, valeur: Json | undefined])[];

function estVide(v: Json | undefined): boolean {
  if (v === undefined || v === null || v === '') return true;
  return typeof v === 'object' && Object.keys(v).length === 0;
}

/** Un objet sans ses clés vides, puis ce que cette version ne connaît pas, vide ou non. */
function objet(paires: Paires, autres?: Reglages): Json {
  return Object.fromEntries([...paires.filter(([, v]) => !estVide(v)), ...triees(autres)]) as Json;
}

function triees(v: Reglages | undefined): [string, Json][] {
  return Object.entries(v ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
}

export const reglages = (v: Reglages): Json => Object.fromEntries(triees(v));

/** Une liste coupée après sa dernière place occupée. */
function liste<T>(l: readonly T[], un: (v: T) => Json): Json {
  const e = l.map(un);
  let n = e.length;
  while (n > 0 && estVide(e[n - 1])) n--;
  return e.slice(0, n);
}

export const ecrirePas = (p: Pas): Json => objet([...triees(p.reglages), ['verrous', reglages(p.verrous)]], p.autres);
const nomme = (n: Nomme): Json =>
  objet(
    [
      ['nom', n.nom],
      ['reglages', reglages(n.reglages)],
    ],
    n.autres,
  );

const boutonTenu = (b: BoutonTenu | null): Json =>
  b && {
    bouton: b.bouton,
    ...(b.nom === '' ? {} : { nom: b.nom }),
    ...Object.fromEntries(triees(b.autres)),
  };

const plugin = (p: PluginPose): Json =>
  objet(
    [
      ['id', p.id],
      ['nom', p.nom],
      ['editeur', p.editeur],
      ['etat', p.etat],
      ['boutons', p.boutons && liste(p.boutons, boutonTenu)],
    ],
    p.autres,
  );

export function ecrireEffet(e: Effet | null): Json {
  return (
    e &&
    objet(
      [
        ['sorte', e.sorte],
        ['plugin', e.plugin && plugin(e.plugin)],
        ['reglages', reglages(e.reglages)],
      ],
      e.autres,
    )
  );
}

function fil(f: Fil | null): Json {
  return (
    f &&
    objet(
      [
        ['source', f.source],
        ['cible', f.cible],
        ['reglages', reglages(f.reglages)],
      ],
      f.autres,
    )
  );
}

/** Le son du Lab d'une piste ; ses octets n'y sont pas quand l'origine du morceau les porte déjà. */
const sampleDePiste = (s: SampleDePiste, origine: Origine | null): Json =>
  objet([
    ['nom', s.nom],
    ['boucle', s.boucle === 0 ? undefined : s.boucle],
    ['envers', s.envers === 0 ? undefined : s.envers],
    ['octets', estDeLOrigine(origine, s) ? undefined : s.octets],
  ]);

/** Un son, seul : la forme que relit lireSon. « origine » : celle du morceau où il est. */
export function ecrireSon(s: Son, origine: Origine | null = null): Json {
  return objet(
    [
      ['nom', s.nom],
      ['origine', s.origine],
      ['reglages', reglages(s.reglages)],
      ['fils', liste(s.fils, fil)],
      ['dessins', reglages(s.dessins)],
      ['macros', liste(s.macros, nomme)],
      ['sample', s.sample && sampleDePiste(s.sample, origine)],
    ],
    s.autres,
  );
}

const sonDuFut = (s: SonDuFut): Json =>
  objet([
    ['nom', s.nom],
    ['sorte', s.sorte],
    ['de', s.de],
    ['x', s.x],
    ['y', s.y],
  ]);

export const ecrireEchantillon = (e: Echantillon): Json =>
  objet(
    [
      ['nom', e.nom],
      ['frequence', e.frequence],
      ['canaux', e.canaux],
      ['octets', e.octets],
    ],
    e.autres,
  );

const fut = (f: Fut): Json =>
  objet(
    [
      ['reglages', reglages(f.reglages)],
      ['frappes', liste(f.frappes, ecrirePas)],
      ['echantillon', f.echantillon && ecrireEchantillon(f.echantillon)],
      ['son', f.son && sonDuFut(f.son)],
    ],
    f.autres,
  );

const pairesBus = (b: Bus): Paires => [
  ['effets', liste(b.effets, ecrireEffet)],
  ['synthe', b.synthe && ecrireEffet(b.synthe)],
  ['tranche', reglages(b.tranche)],
];
const bus = (b: Bus): Json => objet([['reglages', reglages(b.reglages)], ...pairesBus(b)], b.autres);

/** Ce qu'une piste a laissé dans un type : la forme d'une piste, réduite à ce qui est à ce type. */
const impression = (i: Impression): Json =>
  objet(
    [
      ['cle', i.cle],
      ['ecrit', i.ecrit],
      ['boucles', i.boucles.map((b) => ({ ...b }))],
    ],
    i.autres,
  );

const garde = (g: GardeDeSorte, origine: Origine | null): Json =>
  objet(
    [
      ['adresse', g.adresse],
      ['reglages', reglages(g.reglages)],
      ['ds', g.ds],
      ['son', ecrireSon(g.son, origine)],
      ['motif', reglages(g.motif)],
      ['pas', liste(g.pas, ecrirePas)],
      ['futs', liste(g.futs, fut)],
      ['effets', liste(g.effets, ecrireEffet)],
      ['synthe', g.synthe && ecrireEffet(g.synthe)],
      ['imprime', g.imprime && impression(g.imprime)],
      ['tranche', reglages(g.tranche)],
      ['verrous', liste(g.verrous, ecrirePas)],
      ['vides', g.vides],
      ['c3', g.c3],
    ],
    g.autres,
  );
const lesGardes = (g: Gardes, origine: Origine | null): Json =>
  objet(
    SORTES.map((s) => [s, g[s] && garde(g[s], origine)] as const),
    g.autres,
  );

function piste(p: Piste, adresse: number, origine: Origine | null): Json {
  return objet(
    [
      ['adresse', adresse],
      ['nom', p.nom],
      ['teinte', p.teinte],
      ['reglages', reglages(p.reglages)],
      ['ds', p.ds],
      ['son', ecrireSon(p.son, origine)],
      ['motif', reglages(p.motif)],
      ['pas', liste(p.pas, ecrirePas)],
      ['futs', liste(p.futs, fut)],
      ...pairesBus(p),
      ['imprime', p.imprime && impression(p.imprime)],
      ['gardes', p.gardes && lesGardes(p.gardes, origine)],
    ],
    p.autres,
  );
}

/** La version qu'écrit ce projet : la plus ancienne qui sache le lire en entier. Un projet sans bras imprimé, synthé en plugin, son du Lab, sample, plugin ni kit de plus reste
 * donc en version 2, à l'octet près ce qu'il était, et s'ouvre encore dans l'app d'avant ; les autres, elle les refuse au
 * lieu de les perdre. */
function versionDe(p: Projet): number {
  if (poidsDesImpressions(p) > 0) return VERSION_DES_IMPRESSIONS;
  if (aDesSynthes(p)) return VERSION_DES_SYNTHES;
  if (aDesSonsDuLab(p)) return VERSION_DES_SONS_DU_LAB;
  if (lesSamples(p).length > 0) return VERSION_DES_SAMPLES;
  if (lesPlugins(p).length > 0) return VERSION_DES_PLUGINS;
  return p.places.some((t) => t !== BATTERIE && aUnKit(p, t)) ? VERSION_DES_KITS : VERSION_SANS_KIT_DE_PLUS;
}

/** La dernière version que sait lire l'app de l'iPhone installée (8 depuis le 29 décembre 2026) : elle refuse les suivantes, sans
 * rien en perdre. Un format de plus ici, et l'app du Mac prévient d'elle-même jusqu'à ce que ce nombre suive. */
export const LUE_PAR_L_IPHONE = 8;
/** Ce morceau s'ouvre-t-il sur l'iPhone ? */
export const lisibleSurIPhone = (p: Projet, jusqua = LUE_PAR_L_IPHONE): boolean => versionDe(p) <= jusqua;

/** Ce que contient le fichier. */
export function fichierDe(p: Projet): Json {
  const o = p.origine;
  const m = p.morceau;
  return objet(
    [
      ['format', FORMAT],
      ['version', versionDe(p)],
      ['nom', p.nom],
      [
        'origine',
        o && { ds: o.ds, sds: o.sds, ...(o.sons && { sons: o.sons }), ...Object.fromEntries(triees(o.autres)) },
      ],
      [
        'morceau',
        objet(
          [
            ['reglages', reglages(m.reglages)],
            ['accords', liste(m.accords, reglages)],
            ['scenes', liste(m.scenes, nomme)],
          ],
          m.autres,
        ),
      ],
      ['pistes', lesPistes(p).map((x) => piste(x.piste, x.tranche, o))],
      ['retours', p.retours.map(bus)],
      ['general', bus(p.general)],
      ['app', reglages(p.app)],
      ['ecran', p.ecran],
    ],
    p.autres,
  );
}

const LARGEUR = 120;

const estListeDeNombres = (v: Json): boolean => Array.isArray(v) && v.every((x) => typeof x === 'number');

/** Sur une ligne, avec ses espaces ({"a": 1, "b": [1, 2]}) ; null dès qu'elle dépasse la place. */
function enLigne(v: Json, place: number): string | null {
  if (typeof v !== 'object' || v === null) return JSON.stringify(v);
  const enListe = Array.isArray(v);
  let ligne = enListe ? '[' : '{';
  for (const [cle, x] of Object.entries(v)) {
    if (ligne.length > 1) ligne += ', ';
    if (!enListe) ligne += `${JSON.stringify(cle)}: `;
    const e = enLigne(x as Json, place - ligne.length);
    if (e === null || ligne.length + e.length >= place) return null;
    ligne += e;
  }
  return ligne + (enListe ? ']' : '}');
}

/** Du JSON qui se lit : sur une ligne ce qui y tient (et toute liste de nombres), une clé par ligne sinon. */
function mettreEnForme(v: Json, marge: string, place: number): string {
  if (typeof v !== 'object' || v === null) return JSON.stringify(v);
  const ligne = enLigne(v, estListeDeNombres(v) ? Infinity : place);
  if (ligne !== null) return ligne;
  const dedans = marge + '  ';
  const reste = LARGEUR - dedans.length - 1;
  if (Array.isArray(v)) {
    const e = (v as readonly Json[]).map((x) => dedans + mettreEnForme(x, dedans, reste));
    return `[\n${e.join(',\n')}\n${marge}]`;
  }
  const l = Object.entries(v).map(([cle, x]) => {
    const c = `${JSON.stringify(cle)}: `;
    return dedans + c + mettreEnForme(x as Json, dedans, reste - c.length);
  });
  return `{\n${l.join(',\n')}\n${marge}}`;
}

/** Le texte d'un fichier : un projet, un son. Le moteur écrit les siens pareil (moteur/src/outils/json.cpp). */
export const enTexte = (v: Json): string => mettreEnForme(v, '', 0) + '\n';

/** Le fichier .atelier de ce projet. */
export const ecrireProjet = (p: Projet): string => enTexte(fichierDe(p));
