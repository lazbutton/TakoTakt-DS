// Ce que dit la bulle de ce qu'on touche, et les mots du menu du clic droit (S826). Une cible se reconnaît à son nom, celui que
// lui donne sa zone. Ce qui est un réglage a sa phrase dans compose-aide-reglages.ts. En anglais ; les dessins mettent en
// capitales. Une cible neuve demande sa ligne ici : essais/app/compose-aide.test.ts fait le tour et réclame celles qui manquent.
//
// Une phrase dit ce que c'est, puis le geste s'il ne se devine pas. Elle n'affirme que ce que fait le code aujourd'hui : une
// phrase fausse est pire que pas de phrase.

import type { CommandeMenu } from './menus';

export interface Dit {
  /** La phrase de la bulle. */
  readonly dit: string;
  /** Ce que font son clic, son double clic et son bouton droit, en mots de menu. Sans mot, un clic s'appelle « DO IT » ; il se tait
   * quand elle a mieux à dire (un double clic, un bouton droit) : il ne fait alors que la choisir. */
  readonly clic?: string;
  readonly double?: string;
  readonly droit?: string;
  /** Le raccourci du clic : tel qu'on le lit, ou celui d'une commande du menu de macOS (menus.ts). */
  readonly touche?: string;
  readonly commande?: CommandeMenu;
}

/** Les mots du menu qui servent partout. */
export const MENU = {
  faire: 'DO IT',
  remettre: 'RESET',
  taper: 'TYPE A VALUE',
  entree: 'ENTER',
  suivant: 'NEXT CHOICE',
  jouer: 'PLAY IT ONCE',
  tenir: 'HOLD IT FOR ONE BAR',
  // Un bras.
  ecouter: 'LISTEN TO THIS TRACK ALONE',
  couper: 'MUTE',
  rendre: 'UNMUTE',
  renommer: 'RENAME',
  type: 'CHANGE ITS TYPE',
  copier: 'DUPLICATE',
  oter: 'REMOVE',
  // La grille.
  toutPrendre: 'SELECT ALL',
  copierLesNotes: 'COPY',
  couperLesNotes: 'CUT',
  coller: 'PASTE',
  doubler: 'DOUBLE',
  effacer: 'DELETE THE SELECTION',
  // Une scène.
  lancer: 'LAUNCH',
  monter: 'MOVE UP',
  descendre: 'MOVE DOWN',
  annuler: 'UNDO',
  refaire: 'REDO',
  brasSuivant: 'NEXT TRACK',
  brasAvant: 'PREVIOUS TRACK',
  versLeHaut: 'SCROLL UP',
  versLeBas: 'SCROLL DOWN',
  // Ce que faisait déjà le bouton droit, sans menu.
  point: 'MARK THE SONG AS IT IS NOW',
  revenirAuPoint: 'COME BACK TO THE MARK',
  futMuet: 'MUTE OR UNMUTE THIS DRUM',
  oterIci: 'DELETE WHAT IS HERE',
  viderLePas: 'CLEAR THIS STEP',
  lancerCeBras: 'LAUNCH ONLY THIS',
  caseSuivante: 'WRITE THE NEXT PATTERN HERE',
  toutEcouter: 'LISTEN TO ALL THE TRACKS',
  couperOuRendre: 'MUTE OR UNMUTE',
  ecouterOuTout: 'LISTEN ALONE, OR TO ALL',
  /** Ceux de la grille (bureau/compo/touches.ts), et le double clic. */
  touches: {
    copier: 'CMD C',
    couper: 'CMD X',
    coller: 'CMD V',
    doubler: 'CMD D',
    toutPrendre: 'CMD A',
    effacer: 'BACKSPACE',
    deux: '2 CLICKS',
  },
} as const;

/** Les huit molettes d'un son, sous leurs noms (modele/huit.ts). Elles ne mènent pas toutes la même chose d'un son à l'autre :
 * la phrase dit ce qu'on entend, pas le réglage qu'elles tournent. */
export const HUIT = {
  instrument: {
    Cutoff: 'Opens or closes the sound. To the left it is darker.',
    Reso: 'Makes the sound ring and whistle where the filter cuts.',
    Drive: 'Pushes the sound until it thickens and distorts.',
    Noise: 'Adds or removes breath in the sound.',
    Vibrato: 'Makes the sound waver.',
    Decay: 'Makes the sound shorter or longer.',
    Width: 'Spreads the sound between left and right.',
    Space: 'Puts the sound further away, in an echo or a reverb.',
  },
  kit: {
    Tune: 'Moves the whole kit lower or higher.',
    Tone: 'Makes the whole kit darker or brighter.',
    Drive: 'Pushes the whole kit until it thickens and distorts.',
    Noise: 'Adds or removes noise in the whole kit.',
    Snap: 'Softens or sharpens the start of every hit.',
    Decay: 'Makes every hit shorter or longer.',
    Width: 'Spreads the kit between left and right.',
    Space: 'Puts the kit further away, in an echo or a reverb.',
  },
} as const;
/** KNOBS, dans LIVE : les mêmes, pour tous les bras à la fois. */
export const TOUS = 'Turns this knob on every track that has it, each from where it was.';

