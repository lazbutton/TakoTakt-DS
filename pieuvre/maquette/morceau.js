// Le morceau de démonstration du jeu (`projet_defaut` de `source/coeur/projet.c`), ses mots en anglais, et l'état de la
// maquette : où l'on est, ce qu'on a choisi, ce qui joue. Rien ici ne dessine.

export const PISTES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'];
export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const nomDeNote = (n) => NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 2);   // 60 : C3
/** Les sortes d'accords, dans l'ordre du dessin `flute`. */
export const TYPES = ['MAJ', 'MIN', '7', 'MAJ7', 'MIN7', 'DIM', 'AUG', 'SUS2', 'SUS4', '6', 'ADD9', '9'];
const SUFFIXE = { MAJ: '', MIN: 'm', MAJ7: 'MAJ7', MIN7: 'm7', DIM: 'DIM' }, INTERVALLES = { MAJ: [0, 4, 7], MIN: [0, 3, 7], 7: [0, 4, 7, 10], MAJ7: [0, 4, 7, 11], MIN7: [0, 3, 7, 10], DIM: [0, 3, 6], AUG: [0, 4, 8], SUS2: [0, 2, 7], SUS4: [0, 5, 7], 6: [0, 4, 7, 9], ADD9: [0, 4, 7, 14], 9: [0, 4, 7, 10, 14] };
export const nomAccord = (a) => NOTES[a.fond] + (SUFFIXE[TYPES[a.type]] ?? TYPES[a.type]);
export const notesAccord = (a, base = 59) => INTERVALLES[TYPES[a.type]].map((i) => base - ((base - a.fond) % 12 + 12) % 12 + i);
export const GAMME_MAJEURE = [0, 2, 4, 5, 7, 9, 11];
/** Les sept accords de la tonalité (majeure) : leur degré, leur sorte. */
export const DEGRES = [['I', 0, 0], ['II', 2, 1], ['III', 4, 1], ['IV', 5, 0], ['V', 7, 0], ['VI', 9, 1], ['VII', 11, 5]];

/** Un réglage : ce qu'on lit, ce qu'on écrit. `choix` : une liste ; sinon de `de` à `a`. `dit` : comment il s'écrit. */
const R = (nom, v, o = {}) => ({ nom, v, de: 0, a: 100, ...o });
const hz = (v) => { const f = 60 * 2 ** (v * 0.0869); return f >= 1000 ? `${(f / 1000).toFixed(1)}K` : String(Math.round(f)); };
const signe = (v) => (v > 0 ? `+${v}` : String(v));
const ONDES = ['SAW', 'SQUARE', 'TRI', 'SINE', 'NOISE'];
/** Les quarante réglages d'un son, en cinq groupes de huit (ceux de la piste Accords de la démo). */
function son(nom, o = {}) {
  return {
    nom,
    groupes: [
      [R('OSC 1', o.osc1 ?? 3, { choix: ONDES }), R('OSC 2', o.osc2 ?? 2, { choix: ONDES }), R('SEMI', o.semi ?? 12, { de: -24, a: 24, dit: signe }), R('DETUNE', 0, { de: -50, a: 50, dit: signe }), R('MIX', 15), R('WIDTH', 0), R('GLIDE', 0, { dit: (v) => (v ? String(v) : 'OFF') }), R('MODE', o.jeu ?? 0, { choix: ['POLY', 'MONO', 'LEGATO'] })],
      [R('TYPE', 0, { choix: ['LP', 'HP', 'BP'] }), R('CUTOFF', o.coupure ?? 66, { dit: hz }), R('RESO', o.reso ?? 0), R('ENV', 6, { de: -50, a: 50, dit: signe }), R('KEY', 64, { a: 127 }), R('VEL', 40, { a: 127 }), R('DRIVE', o.drive ?? 0), R('NOISE', o.bruit ?? 18)],
      [R('F ATK', 18, { a: 2000 }), R('F DEC', 160, { a: 2000 }), R('F SUS', 80, { a: 127 }), R('F REL', 78, { a: 2000 }), R('A ATK', o.attaque ?? 38, { a: 2000 }), R('A DEC', 160, { a: 2000 }), R('A SUS', 110, { a: 127 }), R('A REL', 78, { a: 2000 })],
      [R('LFO', 0, { choix: ['SINE', 'TRI', 'SQUARE', 'SAW', 'RANDOM'] }), R('RATE', 38, { dit: (v) => `${(v / 10).toFixed(1)}` }), R('VIBRATO', 22), R('FILTER', 0), R('WIDTH', 0), R('VOLUME', o.volume ?? 52), R('PAN', 0, { de: -50, a: 50, dit: (v) => (v ? (v < 0 ? `L${-v}` : `R${v}`) : 'C') }), R('ECHO', o.echo ?? 40)],
      [R('MODE', 0, { choix: ['MIX', 'SYNC', 'FM', 'RING'] }), R('FM', 0), R('ENV MOD', 0, { de: -48, a: 48, dit: signe }), R('SUB', 0), R('UNISON', o.unisson ?? 1, { de: 1, a: 4 }), R('SPREAD', 0, { a: 50 }), R('STEREO', o.stereo ?? 0), R('TREMOLO', 0)],
    ],
  };
}
const fut = (nom, modele, modeles, o = {}) => ({ nom, modele, modeles, coupe: false, pas: {}, reglages: [R('TUNE', o.accord ?? 50, { dit: hz }), R('DECAY', o.declin ?? 68, { a: 800 }), R('TONE', o.timbre ?? 31), R('CHOKE', 0, { choix: ['OFF', 'ON'] }), R('VOLUME', o.volume ?? 80, { a: 127 }), R('ECHO', 10)] });

