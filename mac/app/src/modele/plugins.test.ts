// Un plugin du Mac dans un emplacement (S223) : son identité et son état au fichier, ce qui en part au moteur, ce qui
// s'annule. Ni moteur, ni plugin.
import { describe, expect, it } from 'vitest';

import { ABSENT, etatDuGain, GAIN, gainDe, MONO } from '../../essais/unitaires/plugin-gain';
import { coder, decoder } from '../gen/protocole';
import { MODULES, reglage } from '../gen/registre';
import { geler, lireVecteur, projetPlein, vecteurs } from './essais/exemples';
import {
  appliquer,
  chargerSon,
  compiler,
  compilerEcart,
  compilerOperation,
  croiser,
  ecrireFichierSon,
  ecrireProjet,
  ErreurOperation,
  ErreurProjet,
  ETAT_MAX,
  ETATS_MAX,
  EtatsTropLourds,
  Historique,
  lesPlugins,
  lireFichierSon,
  lireProjet,
  PLUGIN,
  pluginDe,
  poidsDesEtats,
  projetNeuf,
  sonDeLaPiste,
  TAILLE_MAX,
  varier,
  versBase64,
  type Effet,
  type Operation,
  type PluginPose,
  type Projet,
} from './index';

const pose = (p: Omit<PluginPose, 'etat'>, etat = '', reglages = {}): Effet => ({
  sorte: PLUGIN,
  reglages,
  plugin: { ...p, etat },
});
const poser = (tranche: number, emplacement: number, effet: Effet | null): Operation => ({
  op: 'poser_effet',
  tranche,
  emplacement,
  effet,
});
const garder = (etat: string, id: string = GAIN.id, tranche = 0, emplacement = 0) =>
  ({ op: 'garder_etat', tranche, emplacement, id, etat }) as const;
const avec = (...os: Operation[]): Projet => os.reduce((p, o) => appliquer(p, o).projet, projetNeuf('Plugins'));
const [DOUX, FORT, PLUS_FORT] = [etatDuGain(0.25), etatDuGain(0.75), etatDuGain(1)];
const CODE = MODULES.find((m) => m.module === PLUGIN)?.instances[0]?.code ?? 0;

describe('au fichier', () => {
  it('l’identité et l’état s’écrivent, et reviennent à l’octet près ; un état qu’on n’a pas lu ne s’écrit pas', () => {
    const p = avec(poser(0, 0, pose(GAIN, DOUX, { 'plugin.melange': 80 })), poser(7, 2, pose(ABSENT)));
    const texte = ecrireProjet(p);
    const lu = JSON.parse(texte) as {
      version: number;
      pistes: { effets: unknown[] }[];
      general: { effets: unknown[] };
    };
    expect(lu.version).toBe(4);
    expect(lu.pistes[0]?.effets).toEqual([
      { sorte: 'plugin', plugin: { ...GAIN, etat: DOUX }, reglages: { 'plugin.melange': 80 } },
    ]);
    expect(lu.general.effets).toEqual([null, null, { sorte: 'plugin', plugin: { ...ABSENT } }]);
    expect(lireProjet(texte)).toEqual(p);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);
  });

  it('ce qu’une version plus neuve y ajouterait se garde', () => {
    const texte = ecrireProjet(avec(poser(0, 0, pose(GAIN, DOUX))));
    const plus = texte.replace('"nom": "Éssai Gain"', '"nom": "Éssai Gain", "favori": [1, 2]');
    const p = lireProjet(plus);
    expect(pluginDe(p, 0, 0)?.autres).toEqual({ favori: [1, 2] });
    // Un état qui change ne l'emporte pas.
    expect(pluginDe(appliquer(p, garder(FORT)).projet, 0, 0)).toEqual({
      ...GAIN,
      etat: FORT,
      autres: { favori: [1, 2] },
    });
    expect(ecrireProjet(lireProjet(ecrireProjet(p)))).toBe(ecrireProjet(p));
  });

  it.each([
    ['sans dire lequel', { sorte: 'plugin' }, 'plugin.id'],
    ['un identifiant de travers', { sorte: 'plugin', plugin: { id: 'constructor' } }, 'plugin.id'],
    ['un état qui n’est pas en base 64', { sorte: 'plugin', plugin: { ...GAIN, etat: '€€' } }, 'plugin.etat'],
    ['un nom qui n’en est pas un', { sorte: 'plugin', plugin: { ...GAIN, nom: 3 } }, 'plugin.nom'],
  ])('refuse un plugin %s', (_, effet, ou) => {
    const f = JSON.stringify({ format: 'takotakt-atelier', version: 4, general: { effets: [effet] } });
    expect(() => lireProjet(f)).toThrow(ErreurProjet);
    expect(() => lireProjet(f)).toThrow(ou);
  });

  it('sans plugin, un morceau garde sa version et ses octets ; le dernier retiré, il y revient', () => {
    for (const f of vecteurs('projets', '.atelier').filter((x) => /^v[23]_/.test(x))) {
      const texte = lireVecteur(`projets/${f}`);
      const p = lireProjet(texte);
      const libre = p.general.effets.lastIndexOf(null);
      const q = appliquer(p, poser(7, libre, pose(GAIN, DOUX))).projet;
      expect(ecrireProjet(q)).toContain('"version": 4,');
      expect(ecrireProjet(appliquer(q, poser(7, libre, null)).projet)).toBe(texte);
    }
  });

  it('un fichier de la version 4 a un plugin, sur une piste, un retour et le général', () => {
    const p = lireProjet(lireVecteur('projets/v4_plugins.atelier'));
    expect(lesPlugins(p).map((x) => [x.tranche, x.rang, x.plugin.nom])).toEqual([
      [0, 1, 'Éssai Gain'],
      [5, 1, 'EchoBoy'],
      [7, 0, 'Essai Mono'],
    ]);
    expect(gainDe(pluginDe(p, 0, 1)?.etat ?? '')).toBe(0.25);
  });
});

