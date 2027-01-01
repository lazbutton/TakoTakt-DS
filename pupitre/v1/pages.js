// Où sont les écrans de la V1. Les lieux de l'app, dans son ordre : COMPO, SOUND, MIX, LIVE, et SONG pour le morceau. La
// molette Tako tournée va d'un écran au suivant ; cliquée, elle montre ce qu'il y a derrière (`derriere`), et revient devant.
// Les réglages d'un écran sans dessin sont enfilés sur un fil (`fils.js`) ; leurs noms sont ceux de mac/contrats/reglages.
import { EFFETS as E, VUES as V, CARTONS as C, MOMENTS as Q, PIEUVRE as P, HORS_PAGES as X } from '../ecrans-trait/pages.js';
const p = (nom, f, plus = {}) => ({ nom, f, ...plus }), fil = (nom, ...ids) => ({ nom, f: 'fils', ids }), avec = (page, ...derriere) => ({ ...page, derriere });
/** Prendre ce qui vient de passer, ou ce qui va venir : d'où, combien de mesures, quand on part, et ce qu'on en fait. Un clic le prend. */
const CATCH = fil('CATCH', 'prise.source', 'prise.mesures', 'prise.depart', 'prise.vers');
export const MODES = [
  { nom: 'COMPO',
    pages: [
      avec(p('STEPS', 'oiseaux'), p('STEP', 'nid'), fil('WHEN', 'pas.condition', 'pas.part', 'pas.elan', 'pas.degre')),
      avec(p('PATTERN', 'escargot'), fil('PLAY', 'motif.depart', 'motif.transposition', 'motif.egrenage', 'motif.humain')),
      p('IDEA', 'idee'),
      avec(p('CHORDS', 'flute'), fil('VOICING', 'accord.voicing', 'accord.octave', 'accord.duree', 'morceau.septiemes')),
      p('ARP', 'grenouille'), CATCH],
    kit: [
      avec(p('STEPS', 'vague'), p('STEP', 'nid'), fil('WHEN', 'frappe.condition', 'frappe.elan', 'fut_jeu.longueur', 'fut.groupe')),
      avec(p('PATTERN', 'escargot'), fil('PLAY', 'motif.depart', 'motif.swing', 'fut_jeu.decalage', 'motif.humain')),
      p('IDEA', 'idee'), p('ENERGY', 'parapluie'), CATCH] },
  { nom: 'SOUND',
    pages: [
      avec(p('PICK', 'ciel'), p('MORPH', 'mime')),
      avec(p('TONE', 'iris'), fil('FILTER', 'filtre1.type', 'filtre1.env', 'filtre1.suivi', 'filtre1.velocite'), fil('FILTER 2', 'filtre2.type', 'filtre2.coupure', 'filtre2.reso', 'filtres.routage')),
      avec(p('BODY', 'diapason'), p('VOICE', 'patineur')),
      avec(p('OSC', 'spirographe'), p('TUNE', 'boulier'), p('TABLE', 'kaleidoscope'), fil('SUB', 'melange.sub_octave', 'melange.sub_onde', 'melange.bruit_sorte', 'melange.bruit_frequence')),
      avec(p('ENV', 'montagnes', { env: 0 }), p('FILTER ENV', 'montagnes', { env: 1 }), fil('SHAPE', 'env_ampli.delai', 'env_ampli.palier', 'env_ampli.courbe', 'env_ampli.boucle')),
      avec(p('MOVE', 'bateau'), p('LINK', 'marionnette'), fil('LFO', 'lfo1.depart', 'lfo1.montee', 'lfo1.phase', 'lfo1.lissage')),
      p('FX', 'lampions'), avec(p('MINE', 'fils', { mine: 0 }), p('MINE 2', 'fils', { mine: 4 }))],
    kit: [
      avec(p('PICK', 'verres'), p('SAMPLE', 'ciseaux')),
      avec(p('TONE', 'goutte'), fil('DROP', 'fut_corps.accord', 'fut_corps.chute', 'fut_corps.vitesse', 'fut_corps.fm')),
      avec(p('BODY', 'ronds'), fil('SNAP', 'fut_claque.sorte', 'fut_claque.hauteur', 'fut_claque.duree', 'fut_claque.niveau'), fil('NOISE', 'fut_bruit.sorte', 'fut_bruit.coupure', 'fut_bruit.declin', 'fut_bruit.niveau'), fil('COLOR', 'fut_couleur.saturation', 'fut_couleur.ecrase', 'fut_couleur.graves', 'fut_couleur.aigus')),
      avec(p('FX', 'lampions'), fil('RUMBLE', 'grondement.quantite', 'grondement.coupure', 'grondement.duree', 'grondement.creux')),
      avec(p('MINE', 'fils', { mine: 0 }), p('MINE 2', 'fils', { mine: 4 }))] },
  { nom: 'MIX', pages: [
    avec(p('LEVELS', 'bougies', { de: 0 }), p('LEVELS 5-8', 'bougies', { de: 4 }), p('ALL', 'bras-mixage')), p('SPACE', 'phare'),
    avec(p('EQ', 'arbres', { bras: 'eq' }), p('PUMP', 'accordeon', { bras: 'pompe' })),
    avec(p('ECHO', 'ricochets', { retour: 0 }), p('REVERB', 'cathedrale', { retour: 1 })), avec(p('OUT', 'plafond'), p('GLUE', 'diable', { retour: 2 }))] },
  { nom: 'LIVE', pages: [
    avec(p('ARMS', 'variations', { de: 0 }), p('ARMS 5-8', 'variations', { de: 4 })), p('SCENES', 'roue'),
    avec(p('KNOBS', 'iris', { tous: 0 }), p('KNOBS 2', 'diapason', { tous: 4 })), p('EFFECTS', 'mobile'),
    avec(p('HOLD', 'ruban'), p('HOLD 2', 'ruban2')), avec(p('DRUMS', 'parapluie'), p('FILL', 'bras-relance')),
    avec(p('MINE', 'fils', { mine: 0 }), p('MINE 2', 'fils', { mine: 4 })), p('VIEW', 'aurore', { vue: true })] },
  { nom: 'SONG', pages: [p('TIME', 'metronome'), p('ARRANGE', 'gue'), p('OPEN', 'disques'), p('NAME', 'plume'), p('CLOCK', 'coucou'), p('SCREEN', 'reverbere')] },
];
/** Un son fait d'un sample : ce qui remplace OSC. */
export const SAMPLE = avec(p('SAMPLE', 'ciseaux'), fil('LOOP', 'sample.boucle', 'sample.retour', 'sample.fondu', 'sample.suivi'), fil('GRAINS', 'nuage.lecture', 'nuage.taille', 'nuage.densite', 'nuage.place'), fil('SPRAY', 'nuage.ecart_place', 'nuage.ecart_hauteur', 'nuage.envers', 'nuage.gel'));
/** Un son qui vient d'un plugin, ou d'une machine branchée : ses réglages à lui, quatre par quatre, sur son propre fil (`prise.js`). */
export const PLUGIN = p('PLUGIN', 'prise'), MACHINE = p('MACHINE', 'prise');
/** La dernière de la ligne SOUND : ce qu'on vient de toucher à la souris dans l'app. */
export const SOURIS = p('MOUSE', 'fils', { souris: true });
export const EFFETS = E, VUES = V, CARTONS = C, MOMENTS = [...Q, 'drapeau'], PIEUVRE = P, HORS_PAGES = X;
/** L'écran de chaque effet d'une piste, dans l'ordre des choix de `lampions`. `porte` : les quatre réglages de l'app qu'il mène ; `suite` : les
 *  quatre autres, derrière lui ; `dose` et `part` : celles de ses molettes que AMOUNT et MIX mènent depuis la guirlande. */
