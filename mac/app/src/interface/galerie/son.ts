// La scène de Main.png : le son de flûte des Accords tel que la maquette le montre (FLUTE de
// outils/maquettes_mac_base.py), son LFO 1 sur la hauteur, la coupure qu'on tient. EnVrai.svelte l'appelle ; seuls
// des gestes de l'app la posent.
import type { IdReglage } from '../../gen/registre';
import { atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';

declare global {
  interface Window {
    /** Pour les essais de l'écran : le projet, et ce que le faux moteur a reçu. */
    son?: { atelier: typeof atelier; pont: FauxPont };
  }
}

/** Les Accords. */
const PISTE = 0;

/** Les réglages de la maquette, dans leur unité : les rangs des choix sont ceux du registre. */
const REGLAGES: readonly (readonly [IdReglage, number])[] = [
  ['piste.cote', 1],
  ['osc1.onde', 3],
  ['osc1.unisson', 5],
  ['osc1.ecart', 14],
  ['osc1.stereo', 70],
  ['osc2.actif', 1],
  ['osc2.onde', 2],
  ['osc2.demi_tons', 12],
  ['osc3.actif', 1],
  ['osc3.onde', 5],
  ['osc3.table', 0],
  ['osc3.position', 38],
  ['osc3.torsion', 2],
  ['osc3.quantite', 18],
  ['osc3.unisson', 3],
  ['osc3.ecart', 9],
  ['osc3.fin', 4],
  ['melange.osc1', 88],
  ['melange.osc2', 12],
  ['melange.osc3', 22],
  ['melange.sub', 0],
  ['melange.bruit', 14],
  ['melange.mode', 0],
  ['melange.jeu', 0],
  ['filtre1.actif', 1],
  ['filtre1.type', 0],
  ['filtre1.coupure', 3300],
  ['filtre1.env', 7],
  ['filtre1.suivi', 50],
  ['filtre1.velocite', 31],
  ['filtre2.actif', 1],
  ['filtre2.type', 6],
  ['filtre2.voyelle', 35],
  ['filtre2.reso', 62],
  ['filtre2.melange', 40],
  ['env_ampli.attaque', 38],
  ['env_ampli.declin', 160],
  ['env_ampli.maintien', 87],
  ['env_ampli.relache', 78],
  ['env_ampli.courbe', -60],
  ['env_filtre.attaque', 18],
  ['env_filtre.declin', 160],
  ['env_filtre.maintien', 63],
  ['env_filtre.relache', 78],
  ['env_mod.attaque', 260],
  ['env_mod.declin', 300],
  ['env_mod.maintien', 30],
  ['env_mod.relache', 120],
  ['lfo1.forme', 4],
  ['lfo1.vitesse', 3.8],
  ['lfo1.synchro', 0],
  ['lfo1.depart', 0],
  ['lfo1.montee', 240],
  ['lfo1.phase', 0],
];

/** Ce qui module dans la maquette, en points de jauge : le vibrato de ±34 centièmes d'abord, que dit « Vers ». */
const FILS: readonly (readonly [string, string, number])[] = [
  ['lfo1', 'osc1.fin', 0.7],
  ['lfo1', 'osc2.fin', 0.7],
  ['lfo2', 'osc3.fin', 0.7],
  ['lfo2', 'osc3.position', 14],
  ['lfo3', 'melange.bruit', 10],
  ['lfo3', 'filtre2.voyelle', 18],
  ['macro2', 'filtre1.coupure', 6],
];

const souffler = (): Promise<void> => new Promise((ok) => setTimeout(ok, 60));

export async function poserSon(pont: FauxPont): Promise<void> {
  window.son = { atelier, pont };
  atelier.choisirPiste(PISTE);
  atelier.onglet = 'son';
  // L'import pose les réglages qui refont le son de la DS dans le moteur Atelier (S14). La maquette, elle, part
  // d'un son neuf : chacun revient d'abord à sa valeur par défaut.
  for (const id of Object.keys(atelier.projet.pistes[PISTE]?.son.reglages ?? {})) {
    atelier.faire({ op: 'regler', adresse: { tranche: PISTE, rang: 0, id: id as IdReglage }, valeur: null });
  }
  // Tout le morceau à l'Atelier : la maquette compte ses voix sur 32, celles d'un seul côté.
  for (const tranche of [1, 2, 3, 4]) atelier.regler({ tranche, rang: 0, id: 'piste.cote' }, 1);
  for (const [id, valeur] of REGLAGES) atelier.regler({ tranche: PISTE, rang: 0, id }, valeur);
  // Les fils de la démo gênent la scène : la maquette n'a qu'un vibrato, de ±34 centièmes.
  atelier.projet.pistes[PISTE]?.son.fils.forEach((f, rang) => {
    if (f !== null) atelier.faire({ op: 'poser_fil', tranche: PISTE, rang, fil: null });
  });
  FILS.forEach(([source, cible, quantite], rang) => {
    const reglages = { 'fil.quantite': quantite, 'fil.sens': 1 };
    atelier.faire({ op: 'poser_fil', tranche: PISTE, rang, fil: { source, cible, reglages } });
  });
  // Quatre effets, que compte le fil.
  (['saturation', 'chorus', 'egaliseur', 'compresseur'] as const).forEach((sorte, emplacement) => {
    atelier.faire({ op: 'poser_effet', tranche: PISTE, emplacement, effet: { sorte, reglages: {} } });
  });
  await souffler();
  document.querySelector<HTMLElement>('[data-reglage="filtre1.coupure"] [tabindex]')?.focus();
  await souffler();
}
