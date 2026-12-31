// « Tout régler » d'un pas (le son de Compo), sans écran : ce que chaque geste sur plusieurs notes ou frappes change au
// projet et qu'une seule annulation défait, les huit fûts. Ce qu'il tient de l'écran Pas est essayé dans pas-edition.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { nouveauGeste } from '../../src/interface/composants/gestes';
import { Edition } from '../../src/interface/ecrans/pas/edition.svelte';
import { estActif, Partition } from '../../src/interface/ecrans/pas/partition';
import { Atelier } from '../../src/interface/etat/atelier.svelte';
import { FauxPont } from '../../src/interface/etat/faux';
import { Magasin } from '../../src/interface/etat/magasin.svelte';
import { echelon, gammeDe, type Gamme } from '../../src/interface/ecrans/morceau/gamme';
import type { Editeur } from '../../src/interface/modes/zones/son/tout-regler/editeur';
import { auFut, Frappes } from '../../src/interface/modes/zones/son/tout-regler/frappes.svelte';
import { dansLaGamme, monter, Notes } from '../../src/interface/modes/zones/son/tout-regler/notes';
import { type Projet } from '../../src/modele';
import { FausseHorloge } from './horloge';
import { morceau } from './morceau';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 1);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const [ACCORDS, BASSE, ARPEGE, MELODIE, BATTERIE] = [0, 1, 2, 3, 4];
const LE_MORCEAU = morceau();
const GAMME = gammeDe(LE_MORCEAU);
const dansElle = (n: number): boolean => Number.isInteger(echelon(GAMME, n));

async function monter_(piste: number, gamme: Gamme | null = null): Promise<{ a: Atelier; n: Notes; f: Frappes }> {
  const pont = new FauxPont();
  const m = new Magasin(new FausseHorloge());
  const a = new Atelier(m);
  a.brancher(pont);
  m.brancher(pont);
  await Promise.resolve();
  pont.demarrer();
  await a.ouvrirImporte(LE_MORCEAU);
  a.piste = piste;
  const e = new Edition(a);
  return { a, n: new Notes(e, () => gamme), f: new Frappes(e) };
}

/** Fait un geste ; une seule annulation rend le projet d'avant, et rétablir le refait. */
function unGeste(a: Atelier, faire: () => void): void {
  const avant = a.projet;
  faire();
  const apres = a.projet;
  expect(apres).not.toEqual(avant);
  a.annuler();
  expect(a.projet).toEqual(avant);
  a.refaire();
  expect(a.projet).toEqual(apres);
}
/** Ce qui joue : le pas, la note (ou le fût), la durée. */
const jeu = (e: Editeur): [number, number, number][] =>
  e.notesEntre(0, 384).map((n) => [n.k, n.note, n.duree] as [number, number, number]);
const notesDe = (p: Projet, tranche: number): number[] => {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  return new Partition(p.morceau, piste, tranche).joues(0, 384).flatMap((x) => x.notes);
};

describe('monter', () => {
  it('dans la gamme, d’échelon en échelon ; d’entre deux, elle y rentre', () => {
    expect([1, 2, 7, -1].map((n) => dansLaGamme(GAMME, 71, n))).toEqual([73, 75, 83, 70]);
    expect(dansLaGamme(GAMME, 72, 1)).toBe(73);
    expect(dansLaGamme(GAMME, 72, -1)).toBe(71);
    expect(dansLaGamme(GAMME, 72, 0)).toBe(72);
  });
  it('traînée, celle qu’on tient va sous la main, les autres d’autant', () => {
    expect(monter(GAMME, 71, { de: 71, a: 72 })).toBe(72);
    expect(monter(GAMME, 78, { de: 71, a: 75 })).toBe(82);
    expect(monter(null, 78, { de: 71, a: 75 })).toBe(82);
    expect(monter(null, 76, { de: 71, a: 72 })).toBe(77);
  });
});

