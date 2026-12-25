// Le morceau des maquettes de la nouvelle interface : un projet fait de mac/maquettes/grille/donnees.json (les
// accords, les cinq motifs, les six scènes, les volumes) et des cinq sons d'usine que les planches nomment. Une
// fonction pure : la galerie lui donne les sons que Vite a pris, un essai ceux qu'il lit sur le disque.
//
// Ce que donnees.json ne dit pas et que les planches montrent : les panoramiques (PANOS de
// outils/maquettes_grille.py), recopiés ici.
import donnees from '../../../../../maquettes/grille/donnees.json';
import { reglage, type IdReglage } from '../../../gen/registre';
import {
  auMorceau,
  BATTERIE,
  chargerSon,
  Historique,
  projetNeuf,
  type FichierSon,
  type Operation,
  type Projet,
} from '../../../modele';
import { velociteDe } from '../../ecrans/morceau/force';
import { GAMMES } from '../../ecrans/morceau/gamme';

/** Les sons des cinq pistes, par leur identifiant dans la sonothèque : ceux dont les macros portent les noms que
 * montrent les planches (les versions poussées des sons de la DS, et le kit Néon). */
export const SONS_DU_MORCEAU = [
  'solos/flute_pousse',
  'basses/reese_pousse',
  'nappes/choeur_pousse',
  'solos/lead_chant_pousse',
  'kits/neon',
] as const;
export type SonsDuMorceau = Readonly<Record<(typeof SONS_DU_MORCEAU)[number], FichierSon>>;

/** Les panoramiques des cinq pistes (PANOS des maquettes). */
const PANOS = [0, 0, 0, -12, 0];
/** La première note de la mélodie, B3 (C3 = 60). */
const SI_3 = 71;
const SCENES = ['scene.accords', 'scene.basse', 'scene.arpege', 'scene.melodie', 'scene.batterie'] as const;
const FUTS_DE_SCENE = ['scene.fut1', 'scene.fut2', 'scene.fut3'] as const;

/** Les planches (donnees.json) écrivent leurs choix en français ; le registre, en anglais. */
const EN_ANGLAIS: Readonly<Record<string, string>> = { majeur: 'Major', mineur: 'Minor', Monte: 'Up', '5b': 'b5' };