/** Ce que font les réglages qui ne sont pas au registre, ou qu'une page mène à sa façon : leur nom, sans « réglage ». */
export const A_PART: Readonly<Record<string, string>> = {
  'live.energie': 'Adds or removes drum hits right now. It is not written in the song.',
  'mix.coupe': 'Takes the lows out of this track, below this frequency.',
  'mix.pompe': 'This track dips each time the kick plays.',
  'mix.bande1': 'Raises or lowers the lows of the whole song.',
  'mix.bande2': 'Raises or lowers the low mids of the whole song.',
  'mix.bande3': 'Raises or lowers the high mids of the whole song.',
  'mix.bande4': 'Raises or lowers the highs of the whole song.',
  'mix.colle': 'Holds the whole song together: its loud parts are turned down a little.',
  'mix.poussee': 'Pushes the whole song up against its ceiling, to make it louder.',
  'sound.niveau': 'How loud this drum is in the kit.',
  tranche: 'Which of the eight slices of the loop this step plays.',
  place: 'Where this scene comes in the song.',
  VARY: 'Changes the sound a little. Each step is another version.',
  BLEND: 'Mixes this sound with the one you had.',
  vers: 'What this movement drives.',
  quantite: 'How far this movement goes.',
};

/** Les bandes, selon le bras : les mêmes gestes n'y font pas la même chose. */
export const GRILLE = {
  note: 'Click to write a note, and drag to make it longer. Drag a note to move it, click it again to remove it.',
  degre: 'Click to write a note of the chord. Drag a note to move it, click it again to remove it.',
  accord: 'Click to write a step, higher is stronger. Drag it up or down to change how strong it is.',
  tranche: 'Click to play a slice here, higher is stronger. Drag it up or down to change how strong it is.',
  kit: 'Click to add a hit, click it again to remove it. Drag a hit down to soften it.',
} as const;