export function demo() {
  const pas = (liste) => Object.fromEntries(liste.map(([p, o]) => [p, { v: 100, l: 1, c: 100, ...o }]));
  const M = {
    nom: 'DEMO', tempo: 124, swing: 51, tonique: 11,
    accords: [{ fond: 11, type: 3, renv: 0, temps: 8 }, { fond: 11, type: 4, renv: 0, temps: 4 }, { fond: 2, type: 0, renv: 0, temps: 4 }],
    pistes: [
      { son: son('FLUTE', { volume: 52 }), longueur: 16, octave: -1, coupe: false, pas: pas([0, 2, 3, 5, 8, 11, 14].map((p) => [p, {}])) },
      { son: son('REESE', { osc1: 2, osc2: 2, jeu: 1, coupure: 26, reso: 94, drive: 43, volume: 99 }), longueur: 16, octave: 0, coupe: false, pas: pas([[0, { choix: '3RD' }], ...[2, 4, 6, 8, 10, 12, 14].map((p) => [p, {}]), [3, { v: 27 }], [5, { v: 20 }], [11, { v: 41 }], [15, { v: 23 }]]) },
      { son: son('CHOIR', { coupure: 58, reso: 80, attaque: 48, volume: 58, echo: 0, stereo: 92 }), longueur: 16, octave: 0, sens: 0, etendue: 2, coupe: false, pas: pas(Array.from({ length: 16 }, (_, p) => [p, {}])) },
      { son: son('CUSTOM', { osc1: 2, coupure: 83, attaque: 42, volume: 90, echo: 62, bruit: 30 }), longueur: 64, octave: 0, coupe: false, pas: pas([[0, { n: 94 }], [16, { n: 94 }], [32, { n: 93 }], [48, { n: 90 }]]) },
    ],
    batterie: { longueur: 64, coupe: false, volume: 63, echo: 100, futs: [fut('KICK', 0, ['ROUND', 'PUNCH', 'LONG', '808', 'TEK', 'ZAP'], { accord: 20, declin: 300, volume: 127 }), fut('SNARE', 0, ['BRIGHT', 'FAT', 'RIM', 'CLAP', 'TEK']), fut('HAT', 0, ['808', 'NOISE', 'SHAKER', 'RIDE', 'TEK'], { accord: 79 })] },
    // ce que joue chaque scène : les quatre pistes, la batterie, le kick, la caisse, le charley
    scenes: [{ nom: 'INTRO', mesures: 8, jouent: [1, 0, 1, 0, 0, 0, 0, 0] }, { nom: 'VERSE', mesures: 16, jouent: [1, 1, 1, 0, 1, 1, 0, 1] }, { nom: 'CHORUS', mesures: 16, jouent: [1, 1, 1, 1, 1, 1, 1, 1] }, { nom: 'BRIDGE', mesures: 8, jouent: [1, 0, 0, 1, 0, 0, 0, 0] }, { nom: 'CHORUS', mesures: 16, jouent: [1, 1, 1, 1, 1, 1, 1, 1] }, { nom: 'OUTRO', mesures: 8, jouent: [1, 0, 1, 0, 0, 0, 0, 0] }],
    quand: 0,       // quand une scène part : BAR, 4 BARS, END
  };
  for (let m = 0; m < 64; m += 16) {
    for (let i = 0; i < 16; i += 4) { M.batterie.futs[0].pas[m + i] = { v: 100, c: 100, f: 1 }; M.batterie.futs[2].pas[m + i + 2] = { v: 100, c: 100, f: 1 }; }
    M.batterie.futs[1].pas[m + 4] = { v: 100, c: 100, f: 1 }; M.batterie.futs[1].pas[m + 12] = { v: 100, c: 100, f: 1 };
    if (m < 48) M.batterie.futs[2].pas[m + 13] = { v: 40, c: 100, f: 1 };
  }
  return M;
}

