'use strict';
// Les gestes du Pupitre, les mêmes pour la souris, le doigt, la démonstration et la vraie carte : une molette s'enfonce, remonte,
// tourne. Ici, et nulle part ailleurs, on décide si c'était un clic ou si on la tient.
//   Tourner règle. Cliquer bascule : avant, après en SOUND ; pose ou retire en COMPO ; coupe en MIX ; lance ou coupe en LIVE.
//   Tenir et tourner : en SOUND, il bouge tout seul ; en COMPO et MIX, tous à la fois ; en LIVE, le temps du geste.
//   Tako tournée : l'écran d'après ; cliquée : ce qu'il y a derrière ; deux fois : l'autre lieu ; tenue : le plan et huit commandes.
const TENU = 0.35, DOUBLE = 0.28;
/** Un cran : un choix, un centième de la course, ou une part de la valeur quand la course est large. */
function cranDe(m, v, n) {
  if (m.choix) return borne(Math.round(v) + n, m.mini ?? 0, m.choix.length - 1); let { de = 0, a = 100 } = m; if (de > a) { [de, a] = [a, de]; n = -n; } const fine = !Number.isInteger(de) || !Number.isInteger(a) || !Number.isInteger(v);
  if (de >= 0 && (a - de > 200 || (fine && a - de > 4))) { const bas = Math.max(de, a / 2000), x = v <= bas ? (n > 0 ? bas * 1.12 ** n : de) : v * 1.07 ** n; return borne(+(Math.abs(x - v) < 1 && !fine ? v + Math.sign(n) : x).toPrecision(3), de, a); }
  if (fine) return borne(+(v + (n * (a - de)) / 100).toFixed(3), de, a); return borne(v + n * Math.max(1, Math.round((a - de) / 100)), de, a);
}
function annoncer(f, e, duree) { S.annonce = { f, e, debut: maintenant(), duree }; }
function toucher() { S.touche = maintenant(); S.allume = null; S.veille = null; }

// --- Annuler, refaire, le drapeau ------------------------------------------------------------------------------------------------------
const photo = () => JSON.stringify({ D, REPERES });
/** Avant un geste neuf, on garde tout : « annuler » le rendra. */
function noter(quoi, cle) { const n = maintenant(); if (S.dernier?.cle === cle && n - S.dernier.vu < 0.9) { S.dernier.vu = n; return; } S.defaire.push({ quoi, avant: photo() }); if (S.defaire.length > 60) S.defaire.shift(); S.refaire = []; S.dernier = { cle, vu: n }; }
/** Reprendre un document gardé. Ce qui se joue en ce moment reste : la scène et les variations ne sautent pas. */
function reprendre(avant) { const { scene, jouent, lettres } = D; ({ D, REPERES } = JSON.parse(avant)); D.scene = scene; D.jouent = jouent; D.lettres = lettres.map((l, i) => (D.motifs[i][l] ? l : 0)); S.autre = {}; S.avant = false; S.dernier = null; S.prise = null; S.accord = Math.min(S.accord, D.suite.length - 1); }
/** Tant que le yo-yo est à l'écran, sa molette remonte et redescend le fil du temps ; il s'en va, elle règle de nouveau. */
const YOYO = 1.4;
function rejouer(d, vers, sens) { if (!d && S.annonce?.f !== 'yoyo') return; if (d) { vers.push({ quoi: d.quoi, avant: photo() }); reprendre(d.avant); annoncer('yoyo', { sens, quoi: d.quoi }, YOYO); } else S.annonce.duree = maintenant() - S.annonce.debut + YOYO; S.yoyo = maintenant() + YOYO; }
const annuler = () => rejouer(S.defaire.pop(), S.refaire, -1), refaire = () => rejouer(S.refaire.pop(), S.defaire, 1);
function poserLeDrapeau() { S.drapeau = photo(); annoncer('drapeau', { retour: 0, ou: `BAR ${Math.floor(S.temps / MESURE) + 1}` }, 1.9); }
function revenirAuDrapeau() { if (!S.drapeau) { annoncer('annonce-oups', { quoi: 'NO FLAG' }, 1.4); return; } noter('FLAG', 'drapeau'); reprendre(S.drapeau); annoncer('drapeau', { retour: 1 }, 1.7); }