/** Par leur nom exact. */
export const EXACTS: Readonly<Record<string, Dit>> = {
  // --- La carte du tour (bureau/tour/, S829) -------------------------------------------------------------------------
  'skip the tour': {
    dit: 'Leaves the tour. Your song comes back, and the Help menu starts it again.',
    clic: 'LEAVE THE TOUR',
  },
  'back to my song': { dit: 'Ends the tour. Your song comes back as you left it.', clic: 'GO BACK' },
  // --- La barre ------------------------------------------------------------------------------------------------------
  COMPOSE: { dit: 'Where you write the song, section by section.', clic: 'GO THERE', commande: 'composer' },
  COMPO: { dit: 'Where you write what each track plays.', clic: 'GO THERE', commande: 'composer' },
  SOUND: { dit: 'Where you shape the sound of a track.', clic: 'GO THERE', commande: 'sculpter' },
  MIX: { dit: 'Where you balance the tracks.', clic: 'GO THERE', commande: 'mixer' },
  LIVE: { dit: 'Where you launch scenes and play with the sound.', clic: 'GO THERE', commande: 'jouer' },
  'le morceau': { dit: 'The name of the song. Click to open another, or start a new one.', clic: 'OPEN THE SONGS' },
  lecture: { dit: 'Plays or stops the song.', clic: 'PLAY OR STOP', touche: 'SPACE' },
  tempo: { dit: 'The speed of the song, in beats per minute. Drag it up or down.', double: 'RESET TO 120' },
  REC: { dit: 'Writes what you play and what you turn into the song.', clic: 'RECORD OR STOP' },
  CAPTURE: { dit: 'You just played something without REC. Click to write it anyway.', clic: 'WRITE WHAT I PLAYED' },
  'return point': {
    dit: 'Click to mark the song as it is now. Click again to come back to it.',
    droit: MENU.point,
  },
  défaire: { dit: 'Takes back your last change.', clic: 'UNDO', commande: 'annuler' },
  refaire: { dit: 'Puts back the change you just took back.', clic: 'REDO', commande: 'refaire' },
  charge: { dit: 'How hard this Mac is working. Click to see which track costs the most.', clic: 'SHOW THE DETAIL' },
  'la tonalité': { dit: 'The key and the scale of the song.', clic: 'CHANGE THE KEY' },
  LOOP: { dit: 'The section you hear plays again and again.', clic: 'LOOP THE SECTION' },
  SONG: { dit: 'The song goes on from one section to the next.', clic: 'PLAY THE WHOLE SONG' },
  CLICK: { dit: 'A metronome while the song plays. It is never part of the song.', clic: 'TURN IT ON OR OFF' },

  // --- Les bras ------------------------------------------------------------------------------------------------------
  elle: { dit: 'One arm for each track. Click an arm to choose its track.' },
  'ajouter un bras': { dit: 'Adds a track: chords, bass, arp, melody, drums or a loop.', clic: 'ADD A TRACK' },
  TYPE: { dit: 'Changes what this track plays: chords, a bass, an arp, a melody, drums.', clic: 'CHANGE ITS TYPE' },
  NAME: { dit: 'Gives this track a name.', clic: 'RENAME' },
  SOLO: { dit: 'Plays this track alone.', clic: 'LISTEN ALONE, OR TO ALL' },
  REMOVE: { dit: 'Removes what you chose.', clic: 'REMOVE' },
  COPY: { dit: 'Copies what you chose.', clic: 'COPY' },

  // --- Écrire --------------------------------------------------------------------------------------------------------
  hauteurs: { dit: 'Click a note to hear it. Drag to see higher or lower notes.', clic: 'HEAR THIS NOTE' },
  fûts: { dit: 'Click a drum to hear it and to choose it.', droit: MENU.futMuet },
  forces: { dit: 'How hard each step is played. Draw across to change them.' },
  'carte de la phrase': { dit: 'The whole pattern. Drag the lit part to see another bar.', clic: 'GO HERE', double: 'SHOW THE WHOLE PATTERN' }, // prettier-ignore
  'toute la phrase': { dit: 'Shows the whole pattern at once.', clic: 'SHOW THE WHOLE PATTERN' },
  'choisir le filigrane': {
    dit: 'Chooses which other track you see behind this one.',
    clic: 'CHOOSE THE TRACK BEHIND',
  },
  filigrane: { dit: 'The track you see behind this one. Click to write in it.', clic: 'GO TO THAT TRACK' },
  'montrer les forces': { dit: 'Shows or hides how hard each note is played, under the grid.', clic: 'SHOW OR HIDE' },
  'remettre un filigrane': { dit: 'Shows another track behind this one.', clic: 'CHOOSE THE TRACK BEHIND' },
  'derrière aucun': { dit: 'Shows nothing behind this track.', clic: 'SHOW NOTHING BEHIND' },
  'les autres lettres': { dit: 'Shows the four other patterns of this track.', clic: 'SHOW THE OTHERS' },
  vider: { dit: 'Removes every note of this pattern.', clic: 'CLEAR THE PATTERN' },
  IDEA: { dit: 'Proposes something for this bar. Nothing is written until you keep it.', clic: 'PROPOSE AN IDEA' },
  VARY: { dit: 'Changes this pattern a little. Nothing is written until you keep it.', clic: 'PROPOSE A VARIATION' },
  DICE: { dit: 'Throws the dice for a rhythm, chords, effects or a section.', clic: 'OPEN OR CLOSE' },
  RHYTHM: { dit: 'Proposes a rhythm by chance. Nothing is written until you keep it.', clic: 'THROW' },
  CHORDS: { dit: 'Proposes chords by chance, in the key. Nothing is written until you keep them.', clic: 'THROW' },
  EFFECTS: { dit: 'Proposes a chain of effects by chance. Nothing is written until you keep it.', clic: 'THROW' },
  SECTION: { dit: 'Proposes a new section by chance. Nothing is written until you keep it.', clic: 'THROW' },
  CLOSE: { dit: 'Closes this.', clic: 'CLOSE' },
  ARRANGE: {
    dit: 'Proposes a whole song from this section. Nothing is written until you keep it.',
    clic: 'PROPOSE A SONG',
  },
  'une section de plus': { dit: 'Copies this section right after itself.', clic: 'DUPLICATE THE SECTION' },
  'la séparation': { dit: 'Drag up to write on a bigger grid, down to see more of the song.', double: 'RESET' },
  'sous la carte': { dit: 'Drag up to write on a bigger grid, down to see more of the song.', double: 'RESET' },
  'le motif': { dit: 'The speed, the swing and the feel of this pattern.' },
  ANOTHER: { dit: 'Proposes something else.', clic: 'PROPOSE ANOTHER' },
  KEEP: { dit: 'Writes what you hear into the song.', clic: 'KEEP IT' },
  BACK: { dit: 'Drops it and puts back what you had.', clic: 'PUT BACK WHAT I HAD' },
  'previous pattern': { dit: 'The pattern before this one. Nothing is written until you keep it.', clic: 'TRY IT' },
  'next pattern': { dit: 'The pattern after this one. Nothing is written until you keep it.', clic: 'TRY IT' },
  PATTERN: { dit: 'Opens the speed, the swing and the feel of this pattern.', clic: 'OPEN OR CLOSE' },
  SELECT: { dit: 'On: drag in the grid to take several notes. Shift does the same.', clic: 'SELECT, OR WRITE' },
  PASTE: { dit: 'Puts the notes you copied here.', clic: 'PASTE', touche: 'CMD V' },
  CUT: { dit: 'Removes these notes and keeps them to paste elsewhere.', clic: 'CUT', touche: 'CMD X' },
  DOUBLE: { dit: 'Repeats these notes right after themselves.', clic: 'DOUBLE', touche: 'CMD D' },
  DELETE: { dit: 'Removes these notes.', clic: 'DELETE', touche: 'BACKSPACE' },
  DONE: { dit: 'Finishes this and goes back.', clic: 'DONE' },
  'keep step sound': { dit: 'This step has a sound of its own. Click to keep it in your sounds.', clic: 'KEEP THIS SOUND' }, // prettier-ignore
  'tenir un fill': { dit: 'Hold it and the drums play a fill.' },
  'rallumer le bras ici': {
    dit: 'This track is silent in this section. Click to make it play what is written here.',
    clic: 'PLAY IT HERE',
  },
  'écrire l’énergie': { dit: 'Writes the hits the energy added or removed into the pattern.', clic: 'WRITE THEM DOWN' },
  SHUFFLE: { dit: 'Plays the slices of this loop in another order.', clic: 'SHUFFLE' },
  CATCH: { dit: 'Turns the bars you just heard into a loop.', clic: 'CATCH A LOOP' },
  'combien de mesures': { dit: 'How many of the last bars CATCH takes.', clic: 'NEXT LENGTH' },
  'd’où l’attraper': { dit: 'What CATCH takes: everything, or one track.', clic: 'NEXT SOURCE' },
  HITS: { dit: 'How many hits SPREAD shares out as evenly as it can.' },
  OVER: { dit: 'Over how many steps SPREAD shares them out.' },
  TAP: { dit: 'Click in time with a song to find its tempo.', clic: 'TAP' },

  // --- Les accords ---------------------------------------------------------------------------------------------------
  'un accord de plus': { dit: 'Adds a chord after the one you chose.', clic: 'ADD A CHORD' },
  'IN KEY': { dit: 'Shows the seven chords that fit the key of the song.', clic: 'SHOW THEM' },
  'ANY CHORD': { dit: 'Shows every chord, in the key or not.', clic: 'SHOW THEM' },
  LINK: { dit: 'Brings the notes of this chord closer to the chord before it.', clic: 'SMOOTH THE CHANGE' }, // prettier-ignore
  EARLIER: { dit: 'Moves this chord one place earlier.', clic: 'MOVE IT EARLIER' },
  LATER: { dit: 'Moves this chord one place later.', clic: 'MOVE IT LATER' },
  'le poteau': {
    dit: 'Chords that would follow well. Click one to put it in the next place.',
    clic: 'WRITE THE NEXT CHORD',
  },
  'couleur TRIAD': { dit: 'Three notes: the plain chord.', clic: 'USE IT' },
  'couleur 7TH': { dit: 'With a sixth or a seventh on top: softer, jazzier.', clic: 'USE IT' },
  'couleur 9TH': { dit: 'With a ninth or more on top: richer, more open.', clic: 'USE IT' },
  'couleur SUS': { dit: 'Neither major nor minor: a chord that waits.', clic: 'USE IT' },
  'couleur POWER': { dit: 'Two notes, neither major nor minor.', clic: 'USE IT' },

  // --- Le son --------------------------------------------------------------------------------------------------------
  'le dessin du réglage': { dit: 'The drawing of the setting you chose. Drag on it to change it.' },
  'dessin des pas': { dit: 'The steps of this pattern. Click one to choose it.', clic: 'CHOOSE THIS STEP' },
  'son d’avant': { dit: 'Takes the sound before this one, in the same family.', clic: 'PREVIOUS SOUND' },
  'son d’après': { dit: 'Takes the sound after this one, in the same family.', clic: 'NEXT SOUND' },
  'la banque de sons': { dit: 'The sound of this track. Click to choose another.', clic: 'OPEN THE SOUNDS' },
  'tous les réglages': { dit: 'Opens every setting of this sound.', clic: 'OPEN ALL SETTINGS' },
  'rendre les notes': {
    dit: 'Closes the sound and shows the notes again. Esc does it too.',
    clic: 'BACK TO THE NOTES',
  },
  'un effet de plus': { dit: 'Adds an effect at the end of the chain.', clic: 'ADD AN EFFECT' },
  'ajouter un effet': { dit: 'Adds an effect at the end of the chain.', clic: 'ADD AN EFFECT' },
  comparer: { dit: 'Hold it to hear the sound as it was before your changes.' },
  ACCEPT: { dit: 'From now on, compare with the sound as it is.', clic: 'ACCEPT' },
  CLEAR: { dit: 'Removes what you drew on the steps.', clic: 'CLEAR' },
  CANCEL: { dit: 'Closes this without changing anything.', clic: 'CANCEL' },
  'pas à pas': { dit: 'The value of this setting on each step. Draw across to change it.', droit: MENU.viderLePas },
  'mener un réglage': { dit: 'Click it, then click the setting this movement should drive.', clic: 'CHOOSE A SETTING' },
  'accorder au morceau': { dit: 'Tunes this drum to the home note of the song.', clic: 'TUNE IT' },
  'BACK TO MIX': { dit: 'Goes back to MIX.', clic: 'GO BACK' },
  allumer: { dit: 'Turns this effect on or off. Its settings stay.', clic: 'TURN ON OR OFF' },
  changer: { dit: 'Puts something else in its place.', clic: 'CHOOSE ANOTHER' },
  ôter: { dit: 'Takes it out of the chain.', clic: 'REMOVE' },
  'un synthé': { dit: 'Plays this track with one of your plug-in synths.', clic: 'CHOOSE A SYNTH' },
  'une machine': { dit: 'Plays a machine plugged into this Mac with this track.', clic: 'PLAY A MACHINE' },
  'jouer l’entrée': { dit: 'This track becomes what comes in from outside.', clic: 'USE THE INPUT' },
  'allumer l’entrée': { dit: 'Opens the sound input of this Mac.', clic: 'TURN ON THE INPUT' },
  'ôter l’entrée': { dit: 'This track plays its own sound again.', clic: 'REMOVE THE INPUT' },
  'jouer ici': { dit: 'This track plays its own sound again, and not the machine.', clic: 'PLAY HERE' },
  'tirer le filtre': { dit: 'Drag sideways to move the cutoff, up or down to change the resonance.' },
  'qui, la suite': { dit: 'Shows the other settings that move by themselves.', clic: 'SHOW MORE' },

  // --- La banque -----------------------------------------------------------------------------------------------------
  KITS: { dit: 'The kits, ready to play.', clic: 'SHOW THEM' },
  FILES: { dit: 'Your own sound files.', clic: 'SHOW THEM' },
  'le ciel': { dit: 'Each star is a sound of this family. Click one to hear it.', clic: 'HEAR THIS STAR' },
  'les familles': { dit: 'Chooses the family of sounds you see.', clic: 'CHOOSE A FAMILY' },
  'défiler les sons': { dit: 'Scroll to see more sounds.' },
  'défiler les kits': { dit: 'Scroll to see more kits.' },
  'défiler les fichiers': { dit: 'Scroll to see more files.' },
  'le rond': { dit: 'Starts or stops recording what comes in.', clic: 'RECORD OR STOP' },
  'le ruban': { dit: 'What you recorded. Drag its ends to keep only the good part.' },
  'la réglette': { dit: 'Where you are in the list. Drag it to go further.' },
  ORIGINAL: { dit: 'The sound exactly as on the DS.', clic: 'USE IT' },
  PUSHED: { dit: 'The same sound, taken further than the DS can.', clic: 'USE IT' },
  'KEEP IN YOUR SOUNDS': { dit: 'Keeps this sound under YOURS, with a name you choose.', clic: 'KEEP IT' },

  // --- MIX -----------------------------------------------------------------------------------------------------------
  saturation: { dit: 'The song went over its ceiling. Click to clear the light.', clic: 'CLEAR THE LIGHT' },
  'EXPORT THE SONG': { dit: 'Writes the song to an audio file.', clic: 'EXPORT', commande: 'exporter' },
  'ADD THE ECHO': { dit: 'Adds the echo that all the tracks can share.', clic: 'ADD IT' },
  'ADD THE REVERB': { dit: 'Adds the reverb that all the tracks can share.', clic: 'ADD IT' },

  // --- LIVE ----------------------------------------------------------------------------------------------------------
  'une scène de plus': { dit: 'Adds a scene after the last one.', clic: 'ADD A SCENE' },
  'les autres scènes': { dit: 'Shows the next scenes, eight at a time.', clic: 'SHOW THE NEXT ONES' },
  'garder la scène': { dit: 'Writes what you hear now into this scene.', clic: 'KEEP IT IN THE SCENE' },
  'nommer la scène': { dit: 'Gives this scene a name.', clic: 'RENAME' },
  'copier la scène': { dit: 'Makes a copy of this scene, right after it.', clic: 'DUPLICATE' },
  'monter la scène': { dit: 'Moves this scene one place earlier in the song.', clic: 'MOVE UP' },
  'descendre la scène': { dit: 'Moves this scene one place later in the song.', clic: 'MOVE DOWN' },
  'ôter la scène': { dit: 'Removes this scene from the song.', clic: 'REMOVE' },
  'le son de la scène': { dit: 'The tempo of this scene, and the sounds that change only in it.', clic: 'OPEN IT' },
  'la vue': { dit: 'The song, drawn while it plays. Click for another drawing.', clic: 'NEXT DRAWING' },
  surface: { dit: 'Hold and move to play this effect. Let go and the sound comes back.' },
};

