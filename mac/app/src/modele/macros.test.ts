// Les macros posées d'office (macros.ts) : la règle, quand elle se pose, et ce qu'on change à une macro. Que chacune
// s'entende avec le vrai moteur : essais/app/compo-macros.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { importe, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard } from './essais/hasard';
import {
  aLaConsole,
  appliquer,
  assignerLaMacro,
  avecLesMacros,
  avecLesMacrosDOffice,
  BATTERIE,
  chargerSon,
  ciblesUsuelles,
  compiler,
  ecrireProjet,
  Historique,
  lesPistes,
  lireFichierSon,
  lireIndex,
  lireProjet,
  macrosDOffice,
  meneDeja,
  poserLesMacros,
  projetNeuf,
  remettreLaMacro,
  sansMacro,
  valeurDe,
  viderLaMacro,
  type FichierSon,
  type Fil,
  type Operation,
  type Projet,
  type Son,
  viseSurLaPiste,
} from './index';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');
const index = lireIndex(readFileSync(join(SONS, 'index.json'), 'utf8'));
const lire = (id: string): FichierSon => lireFichierSon(new Uint8Array(readFileSync(join(SONS, `${id}.json`))));

const RETOURS: Operation[] = (['echo', 'reverbe'] as const).map((sorte, i) => ({
  op: 'poser_effet',
  tranche: 5 + i,
  emplacement: 0,
  effet: { sorte, reglages: {} },
}));
const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const avecRetours = faire(projetNeuf('Essai'), ...RETOURS);
const poses = (s: Son): Fil[] => s.fils.filter((f) => f !== null);
const son = (p: Projet, tranche: number): Son => p.pistes[tranche]?.son as Son;
const noms = (p: Projet, tranche: number): string[] => son(p, tranche).macros.map((m) => m.nom);
const deMacro = (f: Fil): boolean => f.source.startsWith('macro') || (f.reglages['fil.via'] ?? 0) !== 0;
/** Ce son sans ses macros : ni nom, ni valeur, ni fil. */
const sansSesMacros = (s: FichierSon): FichierSon => ({
  ...s,
  son: {
    ...s.son,
    fils: s.son.fils.map((f) => (f !== null && deMacro(f) ? null : f)),
    macros: s.son.macros.map(() => ({ nom: '', reglages: {} })),
  },
});

describe('la règle', () => {
  it('redonne aux sons de la DS les macros que leur a posées la sonothèque, au fil près', () => {
    const ds = index.filter((s) => s.ds !== '' && s.pousseDe === '');
    expect(ds.length).toBe(57);
    for (const { id } of ds) {
      const usine = lire(id);
      // Seuls deux réglages du son viennent des macros : la vitesse du LFO, l'onde de la note sous un bruit.
      const deLaMacro = (cle: string): boolean => cle === 'lfo2.vitesse' || cle === 'osc3.onde';
      const reglages = Object.fromEntries(Object.entries(usine.son.reglages).filter(([cle]) => !deLaMacro(cle)));
      const nu = sansSesMacros({ ...usine, son: { ...usine.son, reglages } });
      const p = faire(avecRetours, chargerSon(avecRetours, 0, id, nu));
      const q = faire(p, poserLesMacros(p, 0) as Operation);
      const voulu = faire(avecRetours, chargerSon(avecRetours, 0, id, usine));
      expect(son(q, 0).macros, id).toEqual(son(voulu, 0).macros);
      expect(poses(son(q, 0)), id).toEqual(poses(son(voulu, 0)));
      expect(son(q, 0).reglages, id).toEqual(son(voulu, 0).reglages);
    }
  });

  it('en pose toujours huit, chacune à son nom et à son but, sur n’importe quel son', () => {
    const verifier = (p: Projet, tranche: number, quoi: string): void => {
      const l = macrosDOffice(p, tranche);
      expect(l.length, quoi).toBe(8);
      expect(new Set(l.map((m) => m.nom)).size, `${quoi} : ${l.map((m) => m.nom).join(', ')}`).toBe(8);
      expect(new Set(l.map((m) => JSON.stringify(m.fils.map((f) => [f.source, f.cible])))).size, quoi).toBe(8);
      for (const m of l) {
        expect(m.nom.length, m.nom).toBeLessThanOrEqual(12);
        for (const f of m.fils) expect(viseSurLaPiste(p, tranche, f.cible, 'fil'), `${quoi} ${f.cible}`).not.toBeNull();
      }
      // Le même son, les mêmes macros.
      expect(macrosDOffice(p, tranche)).toEqual(l);
    };
    for (const { id, famille } of index) {
      const t = famille === 'kits' ? BATTERIE : 0;
      for (const p of [projetNeuf(''), avecRetours]) verifier(faire(p, chargerSon(p, t, id, lire(id))), t, id);
    }
    for (let graine = 1; graine <= 60; graine++) {
      const h = new Hasard(graine);
      let p = avecRetours;
      for (let i = 0; i < 40; i++) p = faire(p, operationAuHasard(h, p));
      for (const { tranche } of lesPistes(p)) verifier(p, tranche, `graine ${graine}, tranche ${tranche}`);
    }
  });

  it('ne mène que ce qui joue : ni module éteint, ni envoi vers un retour vide', () => {
    const regler = (id: 'filtre1.actif' | 'osc3.actif', valeur: number): Operation => ({ op: 'regler', adresse: { tranche: 0, rang: 0, id }, valeur }); // prettier-ignore
    const p = faire(projetNeuf(''), regler('filtre1.actif', 0), regler('osc3.actif', 0), {
      op: 'poser_effet',
      tranche: 0,
      emplacement: 2,
      effet: { sorte: 'chorus', reglages: { 'emplacement.actif': 0 } },
    });
    const buts = macrosDOffice(p, 0).flatMap((m) => m.fils.map((f) => f.cible));
    for (const c of buts) expect(c).not.toMatch(/^filtre|osc3|chorus|envoi/);
    const posee = faire(p, { op: 'regler', adresse: { tranche: 0, rang: 2, id: 'emplacement.actif' }, valeur: 1 });
    expect(macrosDOffice(posee, 0).flatMap((m) => m.fils.map((f) => f.cible))).toContain('chorus.melange@2');
  });

  it('laisse le son tel qu’il est au repos : chaque fil y vaut zéro', () => {
    for (const p of [avecLesMacrosDOffice(avecRetours), avecLesMacrosDOffice(importe())])
      for (const { tranche, piste } of lesPistes(p))
        for (const f of poses(piste.son).filter(deMacro)) {
          const rang = Number(/^macro(\d)$/.exec(f.source)?.[1] ?? f.reglages['fil.via']) - 1;
          const repos = valeurDe(p, { tranche, rang, id: 'macro.valeur' });
          // En source, le décalage le ramène à zéro ; en « via », la macro le multiplie.
          const decalage = f.source.startsWith('macro') ? ((f.reglages['fil.decalage'] ?? 0) as number) : 0;
          expect(repos + decalage, f.cible).toBe(0);
        }
  });
});

