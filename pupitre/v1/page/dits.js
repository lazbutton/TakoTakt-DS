'use strict';
// Ce que la page dit sous chaque molette : son réglage, et ce que font un clic et la molette tenue, à cet instant. Rien ici ne
// décide : ce sont les mots de gestes.js.
const CLIC_DIT = {
  oiseaux: ['pose, retire', 'la joue'], vague: ['pose, retire', 'le joue'], nid: [, , , 'allume, éteint'], escargot: ['16, 32, 48, 64'], flute: ['un de plus', 'le joue', 'majeur, mineur'], grenouille: ['allume, éteint'], idee: ['le tien, l’idée'],
  ciel: [, 'le garde'], spirographe: ['oscillateur suivant'], boulier: ['oscillateur suivant'], kaleidoscope: ['oscillateur suivant'], bateau: ['l’autre LFO', , , 'le retire'], marionnette: ['fil suivant', 'fil d’avant', , 'le retire'], patineur: ['poly, mono'], lampions: ['allume, éteint', 'vide la place'], verres: ['le joue', 'son propre kit'], ciseaux: [, , 'à l’envers'],
  bougies: ['coupe, rend', 'coupe, rend', 'coupe, rend', 'coupe, rend'], 'bras-mixage': ['coupe, rend'], plafond: [, , 'coupe, rend', 'coupe, rend'], variations: ['sort, rentre', 'sort, rentre', 'sort, rentre', 'sort, rentre'], roue: ['la lance'], ricochets: ['au tempo'],
  metronome: ['taper le tempo', , , 'majeur, mineur'], gue: ['jouer d’ici', 'ajoute, retire'], disques: ['l’ouvre'], plume: ['garde le nom', 'lettre suivante', 'A, a'], coucou: ['change', 'change', , 'change'], parapluie: [, 'allume, éteint'], mobile: ['à zéro', 'à zéro', 'à zéro', 'à zéro'], ruban: ['un coup bref', 'un coup bref', 'un coup bref', 'un coup bref'], ruban2: ['un coup bref', 'un coup bref', 'un coup bref', 'un coup bref'], 'bras-relance': ['un coup bref'],
};
const AU_PLAN = [['Le lieu', 'son : avant, après', 'cette piste seule'], ['L’écran', 'lire, arrêter', 'enregistrer'], ['La piste', 'annuler', 'retour au drapeau'], ['Le tempo', 'garder le son', 'poser le drapeau']];
/** Les trois mots de la molette k : [ce qu'elle règle, un clic, tenue] ; rien si elle ne fait rien ici. */
function ditsDe(k, p = ici()) {
  if (auPlan()) return AU_PLAN[k]; if (k === 2 && maintenant() < S.yoyo) return ['Le fil du temps', '', '']; if (p.vue) return k ? null : ['La vue', '', '']; const r = renvois(p)?.[k], m = ficheDe(p).molettes[k]; if (!m?.nom) return null; if (r) { const [, clic, tenue] = dans(r, () => ditsDe(r.k, r.p)) ?? [, '', '']; return [m.nom, clic, tenue]; }
  const clic = p.nom === 'CATCH' ? 'prendre' : p.tous !== undefined ? 'comme avant' : (p.place === undefined || p.f === 'ricochets' ? CLIC_DIT[p.f]?.[k] : 0) ?? (p.ids && m.choix?.length === 2 ? 'allume, éteint' : 'avant, après');
  const tenue = S.ligne === SOUND ? (bougeable(p, k) ? 'bouge seule' : '') : S.ligne === LIVE ? (/^ruban|^bras-relance/.test(p.f) ? 'tant qu’on tient' : p.f === 'variations' ? 'ce bras seul' : p.f === 'roue' && k < 3 ? '' : 'le temps du geste')
    : S.ligne === MIX ? (p.f === 'bougies' ? 'elle seule ; tournée, toutes' : p.retour !== undefined || ['plafond', 'bras-mixage'].includes(p.f) ? '' : 'toutes les pistes') : S.ligne === COMPO ? (p.nom === 'CATCH' ? '' : ['oiseaux', 'nid'].includes(p.f) || /^pas\./.test(p.ids?.[k]) ? (estKit() ? 'tous ses coups' : 'toutes les notes') : p.f === 'vague' || /^frappe\./.test(p.ids?.[k]) ? (k === 1 ? '' : 'tous ses coups') : p.f === 'flute' || /^accord\./.test(p.ids?.[k]) ? (p.f === 'flute' && !k ? '' : 'tous les accords') : p.f === 'parapluie' ? '' : 'toutes les pistes') : '';
  return [m.nom, clic || 'avant, après', tenue];
}
/** Ce que le petit synthé de la maquette ne sait pas jouer : le réglage bouge à l'écran, l'app, elle, le joue. */
function muetIci(k, p = ici()) {
  if (auPlan()) return false; const r = renvois(p)?.[k]; if (r) return dans(r, () => muetIci(r.k, r.p)); if (p.ids) { const id = p.ids[k]; return !(RELIES[id] || DU_PAS[id] || DU_MOTIF[id] || DE_L_ACCORD[id] || ['motif.depart', 'morceau.septiemes'].includes(id) || id.startsWith('prise.')) || id === 'pas.degre'; }
  if (S.osc === 2 && ['spirographe', 'boulier'].includes(p.f)) return p.f === 'spirographe' ? k === 0 : k < 3; if (p.f === 'boulier') return S.osc === 0 && k === 1; return { kaleidoscope: [1, S.osc === 2, 1, 1], patineur: [0, 0, 0, 1], goutte: [0, 0, 0, 1], ronds: [1, 0, 1, 0], ciseaux: [1, 1, 1, 1], coucou: [1, 1, 1, 1], prise: [1, 1, 1, 1], oiseaux: [0, 0, 0, 0] }[p.f]?.[k] ? true : false;
}
const LIEUX_DITS = ['COMPO', 'SOUND', 'MIX', 'LIVE', 'SONG'];
/** Où l'on est, et ce que fait la molette Tako. */
function ouEstTako() {
  if (auPlan()) return { ou: 'Le plan', quoi: 'tourne Tako : la piste, puis chaque fût', derriere: '', deux: '' }; if (S.tire) return { ou: 'Un mouvement', quoi: 'le LFO tire le réglage, de plus en plus fort', derriere: '', deux: '' };
  const p = ici(), F = M[p.f].FICHE, L = S.libre ? [] : etagesDe(), n = L[(Math.min(S.etage, L.length - 1) + 1) % L.length]; return { ou: `${LIEUX_DITS[S.ligne]} › ${p.nom || F.titre.split('· ').pop()}`, quoi: p.mine !== undefined ? 'tes réglages à toi' : p.souris ? 'ce que tu viens de toucher dans l’app' : p.tous !== undefined ? 'un réglage sur tous les bras' : p.f === 'fils' ? 'derrière l’écran, ses autres réglages' : F.figure, derriere: L.length > 1 ? n.nom : '', deux: LIEUX_DITS[S.avantLui] };
}