const effet = (f, module, porte, dose, part, suite) => { const de = (l) => l.split(' ').map((x) => `${module}.${x}`); return { f, module, porte: de(porte), suite: de(suite), dose, ...(part === null ? {} : { part }) }; };
export const CHAINE = [null,
  effet('ricochets', 'echo', 'temps retour derive melange', 1, 3, 'croise coupe_bas coupe_haut efface'), effet('pissenlit', 'grains', 'taille densite ecart hauteur', 1, null, 'position sens geler melange'),
  effet('cathedrale', 'reverbe', 'lieu taille duree melange', 1, 3, 'avance amorti ondulation coupe_bas'), effet('poissons', 'chorus', 'voix vitesse profondeur melange', 2, 3, 'retard retour stereo synchro'),
  effet('eventail', 'flanger', 'vitesse profondeur retour melange', 1, 3, 'retard stereo forme synchro'), effet('lune', 'phaser', 'etages vitesse profondeur melange', 2, 3, 'frequence retour stereo synchro'),
  effet('arbres', 'egaliseur', 'bande1_gain bande2_gain bande3_gain bande4_gain', 0, null, 'bande1_frequence bande2_frequence bande3_frequence bande4_frequence'), effet('cafe', 'fx_filtre', 'type coupure reso saturation', 1, null, 'vitesse profondeur suiveur melange'),
  effet('diable', 'compresseur', 'seuil taux attaque gain', 0, null, 'relache genou ecoute melange'), effet('porte', 'porte', 'seuil plage tient relache', 0, null, 'attaque hysteresis ecoute melange'),
  effet('accordeon', 'pompe', 'source quantite tient relache', 1, null, 'attaque seuil courbe melange'), effet('herisson', 'distorsion', 'genre gain ton melange', 1, 3, 'forme coupe_bas sortie qualite'),
  effet('colline', 'bits', 'bits frequence gigue melange', 0, 3, 'lissage tremblement gain sortie'), effet('papillon', 'tremolo', 'vitesse profondeur forme melange', 1, 3, 'lissage stereo montee synchro'),
  effet('ressort', 'vibrato', 'vitesse profondeur forme melange', 1, 3, 'montee stereo retard synchro'), effet('toupie', 'rotatif', 'allure elan equilibre melange', 1, 3, 'lent rapide ecart saturation'),
  effet('anneaux', 'anneau', 'frequence onde ecart melange', 0, 3, 'suivi biais coupe_haut sortie'), effet('cloche', 'resonateur', 'sorte note duree melange', 2, 3, 'suivi amorti brillance ecart'),
  effet('flocon', 'gel', 'taille diffusion hauteur melange', 0, 3, 'geler fondu coupe_haut largeur'), effet('cierge', 'exciteur', 'frequence quantite harmoniques air', 1, null, 'graves sous sortie melange'),
  effet('ampoule', 'saturation', 'genre gain biais melange', 1, 3, 'graves aigus sortie qualite'), effet('origami', 'pli', 'gain etages symetrie melange', 0, 3, 'biais aigus sortie qualite'),
  effet('rideau', 'largeur', 'largeur pivot sous decalage', 0, null, 'graves phase sortie melange'), effet('persienne', 'hachoir', 'division motif profondeur melange', 2, 3, 'largeur lissage swing stereo'),
  effet('girafe', 'limiteur', 'gain plafond relache caractere', 0, null, 'anticipation vraie_crete lien melange'), effet('prise', 'plugin', 'bouton1 bouton2 bouton3 bouton4', 0, 3, 'bouton5 bouton6 bouton7 bouton8'),
  { ...effet('arbres', 'multibande', 'graves medium aigus quantite', 3, null, 'temps coupe1 coupe2 montee'), titre: 'MULTI', v: [0, 0, 0, 50] }];