// --- Aller d'un écran, d'un lieu, d'une piste à l'autre -------------------------------------------------------------------------------
function changerDeLieu(l) { if (l === S.ligne) return; S.ligne = l; S.etage = 0; S.libre = null; S.vie = 0; S.debut = maintenant(); }
function autreLieu() { const la = S.ligne; changerDeLieu(S.avantLui); S.avantLui = la; }
/** Derrière l'écran : le suivant de sa pile, puis de nouveau devant. */
function derriere() { S.vie = 0; if (S.libre) { S.libre = null; return; } const n = etagesDe().length; if (n > 1) { S.etage = (Math.min(S.etage, n - 1) + 1) % n; S.debut = maintenant(); } }
/** La piste d'après ; après le kit, chacun de ses fûts. L'écran reste le même s'il existe de l'autre côté. */
function choisir(n) {
  const L = [...PISTES.flatMap((p, i) => (p.kit ? [[i, -1], ...FUTS.map((_, f) => [i, f])] : [[i, -1]]))], k = L.findIndex(([i, f]) => i === S.piste && f === S.fut), [i, f] = L[boucler(k + n, L.length)], nom = S.page[S.ligne][cote()], etage = S.etage;
  if (i !== S.piste) choisirPiste(i); S.fut = f; if (famillesDe().some((q) => q.nom === nom)) { S.page[S.ligne][cote()] = nom; S.etage = Math.min(etage, etagesDe().length - 1); } else S.etage = 0;
}
function plan(oui) { if (S.tako === oui) return; S.tako = oui; S.verrou = false; S.actif = -1; if (oui) { toucher(); S.annonce = null; S.choisitPiste = 0; S.lieuAuPlan = S.ligne; } else { S.debut = maintenant(); if (S.ligne !== S.lieuAuPlan) S.avantLui = S.lieuAuPlan; } }
/** Montrer un écran précis, où qu'il soit : par son dessin, ou par son nom. */
function montrer(q) {
  plan(false); S.annonce = null; S.actif = -1; S.vie = 0; S.debut = maintenant(); S.libre = null; const va = (x) => (q.nom && q.lieu !== undefined ? x.nom === q.nom : x.f === q.f && (!q.ids || x.ids?.[0] === q.ids[0]) && (q.env ?? x.env) === x.env && x.tous === q.tous && x.retour === q.retour);
  for (const l of q.lieu !== undefined ? [q.lieu] : [S.ligne, SOUND, COMPO, MIX, LIVE, 4]) { const F = famillesDe(l); for (let r = 0; r < F.length; r++) { const e = etagesDe(F[r]).findIndex(va); if (e >= 0) { if (l !== S.ligne) { S.avantLui = S.ligne; S.ligne = l; } allerA(r, l); S.etage = e; return true; } } } S.libre = { nom: '', ...q }; return false;
}

// --- Régler -------------------------------------------------------------------------------------------------------------------------------
const simple = ({ derriere: _, ...p }) => p, BOUGE = new Set(['iris', 'diapason', 'spirographe', 'boulier', 'kaleidoscope', 'montagnes', 'patineur', 'goutte', 'ronds', 'ciseaux', 'verres', 'phare', 'arbres', 'accordeon', 'bougies', 'plafond']);
/** Ce qui peut bouger tout seul, et que REC écrit dans les pas : tout ce qui fait le son. */
const bougeable = (p, k) => p.tous === undefined && (p.place !== undefined || p.retour !== undefined || (p.ids ? !/^(pas|frappe|motif|accord|morceau|scene|sonotheque|importer)\./.test(p.ids[k]) : BOUGE.has(p.f) && !(p.f === 'verres' && k < 2)));
/** Une molette de l'écran `p` tourne de n crans ; `tenue` : enfoncée en même temps ; `i` : laquelle, sous la main. */
function regler(p, k, n, tenue, i) {
  S.annonce = null; if (p.vue) { if (k === 0) S.vue = boucler(S.vue + Math.sign(n), TOUTES_VUES.length); return; } const R = renvois(p); if (R) { if (R[k]) dans(R[k], () => regler(R[k].p, R[k].k, n, tenue, i)); return; }
  const m = ficheDe(p).molettes[k]; if (!m?.nom) return; const cle = cleDe(p, k), v = lire(p)[k];
  if (tenue && S.ligne === SOUND && bougeable(p, k)) { // il se met à bouger
    noter(`MOVE ${m.nom}`, `bouge ${cle}`); const B = D.bouge[S.piste]; B[cle] ??= { de: S.lfo, dose: 0, courbe: 0, nom: m.nom, ref: { p: simple(p), k, ...cadre() } }; B[cle].dose = borne(B[cle].dose + n * 2, -100, 100); S.fil = cle; S.tire = true; return;
  }
  if (tenue && (S.ligne === COMPO || S.ligne === MIX)) { noter(`ALL ${m.nom}`, `tous ${cle}`); pourTous(p, k, n); return; }
  if (p.f === 'variations') { const b = p.de + k, L = (D.motifs[b] ?? []).flatMap((x, l) => (x ? [l] : [])), la = S.lettres[b]?.x ?? D.lettres[b], x = L[borne(L.indexOf(la) + n, 0, L.length - 1)]; if (!L.length) return; if (!tenue) { ecrire(p, k, x); return; } S.tenues[i] ??= { lettre: b, rendre: D.lettres[b] }; D.lettres[b] = x; return; }
  if (tenue && S.ligne === LIVE && !S.tenues[i]) S.tenues[i] = { ref: { p: simple(p), k, ...cadre() }, rendre: p.tous === undefined ? v : D.tous[p.tous + k] };
  noter(m.nom, cle); S.avant = false; delete S.autre[`${S.piste}|${cle}`]; const E = S.rec && S.joue && bougeable(p, k);
  if (!E) { ecrire(p, k, cranDe(m, v, n)); return; }
  // on enregistre : la main écrit dans les pas qui passent, la valeur de départ ne bouge pas
  const q = S.prise?.cle === cle && S.prise.piste === S.piste ? S.prise : (S.prise = { cle, piste: S.piste, x: v, dernier: Math.floor(pas(S.temps)) - 1 }); q.x = cranDe(m, q.x, n); q.vu = maintenant(); D.ecrits[S.piste][cle] ??= { nom: m.nom, ref: { p: simple(p), k, ...cadre() }, v: Array(16).fill(null) }; ecrireLesPas();
}
function ecrireLesPas() { const q = S.prise, E = q && D.ecrits[q.piste][q.cle]; if (!E) return; const s = Math.floor(pas(S.temps)); for (let k = Math.max(q.dernier + 1, s - 15); k <= s; k++) E.v[boucler(k, 16)] = q.x; E.v[boucler(s, 16)] = q.x; q.dernier = s; }
/** Le même cran partout à la fois : sur toutes les notes en COMPO, sur toutes les pistes en MIX. */
function pourTous(p, k, n) {
  const i = S.piste, m = motifDe(i), un = (c) => dans(c, () => ecrire(p, k, cranDe(ficheDe(p).molettes[k], lire(p)[k], n))), sorte = p.ids?.[k]?.split('.')[0];
  if (k === 0 && (p.f === 'oiseaux' || p.f === 'vague')) { // tout le motif se décale dans le temps, avec le pas choisi
    const L = m.long, f = Math.max(0, S.fut); changerMotif(i, (x) => { if (x.rythme) { const l = x.rythme[f], r = boucler(-n, 16); x.rythme = x.rythme.map((y, g) => (g === f ? l.slice(r) + l.slice(0, r) : y)); } else x.notes = x.notes.map((q) => ({ ...q, p: boucler(q.p + n, L) })).sort((a, b) => a.p - b.p); }); S.pas = boucler(S.pas - 1 + n, 16) + 1; return;
  }
  if (['oiseaux', 'nid', 'vague'].includes(p.f) || sorte === 'pas' || sorte === 'frappe') { const f = Math.max(0, S.fut), L = m.rythme ? [...m.rythme[f]].flatMap((c, s) => (c === '.' ? [] : [s + 1])) : m.notes.map((q) => Math.floor(q.p) + 1); for (const s of new Set(L)) un({ pas: s }); return; }
  if (p.f === 'flute' || sorte === 'accord') { if (p.f !== 'flute' || k) D.suite.forEach((_, a) => un({ accord: a })); return; }
  if (p.f === 'bougies') { D.volumes = D.volumes.map((v) => borne(v + n, -60, 6)); return; } if (p.retour !== undefined || ['plafond', 'parapluie', 'bras-mixage'].includes(p.f) || sorte === 'morceau') { un({}); return; }
  PISTES.forEach((q, b) => { if (!(q.kit && p.f === 'grenouille')) un({ piste: b, fut: -1 }); });
}

