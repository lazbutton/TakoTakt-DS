// Les boutons d'un plugin tenus par les places de son emplacement (S640) : au fichier, dans les messages, dans l'histoire. Ni
// moteur, ni plugin.
import { describe, expect, it } from 'vitest';

import { ABSENT, etatDuGain, GAIN, MONO } from '../../essais/unitaires/plugin-gain';
import { reglage } from '../gen/registre';
import { lireVecteur } from './essais/exemples';
import { FauxMoteur, type Variante } from './essais/faux_moteur';
import { Hasard } from './essais/hasard';
import {
  appliquer,
  chargerSon,
  compiler,
  compilerOperation,
  ecrireFichierSon,
  ecrireProjet,
  ErreurOperation,
  ErreurProjet,
  Historique,
  idDeLaPlace,
  lireFichierSon,
  lireProjet,
  placeDuReglage,
  PLUGIN,
  pluginDe,
  projetNeuf,
  sonDeLaPiste,
  valeurDe,
  varier,
  type BoutonTenu,
  type Operation,
  type Projet,
} from './index';

const [CUTOFF, DRIVE] = [
  { bouton: 4_026_531_839, nom: 'Cutoff' },
  { bouton: 7, nom: 'Drive' },
] as const;
const DOUX = etatDuGain(0.25);
const poser = (emplacement = 2, id: { id: string; nom: string; editeur: string } = GAIN): Operation => ({
  op: 'poser_effet',
  tranche: 0,
  emplacement,
  effet: { sorte: PLUGIN, reglages: {}, plugin: { ...id, etat: DOUX } },
});
const tenir = (place: number, bouton: BoutonTenu | null, valeur = 0.5, emplacement = 2): Operation => ({
  op: 'tenir_bouton',
  tranche: 0,
  emplacement,
  place,
  bouton,
  valeur,
});
const tourner = (place: number, bouton: number, valeur: number): Operation => ({
  op: 'garder_bouton',
  tranche: 0,
  emplacement: 2,
  id: GAIN.id,
  place,
  bouton,
  valeur,
});
const adresse = (place: number, rang = 2) => ({ tranche: 0, rang, id: idDeLaPlace(place) }) as const;
const regler = (place: number, valeur: number): Operation => ({ op: 'regler', adresse: adresse(place), valeur });
const lfo = (place: number, rang = 0): Operation => ({
  op: 'poser_fil',
  tranche: 0,
  rang,
  fil: { source: 'lfo1', cible: `${idDeLaPlace(place)}@2`, reglages: {} },
});
const verrou = (place: number, pas = 4): Operation => ({
  op: 'verrouiller',
  tranche: 0,
  pas,
  cible: `${idDeLaPlace(place)}@2`,
  valeur: 0.9,
});
const avec = (...os: Operation[]): Projet => os.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Boutons'));
const boutons = (p: Projet, emplacement = 2) => pluginDe(p, 0, emplacement)?.boutons;

