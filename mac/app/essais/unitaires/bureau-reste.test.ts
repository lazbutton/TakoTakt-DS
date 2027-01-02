// Ce que la nouvelle fenêtre sait régler, réglage par réglage (S660) : chaque réglage du registre est dans une page de SOUND, de
// MIX ou d'un panneau, ou ailleurs à l'écran, ou il manque, et src/interface/bureau/RESTE.md le dit. Un réglage neuf s'ajoute à
// une page, ou ici avec sa raison.
import { expect, it } from 'vitest';

import { reglage, REGLAGES } from '../../src/gen/registre';
import { EFFETS } from '../../src/interface/bras/sound/chaine';
import { duBras, duRetour, DU_GENERAL } from '../../src/interface/bureau/mix/reglages';
import { lAccordChoisi } from '../../src/interface/bureau/panneaux/accord/accord';
import { leMorceau } from '../../src/interface/bureau/panneaux/morceau/morceau';
import { leMotif } from '../../src/interface/bureau/panneaux/motif/motif';
import type { Case } from '../../src/interface/bureau/panneaux/reglage/groupe';
import { etapesDe, groupeDe, pagesDe } from '../../src/interface/bureau/sound/etapes';
import { sonDuFichier } from '../../src/interface/bras/fichiers/loi';
import { operationCharger } from '../../src/interface/ecrans/sonotheque/charger';
import { neuf } from '../../src/interface/etabli/pieces/chaine/loi';
import { appliquer, brancherLEntree, prendreUnFut, versBase64, type Operation } from '../../src/modele';
import type { IdReglage } from '../../src/gen/registre';
import { laDemoReprise } from '../app/parcours';

/** À l'écran, mais pas dans une page de réglages : la grille, une ligne, un bouton. */
const AILLEURS: readonly (readonly [RegExp, string])[] = [
  [/^(pas|frappe)\./, 'COMPO : la grille, et sous elle'],
  [/^motif\.(longueur|energie|relance|depart)$/, 'COMPO : BARS, ENERGY, FILL EVERY, A à D'],
  [/^scene\.(cycle|energie|accords|basse|arpege|melodie|batterie|piste\d|variation_\w+)$/, 'LIVE'],
  [/^morceau\.(depart|nb_scenes|nb_accords)$/, 'LIVE, la suite des accords'],
  [/^scene\.suite$|^morceau\.nb_accords_[b-p]$/, 'COMPOSE : les accords de la section (modele/suites.ts, S822)'],
  [/^morceau\.repart$/, 'ce que l’app pose seule : à 1 dans un morceau neuf, ou dès qu’il a deux suites'],
  [/^morceau\.(horloge|envoi_horloge)$/, 'MIDI'],
  [/^piste\.(sorte|imprime|entree)$/, 'TYPE, PRINT, INPUT sous les types'],
  [/^piste\.machine$/, 'SOUND : PLAY A MACHINE, PLAY HERE'],
  [/^(tranche|fut_jeu)\.(muet|solo)$/, 'la colonne, MIX, LIVE ; un fût, le bouton droit'],
  [/^osc\d\.actif$|^filtre\d\.actif$/, 'son niveau, son type : éteint tout en bas'],
  [/^lfo\d\.rapide$/, 'SYNC : son troisième choix, « Fast »'],
  [/^ampli\.(volume|pano|longueur)$/, 'le volume et la place du bras, DECAY'],
  [/^melange\.(unisson|glisse_loi)$|^fut\.(modele|couches|ds_\w+)$/, 'ce que pose l’import de la DS, ou un kit'],
  [/^fut_couleur\.volume$/, 'LEVEL d’un fût en couches'],
  [
    /^fut_(corps|claque|bruit|couleur)\.actif$/,
    'une couche est éteinte tout en bas de LEVEL ; la couleur, au premier geste',
  ],
  [/^fut_echantillon\.(actif|gain|niveau)$/, 'un fichier lâché sur un fût'],
  [/^general\.continu$|^lfo\d\.stereo$|^fut\.note$|^fil\.sens$/, 'ce que l’app pose seule, ou qui ne fait rien'],
];
/** Ce qui manque : RESTE.md, « À trancher ». */
const MANQUE: readonly RegExp[] = [
  /^piste\.cote$/,
  /^morceau\.septiemes$/,
  /^motif\.(suit|transposition)$/,
  /^scene\.(tempo|fut\d)$/,
  /^lfo\d\.phase$/,
  /^fil\./,
  /^suiveur\./,
  /^tranche\.envois_avant$/,
  /^general\.limiteur$/,
  /^nuage\.suivi_tempo$/,
];

