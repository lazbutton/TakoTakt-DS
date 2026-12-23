// Varier : semé, dans ses bornes, à son niveau.
import { describe, expect, it } from 'vitest';

import { reglageNomme } from '../gen/registre';
import { Hasard } from './essais/hasard';
import {
  A_MESURER,
  charley,
  DE_LA_DS,
  ecouter,
  ECOUTER,
  ecrit,
  ECRITS,
  fautesDuSon,
  fil,
  GRAINE,
  INSTRUMENTS,
  juger,
  macro,
  mesurer,
  nappe,
  PATIENCE,
  regle,
  riche,
  sonDUsine,
  valeur,
} from './essais/sons';
import {
  BORNES_DU_SON,
  ecrireFichierSon,
  intensitePrevue,
  LEGER_DESACCORD,
  monterDe,
  NB_VARIATIONS,
  projetNeuf,
  sonDeLaPiste,
  varier,
  variationBrute,
  type FichierSon,
  type Json,
} from './index';

const kit: FichierSon = sonDeLaPiste(projetNeuf('Kit'), 4, {
  nom: 'Kit',
  famille: 'kits',
  caracteres: [],
  description: '',
  auteur: '',
  note: 60,
  ds: '',
  pousseDe: '',
});

/** Mille variations brutes : tous les sons, toutes les ampleurs. */
function* mille(ampleur?: number): Generator<{ s: FichierSon; v: FichierSon; nom: string }> {
  for (let k = 0; k < 1000; k++) {
    const fiche = INSTRUMENTS[k % INSTRUMENTS.length];
    if (fiche === undefined) return;
    const s = sonDUsine(fiche.id);
    yield { s, v: variationBrute(s, k, k % 8, ampleur ?? (1 + (k % 4)) / 4), nom: `${fiche.id}, graine ${k}` };
  }
}

describe('le hasard de Varier', () => {
  it('une même graine redonne les mêmes huit, à l’octet près', () => {
    const [a, b] = [varier(riche, 7), varier(riche, 7)].map((l) => l.map(ecrireFichierSon));
    expect(a).toHaveLength(NB_VARIATIONS);
    expect(b).toEqual(a);
    // Huit sons différents, et aucun n'est celui dont on part.
    expect(new Set([...(a ?? []), ecrireFichierSon({ ...riche, ds: '', pousseDe: '' })]).size).toBe(9);
    expect(varier(riche, 8).map(ecrireFichierSon)).not.toEqual(a);
  });

  it('à ampleur nulle, rien ne bouge ; le son ne dit plus d’où il vient', () => {
    for (const v of varier(riche, 3, { ampleur: 0 })) {
      expect(ecrireFichierSon(v)).toBe(ecrireFichierSon({ ...riche, ds: '', pousseDe: '' }));
    }
  });

  it('un temps sous le plancher de sa jauge ne revient pas à zéro', () => {
    const s = regle({ 'env_ampli.relache': 0.4, 'lfo1.montee': 0.3 }, { fils: [fil('lfo1', 'filtre1.reso', 20)] });
    for (const v of varier(s, 3, { ampleur: 0 })) {
      expect(v.son.reglages['env_ampli.relache']).toBe(0.4);
      expect(v.son.reglages['lfo1.montee']).toBe(0.3);
    }
  });

  it('une autre ampleur va plus loin dans la même direction', () => {
    const coupure = (ampleur: number, rang: number): number =>
      Math.log(
        valeur(variationBrute(riche, 5, rang, ampleur).son.reglages, 'filtre1.coupure') /
          valeur(riche.son.reglages, 'filtre1.coupure'),
      );
    for (let rang = 0; rang < 8; rang++) expect(coupure(0.4, rang)).toBeCloseTo(2 * coupure(0.2, rang), 4);
  });

  it('un réglage de plus dans le son ne change pas le tirage des autres', () => {
    const avec = { ...riche, son: { ...riche.son, reglages: { ...riche.son.reglages, 'filtre1.saturation': 20 } } };
    const reglages = (de: FichierSon): unknown => {
      const v = variationBrute(de, 5, 2, 0.5).son.reglages;
      return Object.entries(v).filter(([id]) => id !== 'filtre1.saturation');
    };
    expect(reglages(avec)).toEqual(reglages(riche));
  });
});