describe('au fichier', () => {
  it('une clé de plus chez le plugin, sans changer de version ; elle revient à l’octet près', () => {
    const p = avec(poser(), tenir(0, CUTOFF, 0.25), tenir(3, DRIVE, 0));
    const texte = ecrireProjet(p);
    const ecrit = JSON.parse(texte) as { version: number; pistes: { effets: unknown[] }[] };
    expect(ecrit.version).toBe(4);
    expect(ecrit.pistes[0]?.effets[2]).toEqual({
      sorte: 'plugin',
      plugin: { ...GAIN, etat: DOUX, boutons: [CUTOFF, null, null, DRIVE] },
      reglages: { 'plugin.bouton1': 0.25 },
    });
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
    expect(boutons(lireProjet(texte))).toEqual([CUTOFF, null, null, DRIVE]);
  });

  it('sans aucun bouton tenu, la clé n’y est pas : le fichier est celui d’avant', () => {
    const avant = ecrireProjet(avec(poser()));
    expect(avant).not.toContain('boutons');
    expect(ecrireProjet(avec(poser(), tenir(5, DRIVE), tenir(5, null)))).toBe(avant);
  });

  it('un fichier gardé : une place menée, un bouton que le plugin n’a pas, un autre à 0', () => {
    const p = lireProjet(lireVecteur('projets/v4_boutons.atelier'));
    expect(boutons(p, 1)?.map((b) => b?.nom ?? null)).toEqual(['Gain', null, null, 'Gone']);
    expect(valeurDe(p, adresse(0, 1))).toBe(0.25);
    expect(pluginDe(p, 5, 0)?.boutons?.[7]).toEqual({ bouton: 12, nom: 'Feedback' });
    const tenus = compiler(p).flatMap((m) => (m.type === 'plugin_tenir' ? [m.places] : []));
    expect(tenus).toEqual([
      [
        { place: 0, bouton: 0, valeur: 0.25 },
        { place: 3, bouton: 4_026_531_839, valeur: 0.75 },
      ],
      [{ place: 7, bouton: 12, valeur: 0 }],
    ]);
  });

  it('ce qu’un bouton tenu porte de plus se garde ; ce qui n’en est pas un se refuse, avec l’endroit', () => {
    const p = JSON.parse(ecrireProjet(avec(poser(), tenir(1, DRIVE)))) as {
      pistes: { effets: { plugin: { boutons: unknown } }[] }[];
    };
    const avecBoutons = (b: unknown): string => {
      const plugin = p.pistes[0]?.effets[2]?.plugin;
      if (plugin !== undefined) plugin.boutons = b;
      return JSON.stringify(p);
    };
    const garde = lireProjet(avecBoutons([null, { bouton: 7, couleur: 'rose' }, null]));
    expect(boutons(garde)).toEqual([null, { bouton: 7, nom: '', autres: { couleur: 'rose' } }]);
    expect(ecrireProjet(garde)).toMatch(
      /"boutons":\s*\[\s*null,\s*\{\s*"bouton":\s*7,\s*"couleur":\s*"rose"\s*\}\s*\]/,
    );
    expect(boutons(lireProjet(avecBoutons([null, null])))).toBeUndefined();
    for (const faux of [
      { 0: 7 },
      [{ nom: 'Cutoff' }],
      [{ bouton: -1 }],
      [{ bouton: 2 ** 32 }],
      [{ bouton: '7' }],
      Array.from({ length: 9 }, () => null),
    ])
      expect(() => lireProjet(avecBoutons(faux)), JSON.stringify(faux)).toThrow(ErreurProjet);
  });
});

describe('ce qui part au moteur', () => {
  const dits = (m: readonly { type: string }[]): unknown[] =>
    m.filter((x) => ['effet', 'plugin', 'plugin_tenir', 'reglage', 'fil', 'verrou'].includes(x.type));

  it('après le plugin et son état, ce que tiennent ses places et leurs valeurs ; puis les réglages', () => {
    const m = compiler(avec(poser(), tenir(0, CUTOFF, 0.25), tenir(3, DRIVE, 0)));
    const i = m.findIndex((x) => x.type === 'plugin_tenir');
    expect(m[i]).toEqual({
      type: 'plugin_tenir',
      tranche: 0,
      emplacement: 2,
      places: [
        { place: 0, bouton: CUTOFF.bouton, valeur: 0.25 },
        { place: 3, bouton: 7, valeur: 0 },
      ],
    });
    expect(m[i - 1]?.type).toBe('plugin_etat');
    expect(m.findIndex((x) => x.type === 'reglages' || x.type === 'reglage')).toBeGreaterThan(i);
    expect(compiler(avec(poser())).some((x) => x.type === 'plugin_tenir')).toBe(false);
  });

  it('prendre un bouton, le régler, le lâcher ; ce qu’on tourne chez le plugin ne lui est pas redit', () => {
    let p = avec(poser());
    const fait = (o: Operation): unknown[] => {
      const r = compilerOperation(p, o);
      p = r.projet;
      return dits(r.messages);
    };
    const code = reglage('plugin.bouton2').code;
    expect(fait(tenir(1, CUTOFF, 0.25))).toEqual([
      { type: 'plugin_tenir', tranche: 0, emplacement: 2, places: [{ place: 1, bouton: CUTOFF.bouton, valeur: 0.25 }] },
      { type: 'reglage', tranche: 0, rang: 2, id: code, valeur: 0.25 },
    ]);
    expect(fait(regler(1, 0.5))).toEqual([{ type: 'reglage', tranche: 0, rang: 2, id: code, valeur: 0.5 }]);
    expect(fait(tourner(1, CUTOFF.bouton, 0.75))).toEqual([]);
    expect(valeurDe(p, adresse(1))).toBe(0.75);
    expect(fait(tenir(1, null))).toEqual([
      { type: 'plugin_tenir', tranche: 0, emplacement: 2, places: [] },
      { type: 'reglage', tranche: 0, rang: 2, id: code, valeur: 0 },
    ]);
  });
});

