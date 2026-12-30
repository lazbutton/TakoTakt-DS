// Du projet aux messages du protocole. Une seule règle : les messages mènent d'un état à un autre. Un projet
// entier part de PROJET_NU (ce qu'est le moteur après projet_debut) ; une opération, du projet d'avant. Le moteur
// finit donc au même état par les deux chemins.
import type { MessageVersMoteur, MsgSonLab, Valeur } from '../gen/protocole';
import {
  adresseValide,
  MODULES,
  NOMBRES,
  reglageNomme,
  SOURCE_AUCUNE,
  SOURCES,
  TRANCHE_MORCEAU,
  TRANCHES,
  type Reglage,
} from '../gen/registre';
import { brasVu, RIEN_NE_MANQUE, type Machine } from './imprimer';
import { appliquer, deplacer, type Operation } from './operations';
import { pasDeLaPiste } from './pistes';
import {
  aSaPlace,
  auMorceau,
  BATTERIE,
  busDe,
  etages,
  SYNTHE,
  TRANCHES_DE_PISTE,
  cheminTranche,
  deBase64,
  dessinDe,
  ETAT_MAX,
  estDeLOrigine,
  idDeLaPlace,
  PLACES_DE_PLUGIN,
  estUnKit,
  LFOS,
  lieuDe,
  MODULES_DES_EFFETS,
  NOMME_VIDE,
  pisteVide,
  PROJET_NU,
  reglageVise,
  SON_VIDE,
  valeurDe,
  valeurParmi,
  VIDE,
  type Bus,
  type Echantillon,
  type Effet,
  type Fil,
  type Impression,
  type Lieu,
  type Origine,
  type Pas,
  type Piste,
  type PointDessin,
  type Projet,
  type Reglages,
  type SampleDePiste,
  type SonsDeScene,
} from './projet';
import { VARIATIONS_PAR_PISTE } from './variations';

type Messages = MessageVersMoteur[];

const CODES_SOURCES = new Map<string, number>(SOURCES.map((s) => [s.id, s.n]));
const CODES_EFFETS = new Map<string, number>(MODULES_DES_EFFETS.map((m) => [m.module, m.instances[0]?.code ?? 0]));
const REGLAGES_FIL: readonly Reglage[] = (MODULES.find((m) => m.module === 'fil')?.reglages ?? []).flatMap(
  (id) => reglageNomme(`fil.${id}`) ?? [],
);

/** La sorte de l'effet pour le moteur ; 0 : rien, ou un effet que cette version ne connaît pas. */
const codeEffet = (e: Effet | null | undefined): number => CODES_EFFETS.get(e?.sorte ?? '') ?? 0;

/** Les réglages de ce lieu dont la valeur change. Ceux que le moteur ne doit pas voir n'y sont pas : inconnus,
 * retirés, ou écrits là où ils n'ont pas de sens. */
function ecarts(a: Reglages, b: Reglages, lieu: Lieu, tranche: number, rang = 0, effet?: string): Valeur[] {
  if (a === b) return [];
  const v: Valeur[] = [];
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const r = reglageNomme(id);
    if (r === undefined || r.retire || lieuDe(r) !== lieu || !adresseValide(r, tranche, rang)) continue;
    if (lieu === 'effet' && r.module !== 'emplacement' && r.module !== effet) continue;
    const valeur = valeurParmi(b, r);
    if (valeur !== valeurParmi(a, r)) v.push({ rang, id: r.code, valeur });
  }
  return v.sort((x, y) => x.id - y.id);
}

function envoyer(m: Messages, tranche: number, v: Valeur[]): void {
  const [seul] = v;
  if (seul === undefined) return;
  m.push(v.length === 1 ? { type: 'reglage', tranche, ...seul } : { type: 'reglages', tranche, valeurs: v });
}

/** Un fil tel que le moteur le voit, ou null. « kit » : ce qu'est sa piste. */
function filVu(
  f: Fil | null | undefined,
  tranche: number,
  kit: boolean,
): { source: number; rang: number; code: number } | null {
  if (f === null || f === undefined) return null;
  const source = CODES_SOURCES.get(f.source);
  const c = reglageVise(f.cible, tranche, 'fil', kit);
  return source === undefined || c === null ? null : { source, rang: c.rang, code: c.r.code };
}