describe('ce que Varier laisse', () => {
  it('la hauteur : l’accord, l’octave, le mode ; le fin, à un léger désaccord près', () => {
    for (const { s, v, nom } of mille(1)) {
      const [a, b] = [s.son.reglages, v.son.reglages];
      for (const id of ['osc1.demi_tons', 'osc2.demi_tons', 'osc3.demi_tons', 'osc1.fin', 'melange.mode'] as const) {
        expect(valeur(b, id), `${nom} : ${id}`).toBe(valeur(a, id));
      }
      for (const id of ['melange.sub_octave', 'melange.glisse', 'melange.jeu', 'ampli.molette'] as const) {
        expect(valeur(b, id), `${nom} : ${id}`).toBe(valeur(a, id));
      }
      for (const id of ['osc2.fin', 'osc3.fin'] as const) {
        expect(Math.abs(valeur(b, id) - valeur(a, id)), `${nom} : ${id}`).toBeLessThanOrEqual(LEGER_DESACCORD + 1e-4);
      }
      // Du bruit reste du bruit, une onde reste une onde.
      for (const id of ['osc1.onde', 'osc2.onde', 'osc3.onde'] as const) {
        expect(valeur(b, id) === 4, `${nom} : ${id}`).toBe(valeur(a, id) === 4);
      }
      s.son.fils.forEach((f, i) => {
        if (f !== null && /^osc\d\.fin$/.test(f.cible) && !f.source.startsWith('lfo')) {
          expect(v.son.fils[i], nom).toEqual(f);
        }
      });
    }
  });

  it('le niveau : aucun hasard ne touche au volume ni à une sortie', () => {
    for (const { s, v, nom } of mille(1)) {
      expect(v.son.reglages['ampli.volume'], nom).toBe(s.son.reglages['ampli.volume']);
      v.effets.forEach((e, i) => {
        const sortie = `${e?.sorte ?? ''}.sortie`;
        expect(e?.reglages[sortie], nom).toBe(s.effets[i]?.reglages[sortie]);
      });
    }
  });

  it('ce qu’on lui demande de garder', () => {
    const de = (v: FichierSon, debut: RegExp): unknown =>
      Object.entries(v.son.reglages).filter(([id]) => debut.test(id));
    for (const v of varier(riche, 2, { ampleur: 1, garde: 'enveloppes' })) {
      expect(de(v, /^env_/)).toEqual(de(riche, /^env_/));
    }
    for (const v of varier(riche, 2, { ampleur: 1, garde: 'filtres' })) {
      expect(de(v, /^filtre/)).toEqual(de(riche, /^filtre/));
    }
    const sansSortie = (s: FichierSon): unknown =>
      s.effets.map((e) => e && { ...e, reglages: { ...e.reglages, 'largeur.sortie': 0 } });
    for (const v of varier(riche, 2, { ampleur: 1, garde: 'effets' })) {
      expect(sansSortie(v)).toEqual(sansSortie(riche));
      expect(v.tranche).toEqual(riche.tranche);
    }
  });
});