describe('quand elles se posent', () => {
  it('un morceau de la DS en a huit par piste ; il se relit, le moteur les prend, et ses pistes sont à l’Atelier', () => {
    const p = avecLesMacrosDOffice(importe());
    for (const { tranche } of lesPistes(p)) {
      expect(
        noms(p, tranche).every((n) => n !== ''),
        `${tranche}`,
      ).toBe(true);
      expect(valeurDe(p, { tranche, rang: 0, id: 'piste.cote' })).toBe(1);
    }
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    new FauxMoteur('fil gardé').recevoir(compiler(p));
    // Elles y sont : les poser encore ne change rien.
    expect(avecLesMacrosDOffice(p)).toBe(p);
  });

  it('avec le son qu’on charge ou la piste qu’on ajoute, d’une annulation', () => {
    const nu = sansSesMacros(lire('nappes/choeur'));
    const h = new Historique(avecRetours);
    const f = (o: Operation): void => void h.faire(avecLesMacros(h.projet, o));
    f(chargerSon(h.projet, 0, 'mes/nu', nu));
    expect(noms(h.projet, 0)).toEqual(lire('nappes/choeur').son.macros.map((m) => m.nom));
    h.annuler();
    expect(h.projet).toEqual(avecRetours);
    f({ op: 'ajouter_piste', sorte: 'melodie' });
    expect(sansMacro(son(h.projet, 8))).toBe(false);
    f({ op: 'ajouter_piste', sorte: 'basse', son: { id: 'mes/nu', fichier: nu } });
    expect(noms(h.projet, 9)[0]).toBe('Brillance');
    h.annuler();
    h.annuler();
    expect(h.projet).toEqual(avecRetours);
  });

  it('jamais par-dessus une macro câblée ou nommée', () => {
    const usine = lire('solos/8_bits');
    const o = chargerSon(avecRetours, 0, 'solos/8_bits', usine);
    expect(avecLesMacros(avecRetours, o)).toBe(o);
    const nommee: Operation = { op: 'nommer', cible: { quoi: 'macro', tranche: 1, rang: 6 }, nom: 'À moi' };
    expect(poserLesMacros(faire(avecRetours, nommee), 1)).toBeNull();
    const cablee: Operation = { op: 'poser_fil', tranche: 1, rang: 9, fil: { source: 'macro3', cible: 'ampli.volume', reglages: {} } }; // prettier-ignore
    expect(poserLesMacros(faire(avecRetours, cablee), 1)).toBeNull();
  });

  it('la console rend la main à l’Atelier dès qu’on tourne ou verrouille une macro, d’une annulation', () => {
    // Un morceau repris avant S217, ou une piste rendue à la DS en Expert.
    const p = avecLesMacrosDOffice(aLaConsole(importe()));
    const cote = (q: Projet): number => valeurDe(q, { tranche: 1, rang: 0, id: 'piste.cote' });
    const tourner: Operation = { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'macro.valeur' }, valeur: 20 };
    const verrou: Operation = { op: 'verrouiller', tranche: 1, pas: 0, cible: 'macro.valeur@2', valeur: 80 };
    for (const o of [tourner, verrou]) {
      const h = new Historique(p);
      h.faire(avecLesMacros(p, o), 'geste');
      h.faire(avecLesMacros(h.projet, { ...tourner, valeur: 10 }), 'geste');
      expect(cote(h.projet)).toBe(1);
      h.annuler();
      expect(h.projet).toEqual(p);
    }
    // Une macro qui ne mène rien, une piste déjà à l'Atelier, un autre réglage : rien de plus.
    const vide = faire(p, viderLaMacro(p, 1, 0));
    expect(avecLesMacros(vide, tourner)).toBe(tourner);
    const atelier = faire(p, { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'piste.cote' }, valeur: 1 });
    expect(avecLesMacros(atelier, tourner)).toBe(tourner);
    const autre: Operation = { op: 'regler', adresse: { tranche: 1, rang: 0, id: 'filtre1.coupure' }, valeur: 400 };
    expect(avecLesMacros(p, autre)).toBe(autre);
  });
});

