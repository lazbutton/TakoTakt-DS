// Où sont les écrans de la V1. Les cinq lignes du Pupitre, avec une ligne SOUND rangée comme le son : ce qui le fait, puis ce
// qui le change. Un clic sur la molette de gauche passe de SOUND à LIVE ; tenue, elle montre tout le plan (`metro.js`).
import { MODES as AVANT, EFFETS as E, VUES as V, CARTONS as C, MOMENTS as Q, PIEUVRE as P, HORS_PAGES as X } from '../ecrans-trait/pages.js';
const p = (nom, f) => ({ nom, f }), ligne = (nom) => AVANT.find((m) => m.nom === nom);
export const MODES = [
  { nom: 'SOUND', pages: [p('PICK', 'ciel'), p('MORPH', 'mime'), p('TUNE', 'boulier'), p('SOURCE', 'spirographe'), p('TABLE', 'kaleidoscope'), p('TONE', 'iris'), p('ENV', 'montagnes'), p('LFO', 'bateau'), p('LINK', 'marionnette'), p('VOICE', 'patineur'), p('BODY', 'diapason'), p('EFFECTS', 'lampions')],
    kit: [p('PICK', 'verres'), p('SAMPLE', 'ciseaux'), p('KIT', 'parapluie'), p('HIT', 'goutte'), p('TAIL', 'ronds'), p('EFFECTS', 'lampions')] },
  ligne('STEPS'), ligne('MIX'),
  { nom: 'LIVE', pages: [p('EFFECTS', 'mobile'), p('HOLD', 'ruban'), p('HOLD 2', 'ruban2'), p('MORPH', 'mime'), p('SCENES', 'roue'), p('TRACKS', 'bras-pistes'), p('VIEW', 'aurore')] },
  ligne('SONG'),
];
export const EFFETS = E, VUES = V, CARTONS = C, MOMENTS = Q, PIEUVRE = P, HORS_PAGES = X;
/** L'écran de chaque effet d'une piste, dans l'ordre des choix de `lampions` ; `dose` et `part` : les molettes que AMOUNT et MIX y mènent. */
export const CHAINE = [null, { f: 'ricochets', dose: 1, part: 3 }, { f: 'pissenlit', dose: 1 }, { f: 'cathedrale', dose: 1, part: 3 }, { f: 'poissons', dose: 2, part: 3 }, { f: 'eventail', dose: 1, part: 3 }, { f: 'lune', dose: 2, part: 3 }, { f: 'arbres', dose: 0 }, { f: 'cafe', dose: 1 }, { f: 'diable', dose: 0 }, { f: 'porte', dose: 0 }, { f: 'accordeon', dose: 1 }, { f: 'herisson', dose: 1, part: 3 }, { f: 'colline', dose: 0, part: 3 }];