/** entier : le moteur sort de projet_debut, tout y est déjà par défaut. */
function ecartFils(
  m: Messages,
  v: Valeur[],
  { son: { fils: a } }: Piste,
  { son: { fils: b } }: Piste,
  tranche: number,
  kits: readonly [avant: boolean, apres: boolean],
  entier: boolean,
): void {
  if (a === b && kits[0] === kits[1]) return;
  b.forEach((fil, rang) => {
    const avant = a[rang] ?? null;
    if (fil === avant && kits[0] === kits[1]) return;
    const x = filVu(avant, tranche, kits[0]);
    const y = filVu(fil, tranche, kits[1]);
    if (y === null) {
      if (x !== null) m.push({ type: 'fil', tranche, rang, source: SOURCE_AUCUNE, cible_rang: 0, cible_id: 0 });
      return;
    }
    const ici = fil?.reglages ?? VIDE;
    if (x !== null && x.source === y.source && x.rang === y.rang && x.code === y.code) {
      v.push(...ecarts(avant?.reglages ?? VIDE, ici, 'fil', tranche, rang));
      return;
    }
    m.push({ type: 'fil', tranche, rang, source: y.source, cible_rang: y.rang, cible_id: y.code });
    // Un fil posé en cours de route dit tous ses réglages : la place a pu servir à un autre.
    if (entier) v.push(...ecarts(VIDE, ici, 'fil', tranche, rang));
    else
      v.push(...REGLAGES_FIL.filter((r) => !r.retire).map((r) => ({ rang, id: r.code, valeur: valeurParmi(ici, r) })));
  });
}

/** D'un effet à l'autre, faut-il le reposer ? Un autre plugin est un autre effet ; le même remis tel qu'on le pose aussi :
 * le moteur ne sait pas rendre son état de départ à un plugin qui en a reçu un. */
function seRepose(avant: Effet | null, effet: Effet | null): boolean {
  const [a, b] = [avant?.plugin, effet?.plugin];
  return codeEffet(avant) !== codeEffet(effet) || a?.id !== b?.id || (b?.etat === '' && a?.etat !== '');
}

/** Quel plugin, et son état ; celui-ci seul quand le plugin est déjà là. Trop lourd pour le moteur, un état (qu'un fichier
 * peut porter) reste au projet. */
function direLePlugin(m: Messages, tranche: number, emplacement: number, neuf: boolean, avant: Effet | null, e: Effet) {
  if (e.plugin === undefined) return;
  const { id, etat, boutons = [] } = e.plugin;
  if (neuf) m.push({ type: 'plugin', tranche, emplacement, id });
  if (etat !== '' && (neuf || etat !== avant?.plugin?.etat)) {
    const octets = deBase64(etat);
    if (octets.length <= ETAT_MAX) m.push({ type: 'plugin_etat', tranche, emplacement, etat: octets });
  }
  // Ce que tiennent ses places, avec ce que valent leurs réglages : le bouton ne passe pas par une autre valeur.
  const tenus = neuf ? [] : (avant?.plugin?.boutons ?? []);
  if (Array.from({ length: PLACES_DE_PLUGIN }, (_, k) => tenus[k]?.bouton === boutons[k]?.bouton).every(Boolean))
    return;
  const places = boutons.flatMap((b, place) => {
    const r = reglageNomme(idDeLaPlace(place));
    return b === null || r === undefined ? [] : [{ place, bouton: b.bouton, valeur: valeurParmi(e.reglages, r) }];
  });
  m.push({ type: 'plugin_tenir', tranche, emplacement, places });
}

function ecartEffets(m: Messages, v: Valeur[], a: Bus, b: Bus, tranche: number, entier: boolean): void {
  const [avants, apres] = [etages(a), etages(b)];
  // Un synthé qui s'en va, ou qui arrive : la piste est à ses voix, ou à lui.
  if (avants.length > apres.length) m.push({ type: 'piste_synthe', tranche, present: 0 });
  apres.forEach((effet, rang) => {
    const avant = avants[rang] ?? null;
    if (effet === avant) return;
    const code = codeEffet(effet);
    const change = seRepose(avant, effet);
    if (change && rang === SYNTHE) m.push({ type: 'piste_synthe', tranche, present: 1 });
    else if (change) m.push({ type: 'effet', tranche, emplacement: rang, sorte: code });
    if (code === 0 || effet === null) return;
    direLePlugin(m, tranche, rang, change, avant, effet);
    v.push(...ecarts(change ? VIDE : (avant?.reglages ?? VIDE), effet.reglages, 'effet', tranche, rang, effet.sorte));
    // Allumé ou éteint se redit toujours : c'est un réglage de l'emplacement, pas de l'effet.
    const actif = reglageNomme('emplacement.actif');
    if (
      change &&
      !entier &&
      rang !== SYNTHE &&
      actif !== undefined &&
      valeurParmi(effet.reglages, actif) === actif.defaut
    ) {
      v.push({ rang, id: actif.code, valeur: actif.defaut });
    }
  });
}