describe('les opérations', () => {
  it('une place qui change de bouton perd ce qui la menait ; les autres gardent le leur', () => {
    const p = avec(poser(), tenir(0, CUTOFF), tenir(1, DRIVE), lfo(0), lfo(1, 1), verrou(0), verrou(1));
    const q = appliquer(p, tenir(0, { bouton: 9, nom: 'Mix' }, 1)).projet;
    expect([q.pistes[0]?.son.fils[0], q.pistes[0]?.son.fils[1]?.cible]).toEqual([null, 'plugin.bouton2@2']);
    expect(q.pistes[0]?.pas[4]?.verrous).toEqual({ 'plugin.bouton2@2': 0.9 });
    expect([valeurDe(q, adresse(0)), valeurDe(q, adresse(1))]).toEqual([1, 0.5]);
    // Le même bouton encore : rien ne change.
    expect(appliquer(q, tenir(1, DRIVE, 0.1)).projet).toBe(q);
  });

  it('se refusent : pas de plugin, une place hors des huit, un bouton déjà tenu, un autre que celui de la place', () => {
    const p = avec(poser(), tenir(0, CUTOFF));
    for (const o of [
      tenir(1, DRIVE, 0.5, 3),
      tenir(8, DRIVE),
      tenir(-1, DRIVE),
      tenir(1, CUTOFF),
      tenir(1, { bouton: 1.5, nom: '' }),
      tourner(0, DRIVE.bouton, 0.5),
      tourner(1, CUTOFF.bouton, 0.5),
      { ...tourner(0, CUTOFF.bouton, 0.5), id: MONO.id } as Operation,
    ])
      expect(() => appliquer(p, o), JSON.stringify(o)).toThrow(ErreurOperation);
  });

  it('déplacer l’effet emmène ses places, ses fils et ses verrous ; un autre plugin là les oublie', () => {
    const p = avec(poser(), tenir(0, CUTOFF, 0.3), lfo(0), verrou(0), {
      op: 'deplacer_effet',
      tranche: 0,
      de: 2,
      vers: 5,
    });
    expect([boutons(p, 5), valeurDe(p, adresse(0, 5))]).toEqual([[CUTOFF], 0.3]);
    expect(p.pistes[0]?.son.fils[0]?.cible).toBe('plugin.bouton1@5');
    expect(boutons(appliquer(p, poser(5, ABSENT)).projet, 5)).toBeUndefined();
  });

  it('dupliquer la piste, garder son son et le charger ailleurs : les places suivent', () => {
    const p = avec(poser(), tenir(0, CUTOFF, 0.3), tenir(2, DRIVE, 0.8), lfo(0), verrou(2));
    const copie = appliquer(p, { op: 'dupliquer_piste', tranche: 0 }).projet;
    const vers = copie.places.find((t) => !p.places.includes(t)) ?? -1;
    expect(copie.pistes[vers]?.effets[2]).toEqual(p.pistes[0]?.effets[2]);
    expect(copie.pistes[vers]?.pas[4]?.verrous).toEqual({ 'plugin.bouton3@2': 0.9 });
    const son = sonDeLaPiste(p, 0, {
      nom: 'À moi',
      famille: 'nappes',
      caracteres: [],
      description: '',
      auteur: '',
      note: 60,
      ds: '',
      pousseDe: '',
    });
    const relu = lireFichierSon(ecrireFichierSon(son));
    expect(avec(chargerSon(projetNeuf(''), 1, 'miens/a_moi', relu)).pistes[1]?.effets[2]).toEqual(
      p.pistes[0]?.effets[2],
    );
    // « Vary » ne sait pas ce que fait un bouton : elle n'y touche pas.
    for (const v of varier(relu, 5, { ampleur: 1 })) {
      expect(v.effets[2]?.plugin).toEqual(relu.effets[2]?.plugin);
      expect([v.effets[2]?.reglages['plugin.bouton1'], v.effets[2]?.reglages['plugin.bouton3']]).toEqual([0.3, 0.8]);
    }
  });

  it('la place d’un réglage, et le réglage d’une place', () => {
    expect([0, 7].map(idDeLaPlace)).toEqual(['plugin.bouton1', 'plugin.bouton8']);
    expect(['plugin.bouton1', 'plugin.bouton8', 'plugin.melange'].map(placeDuReglage)).toEqual([0, 7, null]);
    expect(() => idDeLaPlace(8)).toThrow(RangeError);
  });
});

