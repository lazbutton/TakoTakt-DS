// Un deuxième kit dans la fenêtre à deux modes (S119), sans écran ni moteur, famille par famille : il s'écrit, se règle,
// se joue, se capture, se coupe et s'exporte comme la batterie, à sa tranche à lui, et la batterie n'en sait rien. Trois
// morceaux : un kit de plus à côté de la batterie, un à la tranche d'un instrument de la DS, un sans la batterie. À
// l'écran, et devant le vrai moteur : essais/app/compo-kits.test.ts. Le modèle : src/modele/kits-de-plus.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FUTS, NOMBRES, TRANCHES, type IdReglage } from '../../src/gen/registre';
import { kitDe, passerEnCouches } from '../../src/interface/ecrans/batterie/fut';
import { choixDEcoute, frappesEcoutees, nomsDesEcoutes } from '../../src/interface/ecrans/modulation/ecoute';
import { cibleDe } from '../../src/interface/ecrans/pas/verrous';
import { sonotheque } from '../../src/interface/ecrans/sonotheque/sonotheque.svelte';
import { atelier } from '../../src/interface/etat/atelier.svelte';
import { capturer } from '../../src/interface/etat/capture';
import { Jeu } from '../../src/interface/etat/jeu.svelte';
import { lieux } from '../../src/interface/etat/lieux.svelte';
import { live } from '../../src/interface/etat/live.svelte';
import { magasin } from '../../src/interface/etat/magasin.svelte';
import { nomDuSon } from '../../src/interface/etat/vues';
import { fichiersDesPistes, nomsDesFichiers } from '../../src/interface/feuilles/exporter/plan';
import { miniatureDe } from '../../src/interface/ecrans/morceau/boucle';
import { rouleau } from '../../src/interface/modes/zones/son/tout-regler/rouleau.svelte';
import { sculpter } from '../../src/interface/modes/tiroirs/son/sculpter/etat.svelte';
import { cibleDe as seLie } from '../../src/interface/modes/tiroirs/son/sculpter/reglages';
import { ecriture } from '../../src/interface/modes/zones/grille/ecriture.svelte';
import * as gestes from '../../src/interface/modes/zones/pistes/gestes';
import { garder } from '../../src/interface/modes/zones/scenes/gestes';
import { pasDuPanneau } from '../../src/interface/modes/zones/son/pas';
import { macros } from '../../src/interface/modes/zones/son/macros.svelte';
import { COMPO_KITS } from '../../src/interface/textes/compo-kits';
import { CADRE } from '../../src/interface/textes/cadre';
import { SONS_COMPLET } from '../../src/interface/textes/sons-complet';
import { SONS_FEUILLE } from '../../src/interface/textes/sons-feuille';
import {
  appliquer,
  aUnKit,
  auMorceau,
  BATTERIE,
  ciblesUsuelles,
  ecrireProjet,
  macrosDOffice,
  nomDeLaPiste,
  sourceDeLaPiste,
  type Adresse,
  type Operation,
  type Projet,
} from '../../src/modele';
import type { MessageDeLInterface } from '../../src/pont/api';
import { morceauCompo } from './compo-morceau';

const [BASSE, ARPEGE] = [1, 2] as const;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const MORCEAU = morceauCompo();
const DE_PLUS: Operation = { op: 'ajouter_piste', sorte: 'batterie' };
const SANS_BATTERIE: Operation = { op: 'retirer_piste', tranche: BATTERIE };

/** Le morceau, la tranche de son kit de plus. */
const MORCEAUX: readonly (readonly [string, Projet, number])[] = [
  ['à côté de la batterie', faire(MORCEAU, DE_PLUS), 9],
  ['à la tranche d’un instrument de la DS', faire(MORCEAU, { op: 'retirer_piste', tranche: ARPEGE }, DE_PLUS), ARPEGE],
  ['sans la batterie de la tranche 4', faire(MORCEAU, DE_PLUS, SANS_BATTERIE), 9],
];

let envoyes: MessageDeLInterface[] = [];
beforeEach(() => {
  envoyes = [];
  vi.spyOn(magasin, 'envoyer').mockImplementation((...l) => envoyes.push(...l) > 0);
});
afterEach(() => {
  ecriture.lacherLeSon();
  lieux.tenir(null);
  vi.restoreAllMocks();
});
const valeur = (tranche: number, rang: number, id: IdReglage): number => atelier.valeur({ tranche, rang, id });
const regler = (adresse: Adresse, v: number): Operation => ({ op: 'regler', adresse, valeur: v });