/** Le sample d'un fût ; sans octets, il n'en a plus. Son nom ne s'entend pas : seul, il ne se redit pas. */
function direLeSample(m: Messages, tranche: number, fut: number, a?: Echantillon, b?: Echantillon): void {
  if (a === b || (a?.octets === b?.octets && a?.frequence === b?.frequence && a?.canaux === b?.canaux)) return;
  const { nom = '', frequence = 48_000, canaux = 1, octets = '', serre } = b ?? {};
  if (serre !== undefined) {
    m.push({ type: 'fut_echantillon_serre', tranche, fut, nom, frequence, canaux, ...serre, octets: deBase64(octets) });
    return;
  }
  m.push({ type: 'fut_echantillon', tranche, fut, nom, frequence, canaux, octets: deBase64(octets) });
}

/** Le son du Lab d'une piste ; sans nom, son oscillateur revient. Le moteur a déjà ceux de l'origine ; un autre lui est
 * donné d'abord, sous un nom que nul fichier de la carte ne peut avoir : deux morceaux ont pu nommer pareil deux sons. */
function direLeSon(
  m: Messages,
  tranche: number,
  origine: Origine | null,
  a: SampleDePiste | undefined,
  b: SampleDePiste | undefined,
): void {
  if (a === b || (a && b && a.octets === b.octets && a.boucle === b.boucle && a.envers === b.envers)) return;
  if (b === undefined) {
    m.push({ type: 'piste_son', tranche, nom: '', boucle: 0, envers: 0 });
    return;
  }
  const nom = estDeLOrigine(origine, b) ? b.nom : `${tranche}/${b.nom}`;
  if (nom !== b.nom) m.push({ type: 'son_lab', nom, octets: deBase64(b.octets) });
  m.push({ type: 'piste_son', tranche, nom, boucle: b.boucle, envers: b.envers });
}

/** Les sons du Lab que porte l'origine d'un morceau de la DS : la console les joue avec lui. À dire avant son ds_projet. */
export const messagesDesSons = (o: Origine | null): MsgSonLab[] =>
  Object.entries(o?.sons ?? {}).map(([nom, octets]) => ({ type: 'son_lab', nom, octets: deBase64(octets) }));

/** Les verrous d'un pas, ou d'une frappe d'un kit : sur une même tranche, ils n'ont pas la même adresse. */
function ecartVerrous(
  m: Messages,
  avant: Reglages,
  apres: Reglages,
  tranche: number,
  rang: number,
  kit: boolean,
): void {
  if (avant === apres) return;
  const dire = (cible: string, valeur: number, pose: number): void => {
    const c = reglageVise(cible, tranche, 'verrou', kit);
    if (c === null) return;
    const vise = { cible_rang: c.rang, cible_id: c.r.code, valeur, pose };
    if (kit && tranche !== BATTERIE) m.push({ type: 'verrou_frappe', tranche, frappe: rang, ...vise });
    else m.push({ type: 'verrou', tranche, pas: rang, ...vise });
  };
  const vu = (v: Reglages, cible: string): number | null => {
    const c = reglageVise(cible, tranche, 'verrou', kit);
    return c === null || !Object.hasOwn(v, cible) ? null : valeurParmi({ [c.id]: v[cible] ?? null }, c.r);
  };
  for (const cible of Object.keys(avant).sort()) if (vu(apres, cible) === null) dire(cible, 0, 0);
  for (const cible of Object.keys(apres).sort()) {
    const valeur = vu(apres, cible);
    if (valeur !== null && valeur !== vu(avant, cible)) dire(cible, valeur, 1);
  }
}

/** Les réglages du son d'une piste, sans ceux d'un instrument si elle est un kit : ils n'y ont pas leur place. (Un
 * fichier peut les y avoir mis ; le contrat les refuse déjà à la batterie.) */