it('chaque réglage est à l’écran, ou RESTE.md dit qu’il manque', () => {
  let p = laDemoReprise();
  const op = (o: Operation): void => void (p = appliquer(p, o).projet);
  const regler = (tranche: number, rang: number, id: IdReglage, valeur: number): void =>
    op({ op: 'regler', adresse: { tranche, rang, id }, valeur });
  for (const t of p.places) regler(t, 0, 'piste.cote', 1);
  // Ce qui ne se montre qu'à la place d'autre chose : une table d'ondes, un LFO calé, la voyelle ou la bouche d'un filtre.
  for (const [tranche, un, deux] of [
    [3, 'Formant', 'AOU'],
    [1, 'AOU', 'Formant'],
  ] as const) {
    regler(tranche, 0, 'filtre1.type', reglage('filtre1.type').choix.indexOf(un));
    regler(tranche, 0, 'filtre2.type', reglage('filtre2.type').choix.indexOf(deux));
  }
  for (const n of [1, 2, 3] as const) regler(3, 0, `osc${n}.onde`, 5);
  for (const n of [1, 2, 3, 4] as const) {
    regler(3, 0, `lfo${n}.synchro`, 1);
    regler(1, 0, `lfo${n}.synchro`, 0);
  }
  // Un fichier à la place du premier oscillateur d'un bras : ce qu'on en garde, comment il tourne (S712).
  const la = Float32Array.from({ length: 16_000 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / 32_000));
  const fichier = sonDuFichier({ frequence: 32_000, voies: [la] }, 'La', 'arpege').son;
  op(operationCharger(p, 2, 'fichiers/Samples/La.wav', fichier).operation);
  // Et un fichier sur le premier fût du kit : son début, sa fin, son sens (S724).
  const echantillon = { nom: 'clac', frequence: 44_100, canaux: 1, octets: versBase64(new Uint8Array(8820)) } as const;
  const reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };
  op(prendreUnFut(p, 4, 0, { nom: 'clac', sorte: 'sample', de: '', reglages, echantillon }));
  const vus = new Set<string>();
  const voir = (l: readonly Case[]): void => l.forEach((m) => m !== null && vus.add(m.adresse.id));
  for (const t of p.places) {
    for (const etape of etapesDe(p, t))
      for (let page = 0; page < Math.max(pagesDe(p, t, etape).length, 1); page++)
        voir(groupeDe({ tranche: t, etape, page, fut: 0 }, p).lire(p));
    voir(duBras(t).lire(p));
    voir(leMotif(t).lire(p));
  }
  for (const g of [duRetour(5), duRetour(6), DU_GENERAL, leMorceau, lAccordChoisi]) voir(g.lire(p));
  for (const sorte of EFFETS)
    for (const calee of [0, 1]) {
      op({ op: 'poser_effet', tranche: 1, emplacement: 0, effet: neuf(1, sorte) });
      if (REGLAGES.some((r) => r.id === `${sorte}.synchro`)) regler(1, 0, `${sorte}.synchro` as IdReglage, calee);
      for (let page = 0; page < 3; page++) voir(groupeDe({ tranche: 1, etape: 'fx0', page, fut: 0 }, p).lire(p));
    }
  // Une machine branchée prend la place des voix d'un bras.
  op(brancherLEntree(p, 0));
  for (const etape of etapesDe(p, 0)) voir(groupeDe({ tranche: 0, etape, page: 0, fut: 0 }, p).lire(p));
  // Un bras qui joue une machine : où il l'envoie, et ce que lui disent ses molettes.
  regler(1, 0, 'piste.machine', 1);
  for (const page of [0, 1]) voir(groupeDe({ tranche: 1, etape: 'machine', page, fut: 0 }, p).lire(p));
  const reste = REGLAGES.filter(
    (r) =>
      r.retire !== true && r.portee !== 'app' && r.module !== 'plugin' && r.module !== 'emplacement' && !vus.has(r.id),
  ).map((r) => r.id);
  const connus = [...AILLEURS.map(([m]) => m), ...MANQUE];
  expect(reste.filter((id) => !connus.some((m) => m.test(id)))).toEqual([]);
  // Ce qu'on a fini par montrer sort de la liste.
  expect(MANQUE.filter((m) => !reste.some((id) => m.test(id))).map(String)).toEqual([]);
});
