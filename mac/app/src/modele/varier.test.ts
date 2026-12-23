// Varier : semé, dans ses bornes, à son niveau.
import { describe, expect, it } from 'vitest';

import { reglageNomme } from '../gen/registre';
import { geler } from './essais/exemples';
import { Hasard } from './essais/hasard';
import {
  A_MESURER,
  DE_LA_DS,
  ecouter,
  ECOUTER,
  fautesDuSon,
  GRAINE,
  INSTRUMENTS,
  juger,
  mesurer,
  PATIENCE,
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
} from './index';

const choeur = geler(sonDUsine('nappes/choeur_pousse'));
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
    const [a, b] = [varier(choeur, 7), varier(choeur, 7)].map((l) => l.map(ecrireFichierSon));
    expect(a).toHaveLength(NB_VARIATIONS);
    expect(b).toEqual(a);
    // Huit sons différents, et aucun n'est celui dont on part.
    expect(new Set([...(a ?? []), ecrireFichierSon({ ...choeur, ds: '', pousseDe: '' })]).size).toBe(9);
    expect(varier(choeur, 8).map(ecrireFichierSon)).not.toEqual(a);
  });

  it('à ampleur nulle, rien ne bouge ; le son ne dit plus d’où il vient', () => {
    for (const v of varier(choeur, 3, { ampleur: 0 })) {
      expect(ecrireFichierSon(v)).toBe(ecrireFichierSon({ ...choeur, ds: '', pousseDe: '' }));
    }
  });

  it('une autre ampleur va plus loin dans la même direction', () => {
    const coupure = (ampleur: number, rang: number): number =>
      Math.log(valeur(variationBrute(choeur, 5, rang, ampleur).son.reglages, 'filtre1.coupure') / 917.9248);
    for (let rang = 0; rang < 8; rang++) expect(coupure(0.4, rang)).toBeCloseTo(2 * coupure(0.2, rang), 4);
  });

  it('un réglage de plus dans le son ne change pas le tirage des autres', () => {
    const avec = { ...choeur, son: { ...choeur.son, reglages: { ...choeur.son.reglages, 'filtre1.saturation': 20 } } };
    const reglages = (de: FichierSon): unknown => {
      const v = variationBrute(de, 5, 2, 0.5).son.reglages;
      return Object.entries(v).filter(([id]) => id !== 'filtre1.saturation');
    };
    expect(reglages(avec)).toEqual(reglages(choeur));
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
    for (const v of varier(choeur, 2, { ampleur: 1, garde: 'enveloppes' })) {
      expect(de(v, /^env_/)).toEqual(de(choeur, /^env_/));
    }
    for (const v of varier(choeur, 2, { ampleur: 1, garde: 'filtres' })) {
      expect(de(v, /^filtre/)).toEqual(de(choeur, /^filtre/));
    }
    const sansSortie = (s: FichierSon): unknown =>
      s.effets.map((e) => e && { ...e, reglages: { ...e.reglages, 'largeur.sortie': 0 } });
    for (const v of varier(choeur, 2, { ampleur: 1, garde: 'effets' })) {
      expect(sansSortie(v)).toEqual(sansSortie(choeur));
      expect(v.tranche).toEqual(choeur.tranche);
    }
  });
});

describe('les bornes de Varier', () => {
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
    const large = monterDe(choeur, 2);
    expect(large.manque).toBe(0);
    expect(large.son.effets[1]?.reglages['largeur.sortie']).toBeCloseTo(3.13, 6);
    expect(large.son.son).toBe(choeur.son);
    const vague = sonDUsine('nappes/choeur');
    expect(monterDe(vague, 6).son.son.reglages['ampli.volume']).toBeCloseTo(17.88 * 10 ** 0.3, 4);
    // Au bout de la course, il dit ce qui manque.
    expect(monterDe(vague, 40).manque).toBeCloseTo(40 - 20 * Math.log10(100 / 17.88), 4);
    // Une Largeur qui ne prend que la moitié du son donne le reste.
    const effets = [{ sorte: 'largeur', reglages: { 'largeur.melange': 50 } }];
    const partielle = monterDe({ ...vague, effets }, 20 * Math.log10(100 / 17.88) + 6);
    expect(partielle.manque).toBe(0);
    expect(partielle.son.son.reglages['ampli.volume']).toBeUndefined();
    const sortie = 10 ** (Number(partielle.son.effets[0]?.reglages['largeur.sortie']) / 20);
    expect(20 * Math.log10(0.5 + 0.5 * sortie)).toBeCloseTo(6, 4);
    expect(monterDe(kit, -6).son.futs?.[4]?.['fut_couleur.volume']).toBeCloseTo(
      valeur(kit.futs?.[4] ?? {}, 'fut_couleur.volume') * 10 ** -0.15,
      4,
    );
  });

  it('un son hors de sa place y revient par sa mesure', { timeout: PATIENCE }, () => {
    // Le recours quand la prévision se trompe : deux sons 8 dB trop bas, l'un par son ampli, l'autre par sa Largeur.
    const bas = ['percussions/clave', 'claviers/kalimba_pousse'].map((id) => monterDe(sonDUsine(id), -8).son);
    const revenus = mesurer(bas).map(({ lufs }, i) => monterDe(bas[i] ?? choeur, -23 - lufs).son);
    for (const { lufs } of mesurer(revenus)) expect(Math.abs(lufs + 23)).toBeLessThan(0.3);
  });

  it('mesurées par le moteur, les variations restent à ±3 LU de leur son', { timeout: PATIENCE }, () => {
    const h = new Hasard(31 + 1000 * GRAINE);
    const tires = Array.from({ length: Math.ceil(A_MESURER / 2) }, (_, k) => {
      const fiche = h.un(process.env.ATELIER_BANC === undefined ? DE_LA_DS : INSTRUMENTS);
      const ampleur = k % 4 === 3 ? 1 : 0.25;
      const graine = h.entier(1e6);
      const deux = varier(sonDUsine(fiche.id), graine, { ampleur });
      const rang = h.entier(7);
      return [rang, rang + 1].map((i) => {
        const v = deux[i];
        if (v === undefined) throw new Error(`pas de variation ${i}`);
        return { nom: `${fiche.id}, graine ${graine}, ampleur ${ampleur}, n° ${i}`, v, vise: fiche.mesures.intensite };
      });
    }).flat();
    const mesures = mesurer(tires.map((x) => x.v));
    const faits = tires.map(({ nom, vise }, i) => ({
      nom,
      ecart: (mesures[i]?.lufs ?? -200) - vise,
      crete: mesures[i]?.crete ?? 0,
    }));
    expect(juger('Varier', faits)).toEqual([]);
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