/** Ce geste ne change que le kit de plus, se dit au moteur sous sa tranche, et une seule annulation le défait. */
function surLui(tranche: number, geste: () => void, voir: () => void): void {
  const avant = atelier.projet;
  envoyes = [];
  geste();
  expect(atelier.projet).not.toBe(avant);
  for (const t of atelier.places) if (t !== tranche) expect(atelier.projet.pistes[t], `${t}`).toBe(avant.pistes[t]);
  expect(envoyes.some((m) => 'tranche' in m && m.tranche === tranche)).toBe(true);
  voir();
  atelier.annuler();
  expect(ecrireProjet(atelier.projet)).toBe(ecrireProjet(avant));
}

describe.each(MORCEAUX)('un kit de plus, %s', (_, projet, kit) => {
  beforeEach(async () => {
    atelier.modifie = false;
    await atelier.ouvrirImporte(projet);
    lieux.choisirPiste(kit);
  });

  it('la grille est faite de frappes : y poser, la mener, la dire à une autre rangée, la vider, une idée', () => {
    expect([ecriture.grille.genre, ecriture.vue.rangees, atelier.kit]).toEqual(['batterie', NOMBRES.futs, true]);
    expect(ecriture.noms.map((r) => r.court)).toEqual(FUTS.map(([nom]) => nom));
    surLui(
      kit,
      () => {
        ecriture.prendre({ r: 2, c: 5 });
        ecriture.lacher();
      },
      () => {
        expect(valeur(kit, 2 * 64 + 5, 'frappe.actif')).toBe(1);
        expect(atelier.projet.pistes[kit]?.pas).toEqual([]);
      },
    );
    surLui(
      kit,
      () => ecriture.proposer(),
      () => expect(ecriture.vide).toBe(false),
    );
    ecriture.prendre({ r: 0, c: 0 });
    ecriture.lacher();
    // À l'arrêt, ce qu'on pose s'entend, dans son kit.
    expect(envoyes).toContainEqual({ type: 'frappe_piste', tranche: kit, fut: 0, velocite: expect.any(Number) });
    expect(envoyes.some((m) => m.type === 'frappe' || m.type === 'note')).toBe(false);
    ecriture.copier();
    surLui(
      kit,
      () => ecriture.dupliquer(),
      () => expect(valeur(kit, 1, 'frappe.actif')).toBe(1),
    );
  });

  it('un pas tenu a la page d’une frappe, et verrouille un réglage de son fût', () => {
    atelier.regler({ tranche: kit, rang: 64 + 4, id: 'frappe.actif' }, 1);
    ecriture.choisirCeux([64 + 4]);
    const tenu = (): ReturnType<typeof pasDuPanneau> => pasDuPanneau(ecriture.grille, lieux.pasTenu);
    expect(tenu()).toMatchObject({ k: 4, rang: 68, nom: 'Snare' });
    const cible = 'fut_corps.accord@1';
    expect([cibleDe(atelier.projet, kit, cible)?.texte, cibleDe(atelier.projet, kit, 'filtre1.coupure')]).toEqual([
      cible,
      null,
    ]);
    surLui(
      kit,
      () => atelier.faire({ op: 'verrouiller', tranche: kit, pas: 68, cible, valeur: 70 }),
      () => expect(tenu()?.verrous).toMatchObject([{ texte: cible, valeur: 70 }]),
    );
    // « Tout régler » édite ses frappes.
    const { e } = rouleau;
    expect(e.futs).toBe(true);
    e.choisirCeux([e.idA(4, 1)]);
    surLui(
      kit,
      () => e.regler('frappe.chance', 40),
      () => expect(valeur(kit, 68, 'frappe.chance')).toBe(40),
    );
  });

  it('sa miniature montre ses frappes, un fût par rangée', () => {
    expect(miniatureDe(atelier.projet, kit).notes).toEqual([]);
    atelier.regler({ tranche: kit, rang: 3 * 64 + 2, id: 'frappe.actif' }, 1);
    const { notes, rangees } = miniatureDe(atelier.projet, kit);
    expect([rangees, notes[0]]).toMatchObject([8, { pas: 2, rangee: 4 }]);
  });

  it('couper et écouter seul un fût : le sien ; son casque et « Tout rendre » lèvent ses fûts isolés', () => {
    surLui(
      kit,
      () => ecriture.couperLeFut(3),
      () => expect([valeur(kit, 3, 'fut_jeu.muet'), ecriture.estCoupe(3), ecriture.eteintes[3]]).toEqual([1, true, true]), // prettier-ignore
    );
    surLui(
      kit,
      () => ecriture.isolerLeFut(1),
      () => {
        expect(ecriture.eteintes).toEqual(FUTS.map((_x, f) => f !== 1));
        // Il vaut écoute seule de sa piste : les autres se taisent.
        expect([gestes.estSeule(kit), gestes.estSeule(BASSE)]).toEqual([true, false]);
        expect([atelier.entendues[kit], atelier.entendues[BASSE]]).toEqual([true, false]);
      },
    );
    for (const lever of [() => gestes.isoler(kit), () => gestes.toutRendre()]) {
      ecriture.isolerLeFut(1);
      ecriture.isolerLeFut(6);
      surLui(kit, lever, () => {
        expect([gestes.estSeule(kit), atelier.entendues[BASSE]]).toEqual([false, true]);
        expect(ecriture.eteintes).not.toContain(true);
      });
      atelier.annuler();
      atelier.annuler();
    }
  });

  it('le son en grand a les pages d’un kit, et la page du fût écrit chez lui', () => {
    sculpter.aller('fut');
    expect(sculpter.page).toBe('fut');
    sculpter.aller('source');
    expect(sculpter.page).toBe('fut');
    const reglages = kitDe(atelier.projet, kit).futs[2]?.reglages ?? {};
    surLui(
      kit,
      () => atelier.faire(passerEnCouches(kit, 2, { ...reglages, 'fut.couches': 0, 'fut.modele': 1 })),
      () => expect(valeur(kit, 2, 'fut.couches')).toBe(1),
    );
    // Un réglage de fût s'y lie, un oscillateur non.
    expect([seLie('fut_corps.accord', 2, kit), seLie('osc1.fin', 0, kit)]).toEqual(['fut_corps.accord@2', null]);
    expect(kitDe(atelier.projet, BASSE).futs.every((f) => Object.keys(f.reglages).length === 0)).toBe(true);
  });

  it('la Sonothèque lui offre des kits, et rien d’autre', () => {
    expect(sonotheque.kits).toBe(true);
    expect(sonotheque.liste.length).toBeGreaterThan(1);
    expect(sonotheque.liste.every((e) => e.son.famille === 'kits')).toBe(true);
    lieux.choisirPiste(BASSE);
    expect([sonotheque.kits, sonotheque.liste.some((e) => e.son.famille === 'kits')]).toEqual([false, false]);
  });

  it('ses macros d’office mènent ses fûts, et s’assignent à eux', () => {
    const cibles = macrosDOffice(atelier.projet, kit).flatMap((m) => m.fils.map((f) => f.cible));
    expect(cibles.some((c) => c.startsWith('fut'))).toBe(true);
    expect([...cibles, ...ciblesUsuelles(atelier.projet, kit)].filter((c) => /^(osc|filtre|melange|ampli)/.test(c))).toEqual([]); // prettier-ignore
    macros.ouvrir(2);
    macros.assigner(true);
    surLui(
      kit,
      () => macros.lier('fut_corps.accord@4'),
      () => expect(atelier.projet.pistes[kit]?.son.macros[2]?.nom).toBe('Tune'),
    );
    macros.fermer();
  });

  it('une prise y garde des frappes, à leur fût', () => {
    const prises = [0, 2].map((fut, i) => ({ tranche: kit, note: fut, velocite: 90 + i, debut: 4 * i, fin: null }));
    const o = capturer(atelier.projet, kit, prises, 8)?.operation;
    if (o === undefined) throw new Error('rien à garder');
    surLui(
      kit,
      () => atelier.faire(o),
      () => expect([valeur(kit, 0, 'frappe.velocite'), valeur(kit, 2 * 64 + 4, 'frappe.velocite')]).toEqual([90, 91]),
    );
  });

  it('dupliqué, il donne un kit ; et l’export annonce son fichier dès qu’il joue', () => {
    const avant = atelier.projet;
    const copie = gestes.dupliquer(kit) ?? -1;
    expect([aUnKit(atelier.projet, copie), copie === BATTERIE]).toEqual([true, avant.pistes[BATTERIE] === undefined]);
    atelier.annuler();
    expect(atelier.projet).toEqual(avant);

    const sien = nomsDesFichiers(atelier.projet).find((f) => f.tranche === kit)?.nom ?? '';
    expect(sien).toContain(nomDeLaPiste(atelier.projet, kit));
    const annonce = (): boolean => fichiersDesPistes(atelier.projet).includes(sien);
    expect(annonce()).toBe(false);
    atelier.regler({ tranche: kit, rang: 4 * 64, id: 'frappe.actif' }, 1);
    expect(annonce()).toBe(true);
    // Une scène ne dit rien de ses fûts ; son muet, si.
    for (let s = 0; s < 8; s++) atelier.faire(regler(auMorceau('scene.fut5', s), 0));
    expect(annonce()).toBe(true);
    atelier.regler({ tranche: kit, rang: 4, id: 'fut_jeu.muet' }, 1);
    expect(annonce()).toBe(false);
  });

  it('un suiveur l’écoute en entier, sous son nom ; Kick à Ride restent à la batterie, et le disent', () => {
    atelier.regler({ tranche: kit, rang: 5 * 64 + 8, id: 'frappe.actif' }, 1);
    atelier.regler({ tranche: kit, rang: 5 * 64 + 8, id: 'frappe.velocite' }, 127);
    const source = sourceDeLaPiste(kit);
    expect(frappesEcoutees(atelier.projet, source, 0, 120).filter((f) => f.ms >= 0)).toEqual([{ ms: 1000, niveau: 1 }]);
    const noms = nomsDesEcoutes(atelier.projet);
    // Sur sa cellule, étroite, un fût ne dit que son nom ; la liste dit de quel kit il est.
    expect([choixDEcoute(atelier.projet, 5).texte, choixDEcoute(atelier.projet, source).texte]).toEqual([
      'Kick',
      undefined,
    ]);
    expect([noms?.[source], noms?.[5]]).toEqual([
      nomDeLaPiste(atelier.projet, kit),
      COMPO_KITS.futDe('Kick', atelier.projet.places.includes(BATTERIE) ? 'Batterie' : 'Drums'),
    ]);
  });
});