describe('les bornes de Varier', () => {
  it('une macro qui compense son niveau varie ; une qui ne fait que du volume, ou qui déplace la note, non', () => {
    const s = regle(
      {},
      {
        fils: [
          fil('macro1', 'filtre1.reso', 40),
          fil('macro1', 'ampli.volume', -10),
          fil('macro2', 'ampli.volume', 30),
          fil('macro3', 'osc1.fin', 5),
        ],
        macros: [macro('Mordant', 50), macro('Volume', 50), macro('Hauteur', 50)],
      },
    );
    const bougees = [0, 1, 2].map((m) =>
      Array.from(
        { length: 8 },
        (_, rang) => variationBrute(s, 1, rang, 1).son.macros[m]?.reglages['macro.valeur'],
      ).some((x) => x !== 50),
    );
    expect(bougees).toEqual([true, false, false]);
  });

  it('mille variations sont des sons valides', () => {
    for (const { v, nom } of mille()) expect(fautesDuSon(v), nom).toEqual([]);
    for (let k = 0; k < 40; k++) expect(fautesDuSon(variationBrute(kit, k, k % 8, 1))).toEqual([]);
  });

  it('un réglage ne sort pas des siennes ; un son qui y est déjà peut y rester', () => {
    for (const { s, v, nom } of mille(1)) {
      for (const [id, x] of Object.entries(v.son.reglages)) {
        const r = reglageNomme(id);
        const regle = BORNES_DU_SON[id] ?? BORNES_DU_SON[`${r?.module}.${r?.court}`];
        if (r === undefined || regle?.ecart === undefined) continue;
        const avant = valeur(s.son.reglages, r.id);
        expect(x, `${nom} : ${id}`).toBeGreaterThanOrEqual(Math.min(avant, regle.bas ?? r.min) - 1e-6);
        expect(x, `${nom} : ${id}`).toBeLessThanOrEqual(Math.max(avant, regle.haut ?? r.max) * (1 + 1e-6));
      }
    }
  });

  it('un son percuté le reste, et personne ne disparaît du mélange', () => {
    for (const { s, v, nom } of mille(1)) {
      const [a, b] = [s.son.reglages, v.son.reglages];
      if (valeur(a, 'env_ampli.attaque') < 20) expect(valeur(b, 'env_ampli.attaque'), nom).toBeLessThanOrEqual(30);
      if (valeur(a, 'env_ampli.maintien') < 10) {
        expect(valeur(b, 'env_ampli.maintien'), nom).toBe(valeur(a, 'env_ampli.maintien'));
      }
      for (const id of ['melange.osc1', 'melange.osc2', 'melange.osc3', 'filtre2.melange'] as const) {
        expect(valeur(b, id), `${nom} : ${id}`).toBeGreaterThanOrEqual(0.4 * valeur(a, id) - 1e-6);
      }
    }
  });

  it('un choix ne change que rarement', () => {
    let [changes, sons] = [0, 0];
    for (const { s, v } of mille(0.25)) {
      sons++;
      for (const id of new Set([...Object.keys(s.son.reglages), ...Object.keys(v.son.reglages)])) {
        const r = reglageNomme(id);
        if (r?.genre === 'choix' && valeur(s.son.reglages, r.id) !== valeur(v.son.reglages, r.id)) changes++;
      }
    }
    // Un son sur deux ou trois en a un de changé, à l'ampleur de départ.
    expect(changes / sons).toBeGreaterThan(0.1);
    expect(changes / sons).toBeLessThan(0.6);
  });
});

