// Les huit molettes posées d'office (macros.ts) : la règle, quand elle se pose, et ce qu'on change à une macro. Que chacune
// s'entende avec le vrai moteur : essais/app/compo-macros.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { reglage } from '../gen/registre';
import { importe, projetPlein } from './essais/exemples';
import { FauxMoteur } from './essais/faux_moteur';
import { Hasard, operationAuHasard } from './essais/hasard';
import {
  aLaConsole,
  appliquer,
  assignerLaMacro,
  aUnKit,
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
  laRegle,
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
import { HUIT_D_UN_INSTRUMENT, HUIT_D_UN_KIT } from './huit';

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
/** Ce qui rattrape le volume se mesure d'un côté et se prévoit de l'autre : il se compare à part. */
const sansRattrapage = (f: Fil): boolean => !(f.source.startsWith('macro') && f.cible === 'ampli.volume');
const deMacro = (f: Fil): boolean => f.source.startsWith('macro') || (f.reglages['fil.via'] ?? 0) !== 0;
/** Quand le volume ne suffit pas à garder le niveau, l'outil raccourcit la course d'une molette, tous ses fils ensemble,
 * d'un quart à la fois : les fils de la règle, chaque molette à la course qu'a le son d'usine. */
const aSaCourse = (regle: readonly Fil[], usine: readonly Fil[]): Fil[] => {
  const molette = (f: Fil): string => String(f.reglages['fil.via'] ?? f.source);
  const quantite = (f: Fil | undefined): number => (f?.reglages['fil.quantite'] ?? 0) as number;
  const courses = new Map<string, number>();
  return regle.map((f, i) => {
    if (!deMacro(f)) return f;
    const [ici, la] = [quantite(f), quantite(usine[i])];
    const course = courses.get(molette(f)) ?? Math.round(Math.log(Math.max(la / ici, 1e-3)) / Math.log(0.75));
    courses.set(molette(f), course);
    const juste = course >= 0 && course <= 8 && Math.abs(ici * 0.75 ** course - la) <= 0.01;
    return juste ? { ...f, reglages: { ...f.reglages, 'fil.quantite': la } } : f;
  });
};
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
  // 65 sons rejoués un à un : huit secondes seul, trop près du délai d'office sur une machine chargée.
  it('redonne aux sons de la DS les molettes que leur a posées la sonothèque, au fil près', { timeout: 60_000 }, () => {
    const ds = index.filter((s) => s.ds !== '' && s.pousseDe === '');
    expect(ds.length).toBe(65);
    for (const { id } of ds) {
      const usine = lire(id);
      // Ce que les molettes ont demandé au son : la vitesse d'un LFO, et un effet muet au repos.
      const nu = sansSesMacros({
        ...usine,
        son: { ...usine.son, reglages: Object.fromEntries(Object.entries(usine.son.reglages).filter(([cle]) => cle !== 'lfo2.vitesse')) },
        effets: usine.effets.map(() => null),
      }); // prettier-ignore
      const p = faire(avecRetours, chargerSon(avecRetours, 0, id, nu));
      const q = faire(p, poserLesMacros(p, 0) as Operation);
      const voulu = faire(avecRetours, chargerSon(avecRetours, 0, id, usine));
      expect(son(q, 0).macros, id).toEqual(son(voulu, 0).macros);
      const siens = poses(son(voulu, 0)).filter(sansRattrapage);
      expect(aSaCourse(poses(son(q, 0)).filter(sansRattrapage), siens), id).toEqual(siens);
      expect(son(q, 0).reglages, id).toEqual(son(voulu, 0).reglages);
      expect(q.pistes[0]?.effets, id).toEqual(voulu.pistes[0]?.effets);
    }
  });

  it('pose toujours les huit de sa sorte, dans l’ordre, chacune à son but, sur n’importe quel son', () => {
    const verifier = (p: Projet, tranche: number, quoi: string): void => {
      const l = laRegle(p, tranche);
      expect(l.map((m) => m.nom), quoi).toEqual(aUnKit(p, tranche) ? HUIT_D_UN_KIT : HUIT_D_UN_INSTRUMENT); // prettier-ignore
      expect(new Set(l.map((m) => JSON.stringify(m.fils.map((f) => [f.source, f.cible])))).size, quoi).toBe(8);
      expect(l.every((m) => m.fils.length > 0), quoi).toBe(true); // prettier-ignore
      // Les effets qu'elle demande posés, chaque fil vise un réglage qui se mène.
      const q = faire(p, ...l.flatMap((m) => m.effets).map((e) => ({ op: 'poser_effet', tranche, ...e }) as const));
      for (const f of l.flatMap((m) => m.fils)) expect(viseSurLaPiste(q, tranche, f.cible, 'fil'), `${quoi} ${f.cible}`).not.toBeNull(); // prettier-ignore
      // Le même son, les mêmes macros.
      expect(laRegle(p, tranche)).toEqual(l);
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

  it('la première mène ce qui ouvre le filtre : sa coupure, la voyelle d’un Formant, la bouche d’un AOU', () => {
    const [FORMANT, AOU] = ['Formant', 'AOU'].map((nom) => reglage('filtre1.type').choix.indexOf(nom));
    for (const [type, vers] of [
      [0, 'coupure'],
      [FORMANT, 'voyelle'],
      [AOU, 'bouche'],
    ] as const) {
      // prettier-ignore
      const p = faire(projetNeuf(''), { op: 'regler', adresse: { tranche: 0, rang: 0, id: 'filtre1.type' }, valeur: type ?? 0 }); // prettier-ignore
      const premiere = laRegle(p, 0)[0];
      expect([premiere?.nom, premiere?.fils.map((f) => f.cible)]).toEqual(['Cutoff', [`filtre1.${vers}`]]);
      expect(ciblesUsuelles(p, 0)[0]).toBe(`filtre1.${vers}`);
    }
  });

  it('allume l’organe qui manque, muet au repos : un filtre, un effet ; un envoi, jamais une Réverbe de plus', () => {
    const regler = (id: 'filtre1.actif' | 'osc1.onde', valeur: number): Operation => ({ op: 'regler', adresse: { tranche: 0, rang: 0, id }, valeur }); // prettier-ignore
    const nu = projetNeuf('');
    const sansFiltre = faire(nu, regler('filtre1.actif', 0));
    const q = faire(sansFiltre, poserLesMacros(sansFiltre, 0) as Operation);
    expect(son(q, 0).reglages['filtre1.melange']).toBe(0);
    const de = (nom: string): string[] => laRegle(sansFiltre, 0).find((m) => m.nom === nom)?.fils.map((f) => f.cible) ?? []; // prettier-ignore
    expect(de('Cutoff')).toEqual(['filtre1.melange', 'filtre1.coupure']);
    // Une scie en mono : une Largeur de plus, à 0 %.
    expect(de('Width')).toEqual(['largeur.melange@1']);
    expect(q.pistes[0]?.effets.filter((e) => e !== null).map((e) => [e.sorte, e.reglages[`${e.sorte}.melange`]])).toEqual([['saturation', 0], ['largeur', 0]]); // prettier-ignore
    // Un retour vide garde l'envoi ; ceux qui ont leur effet le prennent.
    expect(de('Space')).toEqual(['tranche.envoi_reverbe']);
    expect(laRegle(avecRetours, 0)[7]?.fils.map((f) => f.cible)).toEqual(['tranche.envoi_reverbe', 'tranche.envoi_echo']); // prettier-ignore
    // Rien que du bruit : la molette part à fond, et une note prend sa place.
    const souffle = laRegle(faire(nu, regler('osc1.onde', 4)), 0)[3];
    expect([souffle?.repos, souffle?.fils.map((f) => f.cible)]).toEqual([100, ['melange.osc1', 'melange.osc3']]);
  });

  it('donne à un kit de la DS tel quel ses huit molettes, en trois effets muets au repos', () => {
    const p = faire(importe(), ...RETOURS);
    expect(p.pistes[BATTERIE]?.effets.filter((e) => e !== null)).toEqual([]);
    const q = faire(p, poserLesMacros(p, BATTERIE) as Operation);
    expect(noms(q, BATTERIE)).toEqual(HUIT_D_UN_KIT);
    const effets = (q.pistes[BATTERIE]?.effets ?? []).filter((e) => e !== null);
    expect(effets.map((e) => e.sorte)).toEqual(['egaliseur', 'bits', 'porte']);
    for (const e of effets) expect(e.reglages[`${e.sorte}.melange`], e.sorte).toBe(0);
    // En retirer un éteint ses molettes, et elles seules ; remettre l'une d'elles le repose, au bout de la chaîne.
    const menes = (x: Projet): number[] =>
      noms(x, BATTERIE).map((_, k) => poses(son(x, BATTERIE)).filter((f) => f.source === `macro${k + 1}`).length);
    const muettes = (x: Projet): string[] => noms(x, BATTERIE).filter((_, k) => menes(x)[k] === 0);
    for (const [emplacement, siennes] of [['Tune', 'Tone', 'Snap'], ['Drive', 'Noise'], ['Decay']].entries()) {
      const sans = faire(q, { op: 'poser_effet', tranche: BATTERIE, emplacement, effet: null });
      expect(muettes(sans)).toEqual(siennes);
      const rang = noms(q, BATTERIE).indexOf(siennes[0] as string);
      const remise = faire(sans, remettreLaMacro(sans, BATTERIE, rang) as Operation);
      const sortes = (remise.pistes[BATTERIE]?.effets ?? []).flatMap((e) => (e === null ? [] : [e.sorte]));
      expect(sortes.sort()).toEqual(['bits', 'egaliseur', 'porte']);
      expect(muettes(remise)).toEqual(siennes.slice(1));
    }
  });

  it('un effet de la règle qu’on retire emporte ses fils ; remettre la macro le repose, une fois', () => {
    const p = faire(avecRetours, poserLesMacros(avecRetours, 0) as Operation);
    const largeurs = (x: Projet): number => x.pistes[0]?.effets.filter((e) => e?.sorte === 'largeur').length ?? 0;
    const menes = (x: Projet): string[] => poses(son(x, 0)).filter((f) => f.source === 'macro7').map((f) => f.cible); // prettier-ignore
    expect([largeurs(p), menes(p)]).toEqual([1, ['largeur.melange']]);
    // Déjà là : elle le reprend, sans en poser un second.
    expect(faire(p, remettreLaMacro(p, 0, 6) as Operation).pistes[0]?.effets).toEqual(p.pistes[0]?.effets);
    const sans = faire(p, { op: 'poser_effet', tranche: 0, emplacement: 0, effet: null });
    expect([largeurs(sans), menes(sans)]).toEqual([0, []]);
    const remise = faire(sans, remettreLaMacro(sans, 0, 6) as Operation);
    expect([largeurs(remise), menes(remise)]).toEqual([1, ['largeur.melange']]);
  });

  it('ne prend jamais plus de trois emplacements, deux au plus aux sons de la DS', () => {
    const deplus = (p: Projet, t: number): number => new Set(laRegle(p, t).flatMap((m) => m.effets).filter((e) => p.pistes[t]?.effets[e.emplacement] === null).map((e) => e.emplacement)).size; // prettier-ignore
    for (const { id, famille, ds, pousseDe } of index) {
      const t = famille === 'kits' ? BATTERIE : 0;
      const p = faire(avecRetours, chargerSon(avecRetours, t, id, lire(id)));
      const nu = faire(p, { op: 'poser_son', tranche: t, son: { ...son(p, t), fils: son(p, t).fils.map((f) => (f !== null && deMacro(f) ? null : f)) } }); // prettier-ignore
      expect(deplus(nu, t), id).toBeLessThanOrEqual(ds !== '' && pousseDe === '' ? 2 : 3);
    }
  });

  it('tournées ensemble, les huit ne font jamais taire un son : il lui reste un quart de son volume', () => {
    /** Ce que cette molette retire du volume, au pire de ses deux bouts. */
    const retire = (l: readonly Fil[], volume: number): number =>
      Math.max(
        ...[0, 100].map((bout) =>
          l.reduce((t, { reglages: r }) => {
            const [q, d] = [r['fil.quantite'] ?? 0, r['fil.decalage'] ?? 0] as [number, number];
            const [bas, haut] = [r['fil.minimum'] ?? 0, r['fil.maximum'] ?? 100] as [number, number];
            const apport = (q * (bout + d)) / 100;
            return t - (apport > 0 ? Math.min(apport, Math.max(0, haut - volume)) : Math.max(apport, Math.min(0, bas - volume)));
          }, 0),
        ),
      ); // prettier-ignore
    for (const { id, famille } of index.filter((x) => x.famille !== 'kits')) {
      const usine = lire(id);
      const p = faire(avecRetours, chargerSon(avecRetours, 0, id, usine));
      // Telles que le son d'usine les a ; et, pour une part d'entre eux, telles que l'app les poserait.
      const cas = [p];
      if (famille === 'solos') {
        const nu = faire(avecRetours, chargerSon(avecRetours, 0, id, sansSesMacros(usine)));
        cas.push(faire(nu, poserLesMacros(nu, 0) as Operation));
      }
      for (const q of cas) {
        const volume = valeurDe(q, { tranche: 0, rang: 0, id: 'ampli.volume' });
        const siens = poses(son(q, 0)).filter((f) => f.cible === 'ampli.volume' && f.source.startsWith('macro'));
        const tout = [1, 2, 3, 4, 5, 6, 7, 8].reduce((t, k) => t + Math.max(0, retire(siens.filter((f) => f.source === `macro${k}`), volume)), 0); // prettier-ignore
        expect(tout / volume, id).toBeLessThanOrEqual(0.751);
      }
    }
  });

  it('laisse le son tel qu’il est au repos : chaque fil y vaut zéro', () => {
    for (const p of [avecLesMacrosDOffice(avecRetours), avecLesMacrosDOffice(importe())])
      for (const { tranche, piste } of lesPistes(p))
        for (const f of poses(piste.son).filter(deMacro)) {
          const rang = Number(/^macro(\d)$/.exec(f.source)?.[1] ?? f.reglages['fil.via']) - 1;
          const repos = valeurDe(p, { tranche, rang, id: 'macro.valeur' });
          // En source, le décalage le ramène à zéro ; en « via », la macro le multiplie.
          const decalage = f.source.startsWith('macro') ? ((f.reglages['fil.decalage'] ?? 0) as number) : 0;
          // Autour de son milieu, une macro à 50 vaut zéro sans décalage.
          expect(f.source.startsWith('macro') && f.reglages['fil.sens'] === 1 ? repos - 50 : repos + decalage, f.cible).toBe(0); // prettier-ignore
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
    expect(noms(h.projet, 9)).toEqual([...HUIT_D_UN_INSTRUMENT]);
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
    expect([fils(plus, 0).sort(), noms(plus, 0)[0]]).toEqual([['filtre1.coupure', 'filtre1.reso'], 'Cutoff']);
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