describe('ce qui reste à la batterie de la tranche 4', () => {
  const [, deux, KIT] = MORCEAUX[0] ?? ['', MORCEAU, 9];

  it('« Garder ici » écrit ses fûts dans la scène, jamais ceux d’un autre kit', async () => {
    atelier.modifie = false;
    await atelier.ouvrirImporte(faire(deux, regler({ tranche: KIT, rang: 0, id: 'fut_jeu.muet' }, 1)));
    vi.spyOn(atelier, 'joue', 'get').mockReturnValue(true);
    magasin.jouent = { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 0, 1, 1, 1, 1, 1, 1] };
    garder(0);
    magasin.jouent = null;
    expect([1, 2].map((f) => atelier.valeur(auMorceau(`scene.fut${f as 1 | 2}`, 0)))).toEqual([1, 0]);
  });

  it('le Roulement, sans elle, ne part pas et le dit une fois ; avec elle, il part', async () => {
    const parti = vi.spyOn(live, 'auMoteur', 'get').mockReturnValue(null);
    atelier.modifie = false;
    await atelier.ouvrirImporte(faire(deux, SANS_BATTERIE));
    const dit = vi.spyOn(atelier, 'annoncer');
    for (const dose of [0.5, 0.7, 0]) live.doser('roulement', dose);
    expect(live.doses.roulement).toBe(0);
    expect(dit.mock.calls).toEqual([[COMPO_KITS.sansBatterie]]);
    atelier.annuler();
    await atelier.ouvrirImporte(deux);
    live.doser('roulement', 0.5);
    expect([live.doses.roulement, live.tenus]).toEqual([0.5, ['roulement']]);
    live.lacher('roulement');
    parti.mockRestore();
  });
});