/** Sur la carte de COMPOSE : une scène du morceau y est une section. */
export const DANS_COMPOSE: readonly (readonly [nom: RegExp, d: Dit])[] = [
  [/^section \d+$/, { dit: 'A section of the song. Click to write in it, twice to rename it, drag to move it.', clic: 'SHOW IT', double: 'RENAME' }], // prettier-ignore
  [/^case \d+\.\d+$/, { dit: 'What this track plays in this section. Click to write in it, drag it to copy it elsewhere.', clic: 'WRITE IN IT' }], // prettier-ignore
  [/^(mesures|bord) \d+$/, { dit: 'How long this section lasts. Drag its edge to change it, bar by bar.' }],
  [/^valeur \d+$/, { dit: 'The volume of this track. Click to type it.', clic: 'TYPE A VALUE' }],
  [/^accord \d+(, tour \d+)?$/, { dit: 'A chord of this section. Click to change it.', clic: 'OPEN OR CLOSE IT' }], // prettier-ignore
  [
    /^bord de l’accord /,
    { dit: 'Where this chord starts. Drag it to start earlier or later, beat by beat.', clic: 'CHANGE THIS CHORD' },
  ],
  [/^un accord de plus$/, { dit: 'Adds a chord, by cutting another one in two.', clic: 'ADD A CHORD' }],
  [
    /^harmonie \d+$/,
    { dit: 'The chords of this section. Drag them onto another section to share them.', clic: 'SHOW IT' },
  ],
  [/^seulement ici$/, { dit: 'What you change here stays in this section.', clic: 'ONLY HERE' }],
  [/^aussi dans les autres$/, { dit: 'What you change here also changes the sections that share these chords.', clic: 'ALSO THERE' }], // prettier-ignore
  [/^ôter l’accord$/, { dit: 'Removes this chord. The one next to it lasts longer.', clic: 'REMOVE' }],
  [
    /^couper l’accord$/,
    { dit: 'Cuts this chord in two. The second half becomes a chord that follows well.', clic: 'SPLIT' },
  ],
  [/^l’accord ouvert$/, { dit: 'The chord you are changing. Click anywhere else to close it.' }],
  [
    /^la tonalité ouverte$/,
    { dit: 'The key, the scale and the swing of the song. Click anywhere else to close them.' },
  ],
  [/^tous les réglages$/, { dit: 'Opens every setting of this sound in place of the notes, or brings the notes back.', clic: 'OPEN OR CLOSE' }], // prettier-ignore
  [/^la tonalité, sous la barre$/, { dit: 'The key of the song. Click to change it, its scale and its swing, or to tap the tempo.', clic: 'CHANGE THE KEY' }], // prettier-ignore
];