// --- Cliquer ------------------------------------------------------------------------------------------------------------------------------
function couper(k) { if (k >= PISTES.length) return; noter('MUTE', `mute ${k}`); D.coupees[k] = +!D.coupees[k]; if (D.coupees[k]) annoncer('pieuvre-chut', { piste: PISTES[k].nom }, 0.9); }
const bascule = (p, _, k) => { noter(ficheDe(p).molettes[k].nom, `${cleDe(p, k)} clic`); ecrire(p, k, +!lire(p)[k]); };
/** Ce que fait un clic, là où ce n'est pas « avant, après » : l'écran, la piste, la molette. Une case vide : avant, après. */
const CLICS = {
  oiseaux: [(p, i) => { const q = notePosee(); noter(q ? 'REMOVE' : 'NOTE', `note ${S.pas}`); sansArpege(i); if (q) oterNote(i); else poserNote(i); }, (p, i) => { S.jouer = [i, [lire(p)[1] - TON()]]; }],
  vague: [(p, i) => { const q = notePosee(); noter(q ? 'REMOVE' : 'HIT', `coup ${S.pas}`); if (q) oterNote(i); else poserNote(i); }, () => { S.coup = Math.max(0, S.fut) + 1; }],
  nid: [, , , bascule], escargot: [(p) => { noter('LENGTH', 'mesures'); ecrire(p, 0, [16, 32, 48, 64].find((x) => x > lire(p)[0]) ?? 16); }],
  flute: [() => { if (D.suite.length > 15) return; noter('CHORD', 'accord de plus'); D.suite.splice(S.accord + 1, 0, [...D.suite[S.accord]]); S.accord++; }, () => { S.jouer = [0, accords()[S.accord].notes]; }, (p) => { noter('TYPE', 'sorte'); ecrire(p, 2, lire(p)[2] === 1 ? 0 : 1); }],
  grenouille: [(p, i) => { noter('ARP', 'arpège'); if (motifDe(i).arp) sansArpege(i); else ecrire(p, 0, lire(p)[0]); }], idee: [(p, i) => { const q = D.idees[i]; noter('IDEA', 'la mienne'); if (q.n) { S.autre[`idee ${i}`] = q.n; imaginer(i, 0, 0); } else imaginer(i, 0, S.autre[`idee ${i}`] ?? 1); }],
  ciel: [, () => garder()], spirographe: [() => { S.osc = (S.osc + 1) % 3; }], boulier: [() => { S.osc = (S.osc + 1) % 3; }], kaleidoscope: [() => { S.osc = (S.osc + 1) % 3; }], bateau: [() => { S.lfo = 1 - S.lfo; }, , , () => lacherLeFil(filDuLfo())],
  marionnette: [() => { const L = Object.keys(D.bouge[S.piste]); if (L.length) S.fil = L[boucler(L.indexOf(filChoisi()) + 1, L.length)]; }, () => { const L = Object.keys(D.bouge[S.piste]); if (L.length) S.fil = L[boucler(L.indexOf(filChoisi()) - 1, L.length)]; }, , () => lacherLeFil(filChoisi())], patineur: [(p) => { noter('MODE', 'mode'); ecrire(p, 0, lire(p)[0] ? 0 : 1); }],
  lampions: [(p, i) => { const c = D.chaines[i][S.place]; if (c) { noter(NOM_EFFET(c.s), `effet ${S.place}`); c.a = +!c.a; } }, (p) => { if (D.chaines[S.piste][S.place]) { noter('EMPTY', 'vider'); ecrire(p, 1, 0); } }], verres: [() => { S.coup = Math.max(0, S.fut) + 1; }, () => { noter('KIT', 'son kit'); if (S.fut < 0) D.kit = REPERES.kit; else leFut().k = null; }], ciseaux: [, , bascule],
  bougies: [0, 1, 2, 3].map((k) => (p) => couper((p.de ?? 0) + k)), 'bras-mixage': [(p, i) => couper(i)], 'bras-pistes': [(p, i) => couper(i), , bascule], plafond: [, , ...[0, 1].map((r) => () => { noter('RETURN', `retour ${r}`); D.retoursCoupes[r] = +!D.retoursCoupes[r]; })],
  variations: [0, 1, 2, 3].map((k) => (p) => { const b = p.de + k; if (b >= PISTES.length) return; noter('ARM', `bras ${b}`); if (D.jouent[b] && !D.coupees[b]) D.jouent[b] = 0; else { D.jouent[b] = 1; D.coupees[b] = 0; } }), roue: [(p) => partir(lire(p)[0])],
  ricochets: [(p) => { const pasMs = 15000 / D.tempo, L = [1, 2, 3, 4, 6, 8, 12, 16].map((q) => q * pasMs), v = lire(p)[0], la = L.reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a)); noter('TIME', 'au tempo'); ecrire(p, 0, Math.round(Math.abs(la - v) < 1 ? L[(L.indexOf(la) + 1) % L.length] : la)); }],
  metronome: [() => battreLeTempo(), , , (p) => { noter('SCALE', 'gamme'); ecrire(p, 3, lire(p)[3] === 1 ? 0 : 1); }], gue: [() => { const s = D.ordre[D.place - 1]?.[0]; if (s) lancer(s - 1); }, (p) => { noter('SCENE', 'arrangement'); if (D.ordre[D.place - 1]?.[0]) D.ordre.splice(D.place - 1, 1); else ecrire(p, 1, D.scene + 1); }], disques: [(p) => { const d = M.disques.FICHE.repos.morceaux[lire(p)[0]]; if (d) { D.titre = d.nom; annoncer('annonce-bravo', { quoi: 'OPEN' }, 1.3); } }],
  plume: [() => annoncer('annonce-coffre', { nom: D.titre }, 1.5), (p) => { ecrire(p, 0, (lire(p)[0] % 12) + 1); }, bascule], coucou: [bascule, bascule, , bascule], parapluie: [, (p) => { noter('FILL', 'relance'); ecrire(p, 1, lire(p)[1] ? 0 : 2); }],
};
const lacherLeFil = (cle) => { if (!cle) return; noter('UNLINK', 'fil'); delete D.bouge[S.piste][cle]; };
/** Taper le tempo : deux clics le donnent, les suivants le précisent. */
function battreLeTempo() { const n = maintenant(); S.tape = [...S.tape.filter((x) => n - x < 2), n].slice(-6); annoncer('pieuvre-tape', { bpm: D.tempo }, 0.5); if (S.tape.length > 1) { noter('TEMPO', 'tempo'); D.tempo = borne(Math.round(60 / ((n - S.tape[0]) / (S.tape.length - 1))), 40, 240); } }
function cliquer(i, p = ici(), k = i) {
  const R = renvois(p); if (R) { if (R[k]) dans(R[k], () => cliquer(i, R[k].p, R[k].k)); return; } if (p.vue) return; const m = ficheDe(p).molettes[k]; if (!m?.nom) return; S.annonce = null; S.actif = i; S.lache = maintenant() + 0.9;
  if (p.tous !== undefined) { const q = p.tous + k, a = `tous ${q}`; noter('BACK', a); if (D.tous[q]) { S.autre[a] = D.tous[q]; D.tous[q] = 0; } else if (S.autre[a]) D.tous[q] = S.autre[a]; return; }
  if (p.nom === 'CATCH') { attraper(); return; } if (S.ligne === LIVE && /^(mobile|ruban)/.test(p.f)) { noter(m.nom, `${p.f} ${k}`); ecrire(p, k, 0); return; } const f = CLICS[p.f]?.[k]; if (f && (p.place === undefined || p.f === 'ricochets')) { f(p, S.piste, k); return; } if (p.ids && m.choix?.length === 2) { bascule(p, 0, k); return; } avantApres(p, k);
}
/** Avant, après : la valeur d'où l'on est parti, puis la tienne avec tout ce qui la faisait bouger, autant de fois qu'on veut. */
function avantApres(p, k) {
  const i = S.piste, cle = cleDe(p, k), B = D.bouge[i], E = D.ecrits[i], a = `${i}|${cle}`, v = lire(p)[k], d = depart(p, k); noter(ficheDe(p).molettes[k].nom, `${cle} clic`);
  if (v !== d || B[cle] || E[cle]) { S.autre[a] = { x: v, bouge: B[cle], ecrit: E[cle] }; delete B[cle]; delete E[cle]; if (d !== undefined) ecrire(p, k, d); } else if (S.autre[a]) { const q = S.autre[a]; ecrire(p, k, q.x); if (q.bouge) B[cle] = q.bouge; if (q.ecrit) E[cle] = q.ecrit; }
}
/** La valeur d'où l'on est parti : celle que dit la fiche du dessin (« revient à 0 »), sinon celle du document gardé. */
function depart(p, k) {
  const m = ficheDe(p).molettes[k], t = (m.clic ?? '').replace('−', '-'), de = Math.min(m.de ?? 0, m.a ?? 100), a = Math.max(m.de ?? 0, m.a ?? 100); if (/milieu|zéro|0 dB/.test(t)) return 0;
  const z = /revient (?:à|au) (?!la valeur)([^,:;]+)/.exec(t)?.[1].trim(); if (z && !p.ids) { if (m.choix) { const r = m.choix.findIndex((c) => c.toUpperCase() === z.toUpperCase()); if (r >= 0) return r; if (z === 'kick' || z === 'premier') return 0; } const q = parseFloat(z.replace(',', '.')); if (Number.isFinite(q) && !m.choix) return borne(/\d ?k/i.test(z) || (/\d s$/.test(z) && a > 1000) ? q * 1000 : q, de, a); }
  return avec(REPERES, () => lire(p)[k]);
}

