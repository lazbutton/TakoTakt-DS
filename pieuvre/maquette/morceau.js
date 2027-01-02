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
const ONDES = ['SAW', 'SQUARE', 'TRI', 'SINE', 'NOISE'], FORMES_LFO = ['TRI', 'SQUARE', 'SAW', 'RANDOM', 'SINE', 'RAMP', 'DRIFT', 'PUMP'];
export const TEMPOS = ['FREE', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4.', '1/4', '1/8.', '1/4 T', '1/8', '1/8 T', '1/16', '1/16 T', '1/32'];
const ms = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}S` : String(v)), aucun = (v) => (v ? ms(v) : 'OFF'), depart = (v) => (v === 0 ? 'FREE' : v === 1 ? 'NOTE' : String(v * 10));
/** Les réglages d'un son (`synthe.h`, version 10 des projets), par leur nom court ; ceux de la piste Accords de la démo. */
function son(nom, o = {}) {
  const env = (k, a, d, s, r) => ({ [`${k}a`]: R('ATTACK', a, { a: 2000, dit: ms }), [`${k}d`]: R('DECAY', d, { a: 2000, dit: ms }), [`${k}s`]: R('SUSTAIN', s, { a: 127 }), [`${k}r`]: R('RELEASE', r, { a: 2000, dit: ms }), [`${k}t`]: R('HOLD', 0, { a: 2000, dit: aucun }), [`${k}c`]: R('CURVE', 0, { de: -64, a: 63, dit: signe }) });
  const lfo = (k, forme, vitesse, dose = {}) => ({ [`${k}forme`]: R('SHAPE', forme, { choix: FORMES_LFO }), [`${k}vitesse`]: R('RATE', vitesse, { dit: (v) => (v / 10).toFixed(1) }), [`${k}tempo`]: R('SYNC', dose.tempo ?? 0, { choix: TEMPOS }), [`${k}depart`]: R('START', 0, { a: 127, dit: depart }), [`${k}hauteur`]: R('PITCH', dose.hauteur ?? 0), [`${k}filtre`]: R('FILTER', dose.filtre ?? 0), [`${k}volume`]: R('VOLUME', dose.volume ?? 0), [`${k}timbre`]: R('WIDTH', 0) });
  const p = {
    osc1: R('OSC 1', o.osc1 ?? 3, { choix: ONDES }), osc2: R('OSC 2', o.osc2 ?? 2, { choix: ONDES }), semi: R('SEMI', o.semi ?? 12, { de: -24, a: 24, dit: signe }), detune: R('DETUNE', 0, { de: -50, a: 50, dit: signe }), mix: R('MIX', 15, { a: 127 }), largeur: R('WIDTH', 0, { a: 127 }), glisse: R('GLIDE', 0, { a: 127, dit: (v) => (v ? String(v) : 'OFF') }), jeu: R('MODE', o.jeu ?? 0, { choix: ['POLY', 'MONO', 'LEGATO'] }),
    type: R('TYPE', o.type ?? 0, { choix: ['LP', 'BP', 'HP', 'LP 24', 'NOTCH'] }), coupure: R('CUTOFF', o.coupure ?? 66, { dit: hz }), reso: R('RESO', o.reso ?? 0, { a: 127 }), envFiltre: R('ENV', 6, { de: -64, a: 63, dit: signe }), suivi: R('KEY', 64, { a: 127 }), velFiltre: R('VEL', 20, { a: 127 }), satur: R('DRIVE', o.drive ?? 0, { a: 127 }), bruit: R('NOISE', o.bruit ?? 18, { a: 127 }),
    ...env('a', o.attaque ?? 38, 160, 110, 78), velo: R('VEL', 40, { a: 127 }), volume: R('VOLUME', o.volume ?? 52, { a: 127 }),
    ...env('f', 18, 160, 80, 78), ...env('h', 0, 240, 0, 120), velHauteur: R('VEL', 0, { a: 127 }), envHauteur: R('AMOUNT', o.envHauteur ?? 0, { de: -64, a: 63, dit: signe }),
    ...lfo('l1', 4, 38, { hauteur: 22 }), ...lfo('l2', 0, 12, o.lfo2 ?? {}),
    mode: R('MODE', 0, { choix: ['MIX', 'SYNC', 'FM', 'RING'] }), fm: R('FM', 40, { a: 127 }), lofi: R('LO-FI', o.lofi ?? 0, { a: 127 }), sub: R('SUB', o.sub ?? 0, { a: 127 }), subSorte: R('SHAPE', 0, { choix: ['SQUARE', 'SINE', 'SQR -2', 'SINE -2'] }), saturSorte: R('CLIP', 0, { choix: ['SOFT', 'HARD', 'FOLD'] }), bruitEnv: R('BURST', 0, { a: 127 }),
    unisson: R('UNISON', o.unisson ?? 1, { de: 1, a: 4 }), ecart: R('SPREAD', 20, { a: 50 }), stereo: R('STEREO', o.stereo ?? 0, { a: 127 }), derive: R('DRIFT', 0, { a: 127 }), phase: R('PHASE', 0, { choix: ['FREE', 'LOCK'] }), pan: R('PAN', 0, { de: -50, a: 50, dit: (v) => (v ? (v < 0 ? `L${-v}` : `R${v}`) : 'C') }), echo: R('ECHO', o.echo ?? 40, { a: 127 }),
  };
  return { nom, p };
}
/** La page Son : ses cinq groupes, leurs sous-pages, huit réglages chacune (les mêmes que `SOUS_PAGES` d'`ui.c`). D'une enveloppe
 *  à l'autre, d'un LFO à l'autre, une case garde sa place. */
export const SOUS_PAGES = [
  [['', ['osc1', 'osc2', 'semi', 'detune', 'mix', 'largeur', 'glisse', 'jeu']]],
  [['', ['type', 'coupure', 'reso', 'envFiltre', 'suivi', 'velFiltre', 'satur', 'bruit']]],
  [['AMP', ['aa', 'ad', 'as', 'ar', 'at', 'ac', 'velo', 'volume']], ['FILTER', ['fa', 'fd', 'fs', 'fr', 'ft', 'fc', 'velFiltre', 'envFiltre']], ['PITCH', ['ha', 'hd', 'hs', 'hr', 'ht', 'hc', 'velHauteur', 'envHauteur']]],
  [['LFO 1', ['l1forme', 'l1vitesse', 'l1tempo', 'l1depart', 'l1hauteur', 'l1filtre', 'l1volume', 'l1timbre']], ['LFO 2', ['l2forme', 'l2vitesse', 'l2tempo', 'l2depart', 'l2hauteur', 'l2filtre', 'l2volume', 'l2timbre']]],
  [['TONE', ['mode', 'fm', 'largeur', 'lofi', 'sub', 'subSorte', 'saturSorte', 'bruitEnv']], ['VOICE', ['unisson', 'ecart', 'stereo', 'derive', 'phase', 'volume', 'pan', 'echo']]],
];
const unCarre = (p) => p.osc2.v === 1 || (p.osc1.v === 1 && p.mode.v !== 2);
/** Les huit cases d'une sous-page, telles que ce son les montre : la sixième d'OSC est ce qui lui sert (l'indice en FM, la
 *  largeur s'il a un carré, sinon le sub) ; `vain` : il n'entend pas ce réglage, la case est grise (`sans_effet` d'`ui.c`). */
export function casesDuSon(s, g, k) {
  if (s.sample && g === 0) { const X = s.sample, absent = X.absent, p = s.p; X.R ??= { nom: { nom: 'SAMPLE', v: 0, choix: [X.nom] }, zones: { nom: 'ZONES', v: 0, choix: [absent ? '-' : String(X.zones)] }, depart: { nom: 'START', v: X.depart ?? 0, choix: absent || X.nuage ? ['-'] : ['HEAD', 'LOOP'] }, boucle: { nom: 'LOOP', v: 0, choix: [absent || !X.boucle ? '-' : X.boucle] } }; return [['sNom', X.R.nom], ['sZones', X.R.zones], ['semi', p.semi], ['detune', p.detune], ['sDepart', X.R.depart], ['sBoucle', X.R.boucle], ['glisse', p.glisse], ['jeu', p.jeu]].map(([cle, r]) => ({ cle, r, vain: !!absent && /^s[A-Z]/.test(cle), nom: r.nom })); }
  const p = s.p, m = p.mode.v, fm = m === 2, seul1 = !fm && !p.mix.v, timbre = unCarre(p) ? 'WIDTH' : fm ? 'FM' : 'PAN';
  const vains = { osc1: fm || (m === 0 && p.mix.v === 127), osc2: seul1, semi: seul1, detune: seul1, largeur: !unCarre(p), fm: !fm, ecart: p.unisson.v < 2, stereo: p.unisson.v < 2, subSorte: !p.sub.v, saturSorte: !p.satur.v, bruitEnv: !p.bruit.v, velHauteur: !p.envHauteur.v, l1vitesse: p.l1tempo.v > 0, l2vitesse: p.l2tempo.v > 0 };
  for (const q of 'adsrtc') { vains[`f${q}`] = !p.envFiltre.v && !(p.bruit.v && p.bruitEnv.v); vains[`h${q}`] = !p.envHauteur.v; }
  return SOUS_PAGES[g][k][1].map((c) => { const cle = g === 0 && c === 'largeur' ? (fm ? 'fm' : unCarre(p) ? 'largeur' : 'sub') : c; return { cle, r: p[cle], vain: !!vains[cle], nom: c.endsWith('timbre') ? timbre : c === 'envFiltre' && g === 2 ? 'AMOUNT' : p[cle].nom }; });
}
/** Un son du Lab, posé sur une piste : un sample et ce qu'on y règle. La première page du Son est la sienne. */
export const SAMPLE = { nom: 'AURORA', zones: 4, boucle: '4.0', debut: 34, forme: Array.from({ length: 56 }, (_, i) => Math.min(1, 0.1 + i / 9) * (0.72 + 0.28 * Math.sin(i * 1.7) * Math.sin(i * 0.31))) };
export const KICK = { nom: 'KICK 808 LAZ', forme: Array.from({ length: 56 }, (_, i) => Math.min(1, i / 9 + 0.35) * Math.exp(-Math.max(0, i - 9) / 11)) };
/** La troisième enveloppe porte le nom de ce qu'elle mène ; un point sous une sous-page dit que le son s'en sert. */
export const nomSousPage = (s, g, k) => (g === 2 && k === 2 ? ['PITCH', 'SYNC', 'FM', 'PITCH'][s.p.mode.v] : SOUS_PAGES[g][k][0]);
export function sousPageSert(s, g, k) { const p = s.p; if (g === 2) return k === 0 || !casesDuSon(s, 2, k)[0].vain; if (g !== 3) return false; const l = `l${k + 1}`; return p[`${l}hauteur`].v + p[`${l}filtre`].v + p[`${l}volume`].v + p[`${l}timbre`].v > 0; }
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
export const NB_PAGES_SONS = 21;
/** Les sons faits dans le Lab, sur la carte : un sample (un point plein) ou des réglages (un rond). La dernière page de la vue. */
export const CARTE = [['AURORA', 1, 'NOTE'], ['WIDE MIST', 0, ''], ['WHITE NIGHT', 1, 'LOOP'], ['SOFT GLASS', 0, ''], ['KICK 808 LAZ', 1, 'KIT'], ['LONG AH', 1, 'TALK'], ['DRONE', 1, 'CLOUD'], ['STRING', 0, 'PLUCK']];
/** Des morceaux sur la carte. */
export const MORCEAUX = [['NIGHT BUS', 140, 'F# MIN', 6], ['HANGAR', 165, 'G MIN', 8], ['SLOW TIDE', 96, 'G MAJ', 8], ['MAGNET', 160, 'G# MIN', 3], ['AFTER RAIN', 110, 'C MAJ', 6]].map(([nom, tempo, ton, minutes]) => ({ nom, tempo, ton, minutes }));
/** Les réseaux que la DS trouve, dans la maquette : leur nom, leur force (1 à 3), et s'ils sont ouverts. */
export const RESEAUX = [{ nom: 'TAKOTAKT', force: 3, ouvert: true }, { nom: 'STUDIO', force: 2, ouvert: false }, { nom: 'CAFE 12', force: 1, ouvert: true }];

/** L'état de la maquette, au départ : Compo, la page des pas, la piste Accords. */
export function neuf() {
  return {
    M: demo(),
    mode: 'compo', page: { compo: 0, live: 0 },
    piste: 0, pas: 0, vue: 0, segment: 0, fut: 1,          // la piste, le pas (0 à 15) et la page de pas vus ; PAS ou PISTE ; le fût
    accord: 0, tonalite: false, scenes: false,              // Accords : la tonalité ouverte ; les scènes et leurs accords ouverts (M.suites)
    groupe: 0, sous: [0, 0, 0, 0, 0], liste: false,         // Son : l'onglet, et la sous-page de chacun
     pageSons: 0, tenu: -1, octave: 2,
    section: 0, croix: null,                                // la section des réglages ; où est la croix (un nom de réglage)
    joue: false, t: 0,                                      // la position, en pas depuis le départ
    scene: 0, attente: -1, attentes: [0, 0, 0, 0, 0, 0, 0, 0], ecarts: 0,
    xy: [0, 0], tenus: {}, filtre: [1, 0, 1, 0], table: -1,   // Tenir ; table : où est le stylet dans le nuage (−1 : la piste n'en a pas)
    moment: null,                                           // un dessin qui passe : { nom, etat, de, dure } (un carton de scène, une annonce)
    horloge: 0,                                             // le temps qui passe, en pas, que le morceau joue ou non
    reseaux: false, session: false, wifi: { allume: false, cherche: 0, choisi: -1, rejoint: -1 },   // Réglages › MIDI : la sous-page des réseaux, la session du Mac
    ensemble: { role: 'ALONE', nb: 0, cherche: 0, chef: 'TAKO', trouves: [], recu: '', envoi: false },         // Réglages › Groupe
    message: null,                                          // un mot au pied de l'écran du haut : { texte, attend }
    clavier: null,                                          // écrire : { quoi, texte, max, maj, signes, croix: [rangée, touche] }
    morceaux: [], morceau: 0, decal: 0, suite: false, envoi: -1,   // Réglages › Projet : ceux de la carte, le choisi, « ••• », l'envoi au Mac (−1 : rien ; 0 : on cherche)
    carte: 'pleine', favoris: [], tri: 0, panneau: null, recherche: '',   // la vue des sons : la carte (pleine, vide, absente), ranger un son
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
