// Un synthé en plugin à la place des voix d'une piste (S641) : ce que le morceau en garde, ce qu'il en dit au moteur, ce qui
// l'emporte ou le garde quand la piste change.
import { describe, expect, it } from 'vitest';

import { lireVecteur } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard, pisteAuHasard } from './essais/hasard';
import {
  appliquer,
  aUnKit,
  chargerSon,
  compiler,
  compilerOperation,
  ecrireProjet,
  effetDe,
  Historique,
  idDeLaPlace,
  lesPlugins,
  lireProjet,
  MIGRATIONS,
  poidsDesEtats,
  projetNeuf,
  SYNTHE,
  valeurDe,
  VERSION_DES_SYNTHES,
  type Effet,
  type FichierSon,
  type Operation,
  type Projet,
} from './index';

const ID = '54414B4F455353414953594E00000001';
const synthe = (etat = ''): Effet => ({
  sorte: 'plugin',
  reglages: {},
  plugin: { id: ID, nom: 'Essai Synth', editeur: 'TakoTakt', etat },
});
const BASSE = 1;
const poser = (effet: Effet | null, tranche = BASSE): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement: SYNTHE,
  effet,
});
const faire = (p: Projet, ...l: Operation[]): Projet => l.reduce((q, o) => appliquer(q, o).projet, p);
const versionDe = (p: Projet): number => (JSON.parse(ecrireProjet(p)) as { version: number }).version;
/** Le morceau entier, et tout le chemin depuis l'autre : le même moteur au bout. */
function memeChemin(avant: Projet, o: Operation): Projet {
  const { projet, inverse, messages } = compilerOperation(avant, o);
  for (const variante of ['fil gardé', 'fil remis à zéro'] as const) {
    const suivi = new FauxMoteur(variante).recevoir(compiler(avant)).recevoir(messages);
    expect(suivi.etat()).toEqual(new FauxMoteur(variante).recevoir(compiler(projet)).etat());
    suivi.recevoir(compilerOperation(projet, inverse).messages);
    expect(suivi.etat()).toEqual(new FauxMoteur(variante).recevoir(compiler(avant)).etat());
  }
  return projet;
}