describe('une macro', () => {
  const p = avecLesMacrosDOffice(avecRetours);
  const fils = (q: Projet, rang: number): string[] =>
    poses(son(q, 0)).filter((f) => f.source === `macro${rang + 1}` || f.reglages['fil.via'] === rang + 1).map((f) => f.cible); // prettier-ignore

  it('s’assigne à la place, ou en plus', () => {
    const place = faire(p, assignerLaMacro(p, 0, 0, 'tranche.pano', { aLaPlace: true, nom: 'Pano' }) as Operation);
    expect([fils(place, 0), noms(place, 0)[0]]).toEqual([['tranche.pano'], 'Pano']);
    expect(valeurDe(place, { tranche: 0, rang: 0, id: 'macro.valeur' })).toBe(0);
    // Les sept autres n'ont pas bougé.
    expect(noms(place, 0).slice(1)).toEqual(noms(p, 0).slice(1));

    const plus = faire(p, assignerLaMacro(p, 0, 0, 'filtre1.reso', { aLaPlace: false, nom: 'Résonance' }) as Operation);
    expect([fils(plus, 0).sort(), noms(plus, 0)[0]]).toEqual([['filtre1.coupure', 'filtre1.reso'], 'Brillance']);
    // Là où elle se repose, le nouveau fil ne pousse rien non plus.
    const repos = valeurDe(plus, { tranche: 0, rang: 0, id: 'macro.valeur' });
    const decalages = poses(son(plus, 0))
      .filter((f) => f.source === 'macro1')
      .map((f) => f.reglages['fil.decalage']);
    expect(decalages).toEqual([-repos, -repos]);
    expect(meneDeja(son(plus, 0), 0, 'filtre1.reso')).toBe(true);
    expect(assignerLaMacro(plus, 0, 0, 'filtre1.reso', { aLaPlace: false, nom: '' })).toBeNull();
  });

  it('va vers là où il y a de la place, et refuse ce qui ne se module pas', () => {
    const quantite = (cible: string): unknown => {
      const q = faire(p, assignerLaMacro(p, 0, 3, cible, { aLaPlace: true, nom: 'X' }) as Operation);
      return poses(son(q, 0)).find((f) => f.source === 'macro4')?.reglages['fil.quantite'];
    };
    expect(['ampli.volume', 'melange.sub', 'osc1.fin'].map(quantite)).toEqual([-50, 50, 2]);
    expect(assignerLaMacro(p, 0, 3, 'env_ampli.attaque', { aLaPlace: true, nom: 'X' })).toBeNull();
    expect(assignerLaMacro(p, 0, 3, 'chorus.melange@9', { aLaPlace: true, nom: 'X' })).toBeNull();
  });

  it('se vide, puis se remet comme d’office', () => {
    for (let rang = 0; rang < 8; rang++) {
      const vide = faire(p, viderLaMacro(p, 0, rang));
      expect([fils(vide, rang), noms(vide, 0)[rang]]).toEqual([[], '']);
      const remise = faire(vide, remettreLaMacro(vide, 0, rang) as Operation);
      expect([fils(remise, rang), noms(remise, 0)]).toEqual([fils(p, rang), noms(p, 0)]);
    }
  });

  it('se voit proposer ce qui s’entend, et rien qui ne se module pas', () => {
    for (const { tranche } of lesPistes(p)) {
      const l = ciblesUsuelles(p, tranche);
      expect(l.length).toBeGreaterThan(3);
      for (const c of l) expect(viseSurLaPiste(p, tranche, c, 'fil'), c).not.toBeNull();
    }
    expect(ciblesUsuelles(p, 0)).toContain('filtre1.coupure');
    expect(ciblesUsuelles(projetPlein(), 6)).toEqual([]);
  });
});