function duSon(p: Piste, tranche: number, kit: boolean): Reglages {
  const { reglages } = p.son;
  if (!kit || tranche === BATTERIE) return reglages;
  return Object.fromEntries(
    Object.entries(reglages).filter(([id]) => {
      const r = reglageNomme(id);
      return r !== undefined && aSaPlace(r, tranche, 0, true);
    }),
  );
}

/** Ce que les scènes retiennent des pistes, après les pistes elles-mêmes : ce qui vise un effet s'entend s'il y est déjà. */
function ecartDesSons(m: Messages, avant: Projet, apres: Projet): void {
  const reposes = new Set(m.flatMap((x) => (x.type === 'effet' ? [x.tranche] : [])));
  for (let scene = 0; scene < NOMBRES.scenes; scene++) {
    const [a, b] = [avant, apres].map((p) => p.morceau.scenes[scene]?.sons);
    if (a === undefined && b === undefined) continue;
    for (const tranche of TRANCHES_DE_PISTE) {
      const vus = (p: Projet, sons: SonsDeScene | undefined): Map<string, readonly [Reglage, number, number]> => {
        const piste = p.pistes[tranche];
        const v = piste === undefined ? VIDE : (sons?.[tranche] ?? VIDE);
        const kit = piste !== undefined && estUnKit(tranche, piste);
        return new Map(
          Object.keys(v)
            .sort()
            .flatMap((cible) => {
              const c = reglageVise(cible, tranche, 'verrou', kit);
              return c === null
                ? []
                : [[cible, [c.r, c.rang, valeurParmi({ [c.id]: v[cible] ?? null }, c.r)]] as const];
            }),
        );
      };
      const [x, y] = [vus(avant, a), vus(apres, b)];
      const dire = ([r, cible_rang]: readonly [Reglage, number, number], valeur: number, pose: number): void => {
        m.push({ type: 'verrou_scene', scene, tranche, cible_rang, cible_id: r.code, valeur, pose });
      };
      for (const [cible, c] of x) if (!y.has(cible)) dire(c, 0, 0);
      // Un effet reposé là est neuf : ce que la scène en retient se redit, même pareil.
      for (const [cible, c] of y)
        if (c[2] !== x.get(cible)?.[2] || (c[0].portee === 'effet' && reposes.has(tranche))) dire(c, c[2], 1);
    }
  }
}

const AUCUN_PAS: readonly Pas[] = [];
const AUCUN_POINT: readonly PointDessin[] = [];

/** Ses boucles imprimées, avant le réglage qui les fait jouer. Le moteur garde celles qu'on ne lui redit pas. */
function direLImpression(m: Messages, tranche: number, a?: Impression, b?: Impression): void {
  if (a === b) return;
  for (let variation = 0; variation < VARIATIONS_PAR_PISTE; variation++) {
    const [avant, apres] = [a, b].map((i) => i?.boucles.find((x) => x.variation === variation));
    if (avant === apres) continue;
    const { octets, ...x } = apres ?? { variation, impulsions: 0, trames: 0, tete: 0, gain: 0, octets: '' };
    m.push({ type: 'piste_imprimee', tranche, ...x, octets: deBase64(octets) });
  }
}

/** Dans une tranche : les effets, les fils (ce qui porte des réglages) et les samples d'abord, puis tous les réglages
 * ensemble, puis les dessins et les verrous. */