/** Les sons qu'on peut donner à une piste : huit par page, la famille au premier de chacune. */
export const SONS = [
  ['WARM PAD', 'PAD'], ['MIST'], ['FM PAD'], ['PWM PAD'], ['STRINGS'], ['SUPER SAW'], ['CHOIR'], ['DAWN'],
  ['GLASS PAD'], ['DRONE'], ['SUB', 'BASS'], ['REESE'], ['ACID'], ['FM BASS'], ['ROUND BASS'], ['PLUCK BASS'],
  ['PIANO', 'KEYS'], ['E. PIANO'], ['ORGAN'], ['CLAV'], ['FLUTE', 'LEAD'], ['SAW LEAD'], ['SQUARE LEAD'], ['WHISTLE'],
];
export const NB_PAGES_SONS = 10;
/** Les réseaux que la DS trouve, dans la maquette : leur nom, leur force (1 à 3), et s'ils sont ouverts. */
export const RESEAUX = [{ nom: 'TAKOTAKT', force: 3, ouvert: true }, { nom: 'STUDIO', force: 2, ouvert: false }, { nom: 'CAFE 12', force: 1, ouvert: true }];

/** L'état de la maquette, au départ : Compo, la page des pas, la piste Accords. */
export function neuf() {
  return {
    M: demo(),
    mode: 'compo', page: { compo: 0, live: 0 },
    piste: 0, pas: 0, vue: 0, segment: 0, fut: 1,          // la piste, le pas (0 à 15) et la page de pas vus ; PAS ou PISTE ; le fût
    accord: 0, tonalite: false,
    groupe: 0, liste: false, pageSons: 0, tenu: -1, octave: 2,
    section: 0, croix: null,                                // la section des réglages ; où est la croix (un nom de réglage)
    joue: false, t: 0,                                      // la position, en pas depuis le départ
    scene: 0, attente: -1, attentes: [0, 0, 0, 0, 0, 0, 0, 0], ecarts: 0,
    xy: [0, 0], tenus: {}, filtre: [1, 0, 1, 0],
    moment: null,                                           // un dessin qui passe : { nom, etat, de, dure } (un carton de scène, une annonce)
    horloge: 0,                                             // le temps qui passe, en pas, que le morceau joue ou non
    reseaux: false, session: false, wifi: { allume: false, cherche: 0, choisi: -1, rejoint: -1 },   // Réglages › MIDI : la sous-page des réseaux, la session du Mac
    ensemble: { role: 'ALONE', nb: 0, cherche: 0 },         // Réglages › Groupe
    message: '',
  };
}
/** Qui joue dans la scène, coupures comprises : les quatre pistes, la batterie, les trois fûts. */
export function sonnent(S) {
  const { M } = S, sc = M.scenes[S.scene].jouent, live = S.mode === 'live';
  return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const coupe = k < 4 ? M.pistes[k].coupe : k === 4 ? M.batterie.coupe : M.batterie.futs[k - 5].coupe || M.batterie.coupe; return (!live || sc[k]) && !coupe; });
}
/** L'accord qui joue au pas `t`, son rang, et dans combien de temps vient le suivant. */
export function accordAu(M, t) {
  const total = M.accords.reduce((s, a) => s + a.temps, 0) * 4; let p = ((t % total) + total) % total;
  for (let i = 0; i < M.accords.length; i++) { const l = M.accords[i].temps * 4; if (p < l) return { rang: i, reste: Math.ceil((l - p) / 4), debut: p }; p -= l; }
  return { rang: 0, reste: 0, debut: 0 };
}