// --- Les commandes : Tako tenue, et les quatre signes gravés sous les molettes ------------------------------------------------------------
/** ◐ Cliquer : le son entier, avant ou après. Tenir : cette piste toute seule. */
function comparer() { S.avant = !S.avant; annoncer('annonce-casque', { nom: S.avant ? 'BEFORE' : 'NOW', piste: PISTES[S.piste].nom }, 1.1); }
/** ▶ Cliquer : lire, arrêter. Tenir : enregistrer la main dans les pas. */
function lecture(oui) { S.joue = oui; S.arret = maintenant(); if (!oui) { S.rec = false; S.prise = null; } annoncer('lance-yeux', { joue: +oui, ou: oui ? SCENES[D.scene].nom : `BAR ${Math.floor(S.temps / MESURE) + 1}`, film: '', depuis: 0 }, oui ? 1.25 : 1.45); }
function enregistrer() { S.rec = !S.rec; S.prise = null; if (S.rec) { if (!S.joue) S.joue = true; annoncer('pieuvre-enregistre', { piste: S.piste, mesures: 1 }, 1.3); } else annoncer('annonce-bravo', { quoi: 'REC' }, 1.1); }
/** ✧ Cliquer : garder le son ; il devient le premier des quatre que la pieuvre sait mimer, et le nouveau point de départ. Tenir : le drapeau. */
function garder() {
  const i = S.piste; noter('KEEP', 'garder'); if (i > 3) { REPERES.futs = copie(D.futs); REPERES.kit = D.kit; REPERES.chaines[i] = copie(D.chaines[i]); S.autre = {}; annoncer('bocal', { quoi: 'KEPT', nom: KITS[D.kit] }, 1.3); return; }
  engager(i); const base = D.noms[i].replace(/ \d+$/, ''), pris = D.gardes[i].filter((g) => g.nom.replace(/ \d+$/, '') === base).length, nom = `${base} ${pris + 2}`; D.gardes[i] = [{ nom, p: [...D.patches[i]] }, ...D.gardes[i].slice(0, 3)];
  for (const k of ['patches', 'chaines', 'bouge', 'poids', 'oscs']) REPERES[k][i] = copie(D[k][i]); REPERES.reglages = copie(D.reglages); S.autre = {}; annoncer('bocal', { quoi: 'KEPT', nom }, 1.4);
}
const COMMANDES = [[comparer, () => { S.seulTenu = S.piste; annoncer('pieuvre-seule', { piste: PISTES[S.piste].nom }, 99); }], [() => lecture(!S.joue), enregistrer], [annuler, revenirAuDrapeau], [garder, poserLeDrapeau]];