describe('un morceau à un seul kit ne change pas', () => {
  it('la batterie se frappe et se nomme comme avant ; les choix d’écoute gardent leurs noms', async () => {
    atelier.modifie = false;
    await atelier.ouvrirImporte(MORCEAU);
    const partis: MessageDeLInterface[] = [];
    const jeu = new Jeu((m) => partis.push(m) > 0);
    jeu.frapper(BATTERIE, 3, 80);
    expect(partis).toEqual([{ type: 'frappe', fut: 3, velocite: 80 }]);
    expect([nomsDesEcoutes(MORCEAU), choixDEcoute(MORCEAU, 5)]).toEqual([undefined, {}]);
    expect(SONS_FEUILLE.titre(BATTERIE, TRANCHES[BATTERIE]?.nom, true)).toBe('A kit for Drums');
    expect(SONS_COMPLET.pour(BATTERIE, 'Néon')).toBe('for Drums, instead of Néon');
  });

  it('un kit de plus se dit par le nom de sa piste, même à la tranche d’un instrument', () => {
    expect(SONS_FEUILLE.titre(ARPEGE, 'Drums 2', true)).toBe('A kit for “Drums 2”');
    expect(SONS_FEUILLE.titre(ARPEGE, 'Arp', true)).toBe('A kit for “Arp”');
    expect(SONS_COMPLET.pour(9, 'Néon', 'Batterie 2')).toBe('for “Batterie 2”, instead of Néon');
    expect(nomDuSon(faire(MORCEAU, DE_PLUS), 9)).toBe(CADRE.pistes.kit);
  });

  it('les notes MIDI d’un kit allument ses fûts, pas des touches ; seulement sur la piste qu’on regarde', () => {
    const jeu = new Jeu(() => true);
    const m = { type: 'note_jouee', tranche: 9, note: 2, velocite: 90, midi: 1, lecture: 0, pas_morceau: 0 } as const;
    jeu.entendre(m, 9, true);
    expect([jeu.futs, jeu.notes]).toEqual([[2], []]);
    jeu.lever(2);
    jeu.entendre(m, BATTERIE, true);
    expect([jeu.futs, jeu.notes]).toEqual([[], []]);
  });
});
