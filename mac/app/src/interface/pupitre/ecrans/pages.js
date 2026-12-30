// Où sont les écrans : cinq modes, leurs pages dans l'ordre, et le fichier de chacune. `kit` : la page qui la remplace
// quand la piste choisie est un kit de batterie. Shift et tourner s'y promènent ; `metro.js` en dessine le plan.
export const MODES = [
  { nom: 'SOUND', pages: [{ nom: 'TONE', f: 'iris' }, { nom: 'BODY', f: 'diapason' }, { nom: 'PICK', f: 'ciel' }, { nom: 'SOURCE', f: 'spirographe' }, { nom: 'TABLE', f: 'kaleidoscope' }, { nom: 'ENV', f: 'montagnes' }, { nom: 'LFO', f: 'bateau' }, { nom: 'LINK', f: 'marionnette' }, { nom: 'VOICE', f: 'patineur' }, { nom: 'EFFECTS', f: 'lampions' }],
    kit: [{ nom: 'KIT', f: 'parapluie' }, { nom: 'PICK', f: 'verres' }, { nom: 'SAMPLE', f: 'ciseaux' }, { nom: 'HIT', f: 'goutte' }, { nom: 'TAIL', f: 'ronds' }, { nom: 'EFFECTS', f: 'lampions' }] },
  { nom: 'STEPS', pages: [{ nom: 'NOTES', f: 'oiseaux' }, { nom: 'STEP', f: 'nid' }, { nom: 'CHORDS', f: 'flute' }, { nom: 'ARP', f: 'grenouille' }, { nom: 'PATTERN', f: 'escargot' }],
    kit: [{ nom: 'STEPS', f: 'vague' }, { nom: 'PATTERN', f: 'escargot' }] },
  { nom: 'MIX', pages: [{ nom: '1-4', f: 'bougies' }, { nom: '5-8', f: 'bougies' }, { nom: 'SPACE', f: 'phare' }, { nom: 'MASTER', f: 'plafond' }, { nom: 'ALL', f: 'bras-mixage' }] },
  { nom: 'LIVE', pages: [{ nom: 'EFFECTS', f: 'mobile' }, { nom: 'SCENES', f: 'roue' }, { nom: 'TRACKS', f: 'bras-pistes' }, { nom: 'HOLD', f: 'ruban' }, { nom: 'HOLD 2', f: 'ruban2' }, { nom: 'VIEW', f: 'aurore' }] },
  { nom: 'SONG', pages: [{ nom: 'TIME', f: 'metronome' }, { nom: 'OPEN', f: 'disques' }, { nom: 'ARRANGE', f: 'gue' }, { nom: 'NAME', f: 'plume' }, { nom: 'CLOCK', f: 'coucou' }, { nom: 'SCREEN', f: 'reverbere' }] },
];
/** L'écran de chaque effet : un clic sur SLOT y entre, depuis EFFECTS. Dans l'ordre de l'app ; `prise` pour un plugin. */
export const EFFETS = ['ricochets', 'cathedrale', 'poissons', 'eventail', 'lune', 'papillon', 'ressort', 'toupie', 'anneaux', 'cloche', 'flocon', 'pissenlit', 'cafe', 'arbres', 'cierge', 'ampoule', 'herisson', 'origami', 'colline', 'rideau', 'persienne', 'porte', 'accordeon', 'diable', 'girafe', 'prise'];
/** LIVE · VIEW : des images pures, que la première molette fait défiler. */
export const VUES = ['aurore', 'ville', 'feux', 'aquarium', 'ble', 'orage', 'cerfs-volants', 'voyage', 'fenetre', 'lanternes', 'pont', 'manege'];
/** Une scène commence : son carton, une mesure ou deux. */
export const CARTONS = ['aube', 'sentier', 'echelle', 'plongeoir', 'meteore', 'duvet', 'montgolfiere', 'sommet', 'voilier'];
/** Les annonces : une seconde ou deux, ou tant que ça dure. */
export const MOMENTS = ['yoyo', 'bocal', 'chat', 'lance-yeux', 'pigeon', 'bouteille', 'volcan', 'cactus', 'pieuvre-tape', 'pieuvre-enregistre', 'pieuvre-chut', 'pieuvre-seule', 'pieuvre-encre', 'pieuvre-noeud', 'pieuvre-apprend', 'pieuvre-attend'];
/** La pieuvre partout (`PLAN-3.md`), par familles. */
export const PIEUVRE = {
  bras: ['bras-pistes', 'bras-mixage', 'bras-relance'],
  tablette: ['tablette-joue', 'tablette-chemin', 'tablette-notes', 'tablette-son', 'tablette-accords'],
  joue: ['joue-piano', 'joue-contrebasse', 'joue-harpe', 'joue-trompette', 'joue-violon', 'joue-micro', 'joue-batterie', 'joue-platine'],
  vues: ['vue-danse', 'vue-platines', 'vue-fleur', 'vue-geante', 'vue-surf', 'vue-corde', 'vue-nage', 'vue-funambule', 'vue-chef', 'vue-espace', 'vue-fanfare', 'vue-tunnel'],
  cartons: ['carton-intro', 'carton-verse', 'carton-build', 'carton-compte', 'carton-drop', 'carton-break', 'carton-rise', 'carton-peak', 'carton-outro'],
  annonces: ['annonce-oeuf', 'annonce-pousse', 'annonce-copie', 'annonce-tampon', 'annonce-balai', 'annonce-coffre', 'annonce-refait', 'annonce-bravo', 'annonce-oups', 'annonce-loupe', 'annonce-chapeau', 'annonce-des', 'annonce-etire', 'annonce-cerceau', 'annonce-cymbales', 'annonce-casque', 'annonce-carillon', 'annonce-plateau'],
  veilles: ['veille-dort', 'veille-peche', 'veille-tricot', 'veille-livre', 'veille-the', 'veille-yoga', 'veille-savon', 'veille-peint', 'veille-arrose', 'veille-pot', 'veille-camoufle', 'veille-crepe', 'veille-telescope', 'veille-dominos', 'veille-balancoire', 'veille-toc', 'veille-buee', 'veille-suit'],
  passages: ['passe-encre', 'passe-tire', 'passe-nage', 'passe-essuie', 'passe-page', 'passe-ventouses'],
  allumages: ['allume-encre', 'allume-pelote', 'allume-parachute', 'allume-vitre', 'allume-reveil', 'adieu-lumiere', 'adieu-bulle', 'etape-heure', 'etape-minuit', 'etape-mille'],
};
/** Tout ce qui n'est pas une page : le plan (Shift tenu), l'allumage, l'attente du Mac, le repos, et les quatre familles. */
export const HORS_PAGES = ['metro', 'pieuvre', 'ficelle', 'veille', ...EFFETS, ...VUES, ...CARTONS, ...MOMENTS, ...Object.values(PIEUVRE).flat()];
