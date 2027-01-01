'use strict';
// Toucher un réglage dans l'app, à la souris : ici, on le cherche par son nom, et l'écran du Pupitre y va, comme il ira quand l'app lui
// dira ce qu'on vient d'y toucher. Tous ceux de ses contrats y sont (reglages.js).
const champ = document.getElementById('cherche'), trouves = document.getElementById('trouves'), sansAccent = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const EXEMPLES = ['env_filtre.declin', 'osc3.fin', 'accord.voicing', 'fut_corps.chute', 'echo.croise', 'lfo3.vitesse', 'pas.condition', 'sample.boucle', 'scene.tempo', 'multibande.quantite'];
/** Des mots français qu'on tape volontiers, et ceux de l'app. */
const AUSSI = { coupure: 'cutoff', resonance: 'reso', largeur: 'width', volume: 'volume level', vitesse: 'rate speed', attaque: 'attack', declin: 'decay', relache: 'release', maintien: 'sustain', hauteur: 'pitch tune semi', accord: 'chord tune', bruit: 'noise', retard: 'delay echo', reverbe: 'reverb', glisse: 'glide', filtre: 'filter', enveloppe: 'envelope env', oscillateur: 'osc', desaccord: 'detune', gamme: 'mode scale', longueur: 'length', roulement: 'repeat rolls', chance: 'chance', panoramique: 'pan', compresseur: 'compressor', fut: 'drum', grosse: 'kick', caisse: 'snare', charley: 'hat', scene: 'scene', saturation: 'drive', grain: 'grains', boucle: 'loop' };
const INDEX = Object.entries(REGLAGES).map(([id, r]) => ({ id, r, mots: sansAccent(`${r.n} ${r.dans} ${r.nom} ${/^(fut|frappe)/.test(id) ? 'drum kit' : ''}`) }));
const puce = ({ id, r }) => `<button type="button" data-id="${id}"><b>${r.n}</b> ${r.dans.replace(', effect', '')}${r.enCours ? ' <em>bientôt</em>' : ''}</button>`;
function lister() {
  const q = sansAccent(champ.value).split(/[^a-z0-9]+/).filter(Boolean); if (!q.length) { trouves.innerHTML = EXEMPLES.map((id) => puce({ id, r: REGLAGES[id] })).join(''); return; }
  const notes = INDEX.map((e) => { let s = 0; for (const m of q) { const L = [m, ...Object.entries(AUSSI).filter(([k]) => k.startsWith(m)).flatMap(([, v]) => v.split(' '))], ici = Math.max(...L.map((x) => (sansAccent(e.r.n).startsWith(x) ? 3 : sansAccent(e.r.dans).startsWith(x) ? 2 : e.mots.includes(x) ? 1 : 0))); if (!ici) return [0, e]; s += ici; } return [s, e]; }).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, 14);
  trouves.innerHTML = notes.length ? notes.map(([, e]) => puce(e)).join('') : '<p>Aucun réglage de ce nom.</p>';
}
champ.addEventListener('input', lister); champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') trouves.querySelector('button')?.click(); e.stopPropagation(); });
trouves.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; interrompre(); if (S.ligne === LIVE) { S.avantLui = LIVE; S.ligne = SOUND; } souris(b.dataset.id); for (const x of trouves.children) x.classList.toggle('la', x === b); }); lister();
