// Changer une piste de type (S512) : les vingt passages d'un type à un autre, aller et retour ; ce que devient un rythme ;
// ce qu'on retrouve en revenant ; et le moteur, qui n'en apprend que les différences.
import { describe, expect, it } from 'vitest';

import { borner, reglage, reglageNomme, TRANCHE_MORCEAU, type IdReglage } from '../gen/registre';
import { geler, importe, lireVecteur, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard } from './essais/hasard';
import { sonDUsine } from './essais/sons';
import {
  appliquer,
  aUnKit,
  avecPiste,
  BATTERIE,
  compiler,
  compilerOperation,
  ecrireProjet,
  ErreurOperation,
  ErreurProjet,
  Historique,
  lireCible,
  lireProjet,
  pasDe,
  pasDeLaPiste,
  peutDevenir,
  placeDeLaTranche,
  poidsDesSamples,
  projetNeuf,
  reglageDeScene,
  SORTES,
  sorteDe,
  trancheEcoutee,
  trancheEnSorte,
  tranchePour,
  TRANCHES_DE_PISTE,
  valeurDe,
  sourceDeLaPiste,
  variationDeScene,
  versBase64,
  type Operation,
  type Pas,
  type Projet,
  type Reglages,
  type Sorte,
} from './index';

const [BASSE, ARPEGE, MELODIE] = [1, 2, 3] as const;
const regler = (tranche: number, rang: number, id: IdReglage, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
const poser = (tranche: number, rang: number, ...pas: Pas[]): Operation => ({ op: 'poser_pas', tranche, rang, pas });
const devenir = (tranche: number, sorte: Sorte, son?: string): Operation => ({
  op: 'changer_sorte',
  tranche,
  sorte,
  ...(son === undefined ? {} : { son: { id: son, fichier: sonDUsine(son) } }),
});
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
/** La tranche de cette piste, une fois de ce type. */
function ira(p: Projet, tranche: number, sorte: Sorte): number {
  const t = trancheEnSorte(p, tranche, sorte);
  if (t === null) throw new Error(`${tranche} ne peut pas devenir ${sorte}`);
  return t;
}
const etat = (p: Projet): unknown => new FauxMoteur('fil gardé').recevoir(compiler(p)).etat();
const actifs = (l: readonly Pas[]): number[] =>
  l.flatMap((x, k) => (x.reglages['pas.actif'] === 1 || x.reglages['frappe.actif'] === 1 ? [k] : []));

/** Ce qui ne parle que d'une piste absente : l'app ne l'écrit jamais, et une piste qui arrive l'efface ou l'écoute. */
function dUneAbsente(p: Projet, o: Operation): boolean {
  if (o.op !== 'regler') return false;
  const { id } = o.adresse;
  if (id === 'suiveur.source' || id === 'pompe.source')
    return !p.places.includes(trancheEcoutee(borner(reglage(id), o.valeur ?? 5)));
  if (!p.places.includes(BATTERIE) && id.startsWith('scene.fut')) return true;
  return TRANCHES_DE_PISTE.some((t) => !p.places.includes(t) && [reglageDeScene(t), variationDeScene(t)].includes(id));
}
/** Un projet où tout a été touché, au hasard, sans en changer les pistes. */
function bouscule(p: Projet, graine: number, combien = 250): Projet {
  const h = new Hasard(graine);
  let q = p;
  for (let i = 0; i < combien; i++) {
    const o = operationAuHasard(h, q);
    if (o.op.endsWith('_piste') || o.op === 'changer_sorte' || dUneAbsente(q, o)) continue;
    q = faire(q, o);
  }
  return geler(q);
}

const PROJETS: readonly (readonly [string, () => Projet])[] = [
  ['neuf', () => projetNeuf('Neuf')],
  ['importé de la DS', importe],
  ['écrit à la main', projetPlein],
  ['à trois kits', () => lireProjet(lireVecteur('projets/v3_deux_kits.atelier'))],
  ['à samples', () => lireProjet(lireVecteur('projets/v5_samples.atelier'))],
  ['à plugins', () => lireProjet(lireVecteur('projets/v4_plugins.atelier'))],
  ['au hasard', () => bouscule(projetNeuf(''), 512)],
  ['au hasard, des sons et des effets partout', () => bouscule(projetPlein(), 513, 500)],
  ['au hasard, sans batterie', () => bouscule(faire(projetNeuf(''), { op: 'retirer_piste', tranche: BATTERIE }), 514)],
  ['au hasard, des kits aux tranches des instruments', () => bouscule(faire(projetNeuf(''), { op: 'ajouter_piste', sorte: 'batterie' }, { op: 'ajouter_piste', sorte: 'batterie' }), 515)], // prettier-ignore
];

/** Ce qu'on entend et ce qu'on voit : tout, sauf ce que les pistes ont laissé dans d'autres types. */
const sansCeQuiReste = (x: Projet): Projet =>
  faire(x, { op: 'remettre', noeuds: x.places.map((t) => ({ chemin: ['pistes', t, 'gardes'] })) });

describe.each(PROJETS)('les passages d’un type à un autre, sur un projet %s', (_, lire) => {
  const p = geler(lire());

  it('aller et retour, ils rendent le même morceau, octet pour octet', () => {
    const ecrit = ecrireProjet(p);
    let passages = 0;
    for (const tranche of p.places) {
      const de = sorteDe(p, tranche);
      if (de === null) throw new Error('une place sans piste');
      for (const vers of SORTES.filter((s) => s !== de)) {
        const la = ira(p, tranche, vers);
        const q = geler(faire(p, devenir(tranche, vers)));
        expect(sorteDe(q, la)).toBe(vers);
        // Sa place, son nom et sa teinte ne bougent pas ; ni aucune autre piste.
        expect(placeDeLaTranche(q, la)).toBe(placeDeLaTranche(p, tranche));
        expect([q.pistes[la]?.nom, q.pistes[la]?.teinte]).toEqual([p.pistes[tranche]?.nom, p.pistes[tranche]?.teinte]);
        const retour = faire(q, devenir(la, de));
        expect(retour, `${tranche}, ${de}, ${vers}`).toEqual(p);
        expect(ecrireProjet(retour)).toBe(ecrit);
        // Et par un troisième type.
        const [autre] = SORTES.filter((s) => s !== de && s !== vers);
        if (autre === undefined) continue;
        const r = faire(q, devenir(la, autre));
        const detour = faire(r, devenir(ira(q, la, autre), de));
        expect(sansCeQuiReste(detour), `${tranche}, ${de}, ${vers}, ${autre}`).toEqual(sansCeQuiReste(p));
        passages++;
      }
    }
    expect(passages).toBe(4 * p.places.length);
  });

  it('un seul « défaire » ; et le moteur, à qui l’on dit les différences, tient l’état d’un rechargement', () => {
    for (const tranche of p.places)
      for (const vers of SORTES)
        for (const son of [undefined, vers === 'batterie' ? 'kits/neon' : 'nappes/choeur_pousse']) {
          const h = new Historique(p);
          const moteur = new FauxMoteur('fil gardé').recevoir(h.tout());
          const change = sorteDe(p, tranche) !== vers;
          moteur.recevoir(h.faire(devenir(tranche, vers, son)));
          expect(moteur.etat(), `${tranche} ${vers} ${son}`).toEqual(etat(h.projet));
          // Le fichier dit tout, et se relit pareil.
          expect(lireProjet(ecrireProjet(h.projet))).toEqual(h.projet);
          if (change) moteur.recevoir(h.annuler());
          expect(h.aAnnuler).toBeNull();
          expect(h.projet).toEqual(p);
          expect(moteur.etat()).toEqual(etat(p));
        }
  });
});

const SONS: Readonly<Record<Sorte, string>> = {
  accords: 'nappes/choeur_pousse',
  basse: 'basses/reese',
  arpege: 'nappes/choeur_pousse',
  melodie: 'basses/reese',
  batterie: 'kits/neon',
};
/** Un morceau où l'on a déjà beaucoup changé d'avis : des types, des sons, et des retouches entre deux. */
function deja(graine: number): Projet {
  const h = new Hasard(graine);
  let p = bouscule(projetNeuf(''), graine, 60);
  for (let i = 0; i < 8; i++) {
    const tranche = h.un(p.places);
    const sorte = h.un(SORTES);
    p = faire(p, devenir(tranche, sorte, h.chance(0.6) ? SONS[sorte] : undefined));
    p = bouscule(p, graine * 100 + i, 40);
  }
  return p;
}

/** Sans les verrous qui visent un effet que la piste n'a pas : le hasard en écrit, et rien ne les entend. */
function sansVerrousMuets(p: Projet, tranche: number): Projet {
  const piste = p.pistes[tranche];
  if (piste === undefined) return p;
  const entendu = (cible: string): boolean => {
    const { id, rang } = lireCible(cible);
    const r = reglageNomme(id);
    if (r?.portee !== 'effet') return true;
    const sorte = piste.effets[rang]?.sorte;
    // Un phaser visé là où il y a une réverbe n'est pas là non plus.
    return sorte !== undefined && (id.startsWith('emplacement.') || id.startsWith(`${sorte}.`));
  };
  const net = (x: Pas): Pas => ({ ...x, verrous: Object.fromEntries(Object.entries(x.verrous).filter(([c]) => entendu(c))) }); // prettier-ignore
  const futs = piste.futs.map((f) => ({ ...f, frappes: f.frappes.map(net) }));
  return { ...p, pistes: avecPiste(p.pistes, tranche, { ...piste, pas: piste.pas.map(net), futs }) };
}

/** Les verrous de ces pas qui ne sont plus dans ceux-là : [pas, cible]. */
const verrousPerdus = (de: readonly Pas[], dans: readonly Pas[]): (readonly [number, string])[] =>
  de.flatMap((x, k) =>
    Object.entries(x.verrous).flatMap(([c, v]) => (dans[k]?.verrous[c] === v ? [] : [[k, c] as const])),
  );

describe('sur une piste qui a déjà changé de type', () => {
  it('qui visait la tranche libre où une piste déménage n’entend toujours rien, et le retrouve au retour', () => {
    const vise = { tranche: 0, rang: 0, id: 'suiveur.source' } as const;
    // La source 13 est la tranche 8, libre ; la batterie, devenue des accords, va s'y installer.
    const p = faire(projetNeuf(''), regler(0, 0, 'suiveur.source', sourceDeLaPiste(8)));
    const q = faire(p, devenir(BATTERIE, 'accords'));
    expect([q.places.includes(8), trancheEcoutee(valeurDe(q, vise))]).toEqual([true, BATTERIE]);
    expect(valeurDe(faire(q, devenir(8, 'batterie')), vise)).toBe(sourceDeLaPiste(8));
  });

  it('aller et retour rendent ce qu’on entendait, et chaque type qu’elle connaissait l’attend toujours', () => {
    let connus = 0;
    for (let graine = 1; graine <= 25; graine++) {
      const p = deja(graine);
      for (const tranche of p.places) {
        const de = sorteDe(p, tranche);
        if (de === null) continue;
        const laisses = SORTES.filter((s) => p.pistes[tranche]?.gardes?.[s] !== undefined && s !== de);
        for (const vers of SORTES.filter((s) => s !== de)) {
          const ou = `morceau ${graine}, ${tranche}, ${de}, ${vers}`;
          const q = faire(p, devenir(tranche, vers));
          expect(lireProjet(ecrireProjet(q))).toEqual(q);
          const retour = faire(q, devenir(ira(p, tranche, vers), de));
          // Ce qu'on entendait, et pas un verrou de moins. Un de plus peut revenir avec le type d'avant : il vise un
          // emplacement vide ici et là-bas, et suit ses pas.
          const [ceQuiEtait, ceQuiRevient] = [p, retour].map((x) => sansCeQuiReste(x));
          if (ceQuiEtait === undefined || ceQuiRevient === undefined) throw new Error('deux projets');
          expect(sansVerrousMuets(ceQuiRevient, tranche), ou).toEqual(sansVerrousMuets(ceQuiEtait, tranche));
          expect(verrousPerdus(ceQuiEtait.pistes[tranche]?.pas ?? [], ceQuiRevient.pistes[tranche]?.pas ?? []), ou).toEqual([]); // prettier-ignore
          for (const connu of laisses) {
            const la = ira(p, tranche, connu);
            const [avant, apres] = [p, retour].map((x) => sansVerrousMuets(sansCeQuiReste(faire(x, devenir(tranche, connu))), la)); // prettier-ignore
            expect(apres, `${ou}, puis ${connu}`).toEqual(avant);
            connus++;
          }
        }
      }
    }
    expect(connus).toBeGreaterThan(200);
  });
});

describe('où elle va', () => {
  it('la batterie a sa tranche à elle ; à l’écran, rien ne bouge', () => {
    const p = projetNeuf('');
    expect(SORTES.map((s) => trancheEnSorte(p, BATTERIE, s))).toEqual([8, 8, 8, 8, BATTERIE]);
    expect(SORTES.map((s) => trancheEnSorte(p, BASSE, s))).toEqual([BASSE, BASSE, BASSE, BASSE, BASSE]);
    const q = faire(p, devenir(BATTERIE, 'basse'));
    expect(q.places).toEqual([0, 1, 2, 3, 8]);
    // Libre, elle est au premier instrument qui devient un kit ; un second est un kit de plus.
    const r = faire(q, devenir(ARPEGE, 'batterie'));
    expect(r.places).toEqual([0, 1, BATTERIE, 3, 8]);
    const s = faire(r, devenir(MELODIE, 'batterie'));
    expect([s.places, aUnKit(s, MELODIE)]).toEqual([[0, 1, BATTERIE, 3, 8], true]);
    expect(trancheEnSorte(p, 9, 'basse')).toBeNull();
  });

  it('les huit pistes prises, la batterie ne peut pas changer ; les sept autres, si', () => {
    let p = projetNeuf('');
    while (tranchePour(p, 'melodie') !== null) p = faire(p, { op: 'ajouter_piste', sorte: 'melodie' });
    expect(p.places).toHaveLength(8);
    for (const t of p.places)
      expect(SORTES.map((s) => peutDevenir(p, t, s))).toEqual(SORTES.map((s) => t !== BATTERIE || s === 'batterie'));
    expect(() => faire(p, devenir(BATTERIE, 'basse'))).toThrow(ErreurOperation);
    expect(() => faire(p, devenir(BATTERIE, 'basse'))).toThrow(/all eight tracks are in use/);
    // Une de moins, et elle le peut.
    expect(peutDevenir(faire(p, { op: 'retirer_piste', tranche: 9 }), BATTERIE, 'basse')).toBe(true);
  });

  it('les scènes en disent toujours la même chose, et qui l’écoutait l’écoute encore', () => {
    const p = faire(
      projetNeuf(''),
      regler(TRANCHE_MORCEAU, 1, 'scene.batterie', 0),
      regler(TRANCHE_MORCEAU, 1, 'scene.variation_batterie', 3),
      regler(TRANCHE_MORCEAU, 2, 'scene.fut2', 0),
      { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: { sorte: 'pompe', reglages: {} } },
      regler(BASSE, 0, 'pompe.source', 4),
      regler(MELODIE, 0, 'suiveur.source', 6),
    );
    const q = faire(p, devenir(BATTERIE, 'melodie'));
    const scene = (id: IdReglage, rang: number): number => valeurDe(q, { tranche: TRANCHE_MORCEAU, rang, id });
    expect([scene('scene.piste6', 1), scene('scene.variation_piste6', 1)]).toEqual([0, 3]);
    expect([scene('scene.batterie', 1), scene('scene.variation_batterie', 1)]).toEqual([1, 0]);
    // Toute la piste : elle la suit. Un de ses fûts : il attend qu'une batterie revienne.
    expect(trancheEcoutee(valeurDe(q, { tranche: BASSE, rang: 0, id: 'pompe.source' }))).toBe(8);
    expect(valeurDe(q, { tranche: MELODIE, rang: 0, id: 'suiveur.source' })).toBe(6);
    expect(faire(q, devenir(8, 'batterie'))).toEqual(p);
    // Ce que les scènes disaient de ses fûts attend son retour : une autre qui devient un kit n'en hérite pas.
    const r = faire(q, devenir(ARPEGE, 'batterie'));
    expect([aUnKit(r, ARPEGE), r.places.includes(BATTERIE)]).toEqual([true, false]);
    expect(faire(r, devenir(ARPEGE, 'arpege'), devenir(8, 'batterie'))).toEqual(p);
    // Une batterie qu'on ajoute, elle, repart de zéro.
    const s = faire(q, { op: 'ajouter_piste', sorte: 'batterie' });
    expect(valeurDe(s, { tranche: TRANCHE_MORCEAU, rang: 2, id: 'scene.fut2' })).toBe(1);
  });
});

describe('ce que devient un rythme', () => {
  const pas = (k: number, plus: Reglages = {}, verrous: Reglages = {}): Operation =>
    poser(BASSE, k, pasDe({ 'pas.actif': 1, 'pas.velocite': 40 + k, ...plus }, verrous));
  const frappes = (p: Projet, t: number): number[] => actifs(pasDeLaPiste(t, p.pistes[t] ?? projetNeuf('').pistes[t]!)); // eslint-disable-line @typescript-eslint/no-non-null-assertion

  it('d’un instrument à l’autre, pas un pas ne bouge', () => {
    const p = faire(projetNeuf(''), pas(0, { 'pas.duree': 3 }), pas(6, { 'pas.chance': 40, 'pas.degre': 2 }), pas(50));
    for (const s of ['accords', 'arpege'] as const)
      expect(faire(p, devenir(BASSE, s)).pistes[BASSE]?.pas).toEqual(p.pistes[BASSE]?.pas);
  });

  it('vers un kit, chaque pas frappe un fût, et un seul, à sa place, avec sa force et sa chance', () => {
    const ou = [0, 3, 4, 6, 10, 12, 15, 33, 40];
    const p = faire(
      projetNeuf(''),
      ...ou.map((k) => pas(k)),
      pas(3, { 'pas.chance': 25, 'pas.roulement': 3, 'pas.elan': -20, 'pas.decalage': 12, 'pas.duree': 4 }),
      pas(8, {}, { 'filtre1.coupure': 300, 'tranche.volume': -6 }),
    );
    const q = faire(p, devenir(BASSE, 'batterie'));
    const rangs = frappes(q, BASSE);
    expect(rangs.map((r) => r % 64).sort((a, b) => a - b)).toEqual([...ou, 8].sort((a, b) => a - b));
    // Le kick à la blanche, la caisse à la noire d'après, le charley entre deux, la perc ailleurs.
    expect(rangs).toEqual([0, 8, 40, 64 + 4, 64 + 12, 128 + 6, 128 + 10, 384 + 3, 384 + 15, 384 + 33]);
    const l = pasDeLaPiste(BASSE, q.pistes[BASSE] ?? p.pistes[BASSE]!); // eslint-disable-line @typescript-eslint/no-non-null-assertion
    expect(l[384 + 3]?.reglages).toEqual({
      'frappe.actif': 1,
      'frappe.velocite': 43,
      'frappe.chance': 25,
      'frappe.roulement': 3,
      'frappe.elan': -20,
      'frappe.decalage': 12,
    });
    // Le filtre d'un oscillateur n'est plus là ; le volume de la piste, si.
    expect(l[8]?.verrous).toEqual({ 'tranche.volume': -6 });
  });

  it('d’un kit, un instrument prend le rythme du fût qui chante le plus, variation par variation', () => {
    const frappe = pasDe({ 'frappe.actif': 1, 'frappe.velocite': 80 });
    const p = faire(
      projetNeuf(''),
      ...[0, 4, 8, 12, 32, 36].map((k) => poser(BATTERIE, k, frappe)),
      ...[3, 6, 11].map((k) => poser(BATTERIE, 6 * 64 + k, frappe)),
      ...[50, 54].map((k) => poser(BATTERIE, 2 * 64 + k, frappe)),
    );
    const q = faire(p, devenir(BATTERIE, 'basse'));
    // A : la perc ; B : rien ; C : le kick, seul à y jouer ; D : le charley.
    expect(actifs(q.pistes[8]?.pas ?? [])).toEqual([3, 6, 11, 32, 36, 50, 54]);
    // Une variation écrite entre-temps passe à son tour dans le kit, sans toucher à celles qui y étaient.
    const r = faire(q, poser(8, 16, pasDe({ 'pas.actif': 1 })), devenir(8, 'batterie'));
    expect(actifs(r.pistes[BATTERIE]?.futs[0]?.frappes ?? [])).toEqual([0, 4, 8, 12, 16, 32, 36]);
  });

  it('une mélodie prend des notes dans le ton du morceau, et les rend', () => {
    const p = faire(
      projetNeuf(''),
      regler(TRANCHE_MORCEAU, 0, 'morceau.tonique', 9),
      regler(TRANCHE_MORCEAU, 0, 'morceau.mode', 1),
      ...[0, 2, 4, 6, 8].map((k) => pas(k)),
    );
    const notes = (q: Projet): (number | undefined)[] =>
      (q.pistes[BASSE]?.pas ?? []).flatMap((x) => (x.reglages['pas.actif'] === 1 ? [x.reglages['pas.note'] as number | undefined] : [])); // prettier-ignore
    const q = faire(p, devenir(BASSE, 'melodie'));
    // La mineur : la, do, mi, do, fa.
    expect(notes(q)).toEqual([69, 72, 76, 72, 77]);
    expect(faire(q, devenir(BASSE, 'basse'))).toEqual(p);
    // Une note choisie reste, d'un type à l'autre ; un C3 aussi, que rien n'écrit.
    const choisie = faire(q, regler(BASSE, 2, 'pas.note', 64), regler(BASSE, 4, 'pas.note', 60));
    const ailleurs = faire(choisie, devenir(BASSE, 'arpege'), pas(10), devenir(BASSE, 'melodie'));
    expect(notes(ailleurs)).toEqual([69, 64, undefined, 72, 77, 76]);
  });
});

describe('ce qu’on retrouve en revenant', () => {
  it('le son de chaque type, tel qu’on l’a laissé', () => {
    const p = faire(projetNeuf(''), { op: 'ajouter_piste', sorte: 'basse', son: { id: 'basses/reese', fichier: sonDUsine('basses/reese') } }); // prettier-ignore
    const t = p.places.at(-1) ?? -1;
    const q = faire(p, devenir(t, 'accords', 'nappes/choeur_pousse'), regler(t, 0, 'filtre1.coupure', 777));
    const kit = faire(q, devenir(t, 'batterie', 'kits/neon'), regler(t, 2, 'fut_huit.accord', 5));
    const basse = faire(kit, devenir(t, 'basse'));
    expect(basse.pistes[t]?.son).toEqual(p.pistes[t]?.son);
    expect(basse.pistes[t]?.effets).toEqual(p.pistes[t]?.effets);
    expect(basse.pistes[t]?.tranche).toEqual(p.pistes[t]?.tranche);
    const accords = faire(basse, devenir(t, 'accords', 'basses/reese'));
    // Celui qu'il y a laissé, pas celui qu'on propose.
    expect(accords.pistes[t]?.son).toEqual(q.pistes[t]?.son);
    expect(valeurDe(accords, { tranche: t, rang: 0, id: 'filtre1.coupure' })).toBe(777);
    const encore = faire(accords, devenir(t, 'batterie'));
    expect(encore.pistes[t]?.futs).toEqual(kit.pistes[t]?.futs);
    // Rien de tout cela ne change la version du fichier, que celle d'un kit.
    const version = (x: Projet): number => (JSON.parse(ecrireProjet(x)) as { version: number }).version;
    expect([p, q, kit, basse, accords].map(version)).toEqual([2, 2, 3, 2, 2]);
    // Y passer sans rien y faire n'y laisse rien.
    expect(faire(accords, devenir(t, 'melodie'), devenir(t, 'accords'))).toEqual(accords);
  });

  it('les verrous d’un effet que le son du nouveau type remplace', () => {
    const p = faire(
      projetNeuf(''),
      { op: 'poser_effet', tranche: BASSE, emplacement: 0, effet: { sorte: 'gel', reglages: {} } },
      poser(BASSE, 4, pasDe({ 'pas.actif': 1 }, { 'gel.melange': 30, 'filtre1.coupure': 500 })),
      poser(BASSE, 8, pasDe({}, { 'gel.melange': 15 })),
      poser(BASSE, 12, pasDe({ 'pas.actif': 1 }, { 'gel.melange': 70 })),
      { op: 'poser_fil', tranche: BASSE, rang: 0, fil: { source: 'lfo1', cible: 'gel.melange', reglages: {} } },
    );
    const verrous = (q: Projet, k: number): Reglages | undefined => q.pistes[BASSE]?.pas[k]?.verrous;
    const q = faire(p, devenir(BASSE, 'accords', 'nappes/choeur_pousse'));
    expect([4, 8, 12].map((k) => verrous(q, k))).toEqual([{ 'filtre1.coupure': 500 }, {}, {}]);
    expect(q.pistes[BASSE]?.son.fils.some((f) => f?.cible.startsWith('gel'))).toBe(false);
    // Un pas effacé entre-temps ne revient pas par son verrou.
    const r = faire(q, poser(BASSE, 12, pasDe({})), devenir(BASSE, 'basse'));
    expect([4, 8, 12].map((k) => verrous(r, k))).toEqual([verrous(p, 4), verrous(p, 8), {}]);
    expect(r.pistes[BASSE]?.son).toEqual(p.pistes[BASSE]?.son);
  });

  it('le côté DS d’une piste du .sds, sur sa tranche seulement', () => {
    const p = faire(
      importe(),
      // Sans quoi sa tranche l'attendrait.
      regler(TRANCHE_MORCEAU, 0, 'scene.fut2', 1),
      regler(BATTERIE, 0, 'piste.cote', 0),
      regler(BASSE, 0, 'piste.cote', 0),
    );
    const cote = (q: Projet, t: number): number => valeurDe(q, { tranche: t, rang: 0, id: 'piste.cote' });
    const q = faire(p, devenir(BATTERIE, 'accords'), devenir(BASSE, 'batterie'));
    // Une piste que la console ne connaît pas : à l'Atelier.
    expect([cote(q, 8), cote(q, BATTERIE)]).toEqual([1, 1]);
    expect(q.pistes[BATTERIE]?.ds).toEqual({});
    const r = faire(q, devenir(BATTERIE, 'basse'));
    expect([cote(r, BASSE), r.pistes[BASSE]?.ds]).toEqual([0, p.pistes[BASSE]?.ds]);
    expect(faire(r, devenir(8, 'batterie'))).toEqual(p);
  });
});

describe('ce qu’elle laisse, dans le fichier', () => {
  const p = faire(projetNeuf(''), devenir(BASSE, 'accords', 'nappes/choeur_pousse'));

  it('une copie ne l’emporte pas ; une piste retirée non plus', () => {
    const q = faire(p, { op: 'dupliquer_piste', tranche: BASSE });
    expect(p.pistes[BASSE]?.gardes?.basse).toBeDefined();
    expect(q.pistes[8]).not.toHaveProperty('gardes');
    expect(ecrireProjet(faire(p, { op: 'retirer_piste', tranche: BASSE }))).not.toContain('gardes');
  });

  it('les samples d’un kit laissé pèsent toujours, une fois', () => {
    const octets = versBase64(new Uint8Array(4800).fill(1));
    const futs = projetNeuf('').pistes[BATTERIE]?.futs[0]?.reglages ?? {};
    const q = faire(projetNeuf(''), {
      op: 'poser_fut',
      tranche: BATTERIE,
      fut: 0,
      reglages: { ...futs, 'fut_echantillon.actif': 1 },
      son: null,
      echantillon: { nom: 'clac', frequence: 48_000, canaux: 1, octets },
    });
    const r = faire(q, devenir(BATTERIE, 'basse'));
    expect([poidsDesSamples(q), poidsDesSamples(r)]).toEqual([octets.length, octets.length]);
    expect(lireProjet(ecrireProjet(r))).toEqual(r);
  });

  it('ce qu’une version plus neuve y met se garde ; ce qui est abîmé se refuse, en disant où', () => {
    const fichier = JSON.parse(ecrireProjet(p)) as { pistes: { gardes?: Record<string, Record<string, unknown>> }[] };
    const gardes = fichier.pistes[BASSE]?.gardes;
    if (gardes === undefined) throw new Error('rien de gardé');
    const relu = (change: Record<string, Record<string, unknown>>): Projet => {
      const f = structuredClone(fichier);
      const la = f.pistes[BASSE];
      if (la !== undefined) la.gardes = { ...gardes, ...change };
      return lireProjet(JSON.stringify(f));
    };
    const neuf = relu({ boucle: { adresse: 1, tranches: 8 } });
    expect(JSON.parse(ecrireProjet(neuf))).toMatchObject({ pistes: [{}, { gardes: { boucle: { tranches: 8 } } }, {}, {}, {}] }); // prettier-ignore
    expect(faire(neuf, devenir(BASSE, 'basse')).pistes[BASSE]?.gardes?.autres).toBeDefined();
    const abimes: readonly (readonly [string, Record<string, unknown>])[] = [
      ['adresse', { adresse: 5 }],
      ['adresse', { adresse: BATTERIE }],
      ['futs', { futs: [] }],
      ['c3', { c3: [256] }],
      ['son.reglages.filtre1.coupure', { son: { reglages: { 'filtre1.coupure': 'fort' } } }],
    ];
    for (const [ou, faute] of abimes) {
      const lire = (): Projet => relu({ basse: { ...gardes['basse'], ...faute } });
      expect(lire).toThrow(ErreurProjet);
      expect(lire).toThrow(`pistes[1].gardes.basse.${ou}`);
    }
  });

  it('une opération qui n’a pas de sens se refuse, et changer pour le même type ne fait rien', () => {
    expect(faire(p, devenir(BASSE, 'accords'))).toBe(p);
    expect(() => faire(p, devenir(9, 'basse'))).toThrow(ErreurOperation);
    expect(() => faire(p, { op: 'changer_sorte', tranche: BASSE, sorte: 'boucle' as Sorte })).toThrow(ErreurOperation);
    // Un kit n'est pas le son d'un instrument.
    expect(() => faire(projetNeuf(''), devenir(BASSE, 'accords', 'kits/neon'))).toThrow(ErreurOperation);
    expect(compilerOperation(p, devenir(BASSE, 'accords')).messages).toEqual([]);
    expect(reglage('piste.sorte').choix).toHaveLength(2);
  });
});