describe('une piste d’instrument', () => {
  it('plusieurs notes montent dans la gamme sans en sortir, et avancent, d’une annulation', async () => {
    const { a, n } = await monter_(MELODIE, GAMME);
    n.choisirCeux([8, 12, 14]);
    const geste = nouveauGeste();
    unGeste(a, () => {
      n.mener({ choisis: [8, 12, 14], ici: 14 }, 1, { de: 82, a: 83 }, geste);
      n.mener({ choisis: [8, 12, 14], ici: 14 }, 1, { de: 82, a: 85 }, geste);
    });
    // A#4, G#4, F#4 : deux échelons plus haut, un pas plus loin.
    expect(jeu(n)).toEqual(
      expect.arrayContaining([
        [9, 85, 3],
        [13, 83, 2],
        [15, 82, 2],
      ]),
    );
    expect(n.choisis).toEqual([9, 13, 15]);
    expect(n.ici).toBe(15);
    expect(notesDe(a.projet, MELODIE).every(dansElle)).toBe(true);
  });
  it('ce que les notes portent les suit : force, élan, verrou', async () => {
    const { a, n } = await monter_(MELODIE);
    n.choisir(12);
    n.regler('pas.elan', 20);
    a.faire({ op: 'verrouiller', tranche: MELODIE, pas: 12, cible: 'filtre1.coupure', valeur: 900 });
    n.mener({ choisis: [12], ici: 12 }, 1, { crans: -1 }, nouveauGeste());
    expect(n.valeur('pas.elan')).toBe(20);
    expect(n.valeur('pas.velocite')).toBe(72);
    expect(n.pas.verrous).toEqual({ 'filtre1.coupure': 900 });
    expect(n.nom(13)).toBe('G4');
  });
  it('une note traînée par-dessus une autre ne l’efface que si on l’y lâche', async () => {
    const { a, n } = await monter_(MELODIE);
    const avant = jeu(n);
    const geste = nouveauGeste();
    const depuis = { choisis: [0], ici: 0 };
    n.mener(depuis, 3, null, geste);
    expect(jeu(n)).toHaveLength(avant.length - 1);
    n.mener(depuis, 4, null, geste);
    expect(jeu(n)).toHaveLength(avant.length);
    a.annuler();
    expect(jeu(n)).toEqual(avant);
  });
  it('un trait écrit une note de sa longueur ; la gomme passe sur plusieurs : une annulation chacun', async () => {
    const { a, n } = await monter_(MELODIE);
    const geste = nouveauGeste();
    unGeste(a, () => {
      for (const duree of [1, 2, 3, 2]) n.poser(4, 80, geste, duree);
    });
    expect(jeu(n)).toContainEqual([4, 80, 2]);
    const gomme = nouveauGeste();
    unGeste(a, () => {
      n.gommer([0], gomme);
      n.gommer([4], gomme);
    });
    expect(jeu(n).map(([k]) => k)).not.toContain(0);
    expect(jeu(n).map(([k]) => k)).not.toContain(4);
    expect(jeu(n).map(([k]) => k)).toContain(3);
  });
  it('la basse passe d’un degré à l’autre, à chaque appui', async () => {
    const { a, n } = await monter_(BASSE);
    n.choisir(0);
    const [depart = 0] = notesDe(a.projet, BASSE);
    const vues = [depart];
    for (let i = 0; i < 3; i++) {
      unGeste(a, () => n.pousser(0, 1, nouveauGeste()));
      vues.push(jeu(n)[0]?.[1] ?? 0);
    }
    expect([...vues].sort((x, y) => x - y)).toEqual(vues);
    expect(new Set(vues).size).toBe(4);
    n.pousser(0, -1, nouveauGeste());
    expect(jeu(n)[0]?.[1]).toBe(vues[2]);
  });
  it('là où l’accord décide, monter ne change rien ; le pas s’allume', async () => {
    const { a, n } = await monter_(ARPEGE);
    const avant = a.projet;
    n.choisir(0);
    n.pousser(0, 1, nouveauGeste());
    expect(a.projet).toEqual(avant);
    unGeste(a, () => n.poser(7, 90, nouveauGeste()));
    expect(estActif(a.projet.pistes[ARPEGE]?.pas[7] ?? { reglages: {}, verrous: {} })).toBe(true);
  });
  it('doubler : le motif deux fois plus long, d’une annulation ; à 128, il n’y a pas la place', async () => {
    const { a, n } = await monter_(ACCORDS);
    expect(n.peutDoubler).toBe(true);
    const avant = notesDe(a.projet, ACCORDS);
    unGeste(a, () => n.doubler());
    expect(n.longueur).toBe(32);
    expect(notesDe(a.projet, ACCORDS)).toEqual(avant);
    a.piste = MELODIE;
    unGeste(a, () => n.doubler());
    expect(n.longueur).toBe(128);
    expect(n.peutDoubler).toBe(false);
  });
});