/** Par un motif, quand le nom porte un numéro ou un nom ; le premier qui convient l'emporte. */
export const MOTIFS: readonly (readonly [nom: RegExp, d: Dit])[] = [
  [/^··· \d+$/, { dit: 'What you can do with this track.' }],
  [/^derrière \d+$/, { dit: 'Shows this track behind the one you write.', clic: 'SHOW IT BEHIND' }],
  [/^ligne \d+$/, { dit: 'Click to choose this track, twice to rename it. Drag sideways for its volume, up or down to move it.', clic: 'CHOOSE IT', double: 'RENAME' }], // prettier-ignore
  [/^couper fût \d+$/, { dit: 'Mutes this drum, or brings it back.', clic: 'MUTE OR UNMUTE' }],
  [/^seul fût \d+$/, { dit: 'Plays this drum alone, or all of them again.', clic: 'LISTEN ALONE, OR TO ALL' }],
  [/^couper \d+$/, { dit: 'Mutes this track, or brings it back. Right-click to hear it alone.', clic: 'MUTE OR UNMUTE', droit: 'LISTEN ALONE, OR TO ALL' }], // prettier-ignore
  [/^couper /, { dit: 'Mutes it, or brings it back. Right-click brings every track back.', clic: 'MUTE OR UNMUTE', droit: 'BRING EVERY TRACK BACK' }], // prettier-ignore
  [/^seul /, { dit: 'Plays it alone, or everything again.', clic: 'LISTEN ALONE, OR TO ALL' }],
  [/^tranche /, { dit: 'Click to set it on the right.', clic: 'CHOOSE IT' }],
  [/^volume /, { dit: 'How loud it is in the song. 0 leaves it as it is.', double: 'RESET TO 0 DB' }],
  [/^PAN /, { dit: 'Moves it to the left or to the right.', double: 'RESET TO THE CENTER' }],
  [/^ECHO /, { dit: 'How much of it goes to the echo that all the tracks share.', double: 'RESET TO 0' }],
  [/^REVERB /, { dit: 'How much of it goes to the reverb that all the tracks share.', double: 'RESET TO 0' }],

  [/^section \d+$/, { dit: 'A section of the song, as wide as it lasts. Click to go there.', clic: 'GO THERE' }],
  [
    /^variation [A-H]$/,
    { dit: 'A pattern of this track. Click to play it, in time with the song.', clic: 'PLAY THIS PATTERN' },
  ],
  [/^\d+ mesures$/, { dit: 'How many bars the pattern lasts. Drag to choose its length step by step.', clic: 'USE THIS LENGTH' }], // prettier-ignore
  [/^accord \d+$/, { dit: 'A chord of the song. Click to change it, drag sideways to make it longer.', clic: 'OPEN OR CLOSE IT' }], // prettier-ignore
  [/^degré \d$/, { dit: 'A chord that fits the key. Click to use it here.', clic: 'USE IT' }],
  [/^fondamentale /, { dit: 'The note the chord is built on.', clic: 'USE IT' }],
  [/^sorte /, { dit: 'A kind of chord. Click to use it here.', clic: 'USE IT' }],

  [/^allumer l’effet \d+$/, { dit: 'Turns this effect on or off. Its settings stay.', clic: 'TURN ON OR OFF' }],
  [/^(finir|ouvrir) l’effet \d+$/, { dit: 'Opens the settings of this effect.', clic: 'OPEN ITS SETTINGS' }],
  [/^dose de l’effet \d+$/, { dit: 'How much you hear this effect.', double: 'RESET' }],
  [/^étape fx/, { dit: 'An effect of this track. Click to set it, drag to move it in the chain, or onto another track to copy it.', clic: 'OPEN ITS SETTINGS', double: 'TURN ON OR OFF' }], // prettier-ignore
  [/^étape /, { dit: 'One step in the making of this sound. Click to see its settings.', clic: 'OPEN ITS SETTINGS' }],
  [/^page \d+$/, { dit: 'More settings of this step.', clic: 'OPEN THIS PAGE' }],
  [/^fût /, { dit: 'A drum of the kit. Click to hear it and to set it.', clic: 'CHOOSE THIS DRUM' }],
  [
    /^bouge /,
    { dit: 'Something that can move this setting by itself. Drag to choose how far.', clic: 'LINK OR UNLINK' },
  ],
  [/^but /, { dit: 'A setting this movement drives. Drag to choose how far.' }],
  [/^délier /, { dit: 'This movement no longer drives that setting.', clic: 'UNLINK' }],
  [/^lier /, { dit: 'Click to let the movement drive this setting.', clic: 'LINK IT' }],
  [/^sortie \d+$/, { dit: 'The MIDI output this track plays to.', clic: 'USE THIS OUTPUT' }],
  [/^geste (ajouter)$/, { dit: 'Splits this slice in two.', clic: 'SPLIT' }],
  [/^geste (oter)$/, { dit: 'Joins this slice with its neighbor.', clic: 'JOIN' }],
  [/^geste (parts)$/, { dit: 'Cuts the file into equal slices.', clic: 'CUT EVENLY' }],
  [/^geste (coups)$/, { dit: 'Cuts the file where its hits are.', clic: 'CUT ON THE HITS' }],
  [/^geste (melanger)$/, { dit: 'Plays the slices in another order.', clic: 'SHUFFLE' }],
  [/^faire /, { dit: 'Makes a new sound out of this file.', clic: 'MAKE IT' }],
  [/^effets /, { dit: 'A family of effects.', clic: 'SHOW THEM' }],
  [/^prendre /, { dit: 'Click to use it on this track.', clic: 'USE IT' }],
  [/^voir lfo \d$/, { dit: 'One of the four movements of this sound. Click to see it.', clic: 'SHOW IT' }],
  [/^qui /, { dit: 'A setting that moves by itself. Click to go to it.', clic: 'GO TO IT' }],

  [/^famille FAVORITES$/, { dit: 'The sounds you gave a star.', clic: 'SHOW THEM' }],
  [/^famille RECENT$/, { dit: 'The last sounds you took.', clic: 'SHOW THEM' }],
  [/^famille ALL$/, { dit: 'Every sound this track can play.', clic: 'SHOW THEM' }],
  [/^famille YOURS$/, { dit: 'The sounds you kept.', clic: 'SHOW THEM' }],
  [/^famille FILES$/, { dit: 'Your own sound files.', clic: 'SHOW THEM' }],
  [/^famille /, { dit: 'A family of sounds.', clic: 'SHOW THEM' }],
  [/^mot /, { dit: 'Keeps only the sounds that are like this.', clic: 'ON OR OFF' }],
  [/^son /, { dit: 'Click to hear this sound in the song, twice to take it.', clic: 'TRY IT', double: 'TAKE IT' }],
  [
    /^fichier /,
    {
      dit: 'Click to hear this file on the track. Twice takes it, unless KEYS is on.',
      clic: 'TRY IT',
      double: 'TAKE IT',
    },
  ],
  [/^étoile de /, { dit: 'Keeps this sound in your favorites.', clic: 'ADD OR REMOVE THE STAR' }],
  [/^choisir (?!\d)/, { dit: 'A drum of the kit. Click to choose a sound for it.', clic: 'CHOOSE THIS DRUM' }],
  [/^kit /, { dit: 'Click to hear this kit in the song, twice to take it.', clic: 'TRY IT', double: 'TAKE IT' }],
  [/ de /, { dit: 'The sound of this drum in that kit. Click to hear it.', clic: 'TRY IT' }],

  [/^jouer le fût \d+$/, { dit: 'Click to hear this drum. Lower on the pad is stronger.' }],
  [/^jouer la tranche \d+$/, { dit: 'Click to hear this slice of the loop. Lower is stronger.' }],
  [/^jouer le degré \d+$/, { dit: 'Hold it to play this chord. Lower is stronger.' }],
  [/^touche /, { dit: 'Hold it to play this note. Lower on the key is stronger.' }],

  [/^choisir \d+$/, { dit: 'Click to choose this track.', clic: 'CHOOSE IT' }],
  [
    /^scène \d+$/,
    {
      dit: 'Click to launch this scene, twice to rename it. Stopped, the song will start from it.',
      clic: 'LAUNCH',
      double: 'RENAME',
    },
  ],
  [/^durée \d+$/, { dit: 'How many bars this scene lasts. Drag it up or down.', clic: 'NEXT LENGTH' }],
  [/^case \d+\.\d+$/, { dit: 'What this track plays in this scene. Click to launch only this, or to change it when stopped.', droit: MENU.caseSuivante }], // prettier-ignore
  [/^départ 0$/, { dit: 'A scene you launch starts at the next bar.', clic: 'USE THIS' }],
  [/^départ 1$/, { dit: 'A scene you launch starts on the next group of 4 bars.', clic: 'USE THIS' }],
  [/^départ 2$/, { dit: 'A scene you launch starts when the one that plays ends.', clic: 'USE THIS' }],
  [/^départ 3$/, { dit: 'A scene you launch starts on the next group of 8 bars.', clic: 'USE THIS' }],
  [/^geste FILTER$/, { dit: 'The pad closes the sound to the left, and thins it out to the right.', clic: 'USE IT' }],
  [/^geste ECHO$/, { dit: 'The pad throws the song into an echo. Higher repeats more.', clic: 'USE IT' }],
  [/^geste CRUSH$/, { dit: 'The pad roughens the sound, more to the right and higher.', clic: 'USE IT' }],
  [
    /^geste SPACE$/,
    { dit: 'The pad puts the song in a big room. Longer to the right, more when higher.', clic: 'USE IT' },
  ],
  [/^geste KNOBS$/, { dit: 'Shows eight knobs that turn all the tracks together.', clic: 'USE THEM' }],
  [/^molette /, { dit: TOUS, double: 'PUT EVERY TRACK BACK' }],
  [
    /^viser \d+$/,
    { dit: 'Click to choose the tracks the pad touches. None chosen: all of them.', clic: 'TOUCH IT, OR NOT' },
  ],
  [/^tenir BREAK$/, { dit: 'While you hold it, the kicks and the bass track stop.' }],
  [/^tenir ROLL$/, { dit: 'While you hold it, the snare plays on every step.' }],
  [/^tenir FREEZE$/, { dit: 'While you hold it, the last instant goes round and round.' }],
  [/^tenir CHOP$/, { dit: 'While you hold it, the song is chopped in time.' }],
  [/^tenir BITS$/, { dit: 'While you hold it, the song sounds crushed, like an old sampler.' }],
  [/^tenir FLANGER$/, { dit: 'While you hold it, a jet sweeps through the song.' }],
  [/^tenir GRAINS$/, { dit: 'While you hold it, the last moments break into pieces.' }],
  [/^tenir INFINITE$/, { dit: 'While you hold it, what has just played goes into an echo that does not end.' }],
];

/** Les deux gestes de la souris qu'on ne devine pas : SETTINGS › SHORTCUTS les dit. */
export const GESTES = [
  ['REST THE MOUSE', 'SAYS WHAT THIS DOES'],
  ['RIGHT CLICK', 'WHAT YOU CAN DO HERE'],
] as const;