/** Ce que mène chaque molette d'un dessin, par les noms de l'app : pour aller droit au réglage qu'on vient d'y toucher. `osc`, `env`, `lfo` : lequel. */
export const PORTE = {
  ciel: [, , 'sonotheque.varier_ecart', 'ampli.volume'], mime: ['sonotheque.croiser_x', 'sonotheque.croiser_y'],
  iris: ['filtre1.coupure', 'filtre1.reso', 'filtre1.saturation', 'melange.bruit'], diapason: [, 'ampli.longueur'], patineur: ['melange.jeu', 'melange.glisse', 'ampli.velocite', 'ampli.molette'],
  spirographe: ['osc.onde', 'osc.unisson', 'osc.ecart', 'melange.sub'], boulier: ['osc.demi_tons', 'osc.fin', 'melange.osc', 'melange.mode'], kaleidoscope: ['osc.table', 'osc.position', 'osc.torsion', 'osc.quantite'],
  montagnes: ['env.attaque', 'env.declin', 'env.maintien', 'env.relache'], bateau: ['lfo.forme', 'lfo.division'], marionnette: [, , 'fil.quantite', 'fil.courbe'],
  verres: [, 'fut.modele', 'fut_couleur.volume', 'fut_couleur.pano'], goutte: ['fut_huit.accord', 'fut_huit.couleur', 'fut_huit.saturation', 'fut_huit.bruit'], ronds: ['fut_huit.claque', 'fut_huit.declin', 'fut_huit.largeur', 'fut_huit.espace'], ciseaux: ['fut_echantillon.debut', 'fut_echantillon.fin', 'fut_echantillon.sens', 'fut_echantillon.niveau'],
  oiseaux: ['pas.actif', 'pas.note', 'pas.duree', 'pas.velocite'], nid: ['pas.chance', 'pas.roulement', 'pas.decalage', 'pas.glisse'], vague: ['frappe.actif', , 'frappe.velocite', 'frappe.roulement'],
  escargot: ['motif.longueur', 'motif.division', 'motif.swing', 'motif.octave'], flute: ['morceau.nb_accords', 'accord.fondamentale', 'accord.qualite', 'accord.renversement'], grenouille: ['motif.sens', 'motif.octaves', , 'motif.humain'], parapluie: ['motif.energie', 'motif.relance'],
  bougies: ['tranche.volume'], phare: ['tranche.pano', 'tranche.largeur', 'tranche.envoi_echo', 'tranche.envoi_reverbe'], plafond: [, 'general.plafond'], roue: [, 'morceau.depart', 'scene.cycle', 'scene.energie'], metronome: ['morceau.tempo', 'morceau.swing', 'morceau.tonique', 'morceau.mode'], coucou: ['morceau.horloge', 'morceau.envoi_horloge'],
};
/** Ce que l'app a déjà sur ses branches, ou dans son plan (PLAN-POSTS.md), et que ses contrats d'ici n'ont pas encore ; un contrat qui le dit l'emporte. */
const en = (nom, dans, r) => ({ nom: nom.toUpperCase(), n: nom, dans, ...r }), pour = (nom, de, a, repos, u) => en(nom, 'Multi, effect', { de, a, repos, ...(u ? { u } : {}) });
export const EN_COURS = {
  'pas.part': en('Gate', 'Step', { de: 5, a: 100, u: '%', repos: 100 }), 'fut_jeu.decalage': en('Late', 'Drum play', { de: -50, a: 50, u: 'ms', repos: 0 }), 'echo.droite': en('Right', 'Echo, effect', { choix: ['SAME', 'X1/4', 'X1/3', 'X1/2', 'X2/3', 'X3/4', 'X4/3', 'X3/2', 'X2'], repos: 0 }), 'echo.ecart': en('Offset', 'Echo, effect', { de: -5, a: 5, u: '%', repos: 0 }),
  'multibande.quantite': pour('Depth', 0, 100, 50, '%'), 'multibande.graves': pour('Low', -12, 12, 0, 'dB'), 'multibande.medium': pour('Mid', -12, 12, 0, 'dB'), 'multibande.aigus': pour('High', -12, 12, 0, 'dB'), 'multibande.temps': pour('Time', 25, 400, 100, '%'), 'multibande.coupe1': pour('Split 1', 60, 400, 120, 'Hz'), 'multibande.coupe2': pour('Split 2', 1000, 6000, 2500, 'Hz'), 'multibande.montee': pour('Upward', 0, 100, 100, '%'), 'multibande.melange': pour('Mix', 0, 100, 100, '%'), 'multibande.sortie': pour('Output', -24, 24, 0, 'dB'),
  'prise.source': en('From', 'Catch', { choix: ['ALL', 'ARM', 'MIC'], repos: 0 }), 'prise.mesures': en('Bars', 'Catch', { choix: ['FREE', '1', '2', '4', '8'], repos: 2 }), 'prise.depart': en('Start', 'Catch', { choix: ['PAST', 'NOW', 'SOUND', 'BAR'], repos: 0 }), 'prise.vers': en('To', 'Catch', { choix: ['LOOP', 'SAMPLE', 'DRUM', 'CHOP'], repos: 0 }),
};
/** Les noms trop longs pour une molette, sur un fil. */
export const BREFS = { 'KEY TRACK': 'KEY', HUMANIZE: 'HUMAN', VARIATION: 'LETTER', SEVENTHS: '7THS', DIRECTION: 'WAY', FEEDBACK: 'BACK', POSITION: 'PLACE', 'PING-PONG': 'PONG', LOOKAHEAD: 'AHEAD', 'TRUE PEAK': 'PEAK', CHARACTER: 'CHAR', SYMMETRY: 'SYM', PREDELAY: 'PRE', HARDNESS: 'HARD', 'ATK CURVE': 'ATK C', 'OSC MODE': 'MODE', 'DC FILTER': 'DC', 'RANDOM PITCH': 'R PITCH', 'RANDOM PAN': 'R PAN', 'RANDOM LEVEL': 'R LEVEL', 'JUMP SHARE': 'SHARE', REVERSED: 'REV', 'FOLLOW TEMPO': 'FOLLOW', FOLLOWER: 'FOLLOW', DIVISION: 'DIV', POLARITY: 'POLAR', 'SOUNDS ARRIVE': 'ARRIVE', VELOCITY: 'VELO', ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`CONTROL ${n}`, `KNOB ${n}`])) };