/** CATCH : prendre ce qui vient de passer, sur-le-champ ; ou ce qui vient, et la pieuvre écoute le temps qu'il faut. */
function attraper() { const [de, m, quand] = ['source', 'mesures', 'depart'].map((k) => lireReglage(`prise.${k}`)), n = [1, 1, 2, 4, 8][m], nom = `${n} BAR${n > 1 ? 'S' : ''}`; if (quand === 0) { annoncer('bocal', { quoi: 'CAPTURED', nom }, 1.5); return; } S.capture = { fin: S.temps + n * MESURE, nom }; annoncer('pieuvre-enregistre', { piste: de === 1 ? S.piste : 0, mesures: n }, n * MESURE + 1); }

// --- Tes réglages à toi, et ceux de la souris ------------------------------------------------------------------------------------------------
/** Une molette tenue, un clic sur Tako : ce réglage est à toi, dans MINE. Le même geste là-bas l'en retire. */
function epingler(k) {
  const p = ici(); if (p.vue) return; if (p.mine !== undefined) { if (D.epingles[p.mine + k]) { noter('UNPIN', 'mine'); D.epingles[p.mine + k] = null; annoncer('annonce-balai', { quoi: 'MINE' }, 1.3); } return; } const m = ficheDe(p).molettes[k]; if (!m?.nom) return;
  const r = renvois(p)?.[k] ?? { p: simple(p), k, ...cadre() }, cle = `${r.piste}|${cleDe(p, k)}`, E = D.epingles, la = E.findIndex((e) => e && `${e.piste}|${dans(e, () => cleDe(e.p, e.k))}` === cle); if (la < 0) { noter('PIN', 'mine'); const libre = !E[k] ? k : E.findIndex((e) => !e); E[libre < 0 ? k : libre] = copie(r); } annoncer('bocal', { quoi: 'MINE', nom: m.nom }, 1.2);
}
/** Où est un réglage de l'app : son écran, sa molette, et lequel (oscillateur, enveloppe, LFO) ; rien s'il n'a pas le sien. */
function ouEst(id) {
  const [m, r] = id.split('.'), n = +(/(\d)$/.exec(m)?.[1] ?? 1) - 1, famille = /^osc\d/.test(m) ? { b: `osc.${r}`, c: { osc: n } } : /^env_(ampli|filtre)$/.test(m) ? { b: `env.${r}`, env: +(m === 'env_filtre') } : /^lfo[12]$/.test(m) ? { b: `lfo.${r}`, c: { lfo: n } } : m === 'melange' && /^osc\d$/.test(r) ? { b: 'melange.osc', c: { osc: +r[3] - 1 } } : { b: id };
  for (const [l, mode] of MODES.entries()) for (const kit of [false, true]) for (const q of (kit ? mode.kit : mode.pages) ?? []) for (const p of [q, ...(q.derriere ?? [])]) { const k = p.ids ? p.ids.indexOf(id) : p.tous === undefined && p.retour === undefined ? (PORTE[p.f] ?? []).indexOf(famille.b) : -1; if (k >= 0 && (famille.env === undefined || p.env === famille.env)) return { lieu: l, kit: mode.kit ? kit : undefined, famille: q.nom, p, k, c: famille.c ?? {} }; }
  const s = CHAINE.findIndex((c) => c && c.module === m), c = CHAINE[s]; if (c) { const k = [...c.porte, ...c.suite].indexOf(id); if (k >= 0) return { lieu: SOUND, effet: s, famille: 'FX', etage: k < 4 ? 1 : 2, k: k % 4 }; }
  for (const p of [SAMPLE, ...SAMPLE.derriere]) { const k = p.ids?.indexOf(id) ?? -1; if (k >= 0) return { lieu: SOUND, seul: p, k }; } return null;
}
/** L'écran d'un effet de la piste choisie ; s'il n'y est pas encore, il prend la première place vide. */
function allerAEffet(s, etage = 1) {
  const C = D.chaines[S.piste]; let n = C.findIndex((c) => c?.s === s); if (n < 0) { n = C.findIndex((c) => !c); if (n < 0) return false; noter('EFFECT', 'effet de l’app'); C[n] = { s, v: [...(CHAINE[s].v ?? M[CHAINE[s].f].FICHE.repos.v)], a: 1 }; }
  plan(false); if (S.ligne !== SOUND) { S.avantLui = S.ligne; S.ligne = SOUND; } S.place = n; S.libre = null; S.page[SOUND][cote(SOUND)] = 'FX'; S.etage = etage; S.debut = maintenant(); return true;
}
/** On touche un réglage dans l'app, à la souris : son écran vient, sa molette allumée. S'il n'en a pas, il prend place sur le fil de la souris. En
 *  LIVE, rien ne saute : il attend sur son fil. */