describe('au moteur', () => {
  /** Les messages qui parlent d'un effet, en court. */
  const dits = (m: ReturnType<typeof compiler>): unknown[] =>
    m.flatMap((x): unknown[] => {
      // Par les octets, comme le moteur les reçoit.
      const r = decoder(coder(x).subarray(4)) as typeof x;
      if (r.type === 'effet') return [['effet', r.tranche, r.emplacement, r.sorte]];
      if (r.type === 'plugin') return [['plugin', r.tranche, r.emplacement, r.id]];
      if (r.type === 'plugin_etat') return [['etat', r.tranche, r.emplacement, versBase64(r.etat)]];
      if (r.type === 'effet_deplacer') return [['deplacer', r.tranche, r.de, r.vers]];
      return [];
    });
  const operer = (p: Projet, o: Operation): unknown[] => dits(compilerOperation(p, o).messages);

  it('un morceau dit l’effet, puis lequel, puis son état ; ses réglages après', () => {
    const p = avec(poser(0, 1, pose(GAIN, DOUX, { 'plugin.melange': 80 })), poser(5, 0, pose(ABSENT)));
    const m = compiler(p);
    expect(dits(m)).toEqual([
      ['effet', 0, 1, CODE],
      ['plugin', 0, 1, GAIN.id],
      ['etat', 0, 1, DOUX],
      ['effet', 5, 0, CODE],
      ['plugin', 5, 0, ABSENT.id],
    ]);
    const code = reglage('plugin.melange').code;
    const melange = m.findIndex((x) => x.type === 'reglages' && x.valeurs.some((v) => v.id === code && v.rang === 1));
    expect(melange).toBeGreaterThan(m.findIndex((x) => x.type === 'plugin_etat'));
  });

  it('ce qu’on tourne dans sa fenêtre ne lui revient pas ; l’annuler le lui rend, sans le recharger', () => {
    const h = new Historique(geler(avec(poser(0, 0, pose(GAIN, DOUX)))));
    expect(h.faire(garder(FORT))).toEqual([]);
    expect(h.modifie).toBe(true);
    expect(dits([...h.annuler()])).toEqual([['etat', 0, 0, DOUX]]);
    expect(dits([...h.retablir()])).toEqual([['etat', 0, 0, FORT]]);
  });

  it('un autre plugin, ou le même remis à neuf, se repose ; un autre état seulement se donne', () => {
    const p = avec(poser(0, 0, pose(GAIN, DOUX)));
    expect(operer(p, poser(0, 0, pose(MONO)))).toEqual([
      ['effet', 0, 0, CODE],
      ['plugin', 0, 0, MONO.id],
    ]);
    expect(operer(p, poser(0, 0, pose(GAIN)))).toEqual([
      ['effet', 0, 0, CODE],
      ['plugin', 0, 0, GAIN.id],
    ]);
    expect(operer(p, poser(0, 0, pose(GAIN, FORT)))).toEqual([['etat', 0, 0, FORT]]);
    expect(operer(p, poser(0, 0, null))).toEqual([['effet', 0, 0, 0]]);
    // Reposé, il redit qu'il est allumé : c'est à l'emplacement.
    const messages = compilerOperation(p, poser(0, 0, pose(MONO))).messages;
    expect(JSON.stringify(messages)).toContain(`"id":${reglage('emplacement.actif').code}`);
  });

  it('déplacé, il part avec son état ; un réglage de l’emplacement ne le redit pas', () => {
    const p = avec(poser(0, 0, pose(GAIN, DOUX)), poser(0, 1, { sorte: 'echo', reglages: {} }));
    expect(operer(p, { op: 'deplacer_effet', tranche: 0, de: 0, vers: 1 })).toEqual([['deplacer', 0, 0, 1]]);
    const adresse = { tranche: 0, rang: 0, id: 'plugin.melange' } as const;
    expect(operer(p, { op: 'regler', adresse, valeur: 40 })).toEqual([]);
  });

  it('un état trop lourd pour le moteur reste au morceau, et ne part pas', () => {
    const p = avec(poser(0, 0, pose(GAIN, versBase64(new Uint8Array(ETAT_MAX + 1)))));
    expect(dits(compiler(p))).toEqual([
      ['effet', 0, 0, CODE],
      ['plugin', 0, 0, GAIN.id],
    ]);
  });

  it('un essai de son l’enlève et le rend tel qu’il était', () => {
    const p = avec(poser(0, 0, pose(GAIN, FORT)));
    const sans = appliquer(p, poser(0, 0, null)).projet;
    expect(dits(compilerEcart(sans, p))).toEqual([
      ['effet', 0, 0, CODE],
      ['plugin', 0, 0, GAIN.id],
      ['etat', 0, 0, FORT],
    ]);
  });
});

