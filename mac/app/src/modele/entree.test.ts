// Un bras dont le son vient de l'entrée : ce que dit le morceau, ce qu'il garde, et ce que les autres en entendent.
import { describe, expect, it } from 'vitest';

import { laDemoReprise } from '../../essais/app/parcours';
import {
  appliquer,
  avecLesMacros,
  brasDuDehors,
  filsDeMacro,
  jouerUneMachine,
  joueUneMachine,
  brancherLEntree,
  unBrasBranche,
  brasDeLEntree,
  compiler,
  debrancherLEntree,
  ecrireProjet,
  Historique,
  joueLEntree,
  joueSonImpression,
  lireProjet,
  pourquoiPasImprimer,
  valeurDe,
  versDs,
  choixDOffice,
  type Operation,
  type Projet,
} from '.';

const [BASSE, BATTERIE] = [1, 4] as const;
const faire = (p: Projet, ...l: readonly Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const regle = (id: string, valeur: number, tranche: number = BASSE): Operation =>
  ({ op: 'regler', adresse: { tranche, rang: 0, id }, valeur }) as Operation;
const vaut = (p: Projet, id: string, tranche: number = BASSE): number =>
  valeurDe(p, { tranche, rang: 0, id } as Parameters<typeof valeurDe>[1]);

describe('un bras branché à l’entrée', () => {
  const avant = faire(
    laDemoReprise(),
    regle('filtre1.coupure', 300),
    regle('filtre1.reso', 40),
    { op: 'poser_effet', tranche: BASSE, emplacement: 1, effet: { sorte: 'echo', reglages: {} } },
    { op: 'poser_fil', tranche: BASSE, rang: 7, fil: { source: 'lfo1', cible: 'filtre1.coupure', reglages: {} } },
    { op: 'poser_fil', tranche: BASSE, rang: 8, fil: { source: 'lfo1', cible: 'echo.melange@1', reglages: {} } },
  );
  const apres = faire(avant, brancherLEntree(avant, BASSE));

  it('reçoit la machine telle qu’elle est : ses filtres s’ouvrent ; ses effets, ses pas et son type restent', () => {
    expect([joueLEntree(avant, BASSE), joueLEntree(apres, BASSE)]).toEqual([false, true]);
    expect(brasDeLEntree(apres)).toEqual([BASSE]);
    expect([vaut(apres, 'filtre1.coupure'), vaut(apres, 'filtre1.reso')]).toEqual([20000, 0]);
    const [a, b] = [avant.pistes[BASSE], apres.pistes[BASSE]];
    expect(b?.effets).toEqual(a?.effets);
    expect([b?.pas, b?.motif, b?.tranche]).toEqual([a?.pas, a?.motif, a?.tranche]);
    // Le LFO qui menait le filtre s'en va, celui de l'écho reste ; une molette y a encore la main, au repos.
    const fils = (x: typeof a): string[] =>
      (x?.son.fils ?? []).flatMap((f) => (f === null ? [] : [`${f.source} ${f.cible}`]));
    const surLesFiltres = (f: string): boolean => / (filtre|ampli\.(volume|pano))/.test(f);
    expect(fils(b).filter((f) => surLesFiltres(f) && !f.startsWith('macro'))).toEqual([]);
    expect(fils(b)).toContain('lfo1 echo.melange@1');
    expect(fils(b).filter((f) => !surLesFiltres(f))).toEqual(fils(a).filter((f) => !surLesFiltres(f)));
  });
  it('un « défaire » rend tout ; le débrancher rend ses voix', () => {
    const h = new Historique(avant);
    h.faire(brancherLEntree(avant, BASSE));
    h.annuler();
    expect(h.projet).toEqual(avant);
    expect(joueLEntree(faire(apres, debrancherLEntree(BASSE)), BASSE)).toBe(false);
  });
  it('s’écrit et se relit, sans changer la version ; un morceau qui n’en a pas n’en dit rien', () => {
    const version = (p: Projet): unknown => (JSON.parse(ecrireProjet(p)) as { version: unknown }).version;
    expect(version(apres)).toBe(version(avant));
    expect(lireProjet(ecrireProjet(apres))).toEqual(apres);
    expect(ecrireProjet(avant)).not.toContain('entree');
    expect(compiler(avant).some((m) => JSON.stringify(m).includes('piste.entree'))).toBe(false);
  });
  it('un kit le garde sans la jouer', () => {
    const kit = faire(apres, { op: 'changer_sorte', tranche: BASSE, sorte: 'batterie' });
    expect(brasDeLEntree(kit)).toEqual([]);
    expect(brasDeLEntree(faire(avant, regle('piste.entree', 1, BATTERIE)))).toEqual([]);
  });
  it('un bras de plus arrive branché, sans son à lui ; les huit prises, il n’arrive pas', () => {
    const o = unBrasBranche(avant, 'Input');
    if (o === null) throw new Error('pas de place');
    let p = faire(avant, o);
    const neuf = brasDeLEntree(p)[0] ?? -1;
    expect(p.places.at(-1)).toBe(neuf);
    expect(p.pistes[neuf]).toMatchObject({ nom: 'Input', son: { reglages: {} } });
    expect(p.pistes[neuf]?.effets.every((e) => e === null)).toBe(true);
    for (let x = unBrasBranche(p, 'I'); x !== null; x = unBrasBranche(p, 'I')) p = faire(p, x);
    expect(p.places).toHaveLength(8);
  });

  it('ne joue plus ses boucles imprimées : elles passeraient par-dessus la machine', () => {
    const boucle = { variation: 0, impulsions: 384, trames: 1000, tete: 0, gain: 1, octets: 'AAAA' };
    const imprime = (p: Projet) => faire(p, { op: 'imprimer', tranche: BASSE, imprime: { cle: 'x', ecrit: 'x', boucles: [boucle] } }); // prettier-ignore
    const ecoute = { manque: () => false, imprimes: [BASSE] };
    expect([joueSonImpression(imprime(avant), BASSE, ecoute), joueSonImpression(imprime(apres), BASSE, ecoute)]).toEqual([true, false]); // prettier-ignore
  });

  it('ne s’imprime pas, et la DS ne le reçoit pas d’office', () => {
    expect([pourquoiPasImprimer(avant, BASSE), pourquoiPasImprimer(apres, BASSE)]).toEqual([null, 'entree']);
    const ligne = (p: Projet) => versDs(p, choixDOffice(p)).bras.find((l) => l.tranche === BASSE);
    expect(ligne(avant)?.place).toBe(1);
    expect(ligne(apres)).toEqual({ tranche: BASSE, place: null, sort: 'laisse', pertes: ['entree'] });
    // On peut l'y envoyer quand même : ses notes, avec ce qu'il perd.
    const choix = choixDOffice(avant);
    expect(versDs(apres, choix).bras.find((l) => l.tranche === BASSE)?.pertes).toContain('entree');
    expect(ligne(faire(apres, debrancherLEntree(BASSE)))?.place).toBe(1);
  });
});

describe('un bras qui joue une machine et l’entend', () => {
  const p = laDemoReprise();
  const deux = faire(p, jouerUneMachine(BASSE, true), brancherLEntree(faire(p, jouerUneMachine(BASSE, true)), BASSE));

  it('garde les deux ; le rendu n’en entend aucun, et ne le compte qu’une fois', () => {
    expect([joueUneMachine(deux, BASSE), joueLEntree(deux, BASSE)]).toEqual([true, true]);
    expect(brasDuDehors(deux)).toEqual([BASSE]);
    expect(brasDuDehors(faire(p, jouerUneMachine(BATTERIE, true), brancherLEntree(p, BASSE)))).toEqual([
      BASSE,
      BATTERIE,
    ]);
  });
  it('ses molettes mènent encore ses filtres, et ne changent rien au repos', () => {
    const son = deux.pistes[BASSE]?.son;
    const cibles = (rang: number): string[] =>
      son === undefined ? [] : filsDeMacro(son, rang).flatMap((i) => son.fils[i]?.cible ?? []);
    expect(cibles(0)).toContain('filtre1.coupure');
    expect(cibles(1)).toContain('filtre1.reso');
    expect([vaut(deux, 'filtre1.coupure'), vaut(deux, 'filtre1.reso')]).toEqual([20000, 0]);
    const neuf = avecLesMacros(p, unBrasBranche(p, 'Input') as Operation);
    const q = faire(p, neuf);
    const sien = q.pistes[brasDeLEntree(q)[0] ?? -1]?.son;
    expect(sien !== undefined && filsDeMacro(sien, 0).length > 0).toBe(true);
  });
});