describe('l’histoire', () => {
  it('ce qu’on tourne chez le plugin s’annule d’un coup, bouton et état ; le défaire les lui rend', () => {
    const h = new Historique(avec(poser(), tenir(0, CUTOFF, 0.25)));
    for (const v of [0.3, 0.4, 0.5]) h.faire(tourner(0, CUTOFF.bouton, v), 'geste 1');
    h.faire({ op: 'garder_etat', tranche: 0, emplacement: 2, id: GAIN.id, etat: etatDuGain(0.9) }, 'geste 1');
    expect(h.annuler().map((m) => m.type)).toEqual(['plugin_etat', 'reglage']);
    expect([valeurDe(h.projet, adresse(0)), pluginDe(h.projet, 0, 2)?.etat]).toEqual([0.25, DOUX]);
    expect(h.aAnnuler).toBeNull();
    h.retablir();
    expect(valeurDe(h.projet, adresse(0))).toBe(0.5);
    // Sans geste, le rétablir le lui redit aussi.
    h.faire(tourner(0, CUTOFF.bouton, 0.6));
    h.annuler();
    expect(h.retablir()).toEqual([expect.objectContaining({ type: 'reglage', valeur: 0.6 })]);
  });

  it.each<Variante>(['fil gardé', 'fil remis à zéro'])(
    'mille gestes au hasard : le moteur en est au même point que le morceau redit en entier (%s)',
    (variante) => {
      const h = new Hasard(640);
      const histoire = new Historique(avec(poser(), poser(5)));
      const moteur = new FauxMoteur(variante).recevoir(histoire.tout());
      const faits = new Set<string>();
      for (let k = 0; k < 1000; k++) {
        const place = h.entier(8);
        const tenu = boutons(histoire.projet)?.[place] ?? null;
        const b = { bouton: h.entier(12), nom: '' };
        const deja = boutons(histoire.projet)?.some((x) => x?.bouton === b.bouton) ?? false;
        const plugin = pluginDe(histoire.projet, 0, 2);
        const essais: (() => Operation | null)[] = [
          () => (plugin && !deja ? tenir(place, b, h.part()) : null),
          () => (plugin ? tenir(place, null) : null),
          () => (plugin ? regler(place, h.part()) : null),
          () => (tenu && plugin?.id === GAIN.id ? tourner(place, tenu.bouton, h.part()) : null),
          () => lfo(place, h.entier(4)),
          () => (plugin ? verrou(place, h.entier(16)) : null),
          () => ({ op: 'deplacer_effet', tranche: 0, de: h.entier(8), vers: h.entier(8) }),
          () => poser(2, h.un([GAIN, ABSENT])),
          () => ({ op: 'poser_effet', tranche: 0, emplacement: 2, effet: null }),
        ];
        const o = h.un(essais)();
        if (h.chance(0.2)) moteur.recevoir(h.chance(0.7) ? histoire.annuler() : histoire.retablir());
        else if (o !== null) {
          const avant = histoire.projet;
          const messages = histoire.faire(o);
          // Celui-là, le moteur le savait avant l'app.
          if (o.op === 'garder_bouton' && histoire.projet !== avant)
            moteur.recevoir([
              { type: 'reglage', tranche: 0, rang: 2, id: reglage(idDeLaPlace(o.place)).code, valeur: o.valeur },
            ]);
          moteur.recevoir(messages);
          faits.add(o.op);
        }
        expect(moteur.etat()).toEqual(new FauxMoteur(variante).recevoir(compiler(histoire.projet)).etat());
        const texte = ecrireProjet(histoire.projet);
        expect(ecrireProjet(lireProjet(texte))).toBe(texte);
      }
      expect(faits.size).toBe(7);
    },
  );
});