describe('annuler', () => {
  it('une rafale d’un même geste fait une annulation, qui revient à l’état d’avant elle', () => {
    const h = new Historique(avec(poser(0, 0, pose(GAIN, DOUX))));
    for (const e of [FORT, PLUS_FORT, etatDuGain(0.6)]) h.faire(garder(e), 'geste 1');
    h.faire(garder(FORT), 'geste 2');
    h.annuler();
    expect(gainDe(pluginDe(h.projet, 0, 0)?.etat ?? '')).toBe(0.6);
    h.annuler();
    expect(pluginDe(h.projet, 0, 0)?.etat).toBe(DOUX);
    expect(h.aAnnuler).toBeNull();
  });

  it('le premier état d’un plugin posé ne s’annule pas, et ne coupe pas le geste en cours', () => {
    const h = new Historique(projetNeuf(''));
    h.faire(poser(0, 0, pose(GAIN)));
    h.marquerEnregistre();
    const volume = (valeur: number): Operation => ({
      op: 'regler',
      adresse: { tranche: 0, rang: 0, id: 'tranche.volume' },
      valeur,
    });
    h.faire(volume(-3), 'g');
    h.completer(garder(DOUX));
    h.faire(volume(-6), 'g');
    h.finirGeste();
    h.annuler();
    // Le volume est revenu, l'état est resté : il n'y a jamais eu que ce geste depuis l'enregistrement.
    expect([pluginDe(h.projet, 0, 0)?.etat, h.modifie]).toEqual([DOUX, false]);
    h.faire(garder(FORT));
    h.annuler();
    expect(pluginDe(h.projet, 0, 0)?.etat).toBe(DOUX);
    h.annuler();
    expect(lesPlugins(h.projet)).toEqual([]);
    // Un état qui arrive trop tard n'est à personne.
    h.completer(garder(DOUX));
    expect(lesPlugins(h.projet)).toEqual([]);
  });

  it('l’état d’un autre plugin, ou d’un emplacement vide, se refuse ; un état vide ne change rien', () => {
    const p = avec(poser(0, 0, pose(GAIN, DOUX)));
    expect(() => appliquer(p, garder(FORT, MONO.id))).toThrow(ErreurOperation);
    expect(() => appliquer(p, garder(FORT, GAIN.id, 0, 1))).toThrow(ErreurOperation);
    expect(appliquer(p, garder('')).projet).toBe(p);
    expect(() => avec(poser(0, 0, { sorte: PLUGIN, reglages: {} }))).toThrow(ErreurOperation);
    expect(() => avec(poser(0, 0, { ...pose(GAIN), sorte: 'echo' }))).toThrow(ErreurOperation);
  });
});