describe('un synthé en plugin', () => {
  const neuf = projetNeuf('Kelp');

  it('prend la place des voix, avec son état et ses boutons ; un seul « défaire » les rend', () => {
    const h = new Historique(neuf);
    expect(h.faire(poser(synthe('QUJD')))).toEqual([
      { type: 'piste_synthe', tranche: BASSE, present: 1 },
      { type: 'plugin', tranche: BASSE, emplacement: 8, id: ID },
      { type: 'plugin_etat', tranche: BASSE, emplacement: 8, etat: Uint8Array.of(65, 66, 67) },
    ]);
    expect(lesPlugins(h.projet)).toEqual([{ tranche: BASSE, rang: 8, plugin: synthe('QUJD').plugin }]);
    expect([effetDe(h.projet, BASSE, SYNTHE)?.sorte, poidsDesEtats(h.projet)]).toEqual(['plugin', 4]);
    expect(h.annuler()).toEqual([{ type: 'piste_synthe', tranche: BASSE, present: 0 }]);
    expect(h.projet).toEqual(neuf);
  });

  it('s’écrit en version 7, et se relit ; sans lui, pas un octet ne change', () => {
    const p = faire(neuf, poser(synthe('QUJD')));
    expect([versionDe(neuf), versionDe(p), VERSION_DES_SYNTHES]).toEqual([2, 7, 7]);
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    expect(ecrireProjet(lireProjet(ecrireProjet(p)))).toBe(ecrireProjet(p));
    expect(ecrireProjet(faire(p, poser(null)))).toBe(ecrireProjet(neuf));
    // Le fichier de la version 7 (contrats/vecteurs/projets/) : une basse au synthé, un arpège qui l'a laissé en devenant un kit.
    const lu = lireProjet(lireVecteur('projets/v7_synthe.atelier'));
    expect([lesPlugins(lu).map((x) => x.rang), lu.pistes[BASSE]?.pas[4]?.verrous]).toEqual([[8], { 'plugin.bouton1@8': 0.25 }]); // prettier-ignore
    // De la 6 à la 7, rien à traduire.
    const six = { version: 6, x: 1 };
    expect(MIGRATIONS.get(6)?.(six)).toEqual(six);
  });

  it('ses boutons se règlent, se verrouillent, se mènent comme ceux d’un effet, à son rang', () => {
    let p = memeChemin(neuf, poser(synthe()));
    const id = idDeLaPlace(2);
    const adresse = { tranche: BASSE, rang: SYNTHE, id };
    p = memeChemin(p, { op: 'tenir_bouton', tranche: BASSE, emplacement: SYNTHE, place: 2, bouton: { bouton: 9, nom: 'Cut' }, valeur: 0.4 }); // prettier-ignore
    expect(valeurDe(p, adresse)).toBe(0.4);
    p = memeChemin(p, { op: 'regler', adresse, valeur: 0.6 });
    p = memeChemin(p, { op: 'verrouiller', tranche: BASSE, pas: 3, cible: `${id}@8`, valeur: 0.1 });
    p = memeChemin(p, { op: 'poser_fil', tranche: BASSE, rang: 0, fil: { source: 'lfo1', cible: `${id}@8`, reglages: {} } }); // prettier-ignore
    expect(lireProjet(ecrireProjet(p))).toEqual(p);
    // Son état relu, un bouton tourné chez lui : au morceau, sans rien redire au moteur.
    expect(compilerOperation(p, { op: 'garder_etat', tranche: BASSE, emplacement: SYNTHE, id: ID, etat: 'WFla' }).messages).toEqual([]); // prettier-ignore
    // Il s'en va avec ce qui le menait.
    p = memeChemin(p, poser(null));
    expect(p.pistes[BASSE]?.pas[3]?.verrous).toEqual({});
    expect(p.pistes[BASSE]?.son.fils[0]).toBeNull();
    // Rien d'autre qu'un bouton n'est à cette place.
    const encore = faire(neuf, poser(synthe()));
    for (const autre of ['plugin.melange', 'emplacement.actif', 'saturation.gain'] as const)
      expect(() => faire(encore, { op: 'regler', adresse: { ...adresse, id: autre }, valeur: 0 })).toThrow();
  });

  it('seul un plugin y va, et seulement sur une piste d’instrument', () => {
    expect(() => faire(neuf, poser({ sorte: 'saturation', reglages: {} }))).toThrow('only a plugin plays a track');
    for (const tranche of [4, 5, 6, 7]) expect(() => faire(neuf, poser(synthe(), tranche))).toThrow('no slot 8');
    const p = JSON.parse(ecrireProjet(faire(neuf, poser(synthe())))) as { pistes: Record<string, unknown>[] };
    const kit = { ...p, pistes: p.pistes.map((x) => (x['adresse'] === 4 ? { ...x, synthe: p.pistes[1]?.['synthe'] } : x)) }; // prettier-ignore
    expect(() => lireProjet(JSON.stringify(kit))).toThrow('a kit is not played by a synth');
    const effet = { ...p, pistes: p.pistes.map((x) => (x['adresse'] === 1 ? { ...x, synthe: { sorte: 'echo' } } : x)) };
    expect(() => lireProjet(JSON.stringify(effet))).toThrow('only a plugin plays a track');
  });

  it('un de nos sons le remplace ; la piste copiée le garde ; du côté de la DS, elle passe à l’Atelier', () => {
    const p = faire(neuf, poser(synthe('QUJD')));
    const son: FichierSon = {
      nom: 'Sub',
      son: { ...(neuf.pistes[BASSE]?.son ?? projetNeuf('').pistes[0]!.son) }, // eslint-disable-line @typescript-eslint/no-non-null-assertion
      effets: Array.from({ length: 8 }, () => null),
      tranche: {},
      futs: null,
    } as unknown as FichierSon;
    expect(effetDe(memeChemin(p, chargerSon(p, BASSE, 'x', son)), BASSE, SYNTHE)).toBeNull();
    const deux = memeChemin(p, { op: 'dupliquer_piste', tranche: BASSE });
    expect(lesPlugins(deux)).toHaveLength(2);
    const chezLaDs = faire(neuf, { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'piste.cote' }, valeur: 0 });
    const cote = { tranche: BASSE, rang: 0, id: 'piste.cote' } as const;
    const apres = memeChemin(chezLaDs, poser(synthe()));
    expect([valeurDe(chezLaDs, cote), valeurDe(apres, cote)]).toEqual([0, 1]);
  });

  it('devenue un kit, la piste le garde de côté, et le retrouve ; d’un instrument à l’autre il suit', () => {
    const id = idDeLaPlace(0);
    let p = faire(
      neuf,
      poser(synthe('QUJD')),
      { op: 'tenir_bouton', tranche: BASSE, emplacement: SYNTHE, place: 0, bouton: { bouton: 1, nom: 'A' }, valeur: 0.5 }, // prettier-ignore
      { op: 'verrouiller', tranche: BASSE, pas: 0, cible: `${id}@8`, valeur: 0.2 },
      { op: 'regler', adresse: { tranche: BASSE, rang: 0, id: 'pas.actif' }, valeur: 1 },
    );
    p = memeChemin(p, { op: 'changer_sorte', tranche: BASSE, sorte: 'arpege' });
    const ou = (q: Projet): number => q.pistes.findIndex((x) => x?.synthe !== undefined);
    expect(ou(p)).toBeGreaterThanOrEqual(0);
    const avant = p.pistes[ou(p)]?.synthe;
    const kit = memeChemin(p, { op: 'changer_sorte', tranche: ou(p), sorte: 'batterie' });
    expect(ou(kit)).toBe(-1);
    // Rien n'en joue, mais le fichier le porte, dans les deux types où elle l'avait : l'app d'avant le refuse au lieu de le perdre.
    expect([versionDe(kit), poidsDesEtats(kit)]).toEqual([7, 8]);
    expect(lireProjet(ecrireProjet(kit))).toEqual(kit);
    const tranche = kit.pistes.findIndex((x) => x?.gardes?.arpege !== undefined);
    const retour = memeChemin(kit, { op: 'changer_sorte', tranche, sorte: 'arpege' });
    expect(retour.pistes[ou(retour)]?.synthe).toEqual(avant);
    expect(retour.pistes[ou(retour)]?.pas[0]?.verrous).toEqual({ [`${id}@8`]: 0.2 });
  });

  it('mille opérations au hasard, dont lui : le moteur suit, tout s’annule, tout se relit', { timeout: 60_000 }, () => {
    const h = new Hasard(641);
    const hist = new Historique(projetNeuf('Hasard'));
    const depart = ecrireProjet(hist.projet);
    const suivis = (['fil gardé', 'fil remis à zéro'] as const).map((v) => new FauxMoteur(v).recevoir(compiler(hist.projet))); // prettier-ignore
    let [poses, joues] = [0, 0];
    for (let i = 0; i < 1000; i++) {
      const p = hist.projet;
      const libres = p.places.filter((t) => !aUnKit(p, t));
      const avec = libres.filter((t) => effetDe(p, t, SYNTHE) !== null);
      const pas = h.entier(64);
      let o: Operation;
      if (libres.length > 0 && h.chance(0.12))
        o = poser(h.chance(0.3) ? null : synthe(h.un(['', 'QUJD', 'WFla'])), h.un(libres)); // prettier-ignore
      else if (avec.length > 0 && h.chance(0.25)) {
        const [tranche, place] = [h.un(avec), h.entier(8)];
        const cible = `${idDeLaPlace(place)}@${SYNTHE}`;
        o = h.un<Operation>([
          { op: 'tenir_bouton', tranche, emplacement: SYNTHE, place, bouton: h.chance(0.3) ? null : { bouton: place + 10, nom: 'B' }, valeur: h.part() }, // prettier-ignore
          { op: 'regler', adresse: { tranche, rang: SYNTHE, id: idDeLaPlace(place) }, valeur: h.part() },
          { op: 'verrouiller', tranche, pas, cible, valeur: h.part() },
          { op: 'poser_fil', tranche, rang: h.entier(12), fil: { source: 'lfo2', cible, reglages: {} } },
        ]);
        joues++;
      } else o = h.chance(0.3) && p.places.length > 0 ? pisteAuHasard(h, p) : operationAuHasard(h, p);
      if (o.op === 'poser_effet' && o.emplacement === SYNTHE) poses++;
      const messages = hist.faire(o);
      for (const m of suivis) m.recevoir(messages);
      if (i % 25 !== 0) continue;
      const entier = compiler(hist.projet);
      expect(suivis[0]?.etat(), `${i}, ${o.op}`).toEqual(new FauxMoteur('fil gardé').recevoir(entier).etat());
      expect(suivis[1]?.etat(), `${i}, ${o.op}`).toEqual(new FauxMoteur('fil remis à zéro').recevoir(entier).etat());
      expect(lireProjet(ecrireProjet(hist.projet))).toEqual(hist.projet);
    }
    expect([poses > 80, joues > 100]).toEqual([true, true]);
    while (hist.aAnnuler !== null) for (const m of [hist.annuler()]) suivis[0]?.recevoir(m);
    expect(ecrireProjet(hist.projet)).toBe(depart);
    expect(suivis[0]?.etat()).toEqual(new FauxMoteur('fil gardé').recevoir(compiler(hist.projet)).etat());
  });
});