function souris(id) {
  toucher(); plan(false); S.annonce = null; S.sourisVue = maintenant(); const q = ouEst(id), auKit = /^(fut|frappe|grondement)/.test(id); if (auKit !== estKit() && (auKit || /^(osc|filtre|env_|lfo|melange|ampli|sample|nuage|pas\.|accord)/.test(id))) { const l = S.ligne; choisirPiste(auKit ? KIT : 1); S.ligne = l; } if (auKit && /^(fut|frappe)/.test(id) && S.fut < 0) S.fut = 0;
  // un effet : sa place dans la chaîne de la piste ; s'il n'y est pas encore, l'app vient de l'y poser
  if (q?.effet && S.ligne !== LIVE && allerAEffet(q.effet, q.etage)) { S.actif = q.k; S.lache = maintenant() + 2.5; return q.k; }
  if (q?.seul && S.ligne !== LIVE) { if (S.ligne !== SOUND) { S.avantLui = S.ligne; S.ligne = SOUND; } S.libre = simple(q.seul); S.actif = q.k; S.lache = maintenant() + 2.5; return q.k; }
  if (q?.p && S.ligne !== LIVE && (q.kit === undefined || q.kit === estKit())) { Object.assign(S, q.c); if (q.lieu !== S.ligne) { S.avantLui = S.ligne; S.ligne = q.lieu; } S.libre = null; if (q.p.f === 'kaleidoscope' && lire({ f: 'spirographe' })[0] !== 5) ecrire({ f: 'spirographe' }, 0, 5); S.page[q.lieu][cote(q.lieu)] = q.famille; S.etage = Math.max(0, etagesDe().findIndex((x) => x.nom === q.p.nom)); S.actif = q.k; S.lache = maintenant() + 2.5; S.debut = maintenant(); return q.k; }
  const L = D.souris, la = L.findIndex((e) => e?.p.ids?.[0] === id && e.piste === S.piste), k = la >= 0 ? la : L.findIndex((e) => !e) >= 0 ? L.findIndex((e) => !e) : S.sourisSuivante; if (la < 0) { L[k] = { p: { nom: '', f: 'fils', ids: [id] }, k: 0, ...cadre() }; S.sourisSuivante = (k + 1) % 4; }
  if (S.ligne !== LIVE) { if (S.ligne !== SOUND) { S.avantLui = S.ligne; S.ligne = SOUND; } S.page[SOUND][cote(SOUND)] = 'MOUSE'; S.etage = 0; S.libre = null; S.actif = k; S.lache = maintenant() + 2.5; } return k;
}

