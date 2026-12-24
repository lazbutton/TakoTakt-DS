// Du projet aux messages du protocole. Une seule règle : les messages mènent d'un état à un autre. Un projet
// entier part de PROJET_NU (ce qu'est le moteur après projet_debut) ; une opération, du projet d'avant. Le moteur
// finit donc au même état par les deux chemins.
import type { MessageVersMoteur, Valeur } from '../gen/protocole';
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
import { appliquer, deplacer, type Operation } from './operations';
import { pasDeLaPiste } from './pistes';
import {
  auMorceau,
  BATTERIE,
  busDe,
  cheminTranche,
  deBase64,
  dessinDe,
  LFOS,
  lieuDe,
  NOMME_VIDE,
  pisteVide,
  PROJET_NU,
  reglageVise,
  SON_VIDE,
  valeurDe,
  valeurParmi,
  VIDE,
  type Bus,
  type Effet,
  type Fil,
  type Lieu,
  type Pas,
  type Projet,
  type Reglages,
} from './projet';

type Messages = MessageVersMoteur[];

const CODES_SOURCES = new Map<string, number>(SOURCES.map((s) => [s.id, s.n]));
const CODES_EFFETS = new Map<string, number>(
  MODULES.filter((m) => m.famille !== null).map((m) => [m.module, m.instances[0]?.code ?? 0]),
);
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

/** Un fil tel que le moteur le voit, ou null. */
function filVu(f: Fil | null | undefined, tranche: number): { source: number; rang: number; code: number } | null {
  if (f === null || f === undefined) return null;
  const source = CODES_SOURCES.get(f.source);
  const c = reglageVise(f.cible, tranche, 'fil');
  return source === undefined || c === null ? null : { source, rang: c.rang, code: c.r.code };
}