describe('le niveau de Varier', () => {
  it('la prévision suit ce que le moteur a mesuré des sons de la DS', () => {
    const ecarts = DE_LA_DS.map((s) => (intensitePrevue(sonDUsine(s.id)) ?? 0) - s.mesures.intensite);
    const moyenne = ecarts.reduce((a, b) => a + b, 0) / ecarts.length;
    expect(Math.abs(moyenne)).toBeLessThan(0.5);
    expect(Math.sqrt(ecarts.reduce((a, b) => a + (b - moyenne) ** 2, 0) / ecarts.length)).toBeLessThan(1);
  });

  it('monter un son : à la sortie de sa Largeur, sinon au volume de son ampli, un kit par ses fûts', () => {
    const sortie = (s: FichierSon): number =>
      Number(s.effets.find((e) => e?.sorte === 'largeur')?.reglages['largeur.sortie']);
    const volume = (s: FichierSon): number => valeur(s.son.reglages, 'ampli.volume');
    const large = monterDe(riche, 2);
    expect(large.manque).toBe(0);
    expect(sortie(large.son)).toBeCloseTo(sortie(riche) + 2, 6);
    expect(large.son.son).toBe(riche.son);
    expect(volume(monterDe(nappe, 6).son)).toBeCloseTo(volume(nappe) * 10 ** 0.3, 4);
    // Au bout de la course, il dit ce qui manque.
    const marge = 20 * Math.log10(100 / volume(nappe));
    expect(monterDe(nappe, marge + 5).manque).toBeCloseTo(5, 4);
    // Une Largeur qui ne prend que la moitié du son donne le reste.
    const effets = [{ sorte: 'largeur', reglages: { 'largeur.melange': 50 } }];
    const partielle = monterDe({ ...nappe, effets }, marge + 6);
    expect(partielle.manque).toBe(0);
    expect(volume(partielle.son)).toBe(100);
    expect(20 * Math.log10(0.5 + 0.5 * 10 ** (sortie(partielle.son) / 20))).toBeCloseTo(6, 4);
  });

  it('ce qui mène le volume monte avec lui, ses bornes comprises', () => {
    const s = regle(
      { 'ampli.volume': 20 },
      { fils: [fil('macro1', 'ampli.volume', -10, { 'fil.maximum': 20 }), fil('macro1', 'filtre1.reso', 40)] },
    );
    const [volume, reso] = monterDe(s, 20 * Math.log10(2)).son.son.fils;
    expect(volume?.reglages['fil.quantite']).toBeCloseTo(-20, 5);
    expect(volume?.reglages['fil.maximum']).toBeCloseTo(40, 5);
    expect(reso).toEqual(s.son.fils[1]);
  });

  it('un kit monte par ses fûts, tous d’autant, et s’arrête quand le plus haut est à fond', () => {
    const volumes = (s: FichierSon): (Json | undefined)[] =>
      (s.futs ?? []).slice(0, 3).map((f) => f['fut_couleur.volume'] ?? f['fut.ds_volume']);
    // Le dernier se rejoue tel quel : son volume est celui de la console.
    const s = ecrit({
      famille: 'kits',
      futs: [
        { reglages: { 'fut.modele': 4, 'fut_couleur.volume': 80 } },
        { reglages: { 'fut.modele': 5, 'fut_couleur.volume': 40 } },
        { reglages: { 'fut.modele': 1, 'fut.ds_volume': 60 } },
        ...Array.from({ length: 5 }, () => ({ reglages: { 'fut.modele': 4, 'fut_couleur.volume': 10 } })),
      ],
    });
    const bas = monterDe(s, -40 * Math.log10(2));
    expect(bas.manque).toBe(0);
    expect(volumes(bas.son)).toEqual([40, 20, 30]);
    const haut = monterDe(s, 40 * Math.log10(1.25) + 3);
    expect(haut.manque).toBeCloseTo(3, 5);
    expect(volumes(haut.son)).toEqual([undefined, 50, 75]);
  });

  it('un son hors de sa place y revient par sa mesure', { timeout: PATIENCE }, () => {
    // Le recours quand la prévision se trompe : l'un par son ampli, l'autre par sa Largeur.
    const bas = [charley, riche].map((s) => monterDe(s, -8).son);
    const revenus = mesurer(bas).map(({ lufs }, i) => monterDe(bas[i] ?? riche, -23 - lufs).son);
    for (const { lufs } of mesurer(revenus)) expect(Math.abs(lufs + 23)).toBeLessThan(0.3);
  });

  it('mesurées par le moteur, les variations restent à ±3 LU de leur son', { timeout: PATIENCE }, () => {
    const lufs = mesurer(ECRITS);
    const tires = ECRITS.flatMap((s, i) =>
      [0.25, 0.5].map((ampleur) => {
        const rang = (3 * i + 4 * ampleur) % 8;
        const v = varier(s, 31 + i, { ampleur })[rang];
        if (v === undefined) throw new Error(`pas de variation ${rang}`);
        return { nom: `${s.nom}, ampleur ${ampleur}, n° ${rang}`, v, vise: lufs[i]?.lufs ?? NaN };
      }),
    );
    expect(juger('Varier, sons écrits', tires).hors).toEqual([]);
  });

  // Les sons d'usine se refont : ici, on veut qu'ils tombent juste en gros. Le compte à ±3 LU est au banc.
  it('par le moteur aussi, celles de sons d’usine', { timeout: PATIENCE }, () => {
    const h = new Hasard(31 + 1000 * GRAINE);
    const tires = Array.from({ length: Math.ceil(A_MESURER / 2) }, (_, k) => {
      const fiche = h.un(INSTRUMENTS);
      const ampleur = k % 4 === 3 ? 1 : 0.25;
      const graine = h.entier(1e6);
      const huit = varier(sonDUsine(fiche.id), graine, { ampleur });
      const rang = h.entier(7);
      return [rang, rang + 1].map((i) => {
        const v = huit[i];
        if (v === undefined) throw new Error(`pas de variation ${i}`);
        return { nom: `${fiche.id}, graine ${graine}, ampleur ${ampleur}, n° ${i}`, v, vise: fiche.mesures.intensite };
      });
    }).flat();
    const { moyenne, ecartType } = juger('Varier', tires);
    expect(Math.abs(moyenne)).toBeLessThan(1);
    expect(ecartType).toBeLessThan(2);
  });
});

describe.runIf(ECOUTER)('à écouter : build/ecoute/varier', () => {
  it('trois sons, chacun suivi de ses huit variations, à 25 % puis à 60 %', { timeout: 120_000 }, () => {
    const sons = ['nappes/choeur_pousse', 'basses/reese', 'claviers/kalimba'].flatMap((id) => {
      const s = sonDUsine(id);
      const nom = id.split('/')[1] ?? id;
      const a = (ampleur: number): (readonly [string, FichierSon])[] =>
        varier(s, 1, { ampleur }).map((v, i) => [`${nom}_${100 * ampleur}_${i + 1}`, v] as const);
      return [[`${nom}_0`, s] as const, ...a(0.25), ...a(0.6)];
    });
    ecouter('varier', sons);
  });
});