function ecartTranche(
  m: Messages,
  avant: Projet,
  apres: Projet,
  tranche: number,
  entier: boolean,
  machines: readonly [avant: Machine, apres: Machine],
): void {
  // Une piste qui arrive part d'une tranche nue ; une piste qui s'en va l'y ramène.
  const vide = pisteVide(tranche);
  // Un bras imprimé se dit comme cette machine le joue : vivant, ou ses boucles.
  const [pa, pb] = [avant.pistes[tranche], apres.pistes[tranche]];
  const x = pa === undefined ? vide : brasVu(avant, tranche, machines[0]);
  const y = pb === undefined ? vide : brasVu(apres, tranche, machines[1]);
  const a = pa === undefined ? (busDe(avant, tranche) ?? vide) : x;
  const b = pb === undefined ? (busDe(apres, tranche) ?? vide) : y;
  if (a === b) return;
  const kits = [estUnKit(tranche, x), estUnKit(tranche, y)] as const;
  const change = kits[0] !== kits[1];
  const v: Valeur[] = [];
  direLImpression(m, tranche, x.imprime, y.imprime);
  v.push(...ecarts(a.reglages, b.reglages, tranche === 7 ? 'general' : 'piste', tranche));
  // Une piste qui change de sorte le dit d'abord, seule : ce qui y sonnait finit alors tel qu'il était, avant que ses
  // effets, ses fils et ses réglages ne deviennent ceux de l'autre.
  if (change && !entier) envoyer(m, tranche, v.splice(0));
  v.push(...ecarts(a.tranche, b.tranche, 'tranche', tranche));
  ecartEffets(m, v, a, b, tranche, entier);
  if (avant.pistes[tranche] === undefined && apres.pistes[tranche] === undefined) {
    envoyer(m, tranche, v);
    return;
  }
  const son = x.son ?? SON_VIDE;
  ecartFils(m, v, x, y, tranche, kits, entier);
  v.push(...ecarts(x.motif, y.motif, 'motif', tranche));
  v.push(...ecarts(duSon(x, tranche, kits[0]), duSon(y, tranche, kits[1]), 'son', tranche));
  y.son.macros.forEach((n, i) =>
    v.push(...ecarts((son.macros[i] ?? NOMME_VIDE).reglages, n.reglages, 'macro', tranche, i)),
  );
  const futs = Math.max(x.futs.length, y.futs.length);
  if (tranche !== BATTERIE)
    direLeSon(m, tranche, apres.origine, kits[0] ? undefined : son.sample, kits[1] ? undefined : y.son.sample);
  // Les samples avant les réglages qui les allument.
  for (let i = 0; i < futs; i++) direLeSample(m, tranche, i, x.futs[i]?.echantillon, y.futs[i]?.echantillon);
  for (let i = 0; i < futs; i++)
    v.push(...ecarts(x.futs[i]?.reglages ?? VIDE, y.futs[i]?.reglages ?? VIDE, 'fut', tranche, i));
  // Les pas d'un instrument et les frappes d'un kit : deux rangées. Une piste qui change de sorte vide l'une, remplit
  // l'autre.
  const rangees = [false, true].map((kit) => {
    const [l, k] = [x, y].map((p, i) => (kits[i] === kit ? pasDeLaPiste(tranche, p) : AUCUN_PAS));
    return { kit, l: l ?? AUCUN_PAS, k: k ?? AUCUN_PAS };
  });
  for (const { kit, l, k } of rangees)
    for (let i = 0; i < Math.max(l.length, k.length); i++)
      v.push(...ecarts(l[i]?.reglages ?? VIDE, k[i]?.reglages ?? VIDE, kit ? 'frappe' : 'pas', tranche, i));
  envoyer(m, tranche, v);
  if (tranche !== BATTERIE) {
    LFOS.forEach((lfo, i) => {
      const points = kits[1] ? AUCUN_POINT : dessinDe(y.son, lfo);
      if (JSON.stringify(points) === JSON.stringify(kits[0] ? AUCUN_POINT : dessinDe(son, lfo))) return;
      m.push({
        type: 'lfo_dessin',
        tranche,
        lfo: i,
        points: points.map(([px, py, courbe]) => ({ x: px, y: py, courbe })),
      });
    });
  }
  for (const { kit, l, k } of rangees)
    for (let i = 0; i < Math.max(l.length, k.length); i++)
      ecartVerrous(m, l[i]?.verrous ?? VIDE, k[i]?.verrous ?? VIDE, tranche, i, kit);
}

function ecartProjet(avant: Projet, apres: Projet, entier: boolean, machines: readonly [Machine, Machine]): Messages {
  const m: Messages = [];
  const a = avant.morceau;
  const b = apres.morceau;
  if (a !== b) {
    const v = ecarts(a.reglages, b.reglages, 'morceau', TRANCHE_MORCEAU);
    b.accords.forEach((x, i) => v.push(...ecarts(a.accords[i] ?? VIDE, x, 'accord', TRANCHE_MORCEAU, i)));
    b.scenes.forEach((x, i) =>
      v.push(...ecarts((a.scenes[i] ?? NOMME_VIDE).reglages, x.reglages, 'scene', TRANCHE_MORCEAU, i)),
    );
    envoyer(m, TRANCHE_MORCEAU, v);
  }
  for (const { n } of TRANCHES) ecartTranche(m, avant, apres, n, entier, machines);
  ecartDesSons(m, avant, apres);
  return m;
}