/** entier : le moteur sort de projet_debut, tout y est déjà par défaut. */
function ecartFils(
  m: Messages,
  v: Valeur[],
  a: readonly (Fil | null)[],
  b: readonly (Fil | null)[],
  tranche: number,
  entier: boolean,
): void {
  if (a === b) return;
  b.forEach((fil, rang) => {
    const avant = a[rang] ?? null;
    if (fil === avant) return;
    const x = filVu(avant, tranche);
    const y = filVu(fil, tranche);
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

function ecartEffets(m: Messages, v: Valeur[], a: Bus, b: Bus, tranche: number, entier: boolean): void {
  b.effets.forEach((effet, rang) => {
    const avant = a.effets[rang] ?? null;
    if (effet === avant) return;
    const code = codeEffet(effet);
    const change = code !== codeEffet(avant);
    if (change) m.push({ type: 'effet', tranche, emplacement: rang, sorte: code });
    if (code === 0 || effet === null) return;
    v.push(...ecarts(change ? VIDE : (avant?.reglages ?? VIDE), effet.reglages, 'effet', tranche, rang, effet.sorte));
    // Allumé ou éteint se redit toujours : c'est un réglage de l'emplacement, pas de l'effet.
    const actif = reglageNomme('emplacement.actif');
    if (change && !entier && actif !== undefined && valeurParmi(effet.reglages, actif) === actif.defaut) {
      v.push({ rang, id: actif.code, valeur: actif.defaut });
    }
  });
}

function ecartVerrous(m: Messages, a: Pas | undefined, b: Pas, tranche: number, pas: number): void {
  const avant = a?.verrous ?? VIDE;
  if (avant === b.verrous) return;
  const dire = (cible: string, valeur: number, pose: number): void => {
    const c = reglageVise(cible, tranche, 'verrou');
    if (c !== null) m.push({ type: 'verrou', tranche, pas, cible_rang: c.rang, cible_id: c.r.code, valeur, pose });
  };
  const vu = (v: Reglages, cible: string): number | null => {
    const c = reglageVise(cible, tranche, 'verrou');
    return c === null || !Object.hasOwn(v, cible) ? null : valeurParmi({ [c.id]: v[cible] ?? null }, c.r);
  };
  for (const cible of Object.keys(avant).sort()) if (vu(b.verrous, cible) === null) dire(cible, 0, 0);
  for (const cible of Object.keys(b.verrous).sort()) {
    const valeur = vu(b.verrous, cible);
    if (valeur !== null && valeur !== vu(avant, cible)) dire(cible, valeur, 1);
  }
}

/** Dans une tranche : les effets et les fils (ce qui porte des réglages) d'abord, puis tous les réglages ensemble,
 * puis les dessins et les verrous. */
function ecartTranche(m: Messages, avant: Projet, apres: Projet, tranche: number, entier: boolean): void {
  // Une piste qui arrive part d'une tranche nue ; une piste qui s'en va l'y ramène.
  const vide = pisteVide(tranche);
  const a = busDe(avant, tranche) ?? vide;
  const b = busDe(apres, tranche) ?? vide;
  if (a === b) return;
  const v: Valeur[] = [];
  v.push(...ecarts(a.reglages, b.reglages, tranche === 7 ? 'general' : 'piste', tranche));
  v.push(...ecarts(a.tranche, b.tranche, 'tranche', tranche));
  ecartEffets(m, v, a, b, tranche, entier);
  if (avant.pistes[tranche] === undefined && apres.pistes[tranche] === undefined) {
    envoyer(m, tranche, v);
    return;
  }
  const x = avant.pistes[tranche] ?? vide;
  const y = apres.pistes[tranche] ?? vide;
  const son = x.son ?? SON_VIDE;
  ecartFils(m, v, son.fils, y.son.fils, tranche, entier);
  v.push(...ecarts(x.motif, y.motif, 'motif', tranche));
  v.push(...ecarts(son.reglages, y.son.reglages, 'son', tranche));
  y.son.macros.forEach((n, i) =>
    v.push(...ecarts((son.macros[i] ?? NOMME_VIDE).reglages, n.reglages, 'macro', tranche, i)),
  );
  y.futs.forEach((f, i) => v.push(...ecarts(x.futs[i]?.reglages ?? VIDE, f.reglages, 'fut', tranche, i)));
  const pasAvant = pasDeLaPiste(tranche, x);
  const pasApres = pasDeLaPiste(tranche, y);
  const lieu = tranche === BATTERIE ? 'frappe' : 'pas';
  pasApres.forEach((p, i) => v.push(...ecarts(pasAvant[i]?.reglages ?? VIDE, p.reglages, lieu, tranche, i)));
  envoyer(m, tranche, v);
  if (tranche !== BATTERIE) {
    LFOS.forEach((lfo, i) => {
      const points = dessinDe(y.son, lfo);
      if (JSON.stringify(points) === JSON.stringify(dessinDe(son, lfo))) return;
      m.push({
        type: 'lfo_dessin',
        tranche,
        lfo: i,
        points: points.map(([px, py, courbe]) => ({ x: px, y: py, courbe })),
      });
    });
  }
  pasApres.forEach((p, i) => ecartVerrous(m, pasAvant[i], p, tranche, i));
}

function ecartProjet(avant: Projet, apres: Projet, entier: boolean): Messages {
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
  for (const { n } of TRANCHES) ecartTranche(m, avant, apres, n, entier);
  return m;
}

/** Le projet entier, de projet_debut à projet_fin. */
export function compiler(p: Projet): Messages {
  const ds: Messages = p.origine === null ? [] : [{ type: 'ds_projet', sds: deBase64(p.origine.sds) }];
  return [{ type: 'projet_debut' }, ...ds, ...ecartProjet(PROJET_NU, p, true), { type: 'projet_fin' }];
}

/** Ce qui mène le moteur d'un projet à l'autre. */
export function compilerEcart(avant: Projet, apres: Projet): Messages {
  return avant.origine?.sds === apres.origine?.sds ? ecartProjet(avant, apres, false) : compiler(apres);
}

/** Ce que cette opération déplace parmi les huit places des scènes : une scène insérée vient de la dernière, une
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
): { readonly projet: Projet; readonly inverse: Operation; readonly messages: Messages } {
  const { projet, inverse } = appliquer(p, o);
  if (projet === p) return { projet, inverse, messages: [] };
  if (o.op === 'ensemble' && deplace(o)) {
    const messages: Messages = [];
    let q = p;
    for (const une of o.operations) {
      const r = compilerOperation(q, une);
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
    const suite = compilerEcart(deplace.projet, projet);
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
    const suite = compilerEcart(glisse, projet);
    return { projet, inverse, messages: [{ type: 'scene_deplacer', ...scene, nombre }, ...suite] };
  }
  return { projet, inverse, messages: compilerEcart(p, projet) };
}
