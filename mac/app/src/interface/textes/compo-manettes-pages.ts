// TakoTakt Atelier : les mots des pages Contrôleurs de la fenêtre à deux modes (feuilles/manettes/compo/, planches
// compo/CompoDuo, CompoApc et CompoMinilab). Chaque phrase dit un rôle de modele/manettes/compo/ : là où une planche
// dit autre chose que le rôle, c'est le rôle qu'on écrit. Les onglets, les noms
// imprimés, les réglages, le dernier message sont dans manettes-pages.ts.

export const COMPO_MANETTES = {
  choisie: 'Selected track',

  /** Les commandes nommées dans une phrase. Celles qui sont imprimées sur l'APC viennent de son profil. */
  touches: {
    unPas: 'a step',
    uneTouche: 'a key',
    uneMolette: 'a knob',
    laMolette: 'the main knob',
    placeLibre: 'free slot',
    unePiste: 'a track',
    piste: 'track',
    pad: 'pad',
    padTenu: 'held pad',
    pads: 'pads',
    touche: 'key',
    molette: 'knob',
    leClavier: 'the keyboard',
    huitMolettes: '8 knobs',
    padsA: 'pads A',
    padsB: 'pads B',
    quatreFaders: '4 faders',
    shift: 'Shift',
    pad7: 'pad 7 ●',
    aDroite: 'right side',
    /** Les flèches, pour qui ne les voit pas. */
    gauche: 'Left arrow',
    droite: 'Right arrow',
    haut: 'Up arrow',
    bas: 'Down arrow',
  },

  duo: {
    titre: 'The APC writes and runs the tracks. The MiniLab plays and adjusts the sound.',
    sous: 'One track is selected, the same everywhere: on screen, on the pads, under your fingers.',
    apc: {
      pas: ['The pads: the grid', 'Eight steps of the selected track, its rows. A pad adds or removes.'],
      notes: ['The pads: notes', 'The scale, one octave per row. Drums: one column per drum.'],
      scenes: ['The pads: scenes', 'One row per scene, one column per track. A pad: it plays there, or not.'],
      bas: ['Bottom: the tracks', 'A button picks its track. A free slot: one more track.'],
      basLive: ['Bottom: mute', 'A button mutes its track, or unmutes it.'],
      droite: ['Right: what you do to them', 'Held, with a track: mute, solo, clear. Alone: undo, ●, play.'],
      droiteLive: ['Right: the scenes', 'A button launches its row’s scene. With Shift: what is printed.'],
      shift: ['Shift', 'Arrows move the grid. Volume, Pan, Send, Device: what the faders set.'],
      shiftLive: ['Shift', 'Volume, Pan, Send, Device: what the faders set.'],
      faders: ['The nine faders', 'The volumes of the eight tracks, then the master.'],
    },
    minilab: {
      clavier: ['The keyboard', 'Plays the selected track. ● captures what was just played.'],
      clavierMelodie: ['The keyboard', 'Always plays Melody. ● captures what was just played.'],
      molettes: ['The eight knobs', 'The eight macros of the sound.'],
      centrale: ['The main knob and screen', 'Turn: another sound. With Shift: another track.'],
      pads: ['The eight pads', 'A: eight effects to hold. B: the scenes.'],
      faders: ['The four faders', 'Filter, echo, reverb, distortion.'],
      shift: ['Shift + a pad', 'Compo or Live, stop, play, ●, tap.'],
    },
    mains: 'Both hands',
    /** Deux de ces gestes tiennent un pas, et une piste de plus se demande en Compo. */
    mainsLive: 'Both hands, in Compo',
    gestes: {
      note: ['Hold a step, play a note', 'The step takes the note and its velocity.'],
      verrou: ['Hold a step, turn a knob', 'The setting applies to this step only.'],
      piste: ['One more track', 'Turn to choose its kind, press to create it, turn again to choose its sound.'],
      couper: ['Mute, without changing mode', 'MUTE held, the bottom buttons mute and unmute; released, they select.'],
    },
  },

  apc: {
    titre: 'APC mini: the grid and the tracks',
    sous: 'Each button does what is written below it. Hold a right button, press a track: nothing changes mode.',
    sousLive: 'In Live, the pads are the scenes and the right buttons launch them. With Shift: what is printed.',
    chaque: 'Each button',
    dessous: 'its role, and what is printed below',
    droite: ['Clear', 'Solo', 'Mute', 'Capture ●', 'Choose', 'Steps', 'Notes', 'Play, stop'],
    sansScene: '—',
    bas: ['Volumes', 'Pans', 'Sends', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +'],
    lesPistes: 'the tracks',
    lesPistesLive: 'mute',
    avecShift: 'with Shift',
    vues: {
      titre: 'Two views for the pads',
      pas: ['Steps', 'Eight steps, the track’s rows.'],
      notes: ['Notes', 'Without a keyboard: the scale, one octave per row.'],
    },

    groupes: {
      pistes: 'Tracks',
      faders: 'Faders',
      ecrire: 'Writing',
      suite: 'Right away',
      scenes: 'Scenes',
    },

    choisir: ['Choose it', 'Grid, sound and keyboard follow.'],
    nouvelle: ['One more track', 'Its kind and sound: with the main knob.'],
    couper: ['Mute, unmute', 'MUTE held: several at once.'],
    seule: ['Solo', ''],
    garde: ['Mute with one finger', 'Until SELECT. Same with SOLO.'],
    vider: ['Clear its pattern', 'Already empty: remove the track.'],
    volumes: ['Volumes, pans', ''],
    envois: ['Sends, or the eight macros', 'A fader picks up as it passes.'],

    poser: ['Add, remove a step', ''],
    effacer: ['Clear a step', 'Its locks go with it.'],
    note: ['Its note and velocity', ''],
    verrou: ['A lock', 'Applies to this step only.'],
    plusieurs: ['Select several steps', 'To adjust them together.'],
    page: ['The eight-step page', 'At the end: double (64 at most).'],
    octave: ['Change octave', ''],
    fut: ['Mute a drum', 'A pad of its row.'],
    lesVues: ['Pads: steps, or notes', 'Both views, on the left.'],

    annuler: ['Undo', 'On release. With Shift: redo.'],
    garder: ['Capture what was played', ''],
    lire: ['Play, stop', ''],

    /** En Live, les boutons du bas coupent déjà. */
    live: {
      couper: ['Mute, unmute', 'A bottom button: its track goes silent, or comes back.'],
      seule: ['Solo', 'The bottom buttons solo, until Shift and SELECT.'],
      case: ['Add, remove a track', 'One row per scene, one column per track.'],
      lancer: ['Launch the scene', 'The one on its row.'],
      ecrire: ['Back to writing', 'Back to Compo, on its steps or notes.'],
      refaire: ['Redo', ''],
    },
  },

  minilab: {
    titre: 'MiniLab 3: the instrument',
    sous: 'It plays the selected track, chooses and adjusts its sound, and holds the live.',
    rangees: { a: 'Pads A: eight effects to hold', b: 'Pads B: the scenes', shift: 'Shift + a pad' },
    avecShift: ['Arp', 'Pads A, B', 'Program', 'Compo, Live', 'Stop', 'Play', 'Capture ●', 'Tap'],
    pasDeScene: '—',
    /** Sur son écran, pendant qu'on demande une piste de plus (avec la sorte que montre la molette). */
    nouvellePiste: (place: number) => `Track ${place}`,

    groupes: { jouer: 'Play', son: 'The sound', live: 'The live, even in Compo' },
    clavier: ['Plays the selected track', 'Drums selected: eight white keys, eight drums.'],
    clavierMelodie: ['Always plays Melody', 'Set that way, on the Settings page.'],
    garder: ['Capture what you just played', 'Nothing to arm first: the loop runs, you play, then you capture.'],
    note: ['A step’s note', 'The pad is on the APC.'],
    macros: ['The eight macros', 'No value jumps when you change track.'],
    son: ['Turn: hear the next sound', 'In the loop. Press: keep it.'],
    piste: ['Another track', 'Its name and sound on the screen.'],
    effets: ['Eight effects, while held', 'The harder you press, the stronger.'],
    scenes: ['The scenes', 'A pad launches its scene.'],
    faders: ['Filter, echo, reverb, distortion', 'On the whole song. At the bottom, they do nothing.'],
  },
} as const;
