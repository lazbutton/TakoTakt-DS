'use strict';
// Tous les écrans, dans l'ordre où la molette Tako les fait passer. Ceux qu'on voit vivent ; un appui, et l'appareil y va.
const RANGEES = [
  ['Le son, de gauche à droite', 'Ce qui le fait, puis ce qui le change. La molette Tako parcourt cette ligne, un écran par cran.', MODES[0].pages.map((p) => p.f)],
  ['Un écran par effet', 'Au bout de la ligne : ceux que la piste porte, chacun avec ses quatre réglages.', EFFETS],
  ['La batterie', 'La même ligne, pour un kit.', MODES[0].kit.map((p) => p.f).filter((f) => f !== 'lampions')],
  ['Le live', 'Un clic sur Tako. Tenir et tourner y dure le temps du geste.', MODES[3].pages.map((p) => p.f).filter((f) => f !== 'mime' && f !== 'aurore')],
  ['Tako tenue', 'Le plan, puis la pieuvre à l’instrument de la piste choisie.', ['metro', ...PIEUVRE.joue]],
  ['Elle annonce', 'Une seconde, puis l’écran revient.', ['lance-yeux', 'annonce-casque', 'bocal', 'yoyo', 'pieuvre-chut', 'pieuvre-seule', ...PIEUVRE.cartons]],
  ['Les vues du live', 'Sans texte : elles suivent le morceau. La première molette les fait défiler.', TOUTES_VUES],
  ['Écrire, mélanger, ranger', 'Les autres lignes du plan.', [...MODES[1].pages, ...MODES[1].kit, ...MODES[2].pages, ...MODES[4].pages].map((p) => p.f)],
];
const NEUFS = { mime: 'neuf', boulier: 'de l’Atelier' }, section = document.getElementById('ecrans'), vus = new Set(), petite = new Toile(), TOUTES = [1, 1, 1, 1, 1], cartes = [];
section.innerHTML = RANGEES.map(([nom, mot, l]) => `<div class="rangee"><h2>${nom}</h2><p>${mot}</p><div class="file">${l.filter((f) => M[f] && !vus.has(f) && vus.add(f)).map((f) => { const F = M[f].FICHE; return `<button type="button" class="visuel" data-ecran="${f}"><canvas width="256" height="128" aria-hidden="true"></canvas><span><b>${F.titre.replace('SHIFT TENU', 'PLAN').split(' · ').pop()}</b> ${F.figure}${NEUFS[f] ? ` <em>${NEUFS[f]}</em>` : ''}</span></button>`; }).join('')}</div></div>`).join('');
for (const b of section.querySelectorAll('.visuel')) {
  const f = b.dataset.ecran, { FICHE: F, dessiner, cachette } = M[f], c = b.firstChild, e = { actif: -1, ...F.repos, ...(cachette && !F.molettes.some((m) => m.nom) ? F.calme : {}) }; let k = 0; const g = c.getContext('2d', { alpha: false });
  /** Autant de points d'écran par point de la dalle que la carte en offre, sans fraction. */
  const tailler = () => { const q = Math.max(1, Math.min(6, Math.round((c.clientWidth * (devicePixelRatio || 1)) / L))); if (q !== k) { k = q; c.width = L * k; c.height = H * k; } };
  const carte = { boite: b, vu: false, montrer(t) { tailler(); const T = petite, ou = (F.repos.t ?? 0) + (t % secondes(F.boucle ?? 32, F.repos.tempo)), jeu = M.musique.JEU.pistes; T.effacer(); T.sansTexte = false; M.musique.JEU.pistes = TOUTES; dessiner(T, e, ou); M.musique.JEU.pistes = jeu; peindre(g, T.gris(), k, k > 3 ? 1 : 0); } }; cartes.push(carte);
  b.addEventListener('click', () => { interrompre(); toucher(); if (f === 'metro') { main.tenir(TAKO); main.lacher(TAKO, true); } else montrer({ f }); document.getElementById('pupitre').scrollIntoView({ behavior: 'smooth' }); });
}
const veilleur = new IntersectionObserver((l) => l.forEach((q) => { const e = cartes.find((r) => r.boite === q.target); e.vu = q.isIntersecting; if (e.vu) e.montrer(0); }), { rootMargin: '60px' }); cartes.forEach((e) => veilleur.observe(e.boite));
let derniere = 0, tourDeCarte = 0; const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!calme) (function battreLesCartes(t) { requestAnimationFrame(battreLesCartes); if (!(t - derniere > 50)) return; derniere = t; const l = cartes.filter((e) => e.vu); l.forEach((e, i) => { if (l.length < 9 || i % 2 === tourDeCarte % 2) e.montrer(t / 1000); }); tourDeCarte++; })(0);