/** Le projet entier, de projet_debut à projet_fin. « machine » : ce que celle-ci sait jouer (imprimer.ts) ; sans elle, tout. */
export function compiler(p: Projet, machine: Machine = RIEN_NE_MANQUE): Messages {
  const ds: Messages =
    p.origine === null ? [] : [...messagesDesSons(p.origine), { type: 'ds_projet', sds: deBase64(p.origine.sds) }];
  return [
    { type: 'projet_debut' },
    ...ds,
    ...ecartProjet(PROJET_NU, p, true, [machine, machine]),
    { type: 'projet_fin' },
  ];
}

/** Ce qui mène le moteur d'un projet à l'autre ; « de » : la machine d'avant, si elle vient de changer (un plugin qu'on n'a
 * plus, un bras dont on veut entendre l'impression). */
export function compilerEcart(
  avant: Projet,
  apres: Projet,
  machine: Machine = RIEN_NE_MANQUE,
  de: Machine = machine,
): Messages {
  const [a, b] = [avant.origine, apres.origine];
  return a?.sds === b?.sds && a?.sons === b?.sons
    ? ecartProjet(avant, apres, false, [de, machine])
    : compiler(apres, machine);
}

/** Ce que cette opération déplace parmi les places des scènes : une scène insérée vient de la dernière, une
 * scène retirée y va ; null : rien. */
function deplacementDeScene(o: Operation): { readonly de: number; readonly vers: number } | null {
  const derniere = NOMBRES.scenes - 1;
  switch (o.op) {
    case 'deplacer_scene':
      return { de: o.de, vers: o.vers };
    case 'inserer_scene':
      return { de: derniere, vers: o.rang };
    case 'retirer_scene':
      return { de: o.rang, vers: derniere };
    default:
      return null;
  }
}

const deplace = (o: Operation): boolean =>
  o.op === 'deplacer_effet' || deplacementDeScene(o) !== null || (o.op === 'ensemble' && o.operations.some(deplace));

/** Le projet après cette opération, ce qu'il faut en dire au moteur, et ce qui la défait. */
export function compilerOperation(
  p: Projet,
  o: Operation,
  machine: Machine = RIEN_NE_MANQUE,
): { readonly projet: Projet; readonly inverse: Operation; readonly messages: Messages } {
  const { projet, inverse } = appliquer(p, o);
  if (projet === p) return { projet, inverse, messages: [] };
  // L'état, la valeur d'un bouton viennent du plugin lui-même : les lui redire les lui ferait reprendre pendant qu'on le
  // tourne. L'annulation, elle, les lui rend (« remettre »).
  if (o.op === 'garder_etat' || o.op === 'garder_bouton') return { projet, inverse, messages: [] };
  if (o.op === 'ensemble' && deplace(o)) {
    const messages: Messages = [];
    let q = p;
    for (const une of o.operations) {
      const r = compilerOperation(q, une, machine);
      messages.push(...r.messages);
      q = r.projet;
    }
    return { projet, inverse, messages };
  }
  if (o.op === 'deplacer_effet') {
    // Le moteur déplace l'effet avec ce qu'il fait sonner ; les fils et les verrous qui le suivent se redisent.
    const { tranche, de, vers } = o;
    const effets = deplacer(busDe(p, tranche)?.effets ?? [], de, vers);
    const deplace = appliquer(p, {
      op: 'remettre',
      noeuds: [{ chemin: [...cheminTranche(tranche), 'effets'], valeur: effets }],
    });
    const suite = compilerEcart(deplace.projet, projet, machine);
    return { projet, inverse, messages: [{ type: 'effet_deplacer', tranche, de, vers }, ...suite] };
  }
  const scene = deplacementDeScene(o);
  if (scene !== null) {
    // Le moteur déplace la scène d'un coup, et la lecture avec ; ce que la place a de neuf se dit ensuite.
    const nombre = valeurDe(projet, auMorceau('morceau.nb_scenes'));
    const { scenes, reglages } = p.morceau;
    const glisse = {
      ...p,
      morceau: {
        ...p.morceau,
        reglages: { ...reglages, 'morceau.nb_scenes': nombre },
        scenes: deplacer(scenes, scene.de, scene.vers),
      },
    };
    const suite = compilerEcart(glisse, projet, machine);
    return { projet, inverse, messages: [{ type: 'scene_deplacer', ...scene, nombre }, ...suite] };
  }
  return { projet, inverse, messages: compilerEcart(p, projet, machine) };
}