describe('le poids', { timeout: 60_000 }, () => {
  const lourd = versBase64(new Uint8Array(ETAT_MAX));

  it('au plus lourd, le fichier se rouvre encore ; au-delà, l’état se refuse, et ce qui allège passe', () => {
    // Un morceau plein, et tout ce que les états peuvent peser.
    const plein = projetPlein();
    const reste = 'A'.repeat(ETATS_MAX - lourd.length);
    const libres = plein.general.effets.flatMap((e, i) => (e === null ? [i] : []));
    const [un = 0, deux = 0, trois = 0] = libres;
    const p = [poser(7, un, pose(GAIN, lourd)), poser(7, deux, pose(GAIN, reste)), poser(7, trois, pose(GAIN))].reduce(
      (q, o) => appliquer(q, o).projet,
      plein,
    );
    expect(poidsDesEtats(p)).toBe(ETATS_MAX);
    const texte = ecrireProjet(p);
    expect(new TextEncoder().encode(texte).length).toBeLessThan(TAILLE_MAX);
    expect(ecrireProjet(lireProjet(texte))).toBe(texte);

    expect(() => appliquer(p, garder(DOUX, GAIN.id, 7, trois))).toThrow(EtatsTropLourds);
    expect(poidsDesEtats(appliquer(p, garder(DOUX, GAIN.id, 7, un)).projet)).toBeLessThan(ETATS_MAX);
    expect(appliquer(p, { op: 'nommer', cible: { quoi: 'projet' }, nom: 'Lourd' }).projet.nom).toBe('Lourd');
  });

  it('dupliquer une piste ne le dépasse pas non plus', () => {
    const p = avec(...[0, 1, 2].map((e) => poser(0, e, pose(GAIN, lourd))));
    expect(() => appliquer(p, { op: 'dupliquer_piste', tranche: 0 })).toThrow(EtatsTropLourds);
  });
});

describe('dans un son', () => {
  const son = (p: Projet) =>
    sonDeLaPiste(p, 0, {
      nom: 'À moi',
      famille: 'nappes',
      caracteres: [],
      description: '',
      auteur: '',
      note: 60,
      ds: '',
      pousseDe: '',
    });
  const p = avec(poser(0, 2, pose(GAIN, DOUX, { 'plugin.melange': 60 })));

  it('gardé puis chargé, le plugin revient avec son état', () => {
    const relu = lireFichierSon(ecrireFichierSon(son(p)));
    const q = avec(chargerSon(projetNeuf(''), 1, 'miens/a_moi', relu));
    expect(q.pistes[1]?.effets[2]).toEqual(p.pistes[0]?.effets[2]);
  });

  it('« Vary » et « Cross » n’y touchent pas', () => {
    for (const v of varier(son(p), 3)) expect(v.effets[2]?.plugin).toEqual({ ...GAIN, etat: DOUX });
    const autre = son(projetNeuf(''));
    const croise = croiser([son(p), autre, autre, autre], 0.1, 0.1);
    expect(croise.effets.find((e) => e !== null)?.plugin).toEqual({ ...GAIN, etat: DOUX });
  });
});
