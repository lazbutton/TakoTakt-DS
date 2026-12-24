// Pour les essais : des projets écrits à la main, et les fichiers de mac/contrats/vecteurs/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { importerProjet, lireProjet, versBase64, type Json, type Projet } from '../index';

export const VECTEURS = join(import.meta.dirname, '..', '..', '..', '..', 'contrats', 'vecteurs');

/** Les fichiers d'un dossier de vecteurs, avec cette fin. */
export function vecteurs(dossier: string, fin: string): string[] {
  const d = join(VECTEURS, dossier);
  return existsSync(d)
    ? readdirSync(d)
        .filter((f) => f.endsWith(fin))
        .sort()
    : [];
}

export const lireVecteur = (chemin: string): string => readFileSync(join(VECTEURS, chemin), 'utf8');

/** De quoi tenir la place d'un .sds : le modèle n'en lit que les quatre premiers octets. */
export const SDS = new Uint8Array([0x53, 0x59, 0x44, 0x53, 7, 0, 0, 0, 0x80, 0xff, 1, 2, 3]);

/** L'import écrit à la main d'après IMPORT.md et projet.h. */
export const importALaMain = (): Record<string, Json> =>
  JSON.parse(lireVecteur('projets/import_a_la_main.json')) as Record<string, Json>;

export const importe = (): Projet => importerProjet(importALaMain(), SDS);

/** Un peu de tout, et ce que cette version ne connaît pas : un effet, un réglage, une source, des clés. */
export function projetPlein(): Projet {
  return lireProjet(JSON.stringify(PLEIN));
}

/** Gèle tout l'arbre : une opération qui modifierait sur place échouerait. */
export function geler<T>(v: T): T {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) geler(x);
  } else if (Array.isArray(v)) for (const x of v) geler(x);
  return v;
}

const PLEIN = {
  format: 'takotakt-atelier',
  version: 2,
  nom: 'Tout',
  origine: { ds: 'tout.sds', sds: versBase64(SDS), version: 7, echo_temps: 6 },
  morceau: {
    reglages: { 'morceau.tempo': 123.4, 'morceau.nb_accords': 3, 'morceau.nb_scenes': 2, 'morceau.groove': 'demain' },
    accords: [
      { 'accord.fondamentale': 11, 'accord.qualite': 3, 'accord.duree': 8 },
      {},
      { 'accord.fondamentale': 2, 'accord.octave': -1 },
    ],
    scenes: [{ nom: 'Intro', reglages: { 'scene.cycle': 4, 'scene.melodie': 0 } }, { nom: 'Refrain' }],
  },
  pistes: [
    {
      adresse: 0,
      nom: 'Souffle',
      teinte: 'nacre',
      reglages: { 'piste.cote': 0 },
      ds: { patch: Array.from({ length: 40 }, (_, i) => i), canal: 0, sortie: 1 },
      son: {
        nom: 'Flûte',
        origine: 'usine/flute',
        reglages: { 'osc1.onde': 3, 'filtre1.coupure': 3300, 'suiveur.source': 6, 'osc9.onde': 2 },
        fils: [
          { source: 'lfo2', cible: 'filtre1.coupure', reglages: { 'fil.quantite': 38, 'fil.sens': 1 } },
          null,
          { source: 'macro1', cible: 'saturation.gain@2', reglages: { 'fil.quantite': -12.5 } },
          { source: 'capteur', cible: 'filtre1.reso', reglages: { 'fil.quantite': 5 } },
          { source: 'velocite', cible: 'granulateur.taille@3', reglages: {} },
        ],
        dessins: {
          lfo2: [
            [0, 1, 0],
            [0.19, 0, -0.5],
          ],
        },
        macros: [{ nom: 'Souffle', reglages: { 'macro.valeur': 42 } }],
      },
      motif: { 'motif.sens': 4 },
      pas: [
        { 'pas.actif': 1, 'pas.velocite': 90 },
        {},
        {
          'pas.actif': 1,
          'pas.chance': 50,
          'pas.futur': [1, 2],
          verrous: { 'filtre1.coupure': 1900, 'saturation.gain@2': 6, 'osc9.onde': 1 },
          note_de_travail: 'à revoir',
        },
      ],
      effets: [
        { sorte: 'echo', reglages: { 'echo.retour': 70 } },
        null,
        { sorte: 'saturation', reglages: { 'saturation.gain': 12, 'emplacement.actif': 0 } },
        { sorte: 'granulateur', reglages: { 'granulateur.taille': 3, 'emplacement.actif': 0 } },
      ],
      tranche: { 'tranche.volume': -3.5, 'tranche.envoi_echo': 31 },
    },
    { adresse: 1, nom: 'Basse', teinte: 'bleu', motif: { 'motif.sens': 5 } },
    { adresse: 2, nom: 'Arpège', teinte: 'menthe', motif: { 'motif.octaves': 2 } },
    { adresse: 3, son: { macros: [{}, { reglages: { 'macro.valeur': 7 } }] } },
    {
      adresse: 4,
      nom: 'Batterie',
      teinte: 'cyan',
      son: { fils: [{ source: 'macro1', cible: 'fut_corps.accord@2', reglages: { 'fil.quantite': 20 } }] },
      futs: [
        { reglages: { 'fut.modele': 1 }, frappes: [{ 'frappe.actif': 1 }, {}, { verrous: { 'fut_corps.fm': 30 } }] },
        {},
        { reglages: { 'fut_jeu.muet': 1, 'fut.note': 42 } },
      ],
      effets: [{ sorte: 'compresseur' }],
    },
  ],
  retours: [{ effets: [{ sorte: 'echo', reglages: { 'echo.synchro': 1 } }] }, {}],
  general: { reglages: { 'general.plafond': -1 }, tranche: { 'tranche.volume': -0.5 } },
  app: { 'importer.sons': 1 },
  ecran: { onglet: 'pas', zoom: 1.5 },
  humeur: { du: 'futur' },
} satisfies Record<string, unknown>;