describe('les huit fûts', () => {
  const [KICK, CAISSE, CHARLEY] = [0, 1, 2];
  const id = (k: number, f: number): number => k * 8 + f;
  const joue = (f: Frappes, k: number, fut: number): boolean => jeu(f).some(([x, n]) => x === k && n === fut);

  it('une frappe se pose, se déplace d’un fût à l’autre, se recopie', async () => {
    const { a, f } = await monter_(BATTERIE);
    unGeste(a, () => f.poser(1, KICK, nouveauGeste()));
    expect(joue(f, 1, KICK)).toBe(true);
    expect(f.choisis).toEqual([id(1, KICK)]);
    unGeste(a, () => f.mener({ choisis: [id(1, KICK)], ici: id(1, KICK) }, 2, { de: 0, a: 1 }, nouveauGeste()));
    expect([joue(f, 1, KICK), joue(f, 3, CAISSE)]).toEqual([false, true]);
    unGeste(a, () => f.mener({ choisis: [id(3, CAISSE)], ici: id(3, CAISSE) }, 4, null, nouveauGeste(), true));
    expect([joue(f, 3, CAISSE), joue(f, 7, CAISSE)]).toEqual([true, true]);
  });
  it('un groupe s’arrête au bord sans se tasser', async () => {
    const { f } = await monter_(BATTERIE);
    const choisis = [id(0, KICK), id(4, CAISSE)];
    f.choisirCeux(choisis);
    f.mener({ choisis, ici: id(0, KICK) }, -3, { crans: 5 }, nouveauGeste());
    expect(f.choisis).toEqual(choisis);
  });
  it('régler plusieurs frappes les bouge d’autant', async () => {
    const { a, f } = await monter_(BATTERIE);
    f.choisirCeux([id(0, KICK), id(3, CHARLEY)]);
    f.prendre(id(0, KICK));
    const geste = nouveauGeste();
    unGeste(a, () => {
      f.regler('frappe.velocite', 95, geste);
      f.regler('frappe.velocite', 90, geste);
    });
    const forces = f.notesEntre(0, 24).filter((n) => f.choisis.includes(n.id));
    expect(forces.map((n) => n.velocite)).toEqual([90, 35]);
  });
  it('un verrou du son vise le fût de sa frappe, même quand elle en change', async () => {
    const { a, f } = await monter_(BATTERIE);
    expect(auFut('fut_corps.declin', 2)).toBe('fut_corps.declin@2');
    expect(auFut('tranche.envoi_echo', 2)).toBe('tranche.envoi_echo');
    f.choisirCeux([id(4, KICK), id(4, CAISSE)]);
    f.prendre(id(4, KICK));
    const [c] = f.cibles;
    expect(c?.texte).toBe('fut_corps.declin');
    if (c === null || c === undefined) return;
    unGeste(a, () => f.verrouillerA(c, 120));
    const verrous = (k: number, fut: number): string[] =>
      Object.keys(a.projet.pistes[BATTERIE]?.futs[fut]?.frappes[k]?.verrous ?? {});
    expect([verrous(4, KICK), verrous(4, CAISSE)]).toEqual([['fut_corps.declin'], ['fut_corps.declin@1']]);
    f.choisir(id(4, CAISSE));
    unGeste(a, () => f.pousser(0, -1, nouveauGeste()));
    expect(verrous(4, CHARLEY)).toEqual(['fut_corps.declin@2']);
    unGeste(a, () => f.liberer(f.verrousDuPas));
    expect(verrous(4, CHARLEY)).toEqual([]);
  });
  it('ce qui se verrouille : les couches du fût, puis la tranche ; ce qu’on y prend va dans la voie', async () => {
    const { f } = await monter_(BATTERIE);
    f.choisir(id(4, CAISSE));
    const groupes = f.groupes();
    expect(groupes[0]?.cibles.every((c) => c.texte.endsWith('@1'))).toBe(true);
    expect(groupes.length).toBeGreaterThan(4);
    const accord = f.proposees().find((c) => c.texte === 'fut_corps.accord@1');
    if (accord === undefined) throw new Error('rien à verrouiller');
    f.verrouiller(accord);
    expect(f.cibles[0]?.texte).toBe('fut_corps.accord@1');
    // Au kick, la même voie montre le sien.
    f.choisir(id(0, KICK));
    expect(f.cibles[0]?.texte).toBe('fut_corps.accord');
  });
  it('copier, coller, tout choisir, effacer, doubler', async () => {
    const { a, f } = await monter_(BATTERIE);
    f.choisirCeux([id(0, KICK), id(2, CHARLEY)]);
    expect(f.copier()).toBe(true);
    f.choisir(id(33, KICK));
    unGeste(a, () => f.coller());
    expect([joue(f, 33, KICK), joue(f, 35, CHARLEY)]).toEqual([true, true]);
    f.toutChoisir();
    expect(f.choisis).toHaveLength(jeu(f).length);
    unGeste(a, () => f.effacer());
    expect(jeu(f)).toEqual([]);
    expect(f.peutDoubler).toBe(false);
    a.annuler();
    a.regler({ tranche: BATTERIE, rang: 0, id: 'motif.longueur' }, 16);
    unGeste(a, () => f.doubler());
    expect(f.longueur).toBe(32);
    expect(joue(f, 16, KICK)).toBe(true);
  });
});
