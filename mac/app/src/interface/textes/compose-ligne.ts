// La ligne sous la règle d'accords, VARY, le dé et ce qu'ARRANGE dit de lui (S827), en capitales. IDEA, PATTERN, SELECT, KEEP,
// ANOTHER et BACK gardent leurs mots (bras-pas.ts, bureau-harmonie.ts, bureau-grille.ts).
import type { oreille } from '../../modele';

export const LIGNE = {
  varier: 'VARY',
  de: 'DICE',
  /** Ce que le dé tire, dans l'ordre de ses mots. */
  des: {
    rythme: 'RHYTHM',
    accords: 'CHORDS',
    effets: 'EFFECTS',
    section: 'SECTION',
  } satisfies Record<oreille.SorteDeDe, string>,
  fermer: 'CLOSE',
  garder: 'KEEP',
  autre: 'ANOTHER',
  revenir: 'BACK',
  /** Ce que la proposition change de plus que la section qu'on regarde. */
  avec: (noms: readonly string[]): string => `ALSO IN ${noms.join(' + ')}`,
  partout: 'IN EVERY SECTION',
  /** La même, là où la place manque. */
  partoutCourt: 'EVERY SECTION',
  /** Une boucle attrapée remplace celle du bras, dans toutes ses sections. */
  attraper: 'CATCH · EVERY SECTION',
  /** ARRANGE : ce que sa carte ne dit pas. */
  arranger: 'KEEP OR GO BACK, ABOVE',
  roule: 'A ROLL LEADS TO THE DROP',
  sansKit: 'NO DRUMS HERE, SO NO ROLL',
  sansPlace: 'NO ROOM FOR A ROLL BEFORE THE DROP',
  /** Rien à proposer, et pourquoi. */
  muet: 'SILENT HERE',
  rien: 'NOTHING TO CHANGE',
  personne: 'NOTHING PLAYS HERE',
} as const;