// --- Une molette s'enfonce, tourne, remonte ---------------------------------------------------------------------------------------------------
const auPlan = () => S.tako || !!S.enfonce[TAKO];
/** La molette i s'enfonce ; `deja` : depuis combien de secondes (la souris ne le sait qu'après). */
function presser(i, deja = 0) {
  toucher(); if (S.enfonce[i]) return; const e = (S.enfonce[i] = { debut: maintenant() - deja });
  if (i === TAKO) { const k = [0, 1, 2, 3].find((q) => S.enfonce[q]); if (k !== undefined) { e.mange = S.enfonce[k].mange = true; epingler(k); } else sansAttendre(); return; }
  if (!auPlan()) { const p = ici(); if (/^ruban/.test(p.f)) { e.engage = true; S.actif = i; const la = lire(p)[i]; S.tenues[i] = { ref: { p: simple(p), k: i, ...cadre() }, rendre: 0 }; ecrire(p, i, la || S.autre[`dose ${p.f} ${i}`] || 80); } else if (p.f === 'bras-relance' && i === 0) { e.engage = true; S.actif = i; S.relanceTenue = true; D.relance ||= 1; } } sansAttendre();
}
/** Ce qu'on tient assez longtemps sans tourner. */
function sansAttendre() {
  const n = maintenant(); for (const [q, e] of Object.entries(S.enfonce)) { const i = +q; if (e.tenu || e.tourne || e.mange || e.engage || n - e.debut < TENU - 0.001) continue; e.tenu = true; if (i === TAKO) { plan(true); continue; }
    if (auPlan()) { plan(false); COMMANDES[i][1](); continue; } const p = ici(); if (p.f === 'bougies' || p.f === 'variations') { const b = (p.de ?? 0) + i; if (b < PISTES.length) { S.seulTenu = b; S.actif = i; } } }
}
/** La molette i tourne de n crans. */
function tourner(i, n) {
  if (!n) return; toucher(); S.actif = i; S.lache = maintenant() + 1.1; const e = S.enfonce[i]; if (e) { e.tourne = true; if (S.seulTenu >= 0) S.seulTenu = -1; }
  if (i === TAKO) { S.annonce = null; S.clic = null; if (auPlan()) { choisir(n); S.choisitPiste = maintenant(); } else { S.libre = null; S.vie = 0; allerA(boucler(rang() + n, famillesDe().length)); S.debut = maintenant(); } return; }
  if (i === 2 && maintenant() < S.yoyo) { for (let k = 0; k < Math.min(6, Math.abs(n)); k++) (n < 0 ? annuler : refaire)(); return; } // le yo-yo encore en main : on remonte ou on redescend le fil du temps
  if (auPlan()) { // le plan : le lieu, l'écran, la piste, le tempo
    if (!S.tako) { plan(true); S.actif = i; } S.annonce = null; S.choisitPiste = 0; S.libre = null; if (S.enfonce[TAKO]) S.enfonce[TAKO].tourne = true;
    if (i === 0) changerDeLieu(boucler(S.ligne + n, MODES.length)); else if (i === 1) allerA(boucler(rang() + n, famillesDe().length)); else if (i === 2) choisir(n); else { noter('TEMPO', 'tempo'); D.tempo = borne(D.tempo + n, 40, 240); } return;
  }
  const p = ici(); regler(p, i, n, !!e, i); if (e && /^ruban/.test(p.f)) S.autre[`dose ${p.f} ${i}`] = Math.max(20, lire(p)[i]); if (e?.engage && p.f === 'bras-relance') S.relanceTenue = true;
}
/** La molette i remonte. En LIVE, ce qu'elle tenait revient. `garde` : le plan reste ouvert (à la souris, on n'a qu'une main). */
function relever(i, garde = false) {
  const e = S.enfonce[i]; if (!e) return; delete S.enfonce[i]; S.lache = maintenant() + 0.6; S.tire = false;
  if (i === TAKO) { if (S.tako) { if (garde && !e.tourne) S.verrou = true; else plan(false); } else if (!e.tourne && !e.mange && !e.tenu) cliquerTako(); return; }
  if (S.seulTenu >= 0) { S.seulTenu = -1; if (S.annonce?.f === 'pieuvre-seule') S.annonce = null; } if (e.engage && S.relanceTenue) S.relanceTenue = false;
  const q = S.tenues[i]; delete S.tenues[i]; if (q?.lettre !== undefined) D.lettres[q.lettre] = q.rendre; else if (q) { if (q.ref.p.tous !== undefined) D.tous[q.ref.p.tous + q.ref.k] = q.rendre; else dans(q.ref, () => ecrire(q.ref.p, q.ref.k, q.rendre)); }
  if (e.tourne || e.tenu || e.mange || e.engage) return; if (auPlan()) { S.actif = -1; plan(false); COMMANDES[i][0](); return; } cliquer(i);
}
/** Un clic sur Tako : derrière. Un second aussitôt : il annule le premier, et passe à l'autre lieu. */
function cliquerTako() { const n = maintenant(), c = S.clic; S.actif = -1; S.annonce = null; if (S.choisitPiste) S.choisitPiste = 0; if (c && n - c.vu < DOUBLE && c.ligne === S.ligne) { S.etage = c.etage; S.clic = null; autreLieu(); return; } S.clic = { vu: n, etage: S.etage, ligne: S.ligne }; derriere(); }

