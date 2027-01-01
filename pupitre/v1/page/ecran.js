'use strict';
// Ce que montre l'écran du Pupitre : ce que chaque dessin reçoit, et l'ordre de ce qui passe devant.
const { petit: ecrirePetit, largeurPetit: largeurDuMot } = M.lettres;
/** Une valeur, comme on la lit sur un fil : le mot d'un choix, ou un nombre court. */
function motDe(m, x) {
  if (m.choix) return String(m.choix[Math.round(x)] ?? '-'); const long = (y, u) => (y >= 1000 ? `${+(y / 1000).toFixed(y < 9950 ? 1 : 0)}${u}` : y < 10 ? String(+y.toFixed(2)) : String(Math.round(y)));
  if (m.u === 'Hz') return long(x, 'K'); if (m.u === 'ms') return long(x, 'S'); return ((m.de ?? 0) < 0 && x > 0 ? '+' : '') + (Math.abs(x) < 10 && !Number.isInteger(x) ? +x.toFixed(2) : Math.round(x));
}
/** Quatre réglages sur un fil : leurs noms, leurs valeurs en mots, et à qui ils sont s'ils viennent d'ailleurs. */
function surUnFil(p, v) {
  const R = renvois(p), m = ficheDe(p).molettes, noms = m.map((q) => q.fil ?? q.nom ?? ''), bras = R && R.map((e, k) => (!e || porteeDe(e.p.ids?.[0] ?? 'son.x') === '' ? '' : m[k].fil ? m[k].nom : e.p.retour !== undefined || ['plafond', 'metronome'].includes(e.p.f) ? '' : nomDuBras(e.piste, e.fut)));
  return { nom: p.nom, noms, v: m.map((q, k) => (q.nom ? motDe(q, v[k]) : '')), parts: m.map((q, k) => (q.nom ? partDe(q, v[k]) : 0)), bras: R?.some(Boolean) ? bras : null, bout: p.mine !== undefined ? 'pieuvre' : p.souris ? 'souris' : '', clic: p.souris && maintenant() < S.sourisVue + 0.25, piste: S.piste, qui: !p.ids || porteeDe(p.ids[0]) === '' || p.ids[0].startsWith('accord.') || (p.nom === 'CATCH' && v[0] !== 1) ? '' : nomDuBras(S.piste, /^(fut|frappe)/.test(p.ids[0]) ? S.fut : -1) };
}
/** Ce qu'un dessin reçoit, en plus de ses valeurs. */
const ETAT = {
  mime: (e, i) => { e.sons = (D.gardes[i] ?? []).map((g) => g.nom); }, boulier: (e, i) => { e.osc = S.osc; e.tous = [0, 1, 2].map((o) => dans({ osc: o }, () => lireOsc('boulier', i))); },
  lampions: (e, i) => { e.nom = PISTES[i].nom; e.piste = i; e.chaine = D.chaines[i].map((c) => { if (!c) return [0, 0, 0, 1]; const q = CHAINE[c.s]; return [c.s, Math.round(partDe(doseDe(c.s), c.v[q.dose]) * 100), q.part === undefined ? 100 : c.v[q.part], c.a]; }); },
  ciel: (e) => { e.sons = FAMILLES.map((l) => l.length); e.v[1] = Math.min(e.v[1], FAMILLES[e.v[0]].length - 1); }, marionnette: (e, i) => { const c = filChoisi(); if (c && rangDeCible(c) < 0) e.mot = D.bouge[i][c].nom; }, bateau: (e, i) => { e.lfo = S.lfo + 1; const c = filDuLfo(); if (c && rangDeCible(c) < 0) e.mot = D.bouge[i][c].nom; },
  verres: (e) => { e.futs = D.futs.slice(0, 8).map((f) => [f.k ?? D.kit, f.db]); }, goutte: (e) => { e.fut = S.fut; }, ronds: (e) => { e.fut = S.fut; },
  oiseaux: (e, i) => { const m = joueDe(i), de = 16 * Math.floor((S.pas - 1) / 16); e.notes = m.notes.filter((q) => q.p >= 0 && q.p < 16).map((q) => ({ ...q, p: Math.floor(q.p), n: q.n + TON() })); e.gamme = GAMMES[Math.min(D.gamme, 7)].map((d) => (d + boucler(D.ton, 12)) % 12).sort((a, b) => a - b); e.mesure = 1; e.mesures = 1; void de; },
  nid: (e, i) => { const q = notePosee(), m = motifDe(i); e.step = S.pas; e.joue = !!q; if (m.rythme) { e.n = 60; e.l = 1; e.suivante = 60; e.nom = FUTS[Math.max(0, S.fut)]; } else { const s = m.notes.find((x) => x.p >= S.pas) ?? m.notes[0]; e.n = (q?.n ?? 60) + TON(); e.l = q?.l ?? 1; e.suivante = (s?.n ?? 60) + TON(); } },
  vague: (e) => { const m = motifDe(KIT); e.motif = m.rythme; e.rolls = Object.fromEntries(Object.entries(m.cases).filter(([, q]) => q.r > 1).map(([k, q]) => [k, q.r])); e.mesure = [0, 1]; },
  escargot: (e, i) => { const m = joueDe(i), L = m.rythme ? [...m.rythme[0]].flatMap((c, p) => { const f = Math.max(...m.rythme.map((l) => (l[p] === '.' ? 0 : +l[p]))); return f ? [{ p, l: 1, f: f / 9 }] : []; }) : m.notes; e.notes = Array.from({ length: Math.ceil(64 / 16) }, (_, k) => L.filter((q) => q.p < 16).map((q) => ({ ...q, p: q.p + 16 * k }))).flat().filter((q) => q.p < e.v[0]); },
  flute: (e) => { e.suite = D.suite.map((a) => [boucler(a[0] + TON(), 12), a[1], a[2]]); e.coups = motifDe(0).notes.map((q) => [q.p, q.f]); }, grenouille: (e) => { e.tenues = accords()[Math.floor(S.temps / MESURE) % D.suite.length].notes.slice(0, 4); },
  idee: (e, i) => { const m = motifDe(i); e.long = m.long; e.depuis = S.ideeVue; if (m.rythme) e.motif = m.rythme.flatMap((l, f) => [...l].flatMap((c, p) => (c === '.' ? [] : [[p, f / 7, 1, +c / 9]]))); else { const H = m.notes.map((q) => q.n), a = Math.min(...H), b = Math.max(...H); e.motif = m.notes.map((q) => [q.p, b > a ? (q.n - a) / (b - a) : 0.5, q.l, q.f]); } },
  bougies: (e, i, p) => { e.premiere = p.de ?? 0; e.pistes = PISTES.map((q) => q.nom); e.coupees = S.seulTenu >= 0 ? PISTES.map((_, k) => +(k !== S.seulTenu)) : D.coupees; },
  variations: (e, i, p) => { const Q = quiJoue(), L = [0, 1, 2, 3].map((k) => p.de + k); e.premiere = p.de; e.noms = L.map((k) => PISTES[k]?.nom ?? ''); e.joue = L.map((k) => D.lettres[k] ?? 0); e.sonne = L.map((k) => Q[k] ?? 0); e.lettres = L.map((k) => (D.motifs[k] ?? []).map((m, l) => (m ? LETTRES[l] : '')).join('')); e.fait = (S.temps / MESURE) % 1; },
  mobile: (e) => { e.scene = SCENES[D.scene].nom; e.suite = SCENES[S.demande ?? D.scene].nom; e.reste = D.roue[2] - Math.floor(boucler(S.temps / MESURE - S.depuis, D.roue[2])); }, roue: (e) => { e.joue = D.scene; e.fait = boucler(S.temps / MESURE - S.depuis, D.roue[2]); },
  iris: (e, i, p) => { if (p.tous !== undefined) { e.nom = 'KNOBS'; e.piste = 'ALL'; } }, diapason: (e, i, p) => { if (p.tous !== undefined) { e.nom = 'KNOBS'; e.piste = 'ALL'; } },
  diable: (e, i, p) => { if (p.retour !== undefined) e.titre = 'GLUE'; }, arbres: (e, i, p) => { const c = p.place !== undefined && CHAINE[D.chaines[i][p.place]?.s]; if (c?.titre) { e.titre = c.titre; e.noms = ficheDe(p).molettes.map((m) => m.nom); e.mots = [, , , `${Math.round(e.v[3])}`]; e.v[3] = e.v[3] * 0.24 - 12; } },
  gue: (e) => { e.ordre = D.ordre; e.ici = D.place; }, plume: (e) => { e.nom = D.titre; }, prise: (e, i) => { const q = D.chaines[i][S.place]?.plugin; if (q) Object.assign(e, q); e.film = 0; e.depuis = S.debutDuMorceau ?? 0; }, plafond: (e) => { [2, 3].forEach((k) => { if (D.retoursCoupes[k - 2]) e.v[k] = -60; }); },
};
function etat(p) {
  const { f } = p, r = M[f].FICHE.repos, i = S.piste, P = PISTES[i], e = { ...r, actif: S.actif === TAKO ? -1 : S.actif, v: valeurs(p) }; if (f === 'fils') return { ...e, ...surUnFil(p, e.v) };
  if (typeof r.piste === 'string') e.piste = P.nom; if (['iris', 'diapason', 'ciel', 'mime'].includes(f)) e.nom = i < 4 ? D.noms[i] : KITS[D.kit]; if ('noms' in r && 'coupees' in r) { e.noms = PISTES.map((q) => q.nom); e.coupees = D.coupees; e.volumes = D.volumes; e.panos = D.panos; }
  ETAT[f]?.(e, i, p); return e;
}
/** Un mot dans un coin, quand un dessin sert à plusieurs : quel oscillateur, quelle enveloppe, quelle piste. */
const COINS = { spirographe: () => [1, 1, `OSC ${S.osc + 1}`], kaleidoscope: () => [1, 1, `OSC ${S.osc + 1}`], montagnes: (p) => [4, 24, p.env ? 'FILTER' : 'AMP'], arbres: (p) => p.bras && [1, 1, nomDuBras(S.piste, -1)], accordeon: (p) => p.bras && [127 - largeurDuMot(nomDuBras(S.piste, -1)), 2, nomDuBras(S.piste, -1)] };
/** Au bord gauche, du côté de la molette Tako : un tiret par écran de la pile, celui d'ici allumé ; un clic passe au suivant. */
function pile(T, n, k) { if (n < 2) return; const y = 32 - Math.floor((n * 6 - 2) / 2); T.cacher([[-0.5, y - 1.5], [1.4, y - 1.5], [1.4, y + n * 6 - 1], [-0.5, y + n * 6 - 1]]); for (let q = 0; q < n; q++) T.trait([[0, y + q * 6], [0, y + q * 6 + 3]], q === k ? 15 : 5); }
/** Au bord droit : un point par piste, celle qu'on règle allumée. Seulement là où l'on en règle une. */
const UNE_PISTE = (p) => S.ligne < MIX ? p.mine === undefined && !p.souris && p.f !== 'flute' && !(p.ids && (porteeDe(p.ids[0]) === '' || p.ids[0].startsWith('accord.') || p.nom === 'CATCH')) : S.ligne === MIX && (p.f === 'phare' || !!p.bras);
function laquelle(T) { const n = PISTES.length, y = 32 - Math.floor((n * 5 - 2) / 2); for (let i = 0; i < n; i++) { T.cacher([[125.6, y + i * 5 - 1], [128, y + i * 5 - 1], [128, y + i * 5 + 3], [125.6, y + i * 5 + 3]]); T.trait([[127, y + i * 5], [127, y + i * 5 + 1]], i === S.piste ? 15 : 4); } }
const heure = (f) => { const F = M[f].FICHE; return UNE_FOIS.has(f) ? (maintenant() - S.debut) % secondes(F.boucle ?? 32) : S.temps; };
function montrerLePlan(T) {
  const la = [MODES[SOUND].pages, MODES[SOUND].kit]; if (estKit()) MODES[SOUND].kit = famillesDe(SOUND); else MODES[SOUND].pages = famillesDe(SOUND);
  M.metro.dessiner(T, { actif: S.actif === TAKO ? -1 : S.actif, v: [S.ligne, rang(), S.piste, D.tempo], pages: MODES.map((_, i) => rang(i)), fut: S.fut < 0 ? undefined : FUTS[S.fut] }, S.temps); [MODES[SOUND].pages, MODES[SOUND].kit] = la;
}
/** Une image. `T` : une toile, en points ou en courbes. */
function composer(T) {
  const n = maintenant(); T.effacer(); T.sansTexte = false;
  if (S.allume) { if (n - S.allume.debut < S.allume.duree) { M[S.allume.f].dessiner(T, { ...M[S.allume.f].FICHE.repos }, Math.max(0, n - S.allume.debut)); return; } S.allume = null; }
  if (S.annonce && n > S.annonce.debut + S.annonce.duree) S.annonce = null;
  if (S.choisitPiste && n < S.choisitPiste + 1.1) { const f = JOUE[PISTES[S.piste].nom]; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, piste: nomDuBras(), son: S.piste < 4 ? D.noms[S.piste] : KITS[D.kit] }, S.temps); return; }
  if (S.annonce) { const { f, e, debut } = S.annonce; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, ...e }, UNE_FOIS.has(f) ? n - debut : S.temps); return; }
  if (S.tako) { montrerLePlan(T); return; }
  // on tient une molette et on la tourne : la marionnette dit qui tire son fil, et de combien
  if (S.tire) { const e = dans({}, () => etat({ nom: 'LINK', f: 'marionnette' })); M.marionnette.dessiner(T, { ...e, actif: 2 }, S.temps); return; }
  if (!S.joue && !S.libre && n > Math.max(S.arret, S.touche) + 12) { if (!S.veille || n > S.veille.debut + 24) S.veille = { f: PIEUVRE.veilles[Math.floor(Math.random() * PIEUVRE.veilles.length)], debut: n, place: Math.random() * 2 - 1 }; const { f, debut, place } = S.veille; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, place }, n - debut); return; }
  S.veille = null; const p = ici(), e = etat(p), t = heure(p.f), { dessiner, cachette, FICHE } = M[p.f]; dessiner(T, e, t);
  if (cachette && !p.vue) { const sort = S.actif < 0 && S.joue && n > S.touche + 9; S.vie = borne(S.vie + (sort ? 0.04 : -0.16)); if (S.vie > 0) cachette(T, FICHE.calme && e.v.every((x) => !x) ? { ...e, ...FICHE.calme } : e, t, S.vie); }
  const c = COINS[p.f]?.(p); if (c) ecrirePetit(T, ...c, S.actif < 0 ? 7 : 4); if (!S.libre && !p.vue) { const L = etagesDe(); pile(T, L.length, Math.min(S.etage, L.length - 1)); if (UNE_PISTE(p)) laquelle(T); }
  if (S.rec && Math.floor(pas(S.temps) / 2) % 2 === 0) { T.cacher([[123, 59], [128, 59], [128, 64], [123, 64]]); T.trait([[125, 61]], 15, { e: 3 }); }
}