const rangDe = (id: IdReglage, nom: string): number => {
  const rang = reglage(id).choix.indexOf(EN_ANGLAIS[nom] ?? nom);
  if (rang < 0) throw new Error(`« ${nom} » n'est pas un choix de ${id}`);
  return rang;
};
const regler = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
const auMorceauDe = (id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const pas = (tranche: number, rang: number, valeurs: Partial<Record<IdReglage, number>>): Operation[] =>
  (Object.entries(valeurs) as [IdReglage, number][]).map(([id, valeur]) => regler(tranche, id, valeur, rang));

/** « Bmaj7 » : la fondamentale et la qualité, aux rangs du registre. */
function accordNomme(nom: string): { fondamentale: number; qualite: number } {
  const m = /^([A-G]#?)(.*)$/.exec(nom);
  if (m === null) throw new Error(`accord illisible : ${nom}`);
  return {
    fondamentale: rangDe('accord.fondamentale', m[1] ?? ''),
    qualite: rangDe('accord.qualite', m[2] === '' ? 'maj' : (m[2] ?? '')),
  };
}

/** Le morceau des maquettes : « Démo », 124 à la noire, en B majeur. */
export function morceauDesMaquettes(sons: SonsDuMorceau): Projet {
  const h = new Historique(projetNeuf('Démo'), false);
  const faire = (...operations: Operation[]): void => {
    for (const o of operations) h.faire(o);
  };
  const [tonique = '', mode = ''] = donnees.tonalite.split(' ');
  const rangDuMode = reglage('morceau.mode').choix.indexOf(EN_ANGLAIS[mode] ?? mode);

  // Le morceau et sa progression
  faire(
    auMorceauDe('morceau.tempo', Number(donnees.tempo.replace(',', '.'))),
    auMorceauDe('morceau.tonique', rangDe('morceau.tonique', tonique)),
    auMorceauDe('morceau.mode', Math.max(rangDuMode, 0)),
    auMorceauDe('morceau.nb_accords', donnees.accords.length),
  );
  for (const [rang, a] of donnees.accords.entries()) {
    const { fondamentale, qualite } = accordNomme(a.nom);
    faire(
      auMorceauDe('accord.fondamentale', fondamentale, rang),
      auMorceauDe('accord.qualite', qualite, rang),
      auMorceauDe('accord.duree', a.duree_temps, rang),
    );
  }

  // Les sons, leurs macros, leur tranche
  for (const [tranche, id] of SONS_DU_MORCEAU.entries()) {
    const dit = donnees.sons[tranche];
    faire(chargerSon(h.projet, tranche, id, sons[id]));
    for (const [rang, macro] of (dit?.macros ?? []).entries()) {
      faire(
        { op: 'nommer', cible: { quoi: 'macro', tranche, rang }, nom: macro.nom },
        regler(tranche, 'macro.valeur', macro.valeur, rang),
      );
    }
    faire(
      regler(tranche, 'tranche.volume', donnees.volumes_db[tranche] ?? 0),
      regler(tranche, 'tranche.pano', PANOS[tranche] ?? 0),
      regler(tranche, 'tranche.envoi_echo', donnees.echos[tranche] ?? 0),
      regler(tranche, 'tranche.envoi_reverbe', donnees.reverbes[tranche] ?? 0),
    );
  }

  // Les accords plaqués : un motif d'une mesure, qui tourne
  faire(regler(0, 'motif.longueur', 16));
  for (const a of donnees.accords_pas.filter((x) => x.pas < 16)) {
    faire(...pas(0, a.pas, { 'pas.actif': 1, 'pas.duree': a.duree, 'pas.velocite': velociteDe(a.force) }));
  }
  // La basse : le degré de chaque pas dans l'accord
  faire(regler(1, 'motif.longueur', 64));
  for (const n of donnees.basse.notes) {
    faire(
      ...pas(1, n.pas, {
        'pas.actif': 1,
        'pas.degre': rangDe('pas.degre', n.degre),
        'pas.duree': n.duree,
        'pas.velocite': velociteDe(n.force),
      }),
    );
  }
  // L'arpège : il monte sur deux octaves, tous les pas sauf deux par mesure, le premier de chaque temps plus fort
  faire(
    regler(2, 'motif.longueur', 64),
    regler(2, 'motif.sens', rangDe('motif.sens', donnees.arpege.sens)),
    regler(2, 'motif.octaves', donnees.arpege.octaves),
  );
  for (let p = 0; p < 64; p++) {
    if (donnees.arpege.pas_muets_par_mesure.includes(p % 16)) continue;
    faire(...pas(2, p, { 'pas.actif': 1, 'pas.velocite': velociteDe(p % 4 === 0 ? 1 : 0.72) }));
  }
  // La mélodie : les huit notes de la gamme depuis B3
  faire(regler(3, 'motif.longueur', 64));
  const gamme = GAMMES[Math.max(rangDuMode, 0)] ?? [];
  for (const n of donnees.melodie.notes) {
    const note = SI_3 + 12 * Math.floor(n.rangee / 7) + (gamme[n.rangee % 7] ?? 0);
    faire(
      ...pas(3, n.pas, { 'pas.actif': 1, 'pas.note': note, 'pas.duree': n.duree, 'pas.velocite': velociteDe(n.force) }),
    );
  }
  // La batterie : huit fûts
  faire(regler(BATTERIE, 'motif.longueur', 64));
  for (const [fut, f] of donnees.batterie.entries()) {
    for (const frappe of f.frappes) {
      faire(
        ...pas(BATTERIE, fut * 64 + frappe.pas, {
          'frappe.actif': 1,
          'frappe.velocite': velociteDe(frappe.force),
        }),
      );
    }
  }

  // Les scènes : leur nom, leur durée, ce qui y joue
  faire(auMorceauDe('morceau.nb_scenes', donnees.scenes.length));
  for (const [rang, scene] of donnees.scenes.entries()) {
    const jouent = Object.values(scene.jouent);
    faire(
      { op: 'nommer', cible: { quoi: 'scene', rang }, nom: scene.nom },
      auMorceauDe('scene.cycle', scene.mesures, rang),
      ...SCENES.map((id, colonne) => auMorceauDe(id, jouent[colonne] ?? 1, rang)),
      ...FUTS_DE_SCENE.map((id, k) => auMorceauDe(id, jouent[SCENES.length + k] ?? 1, rang)),
    );
  }
  return h.projet;
}