// --- Le temps ------------------------------------------------------------------------------------------------------------------------------------
/** Une scène attend son heure ; son carton passe quand on l'entend. */
function partir(scene) { S.demande = scene; }
function lancer(scene) { D.scene = scene; D.jouent = [...SCENES[scene].jouent]; D.lettres = VARIATIONS[scene].map((l, i) => (D.motifs[i][l] ? l : 0)); S.demande = null; S.lettres = {}; S.depuis = Math.floor(S.temps / MESURE); const l = CARTON[SCENES[scene].nom]; if (l?.length && S.ligne === LIVE) annoncer(l[S.tour++ % l.length], { nom: SCENES[scene].nom }, 1.9); }
/** Une mesure commence : ce qu'on a demandé part. */
function aLaMesure(m) {
  const fait = m - S.depuis, quand = [1, 4, D.roue[2], 8][D.roue[1]]; if (S.demande !== null && fait % quand === 0) lancer(S.demande);
  for (const [b, q] of Object.entries(S.lettres)) if (maintenant() - q.vu > 0.2) { D.lettres[b] = q.x; D.jouent[b] = 1; delete S.lettres[b]; }
}
/** Le temps passe. `n` : l'heure, en secondes ; `temps` : celle du morceau, si le son la donne. */
function avancer(n, temps) {
  const dt = borne(n - MAINTENANT, 0, 0.1); MAINTENANT = n; if (S.joue) S.temps = temps ?? S.temps + (dt * D.tempo) / 140; sansAttendre(); if (S.actif >= 0 && n > S.lache && !Object.keys(S.enfonce).length) S.actif = -1; if (S.verrou && n > S.touche + 6) plan(false); if (S.choisitPiste && n > S.choisitPiste + 1.1) S.choisitPiste = 0;
  if (S.joue) { const m = Math.floor(S.temps / MESURE); if (S.mesure !== undefined && m !== S.mesure) aLaMesure(m); S.mesure = m; if (S.prise) { if (n - S.prise.vu < 0.45) ecrireLesPas(); else S.prise = null; } } if (S.capture && (S.temps >= S.capture.fin || !S.joue)) { annoncer('bocal', { quoi: 'CAPTURED', nom: S.capture.nom }, 1.5); S.capture = null; } if (S.copiee) { annoncer('annonce-copie', { quoi: `TO ${S.copiee}` }, 1.2); S.copiee = null; }
  // les dessins suivent ce qui joue pour de bon
  const J = M.musique.JEU; J.pistes = quiJoue(); PISTES.forEach((p, i) => { const q = joueDe(i); if (q.rythme) q.rythme.forEach((l, f) => { M.musique.RYTHME[f] = l; }); else { M.musique.NOTES[p.nom] = q.notes; J.longs[p.nom] = q.long; } });
}
